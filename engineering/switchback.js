(function(root){
"use strict";
const {world,fire}=root.CorePhysics;
const origin={x:44,y:370};
const ticks=540;
function create(){
  const w=world();
  w.box(0,445,580,20);
  w.box(480,417,12,28,{kind:"bin"});
  w.box(560,417,12,28,{kind:"bin"});

  const vault=w.box(200,389,73,56,{kind:'vault',minMass:4});
  const shelf=w.box(315,168,70,10,{kind:'shelf',breakImpulse:600});
  const ramp=w.hinge(244,310,170,{angle:.32,minAngle:-1.02,maxAngle:.32,inertia:24000,damping:.998});
  w.hinge(270,425,105,{angle:-.60,minAngle:-.60,maxAngle:-.60});

  const payload=w.circle(350,156,12,5);
  return {w,vault,shelf,ramp,payload};
}
function shoot(state,angle){
  return fire(state.w,angle,origin);
}
function simulate(state,angle){
  const shot=shoot(state,angle);
  state.w.run(ticks);
  shot.active=false;
  return state;
}
function preview(state,angle){
  const clone=create();
  Object.assign(clone.payload,state.payload);
  clone.w.boxes.forEach((box,i)=>Object.assign(box,state.w.boxes[i]));
  clone.w.hinges.forEach((hinge,i)=>Object.assign(hinge,state.w.hinges[i]));
  const shot=shoot(clone,angle);
  const points=[origin];
  const gravityStep=clone.w.gravity*clone.w.dt;
  for(let i=1;i<=240;i++){
    const {vx,vy}=shot;
    clone.w.step();
    const hit=!shot.active||Math.abs(shot.vx-vx)>1e-6||
      Math.abs(shot.vy-vy-gravityStep)>1e-6;
    if(hit||i%5===0)points.push({x:shot.x,y:shot.y});
    if(hit||shot.x>580||shot.y>465)break;
  }
  return points;
}
root.Switchback={create,shoot,simulate,preview,origin,ticks};
})(globalThis);
