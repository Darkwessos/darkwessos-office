import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { write } from './persistence';

export default function Kanta() {
  const scenes=useLiveQuery(()=>db.scenes.filter(s=>s.deletedAt!=null).toArray(),[])??[];
  const papers=useLiveQuery(()=>db.papers.filter(p=>p.shelvedAt!=null).toArray(),[])??[];
  const restoreScene=(id:string)=>write(()=>db.scenes.update(id,{deletedAt:null}));
  const restorePaper=(id:string)=>write(()=>db.papers.update(id,{shelvedAt:null}));
  return <section className="surface">
    <header className="surface-heading"><div><p className="eyebrow">POVRŠINA 03</p><h1>KANTA</h1><p>Sklonjeno sa stola. Ništa ovdje nije obrisano.</p></div></header>
    <div className="kanta-columns">
      <section><h2>Prizori iz TEFTERA</h2>{scenes.length===0&&<p className="muted">Nema sklonjenih prizora.</p>}{scenes.map(s=><article className="kanta-item" key={s.id}><strong>{s.title||'Bez naslova'}</strong><p>{s.wordCount} riječi</p><button onClick={()=>void restoreScene(s.id)}>Vrati u TEFTER</button></article>)}</section>
      <section><h2>Papiri sa ZIDA</h2>{papers.length===0&&<p className="muted">Nema sklonjenih papira.</p>}{papers.map(p=><article className="kanta-item" key={p.id}><strong>{p.title||'Bez naslova'}</strong><p>{p.body.slice(0,180)}</p><button onClick={()=>void restorePaper(p.id)}>Vrati na ZID</button></article>)}</section>
    </div>
  </section>;
}
