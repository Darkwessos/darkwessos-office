import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { write } from './persistence';
import { setNativeTransferBusy } from './native';
import { exportBackup, exportMarkdown, prepareBackup, restorePreparedBackup } from './backup';
import { exportMessage } from './exportFlow';

export default function Kanta() {
  const scenes=useLiveQuery(()=>db.scenes.filter(s=>s.deletedAt!=null).toArray(),[])??[];
  const papers=useLiveQuery(()=>db.papers.filter(p=>p.shelvedAt!=null).toArray(),[])??[];
  const [message,setMessage]=useState('');const[busy,setBusy]=useState(false);const file=useRef<HTMLInputElement>(null);
  useEffect(()=>{setNativeTransferBusy(busy);return()=>setNativeTransferBusy(false);},[busy]);
  const restoreScene=(id:string)=>write(()=>db.scenes.update(id,{deletedAt:null}));
  const restorePaper=(id:string)=>write(()=>db.papers.update(id,{shelvedAt:null}));
  const runExport=async(fn:typeof exportBackup)=>{setBusy(true);setMessage('Pripremam kopiju…');try{setMessage(exportMessage(await fn()));}catch(e){setMessage(e instanceof Error?e.message:String(e));}finally{setBusy(false);}};
  const restore=async(f?:File)=>{if(!f){setMessage('Uvoz otkazan. Podaci nisu promijenjeni.');return;}setBusy(true);try{const prepared=await prepareBackup(f);if(!confirm('Kopija je provjerena ('+prepared.count+' zapisa). Zamijeniti trenutno lokalno stanje sadržajem kopije?')){setMessage('Uvoz otkazan. Podaci nisu promijenjeni.');return;}await restorePreparedBackup(prepared);setMessage('Kopija je vraćena.');location.reload();}catch(e){setMessage(e instanceof Error?e.message:String(e));}finally{setBusy(false);}};
  return <section className="surface">
    <header className="surface-heading"><div><p className="eyebrow">POVRŠINA 03</p><h1>KANTA</h1><p>Sklonjeno sa stola. Ništa ovdje nije obrisano.</p></div></header>
    <div className="kanta-columns">
      <section><h2>Prizori iz TEFTERA</h2>{scenes.length===0&&<p className="muted">Nema sklonjenih prizora.</p>}{scenes.map(s=><article className="kanta-item" key={s.id}><strong>{s.title||'Bez naslova'}</strong><p>{s.wordCount} riječi</p><button onClick={()=>void restoreScene(s.id)}>Vrati u TEFTER</button></article>)}</section>
      <section><h2>Papiri sa ZIDA</h2>{papers.length===0&&<p className="muted">Nema sklonjenih papira.</p>}{papers.map(p=><article className="kanta-item" key={p.id}><strong>{p.title||'Bez naslova'}</strong><p>{p.body.slice(0,180)}</p><button onClick={()=>void restorePaper(p.id)}>Vrati na ZID</button></article>)}</section>
    </div>
    <section className="backup-panel"><h2>Vanjska kopija</h2><p className="muted">Kopija čuva rukopise, revizije, papire i ručno zabilježene niti. Uvoz zamjenjuje trenutno lokalno stanje tek nakon potvrde.</p>
      <div className="backup-actions"><button className="primary" disabled={busy} onClick={()=>void runExport(exportBackup)}>Izvezi cijelu kopiju</button><button disabled={busy} onClick={()=>file.current?.click()}>Obnovi iz kopije</button><button disabled={busy} onClick={()=>void runExport(exportMarkdown)}>Izvezi TEFTER u Markdown</button><input ref={file} type="file" accept="application/json" hidden onChange={e=>{void restore(e.target.files?.[0]);e.target.value='';}}/></div>
      {message&&<p role="status" className="muted">{message}</p>}{busy&&<div className="transfer-busy" role="alert">Pripremam ili vraćam kopiju. Ne zatvaraj aplikaciju.</div>}
    </section>
  </section>;
}
