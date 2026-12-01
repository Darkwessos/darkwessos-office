import type { SuspicionThread, WallPaper } from './db';

export function movePaper(paper: WallPaper, dx: number, dy: number): WallPaper {
  return { ...paper, x: Math.max(0, Math.min(0.58, paper.x + dx)), y: Math.max(0, Math.min(0.7, paper.y + dy)), updatedAt: Date.now() };
}

export function makeSuspicionThread(fromPaperId: string, toPaperId: string, note: string): SuspicionThread {
  if (!fromPaperId || !toPaperId || fromPaperId === toPaperId) throw new Error('Nit mora povezivati dva različita papira.');
  if (!note.trim()) throw new Error('Opiši zašto sumnjaš u ovu vezu.');
  return { id: crypto.randomUUID(), fromPaperId, toPaperId, note: note.trim(), suspicion: true, createdAt: Date.now() };
}
