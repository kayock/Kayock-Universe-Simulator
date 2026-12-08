(() => {
'use strict';
const roster=StellarCollision.bodies;
const sample=(key,property)=>roster[key][property];
const pair=(a,b,speed,offset)=>[sample(a,'mass'),sample(b,'mass'),speed,offset,sample(a,'radius'),sample(b,'radius')];
const flyby=(mass,key,distance)=>[mass,sample(key,'mass'),sample(key,'radius'),distance];
const modes = {
  collision:{name:'Collision estimate · illustrative', fields:[
    ['massA','Body A mass (solar masses)',.0001,150,'any'],['massB','Body B mass (solar masses)',.0001,150,'any'],
    ['speed','Relative speed at contact (km/s)',0,10000,'any'],['offset','Offset (0 = head-on, 1 = tangent)',0,1,'any'],
    ['radiusA','Body A radius (km)',10000,1e10,'any'],['radiusB','Body B radius (km)',10000,1e10,'any']],
    roster:[['Body A preset','massA','radiusA'],['Body B preset','massB','radiusB']],
    presets:[['Two small red dwarfs',[.1,.1,400,.15,69570,69570]],['Saturn vs. Jupiter',pair('saturn','jupiter',55,.15)],['Jupiter vs. red dwarf',pair('jupiter','red',630,.15)],['Red dwarf vs. supergiant',pair('red','supergiant',60,.15)],['Glancing hit',pair('red','red',600,.90)],['Fast head-on hit',pair('red','red',1500,0)]],
    evaluate:input=>StellarCollision.evaluate(input)},
  feeding:{name:'Settled star · approximate', fields:[
    ['mass','Starting star (solar masses)',.075,.60,.001],['gas','Hydrogen supplied (solar masses)',0,2,.001],
    ['retained','Gas retained (%)',0,100,1]],
    presets:[['Small meal',[.20,.05,80]],['Grow past red dwarf',[.42,.38,85]],['Reach Sun-like mass',[.50,.60,85]]],
    evaluate:input=>StellarFeeding.evaluate(input)},
  horizon:{name:'Schwarzschild model · nonrotating', fields:[
    ['mass','Mass (solar masses)',.000001,1e10,'any'],['radius','Compressed radius (km)',.000001,1e12,'any']],
    presets:[['10 Suns: outside',[10,50]],['10 Suns: inside',[10,25]],['Galactic center scale',[4.3e6,1e7]],['Jupiter: actual size',[sample('jupiter','mass'),sample('jupiter','radius')]],['Jupiter: ideal compression',[sample('jupiter','mass'),.002]]],
    evaluate:input=>StellarHorizon.evaluate(input)},
  encounter:{name:'Closest approach · tidal estimate', fields:[
    ['mass','Black hole mass (solar masses)',1,1e10,'any'],['bodyMass','Passing body mass (solar masses)',.000001,300,'any'],
    ['bodyRadius','Passing body radius (km)',1,2e9,'any'],['distance','Closest approach from center (km)',1,1e13,'any']],
    roster:[['Passing body preset','bodyMass','bodyRadius']],
    presets:[['Sun-like star torn apart',flyby(1e6,'sun',3e7)],['Same star, wide pass',flyby(1e6,'sun',2e8)],['Jupiter torn apart',flyby(1e5,'jupiter',2e7)],['Star sent into horizon',flyby(1e9,'sun',1e9)]],
    evaluate:input=>StellarEncounter.evaluate(input)},
  binary:{name:'Black hole inspiral · schematic',fields:[
    ['massA','Black hole A (solar masses)',1,1e10,'any'],['massB','Black hole B (solar masses)',1,1e10,'any']],
    presets:[['GW150914-like pair',[36,29]],['Equal stellar masses',[30,30]],['Supermassive binary',[1e7,1e7]]],
    evaluate:input=>StellarBinary.evaluate(input)}
};
const byId=id=>document.getElementById(id);
const mode=byId('mode'), form=byId('experiment'), objects=byId('objects');
let frame=0, cleanup=null;
const svg=(tag,attrs,parent=objects)=>{
  const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for (const [k,v] of Object.entries(attrs)) n.setAttribute(k,v);
  parent.append(n); return n;
};
const circle=(cx,cy,r,fill,extra={})=>svg('circle',{cx,cy,r,fill,...extra});
const ring=(x,y,r,c,alpha=.65)=>circle(x,y,r,'none',{stroke:c,opacity:alpha,'stroke-width':2});
const star=(x,y,r,c='#ff754f')=>{
  circle(x,y,r*1.36,c,{opacity:.12});
  circle(x,y,r,'url(#star-glow)',{style:'--star:'+c});
};
for(let i=0;i<126;i++){
  svg('circle',{cx:(i*89.77)%680,cy:(i*67.131)%280,r:i%13===0?1.35:.72,fill:'#a9cbf9',opacity:.2+(i%7)*.085},byId('field'));
}
function hole(x,y,r,disk=false) {
  if (disk) svg('ellipse',{cx:x,cy:y,rx:r*2.2,ry:r*.55,transform:'rotate(-14 '+x+' '+y+')',fill:'none',stroke:'#ff9a59','stroke-width':4,opacity:.9});
  circle(x,y,r,'#030407',{stroke:'#b7a6fc','stroke-width':2});
}
function body(x,y,r,mass,radius){
  const spec=Object.values(roster).find(b=>b.mass===mass&&b.radius===radius);
  if (spec && [roster.saturn,roster.jupiter].includes(spec)) {
    circle(x,y,r,spec.color,{stroke:'#f9dfae','stroke-width':1});
    for(const k of [-.45,0,.43]) svg('ellipse',{cx:x,cy:y+k*r,rx:r*.84,ry:r*.10,fill:'#593a44',opacity:.42});
    if(spec===roster.saturn) svg('ellipse',{cx:x,cy:y,rx:r*1.7,ry:r*.38,transform:'rotate(-18 '+x+' '+y+')',fill:'none',stroke:'#edcc99','stroke-width':3});
  } else star(x,y,r,spec?.color??'#e98e65');
}
function visualRadius(radius){return Math.max(12,Math.min(55,15+15*Math.log10(1+radius/70000)));}
function draw(kind, result, input, t) {
  objects.replaceChildren();
  const x=340,y=140,c=result.color;
  if(kind==='feeding'){
    for(let i=0;i<34&&input.gas>0;i++){
      const a=i*2.39996+t*2, dis=37+((i*17.3+160*(1-t))%154);
      circle(x+Math.cos(a)*dis*1.53,y+Math.sin(a)*dis*.64,1.2+i%3,'#88d3fc',{opacity:.28+(i%5)*.12});
    }
    star(x,y,34+Math.min(40,input.gas*input.retained*.53*t),c);
  } else if(kind==='horizon') {
    const ratio = result.radiusKm / result.horizonRadiusKm;
    const target = 33 * Math.max(.32, Math.min(3.1, 1 + Math.log10(ratio) * .9));
    const r = 106 + (target - 106) * t;
    ring(x,y,33,'#8fd5ff');
    if(result.outcome==='horizon' && r<=33.000001){
      svg('ellipse',{cx:x,cy:y,rx:78,ry:19,transform:'rotate(-13 340 140)',fill:'none',stroke:'#ff9a59','stroke-width':5,opacity:.8});
      circle(x,y,33,'#030407',{stroke:'#8fd5ff','stroke-width':2});
    } else {star(x,y,r,c);}
  } else if(kind==='encounter'){
    const tidal=result.outcome==='tidal', plunge=result.outcome==='plunge';
    hole(x,y,35,tidal&&t>.66);
    if(tidal&&t>.62){
      for(let i=0;i<65;i++){
        const f=(i/65+t*.7)%1, a=f*8, r=39+94*f;
        circle(x+Math.cos(a)*r*1.42,y+Math.sin(a)*r*.63,1+i%3,'#ffae6d',{opacity:.3+.6*(1-f)});
      }
    } else if(!plunge || t<.81){
      const sx=plunge?106+t*280:96+t*478;
      const sy=plunge?216-t*95:112-47*Math.sin(t*Math.PI);
      body(sx,sy,22,input.bodyMass,input.bodyRadius);
    }
  } else if(kind==='binary'){
    if(t<.75){
      const a=t*t*26, d=130*(1-t/.75)+20, q=input.massB/(input.massA+input.massB);
      hole(x+Math.cos(a)*d*q*2,y+Math.sin(a)*d*.48*q*2,18);
      hole(x-Math.cos(a)*d*(1-q)*2,y-Math.sin(a)*d*.48*(1-q)*2,18);
    } else {
      hole(x,y,29);
      for(let i=0;i<4;i++)ring(x,y,47+i*24+(t-.75)*130,c,.65-i*.10);
    }
  } else if(t<.62||result.outcome==='graze'){
    const pace=Math.min(t/.62,1), pass=result.outcome==='graze'&&t>.62?(t-.62)/.38*240:0;
    const ra=visualRadius(input.radiusA),rb=visualRadius(input.radiusB), threshold=(ra+rb)/2;
    const dx=195*(1-pace)+threshold*Math.sqrt(1-input.offset**2)-pass, dy=input.offset*threshold;
    body(x-dx,y+dy,ra,input.massA,input.radiusA);body(x+dx,y-dy,rb,input.massB,input.radiusB);
  } else {
    const after=(t-.62)/.38;
    ring(x,y,46+after*87,c,.7-after*.42);
    if(result.outcome==='merge') star(x,y,49-14*after,c);
    for(let i=0;i<(result.outcome==='merge'?12:30);i++){
      const a=i*2.39996,dis=30+after*(38+i*4.6);
      circle(x+Math.cos(a)*dis,y+Math.sin(a)*dis*.72,1.8+i%3,c,{opacity:.72});
    }
  }
}
function animate(kind, result, input, play) {
  cancelAnimationFrame(frame);
  if (!play || matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(kind,result,input,1); return; }
  const start=performance.now();
  function tick(now){
    const t=Math.min(1, Math.max(0,(now-start)/1500));
    draw(kind,result,input,t);
    if(t<1) frame=requestAnimationFrame(tick);
  }
  draw(kind,result,input,0);
  frame=requestAnimationFrame(tick);
}
function run(play) {
  const kind=mode.value, spec=modes[kind];
  const input=Object.fromEntries(spec.fields.map(([key])=>[key,byId('input-'+key).valueAsNumber]));
  const error=byId('error');
  try {
    const r=spec.evaluate(input);
    byId('label').textContent=spec.name;
    byId('headline').textContent=r.headline;
    byId('detail').textContent=r.detail;
    byId('metrics').replaceChildren(...r.metrics.map(([label,value])=>{
      const tile=document.createElement('div'), dt=document.createElement('dt'), dd=document.createElement('dd');
      dt.textContent=label; dd.textContent=value; tile.append(dt,dd);return tile;
    }));
    error.hidden=true;
    animate(kind,r,input,play);
  } catch(e) {error.textContent=e instanceof RangeError?e.message:'This experiment could not run. Reload the lab and try again.';error.hidden=false;}
}
function setup(){
  cancelAnimationFrame(frame);
  if(typeof cleanup==='function') cleanup();
  cleanup=null;
  const kind=mode.value, lens=kind==='lensing', binary=kind==='binary';
  const lensHost=byId('lensing-host'), chirpHost=byId('chirp-host');
  lensHost.replaceChildren(); chirpHost.replaceChildren();
  lensHost.hidden=!lens; chirpHost.hidden=!binary;
  byId('standard-stage').hidden=lens;
  form.hidden=lens; byId('presets').hidden=lens; byId('error').hidden=true;
  byId('experiment-grid').classList.toggle('lensing-layout',lens);
  if(lens){cleanup=StellarLensing.mount(lensHost);return;}
  const spec=modes[kind], inputs=byId('inputs'), presets=byId('presets');
  inputs.replaceChildren();presets.replaceChildren();
  const choices=[];
  for(const [title,massKey,radiusKey] of spec.roster??[]){
    const l=document.createElement('label'), select=document.createElement('select');
    select.id='pick-'+massKey;l.htmlFor=select.id;l.textContent=title;
    select.add(new Option('Custom values',''));
    for(const [id,b] of Object.entries(roster)) select.add(new Option(b.name,id));
    select.onchange=()=>{const b=roster[select.value];if(b){
      byId('input-'+massKey).value=b.mass; byId('input-'+radiusKey).value=b.radius;run(true);
    }};
    choices.push({select,massKey,radiusKey});inputs.append(l,select);
  }
  function syncChoices(){
    for(const {select,massKey,radiusKey} of choices){
      const m=byId('input-'+massKey).valueAsNumber,r=byId('input-'+radiusKey).valueAsNumber;
      select.value=Object.keys(roster).find(k=>roster[k].mass===m&&roster[k].radius===r)??'';
    }
  }
  for(const [key,title,min,max,step] of spec.fields){
    const l=document.createElement('label'), i=document.createElement('input');
    i.id='input-'+key;l.htmlFor=i.id;l.textContent=title;
    i.type='number';i.required=true;i.min=min;i.max=max;i.step=step;
    i.addEventListener('input',syncChoices);inputs.append(l,i);
  }
  const load=values=>{spec.fields.forEach(([key],n)=>{byId('input-'+key).value=values[n];});syncChoices();};
  for(const [label,values] of spec.presets){
    const b=document.createElement('button');
    b.type='button';b.textContent=label;
    b.onclick=()=>{load(values);run(true);};
    presets.append(b);
  }
  load(spec.presets[0][1]);run(false);
  if(binary){
    cleanup=StellarChirp.mount(chirpHost,()=>({
      massA:byId('input-massA').valueAsNumber,massB:byId('input-massB').valueAsNumber
    }));
  }
}
mode.addEventListener('change',setup);
for(const button of document.querySelectorAll('[data-lab-mode]')){
  button.addEventListener('click',()=>{
    mode.value=button.dataset.labMode;setup();mode.focus();
  });
}
window.addEventListener('pagehide',()=>{if(typeof cleanup==='function') cleanup();cleanup=null;});
window.addEventListener('pageshow',e=>{if(e.persisted)setup();});
form.addEventListener('submit',e=>{e.preventDefault();run(true);});
setup();
})();
