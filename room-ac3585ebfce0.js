'use strict';
// A star of WebRTC data channels. Only the host owns slots, HP and timers.
window.createRoom=function({state,stop,meet}){
 const $=id=>document.getElementById(id),dialog=$('room'),info=$('roomInfo');
 const colors=['#258ad4','#ed7d38','#209b80','#ab72dc','#d45065','#c5a321'];
 const modes={walk:'步行',bike:'骑行',fly:'飞行',car:'汽车'};
 const prefix='sjtu-walk-v1-',alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
 const makeCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>alphabet[b%32]).join('');
 const parse=s=>s.trim().split('#room=').pop().toUpperCase().replace(/[ -]/g,'');
 const members=new Map,links=new Map,others=new Map;
 let peer,server,code='',me=-1,host=false,timer,deadline,lastWorld,toast,rosterKey='',lastHp=100;
 const room=state.room={others,colors,frame,tag,show};
 state.hp=100;
 function show(){
  stop();
  if(!dialog.open)dialog.showModal();
  updateUI()
 }
 function notice(text){
  clearTimeout(toast);$('roomNotice').textContent=text;$('roomNotice').hidden=false;
  toast=setTimeout(()=>$('roomNotice').hidden=true,2100)
 }
 function updateUI(){
  const live=me>=0;
  $('roomStart').hidden=!!peer;$('roomLive').hidden=!live;$('connecting').hidden=!peer||live;
  document.body.classList.toggle('connected',live);
  for(const id of ['roomBtn','roomQuick']){
   $(id).classList.toggle('live',live);
   $(id).querySelector('span').textContent=live?members.size+' 人':'联机'
  }
  if(!live)return;
  $('liveCode').textContent=code;
  $('leaveRoom').textContent=host?'解散房间':'离开房间';
  const list=[...members.values()].sort((a,b)=>a.id-b.id);
  const key=JSON.stringify([state.pulse,...list.map(p=>[p.id,p.mode,p.play,p.hp,p.safe])]);
  if(key===rosterKey)return;
  rosterKey=key;
  $('roster').replaceChildren(...list.map(p=>{
   const row=document.createElement('div'),dot=document.createElement('i'),status=document.createElement('b');
   dot.style.background=colors[p.id];
   row.append(dot,(p.id?'玩家 '+(p.id+1):'房主')+(me===p.id?'（我）':''),status);
   status.textContent=state.pulse&&p.play?
    (p.hp===0?'恢复中':p.safe?'保护中':'射击')+'　♥ '+p.hp:p.play?'射击':modes[p.mode];
   return row
  }))
 }
 function leave(reason=''){
  const old=peer;peer=server=null;
  clearTimeout(deadline);clearInterval(timer);
  links.clear();members.clear();others.clear();
  host=false;me=-1;rosterKey='';state.hp=lastHp=100;
  old?.destroy();
  info.textContent=reason;updateUI();
  if(reason&&!dialog.open)notice(reason)
 }
 function pose(){
  const {x,y,z,yaw}=state.player;
  return {x,y,z,yaw,mode:state.mode,play:!!state.pulse}
 }
 function valid(p){
  return p&&[p.x,p.y,p.z,p.yaw].every(n=>Number.isFinite(n)&&Math.abs(n)<1e6)&&
   Object.hasOwn(modes,p.mode)&&typeof p.play==='boolean'&&(!p.play||p.mode==='walk')
 }
 function add(id,p){
  members.set(id,{id,...p,hp:100,safe:false,until:0,last:-Infinity})
 }
 function send(link,data){
  if(link?.open&&link.dataChannel?.readyState==='open'&&link.dataChannel.bufferedAmount<65536)link.send(data)
 }
 function damage(from,id){
  const a=members.get(from),b=members.get(id),now=performance.now();
  if(!a?.play||!b?.play||!a.hp||!b.hp||a===b||b.safe||now-a.last<110)return;
  if(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)>65)return;
  a.last=now;b.hp=Math.max(0,b.hp-25);
  if(!b.hp)b.until=now+3000;
  if(from===me)notice(b.hp?'命中  ·  −25':'对方正在恢复');
  else send(links.get(from),{hit:b.hp});
  broadcast()
 }
 function tag(id){
  if(me<0||!state.pulse||!state.hp)return;
  if(host)damage(me,id);else send(server,{target:id})
 }
 function sync(){
  const self=members.get(me);
  if(!self)return;
  state.hp=self.hp;
  if(self.hp<lastHp){
   $('vitals').animate([{background:'#ac392e'},{background:'#132427d9'}],380);
   if(!self.hp)notice('生命值归零 · 3 秒后恢复')
  }
  lastHp=self.hp;
  for(const [id,p] of members){
   if(id===me)continue;
   if(!others.has(id))others.set(id,{...p,step:0,stride:0});
   const r=others.get(id);
   r.goal=p;r.hp=p.hp;r.safe=p.safe;r.play=p.play;r.mode=p.mode
  }
  for(const id of others.keys())if(!members.has(id))others.delete(id);
  updateUI()
 }
 function broadcast(){
  if(!host||me<0)return;
  Object.assign(members.get(me),pose());
  const now=performance.now(),players=[];
  for(const p of members.values()){
   if(!p.hp&&now>=p.until){p.hp=100;p.safe=true;p.until=now+1800}
   if(p.safe&&now>=p.until)p.safe=false;
   const {last,until,...publicPose}=p;
   players.push(publicPose)
  }
  for(const [id,c] of links)if(members.has(id))send(c,{you:id,players});
  sync()
 }
 function accept(c){
  let id=1;while(links.has(id))id++;
  if(id>=colors.length){c.on('open',()=>{c.send({full:true});setTimeout(()=>c.close(),400)});return}
  links.set(id,c);
  let lastSeen=performance.now();
  const drop=()=>{
   if(links.get(id)!==c)return;
   clearInterval(check);
   links.delete(id);
   if(members.delete(id)){notice('玩家 '+(id+1)+' 已离开');broadcast()}
  };
  c.on('close',drop);c.on('error',drop);
  const check=setInterval(()=>{
   if(links.get(id)!==c){clearInterval(check);return}
   if(performance.now()-lastSeen>20000){drop();c.close()}
  },2500);
  c.on('data',m=>{
   if(links.get(id)!==c)return;
   if(Number.isInteger(m?.target)){damage(id,m.target);return}
   if(!valid(m))return;
   lastSeen=performance.now();
   const {x,y,z,yaw,mode,play}=m,p={x,y,z,yaw,mode,play};
   if(!members.has(id)){add(id,p);notice('玩家 '+(id+1)+' 加入了房间');broadcast()}
   else Object.assign(members.get(id),p)
  })
 }
 function receive(m){
  if(m?.full){leave('房间已满，最多 6 人。');return}
  if(Number.isInteger(m?.hit)){notice(m.hit?'命中  ·  −25':'对方正在恢复');return}
  if(!Array.isArray(m?.players)||m.players.length>6||!m.players.every(p=>valid(p)&&
    Number.isInteger(p.id)&&p.id>=0&&p.id<6&&Number.isInteger(p.hp)&&p.hp>=0&&p.hp<=100))return;
  const next=new Map(m.players.map(p=>[p.id,p]));
  if(!next.has(0)||!next.has(m.you)||!m.you||(me>=0&&m.you!==me))return;
  lastWorld=performance.now();
  if(me<0){
   clearTimeout(deadline);me=m.you;
   meet(next.get(0),me);send(server,pose());dialog.close();notice('已加入房间')
  }
  members.clear();for(const [id,p] of next)members.set(id,p);
  sync()
 }
 function start(create){
  if(peer)return;
  code=create?makeCode():parse($('roomCode').value);
  if(!/^[A-HJ-NP-Z2-9]{10}$/.test(code)){info.textContent='请输入 10 位房间码或完整邀请链接。';return}
  host=create;info.textContent='';
  const fail='连接失败，请检查网络和房间码，并确认房主仍在线。';
  try{peer=new Peer(prefix+(host?code:makeCode()),{debug:0})}
  catch{leave('当前浏览器不支持联机，请使用新版浏览器。');return}
  const current=peer;
  updateUI();
  deadline=setTimeout(()=>leave(fail),22000);
  peer.on('error',e=>{
   if(peer!==current)return;
   if(me<0||e.type==='unavailable-id')leave(fail)
  });
  peer.on('disconnected',()=>{
   if(peer!==current)return;
   if(me<0){leave(fail);return}
   if(host)info.textContent='信令暂时中断，正在恢复新玩家加入功能。';
   setTimeout(()=>{if(peer===current&&peer.disconnected&&!peer.destroyed)peer.reconnect()},2500)
  });
  peer.on('connection',c=>{if(peer===current&&host)accept(c);else c.close()});
  peer.on('open',()=>{
   if(peer!==current)return;
   info.textContent='';
   if(me>=0)return;
   if(host){
    clearTimeout(deadline);me=0;add(0,pose());broadcast()
   }else{
    const c=server=peer.connect(prefix+code,{reliable:true,serialization:'json'});
    const lost=()=>{if(server===c)leave(me<0?fail:'房间已关闭或连接中断。')};
    c.on('open',()=>send(c,pose()));c.on('close',lost);c.on('error',lost);
    c.on('data',m=>{if(server===c)receive(m)})
   }
   timer=setInterval(()=>{
    if(host)broadcast();
    else if(me>=0){
     if(performance.now()-lastWorld>16000)leave('与房主的连接已中断。');
     else send(server,pose())
    }
   },70)
  })
 }

 let hudKey;
 function frame(dt){
  const k=1-Math.exp(-dt*19);
  for(const r of others.values()){
   const p=r.goal,dist=Math.hypot(p.x-r.x,p.y-r.y,p.z-r.z);
   const t=dist>12?1:k;
   for(const a of ['x','y','z'])r[a]+=(p[a]-r[a])*t;
   r.yaw+=Math.atan2(Math.sin(p.yaw-r.yaw),Math.cos(p.yaw-r.yaw))*t;
   r.step+=Math.min(.38,dist*t)*4.4;
   r.stride+=(Math.min(1,dist*5)-r.stride)*t
  }
  const hp=state.hp,safe=members.get(me)?.safe;
  const key=[hp,safe,me,state.pulse].join();
  if(key===hudKey)return;
  hudKey=key;
  $('vitals').hidden=!state.pulse;
  $('hpNumber').textContent=hp;$('hpFill').style.width=hp+'%';
  $('hpNote').textContent=!hp?'恢复中':safe?'保护中':'';
  $('vitals').style.setProperty('--life',hp<=25?'#ff7266':hp<=50?'#ffc15a':'#64e5ad')
 }
 $('roomBtn').onclick=$('roomQuick').onclick=show;
 $('roomClose').onclick=$('playRoom').onclick=()=>dialog.close();
 $('hostRoom').onclick=()=>start(true);
 $('enterRoom').onsubmit=e=>{e.preventDefault();start(false)};
 $('leaveRoom').onclick=$('cancelRoom').onclick=()=>leave();
 $('copyRoom').onclick=async()=>{
  const url='https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/#room='+code;
  try{await navigator.clipboard.writeText(url);info.textContent='邀请链接已复制。'}
  catch{info.textContent='可直接分享房间码 '+code}
 };
 window.addEventListener('pagehide',()=>leave());
 if(location.hash.startsWith('#room=')){
  $('roomCode').value=parse(location.hash);
  show()
 }
 return room
};
