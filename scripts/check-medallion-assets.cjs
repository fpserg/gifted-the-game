// Run: node scripts/check-medallion-assets.cjs
// Verifies actual binary artwork, menu wiring and the PWA upgrade path.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

// #77 L1b: one blank approved medallion per action for every language (GD decision
// https://github.com/fpserg/gifted-the-game/issues/77#issuecomment-7289781282), prepared from the approved PNG
// sources by docs/l1b/prepare-medallions.py (transparency outside the circle, WebP); see docs/l1b/medallion-provenance.json.
// The L1b art has its own unique versioned URLs, named only by styles.css; the L1a files with the baked words stay
// byte-identical at their old URLs (the B0 DOM <img> and L1a pages still in caches), so generations never mix.
const APPROVED_WEBP={'menu-game-l1b.webp':'1d43b9fa173c7ad3f970c4bfa01aff115d07e5f86b3c7cfb0dc8cbd6c69fb115','menu-tutorial-l1b.webp':'f8db88bfb8c018859626abb3b4d140b04f93479eb94a61dc4086258d7b68ad88'};
const L1A_WEBP={'menu-game-v2.webp':'f154e0556349bef3ba05e991ef8335a8c357360a69241b5ab0d4a2badb7a9c4d','menu-tutorial-v2.webp':'3a4713a1674d37bd82abc15e3907110fbc01848d64eab0619e80824758d7e55b'};
const sha256=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
for(const [file,h] of Object.entries(L1A_WEBP))assert.equal(sha256(fs.readFileSync('assets/ui/'+file)),h,file+' must stay the L1a art at its L1a URL');
const provenance=JSON.parse(fs.readFileSync('docs/l1b/medallion-provenance.json','utf8'));
for(const file of ['menu-game-l1b.webp','menu-tutorial-l1b.webp']){
 const bytes=fs.readFileSync('assets/ui/'+file);
 const sha=sha256(bytes);
 assert.equal(sha,APPROVED_WEBP[file],file+' is not the prepared approved L1b medallion');
 assert.equal(provenance.files[file].output_sha256,sha,file+' provenance mismatch');
 assert.match(provenance.files[file].source_sha256,/^(66761d52d020344ae63de135b3b4c3d8ae2382af38c699556b2024a3f0b5c67c|84b3c37f6dbe6df5e8ee4fe607726ac5d1fcdd85c5a092374fe8b5b75aec4052)$/,file+' source is not an approved PNG');
 assert(bytes[20]&0x10,file+' must carry alpha (transparent outside the medallion)');
 assert(bytes.length>100000,file+' is unexpectedly small');
 assert.equal(bytes.toString('ascii',0,4),'RIFF',file+' is not binary RIFF');
 assert.equal(bytes.toString('ascii',8,12),'WEBP',file+' is not binary WebP');
 assert.equal(bytes.toString('ascii',12,16),'VP8X',file+' must be extended WebP');
 const width=1+bytes.readUIntLE(24,3);
 const height=1+bytes.readUIntLE(27,3);
 assert.equal(width,1254,file+' incorrect width');
 assert.equal(height,1254,file+' incorrect height');
}
const game=fs.readFileSync('game.js','utf8');
const css=fs.readFileSync('styles.css','utf8');
const html=fs.readFileSync('index.html','utf8');
const sw=fs.readFileSync('service-worker.js','utf8');
// Read the current application and service-worker declarations instead of
// pinning this regression test to a historical CSS or cache version.
// Evaluate the worker once: re-running its top-level const declarations in the
// same context would throw "Identifier 'CACHE_NAME' has already been declared".
const {shell,cacheName}=vm.runInNewContext(sw+'\n;({shell:APP_SHELL,cacheName:CACHE_NAME})',{self:{addEventListener(){}}});
assert(Array.isArray(shell) && /^game-of-gifts-v\d+-/.test(cacheName),'Invalid PWA shell/cache name');
const shellHas=path=>assert(shell.includes('./'+path),'Missing exact precache URL: '+path);
const htmlResources=[...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m=>m[1]);
for(const base of ['styles.css','tutorial.js','game.js']){
 const refs=htmlResources.filter(url=>url.startsWith(base+'?'));
 assert.equal(refs.length,1,'Expected one versioned HTML reference to '+base);
 assert(/^v=[A-Za-z0-9-]+$/.test(refs[0].split('?')[1]),'Missing/unsafe version token for '+base);
 shellHas(refs[0]);
}
for(const [id,file,label] of [
 ['splashPlay','menu-game-v2.webp','ИГРА'],
 ['firstBattle','menu-tutorial-v2.webp','ОБУЧЕНИЕ']
]){
 const button=game.match(new RegExp('<button class="menu-action" id="'+id+'"[^>]*>([\\s\\S]*?)<\\/button>'));
 assert(button,'Missing illustrated menu button '+id);
 assert(button[1].includes('<span class="menu-action-fallback">'+label+'</span>'),'Fallback label missing: '+id);
 const image=button[1].match(/<img src="([^"]+)"[^>]*>/);
 assert(image,'Missing menu image: '+id);
 const url=image[1];
 assert(url.startsWith('assets/ui/'+file+'?v='),'Unexpected menu art path/version: '+url);
 assert(!shell.includes('./'+url),'the hidden L1a image must not be precached by the L1b shell: '+url);
}
// L1b art: unique versioned URLs in styles.css, precached, existing, never the L1a file.
for(const [id,file] of [['splashPlay','menu-game-l1b.webp'],['firstBattle','menu-tutorial-l1b.webp']]){
 const m=css.match(new RegExp('#'+id+'\\{--menu-art:url\\("([^"]+)"\\);\\}'));
 assert(m,'Missing --menu-art for '+id);
 assert(m[1].startsWith('assets/ui/'+file+'?v=')&&/\?v=[A-Za-z0-9-]+$/.test(m[1]),'Unexpected L1b art URL: '+m[1]);
 shellHas(m[1]);
}
assert.match(css,/\.menu-action img\{display:none!important;\}/,'the L1a DOM image must never be shown by the L1b stylesheet');
assert(game.includes("getPropertyValue('--menu-art')")&&game.includes("btn.classList.toggle('art-ready',art.naturalWidth>0)"),'the art is shown only after the exact --menu-art file loaded');
// L1b: over the blank art the localized HTML label is visible, with one rule for both buttons and all languages.
assert.match(css,/\.menu-action\.art-ready \.menu-action-fallback,\.menu-action#firstBattle\.art-ready \.menu-action-fallback\{visibility:visible;[^}]*white-space:nowrap;[^}]*\}/);
assert.match(css,/\.menu-action\{container-type:inline-size;\}/);
assert(!/\.art-(loaded|ready) \.menu-action-fallback\s*\{\s*visibility:\s*hidden/.test(css),'the label must not be hidden over the art');
assert(!/\.art-loaded/.test(css),'the L1b stylesheet must not depend on the hidden L1a image (.art-loaded)');
assert.match(css,/\.menu-action\.art-ready,\.menu-action#firstBattle\.art-ready\{[^}]*border:0;[^}]*background:var\(--menu-art\) center\/contain no-repeat;\}/);
assert(game.includes("img.addEventListener('load',check)")&&game.includes("img.addEventListener('error',check)"));
assert(game.includes("$('splashPlay').onclick=heroPick"));
assert(game.includes("$('firstBattle').onclick=()=>Tutorial.intro()"));
assert(game.includes("$('menuBtn').disabled=G.phase!=='plan'"));
const handlers={};
let networkResponse={ok:false,status:503},cachedResponse={ok:true,source:'cache'};
const scope='https://example.test/gifted-the-game/';
const menuUrl=game.match(/<button class="menu-action" id="splashPlay"[^>]*>[\s\S]*?<img src="([^"]+)"/)[1];
const swSelf={location:{origin:'https://example.test'},registration:{scope},addEventListener:(type,fn)=>handlers[type]=fn};
const caches={match:async()=>cachedResponse,open:async()=>({put:async()=>{}})};
vm.runInNewContext(sw,{self:swSelf,caches,fetch:async()=>networkResponse,URL});
async function runFetch(){
 let promise;
 handlers.fetch({request:{method:'GET',mode:'same-origin',url:scope+menuUrl},respondWith:p=>{promise=p;}});
 assert(promise,'service worker did not handle request');
 return promise;
}
(async()=>{
 assert.strictEqual(await runFetch(),cachedResponse,'HTTP error should use cached art');
 cachedResponse=undefined;
 assert.strictEqual(await runFetch(),networkResponse,'HTTP error without cache must fail image load');
 networkResponse={ok:true,status:200,clone(){return this;}};
 cachedResponse={ok:true,source:'stale'};
 assert.strictEqual(await runFetch(),networkResponse,'online valid image should take priority');
 console.log('PASS: two approved L1b WebP medallions (pinned SHA-256, alpha, provenance), visible localized label, menu CSS/DOM wiring, HTML/SW version alignment, image load/fallback, HTTP fallback, SW network-first');
})().catch(e=>{console.error(e);process.exitCode=1;});
