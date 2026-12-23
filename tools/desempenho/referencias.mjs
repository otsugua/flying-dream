// imagens de referência: node ref.mjs FICHEIRO PREFIXO MOVE  (MOVE=1: 40 imagens em voo antes da captura)
import {createRequire} from 'module'; const {chromium}=createRequire('/')('playwright'); const [,,f,pre,mv='0',so='']=process.argv;
const V=[['av',0,0,8,60,0,0],['alto',0,300,210,-300,-.28,.7],['rio',1,420,5,610,-.06,1.3],['nev',2,60,60,-120,-.05,2.2],['ele',3,0,14,60,.05,0],['chuva',1,0,3.5,60,.02,0,3],['neve',0,64,4,48,.02,.6,5],['ceu',0,0,1900,0,-.25,.5,0]];
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:820,height:538},deviceScaleFactor:1});p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',x=>x.type()==='error'&&console.log('ERR',x.text().slice(0,300)));
await p.goto('file://'+f);await p.waitForFunction('window.ready',{timeout:60000});
for(const v of V){ if(so&&!so.split(',').includes(v[0])) continue;
 await p.evaluate(([v,mv])=>{const d=dbg,k=d.pl;d.S.started=true;d.hold=true;for(const e of document.querySelectorAll('body>*:not(canvas)'))e.style.visibility='hidden';d.mood(v[1],true);d.poeTempo(v[7]||0,true);d.S.troca=null;k.mode='air';k.cai=0;k.pos.set(v[2],v[3],v[4]);for(let i=0;i<60&&d.sdf(k.pos.x,k.pos.y,k.pos.z)<2;i++)k.pos.y+=2;k.vel.set(0,0,0);for(let i=0;i<60;i++)d.city.update(k.pos.x,k.pos.z,d.org.x,d.org.z,6);d.cam.yaw=v[6];d.cam.pitch=v[5];d.run(1.2,{fast:1},1/60);
  const n=mv?14:14,poll=d.inp.poll;d.inp.poll=()=>Object.assign(d.inp,{mx:0,my:mv?1:0,up:0,down:0,boost:false,gas:mv?1:0,brake:0,lx:0,ly:0,roll:0,look:true});if(mv){const R=d.P.render;d.P.render=()=>{};for(let i=0;i<50;i++){d.cam.yaw=v[6];d.cam.pitch=v[5];d.frame(1/60);}d.P.render=R;}d.P.reset=true;for(let i=0;i<n;i++){d.cam.yaw=v[6];d.cam.pitch=v[5];d.P.fade=1;d.frame(1/60);}d.inp.poll=poll;},[v,+mv]);
 await p.screenshot({path:`${pre}-${v[0]}.png`}); }
await b.close();
