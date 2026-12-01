import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCreateBlockNote } from '@blocknote/react';
import { BlockNoteView } from '@blocknote/mantine';
import '@blocknote/core/fonts/inter.css';
import '@blocknote/mantine/style.css';
import { db, newScene, textOf, touch, uid, type Scene, type ActiveContext } from './db';
import { updateContext } from './context';
import { write } from './persistence';

function Editor({scene,context,onState}:{scene:Scene;context:ActiveContext;onState:(s:string)=>void}) {
  const editor=useCreateBlockNote({initialContent:scene.content.length?scene.content as any:undefined});
  const lastRev=useRef(0);
  useEffect(()=>{const block=context.cursors[scene.id];if(block){try{editor.setTextCursorPosition(block,'end');}catch{}}},[editor,scene.id]);
  return <BlockNoteView editor={editor} theme="dark"
    onSelectionChange={()=>{try{const block=editor.getTextCursorPosition().block.id;void write(async()=>{const current=(await db.meta.get('activeContext'))!.value as ActiveContext;if(current.cursors[scene.id]!==block)await db.meta.put({key:'activeContext',value:{...current,cursors:{...current.cursors,[scene.id]:block}}});}).catch(()=>onState('Greška spremanja položaja'));}catch{}}}
    onChange={()=>{const content=JSON.parse(JSON.stringify(editor.document));onState('Spremam…');void write(()=>db.transaction('rw',db.scenes,db.revisions,async()=>{const current=await db.scenes.get(scene.id);if(!current||current.deletedAt)throw new Error('Prizor nije dostupan.');const now=Date.now();if(now-lastRev.current>600000){await db.revisions.put({id:uid(),sceneId:scene.id,title:current.title,content:current.content,createdAt:now});lastRev.current=now;}const next={...current,content,wordCount:textOf(content).split(/\s+/).filter(Boolean).length};touch(next);await db.scenes.put(next);})).then(()=>onState('Sačuvano lokalno'),()=>onState('Greška spremanja — kopiraj tekst prije zatvaranja.'));}}/>;
}
export default function Story({context}:{context:ActiveContext}) {
  const scenes=useLiveQuery(()=>db.scenes.orderBy('createdAt').filter(s=>!s.deletedAt).toArray(),[]);
  const [state,setState]=useState('');
  const id=context.sceneId;
  const current=scenes?.find(s=>s.id===id)??scenes?.[0];
  const setId=(sceneId:string|null)=>updateContext({sceneId}).catch(()=>setState('Greška spremanja konteksta'));
  useEffect(()=>{if(current&&current.id!==id)void setId(current.id);},[current?.id,id]);
  const patch=(fn:(s:Scene)=>void)=>current&&write(()=>db.scenes.where('id').equals(current.id).modify(s=>{fn(s);touch(s);})).catch(()=>setState('Greška spremanja'));
  const create=async()=>{const s=newScene();await write(()=>db.scenes.add(s));await setId(s.id);};
  const shelf=async()=>{if(!current)return;await write(()=>db.scenes.update(current.id,{deletedAt:Date.now()}));await setId(null);};
  if(!scenes)return <p className="muted">Učitavam TEFTER…</p>;
  if(!current)return <section className="surface"><header className="surface-heading"><div><p className="eyebrow">POVRŠINA 01</p><h1>TEFTER</h1><p>Tekst i slike. Rukopis ostaje rukopis.</p></div><button className="primary" onClick={()=>void create()}>+ Novi papir</button></header><p className="empty-note">TEFTER je prazan. Počni gdje želiš.</p></section>;
  return <section className="surface">
    <header className="surface-heading"><div><p className="eyebrow">POVRŠINA 01</p><h1>TEFTER</h1><p>Tekst i slike. Bez automatskog tumačenja.</p></div><button className="primary" onClick={()=>void create()}>+ Novi prizor</button></header>
    <div className="tefter-toolbar"><select value={current.id} onChange={e=>void setId(e.target.value)} aria-label="Odaberi prizor">{scenes.map(s=><option key={s.id} value={s.id}>{s.title||'Bez naslova'}</option>)}</select><button className="quiet" onClick={()=>void shelf()}>Skloni u KANTU</button></div>
    <input className="title" key={current.id+'title'} defaultValue={current.title} aria-label="Naslov prizora" placeholder="Naslov" onBlur={e=>{const v=e.target.value;void patch(s=>{s.title=v;});}}/>
    <p className="meta">{current.wordCount} riječi · {state||'Sačuvano lokalno'}</p>
    <div className="editor"><Editor key={current.id} scene={current} context={context} onState={setState}/></div>
    <details className="notes"><summary>Bilješke uz prizor</summary><textarea key={current.id+'notes'} defaultValue={current.notes} placeholder="Bilješke odvojene od rukopisa…" onBlur={e=>{const v=e.target.value;void patch(s=>{s.notes=v;});}}/></details>
  </section>;
}
