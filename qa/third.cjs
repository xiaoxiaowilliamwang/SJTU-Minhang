const fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync('web/app.js','utf8'),box={URLSearchParams,window:{},location:{search:''},document:{getElementById:()=>null}};
vm.runInNewContext(fs.readFileSync('web/data.js','utf8')+'\n'+app.slice(app.indexOf('const $='),app.indexOf('const player='))+'\nthis.output={net,collision,d,dist}}catch(err){throw err}',box);
let {net,collision,d,dist}=box.output;
const xy=(u,v)=>[-139.911+.93295848427*u-.35998398107*v,365.971+.35998398107*u+.93295848427*v];
const r={doors:[],blocked:0,maxStep:0};
function leg(start,end){
 const g=net.walk,path=g.path(g.snap(start),g.snap(end));
 let blocked=0,metres=0,levels=new Set,prev;
 if(path.length<2)throw Error('No connected pedestrian path');
 for(let i=1;i<path.length;i++){
  let a=path[i-1],b=path[i],length=dist(a,b),n=Math.ceil(length*10);
  metres+=length;
  for(let j=0;j<=n;j++){
   let z=collision.floor(...a.map((x,k)=>x+(b[k]-x)*j/n));
   if(z<0)blocked++;
   if(prev!==undefined)r.maxStep=Math.max(r.maxStep,Math.abs(z-prev));
   prev=z;
   levels.add(+z.toFixed(3))
  }
 }
 r.blocked+=blocked;
 return {nodes:path.length,metres:+metres.toFixed(2),distanceToDoor:+dist(end,path.at(-1)).toFixed(3),levels:[...levels],blocked}
}
for(const id of ['w279301641','w539852457','w539852458']){
 const b=d.buildings.find(x=>x.id===id),result=leg(b.roadPoint,b.walkDoor);
 r.doors.push({id,...result});
 if(result.distanceToDoor>1||result.levels.at(-1)<.42)throw Error('Wrong doorstep '+JSON.stringify(result));
}
const bridge=d.roads.find(x=>x.id==='w279307546').points;
r.bridge=leg(bridge.at(-1),bridge[0]);
r.platform=leg(bridge[0],xy(23.85,0));
r.eastPier=leg(bridge[0],xy(42,-9));
r.toCafe=leg(bridge[0],xy(31,6.7));
r.toDining=leg(xy(31,6.7),xy(25.7,35.2));
r.spur=leg(bridge.at(-2),xy(15.18,-66.93));
r.obstacles=[[30.7,38.9],[30.7,44.2],[28,40],[32,23],[32,59],[28,-13],[35,-7.8],[27,-4],[16.7,-6.59],[35,-8],[19.3,-11],[25.6,-11],[35,-.13]].map(a=>collision.floor(...xy(...a)));
console.log('Maximum change (m)',r.maxStep);
console.log('Wenjun Rd, bridge, both café entrances',r.blocked,'collision samples, distances to doors',r.doors.map(d=>d.distanceToDoor));
if(r.maxStep>.18||r.blocked||r.obstacles.some(z=>z!==-1)||r.platform.levels.at(-1)<1.35||r.bridge.nodes<10)throw Error('Failed third canteen walk');
fs.writeFileSync('qa/third.json',JSON.stringify(r,null,2));
