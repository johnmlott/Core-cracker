(function(root){
"use strict";
const {world,fire}=root.CorePhysics;
const min=-12,max=74,step=.5,dt=1/240;
const wall=(w,x,y,width,height)=>w.box(x,y,width,height);
const wood=(w,x,y,width,height,force=650,kind='wood')=>w.box(x,y,width,height,{kind,breakImpulse:force});
const vault=(w,x,y,width,height)=>w.box(x,y,width,height,{kind:'vault',minMass:4});
const ball=(w,x,y,r,m)=>w.circle(x,y,r,m);
const floor=(w,y=445)=>wall(w,0,y,580,465-y);
const rail=(w,x,y,length,angle)=>w.hinge(x,y,length,{angle,minAngle:angle,maxAngle:angle});
function shutter(w,x,y,height,travel,phase=0){
  const gate=w.box(x,y,20,height,{kind:'shutter'});
  return {gate,y,travel,phase};
}
function balance(w,x,y,length,weights,limit=.46){
  const moment=weights.reduce((sum,weight)=>sum+weight.x*weight.m,0);
  const beam=w.hinge(x,y,length,{angle:Math.sign(moment)*limit,minAngle:-limit,maxAngle:limit,inertia:45000,damping:.995});
  beam.backLength=length;
  return {beam,weights};
}
function weight(w,x,y,offset,mass){
  return {box:wood(w,x,y,34,37+mass*8,600,'weight'),x:offset,m:mass,gap:13};
}
function chain(w){
  floor(w);
  const lock=wood(w,278,380,18,65,700);
  wall(w,358,345,14,58);
  const payload=ball(w,454,428,17,5);
  ball(w,217,431,14,3);
  ball(w,333,430,15,4);
  const gem=vault(w,529,400,35,45);
  return {payload,vault:gem,ammo:1,origin:{x:44,y:423}};
}
function scale(w){
  floor(w);
  const rig=balance(w,303,306,150,[weight(w,149,319,-137,7),weight(w,423,319,137,3),weight(w,217,319,-70,2)]);
  wood(w,101,214,318,12,615);
  const payload=ball(w,366,199,15,5);
  const gem=vault(w,498,386,58,59);
  wall(w,219,363,20,82);
  wall(w,302,163,120,14);
  wall(w,402,174,14,66);
  return {payload,vault:gem,ammo:2,rigs:[rig]};
}
function aperture(w){
  floor(w);
  const brace=wood(w,214,344,50,75,600);
  const screen=w.hinge(225,223,100,{angle:1.32,minAngle:-1.30,maxAngle:1.32,gravityTorque:-430000,inertia:28000,damping:.994});
  screen.brace=brace;
  wall(w,220,200,226,15);
  wall(w,454,198,14,20);
  wall(w,284,265,105,14);
  const payload=ball(w,365,243,22,5);
  const gem=vault(w,477,337,75,108);
  return {payload,vault:gem,ammo:2};
}
function cadence(w){
  floor(w);
  const first=shutter(w,244,215,153,116,.45);
  const second=shutter(w,333,233,137,104,.13);
  wall(w,235,203,115,12);
  wall(w,368,339,68,10);
  const payload=ball(w,408,429,16,5);
  const gem=vault(w,499,388,62,57);
  return {payload,vault:gem,ammo:1,gates:[first,second],origin:{x:44,y:410},speed:790};
}
function foundry(w){
  floor(w);
  const rig=balance(w,270,302,147,[weight(w,112,315,-139,7),{...weight(w,389,315,137,3),gap:-30}]);
  wood(w,68,199,314,12,620);
  wall(w,294,150,124,14);
  wall(w,403,166,14,62);
  const relay=ball(w,350,184,15,5);
  const payload=ball(w,491,429,16,5);
  wood(w,408,250,15,195,1350);
  wall(w,423,386,15,59);
  wall(w,459,338,89,22);

  const gem=vault(w,541,388,35,57);
  return {payload,vault:gem,ammo:3,rigs:[rig]};
}
const layouts={chain,scale,aperture,cadence,foundry};
function create(id){
  const w=world({circleContacts:true});
  const s={id,w,origin:{x:44,y:397},speed:980,ticks:720,gates:[],rigs:[],...layouts[id](w)};
  s.initialBodies=w.bodies.length;
  const integrate=w.step;
  const updateRig=()=>{
    for(const {gate,y,travel,phase} of s.gates){
      gate.y=y+travel*(1-Math.cos(2*Math.PI*(w.time/3+phase)))/2;
    }
    for(const {beam,weights} of s.rigs){
      for(const {box,x,gap} of weights){
        if(gap===undefined)continue;
        box.x=beam.x+x*Math.cos(beam.angle)-box.w/2;
        box.y=beam.y+x*Math.sin(beam.angle)+gap;
      }
      beam.gravityTorque=640*weights.reduce((sum,{box,x,m})=>sum+(box.active?x*m:0),0);
    }
  };
  updateRig();
  w.step=()=>{updateRig();integrate();};
  return s;
}
function shoot(s,angle){return fire(s.w,angle,s.origin,s.speed);}
function simulate(s,angle,delay=0){
  s.w.run(delay);
  const shot=shoot(s,angle);
  s.w.run(s.ticks);
  shot.active=false;
  return s;
}
function clone(s){
  const copy=create(s.id);
  const a=copy.w,b=s.w;
  a.shots=b.shots;a.won=b.won;a.time=b.time;
  a.bodies.forEach((body,i)=>Object.assign(body,b.bodies[i]));
  a.boxes.forEach((box,i)=>Object.assign(box,b.boxes[i]));
  a.hinges.forEach((hinge,i)=>{const {brace,...pose}=b.hinges[i];Object.assign(hinge,pose);});
  return copy;
}
function preview(s,angle,delay=0){
  const copy=clone(s);
  copy.w.run(delay);
  const shot=shoot(copy,angle);
  const path=[{...s.origin,tick:0}];
  for(let tick=1;tick<=360;tick++){
    const {vx,vy}=shot;
    copy.w.step();
    const contact=Math.abs(vx-shot.vx)>1e-6||Math.abs(vy+copy.w.gravity*dt-shot.vy)>1e-6;
    if(tick%6===0||contact||!shot.active)path.push({x:shot.x,y:shot.y,tick,contact});
    if(!shot.active||shot.x<0||shot.x>580||shot.y>465||Math.hypot(shot.vx,shot.vy)<25)break;
  }
  return path;
}
root.CoreStrategy={create,shoot,simulate,preview,clone,min,max,step};
})(globalThis);
