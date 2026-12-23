// custo por imagem no tamanho real do iPad mini: node cst.mjs FICHEIRO VISTA [nivel] [partes]
import {createRequire} from 'module'; const {chromium}=createRequire('/')('playwright'); const [,,f,vi='av',nv='',pt='']=process.argv;
const V={av:[0,0,8,60,0,0,0],alto:[0,300,210,-300,-.28,.7,0],rio:[1,420,5,610,-.06,1.3,0],ele:[3,0,14,60,.05,0,0],tempest:[1,0,3.5,60,.02,0,4]}[vi];
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:+(process.env.LW||1133),height:+(process.env.LH||744)},deviceScaleFactor:2});p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('file://'+f);await p.waitForFunction('window.ready',{timeout:60000});
const r=await p.evaluate(([v,nv,pt])=>{const d=dbg,k=d.pl,P=d.P;d.S.started=true;d.hold=true;d.mood(v[0],true);d.poeTempo(v[6],true);d.S.troca=null;k.mode='air';k.cai=0;k.pos.set(v[1],v[2],v[3]);for(let i=0;i<60&&d.sdf(k.pos.x,k.pos.y,k.pos.z)<2;i++)k.pos.y+=2;k.vel.set(0,0,0);for(let i=0;i<60;i++)d.city.update(k.pos.x,k.pos.z,d.org.x,d.org.z,6);d.cam.yaw=v[5];d.cam.pitch=v[4];d.run(.6,{fast:1},1/60);d.S.troca=null;P.fade=1;if(nv&&P.escala)P.escala(+nv);
 const gl=P.R.getContext(),px=new Uint8Array(4),um=()=>{const t=performance.now();P.render();P.R.setRenderTarget(null);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return performance.now()-t;};um();const T=[um(),um(),um(),um()].sort((a,b)=>a-b),o={ms:Math.round((T[0]+T[1])/2),interno:P.pw+'x'+P.ph,ecra:(P.ow||P.pw)+'x'+(P.oh||P.ph),ch:P.calls,tri:P.tris/1e3|0};
 if(pt){const pass=P.pass,m=()=>Math.min(um(),um());const s=P.scene.visible;P.scene.visible=false;o.semCena=m()|0;P.scene.visible=s;for(const n of ['mCloud','mComp','mTemp','mFinal','mDown','mUp','mRays']){if(!P[n])continue;P.pass=function(q,t){if(q!==P[n])pass.call(this,q,t);};o['sem_'+n]=m()|0;P.pass=pass;}}
 return o;},[V,nv,pt]);
console.log(f.split('/').pop(),vi,nv,JSON.stringify(r));await b.close();
