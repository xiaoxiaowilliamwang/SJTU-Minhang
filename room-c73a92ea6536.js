'use strict';
// A room can mix WebRTC guests and encrypted WebSocket guests. The host assigns seats and vehicles.
window.createRoom=function({state,stop,meet,locate,enterCar,exitCar,exitSpot,canBoard,spawns,onLeave}){
 const $=id=>document.getElementById(id),dialog=$('room'),info=$('roomInfo');
 const colors=['#258ad4','#ed7d38','#209b80','#ab72dc','#d45065','#c5a321'];
 const modes={walk:'步行',bike:'骑行',fly:'飞行',car:'汽车'};
 const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
 const makeCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>alphabet[b%32]).join('');
 const parse=s=>{
  const input=s.normalize('NFKC').trim();
  const value=input.split(/[#?&]room=/i).pop().split(/[?&#]/)[0];
  return value.toUpperCase().replace(/[\s\u200b-\u200d\uFEFF-]/g,'')
 };
 const members=new Map,links=new Map,others=new Map;
 let session,server,resume,code='',me=-1,host=false,timer,lastWorld,toast,rosterKey='';
 const room=state.room={others,colors,frame,show,invitation,leave,get active(){return !!session},get legacyPlaza(){return !!session?.legacyPlaza},bearing,contactPedestrian,board,unboard};
 function bearing(p){
  const dx=p.x-state.player.x,dy=p.y-state.player.y,meters=Math.round(Math.hypot(dx,dy));
  if(!meters)return '同一位置';
  const direction=['北','东北','东','东南','南','西南','西','西北'][(Math.round(Math.atan2(dx,dy)*4/Math.PI)+8)%8];
  return direction+' '+meters+' m'
 }
 const reconnectMs=16500,holdMs=21000;
 const canTour=()=>state.game==null||state.game==='explore';
 const otherRoom='这个房间不支持漫游，请使用好友同行的房间码。';
 const otherLink=value=>/[?&]play=(?:multi|pulse)(?:[&#]|$)/i.test(value);
 // The original wire format reserves 0–26. Keep tour cars numbered 27–53
 // on the network while using one contiguous array for the local scene.
 const firstBay=27;
 spawns=spawns.filter(p=>!p.play);
 const cars=state.cars=[];
 let waitingExit=false;
 // The renderer and earlier clients expect the following fixed pose fields.
 state.pulse=false;state.hp=100;state.fall=0;state.vehicle=null;
 function resetCar(id){return {...spawns[id],id,play:false,driver:null,hp:100}}
 function resetCars(){cars.splice(0,cars.length,...spawns.map((_,id)=>resetCar(id)))}
 resetCars();
 function syncVehicle(p){
  const previous=state.vehicle,vehicle=p.vehicle;
  if(vehicle==null)waitingExit=false;
  else if(waitingExit)return;
  if(vehicle===previous)return;
  state.vehicle=vehicle;
  if(vehicle!=null)enterCar(p);
  else if(previous!=null)exitCar(p)
 }
 function claim(p,id){
  const car=cars[id];
  if(p?.mode!=='walk'||!car||car.driver!=null||!canBoard(p,car))return false;
  car.driver=p.id;p.vehicle=id;p.mode='car';
  Object.assign(p,{x:car.x,y:car.y,z:car.z,yaw:car.yaw});
  return true
 }
 function release(p){
  if(p?.vehicle==null)return;
  const car=cars[p.vehicle];
  // Only invalidate claims made before this particular bay became free.
  // A room-wide revision keeps unchanged bays out of the wire snapshot.
  if(host)car.releasedAt=++session.fleetRevision;
  car.driver=null;p.vehicle=null;p.mode='walk';
  Object.assign(p,exitSpot(car))
 }
 function board(id){
  if(!canTour()||state.mode!=='walk'||!Number.isInteger(id)||!cars[id]||cars[id].driver!=null)return;
  if(!session){
   const solo={...pose(),id:-1,vehicle:null};
   if(claim(solo,id))syncVehicle(solo);
   return
  }
  if(me<0)return;
  if(host){
   applyPose(me,pose());
   if(claim(members.get(me),id))broadcast()
  }else if(lastWorld){send(server,pose());send(server,{board:firstBay+id,seen:session.fleetRevision})}
 }
 function unboard(leaving=false){
  if(state.vehicle==null)return;
  const car=cars[state.vehicle],p=pose();
  if(!session){
   Object.assign(car,{x:p.x,y:p.y,z:p.z,yaw:p.yaw});
   const solo={...p,vehicle:state.vehicle};
   release(solo);syncVehicle(solo);
   return
  }
  if(host){
   applyPose(me,p);release(members.get(me));broadcast()
  }else if(lastWorld){
   waitingExit=true;
   send(server,p);send(server,{unboard:true})
  }
  if(leaving&&state.vehicle!=null){
   state.vehicle=null;
   exitCar(exitSpot(p))
  }
 }
 const benchNote='请先起身再开启好友同行。',indoorsNote='请先走出建筑再开启好友同行。',walkwayNote='请先走到外侧平地再开启好友同行。';
 function show(){
  if(!canTour())return;
  stop();
  if([indoorsNote,walkwayNote,benchNote].includes(info.textContent))info.textContent='';
  if(!dialog.open)dialog.showModal();
  updateUI()
 }
 function notice(text){
  clearTimeout(toast);$('roomNotice').textContent=text;$('roomNotice').hidden=false;
  toast=setTimeout(()=>$('roomNotice').hidden=true,2100)
 }
 function updateUI(){
  const live=me>=0;
  $('roomStart').hidden=!!session;$('roomLive').hidden=!live;$('connecting').hidden=!session||live;
  document.body.classList.toggle('connected',live);
  document.body.classList.toggle('withFriends',live&&others.size>0);
  $('roomBtn').classList.toggle('live',live);
  $('roomBtn').querySelector('span').textContent='好友同行'+(live?' · '+members.size+' 人':'');
  $('onlineCount').hidden=!live;$('onlineCount').textContent=members.size+' 人';
  if(!live)return;
  routeLabel();
  if($('liveCode').textContent!==code)$('liveCode').textContent=code;
  $('leaveRoom').textContent=host?'解散房间':'离开房间';
  const list=[...members.values()].sort((a,b)=>a.id-b.id);
  const key=JSON.stringify(list.map(p=>[p.id,p.mode]));
  if(key!==rosterKey){
   rosterKey=key;
   $('roster').replaceChildren(...list.map(p=>{
    const row=document.createElement('div'),dot=document.createElement('i'),status=document.createElement('b');
    dot.style.borderColor=colors[p.id];dot.textContent=p.id+1;
    const name=p.id?'玩家 '+(p.id+1):'房主';
    row.append(dot,name+(me===p.id?'（我）':''));
    if(me!==p.id){
     const where=document.createElement(locate?'button':'span');
     where.dataset.friend=p.id;
     if(locate){
      where.title='在地图上查看'+name;
      where.onclick=()=>{if(others.has(p.id)){dialog.close();locate(p.id)}}
     }
     row.append(where)
    }
    row.append(status);
    status.textContent=modes[p.mode];
    return row
   }))
  }
  if(dialog.open)for(const el of $('roster').querySelectorAll('[data-friend]')){
   const value=bearing(members.get(+el.dataset.friend));
   if(el.textContent!==value)el.textContent=value
  }
 }
 function leave(reason='',remember=false){
  const old=session;
  clearTimeout(toast);$('roomNotice').hidden=true;
  if(state.vehicle!=null){state.vehicle=null;exitCar(exitSpot(state.player))}
  resetCars();waitingExit=false;
  // Let the same tab reclaim its held seat if the user retries after a timeout.
  resume=remember&&old&&!host?{code,ticket:old.ticket,attempt:old.attempt,until:performance.now()+holdMs}:null;
  session=null;
  if(old)onLeave?.();
  clearInterval(timer);
  if(host){for(const c of links.values())send(c,{closed:true})}
  else if(!remember)send(server,{bye:true});
  server=null;lastWorld=0;
  pending.clear();reserved.clear();
  links.clear();members.clear();others.clear();
  host=false;me=-1;rosterKey='';
  if(old)for(const route of Object.values(old.routes))route.net?.close(true);
  info.textContent=reason;updateUI();
  if(reason&&!dialog.open)notice(reason)
 }
 function pose(){
  const {x,y,z,yaw}=state.player;
  return {x:Math.round(x*1000)/1000,y:Math.round(y*1000)/1000,z:Math.round(z*1000)/1000,
   yaw:Math.round(yaw*10000)/10000,mode:state.mode,play:false,slot:1,
   stamp:Math.round(performance.now())}
 }
 // Send one stationary sample after movement, then only a keepalive.
 function periodicPose(){
  const p=pose(),last=session.sent;
  const moved=!last||p.x!==last.x||p.y!==last.y||p.z!==last.z||p.yaw!==last.yaw||
   p.mode!==last.mode;
  if(!moved&&!session.moving&&p.stamp-last.stamp<800)return null;
  session.moving=moved;session.sent=p;
  return p
 }
 function valid(p){
  return p&&[p.x,p.y,p.z,p.yaw].every(n=>Number.isFinite(n)&&Math.abs(n)<1e6)&&
   Object.hasOwn(modes,p.mode)&&p.play===false
 }
 function add(id,p){
  if(p.mode==='car')p={...p,mode:'walk'};
  members.set(id,{id,...p,hp:100,vehicle:null})
 }
 function applyPose(id,update){
  const p=members.get(id);
  if(!p)return;
  if(p.vehicle!=null){
   if(update.mode!=='car')return;
   const car=cars[p.vehicle];
   Object.assign(car,{x:update.x,y:update.y,z:update.z,yaw:update.yaw})
  }else if(update.mode==='car')return;
  Object.assign(p,update)
 }
 function send(link,data){
  link?.send(data)
 }
 // The driving controller stops at a pedestrian. Rate-limit the driver's
 // feedback locally, including when the host is on an older client.
 function contactPedestrian(){
  const now=performance.now();
  if(!session||me<0||now<(session.nextContact||0))return false;
  session.nextContact=now+700;
  return true
 }
 // Estimate motion from intervals on the sender's clock. Keep an independent
 // copy because the host updates its member records in place.
 function track(r,p,now){
  const stamp=Number.isFinite(p.stamp)?p.stamp:now,prev=r.sample;
  const reset=!prev||p.mode!==r.mode;
  if(!reset&&stamp===prev.stamp)return;
  const s=r.sample={x:p.x,y:p.y,z:p.z,yaw:p.yaw,stamp,at:now,vx:0,vy:0,vz:0,spin:0};
  if(reset)return;
  const gap=stamp-prev.stamp,dx=p.x-prev.x,dy=p.y-prev.y,dz=p.z-prev.z;
  if(gap<20||gap>310||Math.hypot(dx,dy,dz)>Math.min(12,gap*.12))return;
  s.at=now+Math.max(-28,Math.min(28,(prev.at+gap-now)*.84));
  s.vx=dx/gap;s.vy=dy/gap;s.vz=dz/gap;
  const turn=p.yaw-prev.yaw;
  s.spin=Math.atan2(Math.sin(turn),Math.cos(turn))/gap
 }
 function sync(){
  const self=members.get(me);
  if(!self)return;
  syncVehicle(self);
  const now=performance.now();
  for(const [id,p] of members){
   if(id===me)continue;
   if(!others.has(id))others.set(id,{...p,step:0,stride:0,fall:0});
   const r=others.get(id);
   track(r,p,now);
   r.goal=p;r.mode=p.mode;
  }
  for(const id of others.keys())if(!members.has(id))others.delete(id);
  updateUI()
 }
 function broadcast(force=true){
  if(!host||me<0)return;
  const local=periodicPose();
  if(!force&&!local&&!session.dirty)return;
  session.dirty=false;
  if(local)applyPose(me,local);
  // Keep the fixed compatibility fields required by original tour guests.
  const players=[...members.values()].map(p=>({...p,carHp:100,safe:false,
   vehicle:p.vehicle==null?null:firstBay+p.vehicle}));
  // Guests reconstruct unchanged cars from the initial parking layout.
  const fleet=[],movedBays=[];
  for(const car of cars){
   const start=spawns[car.id];
   const same=car.driver==null&&car.x===start.x&&car.y===start.y&&car.z===start.z&&car.yaw===start.yaw;
   // Only old clients need the explicit poses of relocated, idle cars.
   if(same&&!start.legacy)continue;
   const {id,x,y,z,yaw,play,hp,driver}=car;
   (same?movedBays:fleet).push({id:firstBay+id,x,y,z,yaw,play,hp,driver})
  }
  for(const [id,c] of links)if(members.has(id))send(c,{you:id,players,effects:[],plaza:1,
   fleet:c.plaza===1?fleet:fleet.concat(movedBays),fleetRevision:session.fleetRevision});
  sync()
 }
 // Hold a seat briefly across automatic retries. A new socket must prove it
 // belongs to this visit, and an older attempt cannot replace a newer one.
 const reserved=new Map(),pending=new Set();
 function drop(c,grace=true){
  pending.delete(c);
  const id=c.id;
  if(links.get(id)===c){
   links.delete(id);
   const player=members.get(id);
   release(player);members.delete(id);
   if(grace&&c.ticket){
    reserved.set(id,{player,ticket:c.ticket,attempt:c.attempt,until:performance.now()+holdMs})
   }else notice('玩家 '+(id+1)+' 已离开');
   broadcast()
  }
  c.close()
 }
 function reject(c,message){
  c.send(message);
  pending.delete(c);c.ondata=null;
  setTimeout(()=>drop(c,false),400);
  return false
 }
 function seat(c,m){
  const ticket=typeof m.ticket==='string'&&/^[a-f0-9]{32}$/.test(m.ticket)?m.ticket:null;
  // If only the host's relay socket restarted, the other browser is still
  // sending ordinary movement. Request its ticket before assigning a slot.
  if(c.route==='relay'&&!ticket){
   if(!c.requested||performance.now()-c.requested>850){c.requested=performance.now();c.send({hello:true})}
   return false
  }
  const attempt=Number.isSafeInteger(m.attempt)?m.attempt:0;
  let id=1;
  if(ticket){
   for(const [slot,old] of [...links,...reserved]){
    if(old.ticket!==ticket)continue;
    if(attempt<=old.attempt){drop(c,false);return false}
    if(old.player){
     members.set(slot,old.player);reserved.delete(slot)
    }else{
     links.delete(slot);old.close()
    }
    id=slot;break
   }
  }
  while(links.has(id)||reserved.has(id))id++;
  if(id>=colors.length)return reject(c,{full:true});
  pending.delete(c);
  Object.assign(c,{id,ticket,attempt,plaza:m.plaza});links.set(id,c);
  return true
 }
 function accept(c){
  pending.add(c);
  c.lastSeen=performance.now();
  c.onclose=()=>drop(c);
  c.ondata=m=>{
   if(!session||!host)return;
   if(c.id&&links.get(c.id)!==c)return;
   if(m?.bye){drop(c,false);return}
   if(m?.play===true)return reject(c,{wrongMode:true});
   if(c.id&&Number.isInteger(m?.board)){
    // An overlapping request can arrive after a different driver has
    // already exited. Older builds have no revision and use claim as before.
    const id=m.board-firstBay;
    if(!cars[id])return;
    if(m.seen!==undefined&&(!Number.isSafeInteger(m.seen)||m.seen>session.fleetRevision||
       m.seen<(cars[id].releasedAt??0)))return;
    if(claim(members.get(c.id),id))broadcast();
    return
   }
   if(c.id&&m?.unboard){release(members.get(c.id));broadcast();return}
   if(!valid(m))return;
   const first=!c.id;
   if(first&&!seat(c,m))return;
   c.lastSeen=performance.now();
   const {x,y,z,yaw,mode}=m,p={x,y,z,yaw,mode,play:false,slot:1,
    stamp:Number.isFinite(m.stamp)?m.stamp:c.lastSeen};
   if(!members.has(c.id)){add(c.id,p);notice('玩家 '+(c.id+1)+' 加入了房间')}
   else applyPose(c.id,p);
   if(first)broadcast();else session.dirty=true
  }
 }
 function receive(m){
  if(m?.wrongMode){leave(otherRoom);return}
  if(m?.hello&&server.route==='relay'){
   session.attempt++;
   greet();return
  }
  if(m?.closed){leave('房主已解散房间。');return}
  if(m?.full){leave('房间已满，最多 6 人。');return}
  if(!Array.isArray(m?.players)||m.players.length>colors.length)return;
  if(m.players.some(p=>p?.play===true)){leave(otherRoom);return}
  if(!Array.isArray(m.fleet)||m.fleet.length>firstBay+spawns.length)return;
  const fleet=new Map;
  for(const car of m.fleet){
   if(!Number.isInteger(car?.id))return;
   // Some older hosts explicitly send a second, unused library bay.
   if(car.id>=0&&car.id<firstBay&&car.play===true&&car.driver==null)continue;
   const {x,y,z,yaw,driver}=car,id=car.id-firstBay;
   if(!spawns[id]||fleet.has(id)||car.play!==false||![x,y,z,yaw].every(Number.isFinite)||
      driver!=null&&(!Number.isInteger(driver)||driver<0||driver>=colors.length))return;
   fleet.set(id,{x,y,z,yaw,driver})
  }
  const next=new Map;
  for(const p of m.players){
   if(!valid(p)||!Number.isInteger(p.id)||p.id<0||p.id>=colors.length||next.has(p.id))return;
   const {x,y,z,yaw,id,mode,stamp}=p,vehicle=p.vehicle==null?null:p.vehicle-firstBay;
   if(vehicle==null?mode==='car':!Number.isInteger(p.vehicle)||mode!=='car'||fleet.get(vehicle)?.driver!==id)return;
   next.set(id,{x,y,z,yaw,id,mode,stamp,vehicle,play:false,hp:100})
  }
  if(!next.has(0)||!next.has(m.you)||!m.you)return;
  if(lastWorld&&me!==m.you)return;
  if(!lastWorld){
   const rejoin=me>=0;
   me=m.you;
   if(!rejoin){meet(next.get(0),me);dialog.close()}
   info.textContent='';session.failures=0;
   notice(rejoin?'已重新连接':server.route==='relay'?'已通过加密中转加入':'已加入房间')
  }
  lastWorld=performance.now();
  session.fleetRevision=Number.isSafeInteger(m.fleetRevision)?m.fleetRevision:0;
  members.clear();
  for(const [id,p] of next)members.set(id,p);
  session.legacyPlaza=m.plaza!==1;
  cars.splice(0,cars.length,...spawns.map((start,id)=>
   Object.assign(resetCar(id),session.legacyPlaza?start.legacy:null,fleet.get(id))));
  sync()
 }
 function routeLabel(){
  if(!session)return;
  const {routes}=session;
  const direct=routes.rtc?.ready,relay=routes.relay?.ready;
  const waiting=host?!direct&&!relay:!lastWorld;
  const label=waiting?'网络波动，正在自动重连…':host?
   direct&&relay?'WebRTC 和加密中转均可用':direct?'WebRTC 可用':'加密中转可用':
   server.route==='rtc'?'已连接 · WebRTC':'已连接 · 加密中转';
  if($('roomRoute').textContent!==label)$('roomRoute').textContent=label;
  $('roomRoute').classList.toggle('wait',waiting)
 }
 function greet(){
  session.greeted=performance.now();
  server.send({...pose(),plaza:1,ticket:session.ticket,attempt:session.attempt})
 }
 function openRoute(route){
  const s=session,now=performance.now();
  const entry=s.routes[route]={ready:false};
  const active=()=>session===s&&s.routes[route]===entry;
  const timeout=host?11000:route==='relay'?5400:s.attempt?6300:3400;
  entry.expires=now+timeout;
  if(!host){
   s.attempt++;
   $('connectStep').textContent=route==='relay'?'正在尝试加密中转…':s.attempt===1?'正在连接房主…':'正在重新连接房主…'
  }
  function failed(reason){
   if(!active())return;
   delete s.routes[route];
   if(host){
    for(const c of [...pending,...links.values()])if(c.route===route)drop(c)
    s.retry[route]=performance.now()+Math.min(24000,1400*2**s.tries[route]++)+Math.random()*400
   }else{
    const wasPlaying=!!lastWorld;
    if(wasPlaying){
     s.deadline=performance.now()+reconnectMs;
     notice('网络中断，正在自动重连…')
    }
    if(reason==='missing')s.missing=true;
    lastWorld=0;server=null;
    // Retry a working relay first. A slow WebRTC handshake may have been
    // the reason this guest needed the relay in the first place.
    s.next=wasPlaying||route==='rtc'?'relay':'rtc';
    s.delay=performance.now()+(s.failures++?Math.min(3500,350*s.failures)+Math.random()*250:0)
   }
   entry.net?.close();
   updateUI()
  }
  entry.failed=failed;
  function ready(up){
   if(!active())return;
   entry.ready=up;
   if(host&&up){
    entry.live=true;
    s.tries[route]=0;
    if(me<0){me=0;add(0,pose());broadcast()}
   }
   if(host&&me>=0)routeLabel()
  }
  function connected(c){
   if(!active()){c.close();return}
   if(host){accept(c);return}
   server=c;
   c.ondata=m=>{if(active()&&server===c)receive(m)};
   greet()
  }
  try{entry.net=window.roomNetwork[route]({host,code,ready,connected,failed})}
  catch{failed('network')}
 }
 function tick(){
  const s=session,now=performance.now();
  if(!s)return;
  if((me<0||!host&&!lastWorld)&&now>s.deadline){
   leave(me>=0?'与房主失去连接，请重新加入。':s.missing?'未找到房间，请核对房间码并确认房主在线。':
    '连接超时，请检查网络，确认双方已刷新到最新版。',true);return
  }
  if(host){
   for(const route of ['rtc','relay']){
    const entry=s.routes[route];
    if(!entry&&now>=s.retry[route])openRoute(route);
    else if(entry&&!entry.ready&&now>entry.expires&&!entry.live)entry.failed('network')
   }
   for(const c of pending)if(now-c.lastSeen>7000)drop(c,false);
   for(const c of links.values())if(now-c.lastSeen>10000)drop(c);
   for(const [id,r] of reserved)if(r.until<now){reserved.delete(id);notice('玩家 '+(id+1)+' 已离开')}
   if(me>=0)broadcast(false)
  }else if(lastWorld){
   if(now-lastWorld>6500)s.routes[server.route].failed('stale');
   else {const p=periodicPose();if(p)send(server,p)}
  }else{
   const entry=s.routes.rtc||s.routes.relay;
   if(entry&&now>entry.expires)entry.failed('timeout');
   if(server&&now-s.greeted>850)greet();
   if(!s.routes.rtc&&!s.routes.relay&&now>=s.delay)openRoute(s.next)
  }
 }
 function start(create){
  if(session||!canTour())return;
  if(state.interiors?.footOnly){info.textContent=state.interiors.inside?indoorsNote:state.interiors.seated?benchNote:walkwayNote;return}
  if(!create&&otherLink($('roomCode').value)){info.textContent=otherRoom;return}
  code=create?makeCode():parse($('roomCode').value);
  if(!/^[A-HJ-NP-Z2-9]{10}$/.test(code)){info.textContent='请输入 10 位房间码或完整邀请链接。';return}
  if(state.vehicle!=null)unboard();
  resetCars();
  host=create;info.textContent='';lastWorld=0;
  const prior=!host&&resume?.code===code&&resume.until>performance.now()?resume:null;
  resume=null;
  session={fleetRevision:0,ticket:prior?.ticket||window.roomNetwork.randomId(),attempt:prior?.attempt||0,routes:{},retry:{rtc:0,relay:0},tries:{rtc:0,relay:0},
   deadline:performance.now()+23000,failures:0,delay:0,next:'rtc'};
  $('connectStep').textContent='正在创建房间…';
  updateUI();tick();
  timer=setInterval(tick,70)
 }
 window.addEventListener('online',()=>{
  if(!session)return;
  session.retry.rtc=session.retry.relay=session.delay=0;tick()
 });
 function frame(dt){
  const k=1-Math.exp(-dt*19),now=performance.now();
  for(const r of others.values()){
   // Only predict the visual pose. Ease back to the confirmed position
   // when a stream stalls, without extrapolating through a teleport.
   const p=r.goal,s=r.sample,age=s?now-s.at:0;
   const lead=Math.min(80,age)*Math.max(0,Math.min(1,(210-age)/110));
   const dx=p.x-r.x+(s?.vx||0)*lead,dy=p.y-r.y+(s?.vy||0)*lead,dz=p.z-r.z+(s?.vz||0)*lead;
   const dist=Math.hypot(dx,dy,dz),angle=p.yaw-r.yaw+(s?.spin||0)*lead;
   const t=dist>12?1:k;
   r.x+=dx*t;r.y+=dy*t;r.z+=dz*t;
   r.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*t;
   r.step+=Math.min(.38,dist*t)*4.4;
   r.stride+=(Math.min(1,dist*5)-r.stride)*t
  }
 }
 $('roomBtn').onclick=show;
 $('roomClose').onclick=$('playRoom').onclick=()=>dialog.close();
 $('hostRoom').onclick=()=>start(true);
 $('enterRoom').onsubmit=e=>{e.preventDefault();start(false)};
 $('leaveRoom').onclick=$('cancelRoom').onclick=()=>leave();
 $('copyRoom').onclick=async()=>{
  const base=location.protocol==='file:'?'https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/':location.origin+location.pathname;
  const url=base+'#room='+code;
  try{await navigator.clipboard.writeText(url);info.textContent='邀请链接已复制。'}
  catch{info.textContent='可直接分享房间码 '+code}
 };
 window.addEventListener('pagehide',()=>{if(session)leave()});
 function invitation(){
  if(session||!canTour()||!/^#room=/i.test(location.hash))return;
  if(otherLink(location.search)){$('roomCode').value='';info.textContent=otherRoom;show();return}
  $('roomCode').value=parse(location.hash);
  show()
 }
 return room
};
