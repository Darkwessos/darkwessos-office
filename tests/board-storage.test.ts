import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { db } from '../src/db';
import { initializeContext } from '../src/context';
import { makeSuspicionThread } from '../src/boardModel';
import { snapshot, importBackup, hashText } from '../src/backupData';

Object.defineProperty(globalThis,'localStorage',{value:{getItem:()=>null}});
test('schema 3 backup preserves papers and manually marked suspicion threads',async()=>{
 await db.delete();await db.open();await initializeContext();
 const a={id:'paper-a',title:'Prvi',body:'',x:.1,y:.2,createdAt:1,updatedAt:1,shelvedAt:null};
 const b={id:'paper-b',title:'Drugi',body:'',x:.4,y:.5,createdAt:2,updatedAt:2,shelvedAt:null};
 await db.papers.bulkAdd([a,b]);await db.threads.add(makeSuspicionThread(a.id,b.id,'Moguća veza; nije potvrđena.'));
 const original=await snapshot();const payload=JSON.stringify(original);
 const file=new File([JSON.stringify({app:'darkwessos-office',schema:3,payload,checksum:await hashText(payload)})],'sto.json');
 await db.papers.update(a.id,{title:'Izmijenjeno'});await importBackup(file);
 assert.deepEqual(await db.papers.toArray(),original.papers);
 assert.deepEqual(await db.threads.toArray(),original.threads);
 const broken=structuredClone(original) as any;broken.threads[0].suspicion=false;
 const badPayload=JSON.stringify(broken);
 const bad=new File([JSON.stringify({app:'darkwessos-office',schema:3,payload:badPayload,checksum:await hashText(badPayload)})],'bad.json');
 await assert.rejects(importBackup(bad),/ručna nit sumnje/);
 assert.deepEqual(await db.threads.toArray(),original.threads);
 await db.delete();
});
