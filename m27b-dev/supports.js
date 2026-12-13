// usage: node m27-dev/supports.js [K=3]  (SHOWFAIL='a+b+c' lists every order of a set)
// ordered sequences of support removals (up to K), then the gem released; groups wins by the SET of parts used
const CC=require(__dirname + '/../m27b/shared/engine.js');require(__dirname + '/../m27b/shared/kit.js');
const L=require(__dirname + '/../m27b/level.js');
const parts=['crib1L','crib1R','crib2L','crib2R','leg1L','leg1R','leg2L','leg2R'];const K=+(process.argv[2]||3);
const settle=g=>{for(const b of g.parts)b.setAwake(true);for(let i=0;i<2400;i++){g.step();if(i>60&&g.quiet())break}};
const snap=g=>g.snapshot();const wins={},sets={};let n=0,early=0;
const run=seq=>{const g=new CC.Game(L);for(const p of seq){g.byName[p].setActive(false);settle(g)}const pre=L.lost(g);g.byName.gate.setActive(false);settle(g);for(let i=0;i<300;i++)g.step();return g.won};
const rec=cur=>{if(cur.length){n++;const k=[...cur].sort().join('+');sets[k]=sets[k]||[0,0];sets[k][1]++;if(run(cur)){sets[k][0]++;(wins[cur.length]=wins[cur.length]||[]).push(cur.join('>'))}}
 if(cur.length<K)for(const p of parts)if(!cur.includes(p))rec(cur.concat([p]))};
rec([]);console.log('sequences',n);for(const k in wins)console.log(k,'removals:',wins[k].length,'wins');
const ws=Object.entries(sets).filter(([k,v])=>v[0]>0).sort((a,b)=>a[0].split('+').length-b[0].split('+').length);
for(const [k,v] of ws)console.log(' ',k.padEnd(34),v[0]+'/'+v[1]+' orders win');
if(process.env.SHOWFAIL){for(const k of process.env.SHOWFAIL.split(';')){const ps=k.split('+');const perms=a=>a.length<2?[a]:a.flatMap((x,i)=>perms(a.filter((_,j)=>j!==i)).map(p=>[x,...p]));for(const p of perms(ps))console.log('   ',p.join('>'),run(p)?'WIN':'-')}}
