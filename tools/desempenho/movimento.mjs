// qualidade em movimento, a resolução de iPad: node mov.mjs FICHEIRO PREFIXO CASO
import {createRequire} from 'module'; const {chromium}=createRequire('/')('playwright'); const [,,f,pre,caso]=process.argv;
const C={corpo:[0,0,30,60,0,0,0,0,{mx:.5}],fp:[0,0,30,60,-.1,0,0,1,{}],ele:[3,0,34,60,0,0,3,0,{}],curva:[1,64,60,48,0,.8,0,0,{mx:1}]}[caso];
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:1133,height:744},deviceScaleFactor:2});p.on('pageerror',e=>console.log('ERR',e.message));
await p.addInitScript(()=>{Math.random=(()=>{let s=7;return()=>{s=(s*16807)%2147483647;return s/2147483647;};})();});
await p.goto('file://'+f);await p.waitForFunction('window.ready',{timeout:60000});
await p.evaluate(([v])=>{const d=dbg,k=d.pl;d.S.started=true;d.hold=true;for(const e of document.querySelectorAll('body>*:not(canvas)'))e.style.visibility='hidden';d.mood(v[0],true);d.poeTempo(v[6],true);d.S.troca=null;k.mode='air';k.pos.set(v[1],v[2],v[3]);k.vel.set(0,0,0);for(let i=0;i<60;i++)d.city.update(k.pos.x,k.pos.z,d.org.x,d.org.z,6);d.cam.yaw=v[5];d.cam.pitch=v[4];if(v[7]){d.vista(1);}
 d.inp.poll=()=>Object.assign(d.inp,{mx:0,my:1,up:0,down:0,boost:true,gas:1,brake:0,lx:0,ly:0,roll:0,look:true},v[8]);const R=d.P.render;d.P.render=()=>{};for(let i=0;i<80;i++){if(!v[8].mx)d.cam.yaw=v[5];d.cam.pitch=v[4];d.frame(1/60);}d.P.render=R;d.P.novo=true;for(let i=0;i<8;i++){if(!v[8].mx)d.cam.yaw=v[5];d.cam.pitch=v[4];d.P.fade=1;d.frame(1/60);}},[C]);
await p.screenshot({path:`${pre}-${caso}.png`});await b.close();
