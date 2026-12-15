const fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync('web/app.js','utf8'),box={URLSearchParams,window:{},location:{search:''},document:{getElementById:()=>null}};
vm.runInNewContext(fs.readFileSync('web/data.js','utf8')+'\n'+app.slice(app.indexOf('const $='),app.indexOf('const player='))+'\nthis.output={net,collision,d,dist}}catch(err){throw err}',box);
let {net,collision,d,dist}=box.output;
const xy=(u,v)=>[-139.911+.93295848427*u-.35998398107*v,365.971+.35998398107*u+.93295848427*v];
const report={links:{},obstacles:{}};
function check(k,p){
 let run=0,blocked=[],prev,maxStep=0;
 for(let i=1;i<p.length;i++){
  let a=p[i-1],b=p[i],L=dist(a,b),n=Math.ceil(L*12);run+=L;
  for(let j=0;j<=n;j++){
   let v=a.map((x,k)=>x+(b[k]-x)*j/n),z=collision.floor(...v);
   if(z<0)blocked.push(v);
   if(prev!==undefined)maxStep=Math.max(maxStep,Math.abs(z-prev));prev=z;
  }
 }
 report.links[k]={length:run,blocked:blocked.length,first:blocked[0],maxStep}
}
for(let k of ['w372434932','w372434933','w372434935','w971865658']){
 let ends=d.roads.find(r=>r.id===k).points;
 check(k,ends)
}
let links=d.navigation.links.filter(r=>r.at(-1)==='siyuan-walk-estimate');
for(let [k,part] of [['west',links.slice(0,11)],['basin',links.slice(11)]]){
 let p=[part[0][0],...part.map(t=>t[1])].map(i=>d.navigation.nodes[i]);
 check(k,p);
 let g=net.walk,route=g.path(g.snap(p[0]),g.snap(p.at(-1)));
 if(!route.length||dist(route.at(-1),p.at(-1))>.3)throw Error(k+' detached from network');
}
for(const [k,spot] of Object.entries({stone:[-513.6,-300.1],pool:[-418.3,-178.9],planter:[-424.2,-174.5],shoreTree:[-507.009,-308.38],seat:[-504.5,-310.38]})){
 report.obstacles[k]=collision.floor(...spot);
 if(report.obstacles[k]>=0)throw Error('missing collision '+k)
}
report.oldPin=collision.floor(-433.923,-179.955);
console.log(report);fs.writeFileSync('qa/lake.json',JSON.stringify(report,null,2));
if(report.oldPin<0||Object.values(report.links).some(r=>r.blocked||!r.length||r.maxStep>.18))throw Error('obstruction');
