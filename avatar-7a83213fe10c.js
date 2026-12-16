'use strict';
// Original visitor mesh. Coordinates are in metres, Z up, +Y forward.
// Cross-sections let the joints, folds and outfit share the same pose.
// All players in a given pose share geometry. Keep the colour variations
// together so another player can reuse the mesh without rebuilding its rings.
window.visitorPalette=function(color,active,slot){
 const accent=color.match(/\w\w/g).map(n=>parseInt(n,16));
 const field=slot%2?[131,124,101]:[77,98,113],web=slot%2?[82,84,69]:[52,66,75];
 const coat=active?field:accent,pants=active?field:[72,82,91];
 const shade=(c,k)=>c.map(v=>Math.min(255,Math.round(v*k)));
 return [accent,web,coat,pants,shade(pants,.84),shade(web,.82),shade(web,.79),shade(web,.76),shade(coat,.7),shade(coat,.79)]
};
window.makeVisitor=function(Mesh,color,step,riding,active,slot,item=1,rig,template){
 const m=new Mesh(),palette=window.visitorPalette(color,active,slot);
 const [accent,web,coat,pants,pocket,pack,panel,pouch,collar,cap]=palette;
 function finish(){
  if(template){
   const runs=template.runs=[];
   for(let i=0,j;i<m.values.length;i=j){
    const rgb=m.values[i][2],index=palette.indexOf(rgb);
    j=i+1;while(j<m.values.length&&m.values[j][2]===rgb)j++;
    if(index>=0)runs.push([i*20+16,j*20,index])
   }
  }
  return m.bytes()
 }
 const part=name=>rig?.parts.push({name,start:m.values.length});
 const fabric=31,hard=32,lens=33;
 const ink=[31,35,37],rubber=[44,47,48],steel=[94,102,103],trim=[151,150,135];
 const plus=(a,b,t=1)=>a.map((x,i)=>x+t*b[i]);
 const sub=(a,b)=>plus(a,b,-1);
 const unit=a=>{const d=Math.hypot(...a)||1;return a.map(x=>x/d)};
 const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
 const power=(v,n)=>Math.sign(v)*Math.abs(v)**n;
 // Tapered elliptical rings with optional offsets and rounded rectangular edges.
 function shell(a,b,profile,c,kind=fabric,n=10,curve=.86){
  const axis=unit(sub(b,a)),u=unit(cross(Math.abs(axis[1])<.88?[0,1,0]:[0,0,1],axis)),v=cross(axis,u);
  const rings=profile.map(([t,w,h=w,du=0,dv=0])=>{
   const mid=plus(plus(plus(a,sub(b,a),t),u,du),v,dv);
   return Array.from({length:n},(_,i)=>{
    const r=i*2*Math.PI/n;
    return plus(plus(mid,u,w*power(Math.cos(r),curve)),v,h*power(Math.sin(r),curve))
   })
  });
  // Smooth around each ring; keep the lip of each seam crisp.
  for(let k=1;k<rings.length;k++){
   const lo=rings[k-1],hi=rings[k];
   const normal=lo.map((p,i)=>unit(cross(sub(lo[(i+1)%n],lo[(i+n-1)%n]),sub(hi[i],p))));
   for(let i=0;i<n;i++){
    const j=(i+1)%n;
    for(const [ring,index] of [[lo,i],[lo,j],[hi,j],[lo,i],[hi,j],[hi,i]])
     m.values.push([ring[index],normal[index],c,kind])
   }
  }
  const bottom=rings[0],top=rings.at(-1);
  for(let i=1;i<n-1;i++){
   m.face(bottom[0],bottom[i+1],bottom[i],c,kind);
   m.face(top[0],top[i],top[i+1],c,kind)
  }
 }
 function pad(x,y,z,w,d,h,c,kind=hard,curve=.34){
  shell([x,y,z-h],[x,y,z+h],[[0,w*.81,d*.83],[.12,w,d],[.88,w,d],[1,w*.81,d*.83]],c,kind,12,curve)
 }
 function strip(a,b,r,c,kind=hard){shell(a,b,[[0,r],[1,r]],c,kind,7)}
 const hipZ=riding?.97:(active?.88:.918)+.027*Math.abs(step);
 const back=riding?-.18:active?-.065:0;
 const lean=riding?.24:active?.15:.012;
 const front=back+lean,shoulderZ=hipZ+.486;
 const headY=front+(active?.104:.038),eye=hipZ+.705;
 // Boots, articulated cargo trousers and layered knee cups.
 for(const s of [-1,1]){
  const swing=s*step;
  const hip=[s*.098,back,hipZ];
  const ankle=[s*(active?.197:.125),riding?.02:(active?-.146*s:0)+.30*swing,
    riding?.387:.109+.11*Math.max(0,-swing)];
  const knee=[s*(active?.186:.148),riding?.18:(active?.157:.078)+.147*swing-.079*s*active,hipZ-.394];
  if(rig)rig[s]={hip,knee,ankle};
  part('thigh'+s);
  shell(knee,hip,[[0,.083,.088],[.1,.103,.099],[.18,.092,.092],[.3,.106,.111],[.72,.112,.126],[1,.102,.107]],pants);
  part('shin'+s);
  shell(ankle,knee,[[.06,.07],[.2,.079],[.245,.092],[.295,.072],[.56,.088,.096],[.72,.081,.093],[.77,.099,.1],[.87,.085,.086],[1,.086,.091]],pants);
  const [x,y,z]=ankle;
  pad(x,y+.046,z-.081,.072,.143,.027,ink);
  pad(x,y+.046,z-.039,.069,.14,.047,rubber);
  pad(x,y,z+.042,.073,.084,.098,rubber,fabric);
  pad(x,y+.144,z-.038,.068,.053,.037,ink);
  for(let j=0;j<4;j++)pad(x,y+.084,z+.003+j*.024,.048,.006,.005,steel);
  part('thigh'+s);
  const [kx,ky,kz]=knee;
  pad(kx,ky+.037,kz,.089,.083,.11,web,fabric,.68);
  if(active){
   pad(kx,ky+.107,kz,.078,.042,.094,rubber,hard,.69);
   pad(kx,ky+.137,kz,.054,.016,.061,web);
   for(const dz of [-.043,.043])pad(kx,ky+.151,kz+dz,.036,.004,.006,ink)
  }
  const thigh=plus(knee,sub(hip,knee),.57);
  pad(thigh[0]+s*.103,thigh[1],thigh[2],.029,.084,.098,pocket,fabric);
  pad(thigh[0]+s*.12,thigh[1],thigh[2]+.062,.021,.088,.033,pants,fabric)
 }
 part('body');
 shell([0,back,hipZ-.075],[0,back,hipZ+.10],[[0,.155,.09],[.4,.195,.13],[1,.164,.115]],pants);
 shell([0,back,hipZ],[0,front,shoulderZ+.061],[[0,.172,.123],[.18,.187,.139],[.25,.166,.118],[.32,.18,.134],[.76,.222,.142],[.9,.23,.122],[1,.115,.099]],coat);
 pad(0,back+.009,hipZ+.082,.202,.139,.043,rubber);
 pad(0,back+.149,hipZ+.08,.045,.013,.027,steel);
 pad(0,back+.162,hipZ+.08,.032,.004,.018,ink);
 const chestY=front-.025;
 shell([0,front,shoulderZ],[0,headY,eye-.074],[[0,.094],[1,.082]],active?ink:[183,128,98]);
 // Layered jacket, inset front panels, webbing and a compact day pack.
 pad(0,chestY-.15,hipZ+.344,.162,.088,.204,web,fabric);
 pad(0,chestY-.23,hipZ+.314,.136,.029,.133,pack,fabric);
 pad(0,chestY-.26,hipZ+.341,.075,.006,.009,accent);
 if(active){
  shell([0,back+.044,hipZ+.138],[0,front,shoulderZ+.025],[[0,.162,.142],[.14,.196,.158],[.75,.21,.17],[1,.143,.13]],web,fabric,12,.52);
  pad(0,chestY+.161,hipZ+.366,.148,.026,.115,panel,fabric);
  for(let i=0;i<4;i++)pad(0,chestY+.188,hipZ+.307+.033*i,.132,.007,.01,web,fabric);
  for(let i=-1;i<=1;i++){
   pad(i*.092,chestY+.144,hipZ+.228,.042,.048,.078,pouch,fabric);
   pad(i*.092,chestY+.184,hipZ+.259,.042,.013,.035,web,fabric);
   pad(i*.092,chestY+.2,hipZ+.251,.012,.006,.021,rubber)
  }
 }

 for(const s of [-1,1]){
  const shoulder=[s*.214,front,shoulderZ-.04];
  const equipped=active&&(item===1||item>1&&s>0);
  const elbow=[s*(equipped?.285:.272),front+(riding?.087:equipped?(s>0?.037:.188):-.066-.098*s*step),shoulderZ-(equipped?(s>0?.317:.258):.319)];
  const hand=riding?[s*.254,.25,1.088]:!equipped?[s*.238,.026-.227*s*step,hipZ-.1]:
   item>1?[item===3?.159:.175,front+.34,shoulderZ-.15]:
   [s>0?.142:.023,front+(s>0?.283:.493),shoulderZ+(s>0?-.154:-.074)];
  if(rig)rig[s].shoulder=shoulder;
  part('arm'+s);
  shell(elbow,shoulder,[[0,.071],[.07,.083],[.19,.074],[.35,.084],[.68,.096],[.94,.091],[1.14,.061]],coat);
  shell(hand,elbow,[[0,.048],[.19,.064],[.24,.058],[.52,.075],[.69,.083],[.75,.074],[.87,.086],[1,.075]],coat);
  const cuff=plus(hand,sub(elbow,hand),.209);
  shell(hand,cuff,[[.6,.071],[1,.069]],web);
  pad(...hand,.054,.066,.061,active?rubber:[205,155,113],fabric,.66);
  if(equipped){
   // Local +Y is away from the chest. Keep the thumb on the near side.
   const [x,y,h]=hand,reach=item===2?.08:.066;
   for(let i=0;i<4;i++){
    const z=h-.037+i*.025;
    strip([x,y+.038,z],[x-s*.056,y+reach,z],.015,ink,fabric);
    strip([x-s*.056,y+reach,z],[x-s*(.094+.006*i),y+reach-.006,z+.003],.014,rubber,fabric)
   }
   strip([x,y-.035,h-.004],[x-s*.036,y-reach,h+.017],.021,rubber,fabric);
   strip([x-s*.036,y-reach,h+.017],[x-s*.086,y-reach,h+.04],.017,rubber,fabric);
  }
  if(active){
   pad(...cuff,.066,.059,.042,ink,fabric,.7)
  }
  const badge=plus(shoulder,sub(elbow,shoulder),.43);
  pad(badge[0]+s*.085,badge[1],badge[2],.014,.057,.065,web,fabric);
  pad(badge[0]+s*.099,badge[1],badge[2]+.018,.005,.048,.017,accent);
  part('body');
  strip([s*.147,chestY-.16,hipZ+.46],[s*.127,front,shoulderZ+.056],.034,web);
  strip([s*.127,front,shoulderZ+.056],[s*.123,chestY+.15,hipZ+.401],.032,web);
  pad(s*.126,chestY+.136,hipZ+.448,.034,.024,.031,ink);
  pad(s*.126,chestY+.16,hipZ+.448,.023,.004,.014,steel)
 }
 // Shaped jaw, brow and a wrap-around visor. Team colours stay on small patches.
 part('head');
 if(rig)rig.neck=[0,headY-.03,eye-.139];
 const skin=[196,143,109];
 shell([0,headY,eye-.149],[0,headY,eye+.105],
  [[0,.055,.059,0,.023],[.15,.077,.087,0,.015],[.41,.094,.104],[.7,.098,.112],[.93,.086,.103],[1,.05,.064]],active?rubber:skin,fabric,16);
 if(active){
  shell([0,front,shoulderZ-.03],[0,headY-.02,eye-.083],
   [[0,.142,.132],[.29,.153,.14],[.5,.131,.117],[.6,.143,.128],[.9,.108,.096],[1,.105,.1]],web);
  pad(0,headY+.071,eye-.084,.084,.053,.065,ink,fabric,.78);
  pad(0,headY+.111,eye-.075,.063,.025,.042,rubber,fabric,.62);
  for(let i=-2;i<=2;i++)pad(i*.018,headY+.135,eye-.08,.004,.004,.018,ink);
  shell([0,headY,eye+.012],[0,headY,eye+.146],
   [[0,.123,.144],[.23,.13,.148],[.62,.117,.136],[.89,.084,.095],[1,.046,.053]],web,hard,16);
  pad(0,headY+.024,eye+.031,.131,.148,.017,ink,hard,.91);
  pad(0,headY+.138,eye+.07,.038,.013,.04,rubber);
  pad(0,headY+.153,eye+.074,.026,.004,.012,accent);
  for(const s of [-1,1]){
   pad(s*.114,headY-.017,eye-.012,.029,.056,.073,rubber,hard,.65);
   pad(s*.14,headY-.017,eye-.011,.012,.039,.047,web,hard,.6);
   strip([s*.113,headY-.073,eye+.07],[s*.121,headY+.035,eye+.077],.014,ink)
  }
  pad(0,headY+.079,eye-.007,.112,.064,.052,ink,hard,.75);
  for(const s of [-1,1]){
   pad(s*.051,headY+.112,eye-.005,.053,.036,.037,[65,91,104],lens,.72);
   pad(s*.048,headY+.146,eye+.01,.033,.003,.004,[131,149,145],lens)
  }
  if(!item)return finish();
  if(item>1){
   const x=.083,y=front+.34,z=shoulderZ-.129;
   const smoke=item===3,r=smoke?.051:.067,h=smoke?.083:.069;
   shell([x,y,z-h],[x,y,z+h],smoke?[[0,r*.85],[.05,r],[.94,r],[1,r*.85]]:
    [[0,r*.48],[.19,r*.87],[.43,r],[.68,r*.98],[.88,r*.77],[1,r*.53]],
    smoke?[179,176,158]:[84,90,57],hard,14);
   pad(x,y,z+.036,r,r,.007,smoke?[196,99,49]:[194,164,84],hard,.98);
   pad(x,y,z+h+.014,.029,.026,.019,rubber);
   return finish()
  }
  // A single fictional dark game prop, shared silhouette across team colours.
  const f=front+.318;
  pad(.085,f,shoulderZ+.01,.047,.225,.059,ink);
  pad(.085,f+.238,shoulderZ+.009,.038,.125,.044,rubber);
  strip([.085,f+.31,shoulderZ+.013],[.085,f+.49,shoulderZ+.013],.023,ink);
  pad(.085,f,shoulderZ+.096,.028,.052,.031,rubber);
  pad(.085,f+.065,shoulderZ-.088,.031,.055,.065,ink);
  pad(.086,f-.037,shoulderZ-.102,.035,.037,.099,ink)
 }else{
  shell([0,front,shoulderZ-.025],[0,headY,eye-.11],[[0,.122,.12],[.55,.141,.121],[1,.106,.087]],collar);
  pad(0,headY-.065,eye+.028,.105,.069,.096,ink,fabric,.89);
  pad(0,headY+.104,eye-.034,.017,.024,.033,skin,hard,.86);
  pad(0,headY+.102,eye-.085,.032,.006,.005,[115,68,55]);
  shell([0,headY,eye+.032],[0,headY,eye+.14],[[0,.115,.129],[.38,.114,.125],[.78,.087,.095],[1,.041,.046]],cap,fabric,16);
  pad(0,headY+.105,eye+.045,.109,.103,.01,coat,fabric,.84);
  for(const s of [-1,1]){
   pad(s*.096,headY,eye-.024,.018,.021,.031,skin);
   pad(s*.044,headY+.095,eye-.006,.045,.016,.026,ink,hard,.61);
   strip([s*.087,headY+.082,eye],[s*.102,headY-.011,eye],.006,ink)
  }
 }
 return finish()
};

// Bind a second, empty-handed mesh for the short collapse. Keep the original
// vertices so repeated falls always start from the same unscaled pose.
window.makeFall=function(Mesh,color,slot){
 const rig={parts:[]},bytes=window.makeVisitor(Mesh,color,0,false,true,slot,0,rig);
 const src=new Float32Array(bytes.buffer),sn=new Int8Array(bytes.buffer);
 const out=bytes.slice(),dst=new Float32Array(out.buffer),dn=new Int8Array(out.buffer);
 const {cos,sin,hypot,acos,atan2}=Math;
 const mix=(a,b,t)=>a+(b-a)*t;
 function smooth(a,b,t){
  const u=Math.max(0,Math.min(1,(t-a)/(b-a)));
  return u*u*(3-2*u)
 }
 // Rotate about the local joint and pin it to the transformed parent.
 function joint([x,y,z],[X,Y,Z],tilt,spread=0){
  const a=cos(tilt),b=sin(tilt),c=cos(spread),d=sin(spread);
  const tx=X-c*x-d*z,ty=Y-a*y+b*(c*z-d*x),tz=Z-b*y-a*(c*z-d*x);
  return {
   point:([u,v,w])=>[tx+c*u+d*w,ty+a*v-b*(c*w-d*u),tz+b*v+a*(c*w-d*u)],
   transform(start,end){
    for(let j=start*5;j<end*5;j+=5){
     const u=src[j],v=src[j+1],w=src[j+2],h=c*w-d*u;
     dst[j]=tx+c*u+d*w;dst[j+1]=ty+a*v-b*h;dst[j+2]=tz+b*v+a*h;
     const n=j*4+12,i=sn[n],k=sn[n+1],l=sn[n+2],m=c*l-d*i;
     dn[n]=Math.round(c*i+d*l);dn[n+1]=Math.round(a*k-b*m);dn[n+2]=Math.round(b*k+a*m)
    }
   }
  }
 }
 let previous=-1;
 function animate(t){
  if(previous===t)return;
  previous=t;
  const drop=smooth(.015,.65,t),lean=smooth(.14,.84,t),relax=smooth(.26,.98,t);
  const bend=smooth(0,.39,t)*(1-smooth(.39,.9,t));
  const impact=smooth(.73,.85,t)*(1-smooth(.85,1,t));
  const [,y,z]=rig[1].hip,center=[0,y-.205*bend+.06*lean,mix(z,.205,drop)];
  const tilt=1.855*lean+.025*impact;
  const joints={body:joint([0,y,z],center,tilt)};
  joints.head=joint(rig.neck,joints.body.point(rig.neck),tilt+.31*relax);
  for(const s of [-1,1]){
   const {hip,knee,ankle,shoulder}=rig[s];
   joints['arm'+s]=joint(shoulder,joints.body.point(shoulder),
    1.36*lean+.11*bend-(s>0?.18:.068)*smooth(.8,1,t),-s*(s>0?1.18:.89)*relax);
   // Two-link leg in the sagittal plane. The knees fold before the boots
   // slide forward, keeping both leg lengths fixed all the way down.
   const dy=knee[1]-hip[1],dz=hip[2]-knee[2],ey=ankle[1]-knee[1],ez=knee[2]-ankle[2];
   const a=hypot(dy,dz),b=hypot(ey,ez);
   const slide=smooth(.14,s>0?.99:.91,t);
   const Y=mix(ankle[1],s>0?.717:.915,slide)-center[1];
   const Z=center[2]-mix(ankle[2],s>0?.107:.091,slide)-.021*bend;
   const r=Math.max(Math.abs(a-b)+.001,Math.min(a+b-.001,hypot(Y,Z))),axis=atan2(Y,Z);
   const thigh=axis+acos((r*r+a*a-b*b)/(2*r*a))-atan2(dy,dz);
   const shin=axis-acos((r*r+b*b-a*a)/(2*r*b))-atan2(ey,ez);
   const upper=joints['thigh'+s]=joint(hip,[hip[0],center[1],center[2]],thigh);
   joints['shin'+s]=joint(knee,upper.point(knee),shin)
  }
  rig.parts.forEach(({start,name},i)=>joints[name].transform(start,rig.parts[i+1]?.start??src.length/5));
  return out
 }
 return {bytes,animate}
};
