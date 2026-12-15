const fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync('web/app.js','utf8'),box={URLSearchParams,window:{},location:{search:''},document:{getElementById:()=>null}};
vm.runInNewContext(fs.readFileSync('web/data.js','utf8')+'\n'+app.slice(app.indexOf('const $='),app.indexOf('const player='))+'\nthis.output={net,collision,d,dist}}catch(err){throw err}',box);
let {net,collision,d,dist}=box.output;
let main=d.buildings.find(x=>x.id==='w279301643'),g=net.walk;
let path=g.path(g.snap(main.roadPoint),g.snap(main.entry));
let levels=[],blocked=0;
for(let i=1;i<path.length;i++){
 const a=path[i-1],b=path[i],n=Math.ceil(dist(a,b)*10);
 for(let j=0;j<=n;j++){
  let z=collision.floor(a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n);
  if(z<0)blocked++;
  if(z!==levels.at(-1))levels.push(z);
 }
}
let r={blocked,levels,nodes:path.length,first:path[0],last:path.at(-1),distanceToDoor:dist(path.at(-1),main.entry)};
console.log(r);
if(blocked||r.distanceToDoor>1.1||r.nodes<11||levels.at(-1)<.52)throw Error('Door test');
fs.writeFileSync('qa/main.json',JSON.stringify(r,null,2));
