const {createCanvas,AT,save,load}=require('./env');
load('src/creatures.js','src/world.js','src/title.js');
(async()=>{ const S=+(process.argv[2]||1); const c=createCanvas(1600*S,900*S),x=c.getContext('2d'); const t0=Date.now(); let last=t0;
await TITLE.render(x,S,async m=>{const n=Date.now(); console.log((n-last)+'ms', m); last=n;}); console.log('total',Date.now()-t0); save(c,'out/title'+(S>1?'_2x':'')+'.png');
if (S === 1) require('fs').writeFileSync('docs/title.jpg', c.toBuffer('image/jpeg', 86)); })();
