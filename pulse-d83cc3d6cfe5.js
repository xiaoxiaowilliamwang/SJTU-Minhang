'use strict';
// The view model lives on a transparent canvas. Impact marks are drawn in the
// scene's own depth buffer, so the player can move past them or cover them up.
window.createPulseGame=function({canvas,player,state,turn,enter}){
 const $=id=>document.getElementById(id),layer=$('pulse'),prop=$('blaster'),fire=$('pulseFire');
 const sound=window.createPulseSound(),soundKey='sjtu.pulse.sound';
 const capacity=30,reloadSeconds=1.35,reloadBtn=$('pulseReload');
 let ammo=capacity,reloadLeft=0;
 let model,leave,drag,audio=true,held,queued,focus,zoom,kick,flash,swap,cooldown;
 let lastX,lastY,lastYaw,lastPitch;
 try{audio=localStorage.getItem(soundKey)!=='off'}catch{}
 function syncSound(){
  $('pulseSound').setAttribute('aria-pressed',audio);
  $('pulseSound').title=audio?'关闭射击音效':'开启射击音效'
 }
 function resetInput(){held=queued=focus=false;drag=null}
 function showAmmo(){
  $('pulseAmmo').textContent=ammo;
  $('reloadLabel').textContent=reloadLeft?'换弹中':'换弹';
  reloadBtn.disabled=ammo===capacity||reloadLeft>0
 }
 function reload(){
  if(!state.pulse||ammo===capacity||reloadLeft)return;
  queued=false;reloadLeft=reloadSeconds;showAmmo()
 }
 function open(){
  if(state.pulse)return;
  try{model??=window.createBlasters(prop)}
  catch(err){console.error(err);$('pulseBtn').textContent='需要 WebGL 2';return}
  document.activeElement?.blur();leave=enter();resetInput();
  lastX=player.x;lastY=player.y;lastYaw=player.yaw;lastPitch=null;
  kick=flash=zoom=cooldown=0;swap=1;
  reloadLeft=0;
  if(ammo)showAmmo();else reload();
  syncSound();document.body.classList.add('shooting');layer.hidden=false
 }
 function close(){
  if(!state.pulse)return;
  resetInput();sound.stop();model.clear();state.imprint=null;
  layer.hidden=true;document.body.classList.remove('shooting');leave();leave=null
 }
 function key(e){
  if(e.code==='KeyV'){if(!e.repeat)state.pulse?close():open();return true}
  if(!state.pulse)return false;
  if(e.code==='KeyR'){if(!e.repeat)reload();return true}
  if(['Digit1','Digit2','Digit3','Digit4','KeyM','KeyG','KeyP'].includes(e.code))close();
  if(e.code==='Escape')resetInput();
  return e.code==='KeyH'
 }
 function frame(cam,dt,t){
  const dpr=Math.min(1.5,devicePixelRatio||1);
  const w=Math.round(innerWidth*dpr),h=Math.round(innerHeight*dpr);
  if(prop.width!==w||prop.height!==h){prop.width=w;prop.height=h}
  const dx=cam.yaw-lastYaw,dy=cam.pitch-(lastPitch??cam.pitch);
  const move=Math.min(1,Math.hypot(cam.x-lastX,cam.y-lastY)/Math.max(.001,dt)/4);
  lastX=cam.x;lastY=cam.y;lastYaw=cam.yaw;lastPitch=cam.pitch;
  swap=Math.max(0,swap-dt*4.7);cooldown=Math.max(0,cooldown-dt);
  if(reloadLeft){
   reloadLeft=Math.max(0,reloadLeft-dt);
   if(!reloadLeft){ammo=capacity;showAmmo()}
  }
  zoom+=((focus&&!reloadLeft?1:0)-zoom)*(1-Math.exp(-dt*15));
  kick*=Math.exp(-dt*15);flash=Math.max(0,flash-dt*16);
  cam.pitch+=kick*.014;
  cam.fov*=1-.32*zoom;
  if(!state.hp||$('room').open)resetInput();
  if((held||queued)&&!cooldown&&!reloadLeft){
   queued=false;cooldown=.145;flash=kick=1;swap=0;
   ammo--;
   if(ammo)showAmmo();else reload();
   state.imprint=sound.hit;sound.shot()
  }
  $('reticle').style.transform='translate(-50%,-50%) scale('+(1+kick*.62-.32*zoom)+')';
  const lower=.72*Math.sin(Math.PI*reloadLeft/reloadSeconds);
  model.draw({time:t/1000,dt,move,dx,dy,kick,flash,swap:Math.max(swap,lower),zoom,night:state.time==='20:00'})
 }
 function trigger(){
  if(audio)sound.enable(true);
  held=true;queued=!reloadLeft
 }
 function aim(x,y,gain){turn(x*gain*(1-.35*zoom),y*gain*(1-.35*zoom))}
 function down(e){
  if(e.pointerType==='mouse')return;
  e.preventDefault();e.target.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY}
 }
 function move(e){
  if(drag?.id!==e.pointerId)return;
  aim(e.clientX-drag.x,e.clientY-drag.y,.0038);
  drag.x=e.clientX;drag.y=e.clientY
 }
 function up(e){if(drag?.id===e.pointerId)drag=null}
 // Mouse events carry independent left and right button transitions.
 canvas.addEventListener('mousedown',e=>{
  if(!state.pulse||e.sourceCapabilities?.firesTouchEvents)return;
  if(e.button===2)focus=true;
  else if(e.button===0)trigger();
  else return;
  if(!document.pointerLockElement){
   try{canvas.requestPointerLock?.()?.catch(()=>{})}catch{}
  }
 });
 window.addEventListener('mouseup',e=>{
  if(e.button===0)held=false;
  if(e.button===2)focus=false
 });
 window.addEventListener('mousemove',e=>{
  if(!state.pulse||e.sourceCapabilities?.firesTouchEvents)return;
  if(document.pointerLockElement===canvas)aim(e.movementX,e.movementY,.002);
  else if(e.buttons&&e.target===canvas)aim(e.movementX,e.movementY,.003)
 });
 function release(){
  if(!state.pulse)return;
  resetInput();sound.stop()
 }
 document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement)release()});
 window.addEventListener('blur',release);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)release()});
 fire.onpointerdown=e=>{down(e);trigger()};
 fire.onpointermove=move;
 fire.onlostpointercapture=e=>{held=false;up(e)};
 $('pulseBtn').onclick=open;$('pulseExit').onclick=close;
 reloadBtn.onclick=reload;
 $('pulseSound').onclick=()=>{
  audio=!audio;syncSound();sound.enable(audio);
  try{localStorage.setItem(soundKey,audio?'on':'off')}catch{}
  $('pulseSound').blur()
 };
 return {open,frame,key,down,move,up}
};
