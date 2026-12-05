/* Run: node engineering/physics.test.js */
const assert=require('node:assert/strict');
const P=require('./physics.js');
function simulate(tray,angle,shoot=true){const {w}=P.demo(tray);if(shoot)P.fire(w,angle);w.run(1100);return w}
const good=simulate(190,40);
assert.equal(good.won,true,'falling heavy payload should break vault when catcher is away');
assert.equal(good.impactLog.filter(x=>x.kind==='fracture').length,1);
const blocked=simulate(310,40);
assert.equal(blocked.won,false,'moving only catcher geometry should prevent victory');
assert.equal(blocked.impactLog.filter(x=>x.kind==='fracture').length,1);
assert.equal(simulate(190,46).won,false,'missed shelf must not win');
assert.equal(simulate(190,0).won,false,'light projectile cannot destroy heavy vault directly');
assert.equal(simulate(190,40,false).won,false,'structure remains stable without shooting');
for(const x of [190,310]){const a=simulate(x,40),b=simulate(x,40);assert.deepEqual(a.impactLog,b.impactLog,'simulation must be deterministic')}
console.log('PASS: success, catcher obstruction, missed shot, direct-shot resistance, idle stability, determinism');
