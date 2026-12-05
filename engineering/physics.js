/* Core Cracker M11: deterministic 2D circle/rectangle physics, shared by browser and tests.
   All objects are data. No object ID is used to select a special gameplay outcome. */
(function(root){
"use strict";
function world(opts={}){
 const W={gravity:opts.gravity??640,dt:1/240,bodies:[],boxes:[],shots:0,won:false,impactLog:[],time:0};
 W.circle=(x,y,r,m=1,vx=0,vy=0)=>{let b={x,y,r,m,vx,vy,active:true};W.bodies.push(b);return b};
 W.box=(x,y,w,h,props={})=>{let b={x,y,w,h,active:true,breakImpulse:props.breakImpulse??Infinity,minMass:props.minMass??0,kind:props.kind||'solid',restitution:props.restitution??0.08};W.boxes.push(b);return b};
 W.step=()=>{const dt=W.dt;W.time+=dt;
 for(const b of W.bodies){if(!b.active)continue;b.vy+=W.gravity*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;
 for(const o of W.boxes){if(!o.active)continue;let cx=Math.max(o.x,Math.min(b.x,o.x+o.w)),cy=Math.max(o.y,Math.min(b.y,o.y+o.h));let dx=b.x-cx,dy=b.y-cy,d2=dx*dx+dy*dy;if(d2>=b.r*b.r)continue;
 let nx,ny,depth;if(d2>1e-10){let d=Math.sqrt(d2);nx=dx/d;ny=dy/d;depth=b.r-d}else{let left=b.x-o.x,right=o.x+o.w-b.x,top=b.y-o.y,bottom=o.y+o.h-b.y;let k=Math.min(left,right,top,bottom);nx=k===left?-1:k===right?1:0;ny=k===top?-1:k===bottom?1:0;depth=b.r+k}
 let vn=b.vx*nx+b.vy*ny;let impulse=Math.max(0,-vn*b.m*(1+o.restitution));
 if(impulse>=o.breakImpulse){o.active=false;W.impactLog.push({kind:'fracture',impulse,x:b.x,y:b.y});continue}
 b.x+=nx*depth;b.y+=ny*depth;
 if(vn<0){b.vx-=nx*vn*(1+o.restitution);b.vy-=ny*vn*(1+o.restitution)}
 if(o.kind==='vault'&&b.m>=o.minMass&&impulse>=180){W.won=true;W.impactLog.push({kind:'vault',impulse,x:b.x,y:b.y})}
 }
 if(b.y>600||b.x>750||b.x< -100)b.active=false;
 }
 };
 W.run=n=>{for(let i=0;i<n;i++)W.step();return W};
 return W;
}
function demo(catcherX=220){
 const w=world();
 // The shelf is a breakable physical collider, not a switch or state transition.
 w.box(220,247,190,10,{breakImpulse:550,kind:'shelf'});
 w.box(0,445,580,20);
 w.box(328,395,56,50,{kind:'vault',minMass:2.5});
 w.box(catcherX,340,92,12,{kind:'catcher'});
 const payload=w.circle(355,226,11,3);
 // Initially stationary on shelf. A fired projectile can fracture the shelf.
 return {w,payload};
}
function fire(w,angle,origin={x:44,y:397},speed=980){const a=angle*Math.PI/180;const shot=w.circle(origin.x,origin.y,5,1.5,speed*Math.cos(a),-speed*Math.sin(a));w.shots++;return shot}
root.CorePhysics={world,demo,fire};
if(typeof module!=='undefined')module.exports=root.CorePhysics;
})(typeof globalThis!=='undefined'?globalThis:this);
