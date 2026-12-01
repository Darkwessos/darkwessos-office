import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, newPaper, type WallPaper } from './db';
import { movePaper, makeSuspicionThread } from './boardModel';
import { write } from './persistence';

export default function Wall() {
  const papers = useLiveQuery(() => db.papers.filter(p => !p.shelvedAt).toArray(), []) ?? [];
  const threads = useLiveQuery(() => db.threads.toArray(), []) ?? [];
  const [from, setFrom] = useState(''); const [to, setTo] = useState(''); const [note, setNote] = useState('');
  const [message, setMessage] = useState('');
  const board = useRef<HTMLDivElement>(null);
  const addPaper = async () => { const p=newPaper(); await write(()=>db.papers.add(p)); };
  const savePaper = (id:string, patch:Partial<WallPaper>) => write(()=>db.papers.update(id,{...patch,updatedAt:Date.now()})).catch(e=>setMessage(String(e)));
  const move = (p:WallPaper,dx:number,dy:number) => savePaper(p.id,movePaper(p,dx,dy));
  const shelf = (id:string) => write(()=>db.papers.update(id,{shelvedAt:Date.now()}));
  const addThread = async () => {
    try {
      const t=makeSuspicionThread(from,to,note);
      if (!papers.some(p=>p.id===from) || !papers.some(p=>p.id===to)) throw new Error('Odaberi dva papira sa zida.');
      await write(()=>db.threads.add(t)); setNote(''); setFrom(''); setTo(''); setMessage('Nit je ručno zabilježena kao sumnja.');
    } catch(e) { setMessage(e instanceof Error?e.message:String(e)); }
  };
  return <section className="surface">
    <header className="surface-heading"><div><p className="eyebrow">POVRŠINA 02</p><h1>ZID</h1><p>Papiri. Njihov položaj određuje ruka.</p></div><button className="primary" onClick={()=>void addPaper()}>+ Novi papir</button></header>
    <div className="wall-board" ref={board} aria-label="Zid s papirima">
      {papers.length===0 && <p className="wall-empty">Prazan zid. Dodaj papir i pomjeri ga rukom.</p>}
      {papers.map(p=><article className="wall-paper" key={p.id} style={{left:(p.x*100)+'%',top:(p.y*100)+'%'}}>
        <input aria-label="Naslov papira" defaultValue={p.title} key={p.id+'title'} onBlur={e=>void savePaper(p.id,{title:e.target.value})}/>
        <textarea aria-label="Sadržaj papira" defaultValue={p.body} key={p.id+'body'} onBlur={e=>void savePaper(p.id,{body:e.target.value})}/>
        <div className="paper-controls" aria-label="Ručno pomjeranje papira">
          <button aria-label="Pomjeri lijevo" onClick={()=>void move(p,-.025,0)}>←</button><button aria-label="Pomjeri gore" onClick={()=>void move(p,0,-.025)}>↑</button><button aria-label="Pomjeri dolje" onClick={()=>void move(p,0,.025)}>↓</button><button aria-label="Pomjeri desno" onClick={()=>void move(p,.025,0)}>→</button>
          <button className="shelf-button" onClick={()=>void shelf(p.id)}>Skloni</button>
        </div>
      </article>)}
    </div>
    <section className="thread-panel">
      <h2>Niti — samo sumnje koje čovjek ručno zabilježi</h2>
      <p className="muted">Blizina nije veza. Dodir nije veza. Nijedna nit ne nastaje sama.</p>
      <div className="thread-form">
        <select value={from} onChange={e=>setFrom(e.target.value)} aria-label="Prvi papir"><option value="">Prvi papir</option>{papers.map(p=><option key={p.id} value={p.id}>{p.title||'Bez naslova'}</option>)}</select>
        <select value={to} onChange={e=>setTo(e.target.value)} aria-label="Drugi papir"><option value="">Drugi papir</option>{papers.map(p=><option key={p.id} value={p.id}>{p.title||'Bez naslova'}</option>)}</select>
        <input value={note} onChange={e=>setNote(e.target.value)} placeholder="Zašto sumnjaš u vezu?" aria-label="Obrazloženje sumnje"/>
        <button onClick={()=>void addThread()}>Zabilježi sumnju</button>
      </div>
      {threads.map(t=><div className="thread-item" key={t.id}><strong>SUMNJA · RUČNA NIT</strong><span>{papers.find(p=>p.id===t.fromPaperId)?.title ?? 'Papir sklonjen'} ↔ {papers.find(p=>p.id===t.toPaperId)?.title ?? 'Papir sklonjen'}</span><p>{t.note}</p></div>)}
      {message && <p role="status" className="muted">{message}</p>}
    </section>
  </section>;
}
