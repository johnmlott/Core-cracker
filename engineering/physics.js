/* Core Cracker M11: deterministic 2D circle/rectangle physics, shared by browser and tests.
   All objects are data. No object ID is used to select a special gameplay outcome. */
(function(root){
"use strict";
function world(opts={}){
 const W={gravity:opts.gravity??640,dt:1/240,bodies:[],boxes:[],shots:0,won:false,impactLog:[],time:0,hinges:[],circleContacts:opts.circleContacts??false};
 W.circle=(x,y,r,m=1,vx=0,vy=0)=>{let b={x,y,r,m,vx,vy,active:true};W.bodies.push(b);return b};
 W.box=(x,y,w,h,props={})=>{let b={x,y,w,h,active:true,breakImpulse:props.breakImpulse??Infinity,minMass:props.minMass??0,loadWeakening:props.loadWeakening??0,kind:props.kind||'solid',restitution:props.restitution??0.08};W.boxes.push(b);return b};
 W.hinge=(x,y,length,props={})=>{let h={x,y,length,angle:props.angle??0,omega:0,inertia:props.inertia??50000,damping:props.damping??0.99,minAngle:props.minAngle??-1.5,maxAngle:props.maxAngle??1.5,gravityTorque:props.gravityTorque??0,active:true};W.hinges.push(h);return h};
 W.step=()=>{const dt=W.dt;W.time+=dt;
 for(const h of W.hinges){if(!h.active)continue;if(h.brace?.active){h.omega=0;continue}h.omega+=(h.gravityTorque*Math.cos(h.angle)/h.inertia)*dt;h.omega*=h.damping;h.angle=Math.max(h.minAngle,Math.min(h.maxAngle,h.angle+h.omega*dt));if(h.angle===h.minAngle||h.angle===h.maxAngle)h.omega=0;}

 for(const b of W.bodies){if(!b.active)continue;b.vy+=W.gravity*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;
 for(const h of W.hinges){if(!h.active)continue;
 const ux=Math.cos(h.angle),uy=Math.sin(h.angle),rx=b.x-h.x,ry=b.y-h.y;
 const along=Math.max(h.backLength?-h.backLength:0,Math.min(h.length,rx*ux+ry*uy));
 const cx=h.x+ux*along,cy=h.y+uy*along,dx=b.x-cx,dy=b.y-cy,d=Math.hypot(dx,dy);
 if(d>=b.r+4)continue;
 const nx=d>1e-7?dx/d:-uy,ny=d>1e-7?dy/d:ux;
 const arm=along,contactVx=-uy*h.omega*arm,contactVy=ux*h.omega*arm;
 const vn=(b.vx-contactVx)*nx+(b.vy-contactVy)*ny;
 const cross=arm*(ux*ny-uy*nx);
 const denom=1/b.m+(h.brace?.active?0:cross*cross/h.inertia);
 if(vn<0){const j=-(1.04)*vn/denom;b.vx+=j*nx/b.m;b.vy+=j*ny/b.m;if(!h.brace?.active)h.omega-=j*cross/h.inertia;W.impactLog.push({kind:'hinge-impact',impulse:j,x:cx,y:cy});}
 b.x+=nx*(b.r+4-d);b.y+=ny*(b.r+4-d);
 }
 for(const o of W.boxes){if(!o.active)continue;let cx=Math.max(o.x,Math.min(b.x,o.x+o.w)),cy=Math.max(o.y,Math.min(b.y,o.y+o.h));let dx=b.x-cx,dy=b.y-cy,d2=dx*dx+dy*dy;if(d2>=b.r*b.r)continue;
 let nx,ny,depth;if(d2>1e-10){let d=Math.sqrt(d2);nx=dx/d;ny=dy/d;depth=b.r-d}else{let left=b.x-o.x,right=o.x+o.w-b.x,top=b.y-o.y,bottom=o.y+o.h-b.y;let k=Math.min(left,right,top,bottom);nx=k===left?-1:k===right?1:0;ny=k===top?-1:k===bottom?1:0;depth=b.r+k}
 let vn=b.vx*nx+b.vy*ny;let impulse=Math.max(0,-vn*b.m*(1+o.restitution));
 const load=W.bodies.reduce((sum,other)=>sum+(other!==b&&other.active&&other.m>=2&&other.x>=o.x-other.r&&other.x<=o.x+o.w+other.r&&Math.abs(other.y+other.r-o.y)<8?other.m:0),0);const threshold=Math.max(0,o.breakImpulse-o.loadWeakening*load);if(impulse>=threshold){o.active=false;W.impactLog.push({kind:'fracture',impulse,x:b.x,y:b.y});if(b.projectile){b.active=false;break}continue}
 b.x+=nx*depth;b.y+=ny*depth;
 if(vn<0){b.vx-=nx*vn*(1+o.restitution);b.vy-=ny*vn*(1+o.restitution)}
 if(o.kind==='vault'&&b.m>=o.minMass&&impulse>=180){W.won=true;W.impactLog.push({kind:'vault',impulse,x:b.x,y:b.y})}
 }
 if(b.y>600||b.x>750||b.x< -100)b.active=false;
 }
 if(W.circleContacts){
  for(let i=0;i<W.bodies.length;i++){
   const a=W.bodies[i];
   if(!a.active)continue;
   for(let j=i+1;j<W.bodies.length;j++){
    const b=W.bodies[j];
    if(!b.active)continue;
    const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),depth=a.r+b.r-d;
    if(depth<=0)continue;
    const nx=d>1e-8?dx/d:1,ny=d>1e-8?dy/d:0;
    const invA=1/a.m,invB=1/b.m,total=invA+invB;
    a.x-=nx*depth*invA/total;a.y-=ny*depth*invA/total;
    b.x+=nx*depth*invB/total;b.y+=ny*depth*invB/total;
    const approach=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
    if(approach<=0)continue;
    const impulse=1.38*approach/total;
    a.vx-=nx*impulse*invA;a.vy-=ny*impulse*invA;
    b.vx+=nx*impulse*invB;b.vy+=ny*impulse*invB;
    W.impactLog.push({kind:'circle-impact',impulse,x:a.x+nx*a.r,y:a.y+ny*a.r});
   }
  }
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
function structuralPuzzle(){
 const {w,payload}=demo(310);
 const catcher=w.boxes.find(o=>o.kind==='catcher');catcher.breakImpulse=2500;catcher.loadWeakening=400;
 return {w,payload};
}
function fire(w,angle,origin={x:44,y:397},speed=980){const a=angle*Math.PI/180;const shot=w.circle(origin.x,origin.y,5,1.5,speed*Math.cos(a),-speed*Math.sin(a));shot.projectile=true;w.shots++;return shot}
root.CorePhysics={world,demo,structuralPuzzle,fire};
if(typeof module!=='undefined')module.exports=root.CorePhysics;
})(typeof globalThis!=='undefined'?globalThis:this);

