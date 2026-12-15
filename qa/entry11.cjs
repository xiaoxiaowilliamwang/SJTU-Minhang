const fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync('web/app.js','utf8'),box={URLSearchParams,window:{},location:{search:''},document:{getElementById:()=>null}};
vm.runInNewContext(fs.readFileSync('web/data.js','utf8')+'\n'+app.slice(app.indexOf('const $='),app.indexOf('const player='))+'\nthis.output={net,collision,d,dist}}catch(err){throw err}',box);
const {net,collision,d,dist}=box.output,report={paths:{},views:{}};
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
const A=.355,ground=(u,v)=>collision.floor(-360.988+Math.cos(A)*u-Math.sin(A)*v,-571.699+Math.sin(A)*u+Math.cos(A)*v);
const paths={'eastWalk':[[7.52,-29],[7.52,25]],'westWalk':[[-7.52,-29],[-7.52,25]],'walkFromGate':[[2.53,-27],[2.53,22],[2.53,78],[-1.7,86.95],[-1.7,99.61]],'gateWestLane':[[-2.38,-20],[-2.38,28]],'viewToSign':[[9.145,85.94],[-1.7,94],[-1.7,99.6]]};
for(const [k,a] of Object.entries(paths))trace(k,-360.988,-571.699,A,a)
trace('heming',0,0,0,[[-383.54,-308.93],[-372.93,-305.41]]);
report.solid=[ground(-1.7,104.2),ground(7.56,93.11),ground(0,0)];
report.poi=d.pois.find(o=>o.id==='welcome11');
const g=net.walk,a=g.snap(report.poi.walkDoor),b=g.snap(d.pois.find(o=>o.id==='sjtu300').points[0]),path=g.path(b,a)
report.nav=[path.length,dist(report.poi.walkDoor,path.at(-1))];
console.log(report);fs.writeFileSync('qa/entry11.json',JSON.stringify(report,null,2))
if(report.solid.some(v=>v!==-1)||!path.length||report.nav[1]>.1||Object.values(report.paths).some(v=>v.blocked||v.maxStep>.18))throw Error('entry approaches')
