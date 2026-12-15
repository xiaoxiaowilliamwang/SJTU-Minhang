// npm install gltf-validator; node qa/check-glb.cjs
const fs=require("node:fs"),validator=require("gltf-validator");
(async()=>{
 const results=[];
 for(const file of ["gis/massing.glb","Assets.glb","SJTU-Main-Library.glb","SJTU-Third.glb","SJTU-Siyuan-Lake.glb",...fs.readdirSync("landmarks").filter(x=>x.endsWith(".glb")).sort().map(x=>"landmarks/"+x),...fs.readdirSync("glb").filter(x=>x.endsWith(".glb")).sort().map(x=>"glb/"+x)]){
 if(!fs.existsSync(file))continue;
 const r=await validator.validateBytes(new Uint8Array(fs.readFileSync(file)),{uri:file,maxIssues:0});
 const i=r.issues;
 const summary={file,validator:r.validatorVersion,errors:i.numErrors,warnings:i.numWarnings,info:i.numInfos,examples:i.messages.slice(0,2)};
 results.push(summary);
 if(i.numErrors||i.numWarnings)console.log(summary)
 }
 fs.writeFileSync('qa/glb.json',JSON.stringify(results,null,2));
 console.log(results.length,'files checked');
})();
