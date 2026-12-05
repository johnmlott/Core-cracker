const assert=require('node:assert/strict');const P=require('./physics.js');
function play(angles){const {w,payload}=P.structuralPuzzle();const states=[];for(const angle of angles){P.fire(w,angle);w.run(576);states.push({won:w.won,fractures:w.impactLog.filter(e=>e.kind==='fracture').length,payloadY:payload.y})}return {won:w.won,states,log:w.impactLog}}
const good=play([40,16]);assert.equal(good.states[0].won,false);assert.equal(good.states[0].fractures,1);assert.equal(good.won,true);assert.equal(good.states[1].fractures,2);
for(const seq of [[16,40],[40,40],[16,16],[0,0],[40,0],[0,40],[46,16],[40,20]])assert.equal(play(seq).won,false,'unintended win '+seq);
assert.deepEqual(play([40,16]),good,'deterministic replay');
assert.deepEqual(play([40,16]),good,'reset returns identical physics state');
const w=P.structuralPuzzle().w;w.run(576);assert.equal(w.won,false,'idle cannot win');
console.log('PASS: winning sequence, intermediate state, reversed order, 7 other losing sequences, deterministic reset, idle stability');
