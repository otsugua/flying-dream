// GLSL partilhado: ruído, atmosfera, luz
export const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler3D;
uniform vec3 uCam; uniform float uTime;
uniform vec3 uSunDir, uSunCol, uZenith, uHorizon, uGlowCol, uAmbUp, uAmbDn, uBounce;
uniform vec4 uHaze;   // densidade base, densidade junto ao solo, altura de escala, início
uniform vec4 uCloud;  // topo, amplitude, cobertura, densidade
uniform vec3 uLampCol;
float ss(float a,float b,float x){ float t=clamp((x-a)/(b-a),0.,1.); return t*t*(3.-2.*t); }
#define smoothstep ss
uint hU(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v.x^(v.z<<7); }
float h31(ivec3 p){ return float(hU(uvec3(p))>>8u)*(1./16777215.); }
vec3 h33(ivec3 p){ uvec3 v=uvec3(p)*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return vec3(v>>8u)*(1./16777215.); }
float n2(vec2 p){ ivec2 i=ivec2(floor(p)); vec2 f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h31(ivec3(i,3)),h31(ivec3(i+ivec2(1,0),3)),f.x),mix(h31(ivec3(i+ivec2(0,1),3)),h31(ivec3(i+ivec2(1,1),3)),f.x),f.y); }
float packD(float d){ return 1./(1.+.01*d); }
float unpackD(float a){ return (1./max(a,2e-5)-1.)*100.; }
vec3 hazeColor(vec3 d){
  float s=max(dot(d,uSunDir),0.);
  float up=pow(clamp(d.y,0.,1.),.55);
  vec3 c=mix(uHorizon,uZenith,up);
  return c+uGlowCol*(pow(s,6.)*.35+pow(s,48.)*.6);
}
// neblina analítica: exponencial em altura + base
float hazeT(vec3 ro, vec3 rd, float t){
  t=max(t-uHaze.w,0.);
  float k=1./uHaze.z, y=max(ro.y,0.), a=exp(-y*k), b=rd.y*k*t;
  float gnd=uHaze.y*a*t*(abs(b)>1e-3?(1.-exp(-clamp(b,-30.,30.)))/b:1.);
  return exp(-uHaze.x*t-min(gnd,30.));
}
// candeeiros periódicos (avenidas ao longo de z, ruas ao longo de x)
float lampField(vec3 p){
  vec2 q=vec2(abs(mod(p.x+64.,128.)-64.),mod(p.z,96.)); float s=0.;
  float dz=abs(mod(p.z-16.+16.,32.)-16.), dx=q.x-9.6; float h=7.5-min(p.y,6.);
  float r=(dx*dx+dz*dz)/(h*h+4.); s+=1./((1.+r)*(1.+r)); dx=q.x+9.6; r=(dx*dx+dz*dz)/(h*h+4.); s+=1./((1.+r)*(1.+r));
  float z2=min(q.y,96.-q.y), x2=abs(mod(p.x-16.+16.,32.)-16.); 
  dz=z2-5.2; r=(x2*x2+dz*dz)/(h*h+4.); s+=1./((1.+r)*(1.+r));
  return s*exp(-max(p.y-3.,0.)*.11);
}
vec3 lit(vec3 alb, vec3 N, vec3 p, float ao, float wrap){
  float vis=mix(smoothstep(10.,190.,p.y),1.,.18);
  float sun=max((dot(N,uSunDir)+wrap)/(1.+wrap),0.)*vis;
  vec3 amb=mix(uAmbDn,uAmbUp,N.y*.5+.5)*mix(.55,1.,smoothstep(0.,110.,p.y));
  float g=exp(-abs(p.y-uCloud.x)*.014); amb+=uBounce*g*(.62-.38*N.y);
  return alb*(uSunCol*sun+amb*ao);
}
`;
export const CITY_VS = /* glsl */`
${COMMON}
uniform mat4 modelViewMatrix, projectionMatrix, modelMatrix;
in vec4 aC; // canto (sx,sz) e normal do arco (nx,nz)
in vec4 aF; // y(0/1), recuo(0/1), elevação(0/1), tipo de face
in vec2 aU; // índice de face, t
in vec4 iA, iB, iC; // xyz yaw | w h d r | taper estilo semente parapeito
out vec3 vP; out vec3 vN; out vec3 vT; out vec2 vU; flat out vec4 vI; flat out vec4 vS; out vec2 vL; flat out vec3 vB;
void style(int s, float seed, out vec4 a);
void main(){
  float y=aF.x, tap=mix(1.,iC.x,y); float ins=aF.y*min(.45,min(iB.x,iB.z)*.2);
  vec2 hf=iB.xz*.5*tap-ins; float r=min(max(iB.w*tap-ins,0.),min(hf.x,hf.y));
  vec2 l=aC.xy*(hf-r)+aC.zw*r; float c=cos(iA.w), s=sin(iA.w);
  float yy=iA.y+y*iB.y+aF.z*iC.w;
  vec3 w=vec3(iA.x+l.x*c+l.y*s, yy, iA.z-l.x*s+l.y*c);
  vec4 wp=modelMatrix*vec4(w,1.); vP=wp.xyz;
  vec2 n=aC.zw; if(aF.w>2.5) n=-n;
  float slope=(1.-iC.x)*.5*(abs(n.x)*iB.x+abs(n.y)*iB.z)/max(iB.y,.01);
  vec3 N=aF.w<.5?normalize(vec3(n.x,slope,n.y)):aF.w<2.5?vec3(0,1,0):vec3(n.x,0,n.y);
  vN=vec3(N.x*c+N.z*s,N.y,-N.x*s+N.z*c); vec2 t=vec2(-n.y,n.x); vT=vec3(t.x*c+t.y*s,0.,-t.x*s+t.y*c);
  int st=int(iC.y+.5); vec4 a; style(st,iC.z,a);
  vec2 h0=iB.xz*.5; float r0=min(iB.w,min(h0.x,h0.y)); float fi=aU.x; bool arc=mod(fi,2.)>.5;
  float len=arc?1.5708*r0:2.*(mod(fi,4.)<.5?h0.x-r0:h0.y-r0); float nc=max(1.,floor(len/a.x+.5));
  vU=vec2(aU.y*nc+fi*64.,yy); vI=vec4(iC.y,iC.z,len/nc,iA.y+iB.y); vS=vec4(iB.xz,iC.w,iA.y); vL=l; vB=vec3(iA.xz,iC.x);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(w,1.);
}
void style(int s, float seed, out vec4 a){ // largura de célula, pé-direito
  a=vec4(3.,3.7,0,0);
  if(s==0) a.xy=vec2(1.65,3.9); else if(s==1) a.xy=vec2(mix(2.7,3.6,fract(seed*7.)),3.6); else if(s==2) a.xy=vec2(mix(2.3,3.1,fract(seed*5.)),3.7);
  else if(s==3) a.xy=vec2(3.2,3.8); else if(s==4) a.xy=vec2(2.9,3.5); else if(s==5) a.xy=vec2(4.4,4.1);
}
`;
export const CITY_FS = /* glsl */`
${COMMON}
in vec3 vP; in vec3 vN; in vec3 vT; in vec2 vU; flat in vec4 vI; flat in vec4 vS; in vec2 vL; flat in vec3 vB;
uniform vec4 uWin;     // intensidade, fração acesa, saturação, brilho interior
uniform vec3 uWinA, uWinB, uWinC; uniform vec3 uTint; uniform float uDetail;
uniform sampler2D uShMap; uniform mat4 uShMat; uniform vec4 uShP;
out vec4 o;
uniform vec4 uOnda[8]; uniform vec4 uTrem; // ondas nas poças (x,z,início,força) e vidros a tremer (x,y,z,força)
vec3 ondas(vec2 p, float f){ vec2 n=vec2(0.); float k=smoothstep(.30,.06,f); if(k>0.) for(int i=0;i<8;i++){ vec4 w=uOnda[i]; float a=uTime-w.z; if(a>3.||w.w<=0.) continue; vec2 q=p-w.xy; float r=length(q), c=.25+a*3.1, e=r-c; if(abs(e)>2.6) continue; n+=q/max(r,.15)*sin(e*8.5)*exp(-e*e*.9)*exp(-a*1.25)*w.w; } return vec3(n.x,0.,n.y)*k; }
float pulse(float x, float w, float f){ // cobertura filtrada de uma janela centrada na célula
  float a=.5-w*.5; vec2 e=vec2(x-f*.5,x+f*.5); vec2 I=floor(e)*w+clamp(fract(e)-a,0.,w); return clamp((I.y-I.x)/f,0.,1.);
}
vec4 room(ivec2 id, int s, float seed){ // rgb emissão, a = acesa
  int sd=int(seed*8191.); vec3 h=h33(ivec3(id,sd)); 
  float row=h31(ivec3(id.y,sd,91)), seg=h31(ivec3((id.x+id.y*3)>>2,id.y,sd+17)), bld=fract(seed*31.7);
  float p=uWin.y*mix(.55,1.5,bld); p*=mix(.35,1.6,step(.42,row)); p=mix(p,step(1.-p*.8,seg),(s==3||s==5)?.7:s==0?.5:.2);
  float on=step(h.x,p); float k=.22+h.y*h.y*1.55; float c=fract(seed*13.1);
  vec3 col=c<.5?uWinA:c<.86?uWinB:uWinC; if(h.z>.8) col=uWinB; else if(h.z<.1) col=uWinA; 
  return vec4(col*k*on,on);
}
vec3 skyRefl(vec3 r){ // reflexo: céu + silhueta vaga da cidade
  vec3 c=hazeColor(normalize(vec3(r.x,abs(r.y)+.02,r.z)));
  float az=atan(r.x,r.z)*9.; float h=.05+.30*n2(vec2(az*1.7,5.3)); float sk=smoothstep(h+.10,h-.08,r.y); 
  return mix(c,mix(uAmbDn*.6,uBounce,.35)*.7+uHorizon*.25,sk*.8);
}
float shadow(vec3 p){
  if(uShP.w<=0.) return 1.; vec4 q=uShMat*vec4(p,1.); vec3 u=q.xyz*.5+.5; if(any(lessThan(u.xy,vec2(.01)))||any(greaterThan(u.xy,vec2(.99)))) return 1.;
  float h=max(uShP.y-p.y,0.), b=(.6+h*.35)/256., s=0.; float a=h31(ivec3(gl_FragCoord.xy,1))*6.28; vec2 d=vec2(cos(a),sin(a))*b;
  for(int i=0;i<6;i++){ s+=texture(uShMap,u.xy+d*(.35+float(i)*.18)).r; d=mat2(-.737,.675,-.675,-.737)*d; } s/=6.;
  return 1.-s*uShP.w*exp(-h*.09);
}
void main(){
  vec3 V=vP-uCam; float dist=length(V); V/=dist; vec3 N=normalize(vN); int s=int(vI.x+.5); float seed=vI.y;
  vec3 alb=vec3(.3), em=vec3(0); float rough=1., ao=1., spec=0.;
  float var=n2(vP.xz*.35+vP.y*.21)*.5+n2(vP.xz*.07-vP.y*.05)*.5;
  if(s<=5 && abs(N.y)<.6){
    float fh=s==0?3.9:s==1?3.6:s==2?3.7:s==3?3.8:s==4?3.5:4.1; vec2 w; float dep; vec3 wall; float span=0., gloss=.5; float q=fract(seed*17.3);
    if(s==0){ w=vec2(.90,.66); dep=.10; wall=mix(vec3(.07,.08,.095),vec3(.16,.17,.18),q); gloss=1.; }
    else if(s==1){ w=vec2(.58,.55); dep=.42; wall=mix(vec3(.42,.41,.39),vec3(.24,.24,.25),q); }
    else if(s==2){ w=vec2(.56,1.); dep=.55; wall=mix(vec3(.44,.39,.32),vec3(.27,.255,.24),q); span=.36; }
    else if(s==3){ w=vec2(1.,.50); dep=.35; wall=mix(vec3(.34,.34,.35),vec3(.19,.185,.18),q); gloss=.8; }
    else if(s==4){ w=vec2(.40,.56); dep=.26; wall=mix(vec3(.30,.16,.11),vec3(.38,.29,.21),q); }
    else { w=vec2(.94,.74); dep=.2; wall=vec3(.05,.052,.058); gloss=1.; }
    float cw=vI.z; vec2 c=vec2(vU.x,vU.y/fh);
    bool shop=vU.y<5.2&&vS.w<1.; if(shop){ c=vec2(floor(vU.x/64.)*64.+fract(vU.x/64.)*64.*.5,vU.y/5.2); cw*=2.; fh=5.2; w=vec2(.9,.72); dep=.35; span=0.; }
    vec2 fw=max(vec2(fwidth(vU.x)*(shop?.5:1.),fwidth(vU.y)/fh),1e-4); fw=min(fw,vec2(8.));
    ivec2 id=ivec2(floor(c)); vec2 f=fract(c);
    // último piso: friso sem janelas
    float top=smoothstep(.9,1.3,(vI.w-vU.y)/1.); 
    float cov=pulse(c.x,w.x,fw.x)*pulse(c.y,w.y,fw.y)*top; float fine=1.-smoothstep(.10,.34,max(fw.x,fw.y)); fine*=uDetail;
    // iluminação das janelas com nível de detalhe hierárquico (evita cintilação ao longe)
    vec2 L=max(log2(fw*1.35),0.); vec4 rm;
    if(max(L.x,L.y)<=0.) rm=room(id,s,seed);
    else { ivec2 l0=ivec2(floor(L)); vec2 t=fract(L); vec4 a=room(ivec2(id.x>>l0.x,id.y>>l0.y),s,seed), b=room(ivec2(id.x>>(l0.x+1),id.y>>l0.y),s,seed);
      rm=mix(a,b,t.x); if(L.y>0.){ a=room(ivec2(id.x>>l0.x,id.y>>(l0.y+1)),s,seed); b=room(ivec2(id.x>>(l0.x+1),id.y>>(l0.y+1)),s,seed); rm=mix(rm,mix(a,b,t.x),t.y); } }
    if(shop){ rm.rgb=(h31(ivec3(id,7))<.62?mix(uWinB,uWinA,h31(ivec3(id,8))):vec3(0))*1.1; }
    float fres=.04+.96*pow(1.-max(dot(-V,N),0.),5.); float tr=0.; vec3 Nt=N; if(uTrem.w>.01){ vec3 q=vP-uTrem.xyz; tr=uTrem.w*exp(-dot(q,q)*.007); if(tr>.004){ Nt=normalize(N+tr*.16*vec3(sin(uTime*61.+float(id.x)*2.7+vP.y*2.3),sin(uTime*73.+float(id.y)*1.9+vP.x*1.1),cos(uTime*57.+float(id.x+id.y)*3.1))); fres=min(1.,fres+tr*.30); rm.rgb*=1.-tr*.45*step(.5,h31(ivec3(id,int(uTime*22.)))); } } vec3 Rf=reflect(V,Nt);
    vec3 glassA=vec3(.02,.025,.03);
    // --- plano médio/longe
    float spd=span>0.?pulse(c.y+.5,span,fw.y):0.;
    vec3 wl=lit(wall*(.72+.5*var),N,vP,1.,.1); 
    vec3 refl=skyRefl(Rf)*(fres*1.1+.10*gloss);
    vec3 gl=refl+lit(glassA,N,vP,1.,0.)+rm.rgb*uWin.x*(1.-spd);
    if(spd>0.) gl=mix(gl,lit(wall*.55,N,vP,1.,.1),spd);
    vec3 colFar=mix(wl,gl,cov);
    vec3 col=colFar;
    if(fine>0.){ // --- perto: vão recuado e quarto em paralaxe
      vec3 T=normalize(vT); vec3 vt=vec3(dot(V,T),V.y,dot(V,N)); vt.z=min(vt.z,-.02);
      vec2 m=vec2(cw,fh); vec2 p=(f-.5)*m, hw=w*m*.5; if(span>0.) hw.y=1e3; if(w.x>=.999) hw.x=1e3;
      vec2 e=hw-abs(p); vec2 aw=fw*m; float in_=clamp(e.x/aw.x+.5,0.,1.)*clamp(e.y/aw.y+.5,0.,1.)*top;
      // sombra de contacto na parede e juntas
      float joint=smoothstep(.0,.03+fw.y,abs(f.y-.02)); vec3 wc=wall*(.72+.5*var)*mix(.82,1.,joint);
      if(s==4){ vec2 bk=vec2(vU.x*cw/.24+floor(vU.y/.075)*.5,vU.y/.075); vec2 bf=fract(bk); float bfw=max(fwidth(bk.x),fwidth(bk.y)); float mort=smoothstep(.0,.12+bfw,min(bf.x*2.,bf.y))*.35+.65; wc*=mix(mort*(.8+.4*h31(ivec3(floor(bk),2))),.86,smoothstep(.3,1.,bfw)); }
      if(s==0||s==5){ wc+=.02; }
      vec3 wn=lit(wc,N,vP,1.,.1);
      float tg=dep/-vt.z; vec2 p2=p+vt.xy*tg; vec2 over=abs(p2)-hw; vec3 inside;
      if(max(over.x,over.y)>0.){ // ombreira
        vec2 tt=(sign(vt.xy)*hw-p)/(abs(vt.xy)+1e-5)*sign(vt.xy); tt=max(tt,0.); if(abs(vt.x)<1e-4) tt.x=1e5; if(abs(vt.y)<1e-4) tt.y=1e5; bool sx=tt.x<tt.y; vec3 rn=sx?-sign(vt.x)*T:vec3(0,-sign(vt.y),0);
        float dd=clamp(min(tt.x,tt.y)*-vt.z/dep,0.,1.); inside=lit(wall*(.8+.3*var),rn,vP,mix(.75,.4,dd),.1)+rm.rgb*uWin.x*.12*dd;
      } else {
        float g2=span>0.?step(abs(abs(fract((vU.y+vt.y*tg)/fh)-.0)-.0),0.):0.; float fy=fract((vU.y+vt.y*tg)/fh); 
        bool sp=span>0.&&(fy<span*.5||fy>1.-span*.5);
        if(sp){ inside=lit(wall*.5*(.85+.3*var),N,vP,.75,.1); float l=smoothstep(.0,.04,abs(fy-span*.5))*smoothstep(0.,.04,abs(fy-1.+span*.5)); inside*=mix(.6,1.,l); }
        else {
          // quarto: caixa com profundidade; duas células por divisão
          float rw=cw*(shop?1.:2.), rd=4.5; vec2 q0=vec2((f.x+float(id.x&1)*(shop?0.:1.))*cw+vt.x*tg, fy*fh); if(span>0.||s==3||s==0) q0.x=mod(q0.x+float(id.x&1)*0.,rw); q0.x=clamp(q0.x,.01,rw-.01); q0.y=clamp(q0.y,.01,fh-.01);
          ivec2 rid=ivec2(shop?id.x:(id.x>>1),id.y); vec3 rh=h33(ivec3(rid,int(seed*911.)+3));
          vec3 inv=1./vec3(abs(vt.x)<1e-4?(vt.x<0.?-1e-4:1e-4):vt.x,abs(vt.y)<1e-4?(vt.y<0.?-1e-4:1e-4):vt.y,vt.z); float tx=((vt.x>0.?rw:0.)-q0.x)*inv.x, ty=((vt.y>0.?fh:0.)-q0.y)*inv.y, tz=-rd*inv.z; float tm=min(tx,min(ty,tz)); vec3 hp=vec3(q0+vt.xy*tm,-vt.z*tm);
          vec3 ic; if(tm==tz){ ic=mix(vec3(.55,.5,.44),vec3(.4,.45,.5),rh.x); vec2 pc=abs(hp.xy-vec2(rw*(.3+.4*rh.y),fh*.55)); if(pc.x<rw*.13&&pc.y<fh*.14) ic*=.35+rh.z; if(hp.y<fh*.27&&abs(hp.x-rw*rh.z)<rw*.28) ic*=.3; }
          else if(tm==ty) { ic=vt.y>0.?vec3(.8):vec3(.22,.17,.13)*(.7+rh.x); if(vt.y>0.){ vec2 lp=abs(fract(vec2(hp.x/rw*2.,hp.z/1.6))-.5); ic+=step(lp.x,.22)*step(lp.y,.12)*5.; } } else ic=vec3(.45,.42,.38)*(.7+.5*rh.y);
          ic*=mix(1.15,.45,clamp(hp.z/rd,0.,1.)); 
          float bl=rh.z>.55?step(1.-fract(rh.x*7.)*.8,(fy-.5+w.y*.5)/w.y+.02):0.; vec3 bc=vec3(.75,.68,.58)*(.8+.2*sin(fy*fh*70.));
          vec3 E=rm.rgb*uWin.x; inside=mix(ic*(E*.95+uAmbUp*.10),bc*(E*.62+uAmbUp*.2),bl);
          vec3 rv=skyRefl(normalize(Rf+vec3(h31(ivec3(id,1))-.5,h31(ivec3(id,2))-.5,0.)*.03)); inside=inside*(1.-fres)+rv*(fres+.05*gloss)+pow(max(dot(Rf,uSunDir),0.),220.)*uSunCol*2.*gloss;
          vec2 fr=min(hw-abs(p2),vec2(9.)); float frame=smoothstep(.05,.05+aw.x*.7,min(fr.x,fr.y)); if(w.x>=.999){ float mx=abs(fract(c.x+vt.x*tg/cw)-.5); frame*=smoothstep(.02,.02+fw.x,.5-mx); }
          if(!shop) inside=mix(lit(wall*.35,N,vP,.7,.1),inside,frame);
        }
      }
      col=mix(colFar,mix(wn,inside,in_),fine);
    }
    // sujidade e luz da rua
    col*=mix(.72,1.,smoothstep(0.,14.,vU.y)); vec3 stc=uLampCol*lampField(vP); col+=mix(wall,vec3(.08),cov)*stc*max(.35,.6-N.y);
    float ed=smoothstep(0.,.9,vI.w-vU.y); col*=mix(1.12,1.,ed);
    o=vec4(col*uTint,packD(dist)); return;
  }
  // superfícies horizontais, máquinas, props
  vec3 P=vP; float grain=n2(P.xz*7.+P.y*3.)*.5+n2(P.xz*23.)*.5; float fd=1.-smoothstep(20.,90.,dist);
  if(s<=5||s==13){
    if(s==13){ vec2 g=P.xz/1.2; vec2 gf=abs(fract(g)-.5); float gw=max(fwidth(g.x),fwidth(g.y)); float j=smoothstep(.5,.485-gw,max(gf.x,gf.y)); alb=mix(vec3(.15,.145,.14),vec3(.25,.245,.235),h31(ivec3(floor(g),4)))*mix(.55,1.,j); }
    else { alb=mix(vec3(.15,.15,.155),vec3(.27,.26,.245),fract(seed*9.)); vec2 g=P.xz/vec2(6.,3.); vec2 gf=abs(fract(g)-.5); float gw=max(fwidth(g.x),fwidth(g.y)); alb*=mix(.8,1.,smoothstep(.5,.49-gw,max(gf.x,gf.y)))*(.88+.2*h31(ivec3(floor(g),int(seed*99.)))); }
    alb*=mix(1.,.7+.6*grain,fd)*(.6+.75*var); if(N.y>.5){ vec2 b=vS.xy*.5-abs(vL); float e=min(b.x,b.y); ao=mix(.55,1.,smoothstep(.3,1.6,e)); if(vS.z<.01) ao=1.; }
    if(N.y>.5){ float wet=smoothstep(.52,.75,n2(P.xz*.16+seed*40.)); alb*=mix(1.,.45,wet); spec=wet*.8; }
  } else if(s==6){ float l=fract(P.y/.42); float a=1.-smoothstep(.1,.5,fwidth(P.y/.42)); alb=vec3(.2,.205,.21)*mix(.7,mix(.32,1.1,smoothstep(.25,.6,l)),a*step(abs(N.y),.5)); }
  else if(s==8){ em=uLampCol*7.; }
  else if(s==10){ float a=atan(vL.x,vL.y)*9.; alb=vec3(.23,.15,.095)*(.65+.5*h31(ivec3(int(floor(a)),3,4)))*mix(1.,.6,step(.93,fract(P.y/.8))); }
  else if(s==11){ alb=mix(vec3(.045,.075,.03),vec3(.09,.12,.045),var)*(.6+.8*grain); vec2 q=abs(vL); float path=max(smoothstep(2.4,2.1,min(q.x,q.y)),smoothstep(1.4,1.1,abs(length(q)-15.))); alb=mix(alb,vec3(.27,.24,.2)*(.8+.3*grain),path); }
  else if(s==12){ alb=mix(vec3(.13,.135,.145),vec3(.32,.32,.32),fract(seed*7.)*.8)*(.7+.5*var); spec=.25; if(N.y>.5&&vS.x>1.){ alb*=.8; } else { alb*=mix(.75,1.,step(.15,fract(P.y*4.))); } }
  else alb=vec3(.36,.35,.33)*(.7+.5*var);
  vec3 col=lit(alb,N,P,ao*mix(.42,1.,shadow(P)),.1)*mix(.8,1.,shadow(P));
  float fr=pow(1.-max(dot(-V,N),0.),5.); if(spec>0.) { vec3 M=N.y>.5&&dist<60.?normalize(N+ondas(P.xz,max(fwidth(P.x),fwidth(P.z)))*spec*.38):N; vec3 r=reflect(V,M); if(N.y>.5) r.y=abs(r.y); fr=mix(fr,pow(1.-max(dot(-V,M),0.),5.),step(.5,N.y)); col+=skyRefl(r)*(fr*.9+.04)*spec*mix(.5,1.,shadow(P)); }
  col+=alb*uLampCol*lampField(P)*(.4+.6*max(N.y,0.));
  o=vec4((col+em)*uTint,packD(dist));
}
`;
export const GROUND_VS = /* glsl */`
${COMMON}
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec3 position; out vec3 vP;
void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }
`;
export const GROUND_FS = CITY_FS.slice(0, CITY_FS.indexOf('void main(){')).replace(/in vec3 vN;[^\n]*\n/, '\n') + /* glsl */`
float ln(float d,float w,float f){ return clamp((w-abs(d))/f+.5,0.,1.)*min(1.,2.*w/f+.0); }
void main(){
  vec3 V=vP-uCam; float dist=length(V); V/=dist; vec3 N=vec3(0,1,0); vec2 p=vP.xz; vec2 fw=max(fwidth(p),vec2(1e-3)); float f=max(fw.x,fw.y);
  vec2 c=vec2(mod(p.x+64.,128.)-64.,mod(p.y+48.,96.)-48.); vec2 a=abs(c); // distância aos eixos
  bool av=a.x<15., st=a.y<10.; float g=n2(p*1.7)*.5+n2(p*9.)*.5, big=n2(p*.11); float fd=1.-smoothstep(30.,140.,dist); g=mix(.5,g,fd);
  vec3 asph=vec3(.055,.056,.06)*(.7+.6*g)*(.75+.5*big); vec3 side=vec3(.19,.185,.175)*(.8+.35*g);
  vec2 sg=abs(fract(p/1.5)-.5); side*=mix(.7,1.,smoothstep(.5,.48-f*.6,max(sg.x,sg.y)));
  float road=max(smoothstep(10.6,10.5-f,a.x),smoothstep(6.1,6.0-f,a.y)); vec3 alb=mix(side,asph,road);
  float inter=step(a.x,10.5)*step(a.y,6.); float m=0., y=0.;
  if(a.y>10.5){ y+=ln(a.x-.18,.07,fw.x); m+=ln(a.x-3.6,.07,fw.x)*step(.5,fract(p.y/6.))+ln(a.x-7.1,.07,fw.x)*step(.5,fract(p.y/6.)); }
  if(a.y>6.6&&a.y<9.6&&a.x<10.) m+=ln(mod(p.x,1.2)-.6,.3,fw.x);
  if(a.x>15.5){ y+=ln(a.y,.08,fw.y); } if(a.x>11.2&&a.x<14.2&&a.y<5.6) m+=ln(mod(p.y,1.2)-.6,.3,fw.y);
  if(a.y>10.&&a.y<10.45&&a.x<10.) m+=.8;
  float wear=.55+.45*big; alb=mix(alb,vec3(.62),clamp(m,0.,1.)*wear*.8); alb=mix(alb,vec3(.55,.36,.08),clamp(y,0.,1.)*wear);
  float curb=ln(a.x-10.5,.1,fw.x)*step(6.,a.y)+ln(a.y-6.,.1,fw.y)*step(10.5,a.x); alb=mix(alb,vec3(.3),clamp(curb,0.,1.));
  float wet=smoothstep(.45,.7,n2(p*.23)+.25*big)*road; alb*=mix(1.,.5,wet); float sh=shadow(vP);
  vec3 col=lit(alb,N,vP,mix(.42,1.,sh),.1)+alb*uLampCol*lampField(vP)*2.2*mix(.4,1.,sh);
  vec3 on=wet>.01&&dist<60.?ondas(p,f)*wet:vec3(0.); vec3 R=reflect(V,normalize(N+vec3(n2(p*3.)-.5,0.,n2(p*3.+9.)-.5)*.05+on*.30)); R.y=abs(R.y); float fr=.03+.97*pow(1.-max(-V.y,0.),5.);
  col+=skyRefl(R)*fr*(.25+.75*wet); 
  { // reflexo molhado dos candeeiros
    float rl=0.; vec3 q=vP+R*(7.6/max(R.y,.05)); rl=exp(-pow(abs(mod(q.z,32.)-16.)*.55,2.))*exp(-pow((abs(mod(q.x+64.,128.)-64.)-9.6)*.8,2.)); col+=uLampCol*rl*(wet*.9+.12)*fr*6.; }
  o=vec4(col*uTint,packD(dist));
}
`;
export const SKY_FS = /* glsl */`
${COMMON}
in vec3 vD; out vec4 o; uniform vec4 uStar; uniform vec3 uDisc; uniform sampler3D uNoise; uniform vec3 uCirrus;
void main(){
  vec3 d=normalize(vD); vec3 c=hazeColor(d); float s=dot(d,uSunDir);
  float r=uStar.y; float disc=smoothstep(cos(r),cos(r*.93),s); vec3 dc=uDisc; 
  if(uStar.z>.0&&disc>0.){ vec3 u=normalize(cross(vec3(0,1,0),uSunDir)), v=cross(uSunDir,u); vec2 q=vec2(dot(d,u),dot(d,v))/r; float m=texture(uNoise,vec3(q*.22+.3,.4)).r*.6+texture(uNoise,vec3(q*.5+.1,.7)).g*.4; dc*=mix(1.,.45+m*.9,uStar.z); dc*=.55+.45*sqrt(max(1.-dot(q,q),0.)); }
  c+=dc*disc;
  if(uStar.x>0.&&d.y>-.05){ // estrelas
    vec3 p=d*210.; ivec3 i=ivec3(floor(p)); vec3 h=h33(i); vec3 q=fract(p)-(.25+.5*h); float tw=.65+.35*sin(uTime*(1.+h.y*3.)+h.x*40.);
    float st=step(.968,h31(i+7))*exp(-dot(q,q)*70.)*(.3+2.6*pow(h.z,6.))*tw; c+=mix(vec3(1.,.82,.66),vec3(.72,.85,1.),h.x)*st*uStar.x*smoothstep(-.02,.22,d.y)*(1.-disc);
  }
  if(d.y>.02){ vec2 q=d.xz/(d.y+.12); float n=texture(uNoise,vec3(q*.11+uTime*.0006,.31)).a*.7+texture(uNoise,vec3(q*vec2(.55,.21)+uTime*.001,.62)).g*.42; float a=smoothstep(.55,.95,n)*smoothstep(.02,.3,d.y); c+=uCirrus*a*(1.+3.*pow(max(s,0.),8.)); }
  o=vec4(c,1e-4);
}
`;
