/* Run with Node from engineering/: node switchback.test.js.
   JavaScriptCore also works: jsc switchback.test.js. Test cases contain spoilers. */
if(typeof require==='function'){
  require('./physics.js');
  require('./switchback.js');
}else{
  load('physics.js');
  load('switchback.js');
}
const {create,shoot,simulate,preview}=Switchback;
function assert(condition,message){
  if(!condition)throw new Error(message);
}
function play(...angles){
  return angles.reduce(simulate,create());
}
function snapshot(s){
  return JSON.stringify({
    bodies:s.w.bodies, boxes:s.w.boxes, hinges:s.w.hinges,
    won:s.w.won, impacts:s.w.impactLog
  });
}
const winning=play(10,42);
assert(winning.w.won,'Planned sequence must release the gem');
assert(winning.w.impactLog.some(e=>e.kind==='vault'&&e.impulse>=180),'Victory needs a physical vault impact');
assert(play(10).shelf.active&&play(10).ramp.angle<-.9,'First shot must reposition the ramp with the payload supported');
assert(!play(42).shelf.active&&play(42).payload.x>480,'Obvious opening must route the payload to the catch bin');
for(const angles of [[42,10],[10,39],[10,10],[42,42],[0,0],[65,42],[-12,42]]){
  assert(!play(...angles).w.won,'Losing strategy won: '+angles);
}
for(let i=0;i<12;i++)assert(snapshot(play(10,42))===snapshot(winning),'Replay diverged');
for(const opening of [[],[10],[42]]){
  for(const angle of [-12,0,10,22.25,39,42,65]){
    const s=play(...opening);
    const before=snapshot(s);
    const points=preview(s,angle);
    assert(before===snapshot(s),'Preview mutated the board');
    const shot=shoot(s,angle);
    for(let i=1,j=1;j<points.length;i++){
      const {vx,vy}=shot;
      s.w.step();
      const hit=!shot.active||Math.abs(shot.vx-vx)>1e-6||
        Math.abs(shot.vy-vy-s.w.gravity*s.w.dt)>1e-6;
      if(hit||i%5===0){
        const p=points[j++];
        assert(p.x===shot.x&&p.y===shot.y,'Preview disagrees with physics replay');
      }
    }
  }
}
const angles=Array.from({length:309},(_,i)=>-12+i*.25);
let wins=0;
for(const a of angles){
  const first=play(a);
  assert(!first.w.won,'Single-shot shortcut: '+a);
  for(const b of angles){
    if(!play(a,b).w.won)continue;
    assert(first.shelf.active&&first.ramp.angle<-.7,'Geometry shortcut: '+[a,b]);
    wins++;
  }
}
assert(wins>100,'Winning aim range unexpectedly narrow');
const report='Passed '+angles.length+' single shots and '+angles.length**2+
  ' pairs ('+wins+' wins), plus preview parity, replay, and named strategies.';
if(typeof print==='function')print(report);else console.log(report);
