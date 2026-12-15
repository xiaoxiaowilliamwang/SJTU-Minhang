const fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync('web/app.js','utf8'),box={URLSearchParams,window:{},location:{search:''},document:{getElementById:()=>null}};
vm.runInNewContext(fs.readFileSync('web/data.js','utf8')+'\n'+app.slice(app.indexOf('const $='),app.indexOf('const player='))+'\nthis.output={net,collision,d,dist}}catch(err){throw err}',box);
const {net,collision,d,dist}=box.output,report={paths:{},views:{}};
for(const [k,{pose}] of Object.entries(d.views9)){
 let [x,y]=pose,land=collision.land(x,y);
 report.views[k]={x,y,ground:collision.floor(x,y),offset:dist([x,y],land)};
}
function trace(name,X,Y,a,pts){
 const world=([u,v])=>[X+Math.cos(a)*u-Math.sin(a)*v,Y+Math.sin(a)*u+Math.cos(a)*v];
 let p=world(pts[0]),prev=collision.floor(...p),maxStep=0,blocked=0,first=null;
 for(let b of pts.slice(1)){
  const q=world(b),n=Math.ceil(dist(p,q)*12);
  for(let i=1;i<=n;i++){
   const at=p.map((x,j)=>x+(q[j]-x)*i/n),z=collision.floor(...at);
   if(z<0){blocked++;first??=at}
   maxStep=Math.max(maxStep,Math.abs(z-prev));prev=z
  }p=q
 }
 report.paths[name]={blocked,first,maxStep};
}
const east=(k,pts)=>trace(k,1301.51,636.25,1.93,pts),south=(k,pts)=>trace(k,1031.991,-46.524,.346,pts)
east('center',[[0,-33],[0,44]])
for(let s of [-1,1]){
 east('wing'+s,[[s*15,-10],[s*15,12]]);
 south('lane'+s,[[s*13.2,-27],[s*13.2,19]])
 south('pool'+s,Array.from({length:26},(_,i)=>[s*(17+38.2*Math.sin(.279+.042*i)),-42+38.2*Math.cos(.279+.042*i)]))
}
trace('innovation',-670.532,144.42,.356,[[58,-47],[84.08,-47]]);
trace('office',621.456,499.877,.36,[[1.3,-76],[1.3,-22]]);
report.probes={door:collision.floor(1301.51+4.7*Math.cos(1.93),636.25+4.7*Math.sin(1.93)),tablet:collision.floor(1031.991,-46.524)};
let bad=Object.fromEntries(Object.entries(report.views).filter(([k,v])=>v.ground<0||v.offset>.05));
console.log(bad,report.paths,report.probes);
fs.writeFileSync('qa/site9.json',JSON.stringify(report,null,2));
if(Object.keys(bad).length || Object.values(report.probes).some(v=>v!==-1) || Object.values(report.paths).some(v=>v.blocked||v.maxStep>.18))throw Error('site9 route/pose problem')
