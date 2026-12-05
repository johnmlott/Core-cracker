(function(root){
"use strict";
const {world,fire}=root.CorePhysics;
const origin={x:44,y:397}, ticks=720, speed=980, min=-12, max=65, step=.25;
const wall=(w,x,y,width,height,props)=>w.box(x,y,width,height,props);
const wood=(w,x,y,width,height,breakImpulse=600,extra={})=>w.box(x,y,width,height,{kind:'shelf',breakImpulse,...extra});
const boxVault=(w,x,y,width,height)=>w.box(x,y,width,height,{kind:'vault',minMass:4});

function bank(w){
  // The steel face returns a shot into the back of the ram's pocket.
  wall(w,508,235,18,113,{kind:'reflector',restitution:.85});
  wall(w,508,348,18,97);

  wall(w,260,352,125,12);
  wall(w,260,364,16,51);
  wood(w,407,334,16,111,850);
  const payload=w.circle(337,431,14,5);
  const vault=boxVault(w,178,404,39,41);
  return {vault,payload,ammo:2};
}
function counterweight(w){
  const brace=wood(w,294,317,24,48,640,{kind:'brace'});
  const deck=w.hinge(226,310,146,{angle:0,minAngle:0,maxAngle:1.09,inertia:36000,gravityTorque:175000,damping:.995});
  deck.brace=brace;
  const payload=w.circle(326,294,12,5);
  wall(w,132,401,18,44);
  const vault=boxVault(w,469,389,57,56);
  wall(w,360,347,145,12);
  return {vault,payload,ammo:2};
}
function interlock(w){
  const upperBrace=wood(w,290,256,22,48,590,{kind:'brace'});
  const lowerBrace=wood(w,348,349,23,85,700,{kind:'brace'});
  const upper=w.hinge(180,250,207,{angle:0,minAngle:0,maxAngle:1.43,inertia:25000,gravityTorque:240000,damping:.996});
  const lower=w.hinge(404,313,94,{angle:2.59,minAngle:1.51,maxAngle:2.59,inertia:33000,gravityTorque:240000,damping:.994});
  upper.brace=upperBrace;
  lower.brace=lowerBrace;
  const payload=w.circle(345,232,14,5);
  const vault=boxVault(w,502,388,54,57);
  wall(w,130,410,18,35);
  wall(w,427,326,15,79);
  return {vault,payload,ammo:3};
}
const layouts={2:bank,3:counterweight,4:interlock};
function create(level){
  const w=world({circleContacts:true});
  if(level===4){
    wall(w,0,445,166,20);
    wall(w,277,445,303,20);
  }else wall(w,0,445,580,20);
  return {level,w,...layouts[level](w)};
}
function shotSpeed(level){return level===2?650:speed;}
function shoot(s,angle){return fire(s.w,angle,origin,shotSpeed(s.level));}
function simulate(s,angle){
  const ball=shoot(s,angle);
  s.w.run(ticks);
  ball.active=false;
  return s;
}
function clone(s){
  const copy=create(s.level);
  copy.w.shots=s.w.shots;
  copy.w.won=s.w.won;
  copy.w.time=s.w.time;
  copy.w.bodies.forEach((b,i)=>Object.assign(b,s.w.bodies[i]));
  copy.w.boxes.forEach((b,i)=>Object.assign(b,s.w.boxes[i]));
  copy.w.hinges.forEach((h,i)=>{
    const {brace,...motion}=s.w.hinges[i];
    Object.assign(h,motion);
  });
  return copy;
}
function preview(s,angle){
  const copy=clone(s);
  const ball=shoot(copy,angle);
  const path=[{...origin,tick:0}];
  for(let tick=1;tick<=360;tick++){
    const {vx,vy}=ball;
    copy.w.step();
    const contact=Math.abs(vx-ball.vx)>1e-6||Math.abs(vy+copy.w.gravity*copy.w.dt-ball.vy)>1e-6;
    if(tick%6===0||contact||!ball.active)path.push({x:ball.x,y:ball.y,tick,contact});
    if(!ball.active||ball.x<0||ball.x>580||ball.y>465||Math.hypot(ball.vx,ball.vy)<25)break;
  }
  return path;
}
root.CoreChallenge={create,shoot,simulate,preview,clone,origin,ticks,shotSpeed,min,max,step};
})(globalThis);
