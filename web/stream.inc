 // Download immutable mesh bundles relative to the deployed project path.
 if(!window.DecompressionStream)throw Error('请升级浏览器后重试。');
 const waiting=new Map(),transfers=new Map();
 async function request(file){
  for(let attempt=0;;attempt++){
   const controller=new AbortController();
   const timeout=setTimeout(()=>controller.abort(),45000);
   try{
    const response=await fetch(file,{signal:controller.signal,cache:attempt?'reload':'default'});
    if(!response.ok)throw Error('HTTP '+response.status);
    return await response.arrayBuffer()
   }catch(err){
    if(attempt>=2)throw err;
    await new Promise(ok=>setTimeout(ok,500*(attempt+1)))
   }finally{clearTimeout(timeout)}
  }
 }
 function decode(t,bytes){
  if(!worker){
   inflate(bytes).then(buf=>finish(t.url,buf),()=>finish(t.url,null));return
  }
  waiting.set(t.url,bytes);
  worker.postMessage([t.url,bytes])
 }
 function finish(url,buf){
  const t=manifest.get(url);
  if(!t.loading)return;
  waiting.delete(url);active--;t.loading=false;
  if(!buf||buf.byteLength!==20*t.n){
   t.error=true;failed.push(url);console.warn('场景分块不可用',url);
  }else{
   t.gpu=upload(new Uint8Array(buf),t.inst);downloaded+=buf.byteLength;version++
  }
  pump()
 }
 let worker;
 try{
  const js=inflate.toString()+';onmessage=async({data:[url,s]})=>{try{let b=await inflate(s);postMessage([url,b],[b])}catch(e){postMessage([url,null])}}';
  const src=URL.createObjectURL(new Blob([js],{type:'text/javascript'}));
  worker=new Worker(src);URL.revokeObjectURL(src);
  worker.onmessage=e=>finish(...e.data);
  worker.onerror=()=>{
   worker?.terminate();worker=null;
   for(const [url,bytes] of waiting)decode(manifest.get(url),bytes)
  }
 }catch{worker=null}
 async function load(t){
  if(t.gpu||t.loading||t.error)return;
  t.loading=true;active++;
  try{
   const [file,offset,size]=window.MESH_FILES[t.url];
   if(!transfers.has(file))transfers.set(file,request(file).finally(()=>transfers.delete(file)));
   const data=await transfers.get(file);
   decode(t,new Uint8Array(data.slice(offset,offset+size)))
  }catch(err){
   console.warn(err);finish(t.url,null)
  }
 }
