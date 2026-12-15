const fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync('web/app.js','utf8'),box={URLSearchParams,window:{},location:{search:''},document:{getElementById:()=>null}};
vm.runInNewContext(fs.readFileSync('web/data.js','utf8')+'\n'+app.slice(app.indexOf('const $='),app.indexOf('let chosen='))+'\nthis.output={net,collision,d,dist,places}}catch(err){throw err}',box);
const {net,collision,d,dist,places}=box.output,report={views:{},access:{}};
for(const [k,{pose,title,place,shot}] of Object.entries(d.views10)){
 let [x,y]=pose,land=collision.land(x,y);
 report.views[k]={x,y,ground:collision.floor(x,y),offset:dist([x,y],land),place,title,shot,found:places.some(o=>o.f.id===place)};
 let {offset,found}=report.views[k];if(!found||offset>.05)console.log(shot,k,title,x,y,'change',offset.toFixed(2),'m',found?land:"missing");
}
for(const {f,name,target} of places){
 if(!f.module10)continue;
 let g=net.walk,j=g.snap(target),loc=g.nodes[j],land=collision.land(...loc);
 report.access[f.id]={name,walk:dist(loc,target),snap:dist(loc,land),floor:collision.floor(...target)};
}
fs.writeFileSync('qa/site10.json',JSON.stringify(report,null,2));
if(Object.values(report.views).some(r=>r.offset>.05||r.ground<0||!r.found))process.exitCode=1;
