// Les programmes de la carte graphique (GLSL). Rien n’est une image : le ciel, l’eau et le chrome sont calculés.

/** Le ciel, calculé pour une direction de regard : dégradé, soleil ou lune, étoiles, nuages. Partagé par tous les autres. */
export const SKY = `precision highp float;
uniform vec3 cH,cM,cZ,sunD,sunC,cloudL,cloudD,deep;uniform float T,cover,stars,moon,snow,rain,nuit;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h2(vec2 p){float n=h1(p);return vec2(n,h1(p+n+3.1));}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
const mat2 rot=mat2(.8,.6,-.6,.8);
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*vn(p);p=rot*p*2.03+vec2(17.1,9.2);a*=.5;}return s;}
float dens(vec2 p){float w=fbm(p*.6+3.);return smoothstep(.62-cover*.42,1.02-cover*.34,fbm(p+w*1.1)+.12*w);}
vec3 sky(vec3 d){float y=max(d.y,0.);vec3 c=mix(cH,cM,smoothstep(0.,.24,y));c=mix(c,cZ,smoothstep(.12,.82,y));
 float s=max(dot(d,sunD),0.);c+=sunC*(pow(s,6.)*.16+pow(s,42.)*.35+pow(s,420.)*.9)*(1.-cover*.75);c+=sunC*smoothstep(.99955,.9998,s)*9.*(1.-moon)*(1.-smoothstep(.55,.9,cover));
 if(stars>.01){vec2 q=vec2(atan(d.x,-d.z)*30.,d.y*42.);vec2 i=floor(q),f=fract(q)-.5;vec2 r=h2(i);float m=length(f-(r-.5)*.7);c+=vec3(.8,.88,1.)*smoothstep(.07,.0,m)*step(r.x,.22)*(.25+r.y)*stars*(.75+.25*sin(T*1.7+r.y*40.))*smoothstep(.02,.2,d.y);
  float md=acos(clamp(s,-1.,1.));float disc=smoothstep(.037,.0352,md);vec3 u=normalize(cross(sunD,vec3(0,1,0)));vec2 mp=vec2(dot(d,u),dot(d,cross(u,sunD)))/.037;float cr=fbm(mp*2.2+4.);c=mix(c,vec3(1.05,1.02,.92)*(.72+.42*cr)*(1.-.35*smoothstep(.0,1.3,length(mp-vec2(-.35,.35)))),disc*moon);c+=vec3(.55,.66,.9)*exp(-md*9.)*.35*moon;}
 vec2 p=d.xz/(y+.16)*1.15+vec2(T*.012,T*.004);float k=dens(p);if(k>.003){vec2 l=normalize(sunD.xz+vec2(.001))*.16;float k2=dens(p+l);float li=clamp(.62+(k-k2)*1.5-.35*k,0.,1.);vec3 cc=mix(cloudD,cloudL,li);cc+=sunC*pow(s,8.)*.35*(1.-k);c=mix(c,cc,k*smoothstep(.0,.16,y)*mix(.92,.97,cover));}
 return mix(c,cH,exp(-y*26.)*.55);}
vec3 tone(vec3 x){x=max(x,0.);x=x*(1.+x*.18)/(1.+x*.42);return pow(x,vec3(1./2.2));}`

/** L’écran entier : le ciel au-dessus de l’horizon, l’eau (ou la neige) en dessous, avec le reflet de ce qui est posé dessus. */
export const WATER = `uniform vec2 R;uniform float tan2,shift,asp,pitchC,pitchS,refK,objR,dpr,voile,bord,tz,miroir,haze;uniform vec2 org;uniform vec3 cam;uniform sampler2D ref;varying vec2 v;
vec2 rings(vec2 p,float s,float t){vec2 o=vec2(0.);for(int L=0;L<2;L++){vec2 g=p*s+float(L)*vec2(3.7,1.3);vec2 i=floor(g);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(float(x),float(y));vec2 r=h2(c+float(L)*17.);float ph=fract(t*.62+r.x*7.);vec2 r2=h2(c+floor(t*.62+r.x*7.)*3.1);vec2 d=g-c-.5-(r2-.5)*.8;float l=length(d),k=ph*1.05;float w=sin((l-k)*42.)*smoothstep(.13,.0,abs(l-k))*(1.-ph)*(1.-ph);o+=d/max(l,.001)*w;}}return o;}
void main(){vec2 n=(v*2.-1.);vec3 d=normalize(vec3(n.x*tan2*asp,n.y*tan2+shift,-1.));d=vec3(d.x,d.y*pitchC+d.z*pitchS,-d.y*pitchS+d.z*pitchC);vec3 col;
 if(d.y>.0){col=sky(d);}else{float t=cam.y/max(-d.y,.0015);vec3 P=cam+d*t;t*=tz;float far=1./(1.+t*t*.012);vec2 q=P.xz;vec2 w=vec2(vn(q*1.6+T*.22)-.5,vn(q*1.6+vec2(9.,4.)-T*.19)-.5)*.055+vec2(vn(q*5.2-T*.5)-.5,vn(q*5.2+vec2(3.,8.)+T*.46)-.5)*.026;
  w+=vec2(vn(q*vec2(.5,2.6)+T*.1)-.5,vn(q*vec2(.7,3.1)-T*.12)-.5)*.03;if(rain>.01)w+=rings(q,2.3,T)*.10*rain*smoothstep(26.,3.,t);w*=mix(far,1.,.06)*(1.-snow);vec3 N=normalize(vec3(w.x,1.,w.y));vec3 r=reflect(d,N);r.y=abs(r.y);float F=.03+.97*pow(1.-max(dot(-d,N),0.),4.2);F=mix(F,1.,miroir);
  vec3 s=sky(normalize(r));vec4 o=texture2D(ref,clamp(gl_FragCoord.xy/R+w*vec2(.42,.9)*vec2(1.,1.)*(1.+.6*min(t,9.)*.1),.001,.999));vec3 oc=o.rgb/max(o.a,.01);oc=oc*oc*2.;s=mix(s,oc*.93,smoothstep(.15,.85,o.a));col=mix(deep,s,clamp(F*1.12+.05,0.,1.));
  float sh=smoothstep(objR*1.25,0.,length((P.xz-org)*vec2(1.,1.25)));col*=1.-.42*sh*(1.-snow*.35);
  if(snow>.01){float g=vn(q*26.)*.5+vn(q*70.)*.5,dr=fbm(q*.55);vec3 sn=mix(cM,vec3(1.),mix(.42,.07,nuit))*(.80+.20*dr)+(g-.5)*.05*smoothstep(12.,1.,t);sn=mix(sn,sn*vec3(.62,.72,.86),smoothstep(objR*1.6,.1,length((P.xz-org-vec2(.25,-.2))*vec2(.9,1.2)))*.62);vec3 ice=mix(sn,s,.20*F+.05);col=mix(col,mix(ice,cH,smoothstep(8.,60.,t)*.7),snow);}
  col=mix(col,cH,smoothstep(14.,120.,t)*.62);}
 float pxy=gl_FragCoord.y/R.y;col=mix(col,mix(cH,cM,.35),smoothstep(.56,1.,pxy)*haze);
col=mix(col,mix(deep*.55,mix(cM,vec3(1.),mix(.5,.03,nuit)),snow),smoothstep(.41+voile*.55,.17+voile*.43,pxy)*min(1.,.78+.14*voile)*bord);
 gl_FragColor=vec4(tone(col)+(h1(gl_FragCoord.xy+T)-.5)*.018,1.);}`

/** Un objet en chrome : il reflète le ciel et l’eau du moment. */
export const CHROME = `uniform vec3 cam;uniform float mir,tint;uniform vec3 body;varying vec3 P,N;varying float A;
vec3 env(vec3 r){if(r.y>=0.)return sky(r);vec3 q=vec3(r.x,-r.y,r.z);float F=.10+.62*pow(1.-q.y,3.);vec3 g=mix(deep*.8,sky(normalize(q+vec3(.02*sin(r.x*40.),.03,.02*sin(r.z*37.)))),F);return mix(g,mix(cM,vec3(1.),mix(.4,.08,nuit))*(.46+.2*q.y),snow*.85);}
void main(){if(mir*P.y<-.002)discard;vec3 n=normalize(N),v=normalize(P-cam);vec3 r=reflect(v,n);float f=pow(1.-max(dot(-v,n),0.),4.);
 vec3 c=env(r)*mix(.90,1.05,f);float hz=smoothstep(.11,.0,abs(r.y+.015));c*=1.-.45*hz*(1.-snow*.5);
 float key=pow(max(dot(r,normalize(vec3(-.55,.62,.55))),0.),24.);c+=mix(vec3(1.),sunC,.35)*key*mix(.55,.8,nuit);float rimL=smoothstep(.55,1.,dot(r,normalize(vec3(.95,.15,.25))));c+=mix(cH,vec3(1.),.4)*rimL*mix(.22,.5,nuit);float top=smoothstep(.55,.95,r.y)*nuit;c+=vec3(.34,.44,.68)*top*1.5;float ba=smoothstep(.05,.0,abs(r.x*.8+r.y*.6-.62))*nuit;c+=vec3(.75,.86,1.)*ba*1.1;c*=1.+.35*nuit;
 float ao=mix(A*A,1.,.12);c*=ao;c=mix(c,c*body,tint);
 if(snow>.01){float k=smoothstep(.50,.78,n.y+(vn(P.xz*17.)-.5)*.32+(vn(P.xz*60.)-.5)*.10)*snow;vec3 w=mix(cM,vec3(1.),mix(.62,.34,nuit))*(.70+.34*max(dot(n,normalize(vec3(-.4,.8,.45))),0.))*mix(.75,1.,A);c=mix(c,w,k);}
 gl_FragColor=mir<0.?vec4(sqrt(clamp(c*.5,0.,1.)),1.):vec4(tone(c),1.);}`

export const FULL_VERT = `attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,.9999,1.);}`

export const CHROME_VERT = `attribute vec3 p;attribute vec4 n;uniform mat4 PV,W;uniform float mir;varying vec3 P,N;varying float A;void main(){vec4 w=W*vec4(p,1.);P=w.xyz;N=mat3(W)*(n.xyz);A=n.w;w.y*=mir;P.y=w.y;N.y*=mir;gl_Position=PV*w;}`

/** Le grand mot derrière l’objet */
export const WORD_VERT = `attribute vec2 p;uniform mat4 PV;uniform vec4 box;uniform float mir,z;varying vec2 v;void main(){v=p*.5+.5;vec4 w=vec4(box.x+p.x*box.z,(box.y+p.y*box.w)*mir,z,1.);gl_Position=PV*w;}`

export const WORD = `precision highp float;uniform sampler2D t;uniform vec4 ink;varying vec2 v;void main(){float a=texture2D(t,v).a*ink.a;gl_FragColor=vec4(ink.rgb*a,a);}`

export const FALL_VERT = `attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}`

/** Pluie et neige devant l’image */
export const FALL = `precision highp float;uniform float T,rain,snow,asp;uniform vec3 col;varying vec2 v;float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){float a=0.;vec2 q=vec2((v.x-.5)*asp,v.y);if(rain>.01)for(int i=0;i<3;i++){float z=float(i),s=15.+z*13.;vec2 g=vec2(q.x*s+q.y*1.3+z*3.,q.y*(1.7+z*.7)+T*(2.9-z*.5));vec2 c=floor(g),f=fract(g);float r=h1(c+z*7.);float w=.022+.012*z;a+=step(r,.34)*smoothstep(w,.0,abs(f.x-.5+(r*2.4-.4)*.5))*smoothstep(.0,.35,f.y)*smoothstep(.62,.45,f.y)*mix(.34,.16,z/2.)*rain;}
if(snow>.01)for(int i=0;i<5;i++){float z=float(i),s=3.2+z*3.1;vec2 g=vec2(q.x*s+sin(T*.5+z*2.+q.y*3.)*.35+z*5.,q.y*s+T*(.32+.05*z)*s*.32);vec2 c=floor(g),f=fract(g)-.5;float r=h1(c+z*13.),r2=h1(c+9.+z);float rad=mix(.17,.06,z/4.)*(.5+.7*r2);a+=step(r,.42)*smoothstep(rad,rad*mix(.1,.6,z/4.),length(f-vec2(r2-.5,r*2.-.4)*.55))*mix(.55,.9,z/4.)*snow;}
a=min(a,1.);gl_FragColor=vec4(col*a,a);}`

/** La ville (WebGL 2) : couleurs et ombres douces déjà dans les sommets */
export const CITY_VERT = `#version 300 es
layout(location=0) in vec4 p;layout(location=1) in vec4 n;layout(location=2) in vec4 c;
uniform mat4 PV,W,SM;uniform vec4 box;uniform vec3 dl;uniform float mir;out vec3 P,N,S,Q;out vec4 C;out float A;
void main(){vec4 w=W*vec4(p.xyz*box.w+box.xyz,1.);P=w.xyz;Q=P-dl;N=mat3(W)*(n.xyz*255.-128.)/127.;A=n.w;C=c;vec4 s=SM*vec4(P+normalize(N)*.03,1.);S=s.xyz*.5+.5;if(mir<0.)w.z=-.6-w.z;gl_Position=PV*w;}`

export const CITY = `precision highp sampler2DShadow;in vec3 P,N,S,Q;in vec4 C;in float A;out vec4 O;
uniform sampler2DShadow sh;uniform vec3 vSun,vSunC,amb,sol,cam,gain;uniform float vNuit,px,mir;
void main(){if(P.z<-.302)discard;vec3 n=normalize(N),a=pow(C.rgb,vec3(2.2)),v=normalize(cam-P);float e=C.a,s=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)s+=texture(sh,vec3(S.xy+vec2(float(x),float(y))*px*1.1,S.z-.0012));s/=9.;
 if(S.x<0.||S.x>1.||S.y<0.||S.y>1.)s=1.;float nl=max(dot(n,vSun),0.),haut=n.z*.5+.5;
 float au=smoothstep(.62,.80,n.z+(vn(Q.xy*3.1)-.5)*.35+(vn(Q.xy*11.)-.5)*.18)*snow*(1.-step(.9,e));float som=1.-smoothstep(.06,.24,dot(a,vec3(.33)));a=mix(a,vec3(.92,.95,1.),au*(1.-.72*som*(1.-smoothstep(.12,.2,Q.z))));
 float eau=rain*step(.93,n.z)*(1.-smoothstep(.12,.2,Q.z));a*=1.-eau*.42;
 vec3 am=mix(sol,amb,haut)*mix(A*A,1.,.12);vec3 c=a*(am+vSunC*nl*s);
 vec2 q=fract((Q.xy-n.xy*.03+2.5)/5.)*5.-2.5;float l=min(length(vec3(q-vec2(1.88),Q.z-1.05)),length(vec3(q+vec2(1.88),Q.z-1.05)));c+=a*vec3(1.,.62,.28)*vNuit*(1.5/(1.+l*l*3.2))*(.35+.65*haut)*A;
 if(eau>.01){float fl=vn(Q.xy*2.2)*.6+vn(Q.xy*7.)*.4;c=mix(c,cM*1.05,eau*smoothstep(.38,.62,fl)*.34);}
 vec3 em=C.rgb;vec3 li=e>.93?em*em*mix(1.15,2.3,vNuit):mix(vec3(1.,.66,.30),em,.25)*e*4.4*vNuit*step(.06,e);c=e>.93?li:c+li;
 float fr=pow(1.-max(dot(n,v),0.),3.);if(e<.93&&e>.02)c+=amb*(.12+.6*fr)*(1.-vNuit*.8);
 c+=a*amb*fr*haut*.35;c*=gain;
 c*=mix(.42,1.,smoothstep(-.30,-.10,P.z));
 O=mir<0.?vec4(sqrt(clamp(c*.5,0.,1.)),1.):vec4(tone(c),1.);}`

export const SHADOW_VERT = `#version 300 es
layout(location=0) in vec4 p;uniform mat4 PV,W;uniform vec4 box;void main(){gl_Position=PV*W*vec4(p.xyz*box.w+box.xyz,1.);}`

export const SHADOW = `#version 300 es
precision mediump float;void main(){}`
