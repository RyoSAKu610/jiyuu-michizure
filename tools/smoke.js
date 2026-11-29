const fs=require('fs'), vm=require('vm'); const {createCanvas, GlobalFonts}=require('@napi-rs/canvas');
GlobalFonts.registerFromPath(require('path').join(__dirname,'../fonts/KleeOne-SemiBold.ttf'),'Klee One'); fs.mkdirSync('out',{recursive:true});
const html=fs.readFileSync('dist/index.html','utf8'); const js=html.split('<script>')[1].split('</script>')[0];
const listeners={}; const el=(id)=>({id,hidden:true,style:{},dataset:{},addEventListener(t,f){(listeners[id+':'+t]=listeners[id+':'+t]||[]).push(f)},setPointerCapture(){},getBoundingClientRect(){return{left:0,top:0,width:1600,height:900}},querySelector(){return {src:'',href:''}}});
const real=createCanvas(1600,900); const cvEl=real; const fake=el('cv'); real.style={}; real.addEventListener=fake.addEventListener; real.setPointerCapture=()=>{}; real.getBoundingClientRect=fake.getBoundingClientRect;
const els={cv:cvEl, shot:el('shot')};
const sandbox={console,Math,Date,JSON,Promise,setTimeout,clearTimeout,performance:{now:()=>Date.now()},
 document:{createElement:()=>createCanvas(1,1),getElementById:id=>els[id],fonts:{load:()=>Promise.resolve()}},
 localStorage:{_d:{},getItem(k){return this._d[k]||null},setItem(k,v){this._d[k]=v}},
 addEventListener:(t,f)=>{(listeners['win:'+t]=listeners['win:'+t]||[]).push(f)},
 requestAnimationFrame:f=>setTimeout(()=>f(Date.now()),16)};
sandbox.window=sandbox;
// createElement must return canvas with width/height settable
sandbox.document.createElement=()=>{ const c=createCanvas(1,1); return c; };
vm.createContext(sandbox); vm.runInContext(js.replace('GAME.boot();','globalThis.GAME=GAME; GAME.boot();'), sandbox);
const key=code=>{ for(const f of listeners['win:keydown']||[]) f({code,preventDefault(){}}); for(const f of listeners['win:keyup']||[]) f({code}); };
const wait=ms=>new Promise(r=>setTimeout(r,ms)); const G=()=>sandbox.GAME._test;
(async()=>{
  for(let i=0;i<200 && G().mode!=='title';i++) await wait(100);
  console.log('mode after boot:',G().mode); await wait(1500);
  fs.writeFileSync('out/smoke_title.png', real.toBuffer('image/png'));
  key('Enter'); for(let i=0;i<100 && G().mode!=='story';i++) await wait(100); console.log('after start:',G().mode);
  await wait(400); fs.writeFileSync('out/smoke_story.png', real.toBuffer('image/png'));
  let n=0; while(G().mode==='story' && n<80){ key('Enter'); await wait(60); key('Enter'); await wait(60); n++; } console.log('after story:',G().mode,'presses',n);
  key('Enter'); await wait(300); console.log('after intro:',G().mode);
  for(let i=0;i<40;i++){ key(i%2?'ArrowUp':'ArrowRight'); await wait(100);} 
  fs.writeFileSync('out/smoke_play.png', real.toBuffer('image/png'));
  key('KeyP'); await wait(200); console.log('after P:',G().mode); key('Enter'); await wait(200); console.log('after resume:',G().mode);
  console.log('S members', G().S.members.length, 'dist', Math.round(G().S.dist));
  process.exit(0);
})();
