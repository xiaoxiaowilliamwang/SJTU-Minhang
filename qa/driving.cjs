const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const app=fs.readFileSync('web/app.js','utf8'),els=new Map();
const doc={getElementById(id){
 if(!els.has(id))els.set(id,{textContent:'',style:{},hidden:false,setAttribute(){}});
 return els.get(id)
},addEventListener(){},querySelectorAll(){return []}};
const box={URLSearchParams,window:{},location:{search:''},document:doc,performance,setTimeout(){},clearTimeout(){},console,innerWidth:1280,innerHeight:800};
vm.runInNewContext(fs.readFileSync('web/data.js','utf8')+'\n'+app.slice(app.indexOf('const $='),app.indexOf('const control=new PlayerController'))+'\nthis.out={player,nav,preview,collision,d,dist,state,places,teleport,change,keys,control:new PlayerController,cam:new CameraController,drive,rates,setRate,turn,net,pos,getRoads:()=>lanes}}catch(e){throw e}',box);
const {player,nav,preview,collision,d,dist,state,places,teleport,change,keys,control,cam,drive,rates,setRate,turn,net,pos,getRoads}=box.out;
const find=id=>places.find(o=>o.f.id===id);
const home='welcome11',upper='r17362243',library='w279301643',south='w154260410',east='w279490034',third='w279301641';
const sample=[upper,library,south,east,third,'w279301638','w279302450','w219751253','sjtu300','w1467754477','w160630448'];

// Reuse the exact controller, network and collision geometry in web/app.js.
function origin(){
 change('walk');teleport(find(home));const start=pos();change('car');
 assert.equal(state.mode,'car');
 assert.ok(dist(pos(),start)<2);
}
function hold(seconds,...codes){
 codes.forEach(c=>keys.add(c));
 const n=Math.round(seconds*60);
 for(let i=0;i<n;i++)control.update(1/60);
 keys.clear()
}
function travel(mode,rate){
 origin();
 const start=pos(),yaw=player.yaw;
 if(mode!=='car')change(mode);
 player.yaw=yaw;setRate(rate);hold(1,'KeyW');
 return dist(start,pos())
}
for(const mode of ['walk','bike','fly']){
 const base=travel(mode,1);
 assert.ok(base>.5,mode+' failed to move');
 for(const ratio of [.25,.5,1.65,2,3]){
  const measured=travel(mode,ratio)/base;
  assert.ok(Math.abs(measured-ratio)<.01,mode+' ratio '+measured);
 }
 setRate(1);
}
for(const selected of [1,5,17,30,91]){
 for(const throttle of [['KeyW'],['KeyW','ShiftLeft'],['KeyS']]){
  origin();setRate(selected);
  const cap=Math.min(selected,30)/3.6;
  hold(3,...throttle);
  assert.ok(Math.abs(drive.speed)<=cap+1e-8,'car limit '+selected);
  if(throttle[0]==='KeyW'){
   assert.ok(Math.abs(drive.speed-cap)<1e-6,'car speed '+selected);
   const start=pos();hold(.5,...throttle);
   assert.ok(Math.abs(dist(start,pos())*2-cap)<1e-4,'real distance limit '+selected);
  }else assert.ok(drive.speed<0);
  setRate(4);assert.ok(Math.abs(drive.speed)<=4/3.6,'immediate lower limit')
 }
}
origin();setRate(30);
const roads=getRoads(),heading=player.yaw;
assert.ok(roads.lanes.length>6000);
assert.equal(roads.floor(317.005,-175.319,.3538),-1,'East Upper forecourt');
const byId=new Map(d.roads.map(r=>[r.id,r]));
for(const [a,b,forward,backward,id] of d.navigation.links){
 if(!((forward|backward)&4))continue;
 const r=byId.get(id);
 assert.ok(r.width>=4&&['service','residential','secondary','living_street'].includes(r.kind),id);
 for(const key of ['access','motorcar','vehicle','motor_vehicle'])assert.ok(!['private','no'].includes(r.tags[key]),id);
 if(r.tags.oneway==='yes')assert.ok(!(backward&4));
 if(r.tags.oneway==='-1')assert.ok(!(forward&4))
}
turn(1.2,.2);assert.equal(player.yaw,heading);
assert.ok(Math.abs(cam.view().yaw-heading-1.2)<1e-5);
hold(1.5,'KeyW');assert.ok(drive.speed>4&&drive.speed<5);
hold(.75,'Space');assert.equal(drive.speed,0);assert.ok(drive.braking);
const odometer=drive.distance;
hold(.7,'KeyS');assert.ok(drive.speed<0&&drive.distance<odometer);
hold(.6,'Space');assert.equal(drive.speed,0);
hold(.82,'KeyW','KeyD');assert.ok(drive.steer>0&&player.yaw>heading);
hold(.5,'KeyW');assert.equal(drive.steer,0);
setRate(30);hold(6,'KeyW','KeyD');assert.equal(drive.speed,0,'car must stop at the edge of the road');
assert.ok(roads.floor(...pos(),player.yaw)>=0);
change('bike');assert.equal(drive.speed,0);assert.equal(drive.steer,0);
assert.equal(rates.bike,1);assert.equal(rates.car,30);
let passed=0;
for(const id of sample){
 origin();setRate(6);
 const goal=find(id);
 nav.start(goal);
 assert.ok(state.route.length>1,goal.name+' no car route');
 const target=state.route.at(-1),slow=els.get('eta').textContent;
 assert.ok(dist(target,goal.f.roadPoint||goal.target)<110,goal.name+' distant endpoint');
 preview.toggle();assert.ok(preview.active,goal.name+' no automatic follow');
 preview.advance(.05);assert.equal(drive.speed,6/3.6);
 setRate(100);assert.equal(rates.car,30);assert.notEqual(els.get('eta').textContent,slow);
 preview.advance(.05);assert.equal(drive.speed,30/3.6);
 for(let i=0;preview.active&&i<500;i++){
  const start=pos();
  preview.advance(.65);
  assert.ok(dist(start,pos())<=.65*30/3.6+.0001,goal.name+' auto speed')
 }
 assert.ok(!preview.active&&dist(pos(),target)<.05,goal.name+' missed endpoint');
 assert.equal(drive.speed,0);
 passed++;
}
console.log({speedModes:4,carLinks:roads.lanes.length,autoRoutes:passed,routeCuts:roads.closed.size});
