"""Measure auto-quality on the built site, with local mock visitors (no signaling)."""
from playwright.sync_api import sync_playwright
from room import url
import json

measure = """async ({name,peers})=>{
 const {state}=campus,{player,room}=state;
 const forward=Math.cos(player.yaw),right=Math.sin(player.yaw);
 const start=player.yaw;
 room.others.clear();
 const friends=[];
 for(let i=1;i<=peers;i++){
  const a=(i-3)*1.75,b=7+(i%2)*2;
  const pose={id:i,x:player.x+b*right+a*forward,y:player.y+b*forward-a*right,z:player.z,yaw:start+Math.PI,
              safe:false,mode:'walk',slot:1,play:!!state.pulse,hp:100};
  const r={...pose,goal:{...pose},step:0,stride:0,fall:0};
  room.others.set(i,r);friends.push(r)
 }
 const times=[],triangles=[],renderMs=[];
 const gl=document.querySelector('#scene').getContext('webgl2');
 const draw=gl.drawArrays,instances=gl.drawArraysInstanced,render=renderer.render;
 let size=0;
 gl.drawArrays=function(mode,i,n){if(mode===4)size+=n/3;return draw.call(this,mode,i,n)};
 gl.drawArraysInstanced=function(mode,i,n,k){if(mode===4)size+=n*k/3;return instances.call(this,mode,i,n,k)};
 renderer.render=function(s){
  const t=performance.now();size=0;render(s);renderMs.push(performance.now()-t);triangles.push(size)
 };
 let t0,prev,initial=0;
 await new Promise(ok=>requestAnimationFrame(function run(t){
   t0??=t;
   const d=t-t0;
   if(d<650)initial=Math.max(initial,t-(prev??t));
   else if(prev)times.push(t-prev);
   prev=t;
   player.yaw=start+.24*Math.sin(d*.0019);
   for(const r of friends)r.goal.x=r.x+.04*Math.cos(d*.003+r.id);
   if(d<4100)requestAnimationFrame(run);else ok()
 }));
 player.yaw=start;renderer.render=render;gl.drawArrays=draw;gl.drawArraysInstanced=instances;
 const pct=(arr,p)=>arr.sort((a,b)=>a-b)[Math.floor(arr.length*p)];
 const {width,height,failed,instanceTriangles,requested}=renderer.stats;
 const debug=gl.getExtension('WEBGL_debug_renderer_info');
 return {name,gpu:debug&&gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),peers,width,height,initial,
         fps:1000*times.length/times.reduce((a,b)=>a+b),p95:pct(times,.95),worst:Math.max(...times),
         js95:pct(renderMs,.95),triangles:pct(triangles,.5),instanceTriangles,failed,requested,gl:gl.getError()}
}"""

if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        p=b.new_page(viewport=dict(width=1440,height=850),device_scale_factor=2)
        errors=[]
        p.on('pageerror', lambda e:errors.append(str(e)))
        p.goto(url,wait_until='domcontentloaded')
        p.wait_for_function('window.campus?.loadedMs',timeout=90000)
        print('Start',p.evaluate('''()=>[campus.firstMs,campus.loadedMs,renderer.stats.downloaded]'''),flush=True)
        for name,n in [('gate',0),('lake',0),('room',5)]:
            if name=='lake':
                p.evaluate("""()=>{
                 campus.change('walk');
                 Object.assign(campus.state.player,{x:-400,y:-420,z:0,yaw:0});
                 campus.turn(0,campus.state.camera.pitch+.095)
                }""")
            if name=='room':
                p.keyboard.press('v')
            p.wait_for_timeout(700)
            p.wait_for_function("renderer.stats.requested===0",timeout=45000)
            result=p.evaluate(measure,dict(name=name,peers=n))
            print(json.dumps(result),flush=True)
            assert not result['failed'] and not result['gl'] and not errors,errors
            p.wait_for_timeout(350)
            p.screenshot(path=f'build/perf-{name}.jpg',quality=90)
        b.close()
