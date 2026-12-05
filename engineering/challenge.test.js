/* Run with Node from engineering/: node challenge.test.js.
   JavaScriptCore runner: jsc challenge.test.js. Contains playtest spoilers. */
if(typeof require==='function'){
  require('./physics.js');
  require('./levels.js');
}else{
  load('physics.js');
  load('levels.js');
}
const {create,shoot,simulate,preview,clone,min,max,step}=CoreChallenge;
const angles=Array.from({length:1+(max-min)/step},(_,i)=>min+i*step);
const levels=[
  {level:2, win:[25,32], losses:[[32,25],[25,25],[0,32],[32,32]], minimumWidths:[3,3]},
  {level:3, win:[22,8], losses:[[8,22],[22,22],[40,8],[8,8]], minimumWidths:[8,8]},
  {level:4, win:[3,35,5], losses:[[35,3,5],[3,5,35],[5,35,65],[35,35,35]], minimumWidths:[6,10,7]}
];
function check(condition,message){if(!condition)throw Error(message);}
function play(level,...shots){return shots.reduce(simulate,create(level));}
function stateKey(s){
  const {payload,w}=s;
  return JSON.stringify([
    payload.active?[payload.x,payload.y,payload.vx,payload.vy]:null,
    w.boxes.map(b=>b.active),w.hinges.map(h=>[h.angle,h.omega]),w.won
  ]);
}
function replayKey(s){return JSON.stringify([stateKey(s),s.w.impactLog]);}
const log=typeof print==='function'?print:console.log;
for(const {level,win,losses,minimumWidths} of levels){
  const victory=play(level,...win);
  check(victory.w.won,'Winning sequence failed on '+level);
  const impacts=victory.w.impactLog;
  check(impacts.some(x=>x.kind==='circle-impact'&&x.impulse>180),'Payload transfer missing');
  check(impacts.some(x=>x.kind==='vault'&&x.impulse>=180),'Vault impact missing');
  if(level===3){
    let lastFracture=impacts.findIndex(x=>x.kind==='fracture');
    let shotBank=impacts.findIndex((x,i)=>i>lastFracture&&x.kind==='hinge-impact'&&x.impulse>300);
    check(shotBank>0,'Rotated deck should bank the final shot');
  }
  if(level===4)check(!play(level,win[1]).payload.active,'Wrong release should send the payload into the pit');
  for(const shots of losses)check(!play(level,...shots).w.won,'Expected loss on '+level+' with '+shots);
  for(let attempt=0;attempt<10;attempt++)check(replayKey(play(level,...win))===replayKey(victory),'Replay diverged');
  for(let n=0;n<win.length;n++){
    const start=play(level,...win.slice(0,n));
    for(const angle of [...win,min,max,0,20,40]){
      const before=replayKey(start);
      const path=preview(start,angle);
      check(before===replayKey(start),'Preview changed live state');
      const state=clone(start);
      const shot=shoot(state,angle);
      let tick=0;
      for(const point of path){
        while(tick<point.tick){state.w.step();tick++;}
        check(point.x===shot.x&&point.y===shot.y,'Preview and replay diverged');
      }
    }
    let below=win[n], above=win[n];
    const success=a=>{
      const shots=[...win];shots[n]=a;
      return play(level,...shots).w.won;
    };
    while(below>min&&success(below-step))below-=step;
    while(above<max&&success(above+step))above+=step;
    check(above-below>=minimumWidths[n],'Aim window too narrow on level '+level+', shot '+n+': '+[below,above]);
    log('Level '+level+' aim width, shot '+(n+1)+': '+(above-below)+'°');
  }
  let frontier=[create(level)], tested=0, winning=0;
  for(let depth=1;depth<=win.length;depth++){
    const next=new Map();
    for(const state of frontier){
      for(const angle of angles){
        const result=simulate(clone(state),angle);
        tested++;
        if(result.w.won){
          check(depth===win.length,'Early win on level '+level+' at depth '+depth);
          if(level===2)check(state.w.boxes.some(b=>b.kind==='shelf'&&!b.active),'Divider shortcut');
          if(level===3)check(state.w.hinges[0].angle>1,'Deck shortcut');
          if(level===4)check(state.w.hinges.every(h=>!h.brace.active),'Interlock shortcut');
          winning++;
        }else if(depth<win.length&&result.payload.active){
          const key=stateKey(result);
          if(!next.has(key))next.set(key,result);
        }
      }
    }
    frontier=[...next.values()];
    log('Level '+level+', depth '+depth+', cumulative transitions '+tested+', surviving distinct states '+frontier.length);
  }
  check(winning>0,'No validated winning transitions');
  log('Level '+level+' passed tested gameplay, preview and replay cases ('+winning+' winning transitions).');
}
