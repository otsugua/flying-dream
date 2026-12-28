// Tira do jogo as pessoas já postas em cada pose, para as sentar e pôr de pé dentro das montras.  node tools/montras/pessoas.mjs saida.json
import {createRequire} from 'module'; import fs from 'fs'; const {chromium}=createRequire('/')('playwright');
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:200,height:150}});
await p.goto('file://'+process.cwd()+'/docs/index.html');await p.waitForFunction('window.ready',{timeout:60000});
const r=await p.evaluate(()=>{const G=dbg.rua.gente,g=G.perto.geometry.attributes,u=G.perto.material.uniforms,P=u.tPos.value.image.data,O=u.tOss.value.image,D=O.data,W=O.width,n=g.aI.count,B=g.aB.array,nc=G.j.nomes.length,out={n,nomes:G.j.nomes,saia:G.j.saia,uv:Array.from(g.aU.array,(x)=>+x.toFixed(4)),ix:Array.from(G.perto.geometry.index.array),pose:{}};
 const quer={quieto:[3],espera:[5],paraTel:[4,15],senta:[4],fala:[8,22],sentaFala:[5,16],aponta:[4]};
 for(const k in quer)for(const f of quer[k])for(let c=0;c<nc;c++){const row=c*G.nf+G.C[k][0]+f,q=[];for(let i=0;i<n;i++){const o=(c*n+i)*4,x=P[o],y=P[o+1],z=P[o+2],s=[0,0,0];for(let j=0;j<2;j++){const w=B[i*4+2+j];if(w<.004)continue;const m=(row*W+B[i*4+j])*4;for(let e=0;e<3;e++)s[e]+=w*(D[m+e*4]*x+D[m+e*4+1]*y+D[m+e*4+2]*z+D[m+e*4+3]);}q.push(+s[0].toFixed(3),+s[1].toFixed(3),+s[2].toFixed(3));}out.pose[k+f+'/'+c]=q;}
 return out;});fs.writeFileSync(process.argv[2],JSON.stringify(r));console.log(r.nomes.join(' '),r.n,Object.keys(r.pose).length,JSON.stringify(r.saia));await b.close();
