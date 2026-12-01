import Dexie, { type Table } from 'dexie';

export const PROJECT_ID = 'darkwessos';
export type SyncState = 'local' | 'pending' | 'synced';
interface Syncable { id: string; projectId: string; createdAt: number; updatedAt: number; revision: number; syncState: SyncState; deletedAt?: number | null }
export interface Scene extends Syncable { title: string; content: any[]; notes: string; status: 'draft' | 'revision' | 'final'; wordCount: number }
export interface Note extends Syncable { title: string; body: string }
export interface Revision { id: string; sceneId: string; title: string; content: any[]; createdAt: number }
export interface Source { id: string; projectId: string; name: string; text: string; sha256: string; importedAt: number }
export interface Meta { key: string; value: any }
export interface Card { id: string; kind: string; name: string; text: string; x?: number; y?: number; status?: 'TEST'; canonStatus?: 'NON_CANON'; geometryState?: 'SCHEMATIC'; sourceNote?: string; impulse?: string }
export interface VisualResult { id: string; prompt: string; characterIds: string[]; situationId: string; locationId: string | null; status: 'TEST'; createdAt: number }
export interface WallPaper { id: string; title: string; body: string; x: number; y: number; createdAt: number; updatedAt: number; shelvedAt?: number | null }
export interface SuspicionThread { id: string; fromPaperId: string; toPaperId: string; note: string; suspicion: true; createdAt: number }
class OfficeDB extends Dexie {
  cards!: Table<Card, string>; visuals!: Table<VisualResult, string>; scenes!: Table<Scene, string>;
  notes!: Table<Note, string>; revisions!: Table<Revision, string>; sources!: Table<Source, string>;
  meta!: Table<Meta, string>; papers!: Table<WallPaper, string>; threads!: Table<SuspicionThread, string>;
  constructor() {
    super('darkwessos-office');
    this.version(1).stores({ scenes:'id,projectId,createdAt,updatedAt,syncState,deletedAt', notes:'id,projectId,updatedAt,deletedAt', revisions:'id,sceneId,createdAt', sources:'id,name,importedAt', meta:'key' });
    this.version(2).stores({ cards:'id,kind', visuals:'id,createdAt' });
    this.version(3).stores({ papers:'id,createdAt,shelvedAt', threads:'id,fromPaperId,toPaperId,createdAt' });
  }
}
export const db = new OfficeDB();
export const uid = () => crypto.randomUUID();
export const touch = (x: Syncable) => { x.updatedAt=Date.now(); x.revision++; x.syncState='pending'; };
const base = (): Syncable => { const t=Date.now(); return { id:uid(), projectId:PROJECT_ID, createdAt:t, updatedAt:t, revision:1, syncState:'local', deletedAt:null }; };
export const newScene = (): Scene => ({ ...base(), title:'Novi prizor', content:[], notes:'', status:'draft', wordCount:0 });
export const newNote = (): Note => ({ ...base(), title:'Nova bilješka', body:'' });
export const newPaper = (): WallPaper => ({ id:uid(), title:'Novi papir', body:'', x:.05, y:.05, createdAt:Date.now(), updatedAt:Date.now(), shelvedAt:null });
export function textOf(blocks:any[]):string {
  const visit=(v:any):string => { if(Array.isArray(v)) return v.map(visit).join(' '); if(!v||typeof v!=='object') return ''; if(typeof v.text==='string') return v.text; return ['content','children','rows','cells'].map(k=>visit(v[k])).join(' '); };
  return visit(blocks);
}
export type OfficePage='STORY'|'WORKSHOP'|'ATLAS'|'MORE';
export interface ActiveContext { page:OfficePage; sceneId:string|null; selectedCharacters:string[]; situationId:string|null; locationId:string|null; prompt:string; task:string; cursors:Record<string,string> }
export const emptyContext=():ActiveContext=>({page:'STORY',sceneId:null,selectedCharacters:[],situationId:null,locationId:null,prompt:'',task:'',cursors:{}});
