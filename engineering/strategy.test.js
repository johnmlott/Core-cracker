/* Run with Node or JavaScriptCore from the engineering directory. Spoilers. */
if(typeof require==='function'){
  require('./physics.js');
  require('./strategy.js');
}else{
  load('physics.js');
  load('strategy.js');
}
const {create,clone,simulate,shoot,preview,min,max,step}=CoreStrategy;
const angles=Array.from({length:(max-min)/step+1},(_,i)=>min+i*step);
const delayed=Array.from({length:12},(_,i)=>i*60);
const cases=[
  {id:'chain',win:[0],lose:[[11],[40]],width:10},
  {id:'scale',win:[0,64],lose:[[64,0],[64,64],[20,64]],width:10},
  {id:'aperture',win:[10,40],lose:[[40,10],[10,10],[40,40]],width:9},
  {id:'cadence',win:[[0,420]],lose:[[[0,0]],[[0,240]],[[0,660]],[[40,420]]],width:10},
  {id:'foundry',win:[0,0,68],alternate:[0,68,0],lose:[[68,0,0],[0,24,68],[0,0,35]],width:9}
];
const log=typeof print==='function'?print:console.log;
const unpack=m=>Array.isArray(m)?m:[m,0];
function check(ok,message){if(!ok)throw Error(message);}
function play(id,moves){
  const s=create(id);
  for(const move of moves)simulate(s,...unpack(move));
  return s;
}
function key(s){
  return JSON.stringify([
    s.w.bodies.slice(0,s.initialBodies).map(b=>b.active?[b.x,b.y,b.vx,b.vy]:null),
    s.w.boxes.map(b=>b.active),
    s.w.hinges.map(h=>[h.angle,h.omega]),s.w.won
  ]);
}
function replayKey(s){return JSON.stringify([key(s),s.w.impactLog]);}
for(const {id,win,lose,alternate,width} of cases){
  const victory=play(id,win);
  check(victory.w.won,id+' winning sequence');
  check(victory.w.impactLog.some(x=>x.kind==='vault'&&x.impulse>=180),id+' actual vault impact');
  for(const moves of lose)check(!play(id,moves).w.won,id+' expected loss '+JSON.stringify(moves));
  if(alternate)check(play(id,alternate).w.won,id+' alternative valid sequence');
  for(let i=0;i<10;i++)check(replayKey(play(id,win))===replayKey(victory),id+' replay');
  let smallest=Infinity;
  for(let i=0;i<win.length;i++){
    const start=play(id,win.slice(0,i));
    const [target,delay]=unpack(win[i]);
    for(const angle of [min,0,15,35,55,max,target]){
      for(const wait of id==='cadence'?[0,delay,660]:[0]){
        const before=replayKey(start),points=preview(start,angle,wait);
        check(replayKey(start)===before,id+' preview mutated live state');
        const s=clone(start);
        s.w.run(wait);
        const shot=shoot(s,angle);
        let tick=0;
        for(const point of points){
          while(tick<point.tick){s.w.step();tick++;}
          check(shot.x===point.x&&shot.y===point.y,id+' preview parity');
        }
      }
    }
    let lo=target,hi=target;
    const winsAt=angle=>play(id,win.map((move,j)=>i===j?[angle,delay]:move)).w.won;
    while(lo>min&&winsAt(lo-step))lo-=step;
    while(hi<max&&winsAt(hi+step))hi+=step;
    smallest=Math.min(smallest,hi-lo);
  }
  check(smallest>=width,id+' aiming tolerance '+smallest);
  if(id==='cadence'){
    for(const wait of [360,420,480])check(play(id,[[0,wait]]).w.won,'Expected broad timing range');
  }
  if(id==='chain'){
    const forceTransfers=victory.w.impactLog.filter(e=>e.kind==='circle-impact'&&e.impulse>150);
    check(forceTransfers.length>=3,'Chain did not transfer momentum across multiple contacts');
    check(victory.w.impactLog.some(e=>e.kind==='fracture'),'Chain did not fracture the barrier');
  }

  const moves=id==='cadence'?delayed.flatMap(wait=>angles.map(angle=>[angle,wait])):angles.map(angle=>[angle,0]);
  let frontier=[create(id)],checked=0,wins=0;
  for(let depth=1;depth<=win.length;depth++){
    const next=new Map();
    for(const s of frontier){
      for(const move of moves){
        const result=simulate(clone(s),...move);
        checked++;
        if(result.w.won){
          check(depth===win.length,id+' early shortcut');
          if(id==='cadence')check(move[1]!==0,'Timing bypass');
          if(id==='scale')check(!s.w.boxes.find(b=>b.kind==='weight').active,'No weight adjustment');
          if(id==='aperture')check(!s.w.hinges[0].brace.active,'No screen change');
          if(id==='foundry'){
            check(!result.w.boxes[1].active&&!result.w.boxes[6].active,'Foundry skipped mechanism');
            check(result.w.bodies[0].y>300,'Foundry vaulted without routing the relay');
          }
          wins++;
        }else if(depth<win.length&&result.payload.active){
          const state=key(result);
          if(!next.has(state))next.set(state,result);
        }
      }
    }
    frontier=[...next.values()];
    log(id+' depth '+depth+' checked '+checked+' distinct next states '+frontier.length);
  }
  check(wins>0,id+' no winning transitions');
  log(id+' passed. Smallest tested winning aim band '+smallest+'°. Winning transitions '+wins+'.');
}
