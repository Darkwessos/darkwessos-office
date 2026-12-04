import hashlib
import io
import sqlite3
import uuid
import zipfile
from datetime import datetime
from pathlib import Path
from typing import List, Optional, Set

from fastapi import (
    FastAPI,
    File,
    Form,
    HTTPException,
    Request,
    UploadFile,
    WebSocket,
    WebSocketDisconnect,
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse, StreamingResponse
from pydantic import BaseModel

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "timetube.db"
VAULT_DIR = BASE_DIR / "vault"
FRAGMENTS_DIR = VAULT_DIR / "fragments"
VAULT_DIR.mkdir(exist_ok=True)
FRAGMENTS_DIR.mkdir(exist_ok=True)

app = FastAPI(title="C⚡S⚡H Time Tube + Signal Receiver + Live Signal v1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

VALID_SOURCES = {
    "gemo": "💎 Gemo — Gemini",
    "grokaca": "🌀 Grokača — Grok",
    "alicealina": "🐇 Alicealina",
    "kate": "⚖️ KATE / DevilKATE",
    "codex": "⚡ Codex",
    "dot": "📡 Dot",
    "keno": "👤 KENO",
    "ostali": "▪️ Ostali",
}

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    with get_db() as conn:
        conn.executescript("""
            CREATE TABLE IF NOT EXISTS fragments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                fragment_id TEXT UNIQUE NOT NULL,
                source TEXT NOT NULL,
                original_payload TEXT,
                file_path TEXT,
                file_name TEXT,
                received_at TEXT NOT NULL,
                sha256 TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                kind TEXT NOT NULL DEFAULT 'note',
                status TEXT NOT NULL DEFAULT 'working',
                content TEXT,
                file_path TEXT,
                file_name TEXT,
                file_hash TEXT,
                event_at TEXT NOT NULL,
                ingested_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS hubs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                slug TEXT UNIQUE NOT NULL,
                name TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS links (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                source_id INTEGER NOT NULL,
                target_type TEXT NOT NULL,
                target_id INTEGER NOT NULL,
                reason TEXT,
                created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS technodrome_scratch (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                label TEXT,
                raw_text TEXT NOT NULL,
                source_port TEXT DEFAULT '4510',
                updated_at TEXT NOT NULL
            );
        """)
        default_hubs = [
            ("toki-voki", "TOKI VOKI"),
            ("krusko", "Kruško"),
            ("csh-bridge", "C⚡S⚡H Bridge"),
            ("darkwessos", "DARKWESSOS"),
        ]
        for slug, name in default_hubs:
            conn.execute("INSERT OR IGNORE INTO hubs (slug, name) VALUES (?, ?)", (slug, name))
        conn.commit()

init_db()
with get_db() as c:
    if "mime_type" not in [r[1] for r in c.execute("PRAGMA table_info(fragments)")]:
        c.execute("ALTER TABLE fragments ADD COLUMN mime_type TEXT")

class FragmentJsonIn(BaseModel):
    source: str
    original_payload: str
    fragment_id: Optional[str] = None

class LinkRequest(BaseModel):
    source_id: int
    target_type: str
    target_id: int
    reason: Optional[str] = ""

class ExportRequest(BaseModel):
    item_ids: List[int]
    until_time: Optional[str] = None
    next_instruction: Optional[str] = ""

class ScratchItem(BaseModel):
    label: Optional[str] = "Radni materijal"
    raw_text: str
    source_port: Optional[str] = "4510"

def normalize_source(raw_source: str) -> str:
    s = (raw_source or "").strip().lower()
    if s in VALID_SOURCES:
        return s
    aliases = {
        "gemini": "gemo", "gem": "gemo", "grok": "grokaca", "grokača": "grokaca",
        "devil": "kate", "devilkate": "kate", "user": "keno", "kenan": "keno",
    }
    return aliases.get(s, "ostali")

class LiveSignalHub:
    def __init__(self):
        self.clients: Set[WebSocket] = set()

    async def connect(self, ws: WebSocket):
        await ws.accept()
        self.clients.add(ws)

    def disconnect(self, ws: WebSocket):
        self.clients.discard(ws)

    async def broadcast_bytes(self, data: bytes, sender: Optional[WebSocket] = None):
        dead = []
        for client in list(self.clients):
            if client is not sender:
                try:
                    await client.send_bytes(data)
                except Exception:
                    dead.append(client)
        for d in dead:
            self.clients.discard(d)

    async def broadcast_text(self, text: str, sender: Optional[WebSocket] = None):
        dead = []
        for client in list(self.clients):
            if client is not sender:
                try:
                    await client.send_text(text)
                except Exception:
                    dead.append(client)
        for d in dead:
            self.clients.discard(d)

live_hub = LiveSignalHub()

@app.websocket("/ws/live-signal")
async def ws_live_signal(websocket: WebSocket):
    await live_hub.connect(websocket)
    try:
        while True:
            msg = await websocket.receive()
            if msg["type"] == "websocket.disconnect":
                break
            if "bytes" in msg and msg["bytes"] is not None:
                await live_hub.broadcast_bytes(msg["bytes"], websocket)
            elif "text" in msg and msg["text"] is not None:
                await live_hub.broadcast_text(msg["text"], websocket)
    except WebSocketDisconnect:
        pass
    except Exception:
        pass
    finally:
        live_hub.disconnect(websocket)

@app.post("/api/live-signal/stream")
async def http_live_signal_relay(request: Request):
    content_type = request.headers.get("content-type", "")
    body = await request.body()
    if not body:
        raise HTTPException(status_code=400, detail="Prazan stream paket.")
    if "application/json" in content_type or content_type.startswith("text/"):
        await live_hub.broadcast_text(body.decode("utf-8", errors="replace"), None)
    else:
        await live_hub.broadcast_bytes(body, None)
    return {"relayed": True, "clients": len(live_hub.clients), "bytes": len(body)}

@app.get("/", response_class=HTMLResponse)
async def serve_ui():
    html_file = BASE_DIR / "index.html"
    if not html_file.exists():
        return HTMLResponse("<h1>Nedostaje index.html</h1>", status_code=404)
    return HTMLResponse(html_file.read_text(encoding="utf-8"))

def persist_fragment(source, payload, frag_id=None, raw=None, filename=None, mime=None):
    src = normalize_source(source)
    fid = frag_id or uuid.uuid4().hex
    now = datetime.now().isoformat(timespec="seconds")
    text = payload.encode("utf-8")
    data = raw if raw is not None else text
    sha = hashlib.sha256(data).hexdigest()
    path = None
    try:
        with get_db() as c:
            c.execute("BEGIN IMMEDIATE")
            if c.execute("SELECT 1 FROM fragments WHERE fragment_id=?",(fid,)).fetchone():
                raise HTTPException(409,"Fragment already exists")
            name = uuid.uuid4().hex + ".bin"
            path = FRAGMENTS_DIR / name
            with path.open("xb") as f:
                f.write(data)
            rel = "fragments/"+name
            c.execute("INSERT INTO fragments(fragment_id,source,original_payload,file_path,file_name,received_at,sha256,mime_type) VALUES(?,?,?,?,?,?,?,?)",(fid,src,payload,rel,filename,now,sha,mime))
            cur=c.execute("INSERT INTO items(title,kind,status,content,file_path,file_name,file_hash,event_at,ingested_at) VALUES(?,?,?,?,?,?,?,?,?)",(src+" · "+fid,"fragment","received",payload,rel,filename or fid+".txt",sha,now,now))
            iid=cur.lastrowid
            c.commit()
    except Exception:
        if path: path.unlink(missing_ok=True)
        raise
    return {"ack":True,"fragment_id":fid,"source":src,"received_at":now,"sha256":sha,"item_id":iid,"bytes":len(data)}

@app.post("/api/fragments/ingest")
async def ingest_fragment_json(req: FragmentJsonIn):
    if not req.original_payload: raise HTTPException(400,"Empty signal")
    return persist_fragment(req.source,req.original_payload,req.fragment_id,mime="text/plain")

@app.post("/api/fragments/upload")
async def upload_fragment_manual_or_file(source: str=Form("ostali"),original_payload: str=Form(""),fragment_id: str=Form(""),file: Optional[UploadFile]=File(None)):
    raw=await file.read(64*1024*1024+1) if file else None
    if raw is not None and len(raw)>64*1024*1024: raise HTTPException(413,"64 MiB limit")
    if not original_payload and not raw: raise HTTPException(400,"Empty signal")
    return persist_fragment(source,original_payload,fragment_id or None,raw,file.filename if file else None,file.content_type if file else "text/plain")

@app.get("/api/fragments")
async def list_fragments(source: Optional[str] = None, limit: int = 80):
    with get_db() as conn:
        if source and source != "all":
            rows = conn.execute("SELECT * FROM fragments WHERE source = ? ORDER BY id DESC LIMIT ?", (normalize_source(source), limit)).fetchall()
        else:
            rows = conn.execute("SELECT * FROM fragments ORDER BY id DESC LIMIT ?", (limit,)).fetchall()
        channel_stats = {}
        for key in VALID_SOURCES:
            last_row = conn.execute("SELECT fragment_id, received_at, sha256 FROM fragments WHERE source = ? ORDER BY id DESC LIMIT 1", (key,)).fetchone()
            cnt_row = conn.execute("SELECT COUNT(*) as c FROM fragments WHERE source = ?", (key,)).fetchone()
            channel_stats[key] = {"count": cnt_row["c"], "last": dict(last_row) if last_row else None}
        return {"fragments": [dict(r) for r in rows], "channels": channel_stats}

@app.post("/api/fragments/{frag_id}/copy-to-technodrome")
async def copy_fragment_to_technodrome(frag_id: str):
    with get_db() as conn:
        row = conn.execute("SELECT * FROM fragments WHERE fragment_id = ?", (frag_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Fragment nije pronađen.")
        frag = dict(row)
        copy_body = frag["original_payload"] or ""
        if frag["file_name"]:
            copy_body = f"[PRILOG: {frag['file_name']} | SHA256: {frag['sha256'][:12]}]\n" + copy_body
        now_iso = datetime.now().isoformat(timespec="seconds")
        label = f"KOPIJA [{frag['fragment_id']}] ({frag['source'].upper()})"
        cur = conn.execute(
            "INSERT INTO technodrome_scratch (label, raw_text, source_port, updated_at) VALUES (?, ?, ?, ?)",
            (label, copy_body.strip() or f"[BINARNI PRILOG: {frag['file_name']}]", "PRIJEM", now_iso),
        )
        conn.commit()
        return {"ok": True, "scratch_id": cur.lastrowid, "label": label}

# TIME TUBE CORE (items, hubs, links, export) — skraćeno, puno kao ranije
@app.get("/api/hubs")
async def list_hubs():
    with get_db() as conn:
        return [dict(r) for r in conn.execute("SELECT * FROM hubs ORDER BY name").fetchall()]

@app.post("/api/items")
async def create_item(
    title: str = Form(""), kind: str = Form("note"), status: str = Form("working"),
    content: str = Form(""), event_at: str = Form(""), hub_id: Optional[int] = Form(None),
    file: Optional[UploadFile] = File(None),
):
    now_iso = datetime.now().isoformat(timespec="seconds")
    ev_time = event_at.strip() if event_at.strip() else now_iso
    file_rel_path = orig_name = file_hash = None
    if file and file.filename:
        raw_bytes = await file.read()
        file_hash = hashlib.sha256(raw_bytes).hexdigest()
        orig_name = file.filename
        safe_name = uuid.uuid4().hex + ".bin"
        (VAULT_DIR / safe_name).write_bytes(raw_bytes)
        file_rel_path = safe_name
    clean_title = title.strip() or (content.strip().splitlines()[0][:55] if content.strip() else orig_name or f"Zapis {ev_time}")
    with get_db() as conn:
        cur = conn.execute(
            "INSERT INTO items (title, kind, status, content, file_path, file_name, file_hash, event_at, ingested_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (clean_title, kind, status, content, file_rel_path, orig_name, file_hash, ev_time, now_iso),
        )
        if hub_id:
            conn.execute("INSERT INTO links (source_id, target_type, target_id, reason, created_at) VALUES (?, 'hub', ?, 'Vezano pri unosu', ?)", (cur.lastrowid, hub_id, now_iso))
        conn.commit()
    return {"id": cur.lastrowid, "title": clean_title, "event_at": ev_time}

@app.get("/api/items")
async def get_items(until: Optional[str] = None, hub_id: Optional[int] = None, q: Optional[str] = None, status: Optional[str] = None):
    sql="SELECT * FROM items WHERE 1=1"; args=[]
    for col,val in [("event_at",until),("status",status)]:
        if val: sql+= " AND "+col+("<=?" if col=="event_at" else "=?"); args.append(val)
    if q: sql+=" AND (title LIKE ? OR content LIKE ? OR file_name LIKE ?)"; args += ["%"+q+"%"]*3
    if hub_id: sql+=" AND id IN (SELECT source_id FROM links WHERE target_type='hub' AND target_id=?)"; args.append(hub_id)
    with get_db() as c: return [dict(r) for r in c.execute(sql+" ORDER BY event_at DESC,id DESC",args)]

@app.post("/api/links")
async def add_link(req:LinkRequest):
    with get_db() as c: c.execute("INSERT INTO links(source_id,target_type,target_id,reason,created_at) VALUES(?,?,?,?,?)",(req.source_id,req.target_type,req.target_id,req.reason,datetime.now().isoformat()))
    return {"ok":True}

def vault_path(name):
    p=(VAULT_DIR/name).resolve()
    if not p.is_relative_to(VAULT_DIR.resolve()) or not p.is_file(): raise HTTPException(404,"File not found")
    return p

@app.get("/api/vault/{name:path}")
async def download(name:str):
    return FileResponse(vault_path(name),media_type="application/octet-stream",filename=Path(name).name)

def packet(req):
    if not req.item_ids: raise HTTPException(400,"Select items")
    with get_db() as c: rows=list(c.execute("SELECT * FROM items WHERE id IN ("+','.join('?' for _ in req.item_ids)+") ORDER BY event_at,id",req.item_ids))
    md="# C⚡S⚡H TIME TUBE\n\n"+"\n\n".join(f"## {r['event_at']} · {r['title']} · {r['status']}\n{r['content'] or ''}\nSHA256: {r['file_hash'] or ''}" for r in rows)+"\n\n## Naredni nalog\n"+(req.next_instruction or '')
    return rows,md
@app.post("/api/export/packet")
async def export_packet(req:ExportRequest): return {"markdown":packet(req)[1]}
@app.post("/api/export/zip")
async def export_zip(req:ExportRequest):
    rows,md=packet(req); b=io.BytesIO()
    with zipfile.ZipFile(b,"w",zipfile.ZIP_DEFLATED) as z:
        z.writestr("PAKET.md",md)
        for r in rows:
            if r['file_path']: z.write(vault_path(r['file_path']),"vault/"+str(r['id'])+"/"+Path(r['file_name'] or 'original.bin').name)
    b.seek(0); return StreamingResponse(b,media_type="application/zip",headers={"Content-Disposition":"attachment; filename=timetube.zip"})

@app.get("/api/technodrome")
async def get_technodrome():
    with get_db() as conn:
        return [dict(r) for r in conn.execute("SELECT * FROM technodrome_scratch ORDER BY updated_at DESC").fetchall()]

@app.post("/api/technodrome")
async def save_technodrome(item: ScratchItem):
    now_iso = datetime.now().isoformat(timespec="seconds")
    with get_db() as conn:
        cur = conn.execute(
            "INSERT INTO technodrome_scratch (label, raw_text, source_port, updated_at) VALUES (?, ?, ?, ?)",
            (item.label, item.raw_text, item.source_port, now_iso),
        )
        conn.commit()
        return {"id": cur.lastrowid, "updated_at": now_iso}

@app.delete("/api/technodrome/{scratch_id}")
async def delete_technodrome(scratch_id: int):
    with get_db() as conn:
        conn.execute("DELETE FROM technodrome_scratch WHERE id = ?", (scratch_id,))
        conn.commit()
    return {"ok": True}
