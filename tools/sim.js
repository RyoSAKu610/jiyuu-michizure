const {createCanvas,AT,save,load}=require('./env');
global.localStorage={_d:{'jiyuu-michizure-v1':JSON.stringify({cleared:[],best:{},total:0,diff:process.env.DIFF||'normal'})},getItem(k){return this._d[k]||null},setItem(k,v){this._d[k]=v}};
global.document={fonts:null,getElementById(){return null}};
global.window=global;
load('src/creatures.js','src/world.js','src/title.js','src/stages.js','src/story.js','src/game.js');
const G=GAME._test; const cv=createCanvas(1600,900); const ctx=cv.getContext('2d'); G.ctx=ctx;
const only = process.argv[2]!=null ? [+process.argv[2]] : [0,1,2,3,4,5,6,7];
(async()=>{
  let t0=Date.now(); await G.buildCommon(); console.log('common',Date.now()-t0,'ms');
  G.setMode('title'); G.renderTitle(); save(cv,'out/g_title.png');
  for (const i of only) {
    t0=Date.now(); await G.buildStage(i); console.log('stage',i,'build',Date.now()-t0,'ms');
    G.stageIdx=i; G.setMode('intro'); G.renderIntro(); if(i===1) save(cv,'out/g_intro1.png');
    G.startStage(i); const S=()=>G.S; const inp=G.input;
    let shots={}, t=0, dt=1/60, frames=0, maxMembers=0, rampUsed=0;
    const snapAt=[14, 30]; 
    while (G.mode==='play' && t<200) {
      const s=S(), L=s.L, st=s.st, vert=s.vert;
      // ---- bot ----
      inp.keys={}; inp.pdown=false;
      let tx = vert? 800 : 520, ty = vert? 640 : (st.band[0]+st.band[1])/2;
      const ahead = s.ents.filter(e=> (e.kind==='cage'||e.kind==='stray'||e.kind==='item') && (vert? (e.y < L.y+40 && e.y> -50) : (e.x > L.x-40 && e.x < 1500)));
      ahead.sort((a,b)=> Math.hypot(a.x-L.x,a.y-L.y)-Math.hypot(b.x-L.x,b.y-L.y));
      if (ahead[0]) { tx = vert? ahead[0].x : Math.min(1200, ahead[0].x); ty = vert? Math.max(st.bandY[0], ahead[0].y+40) : ahead[0].y; }
      for (const e of s.ents) { if ((e.kind==='obst' || e.kind==='padlock' || e.kind==='truck') && s.ramp<=0) { const need = e.power||3; if (1+s.members.length < need) { if (!vert && e.x > L.x && e.x - L.x < 380 && Math.abs(e.y-L.y)<90) ty = e.y > (st.band[0]+st.band[1])/2 ? st.band[0] : st.band[1]; if (vert && e.y < L.y && L.y - e.y < 380 && Math.abs(e.x-L.x)<240) tx = e.x > 800 ? st.band[0] : st.band[1]; } } }
      if (s.gate) { if (vert) { ty = 0; } else { tx = 1600; } }
      if (Math.abs(tx-L.x)>12) inp.keys[tx>L.x?'ArrowRight':'ArrowLeft']=true; if (Math.abs(ty-L.y)>12) inp.keys[ty>L.y?'ArrowDown':'ArrowUp']=true;
      if (s.gauge>=100 && (s.gate || s.members.length>4)) { inp.pressed.Space=true; rampUsed++; }
      G.update(dt); t+=dt; frames++;
      if (G.mode!=='play') break;
      maxMembers=Math.max(maxMembers,S().members.length);
      for (const sa of snapAt) if (!shots[sa] && t>=sa) { shots[sa]=1; G.renderPlay(); save(cv,`out/g_play${i}_${sa}.png`); }
      if (S().ramp>0 && !shots.ramp) { shots.ramp=1; G.renderPlay(); save(cv,`out/g_ramp${i}.png`); }
      if (S().gate && S().gate.stopped && !shots.gate) { shots.gate=1; G.renderPlay(); save(cv,`out/g_gate${i}.png`); }
    }
    const s=S(); console.log(`stage ${i} ${s.st.id}: t=${t.toFixed(1)}s mode=${G.mode} phase=${s.phase} members=${s.members.length} max=${maxMembers} freed=${s.freed} smashed=${s.smashed} trample=${s.trample} hearts=${s.hearts} lost=${s.lost} ramps=${rampUsed} dist=${Math.round(s.dist)}/${s.st.length} gate=${s.gate?Math.round(s.gate.hp):'-'}`);
    if (G.mode==='card') { G.renderCard(); save(cv,`out/g_card${i}.png`); }
  }
})().catch(e=>{console.error(e);process.exit(1)});
