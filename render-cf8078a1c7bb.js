// SJTU · ENU in metres. Standalone WebGL 2, no remote dependencies.
(()=>{
'use strict';
const base=`#version 300 es
precision highp float;
uniform float nearClip;
uniform vec3 eye, rightV, upV, frontV, sun, duskTint;
uniform vec2 proj;
uniform mat4 lightMatrix;
uniform float tick, night, amber, rain, quality;
uniform float competition;
vec3 grade(vec3 c){
 if(competition==0.)return c;
 float y=dot(c,vec3(.24,.68,.08));
 float daylight=1.-night;
 vec3 colorBias=mix(vec3(-.008,.008,.021),vec3(.054,.027,-.012),smoothstep(.19,.8,y));
 vec3 crisp=(mix(vec3(y),c,.89)-.36)*1.14+.382+colorBias;
 return clamp(mix(c,crisp,.31+.69*daylight),0.,1.);
}
`;
const atmosphere=`
float hash(vec2 p){
 vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));v+=dot(v,v.yzx+33.33);
 return fract((v.x+v.y)*v.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
vec3 horizon(){
 return mix(mix(mix(vec3(.79,.87,.93),vec3(1.,.76,.53),amber),vec3(.63,.68,.71),rain),vec3(.09,.135,.21),night);
}
vec3 sky(vec3 d){
 float s=max(dot(d,sun),0.);
 vec3 zenith=mix(mix(mix(vec3(.18,.48,.79),vec3(.27,.39,.63),amber),vec3(.39,.45,.49),rain),vec3(.015,.032,.085),night);
 vec3 c=mix(horizon(),zenith,pow(clamp(d.z,0.,1.),.48));
 c+=mix(vec3(1.,.91,.73),vec3(1.,.55,.24),amber)*(.21*pow(s,6.)+.48*pow(s,85.)+1.8*smoothstep(.9998,.99998,s))*(1.-rain)*(1.-night*.92);
 return c;
}
vec3 film(vec3 c){
 c=max(c,vec3(0));
 vec3 h=max(c-.78,0.);
 return min(c,.78)+.22*(1.-exp(-4.545*h));
}
`;
const skyV=base+`
out vec3 dir;
void main(){
 vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;
 dir=frontV+p.x*proj.x*rightV+p.y*proj.y*upV;
 gl_Position=vec4(p,1,1);
}`;
const skyF=base+atmosphere+`
in vec3 dir; out vec4 color;
void main(){
 vec3 d=normalize(dir);vec3 c=sky(d);
 if(d.z>.005){
 vec2 p=d.xy/(d.z+.06)*vec2(2.,4.)+vec2(0.,tick*.007);
 float n=noise(p)*.54+noise(p*2.35)*.27+(quality>0.?noise(p*5.3)*.13+noise(p*12.)*.06:.094);
 float a=smoothstep(.48,.73,n)*smoothstep(.015,.19,d.z);
 c=mix(c,mix(vec3(1.,.98,.96),vec3(.73,.75,.77),rain),a*.49*(1.-night));
 }
 color=vec4(grade(film(c)),1);
}`;
const vertex=base+`
layout(location=0) in vec3 pos;
layout(location=3) in vec4 pose;
layout(location=4) in vec2 axis;
vec3 rotation(vec3 v){return vec3(mat2(axis,vec2(-axis.y,axis.x))*v.xy,v.z);}
vec3 place(vec3 v){return pose.xyz+rotation(v)*pose.w;}
layout(location=1) in vec3 norm;
layout(location=2) in vec4 albedo;
layout(location=5) in vec3 stepLeft;
layout(location=6) in vec3 stepRight;
uniform float gait;
// Only the separately drawn driver uses these controls. Parked instances of
// the very same sedan keep their original hubs, orientations and lights.
uniform vec4 drive; // wheel phase, steer, brake, direction (+1/-1, 0 off)
out vec3 pt, normal, tint, objectPos;
flat out int kind;
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
void main(){
 vec3 p=pos,n=norm;
 if(gait!=0.)p=mix(pos,gait<0.?stepLeft:stepRight,abs(gait));
 objectPos=pos;
 tint=albedo.rgb;
 kind=int(albedo.a*255.+.5);
 if(drive.w!=0.){
  // cars12.py sedan, in metres. The tyre is separated from the arch by
  // 38 mm. The hub cylinder contains the entire wheel and no bodywork.
  vec3 hub=vec3(p.x>0.?1.363:-1.364,sign(p.y)*.78344,.320);
  vec3 q=p-hub;
  if(abs(q.y)<.104&&dot(q.xz,q.xz)<.1025){
   mat2 spin=turn(drive.x);
   q.xz=spin*q.xz;n.xz=spin*n.xz;
   if(hub.x>0.){
    float t=tan(drive.y);
    mat2 steer=turn(atan(2.727*t,2.727+hub.y*t));
    q.xy=steer*q.xy;n.xy=steer*n.xy;
   }
   p=q+hub;
  }
  // Identify only the original lens faces by their paint codes.
  ivec3 rgb=ivec3(albedo.rgb*255.+.5);
  if(pos.x< -2.09 && pos.z>.65){
   if(rgb==ivec3(141,27,34)||rgb==ivec3(194,58,56)){
    float lit=max(drive.z,max(night,rain)*.42);
    if(lit>0.){kind=15;tint=vec3(1.42,.103,.047)*lit;}
   }else if(rgb==ivec3(211,211,201)&&drive.w<0.){
    kind=15;tint=vec3(1.15,1.12,1.);
   }
  }else if(pos.x>2.09&&night+rain>0.&&(rgb==ivec3(181,202,208)||rgb==ivec3(230,239,235))){
   kind=15;tint=vec3(1.22,1.19,1.09);
  }
 }
 pt=place(p);normal=rotation(n);
 if(kind==2){
 pt.xy+=vec2(.075,.035)*sin(pos.z*1.49+pos.y*.9+pos.x*.37+tick*1.82)*(1.+rain);
 }
 vec3 dp=pt-eye;
 float z=dot(dp,frontV);
 gl_Position=vec4(dot(dp,rightV)/proj.x,dot(dp,upV)/proj.y,z-2.*nearClip,z);
}`;
const shadowV=base+`
layout(location=0) in vec3 pos;
layout(location=3) in vec4 pose;
layout(location=4) in vec2 axis;
vec3 rotation(vec3 v){return vec3(mat2(axis,vec2(-axis.y,axis.x))*v.xy,v.z);}
vec3 place(vec3 v){return pose.xyz+rotation(v)*pose.w;}
void main(){gl_Position=lightMatrix*vec4(place(pos),1);}`;
// Campus-space glass proxy. Blue/green channels encode the visible crowns
// and building heights in metres. No painted-in skyline or camera-specific sky.
const glazing=`
uniform highp sampler2D skyline;
// Moving contact and light spill are evaluated on the actual road surface.
// They must not go into the static shadow atlas, which is cached across frames.
uniform vec4 carBase;
uniform vec3 carHeading;
vec3 roadLight(vec3 c,vec3 p){
 if(carBase.w<.5||abs(p.z-carBase.z)>.12)return c;
 vec2 offset=p.xy-carBase.xy;
 if(dot(offset,offset)>400.)return c;
 mat2 worldToCar=mat2(carHeading.x,-carHeading.y,carHeading.y,carHeading.x);
 vec2 q=worldToCar*offset;
 float contact=1.-smoothstep(-.25,.48,max(abs(q.x)-2.23,abs(q.y)-.91));
 vec2 shadowPos=q+.72*(worldToCar*sun.xy)/max(sun.z,.26);
 float shadowAmount=1.-smoothstep(-.19,.39,max(abs(shadowPos.x)-2.01,abs(shadowPos.y)-.9));
 c*=1.-max(.58*contact,.29*shadowAmount*(1.-max(night,rain)));
 if(night+rain>0.&&q.x>2.33){
  float d=q.x-2.33;
  float beam=1.-smoothstep(.16+.039*d,.73+.23*d,abs(abs(q.y)-.61));
  beam*=smoothstep(.1,2.8,d)*(1.-smoothstep(4.,16.,d));
  c+=vec3(.38,.358,.285)*beam*max(night,.24*rain);
 }
 if(q.x< -2.33&&carHeading.z>0.){
  float red=1.-smoothstep(.1,1.49,length(vec2(q.x+2.33,1.75*(abs(q.y)-.61))));
  c+=vec3(.194,.014,.006)*red*(.17+.83*max(night,rain));
 }
 return c;
}
vec3 glassView(vec3 p,vec3 d,vec3 light,float detail,float fine){
 vec3 bg=sky(d);
 float daylight=(1.-night*.84)*(1.-rain*.24);
 vec3 ground=mix(vec3(.29,.29,.25),vec3(.47,.51,.49),smoothstep(-.26,.02,d.z));
 bg=mix(ground*daylight,bg,smoothstep(-.11,.035,d.z));
 float leaf=0.,built=0.,height=0.;
 // Horizontal travel in metres. Rays near grazing incidence begin beyond
 // the wall edge to avoid intersecting the building that owns the window.
 for(int i=0;i<10;i++){
  float t=3.45+float(i)*(2.15+.37*float(i));
  vec3 p1=p+t*d;
  vec2 at=(p1.xy+vec2(1344.,864.))/vec2(3072.,2304.);
  vec2 h=textureLod(skyline,at,0.).gb*vec2(70.,24.);
  float e=1.-smoothstep(0.,.58,-p1.z);
  float tree=smoothstep(1.5,4.,p1.z)*smoothstep(-1.,1.,h.y-p1.z+fine*2.);
  leaf=max(leaf,(1.-built)*tree*e);
  float wall=smoothstep(.2,1.4,h.x-p1.z)*e;
  height=mix(height,p1.z,wall*(1.-built));
  built=max(built,wall);
 }
 vec3 facade=vec3(.47,.48,.46)+vec3(.045,.026,.01)*fine;
 facade*=.93+.07*cos(height*1.96);
 vec3 crown=vec3(.155,.222,.173)*(.97+fine*.33);
 bg=mix(bg,facade*daylight,built*.92);
 bg=mix(bg,crown*daylight,leaf*(.78+.12*detail));
 float face=mix(.27,.53,smoothstep(-.14,.44,d.z));
 return mix(light,bg,face+clamp(.04*fine,-.04,.04));
}
// Simulated interior bounce, registered to the facade instead of the
// camera. Keep lobby glazing dark enough for the raised signs to read.
vec3 eveningPane(vec3 c,vec3 p,vec3 n,vec3 v){
 float side=1.-smoothstep(.34,.8,abs(n.z));
 vec2 along=vec2(-n.y,n.x);
 if(along.x<0.)along=-along;
 float h=max(0.,p.z-.14);
 vec2 room=vec2(dot(p.xy,along)/3.73,h/3.55);
 vec2 cell=floor(room);
 float occ=hash(cell+vec2(6.7,12.9));
 float ambientRoom=.13+.87*smoothstep(.51,.81,occ);
 float tint=hash(cell+vec2(28.,.52));
 vec3 warm=mix(vec3(.805,.596,.404),vec3(.708,.716,.668),tint);
 vec2 loc=fract(room);
 float bounce=.62+.29*smoothstep(.04,.77,loc.y)+.09*cos(6.283*(loc.x-.5));
 float edge=min(min(loc.x,1.-loc.x),min(loc.y,1.-loc.y));
 bounce*=.39+.61*smoothstep(0.,.17,edge);
 float normalView=smoothstep(.02,.85,abs(dot(n,v)));
 float front=mix(.205,.60,smoothstep(3.85,6.45,h));
 return mix(c,warm,ambientRoom*front*side*bounce*mix(.38,1.,normalView));
}
// Thin metallic lettering, enamel and clearcoat. Keep ordinary building
// window lighting away from vehicle windscreens, including in low mode.
vec3 coated(int material,vec3 p,vec3 n,vec3 view,vec3 paint,vec3 shaded,float visible,float close,float grain){
 vec3 r=reflect(-view,n);
 float edge=1.-clamp(dot(n,view),0.,1.);
 float f=edge*edge*edge*edge;
 float s=clamp(dot(r,sun),0.,1.);
 float sunStrength=visible*(1.-night)*(1.-rain);
 vec3 chrome=sky(r);
 chrome=mix(vec3(.27,.255,.223)*(1.-night*.86),chrome,smoothstep(-.32,.08,r.z));
 if(material==11){
  vec3 reflected=glassView(p+.35*n,r,shaded*.84,close,grain);
  return mix(reflected,chrome,.09+.36*f)+sunStrength*.42*pow(s,185.)*vec3(1.,.95,.84);
 }
 if(material==9){
  vec3 gold=paint*(.58+.64*chrome);
  return mix(shaded,gold*(1.-night*.79),.24+.37*f)
       +mix(paint,vec3(1.,.97,.92),.46)*pow(s,39.)*.54*sunStrength;
 }
 float d=material==12?.081:.031;
 return mix(shaded,chrome,d+.28*f)+sunStrength*vec3(1.,.92,.78)*(material==12?.53:.25)*pow(s,material==12?145.:63.);
}
`;
// East Circle granite setts. Positions are measured on the plaza, not in
// screen space. Each arch contains eight stones with staggered radial joints.
const plazaStone=`
void fanstone(vec2 enu,float dst,vec3 grain,inout vec3 tint,inout vec3 N){
 mat2 axes=mat2(.93764649,.34759037,-.34759037,.93764649);
 vec2 p=(enu-vec2(46.31,-39.364))*axes;
 float footprint=max(length(dFdx(p)),length(dFdy(p)));
 float fade=(1.-smoothstep(.013,.052,footprint))*(1.-smoothstep(9.,32.,dst));
 // Match the mean of the paving including the grout when the joints vanish.
 tint*=vec3(.914,.894,.904)+.054*grain.b;
 if(fade<=0.)return;
 float col=floor(p.x/.84+.5);
 float x=p.x-.84*col;
 float toe=max(0.,abs(x)-.406);
 float radiusX=abs(x)-toe*toe/.028;
 float rise=sqrt(.545*.545-radiusX*radiusX);
 float row=(p.y+.545-rise+.0024*grain.b)/.098;
 float t=fract(row)-.5;
 float end=1.-smoothstep(.32,.42,abs(x));
 float ang=atan(x,rise+t*.098*end);
 float stone=ang/.21996207+.5*mod(floor(row),2.);
 // Small differences in stone width, tapering to the keystones.
 stone+=end*.065*(noise(vec2(col*8.+stone,floor(row)*1.53))-.5);
 vec2 joint=vec2((fract(stone+.5)-.5)*.11988,t*.098*rise/.545);
 // Distance to the nearest inside edge, including softened chipped corners.
 vec2 e=vec2(.05994,.049*rise/.545)-abs(joint);
 float dist=min(e.x,e.y)-.27*max(.013-e.x-e.y,0.)+.0031*grain.g;
 float aa=max(.0017,.48*footprint);
 float edge=1.-smoothstep(.0041-aa,.0041+aa,dist);
 float id=col*8.+floor(stone);
 float tone=hash(vec2(id,floor(row)))-.5;
 float red=hash(vec2(floor(row),id+17.))-.5;
 float face=1.041+.098*tone+.227*grain.r+.091*grain.g;
 vec3 warm=vec3(.035,-.013,-.041)*red;
 tint*=mix(vec3(1.),mix(vec3(face)+warm,vec3(.71+.155*grain.g),edge),fade);
 vec2 across=vec2(x,rise)/.545;
 vec2 bevel=e.x<e.y?sign(joint.x)*vec2(across.y,-across.x):sign(joint.y)*across;
 float rim=1.-smoothstep(.0008,.0041+aa,abs(dist-.005));
 N=normalize(N+fade*vec3(axes*bevel*(rim*.142*(1.-smoothstep(.002,.012,footprint)))+grain.xy*.089,0.));
}
`;
// Cast-in-place underpass walls share the grey material in underpasses.py.
// World-space pores, formwork seams and weathering stay put as the eye moves.
const concrete=`
void panelGrain(vec3 pt, vec3 n, float dist2, sampler2D grain, inout vec3 al){
 if(dist2>625.||abs(n.z)>.2||distance(al,vec3(136.,145.,148.)/255.)>.006)return;
 vec2 p=vec2(dot(pt.xy,vec2(-n.y,n.x)),pt.z);
 vec3 rough=texture(grain,p*.48).rgb-.5;
 vec3 fine=texture(grain,p*1.82).rgb-.5;
 vec3 drip=texture(grain,p*vec2(.144,.017)).rgb-.5;
 float leak=noise(p*vec2(2.7,.37))-.5;
 float s=fract((p.y-.42)/1.35);
 float aa=max(.002,fwidth(p.y)*.37);
 float joint=(1.-smoothstep(.00265-aa,.00265+aa,min(s,1.-s)))*min(1.,.003/aa);
 float base=1.-smoothstep(.1,1.04+leak*.3,p.y);
 float pits=smoothstep(.29,.47,rough.r);
 float variation=.12*rough.r+.08*rough.g+.065*rough.b+.14*fine.r+.056*fine.g-.22*pits;
 variation+=.065*leak+.105*drip.b+.048*drip.g-.16*joint-.12*base;
 al*=1.+(1.-smoothstep(60.,625.,dist2))*variation;
}`;
const apparel=`
in vec3 objectPos;
vec3 outfit(int material,vec3 c,vec3 N,vec3 V,float vis){
 vec2 uv=objectPos.xz+objectPos.y*vec2(.67,.39);
 float rim=1.-clamp(dot(N,V),0.,1.);
 float edge=rim*rim;
 float day=1.-night*.72;
 vec3 refl=reflect(-V,N);
 vec3 light=vec3(.72,.87,1.);
 float spec=max(0.,dot(refl,sun));
 if(material==33){
  float glint=smoothstep(-.14,.28,refl.z);
  return (mix(vec3(.048,.079,.093),vec3(.39,.58,.65),glint)+
   .19*light*edge+pow(spec,22.)*vis)*day;
 }
 float grain=noise(floor(uv*310.))-.5;
 if(material==31){
  float patches=noise(uv*13.)+.48*noise(uv*36.)+.25*noise(uv*71.);
  float dye=.83+.16*smoothstep(.62,.68,patches)+.16*smoothstep(.99,1.06,patches);
  float crease=noise(uv*vec2(19.,72.)+noise(uv*15.)*3.);
  c*=dye*(.91+crease*.18+grain*.15);
  c+=day*light*(.098*edge+.043*pow(spec,7.)*vis);
 }else{
  c+=day*light*(.078*edge+.16*pow(spec,26.)*vis+.02*grain);
 }
 return c*(.88+.12*smoothstep(.05,.67,objectPos.z))+light*.013*day;
}`;
const fragment=base+atmosphere+glazing+plazaStone+concrete+apparel+`
in vec3 pt, normal, tint;
flat in int kind;
uniform highp sampler2DShadow shadow;
uniform vec2 texel, resolution;
uniform int reflectMode;
uniform float mirrorPlane;
uniform sampler2D lake, lighting, grainMap;
out vec4 color;
float visibility(vec3 p,vec3 N){
 vec3 q=(lightMatrix*vec4(p+N*texel.y*.7,1)).xyz*.5+.5;
 float edge=max(abs(q.x-.5),abs(q.y-.5));
 if(edge>.5 || q.z>1. || q.z<0.)return 1.;
 q.z-=(.00007+texel.y*(1.-abs(dot(N,sun)))*.002);
 float a=texture(shadow,q);
 if(quality>0.){
 vec3 t=vec3(.74*texel.x,.74*texel.x,0.);
 a=(a+texture(shadow,q+t)+texture(shadow,q-t)+texture(shadow,q+vec3(t.x,-t.y,0))+texture(shadow,q+vec3(-t.x,t.y,0)))*.2;
 }
 return mix(a,1.,smoothstep(.41,.498,edge));
}
void main(){
 if(reflectMode==1 && (kind==3 || pt.z<max(.06,mirrorPlane+.012)))discard;
 vec3 V=normalize(eye-pt);
 vec3 N=normalize(normal);
 if(dot(N,V)<0.)N=-N;
 float dst=length(eye-pt);
 vec2 uv=abs(N.z)>.7?pt.xy:vec2(abs(N.x)>.7?pt.y:pt.x,pt.z);
 vec3 al=tint;
 float closeup=1.-smoothstep(24.,125.,dst);
 // Filter the high frequency aggregate in screen space to prevent shimmer.
 vec3 pore=texture(grainMap,uv*.127).rgb-.5;
 float grit=pore.r;
 float micro=pore.g*.63+pore.b*.37;
 float grain=noise(uv*.32)-.5;
 float glossy=0.;
 float rim=1.-clamp(dot(N,V),0.,1.);
 // Uncoursed granite in the lake marker and its three low companions.
 if(kind==0 && dst<32. && (distance(al,vec3(.67843,.56863,.50196))<.008||distance(al,vec3(.65882,.57647,.50588))<.008)){
  float veins=noise(uv*3.4)-.5;
  float fleck=(noise(uv*36.)-.5)*(1.-smoothstep(.25,1.,length(fwidth(uv))*36.));
  al*=1.+.281*veins+.212*fleck+.39*micro+.24*grit;
  N=normalize(N+vec3(.19*micro,.13*grit,.23*fleck));
 }
 // Painted plaster, stone and metal all retain their source mesh colours.
 if(kind==0&&abs(N.z)<.4&&closeup>0.){
  panelGrain(pt,N,dst*dst,grainMap,al);
  float pale=smoothstep(.54,.86,al.g);
  float baseDirt=1.-smoothstep(0.,.83+.38*grain,pt.z);
  float runoff=noise(uv*vec2(3.4,.29))-.5;
  al*=1.+closeup*(.043*grit+.031*grain+.053*micro+.056*runoff*pale-.095*baseDirt*pale);
  al+=vec3(.016,.004,-.009)*grain;
 }
 if(kind==3){
 vec2 p=pt.xy;
 float wave=sin(p.y*3.+sin(p.x*.85)+tick*1.23)+.51*cos(p.x*1.87+p.y*3.7-tick*1.58);
 vec2 cap=texture(grainMap,p*vec2(.026,.081)+vec2(.005,-.019)*tick).gb-.5;
 vec2 slope=vec2(.017*wave,.023*sin(p.y*2.7-tick*1.12+noise(p*.7)*6.)+.01*wave);
 N=normalize(vec3(slope+cap*mix(.044,.108,rain),1.));
 al=mix(vec3(.104,.249,.226),al,.25+.15*grain);
 glossy=.96;
 }else if(kind==1){
 // Slight variation in the transmission of neighbouring glass panes.
 float waviness=noise(uv*.58)-.5;
 N=normalize(N+vec3(waviness,-waviness,pore.b)*vec3(.015,.015,.007));
 al*=.71+.15*grain+.058*micro;
 glossy=.67;
 }else if(kind==5){
 float mottling=noise(uv*1.48)-.5;
 al*=1.+closeup*(.153*grit+.141*micro+.092*mottling)+grain*.11;
 al=mix(al,al*vec3(1.045,1.013,.953),smoothstep(.34,.68,mottling+.25));
 N=normalize(N+vec3(pore.xy*.106*closeup,0.));
 glossy=rain*(.12+.58*smoothstep(.50,.69,noise(uv*.62)));
 }else if(kind==14){
 fanstone(pt.xy,dst,texture(grainMap,pt.xy*.824).rgb-.5,al,N);
 glossy=rain*(.09+.31*smoothstep(.4,.72,noise(uv*.62)));
 }else if(kind==13){
 // Fine upright, stack-bonded mosaic at the library. Derivatives fade
 // the joints before the tile pitch reaches one sample per screen pixel.
 vec2 st=vec2(dot(pt.xy,normalize(vec2(N.y,-N.x)+vec2(.0001))),pt.z)/vec2(.064,.212);
 vec2 fw=max(fwidth(st),vec2(.001));
 vec2 edgeDist=.5-abs(fract(st)-.5);
 vec2 lines=1.-smoothstep(vec2(.034,.011)-.46*fw,vec2(.034,.011)+.46*fw,edgeDist);
 float fade=1.-smoothstep(.17,.55,max(fw.x,fw.y));
 float tile=hash(floor(st))-.5;
 al*=1.+.046*grain+.047*micro*closeup+tile*fade*.109;
 al=mix(al,vec3(.75,.68,.61),.46*max(lines.x,lines.y)*fade*(1.-abs(N.z)));
 glossy=.018+rain*.1;
 }else if(kind==6){
 al*=1.+(grit*.086+.067*micro)*closeup+grain*.063;
 al*=1.-.097*(1.-smoothstep(.11,.92+.36*grain,pt.z));
 if(abs(N.z)<.3 && closeup>0. && quality>0.){
 vec2 scaled=uv*vec2(3.75,10.);
 // Take derivatives before staggering alternate courses. Fade unresolved
 // mortar to its mean coverage instead of switching individual bricks on/off.
 vec2 fw=max(.5*fwidth(scaled),vec2(.03));
 scaled.x+=.5*mod(floor(scaled.y),2.);
 vec2 seam=abs(fract(scaled)-.5);
 vec2 lines=smoothstep(vec2(.465)-fw,vec2(.465)+fw,seam)*min(vec2(1.),.055/fw);
 float mortar=mix(max(lines.x,lines.y),.135,smoothstep(.16,.48,max(fw.x,fw.y)));
 al=mix(al,vec3(.76,.73,.68),.29*mortar*(1.-smoothstep(5.,24.,dst)));
 }
 }else if(kind==7){
 al*=.97+grain*(.071+.14*closeup)+grit*.094*closeup+.095*(noise(uv*.074)-.5)+.12*(noise(uv*.029)-.5);
 }else if(kind==2){
 if(closeup>.08 && quality>0.){
  vec2 leaves=vec2(pt.x+.74*pt.y,pt.z-.61*pt.y+.32*pt.x);
  float cluster=noise(leaves*3.1);
  vec2 freq=leaves*vec2(13.,20.);
  float leaf=mix(noise(freq),.5,smoothstep(.3,1.,length(fwidth(freq))));
  float detail=.39*cluster+.61*leaf;
  al*=.86+.14*smoothstep(.23,.42,detail);
  al*=1.+closeup*(detail-.515)*1.15;
  N=normalize(N+closeup*vec3(leaf-.5,cluster-.5,grain)*1.17);
 }
 al*=1.+grit*.118*closeup+grain*.24;
 al*=mix(vec3(.84,.82,.85),vec3(1.065,1.045,.982),smoothstep(.5,9.,pt.z));
 N=normalize(N+vec3(0.,0.,.41));
 }
 float vis=(rain>.5||night>.5)?1.:visibility(pt,N);
 float ndl=max(dot(N,sun),0.);
 if(kind==2)ndl=.165+.835*abs(dot(N,sun));
 vec3 direct=mix(vec3(1.,.94,.78),vec3(1.12,.60,.23),amber)*vis*ndl;
 vec3 ambient=mix(vec3(.23,.217,.196),vec3(.405,.508,.646),.5+.5*N.z);
 ambient*=mix(.7,1.,smoothstep(.05,2.3,pt.z)+max(N.z,0.)*(1.-smoothstep(.05,2.3,pt.z)));
 vec3 energy=mix(ambient+direct,vec3(.47,.52,.57)*(.78+.22*N.z),rain);
 energy=mix(energy,vec3(.034,.059,.136)*(.81+.19*N.z),night);
 vec2 atlas=texture(lighting,(pt.xy+vec2(1344.,864.))/vec2(3072.,2304.)).rg;
 float contact=atlas.r*(1.-smoothstep(.05,3.,pt.z));
 energy+=atlas.g*night*vec3(1.2,.63,.18)*(1.-smoothstep(.15,6.,pt.z));
 if(kind==2){
  float transmission=pow(max(dot(-V,sun),0.),3.)*vis*(1.-night)*(1.-rain);
  energy+=vec3(.52,.39,.12)*transmission;
 }
 vec3 c=al*sqrt(max(energy,vec3(0)))*(1.-.40*contact);
 if(kind==5||kind==14){
  float sheen=.014+.121*rim*rim;
  c+=sheen*vec3(.84,.90,1.)*(1.-.87*night)*(1.-.73*contact)*(.81+micro*.28);
 }
 if(kind==3)c*=1.-.14*contact;
 if(kind>=9 && kind<=12)c=coated(kind,pt,N,V,al,c,vis,closeup,micro);
 if(kind==1||kind==3||glossy>.0){
 vec3 refl=reflect(-V,N);
 float fresnel=.18+.82*pow(1.-max(0.,dot(N,V)),4.);
 vec3 reflCol=sky(refl);
 if(refl.z<.04)reflCol*=mix(.42,1.,smoothstep(-.15,.04,refl.z));
 if(reflectMode==2 && (kind==3||kind==5||kind==14))reflCol=texture(lake,clamp(gl_FragCoord.xy/resolution+N.xy*.11,vec2(.002),vec2(.998))).rgb;
 if(kind==1){
  float fine=noise(uv*6.)-.5;
  vec3 proxy=glassView(pt+N*.9,refl,c,closeup,fine);
  c=mix(proxy,reflCol,.31*fresnel);
 }else if(kind==3){
  c=mix(c,reflCol,clamp(.315+.64*fresnel,.31,.93));
 }else c=mix(c,reflCol,glossy*(.35+.65*fresnel));
 c+=vec3(1.,.89,.66)*glossy*vis*pow(max(dot(refl,sun),0.),128.)*(1.-rain)*(1.-night);
 if(kind==1 && night>.5)c=eveningPane(c,pt,N,V);
 }
 if(kind==4)c=mix(c,vec3(1.7,1.13,.53),night+rain*.24);
 if(kind==15)c=tint;
 if(kind>=31&&kind<=33)c=outfit(kind,c,N,V,vis);
 if(kind==5||kind==7||kind==14)c=roadLight(c,pt);
 float haze=1.-exp(-dst*(.00048+rain*.00144)*mix(1.,.3,smoothstep(30.,800.,eye.z)));
 c=mix(c,horizon(),haze);
 if(kind==8)c=vec3(.11,.87,.91);
 color=vec4(grade(film(c)),1.);
}`;

// Low quality omits the planar reflection pass. Avoiding discard lets the
// driver reject hidden fragments before running the water/material code.
const compactF=base+atmosphere+glazing+plazaStone+concrete+apparel+`
in vec3 pt,normal,tint;
flat in int kind;
uniform highp sampler2DShadow shadow;
uniform sampler2D lighting,grainMap;
out vec4 color;
void main(){
 vec3 v=eye-pt;
 float d2=dot(v,v);
 v*=inversesqrt(max(.0001,d2));
 vec3 n=dot(normal,v)<0.?-normal:normal;
 vec3 local=(lightMatrix*vec4(pt+n*.12,1.)).xyz*.5+.5;
 float lit=1.;
 if(max(abs(local.x-.5),abs(local.y-.5))<.495&&night+rain<.5)
   lit=texture(shadow,vec3(local.xy,local.z-.0008));
 vec2 atlas=texture(lighting,(pt.xy+vec2(1344.,864.))/vec2(3072.,2304.)).rg;
 vec2 uv=abs(n.z)>.65?pt.xy:vec2(pt.x+pt.y,pt.z);
 vec3 tex=texture(grainMap,uv*.079).rgb-.5;
 vec3 al=tint;
 if(kind==0)panelGrain(pt,n,d2,grainMap,al);
 float sunlit=max(0.,dot(n,sun));
 float nearFade=1.-smoothstep(200.,6000.,d2);
 if(kind==2){
  sunlit=.24+.76*abs(dot(n,sun));
  al*=1.+tex.g*.35+tex.r*.5*nearFade;
 }else if(kind==7){
  al*=.97+tex.r*.16*nearFade+tex.g*.092+tex.b*.136;
 }else if(kind==14){
  fanstone(pt.xy,sqrt(d2),texture(grainMap,pt.xy*.824).rgb-.5,al,n);
  sunlit=max(0.,dot(n,sun));
 }else if(kind==5||kind==6||kind==13){
  al*=1.+tex.r*.20*nearFade+tex.b*.064;
 }
 vec3 direct=mix(vec3(1.,.94,.78),vec3(1.12,.60,.23),amber);
 vec3 indirect=vec3(.305,.361,.42)+n.z*vec3(.092,.145,.21);
 vec3 energy=mix(indirect+direct*lit*sunlit,vec3(.47,.52,.57)*(.78+.22*n.z),rain);
 energy=mix(energy,vec3(.034,.059,.136)*(.81+.19*n.z),night);
 float baseLight=1.-smoothstep(.15,4.,pt.z);
 energy+=atlas.g*night*vec3(1.2,.63,.18)*baseLight;
 vec3 c=al*sqrt(energy)*(1.-.38*atlas.r*baseLight);
 if(kind==3){
  vec2 sampleUV=vec2(pt.x+.35*pt.y,pt.y-.28*pt.x);
  float r=texture(grainMap,sampleUV*vec2(.014,.17)+tick*vec2(-.004,.018)).b-.5;
  float s=texture(grainMap,sampleUV*vec2(.025,.24)+tick*vec2(.005,-.028)).g-.5;
  float wave=(r+.58*s)*mix(.118,.235,nearFade);
  float horizonMix=clamp(1.-v.z+wave,0.,1.);
  vec3 lakeColor=mix(vec3(.10,.33,.36),vec3(.37,.58,.65),horizonMix);
  lakeColor=mix(lakeColor,horizon(),.43*horizonMix*horizonMix+wave);
  lakeColor*=mix(vec3(1.),vec3(.12,.23,.33),night);
  c=lakeColor*(.75+.25*lit+wave);
  float spark=max(0.,dot(sun,vec3(-v.xy,v.z))+wave*.27);
  c+=direct*(1.-max(rain,night))*lit*smoothstep(.96,1.03,spark);
 }else if(kind==1){
  float rim=1.-abs(dot(v,n));
  c=mix(glassView(pt+n*.9,reflect(-v,n),c*.78,0.,tex.g),horizon(),.22*rim*rim);
  if(night>.5)c=eveningPane(c,pt,normalize(n),v);
 }else if((kind==5||kind==14)&&rain>.5)c=mix(c,horizon(),.11+.2*tex.b);
 if(kind>=9 && kind<=12)c=coated(kind,pt,normalize(n),v,al,c,lit,nearFade,tex.g);
 if(kind==4)c=mix(c,vec3(1.,.86,.47),night+.22*rain);
 if(kind==15)c=tint;
 if(kind>=31&&kind<=33)c=outfit(kind,c,normalize(n),v,lit);
 if(kind==5||kind==7||kind==14)c=roadLight(c,pt);
 if(kind==8)c=vec3(.11,.87,.91);
 float fog=1.-exp(-sqrt(d2)*(.00048+rain*.00144)*mix(1.,.3,smoothstep(30.,800.,eye.z)));
 color=vec4(grade(mix(c,horizon(),fog)),1.);
}`;
// Render the full, source-derived meshes into four elevation views once.
// Texture rows are species / variant pairs. A card keeps the original pivot and size.
const bakeV=base+`
layout(location=0) in vec3 pos;
layout(location=1) in vec3 norm;
layout(location=2) in vec4 albedo;
uniform vec2 dimensions,angle;
out vec3 al;
void main(){
 vec3 p=pos-vec3(0.,0.,dimensions.x);
 gl_Position=vec4(vec3(p.x,dot(p.yz,angle),dot(p.yz,vec2(angle.y,-angle.x)))/dimensions.y,1.);
 al=albedo.rgb*(.78+.28*abs(dot(norm,vec3(.5,-.6,.62)))+.12*p.z/dimensions.y);
}`;
const bakeF=base+`
in vec3 al;out vec4 color;
void main(){color=vec4(al,1.);}`;
const canopyV=base+atmosphere+`
layout(location=3) in vec4 origin;
layout(location=4) in vec2 row;
uniform float rows;
out vec2 uv;
flat out vec3 shade,air;
flat out float fog;
void main(){
 vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
 vec3 d=origin.xyz-eye;
 float dist=length(d),elev=clamp(-d.z/dist,0.,1.);
 float axis=floor(asin(elev)*1.90986+.5);
 vec3 axisX=normalize(vec3(d.y+.00001,-d.x,0.));
 vec3 axisY=normalize(cross(axisX,d));
 vec3 p=d+(axisX*q.x+axisY*q.y)*origin.w;
 float depth=dot(p,frontV);
 gl_Position=vec4(dot(p,rightV)/proj.x,dot(p,upV)/proj.y,depth-2.*nearClip,depth);
 uv=(vec2(q.x*sign(row.y),q.y)*.5+.5+vec2(axis,row.x))/vec2(4.,rows);
 fog=1.-exp(-dist*(.00048+rain*.00144)*mix(1.,.30,smoothstep(30.,800.,eye.z)));
 shade=mix(mix(mix(vec3(.96,1.,.92),vec3(.99,.83,.65),amber),vec3(.68,.72,.74),rain),vec3(.18,.24,.36),night)*abs(row.y);
 air=horizon();
}`;
const canopyF=base+`
uniform sampler2D trees;
uniform float rows;
in vec2 uv;
flat in vec3 shade,air;
flat in float fog;
out vec4 color;
void main(){
 // Keep the full filtering footprint inside its own species and angle.
 vec2 size=vec2(textureSize(trees,0)),grid=vec2(4.,rows);
 vec2 dx=dFdx(uv),dy=dFdy(uv),cell=floor(uv*grid);
 vec2 edge=4./size;
 vec4 a=textureGrad(trees,clamp(uv,cell/grid+edge,(cell+1.)/grid-edge),dx,dy);
 if(a.a<.33)discard;
 color=vec4(grade(mix(a.rgb*shade/a.a,air,fog)),1.);
}`;
const weatherV=base+`
out float alpha;
float rnd(float n){return fract(sin(n*132.12)*7489.51);}
void main(){
 float i=float(gl_VertexID/3);
 float seed=rnd(i),speed=.5+1.1*seed;
 vec2 p=fract(vec2(rnd(i+471.)+.043*tick*speed,rnd(i+57.1)-tick*speed))*2.-1.;
 int v=gl_VertexID%3;
 p+=v==0?vec2(-.0011,0.):v==1?vec2(.0011,0.):vec2(-.002,.056)*speed;
 alpha=(v==2?0.:.23)*(.4+.6*seed);
 gl_Position=vec4(p,0.,1.);
}`;
const weatherF=base+`
in float alpha;
out vec4 color;
void main(){color=vec4(.83,.90,.95,alpha*(1.-night*.6));}`;

const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const f=1/(Math.hypot(...a)||1);return a.map(v=>v*f)};
const {sin,cos,hypot}=Math;
class Mesh {
 constructor(){this.values=[]}
 face(a,b,c,rgb,kind=0){
  const n=unit(cross(b.map((v,i)=>v-a[i]),c.map((v,i)=>v-a[i])));
  for(let p of [a,b,c])this.values.push([p,n,rgb,kind])
 }
 quad(a,b,c,d,rgb,kind){this.face(a,b,c,rgb,kind);this.face(a,c,d,rgb,kind)}
 tube(a,b,r,rgb,sides=6){
  let d=unit(b.map((v,i)=>v-a[i])),x=unit(cross(d,Math.abs(d[2])>.9?[1,0,0]:[0,0,1])),y=cross(d,x);
  const ring=(p,i)=>p.map((q,k)=>q+r*(x[k]*cos(i*6.283185/sides)+y[k]*sin(i*6.283185/sides)));
  for(let i=0;i<sides;i++)this.quad(ring(a,i),ring(a,i+1),ring(b,i+1),ring(b,i),rgb)
 }
 bytes(){
  const buf=new ArrayBuffer(this.values.length*20),v=new DataView(buf);
  this.values.forEach(([p,n,c,k],i)=>{
   for(let j=0;j<3;j++){v.setFloat32(i*20+4*j,p[j],true);v.setInt8(i*20+12+j,Math.round(n[j]*127));v.setUint8(i*20+16+j,c[j])}
   v.setUint8(i*20+19,k)
  });return new Uint8Array(buf)
 }
}
function bicycle(){
 let m=new Mesh(),dark=[32,40,49],silver=[176,188,190],orange=[243,129,42];
 for(let y of [-.55,.55]){
  const wheel=i=>[0,y+.338*sin(i*Math.PI/16),.36+.338*cos(i*Math.PI/16)];
  for(let i=0;i<32;i++){
   m.tube(wheel(i),wheel(i+1),.023,dark);
   if(i%2===0)m.tube([0,y,.36],wheel(i),.003,silver,3);
  }
  m.tube([0,y,.36],y<0?[0,-.21,.89]:[0,.35,1.04],.022,orange);
 }
 for(let [a,b,r,c] of [
 [[0,-.55,.36],[0,0,.32],.02,orange],[[0,0,.32],[0,-.21,.89],.035,orange],
 [[0,0,.32],[0,.38,.78],.037,orange],[[0,-.17,.78],[0,.38,.78],.026,orange],
 [[0,-.33,.92],[0,-.12,.92],.071,dark],[[-.28,.35,1.04],[.28,.35,1.04],.018,silver],
 [[-.16,0,.32],[.16,0,.32],.026,dark]
 ])m.tube(a,b,r,c);
 for(let s of [-1,1])m.tube([s*.28,.35,1.04],[s*.28,.22,1.055],.024,dark);
 return m.bytes();
}
// Draw a small sedan immediately while the detailed model streams in.
function fallbackSedan(){
 const car=new Mesh(),body=[211,217,221],glass=[53,75,87],rubber=[34,38,43];
 const ring=(rear,front,halfWidth,z)=>[
  [rear,-halfWidth,z],[front,-halfWidth,z],[front,halfWidth,z],[rear,halfWidth,z]
 ];
 const shell=(bottom,top,color,windows=false)=>{
  for(let i=0;i<4;i++){
   const j=(i+1)%4;
   car.quad(bottom[i],bottom[j],top[j],top[i],windows?glass:color)
  }
  car.quad(...top,color)
 };
 shell(ring(-2.29,2.29,.88,.32),ring(-2.31,2.29,.90,.84),body);
 shell(ring(-1.82,1.27,.83,.84),ring(-1.03,.43,.67,1.45),body,true);
 for(const x of [-1.364,1.363])for(const side of [-1,1]){
  const edge=side*.907,inside=side*.674;
  car.tube([x,inside,.32],[x,edge,.32],.32,rubber,16);
  const hub=[x,edge+side*.001,.32],alloy=[152,161,165];
  const point=i=>[x+.19*cos(i*Math.PI/8),hub[1],.32-side*.19*sin(i*Math.PI/8)];
  for(let i=0;i<16;i++)car.face(hub,point(i),point(i+1),alloy);
 }
 return car.bytes()
}
function path(points){
 let m=new Mesh();
 for(let j=1;j<points.length;j++){
  const a=points[j-1],b=points[j],q=unit([b[1]-a[1],a[0]-b[0],0]);
  let pt=(p,s)=>[p[0]+q[0]*s,p[1]+q[1]*s,(p[2]||0)+.18];
  m.quad(pt(a,-.18),pt(a,.18),pt(b,.18),pt(b,-.18),[25,225,216],8);
 }
 return m.bytes()
}
function ground(){
 let m=new Mesh();
 const grid=[-6000,...Array.from({length:81},(_,i)=>i*48-1920),6000];
 for(let i=1;i<grid.length;i++)for(let j=1;j<grid.length;j++){
  const x=grid[i-1],y=grid[j-1],X=grid[i],Y=grid[j],z=-.055;
  m.quad([x,y,z],[X,y,z],[X,Y,z],[x,Y,z],[119,150,83],7)
 }
 return m.bytes()
}
const sunTable={
 '07:30':[.89,-.43,.39,.55,0],
 '晨光':[.85,-.48,.55,.37,0],
 '08:00':[.83,-.5,.64,.2,0],
 '12:00':[.065,-.48,1.47,0,0],
 '17:30':[-.97,-.19,.24,1,0],
 '20:00':[-.68,.37,.58,0,1]
};
window.createRenderer=async function(canvas,data,progress=()=>{}){
 const g=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});
 if(!g)throw Error('无法建立 WebGL 2 上下文，请启用浏览器硬件加速。');
 function program(v,f){
  const p=g.createProgram();
  for(let [type,source] of [[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){
   let s=g.createShader(type);g.shaderSource(s,source);g.compileShader(s);
   if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));
   g.attachShader(p,s);g.deleteShader(s)
  }
  g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));
  let u={};for(let i=0;i<g.getProgramParameter(p,g.ACTIVE_UNIFORMS);i++){
   const {name}=g.getActiveUniform(p,i);u[name]=g.getUniformLocation(p,name)
  }
  return {p,u}
 }
 progress('初始化光影');
 const compact=program(vertex,compactF);
 const baker=program(bakeV,bakeF),cards=program(canopyV,canopyF);
 const weather=program(weatherV,weatherF),main=program(vertex,fragment),sky=program(skyV,skyF),depth=program(shadowV,base+'void main(){}');
 const B=g.ARRAY_BUFFER,T=g.TEXTURE_2D,F=g.FRAMEBUFFER,instances=g.createBuffer();
 // Arrange each level of detail into local batches. Bounds include all three
 // corners, even for triangles crossing a cell boundary (roads and water).
 // This function is also serialized into the mesh decoder worker.
 function lodBands(bytes){
  const xyz=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4);
  const n=xyz.length/15,ids=new Uint32Array(n),groups=[],byCell=new Map();
  for(let i=0;i<n;i++){
   const j=i*15,k=bytes[i*60+19];
   const x=Math.min(xyz[j],xyz[j+5],xyz[j+10]),X=Math.max(xyz[j],xyz[j+5],xyz[j+10]);
   const y=Math.min(xyz[j+1],xyz[j+6],xyz[j+11]),Y=Math.max(xyz[j+1],xyz[j+6],xyz[j+11]);
   const z=Math.min(xyz[j+2],xyz[j+7],xyz[j+12]),Z=Math.max(xyz[j+2],xyz[j+7],xyz[j+12]);
   const size=Math.max(X-x,Y-y,Z-z);
   const band=k===3||size>=4||k===7||k===6&&size>.95||k===5&&size>.7?0:
    size>=1.18||k===1&&size>.42||k===4?1:size>.38?2:3;
   const cell=n<1500||size>55?0:(Math.floor((x+X)/112)+1024)*2048+Math.floor((y+Y)/112)+1024;
   const key=cell*4+band;
   let group=byCell.get(key);
   if(!group){
    group={id:groups.length,band,cell,x,y,z,X,Y,Z,count:0};
    byCell.set(key,group);groups.push(group)
   }
   group.x=Math.min(group.x,x);group.X=Math.max(group.X,X);
   group.y=Math.min(group.y,y);group.Y=Math.max(group.Y,Y);
   group.z=Math.min(group.z,z);group.Z=Math.max(group.Z,Z);
   ids[i]=group.id;group.count+=3
  }
  const offsets=new Uint32Array(groups.length),cells=[],counts=[0,0,0,0];
  let start=0;
  groups.sort((a,b)=>a.band-b.band||a.cell-b.cell);
  for(const g of groups){
   const r=.5*Math.hypot(g.X-g.x,g.Y-g.y,g.Z-g.z);
   cells.push({x:(g.x+g.X)/2,y:(g.y+g.Y)/2,z:(g.z+g.Z)/2,r,band:g.band,start,count:g.count});
   offsets[g.id]=start*5;start+=g.count;
   for(let b=g.band;b<4;b++)counts[b]=start
  }
  const words=new Uint32Array(bytes.buffer,bytes.byteOffset,xyz.length),out=new Uint32Array(words.length);
  for(let i=0;i<n;i++){
   const to=offsets[ids[i]];offsets[ids[i]]+=15;
   for(let j=0;j<15;j++)out[to+j]=words[i*15+j]
  }
  return {bytes:new Uint8Array(out.buffer),counts,cells}
 }
 function upload(bytes,instanced=false,keepOrder=false,prepared=null){
  let radius=0,pivot=0,counts,cells;
  if(instanced){
   let p=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4),lo=Infinity,hi=-Infinity;
   for(let i=2;i<p.length;i+=5){lo=Math.min(lo,p[i]);hi=Math.max(hi,p[i])}
   pivot=(lo+hi)*.5;
   for(let i=0;i<p.length;i+=5)radius=Math.max(radius,p[i]**2+p[i+1]**2+(p[i+2]-pivot)**2);
   radius=Math.sqrt(radius)*1.07
  }else if(!keepOrder&&bytes.byteLength>=600){({bytes,counts,cells}=prepared||lodBands(bytes))}

  let vao=g.createVertexArray(),vbo=g.createBuffer();
  g.bindVertexArray(vao);g.bindBuffer(B,vbo);g.bufferData(B,bytes,g.STATIC_DRAW);
  for(let [i,n,type,off] of [[0,3,g.FLOAT,0],[1,3,g.BYTE,12],[2,4,g.UNSIGNED_BYTE,16]]){
   g.enableVertexAttribArray(i);g.vertexAttribPointer(i,n,type,i!==0,20,off);
  }
  if(instanced){
   g.bindBuffer(B,instances);
   for(let [i,n,o] of [[3,4,0],[4,2,16]]){
    g.enableVertexAttribArray(i);g.vertexAttribPointer(i,n,g.FLOAT,false,24,o);g.vertexAttribDivisor(i,1)
   }
  }
  g.bindVertexArray(null);
  return {vao,vbo,radius,pivot,counts,cells,count:bytes.byteLength/20,dispose(){g.deleteVertexArray(vao);g.deleteBuffer(vbo)}}
 }
 const field=upload(ground()),bike=upload(bicycle());
 function draw(a){g.bindVertexArray(a.vao);g.drawArrays(g.TRIANGLES,0,a.count)}
 // Linear interpolation both within and between mip levels. Only material
 // textures use anisotropy. Height lookups, picks and shadows are data.
 const af=g.getExtension('EXT_texture_filter_anisotropic');
 const maxAF=af?Math.min(8,g.getParameter(af.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):1;
 function mipFilter(){
  g.texParameteri(T,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);
  g.texParameteri(T,g.TEXTURE_MAG_FILTER,g.LINEAR);
  g.generateMipmap(T)
 }
 function target(size,shadow,levels=1){
  let tex=g.createTexture(),fbo=g.createFramebuffer();
  g.bindTexture(T,tex);g.bindFramebuffer(F,fbo);
  for(let t of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(T,t,g.LINEAR);
  for(let t of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(T,t,g.CLAMP_TO_EDGE);
  if(shadow){
   g.texStorage2D(T,1,g.DEPTH_COMPONENT24,size,size);g.texParameteri(T,g.TEXTURE_COMPARE_MODE,g.COMPARE_REF_TO_TEXTURE);
   g.framebufferTexture2D(F,g.DEPTH_ATTACHMENT,T,tex,0);g.drawBuffers([g.NONE]);g.readBuffer(g.NONE);
  }else{
   let z=g.createRenderbuffer();g.bindRenderbuffer(g.RENDERBUFFER,z);
   g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT24,size,size);
   g.framebufferRenderbuffer(F,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,z);
   g.texStorage2D(T,levels,g.RGBA8,size,size);g.framebufferTexture2D(F,g.COLOR_ATTACHMENT0,T,tex,0)
  }
  if(g.checkFramebufferStatus(F)!==g.FRAMEBUFFER_COMPLETE)throw Error('帧缓冲不可用');
  g.bindFramebuffer(F,null);return {fbo,tex,size}
 }
 const mobile=matchMedia('(pointer:coarse)').matches;
 const dbg=g.getExtension('WEBGL_debug_renderer_info');
 const software=dbg&&/SwiftShader|llvmpipe|software/i.test(g.getParameter(dbg.UNMASKED_RENDERER_WEBGL));
 const shade=target(software?512:mobile?1024:2048,true),mirror=target(software?192:mobile?256:512,false);
 const tiles=window.TILES||[],assets=window.INSTANCES||[],manifest=new Map();
 const sedan=assets.find(a=>a.id==='park12_sedan_white'),carPose=new Float32Array(6);
 const basicSedan=upload(fallbackSedan(),true);
 for(let t of tiles)manifest.set(t.url,t);
 for(let a of assets){
  for(let t of [a,a.lod])if(t){manifest.set(t.url,t);t.inst=true;t.batch=new Float32Array(a.poses.length*6)}
 }
 let loadQueue=[],queueTimer=0,version=0,active=0,frame=0,downloaded=0,failed=[];
 async function inflate(str){
  let bytes=str;
  if(typeof str==='string'){
   const raw=atob(str);bytes=new Uint8Array(raw.length);
   for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  }
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const buf=await new Response(stream).arrayBuffer(),words=new Uint32Array(buf),n=words[0],out=new Uint32Array(n*5);
  let j=1;
  for(let k=0;k<3;k++){
    let count=words[j++],offset=j;j+=count;
    const idx=count<65536?new Uint16Array(buf,j*4,n):new Uint32Array(buf,j*4,n);
    j+=Math.ceil(idx.byteLength/4);
    for(let i=0;i<n;i++)out[i*5+k]=words[offset+idx[i]];
  }
  for(let i=0;i<n*5;i+=15){
   out[i+3]=out[i+8]=out[i+13]=words[j++];
   out[i+4]=out[i+9]=out[i+14]=words[j++];
  }
  if(j!==words.length)throw Error("Corrupt tile");
  return out.buffer
 }
 // Keep triangle classification and vertex rearrangement off the UI thread.
 function decoderSource(){
  return lodBands.toString()+inflate.toString()+`
  onmessage=async({data:[url,s,instanced]})=>{
   try{
    const bytes=new Uint8Array(await inflate(s));
    const result=instanced||bytes.length<600?{bytes}:lodBands(bytes);
    postMessage([url,result],[result.bytes.buffer])
   }catch{postMessage([url,null])}
  }`
 }
 // Download immutable mesh bundles relative to the deployed project path.
 if(!window.DecompressionStream)throw Error('请升级浏览器后重试。');
 const waiting=new Map(),transfers=new Map();
 async function request(file){
  for(let attempt=0;;attempt++){
   const controller=new AbortController();
   const timeout=setTimeout(()=>controller.abort(),45000);
   try{
    const response=await fetch(file,{signal:controller.signal,cache:attempt?'reload':'default'});
    if(!response.ok)throw Error('HTTP '+response.status);
    return await response.arrayBuffer()
   }catch(err){
    if(attempt>=2)throw err;
    await new Promise(ok=>setTimeout(ok,500*(attempt+1)))
   }finally{clearTimeout(timeout)}
  }
 }
 function decode(t,bytes){
  if(!worker){
   inflate(bytes).then(buf=>finish(t.url,buf),()=>finish(t.url,null));return
  }
  waiting.set(t.url,bytes);
  worker.postMessage([t.url,bytes,!!t.inst])
 }
 function finish(url,buf,prepared=null){
  const t=manifest.get(url);
  if(!t.loading)return;
  waiting.delete(url);active--;t.loading=false;
  if(!buf||buf.byteLength!==20*t.n){
   t.error=true;failed.push(url);console.warn('场景分块不可用',url);
  }else{
   t.gpu=upload(new Uint8Array(buf),t.inst,false,prepared);downloaded+=buf.byteLength;version++
  }
  pump()
 }
 let worker;
 try{
  const js=decoderSource();
  const src=URL.createObjectURL(new Blob([js],{type:'text/javascript'}));
  worker=new Worker(src);URL.revokeObjectURL(src);
  worker.onmessage=({data:[url,result]})=>finish(url,result?.bytes.buffer,result);
  worker.onerror=()=>{
   worker?.terminate();worker=null;
   for(const [url,bytes] of waiting)decode(manifest.get(url),bytes)
  }
 }catch{worker=null}
 async function load(t){
  if(t.gpu||t.loading||t.error)return;
  t.loading=true;active++;
  try{
   const [file,offset,size]=window.MESH_FILES[t.url];
   if(!transfers.has(file))transfers.set(file,request(file).finally(()=>transfers.delete(file)));
   const data=await transfers.get(file);
   decode(t,new Uint8Array(size===data.byteLength?data:data.slice(offset,offset+size)))
  }catch(err){
   console.warn(err);finish(t.url,null)
  }
 }
 function pump(){
  let limit=10;
  while(loadQueue.length&&active<10&&limit-->0)load(loadQueue.shift());
  if(loadQueue.length&&active<10&&!queueTimer)queueTimer=setTimeout(()=>{queueTimer=0;pump()},5)
 }
 for(let a of assets){if(!window.MESH_FILES||!a.lod)load(a);if(a.lod)load(a.lod)}
 // Red stores approximate contact shading. Green stores lamp spill, metre-space atlas.
 function lightingAtlas(){
  let atlas=document.createElement('canvas');atlas.width=2048;atlas.height=1536;
  const ctx=atlas.getContext('2d'),s=2/3;
  ctx.fillStyle='#000';ctx.fillRect(0,0,2048,1536);ctx.setTransform(s,0,0,s,896,576);
  ctx.beginPath();
  for(let b of data.buildings||[])for(let loop of [b.points,...(b.holes||[])]){
   if(!loop.length)continue;
   ctx.moveTo(...loop[0]);for(let p of loop)ctx.lineTo(...p);ctx.closePath();
  }
  ctx.shadowBlur=8;ctx.shadowColor='#f00';ctx.fillStyle='#f00';ctx.fill('evenodd');
  ctx.shadowBlur=0;ctx.globalCompositeOperation='lighter';
  function stamp(color){
   const c=document.createElement('canvas');c.width=c.height=40;
   const a=c.getContext('2d'),r=a.createRadialGradient(20,20,0,20,20,20);
   r.addColorStop(0,color);r.addColorStop(1,'transparent');a.fillStyle=r;a.fillRect(0,0,40,40);return c
  }
  const lamp=stamp('#00ff00'),shade=stamp('#b20000');
  for(let a of assets){
   const cycle=/^(bike|roadbike|ebike|scooter_)/.test(a.id);
   if(a.id.startsWith('park12_')||cycle){
    const mini=a.id.startsWith('park12_mini_'),dx=cycle?1.035:mini?1.64:2.77,dy=cycle?.53:mini?1.17:1.32;
    for(let [x,y,z,yaw,scale] of a.poses){
     ctx.save();ctx.translate(x,y);ctx.rotate(yaw);ctx.scale(scale,scale);
     ctx.drawImage(shade,-dx,-dy,dx*2,dy*2);ctx.restore();
    }
    continue;
   }
   let tree=a.id.includes('tree'),light=a.id.includes('lamp');if(!tree&&!light)continue;
   for(let [x,y,z,yaw,scale] of a.poses){
    let r=(tree?5.3:11)*scale;
    ctx.drawImage(tree?shade:lamp,x-r,y-r,2*r,2*r)
   }
  }
  let tex=g.createTexture();g.activeTexture(g.TEXTURE2);g.bindTexture(T,tex);
  g.texImage2D(T,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,atlas);mipFilter();
  for(let t of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(T,t,g.CLAMP_TO_EDGE);
  return tex
 }
 const contact=lightingAtlas();
 // Encode proxy heights in a second atlas. Building holes remain open.
 function skylineAtlas(){
  const atlas=document.createElement('canvas');atlas.width=2048;atlas.height=1536;
  const c=atlas.getContext('2d');c.fillStyle='#000';c.fillRect(0,0,2048,1536);
  c.setTransform(2/3,0,0,2/3,896,576);
  for(const b of data.buildings||[]){
   c.fillStyle='rgb(0,'+Math.min(255,Math.round((b.height||10)*255/70))+',0)';
   c.beginPath();
   for(const q of [b.exteriorV5||b.exteriorV4||b.points,...(b.holes||[])]){
    if(!q.length)continue;
    c.moveTo(...q[0]);for(let i=1;i<q.length;i++)c.lineTo(...q[i]);c.closePath()
   }
   c.fill('evenodd')
  }
  c.globalCompositeOperation='lighten';
  const sizes={plane:[13,5],camphor:[10,4.2],ginkgo:[11,2.8],redwood:[16,2.6],willow:[9,4.6],sakura:[6.6,3.7],osmanthus:[5.8,2.4]};
  for(const a of assets)if(a.id.includes('tree')||a.id==='course_camphor'){
   const [h,r]=sizes[Object.keys(sizes).find(k=>a.id.includes(k))]||[10,4];
   for(const [x,y,z,angle,scale] of a.poses){
    c.fillStyle='rgb(0,0,'+Math.max(0,Math.min(255,Math.round((z+h*scale)*255/24)))+')';
    c.beginPath();c.arc(x,y,r*scale,0,Math.PI*2);c.fill()
   }
  }
  const tex=g.createTexture();g.activeTexture(g.TEXTURE5);g.bindTexture(T,tex);
  g.texImage2D(T,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,atlas);
  for(const k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(T,k,g.LINEAR);
  for(const k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(T,k,g.CLAMP_TO_EDGE);
  return tex
 }
 const buildingHeights=skylineAtlas();
 function noiseMap(){
  const tex=g.createTexture(),buf=new Uint8Array(256*256*4);
  g.activeTexture(g.TEXTURE4);g.bindTexture(T,tex);
  let seed=705877;
  for(let i=0;i<256*256;i++){
   seed=Math.imul(1664525,seed)+1013904223|0;
   buf[4*i]=seed>>>24;buf[4*i+3]=255
  }
  function smooth(x,y,stride){
   let i=x/stride,j=y/stride,ix=Math.floor(i),iy=Math.floor(j),mask=256/stride-1;
   let a=i-ix,b=j-iy;a=a*a*(3-2*a);b=b*b*(3-2*b);
   let p=ix*4,q=((ix+1)&mask)*4,u=iy*1024,v=((iy+1)&mask)*1024;
   return ((1-a)*buf[u+p]+a*buf[u+q])*(1-b)+((1-a)*buf[v+p]+a*buf[v+q])*b
  }
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
   let p=(x+y*256)*4;
   buf[p+1]=smooth(x,y,4);buf[p+2]=smooth(x,y,16)
  }
  g.texImage2D(T,0,g.RGBA,256,256,0,g.RGBA,g.UNSIGNED_BYTE,buf);mipFilter();
  return tex
 }
 const grainTex=noiseMap();
 let anisotropy=1;
 function surfaceFilter(q){
  const level=Math.min(maxAF,[1,4,8][q]);
  if(level===anisotropy)return;
  for(const [unit,texture] of [[g.TEXTURE2,contact],[g.TEXTURE4,grainTex]]){
   g.activeTexture(unit);g.bindTexture(T,texture);
   g.texParameterf(T,af.TEXTURE_MAX_ANISOTROPY_EXT,level)
  }
  anisotropy=level
 }
 const vegetation=assets.filter(a=>a.lod&&/tree|shrub/.test(a.id));
 // Keep atlas tile boundaries aligned through the last (1/8) mip.
 const rows=4*Math.max(1,Math.ceil(vegetation.length/4)),levels=4;
 const side=8*Math.floor(Math.min(software||mobile?120:176,g.getParameter(g.MAX_TEXTURE_SIZE)/rows)/8);
 g.activeTexture(g.TEXTURE3);
 const foliage=target(side*rows,false,levels);
 g.texParameteri(T,g.TEXTURE_MAX_LEVEL,levels-1);
 const cardVAO=g.createVertexArray(),cardData=new Float32Array(vegetation.reduce((n,a)=>n+a.poses.length*6,0));
 g.bindVertexArray(cardVAO);g.bindBuffer(B,instances);
 for(let [i,n,o] of [[3,4,0],[4,2,16]]){
  g.enableVertexAttribArray(i);g.vertexAttribPointer(i,n,g.FLOAT,false,24,o);g.vertexAttribDivisor(i,1)
 }
 g.bindVertexArray(null);
 function bakeTrees(){
  if(!vegetation.some(a=>a.gpu&&!a.baked))return;
  g.bindFramebuffer(F,foliage.fbo);g.useProgram(baker.p);
  g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
  // Keep the atlas square and give all four elevation slices equal width.
  const width=foliage.size/4;
  for(let i=0;i<vegetation.length;i++){
   let a=vegetation[i];if(!a.gpu)continue;
   let obj=a.gpu;
   g.uniform2f(baker.u.dimensions,obj.pivot,obj.radius);
   for(let j=0;j<4;j++){
    let angle=j*Math.PI/6;
    g.viewport(j*width,i*side,width,side);
    g.uniform2f(baker.u.angle,sin(angle),cos(angle));draw(obj)
   }
   a.baked=true;a.row=i;
  }
  g.bindVertexArray(null);g.bindFramebuffer(F,null);
  g.activeTexture(g.TEXTURE3);g.bindTexture(T,foliage.tex);
  mipFilter()
 }
 // Pose acceleration: each 80 m cell conservatively encloses all its assets.
 for(let a of assets){
  const grid=new Map();
  for(let [x,y,z,angle,s] of a.poses){
   const i=Math.floor(x/80),j=Math.floor(y/80),key=i*8192+j;
   if(!grid.has(key))grid.set(key,{cx:i*80+40,cy:j*80+40,p:[]});
   grid.get(key).p.push(x,y,z,s,cos(angle),sin(angle));
  }
  a.cells=Array.from(grid.values());
  a.isSmall=/fallen|reeds/.test(a.id);a.isLarge=/shelter|shuttle|lamp/.test(a.id);
 }

 g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);
 let key='',lightMatrix,center=[0,0],lastPath='',route,scale=1,timing=[],requested=0;
 const stats={failed,marks:0,samples:g.getParameter(g.SAMPLES)};
 let impacts,bar,footprint,arenaFX;
 const visitors=new Map(),outfits=new Map();
 function fallenMesh(r,color){
  const key='down'+r.id;
  if(!visitors.has(key)){
   const {bytes,animate}=window.makeFall(Mesh,color,r.id);
   const model=upload(bytes,false,true);
   model.animate=animate;visitors.set(key,model)
  }
  const model=visitors.get(key),frame=model.animate(r.fall);
  if(frame){g.bindBuffer(B,model.vbo);g.bufferSubData(B,0,frame)}
  return model
 }
 function visitorYaw(r){return r.yaw+.56*r.fall*r.fall*(3-2*r.fall)}
 // One pair of stride buffers per outfit. The colour variations use the
 // same vertex order, so changing a player's colours only copies packed RGB.
 function visitorMesh(r,riding,gait,color){
  const item=r.play&&[2,3].includes(r.slot)?r.slot:1;
  const shape=[riding,r.play,item].join(),key=shape+','+r.id;
  let outfit=outfits.get(shape);
  if(!outfit){
   outfit={};
   outfit.bytes=window.makeVisitor(Mesh,color,0,riding,r.play,r.id,item,null,outfit);
   outfits.set(shape,outfit)
  }
  if(!visitors.has(key)){
   const bytes=outfit.bytes.slice(),palette=window.visitorPalette(color,r.play,r.id);
   for(const [start,end,index] of outfit.runs){
    const [red,green,blue]=palette[index];
    for(let j=start;j<end;j+=20){bytes[j]=red;bytes[j+1]=green;bytes[j+2]=blue}
   }
   visitors.set(key,upload(bytes,false,true))
  }
  const model=visitors.get(key);
  if(gait&&!model.steps){
   if(!outfit.steps){
    outfit.steps=[-1,1].map(side=>{
     const bytes=window.makeVisitor(Mesh,color,side,riding,r.play,r.id,item);
     const source=new Float32Array(bytes.buffer),xyz=new Float32Array(model.count*3);
     for(let i=0;i<model.count;i++){
      xyz[3*i]=source[5*i];xyz[3*i+1]=source[5*i+1];xyz[3*i+2]=source[5*i+2]
     }
     const buffer=g.createBuffer();
     g.bindBuffer(B,buffer);g.bufferData(B,xyz,g.STATIC_DRAW);return buffer
    })
   }
   g.bindVertexArray(model.vao);
   outfit.steps.forEach((buffer,i)=>{
    g.bindBuffer(B,buffer);g.enableVertexAttribArray(5+i);g.vertexAttribPointer(5+i,3,g.FLOAT,false,0,0)
   });
   model.steps=true;g.bindVertexArray(null)
  }
  return model
 }
 // Dynamic contact shadows are independent of the cached campus shadow map.
 function shadowPatch(){
  return program(base+`
   uniform vec3 origin;
   out vec2 offset;
   void main(){
    offset=(vec2(gl_VertexID&1,gl_VertexID>>1)-.5)*5.;
    vec3 d=origin+vec3(offset,0.)-eye;
    float z=dot(d,frontV);
    gl_Position=vec4(dot(d,rightV)/proj.x,dot(d,upV)/proj.y,z-2.*nearClip,z);
   }`,base+`
   in vec2 offset;
   uniform vec2 feet;
   uniform vec3 fallen;
   out vec4 col;
   void main(){
    vec2 end=-sun.xy*min(2.,1.55/max(sun.z,.15));
    float t=clamp(dot(offset,end)/max(.001,dot(end,end)),0.,1.);
    float spread=mix(.14,.31,smoothstep(.03,.42,t));
    float projected=1.-smoothstep(spread*.55,spread+.14,length(offset-t*end));
    float contact=min(length(offset-feet),length(offset+feet));
    float shade=.46*(1.-smoothstep(.045,.28,contact))+.16*(1.-smoothstep(.1,.65,length(offset)));
    float standing=shade+.32*projected*(1.-night)*(1.-rain);
    float along=dot(offset,fallen.xy);
    float across=length(offset-along*fallen.xy);
    float body=length(vec2(along,across*2.45));
    float floorShade=.54*(1.-smoothstep(.4,1.18,body));
    floorShade+=.27*(1.-smoothstep(.12,.78,length(vec2((along+.39)*2.6,across))));
    col=vec4(.032,.055,.092,min(.7,mix(standing,floorShade,fallen.z)));
   }`)
 }
 function healthBar(){
  // Screen-sized quads still respect the campus depth buffer.
  return program(base+`
   uniform vec3 anchor;
   uniform vec2 size;
   out vec2 uv;
   void main(){
    uv=vec2(gl_VertexID&1,gl_VertexID>>1);
    vec3 d=anchor-eye;
    float z=dot(d,frontV);
    vec2 pos=vec2(dot(d,rightV),dot(d,upV))/proj;
    gl_Position=vec4(pos+(uv-.5)*size*z,z-2.*nearClip,z);
   }`,base+`
   in vec2 uv;
   uniform vec3 health;
   out vec4 col;
   void main(){
    vec2 edge=min(uv,1.-uv);
    vec3 c=health.y>.5?vec3(.35,.81,1.):health.x<=.25?vec3(.98,.3,.24):
     health.z>.5?vec3(1.,.64,.20):vec3(.24,.89,.63);
    col=vec4(edge.x>.025&&edge.y>.2&&uv.x<.025+.95*health.x?c:vec3(.06,.13,.17),1.);
   }`)
 }
 function render(state){
  frame++;
  const {camera:{x,y,z,yaw,pitch,fov},player,time,rain,mode}=state;
  const carModel=sedan?.gpu||sedan?.lod?.gpu||basicSedan;
  let q=({high:2,mid:1,low:0,auto:mobile||software?0:1})[state.quality]??1;
  if(state.quality==='auto'&&!state.renderScale){
   if(stats.initialReady||stats.complete){
    if(state.dt>0&&!document.hidden)timing.push(state.dt);
    // Shed work promptly on sustained slow frames. Recover more slowly to
    // avoid reallocating the drawing buffer around a single dropped frame.
    if(timing.length>=24){
     const slow=timing.filter(t=>t>.024).length;
     if(slow>=15){
      scale=Math.max(.64,scale-(timing.filter(t=>t>.04).length>=12?.16:.08));
      timing=[];
     }else if(timing.length>=120||slow>=6){
      if(timing.length>=120&&slow<6)scale=Math.min(1,scale+.04);
      timing=[]
     }
    }
   }
  }else{scale=1;timing=[]}
  const budget=scale<.83;
  surfaceFilter(budget?0:q);stats.anisotropy=anisotropy;
  state.viewScale=scale;
  const dpr=Number.isFinite(state.renderScale)&&state.renderScale>0?state.renderScale:Math.min(devicePixelRatio,[1,1.35,2][q])*[software?.64:.77,1,1][q]*scale;
  const w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const [a,b,c,amber,night]=sunTable[time]||sunTable['晨光'],sun=unit([a,b,c]);
  const eye=[x,y,z],front=[sin(yaw)*cos(pitch),cos(yaw)*cos(pitch),sin(pitch)],right=[cos(yaw),-sin(yaw),0],up=cross(right,front);
  const fy=Math.tan(fov/2),fx=w/h*fy,dx=hypot(1,fx),dy=hypot(1,fy);
  const far=Math.min(5400,(software?[280,590,850]:[500,800,1350])[q]*(budget?.78:1)+Math.max(0,z-10)*4);
  let span=Math.min(2400,Math.max(91,Math.pow(2,Math.ceil(Math.log2(Math.max(1,z)*1.7)))));
  // The two gateways have raised pools above paved courtyards. Mirror about
  // the closest pool surface so the pavement does not fill its reflection.
  const mirrorPlane=hypot(x-1032,y+46.5)<110 ? .125:hypot(x-1301.51,y-636.25)<60 ? .307 : 0;
  let water=!!rain||mirrorPlane>0;
  const visible=(X,Y,Z,R)=>{
   let u=X-x,v=Y-y,p=Z-z,d=u*front[0]+v*front[1]+p*front[2];
   return d>-R&&Math.abs(u*right[0]+v*right[1])<d*fx+dx*R&&Math.abs(u*up[0]+v*up[1]+p*up[2])<d*fy+dy*R;
  };
  const pending=[];
  for(let t of tiles){
   t.d=hypot(x-t.x,y-t.y)-t.r;t.show=t.d<far&&visible(t.x,t.y,19,t.r+45);
   if(t.show||t.d<span*1.55+95||t.d<far*.45){
    t.last=frame;
    if(!t.gpu&&!t.loading&&!t.error)pending.push(t);
   }else if(t.gpu&&frame-(t.last||0)>450){t.gpu.dispose();t.gpu=null;version++}
  }
  pending.sort((a,b)=>a.d-b.d+(b.show-a.show)*250);
  if(window.MESH_FILES&&!stats.initialReady){
   // Only block entry on the local neighborhood and shared scene assets.
   const waiting=tiles.filter(t=>t.d<90&&!t.gpu&&!t.error);
   const left=waiting.length+assets.filter(a=>!(a.lod||a).gpu&&!(a.lod||a).error).length;
   stats.initialTotal=Math.max(stats.initialTotal||0,left);
   stats.initialReady=!left;
   const fraction=1-left/Math.max(1,stats.initialTotal);
   const meter=document.getElementById('bar');
   if(meter)meter.value=fraction;
   progress('正在加载附近的场景 · '+Math.round(fraction*100)+'%');
   if(left){
    // Reserve bandwidth for the area around the starting point.
    for(let i=pending.length-1;i>=0;i--)if(pending[i].d>=90)pending.splice(i,1)
   }else{
    for(const a of assets)if(a.lod)load(a)
   }
  }
  requested=pending.length+active;
  loadQueue=pending;pump();
  // Initial uploads can saturate software rasterizers. Avoid queuing partial passes.
  if((window.MESH_FILES?!stats.initialReady:software&&requested&&!stats.complete)){
   Object.assign(stats,{frame,requested,active,downloaded,width:w,height:h});return
  }
  if(!requested)stats.complete=true;
  if(!active)bakeTrees();
  if(!water&&q>0&&z<80){
   for(const t of data.areas||[])if(t.kind==='water'&&t.points.some(p=>hypot(p[0]-x,p[1]-y)<240)){water=true;break}
  }
  const reflect=water&&q>0&&z<80&&!budget;
  const detail=flip=>flip?2.15:[1.42,1,.7][q]/scale;
  const limits=[Infinity,1300,350,115];
  let tileTriangles=0;
  // Each batch is contained by its sphere. Mirror the centre for the water
  // pass, and combine consecutive visible batches into one draw call.
  function drawTile(t,shadow,flip){
   const mesh=t.gpu;
   g.bindVertexArray(mesh.vao);
   const factor=detail(flip);
   if(!mesh.cells||shadow){
    const dist=Math.hypot(Math.max(t.d,0),Math.max(0,z-45))*factor;
    const counts=mesh.counts||t.counts;
    const count=counts&&dist>115?counts[dist>1300?0:dist>350?1:2]:mesh.count;
    g.drawArrays(g.TRIANGLES,0,count);tileTriangles+=count/3;return
   }
   let start=0,end=0;
   for(const cell of mesh.cells){
    const {x:X,y:Y,z:Z,r,band}=cell;
    if(!visible(X,Y,flip?2*mirrorPlane-Z:Z,r))continue;
    if(band&&q!==2){
     const range=limits[band]/factor+r;
     if((x-X)**2+(y-Y)**2+(z-Z)**2>range*range)continue
    }else if(band&&Math.hypot(Math.max(t.d,0),Math.max(0,z-45))*factor>limits[band])continue;
    if(end!==cell.start){
     if(end>start)g.drawArrays(g.TRIANGLES,start,end-start);
     start=cell.start
    }
    end=cell.start+cell.count;tileTriangles+=cell.count/3
   }
   if(end>start)g.drawArrays(g.TRIANGLES,start,end-start)
  }
  let next=[span,time,version,q,!!rain].join('/');
  function uniforms(shader,flip){
   const {p,u}=shader;g.useProgram(p);
   const vec=(name,v)=>{if(u[name])g.uniform3f(u[name],v[0],v[1],flip?(name==='eye'?2*mirrorPlane:0)-v[2]:v[2])};
   vec('eye',eye);vec('frontV',front);vec('rightV',right);vec('upV',up);
   if(u.sun)g.uniform3fv(u.sun,sun);
   if(u.competition)g.uniform1f(u.competition,+!!state.pulse);
   if(u.proj)g.uniform2f(u.proj,fx,fy);
   if(u.lightMatrix)g.uniformMatrix4fv(u.lightMatrix,false,lightMatrix);
   for(let [k,v] of Object.entries({tick:state.elapsed||0,quality:q,amber,night,rain:+!!rain,nearClip:Math.max(.12,Math.min(12,(z-85)*.03))}))if(u[k])g.uniform1f(u[k],v);
   if(shader===compact||shader===main){
    g.uniform1i(u.skyline,5);g.uniform1i(u.grainMap,4);
    if(mode==='car'){
     g.uniform4f(u.carBase,player.x,player.y,player.z,1);
     g.uniform3f(u.carHeading,sin(player.yaw),cos(player.yaw),+!!state.drive?.braking);
    }else g.uniform4f(u.carBase,0,0,0,0)
   }
   if(shader===compact){
    g.uniform1i(u.shadow,0);g.uniform1i(u.lighting,2)
   }
   if(shader===main){
    g.uniform2f(u.texel,1/shade.size,2*span/shade.size);
    g.uniform2f(u.resolution,w,h);
    g.uniform1f(u.mirrorPlane,mirrorPlane);
    g.uniform1i(u.reflectMode,flip?1:reflect?2:0);
    g.uniform1i(u.shadow,0);g.uniform1i(u.lake,1);g.uniform1i(u.lighting,2);
   }
  }
  const friends=[];
  if(visitors.size&&!state.room?.others.size){
   for(const outfit of outfits.values())for(const buffer of outfit.steps||[])g.deleteBuffer(buffer);
   for(const model of visitors.values())model.dispose();
   visitors.clear();outfits.clear()
  }
  if(state.room)for(const r of state.room.others.values()){
   if(r.mode==='car'&&r.play!==!!state.pulse)continue;
   if(hypot(r.x-x,r.y-y,r.z-z)<150&&visible(r.x,r.y,r.z+1,3))friends.push(r)
  }
  function drawCar(pose){
   // The mesh points along local +X. A player at yaw zero faces world +Y.
   carPose.set([pose.x,pose.y,pose.z+.004,1,sin(pose.yaw),cos(pose.yaw)]);
   g.bindVertexArray(carModel.vao);g.bindBuffer(B,instances);
   g.bufferData(B,carPose,g.STREAM_DRAW);
   g.drawArraysInstanced(g.TRIANGLES,0,carModel.count,1);
  }
  const parked=(state.cars||[]).filter(car=>car.play===!!state.pulse&&car.hp&&car.driver==null&&
   hypot(car.x-x,car.y-y,car.z-z)<150&&visible(car.x,car.y,car.z+1,3));
  function drawParked(picker){
   for(const car of parked){
    if(picker)g.uniform1i(picker.u.visitorId,car.id+17);
    drawCar(car);
   }
   if(picker)g.uniform1i(picker.u.visitorId,0)
  }
  function drawFriends(picker){
   for(const r of friends){
    const riding=r.mode==='bike';
    if(picker){
     if(!r.play||!r.hp||r.safe)continue;
     g.uniform1i(picker.u.visitorId,r.id+1)
    }
    if(r.mode==='car'){
     drawCar(r);
     continue
    }
    const yaw=visitorYaw(r),color=state.room.colors[r.id];
    g.vertexAttrib2f(4,cos(yaw),-sin(yaw));
    g.vertexAttrib4f(3,r.x,r.y,r.z+.04,1);
    if(riding)draw(bike);
    const step=r.hp&&r.mode==='walk'&&r.stride>.015?sin(r.step)*r.stride:0;
    const u=(picker||(q===0?compact:main)).u;
    if(step)g.uniform1f(u.gait,step);
    g.vertexAttrib4f(3,r.x,r.y,r.z+.004,1);
    draw(r.hp?visitorMesh(r,riding,step,color):fallenMesh(r,color));
    if(step)g.uniform1f(u.gait,0);
   }
   if(picker)g.uniform1i(picker.u.visitorId,0)
  }
  function scene(shadow=false,flip=false){
   const buffer=shadow?shade:flip?mirror:null;
   g.bindFramebuffer(F,buffer?.fbo||null);
   g.viewport(0,0,buffer?.size||w,buffer?.size||h);
   g.clear(g.DEPTH_BUFFER_BIT|(shadow?0:g.COLOR_BUFFER_BIT));
   g.bindVertexArray(null);
   if(!shadow){
    g.activeTexture(g.TEXTURE0);g.bindTexture(T,shade.tex);
    g.activeTexture(g.TEXTURE1);g.bindTexture(T,flip?null:mirror.tex);
    uniforms(sky,flip);g.drawArrays(g.TRIANGLES,0,3)
   }
   uniforms(shadow?depth:q===0?compact:main,flip);
   g.vertexAttrib4f(3,0,0,0,1);g.vertexAttrib2f(4,1,0);
   if(!shadow&&!flip){g.depthMask(false);draw(field);g.depthMask(true)}
   for(let t of tiles)if(t.gpu&&(shadow?t.d<span*1.65+95:flip?t.d<275:t.show)){
    drawTile(t,shadow,flip)
   }
   if(!shadow&&!flip){
    let points=state.route||[],hash=JSON.stringify(points);
    if(hash!==lastPath){
     route?.dispose();route=points.length>1?upload(path(points)):null;lastPath=hash
    }
    if(route)draw(route);
    if(friends.length)drawFriends();
    if(mode==='bike'){
     g.vertexAttrib4f(3,player.x,player.y,player.z+.04,1);
     g.vertexAttrib2f(4,cos(player.yaw),-sin(player.yaw));draw(bike)
    }
   }
   let ci=0,meshes=0,triangles=0;
   if(!shadow)drawParked();
   if(mode==='car'&&!shadow){
    // Keep this independent of the parked fleet's spatial grid, LOD and
    // instance counts. The mirror pass gets the same wheel and light state.
    const {distance=0,steer=0,braking=false,speed=0}=state.drive||{};
    const u=(q===0?compact:main).u;
    g.uniform4f(u.drive,(distance/.32)%(2*Math.PI),steer,+!!braking,speed<-.01?-1:1);
    drawCar(player);
    g.uniform4f(u.drive,0,0,0,0);
    meshes++;triangles+=carModel.count/3
   }
   const scaleFactor=[.7,1,1.25][q]*(software?.78:1)*scale;
   for(let a of assets){
    a.i=0;if(a.lod)a.lod.i=0;
    const maxRange=a.lod?(a.id==='shrub'?200*scaleFactor:far):
      (a.isLarge?390:a.isSmall?54:138)*scaleFactor;
    const reach=Math.min(maxRange,shadow?Math.min(span*1.52+52,390):flip?230:far);
    if(z>maxRange+30&&!a.lod)continue;
    const objBounds=a.gpu||a.lod?.gpu;
    if(!objBounds)continue;
    const {radius,pivot}=objBounds;
    // The old coarse crowns are convex chunks. Avoid them in a walker's
    // view of the apron, switch from the leafy mesh to the baked crown.
    const lakeTree=x>-560&&x<-312&&y>-421&&y<-122&&a.id.startsWith('tree_')&&!shadow&&!flip;
    const detailRadius=(lakeTree?[26,51,84][q]:(flip?10:shadow?20:software?[16,32,58][q]:[32,58,105][q]))*scale;
    const spriteRadius=(a.id.startsWith('tree_')||a.id==='shrub')?detailRadius:(flip?33:software?[31,56,101][q]:[57,96,155][q]);
    for(let {cx,cy,p} of a.cells){
     if((cx-x)**2+(cy-y)**2>(reach+58)**2||(!shadow&&!visible(cx,cy,flip?2*mirrorPlane-5:5,75)))continue;
     for(let j=0;j<p.length;j+=6){
      const X=p[j],Y=p[j+1],Z=p[j+2],s=p[j+3],co=p[j+4],si=p[j+5];
      const d2=(X-x)**2+(Y-y)**2,zc=Z+pivot*s;
      if(d2>reach*reach||(!shadow&&!visible(X,Y,flip?2*mirrorPlane-zc:zc,radius*s)))continue;
      const dist2=d2+(z-zc)**2;
      if(!shadow&&dist2>maxRange*maxRange)continue;
      if(a.baked&&!shadow&&!flip&&dist2>(spriteRadius*s)**2){
       cardData[ci++]=X;cardData[ci++]=Y;cardData[ci++]=zc;cardData[ci++]=radius*s;
       cardData[ci++]=a.row;cardData[ci++]=(si<0?-1:1)*(1.+.115*co);continue
      }
      const obj=a.lod?.gpu&&(!a.gpu||dist2>(detailRadius*s)**2)?a.lod:a;
      if(!obj.gpu)continue;
      let arr=obj.batch,i=obj.i;arr[i]=X;arr[i+1]=Y;arr[i+2]=Z;arr[i+3]=s;arr[i+4]=co;arr[i+5]=si;obj.i+=6;
     }
    }
    for(let t of [a,a.lod])if(t?.i){
     g.bindVertexArray(t.gpu.vao);g.bindBuffer(B,instances);g.bufferData(B,t.batch.subarray(0,t.i),g.STREAM_DRAW);
     g.drawArraysInstanced(g.TRIANGLES,0,t.gpu.count,t.i/6);
     meshes+=t.i/6;triangles+=t.gpu.count*t.i/18;
    }
   }
   if(ci){
    uniforms(cards,false);
    g.activeTexture(g.TEXTURE3);g.bindTexture(T,foliage.tex);
    g.uniform1i(cards.u.trees,3);g.uniform1f(cards.u.rows,foliage.size/side);
    g.bindVertexArray(cardVAO);g.bindBuffer(B,instances);g.bufferData(B,cardData.subarray(0,ci),g.STREAM_DRAW);
    g.drawArraysInstanced(g.TRIANGLE_STRIP,0,4,ci/6)
   }
   if(!shadow&&!flip)Object.assign(stats,{treeCards:ci/6,meshInstances:meshes,instanceTriangles:triangles+ci/3});
   g.bindVertexArray(null)
  }
  if(!key||(!requested&&next!==key)||hypot(x-center[0],y-center[1])>span*.27){
   key=next;center=[x,y];
   let u=unit(cross([0,0,1],sun)),v=cross(sun,u),origin=[x,y,0],depthExtent=span+160;
   lightMatrix=[];
   for(let i=0;i<3;i++)lightMatrix.push(u[i]/span,v[i]/span,-sun[i]/depthExtent,0);
   lightMatrix.push(-dot(u,origin)/span,-dot(v,origin)/span,dot(sun,origin)/depthExtent,1);
   if(!night&&!rain)scene(true)
  }
  if(reflect)scene(false,true);
  scene();
  if(state.imprint){
   const hit=state.imprint;state.imprint=null;
   impacts??=window.createImpacts(g,{base,vertex,program,target,cross,unit});
   // Reuse the visible scene batches for a single pixel at the centre.
   // This pass runs only on a click, never for ordinary campus exploration.
   const nearby=picker=>{
    g.vertexAttrib4f(3,0,0,0,1);g.vertexAttrib2f(4,1,0);
    for(const t of tiles)if(t.show&&t.gpu&&t.d<64)draw(t.gpu);
    for(const a of assets)for(const t of [a,a.lod])if(t?.i&&t.gpu){
     g.bindVertexArray(t.gpu.vao);g.bindBuffer(B,instances);g.bufferData(B,t.batch.subarray(0,t.i),g.STREAM_DRAW);
     g.drawArraysInstanced(g.TRIANGLES,0,t.gpu.count,t.i/6)
    }
    drawParked(picker);
    if(friends.length)drawFriends(picker);
    g.bindVertexArray(null)
   };
   if(impacts.pick(uniforms,nearby,eye,front,state.elapsed,state.room?.tag))hit();
   stats.marks=impacts.count
  }
  impacts?.draw(uniforms);
  if(friends.length){
   footprint??=shadowPatch();uniforms(footprint,false);g.bindVertexArray(null);
   g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA);g.depthMask(false);
   for(const r of friends){
    if(r.mode==='fly'||r.mode==='car'||hypot(x-r.x,y-r.y)>52)continue;
    const X=r.play?.197:.125,Y=(r.play?-.146:0)+.30*sin(r.step)*r.stride;
    g.uniform3f(footprint.u.origin,r.x,r.y,r.z+.018);
    const yaw=visitorYaw(r);
    g.uniform3f(footprint.u.fallen,sin(yaw),cos(yaw),r.fall);
    g.uniform2f(footprint.u.feet,X*cos(r.yaw)+Y*sin(r.yaw),Y*cos(r.yaw)-X*sin(r.yaw));
    g.drawArrays(g.TRIANGLE_STRIP,0,4)
   }
   g.depthMask(true);g.disable(g.BLEND)
  }
  stats.healthBars=0;
  if(state.pulse&&state.arena?.effects.length){
   arenaFX??=window.createArenaFX(g,base,program);
   arenaFX(uniforms,state.arena.effects,eye,front)
  }
  if(state.pulse&&state.hp&&friends.length){
   bar??=healthBar();uniforms(bar,false);g.bindVertexArray(null);
   for(const r of friends){
    if(!r.play||!r.hp||state.arena.obscures(state.camera,r))continue;
    const d=hypot(r.x-x,r.y-y,r.z-z);
    if(d>55)continue;
    stats.healthBars++;
    const width=Math.max(32,Math.min(86,470/d));
    g.uniform2f(bar.u.size,2*width/canvas.clientWidth,16/canvas.clientHeight);
    g.uniform3f(bar.u.anchor,r.x,r.y,r.z+2.02);
    g.uniform3f(bar.u.health,(r.mode==='car'?r.carHp:r.hp)/100,+r.safe,+(r.mode==='car'));
    g.drawArrays(g.TRIANGLE_STRIP,0,4)
   }
  }
  if(rain){
   g.disable(g.DEPTH_TEST);g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA);
   uniforms(weather,false);g.drawArrays(g.TRIANGLES,0,q>0?3600:1260);
   g.disable(g.BLEND);g.enable(g.DEPTH_TEST);
  }
  Object.assign(stats,{frame,requested,active,downloaded,visible:tiles.filter(t=>t.gpu&&t.show).length,width:w,height:h,scale,tileTriangles});
 }
 return {render,stats}
};
})();
