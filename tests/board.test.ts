import { test } from 'node:test';
import assert from 'node:assert/strict';
import { movePaper, makeSuspicionThread } from '../src/boardModel.ts';

const paper={id:'paper-a',title:'A',body:'',x:.4,y:.4,createdAt:1,updatedAt:1};
test('ZID position changes only after an explicit manual move',()=>{
  const moved=movePaper(paper,.1,-.1);
  assert.equal(moved.x,.5); assert.equal(moved.y,.30000000000000004);
  assert.equal(paper.x,.4); assert.equal(paper.y,.4);
});
test('manual thread is explicitly marked as suspicion and names two papers',()=>{
  const thread=makeSuspicionThread('paper-a','paper-b',' Blizina nije dokaz. ');
  assert.equal(thread.fromPaperId,'paper-a'); assert.equal(thread.toPaperId,'paper-b');
  assert.equal(thread.suspicion,true); assert.equal(thread.note,'Blizina nije dokaz.');
});
test('thread cannot be inferred from proximity or connect a paper to itself',()=>{
  assert.throws(()=>makeSuspicionThread('paper-a','paper-a','sumnja'),/dva različita papira/);
  assert.throws(()=>makeSuspicionThread('paper-a','paper-b','  '),/sumnjaš/);
});
