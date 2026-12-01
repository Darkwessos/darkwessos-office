import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type ActiveContext } from './db';
import { initializeContext } from './context';
import { storageState, subscribeStorage, flush, retryFailed } from './persistence';
import { installNativeLifecycle, exitNative } from './native';
import Story from './Story';
import Wall from './Wall';
import Kanta from './Kanta';

type Surface='TEFTER'|'ZID'|'KANTA';
const surfaces:Surface[]=['TEFTER','ZID','KANTA'];
export default function App() {
  const [ready,setReady]=useState(false); const [surface,setSurface]=useState<Surface>('TEFTER');
  const [fatal,setFatal]=useState(''); const [saving,setSaving]=useState(storageState());
  const context=useLiveQuery(async()=>(await db.meta.get('activeContext'))?.value as ActiveContext|undefined);
  useEffect(()=>subscribeStorage(()=>setSaving(storageState())),[]);
  useEffect(()=>{void initializeContext().then(()=>setReady(true)).catch(e=>setFatal(String(e)));},[]);
  useEffect(()=>{
    let disposed=false; let cleanup:(()=>void)|undefined;
    void installNativeLifecycle(async()=>{
      const focused=document.activeElement as HTMLElement|null;
      if(focused?.matches('input, textarea, [contenteditable="true"]')){focused.blur();await flush();return;}
      await flush();
      if(surface!=='TEFTER'){setSurface('TEFTER');return;}
      if(confirm('Zatvoriti sto? Lokalni upisi su završeni.')) await exitNative();
    },setFatal).then(remove=>{if(disposed)remove();else cleanup=remove;}).catch(e=>setFatal(String(e)));
    return()=>{disposed=true;cleanup?.();};
  },[surface]);
  const go=async(next:Surface)=>{try{await flush();setSurface(next);}catch(e){setFatal('Promjena površine zaustavljena: '+String(e));}};
  if(!ready||!context)return <main className="loading"><h1>DARKWESSOS</h1><p role="alert">{fatal||'Otvaram lokalni sto…'}</p></main>;
  return <div className="app">
    <header className="topbar"><div><p className="eyebrow">DARKWESSOS</p><h1>STO</h1></div><span role="status" className={saving.error?'warn':'muted'}>{saving.error?'Greška spremanja':saving.pending?'Spremam…':'Sačuvano lokalno'}</span></header>
    {saving.error&&<button className="retry-banner" onClick={()=>void retryFailed().catch(e=>setFatal(String(e)))}>Ponovi spremanje</button>}
    {fatal&&<p role="alert" className="error-line">{fatal}</p>}
    <nav className="surface-nav" aria-label="Površine">{surfaces.map(s=><button key={s} className={surface===s?'active':''} onClick={()=>void go(s)}>{s}</button>)}</nav>
    <main className="content">{surface==='TEFTER'?<Story context={context}/>:surface==='ZID'?<Wall/>:<Kanta/>}</main>
    <footer className="motto">ČOVJEK PROĐE. TRAG OSTANE.</footer>
  </div>;
}
