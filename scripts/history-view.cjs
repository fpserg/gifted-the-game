// Usage: node scripts/history-view.cjs <command> [args...]
// Runs a historical-preservation check on a temporary copy of this tree in which the rule changes approved
// by the Product Owner (scripts/approved-rule-deltas.json) are reverted. Baselines, pinned hashes and the
// checks themselves stay as they are: anything that differs from history beyond the listed text still fails.
// Every listed fragment must occur exactly once, otherwise this fails. New behaviour is covered by its own test.
const fs=require('fs'),os=require('os'),path=require('path'),{execFileSync,spawnSync}=require('child_process');
const root=path.resolve(__dirname,'..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'history-view-'));
let status=1;
try{
 execFileSync('git',['clone','--quiet','--no-checkout',root,tmp]);
 // The clone does not carry commits that are only in FETCH_HEAD (CI shallow fetches): share the object store.
 fs.writeFileSync(path.join(tmp,'.git/objects/info/alternates'),path.resolve(root,execFileSync('git',['rev-parse','--git-common-dir'],{cwd:root,encoding:'utf8'}).trim(),'objects')+'\n');
 const shallow=path.join(root,'.git/shallow');if(fs.existsSync(shallow))fs.copyFileSync(shallow,path.join(tmp,'.git/shallow'));
 execFileSync('git',['checkout','--quiet','HEAD'],{cwd:tmp});
 fs.cpSync(root,tmp,{recursive:true,filter:p=>path.basename(p)!=='.git'});
 const deltas=JSON.parse(fs.readFileSync(path.join(root,'scripts/approved-rule-deltas.json'),'utf8'));
 for(const [decision,files] of Object.entries(deltas).reverse())for(const [file,list] of Object.entries(files)){
  const p=path.join(tmp,file);let s=fs.readFileSync(p,'utf8');
  for(const [now,before] of list){const n=s.split(now).length-1;if(n!==1)throw Error(`${decision}: ${file}: approved fragment found ${n} times: ${now.slice(0,80)}`);s=s.replace(now,()=>before);}
  fs.writeFileSync(p,s);
 }
 const [cmd,...args]=process.argv.slice(2);
 status=spawnSync(cmd==='node'?process.execPath:cmd,args,{cwd:tmp,stdio:'inherit'}).status??1;
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
process.exitCode=status;
