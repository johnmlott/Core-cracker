/* Rotating constraint regression, run with Node alongside physics.test.js */
const assert=require('node:assert/strict');
const P=require('./physics.js');
function experiment(y,v){const w=P.world({gravity:0}),h=w.hinge(250,200,100,{inertia:1000});w.circle(330,y,8,5,0,v);w.run(200);return {angle:h.angle,events:w.impactLog.filter(e=>e.kind==='hinge-impact').length}}
const impact=experiment(160,240),miss=experiment(80,240);
assert.ok(impact.events>0,'collision must generate hinge impulse');
assert.ok(Math.abs(impact.angle)>.05,'collision must rotate hinge');
assert.equal(miss.events,0,'missing geometry must not rotate hinge');
assert.equal(miss.angle,0);
assert.deepEqual(experiment(160,240),impact,'hinge simulation must replay deterministically');
console.log('PASS: rotating constraint collision, miss, deterministic replay');
