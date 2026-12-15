const fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync('web/app.js','utf8'),box={URLSearchParams,window:{},location:{search:''},document:{getElementById:()=>null}};
vm.runInNewContext(fs.readFileSync('web/data.js','utf8')+'\n'+app.slice(app.indexOf('const $='),app.indexOf('const player='))+'\nthis.output={net,collision,d,dist}}catch(err){throw err}',box);
const {net,collision,d,dist}=box.output,report={paths:{},views:{}};
for(const [name,pose] of Object.entries(d.views8)){
 const [x,y]=pose;
 const land=collision.land(x,y);report.views[name]={land,delta:dist(pose,land),floor:collision.floor(x,y)}
}
for(const name of ['hall','lee','gym','middle']){
 const edges=d.navigation.links.filter(e=>e.at(-1)==='v8-estimate-'+name);
 const points=[edges[0][0],...edges.map(e=>e[1])].map(i=>d.navigation.nodes[i]);
 let maxStep=0,errors=[],length=0,prev;
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],n=Math.ceil(14*dist(a,b));length+=dist(a,b);
  for(let j=0;j<=n;j++){
   let p=a.map((x,k)=>x+j/n*(b[k]-x)),f=collision.floor(...p);
   if(f<0)errors.push(p);
   if(prev!==undefined)maxStep=Math.max(maxStep,Math.abs(prev-f));
   prev=f;
  }
 }
 let g=net.walk,route=g.path(g.snap(points[0]),g.snap(points.at(-1)));
 report.paths[name]={length,blocked:errors.length,first:errors[0],maxStep,network:!!route.length&&dist(route.at(-1),points.at(-1))<.3};
}
console.log(report.paths);console.log(Object.fromEntries(Object.entries(report.views).filter(([k,v])=>v.delta>.01||v.floor<0)));
fs.writeFileSync('qa/campus8.json',JSON.stringify(report,null,2));
if(Object.values(report.paths).some(x=>x.blocked||!x.network||x.maxStep>.18)||Object.values(report.views).some(x=>x.floor<0||x.delta>.05))throw Error('New paths or viewpoints require correction');
