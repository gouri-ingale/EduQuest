'use strict';

// ════════════════════════════════════════════
//  GAME STATE
// ════════════════════════════════════════════
const G = {
  name:'Engineer', diff:'easy', screen:'welcome',
  score:0, lives:3, level:1,
  hits:0, shots:0, hitsThisLevel:0,
  combo:0, timerSec:45, timerLeft:45,
  paused:false, q:null, raf:0, lastTs:0,
  puzzleQueue:[], usedIds:new Set(),
};
const HITS_PER_LEVEL = 5;

// ════════════════════════════════════════════
//  AUDIO
// ════════════════════════════════════════════
let actx=null;
const ac=()=>{if(!actx)actx=new(window.AudioContext||window.webkitAudioContext)();if(actx.state==='suspended')actx.resume();return actx;};
const tone=(f,t,d,v=0.22)=>{try{const c=ac(),o=c.createOscillator(),g=c.createGain();o.connect(g);g.connect(c.destination);o.frequency.value=f;o.type=t;g.gain.setValueAtTime(v,c.currentTime);g.gain.exponentialRampToValueAtTime(0.001,c.currentTime+d);o.start();o.stop(c.currentTime+d);}catch(_){}};
const sfx={
  drop:    ()=>{tone(440,'sine',.05,.18);setTimeout(()=>tone(660,'sine',.04,.15),40);},
  correct: ()=>{[523,659,784,1047].forEach((f,i)=>setTimeout(()=>tone(f,'sine',.14,.24),i*70));},
  wrong:   ()=>{tone(180,'sawtooth',.25,.26);},
  lvlup:   ()=>{[523,659,784,1047,1319].forEach((f,i)=>setTimeout(()=>tone(f,'sine',.18,.28),i*80));},
  over:    ()=>{[440,370,310,250].forEach((f,i)=>setTimeout(()=>tone(f,'triangle',.22,.28),i*120));},
  tick:    ()=>{tone(800,'sine',.04,.08);},
};

// ════════════════════════════════════════════
//  HELPERS
// ════════════════════════════════════════════
const rand=(a,b)=>Math.floor(Math.random()*(b-a+1))+a;
const shuffle=a=>{const r=[...a];for(let i=r.length-1;i>0;i--){const j=rand(0,i);[r[i],r[j]]=[r[j],r[i]];}return r;};

// ════════════════════════════════════════════
//  SVG CIRCUIT DRAWING
// ════════════════════════════════════════════
const WC='#00bb55'; // wire color
const GF='#081422'; // gate fill
const GS='#00e5ff'; // gate stroke
const SW=2.5;       // stroke width

function glowDefs(){
  return `<defs>
  <filter id="wg" x="-30%" y="-30%" width="160%" height="160%">
    <feGaussianBlur stdDeviation="1.8" result="b"/>
    <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>
  <filter id="gg" x="-40%" y="-40%" width="180%" height="180%">
    <feGaussianBlur stdDeviation="3" result="b"/>
    <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>
  <marker id="dot" markerWidth="6" markerHeight="6" refX="3" refY="3">
    <circle cx="3" cy="3" r="2.5" fill="${WC}"/>
  </marker>
</defs>`;
}

function W(x1,y1,x2,y2){
  // Elbow wire: horizontal then vertical then horizontal
  if(Math.abs(y1-y2)<1.5)
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${WC}" stroke-width="2.5" stroke-linecap="round" filter="url(#wg)"/>`;
  const mid=Math.round((x1+x2)/2);
  return `<path d="M${x1},${y1} H${mid} V${y2} H${x2}" fill="none" stroke="${WC}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" filter="url(#wg)"/>`;
}

function inLbl(x,y,n,showDot=true){
  const dot=showDot?`<circle cx="${x+20}" cy="${y}" r="3.5" fill="${WC}"/>`:'';
  return `<text x="${x}" y="${y}" dominant-baseline="middle" fill="${GS}" font-size="14" font-weight="700" font-family="Fira Code,monospace">${n}</text>${dot}`;
}
function outLbl(x,y,n){
  return `<circle cx="${x-8}" cy="${y}" r="3.5" fill="${WC}"/>
  <text x="${x+2}" y="${y}" dominant-baseline="middle" fill="${GS}" font-size="14" font-weight="700" font-family="Fira Code,monospace">${n}</text>`;
}

// Draw a logic gate SVG snippet; returns { svg, in1:[x,y], in2:[x,y]|null, out:[x,y] }
function gateShape(type,cx,cy,highlight=false){
  const hs=highlight?GS:'#00e5ff';
  const fill=highlight?'#0d2e44':GF;
  const hw=32,hh=25;
  let body='',bubble='',extra='';
  let in1=[cx-hw,cy-10],in2=[cx-hw,cy+10],out=[cx+hh,cy];

  switch(type){
    case 'AND':
      body=`<path d="M${cx-hw},${cy-hh} L${cx},${cy-hh} A${hh},${hh} 0 0 1 ${cx},${cy+hh} L${cx-hw},${cy+hh} Z" fill="${fill}" stroke="${hs}" stroke-width="${SW}" filter="url(#gg)"/>`;
      out=[cx+hh,cy]; break;
    case 'OR':
      body=`<path d="M${cx-hw},${cy-hh} Q${cx-8},${cy-hh} ${cx+hh},${cy} Q${cx-8},${cy+hh} ${cx-hw},${cy+hh} Q${cx-hw+14},${cy} ${cx-hw},${cy-hh} Z" fill="${fill}" stroke="${hs}" stroke-width="${SW}" filter="url(#gg)"/>`;
      in1=[cx-hw+4,cy-10];in2=[cx-hw+4,cy+10];out=[cx+hh,cy]; break;
    case 'NOT':
      body=`<path d="M${cx-hw+4},${cy-hh+4} L${cx-hw+4},${cy+hh-4} L${cx+hh-4},${cy} Z" fill="${fill}" stroke="${hs}" stroke-width="${SW}" filter="url(#gg)"/>`;
      bubble=`<circle cx="${cx+hh+4}" cy="${cy}" r="7" fill="${fill}" stroke="${hs}" stroke-width="${SW}"/>`;
      in1=[cx-hw+4,cy];in2=null;out=[cx+hh+11,cy]; break;
    case 'NAND':
      body=`<path d="M${cx-hw},${cy-hh} L${cx},${cy-hh} A${hh},${hh} 0 0 1 ${cx},${cy+hh} L${cx-hw},${cy+hh} Z" fill="${fill}" stroke="${hs}" stroke-width="${SW}" filter="url(#gg)"/>`;
      bubble=`<circle cx="${cx+hh+8}" cy="${cy}" r="7" fill="${fill}" stroke="${hs}" stroke-width="${SW}"/>`;
      out=[cx+hh+15,cy]; break;
    case 'NOR':
      body=`<path d="M${cx-hw},${cy-hh} Q${cx-8},${cy-hh} ${cx+hh},${cy} Q${cx-8},${cy+hh} ${cx-hw},${cy+hh} Q${cx-hw+14},${cy} ${cx-hw},${cy-hh} Z" fill="${fill}" stroke="${hs}" stroke-width="${SW}" filter="url(#gg)"/>`;
      bubble=`<circle cx="${cx+hh+8}" cy="${cy}" r="7" fill="${fill}" stroke="${hs}" stroke-width="${SW}"/>`;
      in1=[cx-hw+4,cy-10];in2=[cx-hw+4,cy+10];out=[cx+hh+15,cy]; break;
    case 'XOR':
      body=`<path d="M${cx-hw},${cy-hh} Q${cx-8},${cy-hh} ${cx+hh},${cy} Q${cx-8},${cy+hh} ${cx-hw},${cy+hh} Q${cx-hw+14},${cy} ${cx-hw},${cy-hh} Z" fill="${fill}" stroke="${hs}" stroke-width="${SW}" filter="url(#gg)"/>`;
      extra=`<path d="M${cx-hw-9},${cy-hh} Q${cx-hw+5},${cy} ${cx-hw-9},${cy+hh}" fill="none" stroke="${hs}" stroke-width="${SW}"/>`;
      in1=[cx-hw+4,cy-10];in2=[cx-hw+4,cy+10];out=[cx+hh,cy]; break;
    case 'XNOR':
      body=`<path d="M${cx-hw},${cy-hh} Q${cx-8},${cy-hh} ${cx+hh},${cy} Q${cx-8},${cy+hh} ${cx-hw},${cy+hh} Q${cx-hw+14},${cy} ${cx-hw},${cy-hh} Z" fill="${fill}" stroke="${hs}" stroke-width="${SW}" filter="url(#gg)"/>`;
      extra=`<path d="M${cx-hw-9},${cy-hh} Q${cx-hw+5},${cy} ${cx-hw-9},${cy+hh}" fill="none" stroke="${hs}" stroke-width="${SW}"/>`;
      bubble=`<circle cx="${cx+hh+8}" cy="${cy}" r="7" fill="${fill}" stroke="${hs}" stroke-width="${SW}"/>`;
      in1=[cx-hw+4,cy-10];in2=[cx-hw+4,cy+10];out=[cx+hh+15,cy]; break;
    case 'BUFFER':
      body=`<path d="M${cx-hw},${cy-hh+4} L${cx-hw},${cy+hh-4} L${cx+hh},${cy} Z" fill="${fill}" stroke="${hs}" stroke-width="${SW}" filter="url(#gg)"/>`;
      in1=[cx-hw,cy];in2=null;out=[cx+hh,cy]; break;
  }
  const lbl=`<text x="${cx}" y="${cy+1}" text-anchor="middle" dominant-baseline="middle" fill="#fff" font-size="9" font-family="Fira Code,monospace" font-weight="700">${type}</text>`;
  return {svg:body+extra+bubble+lbl, in1, in2, out};
}

// Layout builders — each returns SVG string and drop zone position info
// DZ = drop zone placement {left%, top%, width%, height%}

function layoutSINGLE2(placed){
  const GX=260,GY=100;
  let s=glowDefs();
  s+=inLbl(14,82,'A'); s+=inLbl(14,118,'B');
  if(placed){
    const g=gateShape(placed,GX,GY,true);
    s+=W(36,82,g.in1[0]-2,g.in1[1]);
    s+=W(36,118,g.in2[0]-2,g.in2[1]);
    s+=g.svg;
    s+=W(g.out[0]+2,g.out[1],475,100);
  } else {
    s+=W(36,82,218,88); s+=W(36,118,218,112);
    s+=W(302,100,475,100);
  }
  s+=outLbl(477,100,'Q');
  return {svg:s, dz:{left:'42%',top:'35%',width:'16%',height:'30%'}};
}
function layoutSINGLE1(placed){
  const GX=260,GY=100;
  let s=glowDefs();
  s+=inLbl(14,100,'A');
  if(placed){
    const g=gateShape(placed,GX,GY,true);
    s+=W(36,100,g.in1[0]-2,g.in1[1]);
    s+=g.svg;
    s+=W(g.out[0]+2,g.out[1],475,100);
  } else {
    s+=W(36,100,218,100);
    s+=W(302,100,475,100);
  }
  s+=outLbl(477,100,'Q');
  return {svg:s, dz:{left:'42%',top:'35%',width:'16%',height:'30%'}};
}
function layoutSERIES2(puzzle,placed){
  const G1X=165,G1Y=100,G2X=365,G2Y=100;
  let s=glowDefs();
  s+=inLbl(14,82,'A'); s+=inLbl(14,118,'B');
  const g1=gateShape(puzzle.knownL,G1X,G1Y);
  s+=W(36,82,g1.in1[0]-2,g1.in1[1]);
  if(g1.in2)s+=W(36,118,g1.in2[0]-2,g1.in2[1]);
  s+=g1.svg;
  const g1outX=g1.out[0]+2;
  if(placed){
    const g2=gateShape(placed,G2X,G2Y,true);
    s+=W(g1outX,G1Y,g2.in1[0]-2,g2.in1[1]);
    if(g2.in2) s+=W(g1outX,G1Y,g2.in2[0]-2,g2.in2[1]); // same wire split (visual only)
    s+=g2.svg;
    s+=W(g2.out[0]+2,g2.out[1],475,100);
  } else {
    s+=W(g1outX,G1Y,322,G2Y);
    s+=W(408,G2Y,475,G2Y);
  }
  s+=outLbl(477,100,'Q');
  return {svg:s, dz:{left:'62%',top:'35%',width:'15%',height:'30%'}};
}
function layoutSPLIT2(puzzle,placed){
  const NOT_X=145,NOT_Y=75,G2X=340,G2Y=100;
  let s=glowDefs();
  s+=inLbl(14,72,'A'); s+=inLbl(14,128,'B');
  const notG=gateShape(puzzle.knownTop||'NOT',NOT_X,NOT_Y);
  s+=W(36,72,notG.in1[0]-2,NOT_Y); s+=notG.svg;
  const notOut=notG.out[0]+2;
  if(placed){
    const g2=gateShape(placed,G2X,G2Y,true);
    s+=W(notOut,NOT_Y,g2.in1[0]-2,g2.in1[1]);
    if(g2.in2)s+=W(36,128,g2.in2[0]-2,g2.in2[1]);
    s+=g2.svg;
    s+=W(g2.out[0]+2,g2.out[1],475,100);
  } else {
    s+=W(notOut,NOT_Y,297,90); s+=W(36,128,297,110); s+=W(383,G2Y,475,G2Y);
  }
  s+=outLbl(477,100,'Q');
  return {svg:s, dz:{left:'57%',top:'33%',width:'15%',height:'34%'}};
}
function layoutDEMORGAN(puzzle,placed){
  const N1X=140,N1Y=70,N2X=140,N2Y=130,G3X=340,G3Y=100;
  let s=glowDefs();
  s+=inLbl(14,70,'A'); s+=inLbl(14,130,'B');
  const n1=gateShape('NOT',N1X,N1Y);
  const n2=gateShape('NOT',N2X,N2Y);
  s+=W(36,70,n1.in1[0]-2,N1Y); s+=n1.svg;
  s+=W(36,130,n2.in1[0]-2,N2Y); s+=n2.svg;
  if(placed){
    const g3=gateShape(placed,G3X,G3Y,true);
    s+=W(n1.out[0]+2,N1Y,g3.in1[0]-2,g3.in1[1]);
    if(g3.in2)s+=W(n2.out[0]+2,N2Y,g3.in2[0]-2,g3.in2[1]);
    s+=g3.svg;
    s+=W(g3.out[0]+2,g3.out[1],475,100);
  } else {
    s+=W(n1.out[0]+2,N1Y,297,90); s+=W(n2.out[0]+2,N2Y,297,110); s+=W(383,G3Y,475,G3Y);
  }
  s+=outLbl(477,100,'Q');
  return {svg:s, dz:{left:'57%',top:'33%',width:'15%',height:'34%'}};
}
function layoutFANOUT(puzzle,placed){
  // A,B → G1; A,G1out → G2(?)
  const G1X=175,G1Y=115,G2X=355,G2Y=82;
  let s=glowDefs();
  s+=inLbl(14,65,'A'); s+=inLbl(14,120,'B');
  const g1=gateShape(puzzle.knownL,G1X,G1Y);
  // A branches: one to G1 input1, one down to G2 input1
  s+=W(36,65,g1.in1[0]-2,g1.in1[1]);
  if(g1.in2)s+=W(36,120,g1.in2[0]-2,g1.in2[1]);
  s+=g1.svg;
  // Fanout: A also goes right to G2 input1
  s+=W(36,65,36,G2Y); s+=W(36,G2Y,G2X-34,G2Y-10);
  // G1 output to G2 input2
  const g1o=g1.out[0]+2;
  if(placed){
    const g2=gateShape(placed,G2X,G2Y,true);
    s+=W(g1o,G1Y,g2.in2?g2.in2[0]-2:g2.in1[0]-2, g2.in2?g2.in2[1]:g2.in1[1]);
    s+=g2.svg;
    s+=W(g2.out[0]+2,g2.out[1],475,82);
  } else {
    s+=W(g1o,G1Y,312,G2Y+10); s+=W(398,G2Y,475,G2Y);
  }
  s+=outLbl(477,82,'Q');
  return {svg:s, dz:{left:'60%',top:'22%',width:'15%',height:'31%'}};
}
function layoutDUAL(puzzle,placed){
  const G1X=170,G1Y=65,G2X=170,G2Y=135,G3X=355,G3Y=100;
  let s=glowDefs();
  // Inputs fan to both G1 and G2
  s+=inLbl(14,65,'A'); s+=inLbl(14,115,'B');
  const g1=gateShape(puzzle.knownTop,G1X,G1Y);
  const g2=gateShape(puzzle.knownBot,G2X,G2Y);
  // A → G1 in1, A → G2 in1
  s+=W(36,65,g1.in1[0]-2,g1.in1[1]);
  s+=W(36,65,36,G2Y-10); s+=W(36,G2Y-10,g2.in1[0]-2,g2.in1[1]);
  // B → G1 in2, B → G2 in2
  s+=W(36,115,36,g1.in2[1]); s+=W(36,g1.in2[1],g1.in2[0]-2,g1.in2[1]);
  if(g2.in2)s+=W(36,115,g2.in2[0]-2,g2.in2[1]);
  s+=g1.svg; s+=g2.svg;
  if(placed){
    const g3=gateShape(placed,G3X,G3Y,true);
    s+=W(g1.out[0]+2,G1Y,g3.in1[0]-2,g3.in1[1]);
    if(g3.in2)s+=W(g2.out[0]+2,G2Y,g3.in2[0]-2,g3.in2[1]);
    s+=g3.svg;
    s+=W(g3.out[0]+2,g3.out[1],475,100);
  } else {
    s+=W(g1.out[0]+2,G1Y,312,90); s+=W(g2.out[0]+2,G2Y,312,110); s+=W(398,G3Y,475,G3Y);
  }
  s+=outLbl(477,100,'Q');
  return {svg:s, dz:{left:'60%',top:'33%',width:'15%',height:'34%'}};
}

function renderCircuit(puzzle,placed=null){
  const svg=document.getElementById('circuit-svg');
  const dz=document.getElementById('drop-zone');
  let result;
  switch(puzzle.layout){
    case 'SINGLE2':  result=layoutSINGLE2(placed); break;
    case 'SINGLE1':  result=layoutSINGLE1(placed); break;
    case 'SERIES2':  result=layoutSERIES2(puzzle,placed); break;
    case 'SPLIT2':   result=layoutSPLIT2(puzzle,placed); break;
    case 'DEMORGAN': result=layoutDEMORGAN(puzzle,placed); break;
    case 'FANOUT':   result=layoutFANOUT(puzzle,placed); break;
    case 'DUAL':     result=layoutDUAL(puzzle,placed); break;
    default:         result=layoutSINGLE2(placed);
  }
  svg.innerHTML=result.svg;
  if(!placed){
    Object.assign(dz.style,result.dz);
    dz.style.display='flex';
  } else {
    dz.style.display='none';
  }
}

// ════════════════════════════════════════════
//  PUZZLE DEFINITIONS
// ════════════════════════════════════════════
const PUZZLES = {
// LEVEL 1 — basic single-gate identification
  lv1:[
  {id:'e_and', layout:'SINGLE2', answer:'AND', topic:'LEVEL 1',
   q:'Study the truth table. Which gate fits this single-output circuit?',
   tt:[{A:0,B:0,Q:0},{A:0,B:1,Q:0},{A:1,B:0,Q:0},{A:1,B:1,Q:1}],
   opts:['AND','OR','NAND','NOR','XOR','XNOR']},
  {id:'e_or', layout:'SINGLE2', answer:'OR', topic:'LEVEL 1',
   q:'Study the truth table. Which gate produces this output pattern?',
   tt:[{A:0,B:0,Q:0},{A:0,B:1,Q:1},{A:1,B:0,Q:1},{A:1,B:1,Q:1}],
   opts:['AND','OR','NAND','NOR','XOR','XNOR']},
  {id:'e_nand', layout:'SINGLE2', answer:'NAND', topic:'LEVEL 1',
   q:'Study the truth table. Q is 0 only when both A and B are 1.',
   tt:[{A:0,B:0,Q:1},{A:0,B:1,Q:1},{A:1,B:0,Q:1},{A:1,B:1,Q:0}],
   opts:['AND','OR','NAND','NOR','XOR','XNOR']},
  {id:'e_nor', layout:'SINGLE2', answer:'NOR', topic:'LEVEL 1',
   q:'Study the truth table. Q is 1 only when both inputs are 0.',
   tt:[{A:0,B:0,Q:1},{A:0,B:1,Q:0},{A:1,B:0,Q:0},{A:1,B:1,Q:0}],
   opts:['AND','OR','NAND','NOR','XOR','XNOR']},
  {id:'e_xor', layout:'SINGLE2', answer:'XOR', topic:'LEVEL 1',
   q:'Study the truth table. Q is 1 only when inputs differ.',
   tt:[{A:0,B:0,Q:0},{A:0,B:1,Q:1},{A:1,B:0,Q:1},{A:1,B:1,Q:0}],
   opts:['AND','OR','NAND','NOR','XOR','XNOR']},
  {id:'e_xnor', layout:'SINGLE2', answer:'XNOR', topic:'LEVEL 1',
   q:'Study the truth table. Q is 1 only when both inputs match.',
   tt:[{A:0,B:0,Q:1},{A:0,B:1,Q:0},{A:1,B:0,Q:0},{A:1,B:1,Q:1}],
   opts:['AND','OR','NAND','NOR','XOR','XNOR']},
  {id:'e_not', layout:'SINGLE1', answer:'NOT', topic:'LEVEL 1',
   q:'Single-input gate. Output is always the inverse of the input.',
   tt:[{A:0,Q:1},{A:1,Q:0}],
   opts:['NOT','AND','OR','NAND','BUFFER','XOR']},
],
// LEVEL 2 — mixed multi-gate circuits
  lv2:[
  {id:'m_and_not', layout:'SERIES2', knownL:'AND', answer:'NOT', topic:'LEVEL 2',
   q:'AND output feeds into the missing gate. Match the final truth table.',
   tt:[{A:0,B:0,Q:1},{A:0,B:1,Q:1},{A:1,B:0,Q:1},{A:1,B:1,Q:0}],
   opts:['NOT','OR','XOR','BUFFER']},
  {id:'m_or_not', layout:'SERIES2', knownL:'OR', answer:'NOT', topic:'LEVEL 2',
   q:'OR output feeds into the missing gate. Match the final truth table.',
   tt:[{A:0,B:0,Q:1},{A:0,B:1,Q:0},{A:1,B:0,Q:0},{A:1,B:1,Q:0}],
   opts:['NOT','AND','NAND','BUFFER']},
  {id:'m_xor_not', layout:'SERIES2', knownL:'XOR', answer:'NOT', topic:'LEVEL 2',
   q:'XOR output feeds into the missing gate. Match the final truth table.',
   tt:[{A:0,B:0,Q:1},{A:0,B:1,Q:0},{A:1,B:0,Q:0},{A:1,B:1,Q:1}],
   opts:['NOT','AND','OR','NOR']},
  {id:'m_nand_not', layout:'SERIES2', knownL:'NAND', answer:'NOT', topic:'LEVEL 2',
   q:'NAND output feeds into the missing gate. Double negation restores AND.',
   tt:[{A:0,B:0,Q:0},{A:0,B:1,Q:0},{A:1,B:0,Q:0},{A:1,B:1,Q:1}],
   opts:['NOT','OR','NOR','XOR']},
  {id:'m_split_and', layout:'SPLIT2', knownTop:'NOT', answer:'AND', topic:'LEVEL 2',
   q:'A is inverted by the top path. Which gate combines NOT(A) and B?',
   tt:[{A:0,B:0,Q:0},{A:0,B:1,Q:1},{A:1,B:0,Q:0},{A:1,B:1,Q:0}],
   opts:['AND','OR','NAND','NOR']},
  {id:'m_split_or', layout:'SPLIT2', knownTop:'NOT', answer:'OR', topic:'LEVEL 2',
   q:'A is inverted by the top path. Which gate combines NOT(A) and B?',
   tt:[{A:0,B:0,Q:1},{A:0,B:1,Q:1},{A:1,B:0,Q:0},{A:1,B:1,Q:1}],
   opts:['AND','OR','XOR','XNOR']},
  {id:'h_xor_and', layout:'FANOUT', knownL:'XOR', answer:'AND', topic:'LEVEL 2',
   q:'A fans out to both gates. XOR feeds the second input of the missing gate.',
   tt:[{A:0,B:0,Q:0},{A:0,B:1,Q:0},{A:1,B:0,Q:1},{A:1,B:1,Q:0}],
   opts:['AND','OR','NAND','XOR']},
  {id:'h_and_xor', layout:'FANOUT', knownL:'AND', answer:'XOR', topic:'LEVEL 2',
   q:'A fans out to both gates. AND output feeds the second input of the missing gate.',
   tt:[{A:0,B:0,Q:0},{A:0,B:1,Q:0},{A:1,B:0,Q:1},{A:1,B:1,Q:0}],
   opts:['XOR','OR','AND','NAND']},
  {id:'h_demorgan_or', layout:'DEMORGAN', answer:'OR', topic:'LEVEL 2',
   q:"Both A and B are individually inverted. Which gate combines NOT(A) and NOT(B)?",
   tt:[{A:0,B:0,Q:1},{A:0,B:1,Q:1},{A:1,B:0,Q:1},{A:1,B:1,Q:0}],
   opts:['OR','AND','XOR','NAND']},
  {id:'h_demorgan_and', layout:'DEMORGAN', answer:'AND', topic:'LEVEL 2',
   q:"Both A and B are individually inverted. Which gate combines NOT(A) and NOT(B)?",
   tt:[{A:0,B:0,Q:1},{A:0,B:1,Q:0},{A:1,B:0,Q:0},{A:1,B:1,Q:0}],
   opts:['AND','OR','NOR','XNOR']},
  {id:'h_dual_xnor', layout:'DUAL', knownTop:'AND', knownBot:'OR', answer:'XNOR', topic:'LEVEL 2',
   q:'A,B split into two paths (AND and OR). Which gate merges both outputs?',
   tt:[{A:0,B:0,Q:1},{A:0,B:1,Q:0},{A:1,B:0,Q:0},{A:1,B:1,Q:1}],
   opts:['XNOR','XOR','AND','NOR']},
],
};

// ════════════════════════════════════════════
//  TRUTH TABLE
// ════════════════════════════════════════════
function renderTruthTable(puzzle){
  const tbl=document.getElementById('truth-table');
  const tt=puzzle.tt;
  if(!tt||!tt.length){tbl.innerHTML='';return;}
  const cols=Object.keys(tt[0]);
  const lastCol=cols[cols.length-1];
  let html='<thead><tr>';
  cols.forEach(c=>{
    html+=`<th class="${c===lastCol?'out-col':''}">${c}</th>`;
  });
  html+='</tr></thead><tbody>';
  tt.forEach(row=>{
    html+='<tr>';
    cols.forEach(c=>{
      const v=row[c];
      const isOut=c===lastCol;
      let cls=isOut?(v?'out-1':'out-0'):(v?'val-1':'val-0');
      if(isOut)cls+=' out-col';
      html+=`<td class="${cls}">${v}</td>`;
    });
    html+='</tr>';
  });
  html+='</tbody>';
  tbl.innerHTML=html;
  document.getElementById('tt-note').textContent=puzzle.q||'';
}

// ════════════════════════════════════════════
//  GATE OPTION CARDS
// ════════════════════════════════════════════
function makeGateSVG(type){
  const cx=36,cy=26;
  const g=gateShape(type,cx,cy);
  return `<svg viewBox="0 0 72 52" width="72" height="52" xmlns="http://www.w3.org/2000/svg">
    <defs><filter id="gg2" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="2.5" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter></defs>
    ${g.svg}
  </svg>`;
}

function renderGateOptions(opts){
  const el=document.getElementById('gate-options');
  el.innerHTML=shuffle([...opts]).map(g=>`
    <div class="gate-card" draggable="true" data-gate="${g}">
      ${makeGateSVG(g)}
      <span class="gate-name">${g}</span>
    </div>
  `).join('');

  // Drag events
  el.querySelectorAll('.gate-card').forEach(card=>{
    card.addEventListener('dragstart',e=>{
      e.dataTransfer.setData('text/plain',card.dataset.gate);
      e.dataTransfer.effectAllowed='move';
      card.classList.add('dragging');
      sfx.drop();
    });
    card.addEventListener('dragend',()=>card.classList.remove('dragging'));
    // Touch fallback — tap to select then tap drop zone
    card.addEventListener('click',()=>{
      if(G.paused||G.screen!=='game') return;
      el.querySelectorAll('.gate-card').forEach(c=>c.style.outline='');
      card.style.outline='2px solid var(--gold)';
      G._tapSelected=card.dataset.gate;
    });
  });
}

// ════════════════════════════════════════════
//  DROP ZONE
// ════════════════════════════════════════════
function initDropZone(){
  const dz=document.getElementById('drop-zone');
  dz.addEventListener('dragover',e=>{e.preventDefault();dz.classList.add('drag-over');});
  dz.addEventListener('dragleave',()=>dz.classList.remove('drag-over'));
  dz.addEventListener('drop',e=>{
    e.preventDefault();
    dz.classList.remove('drag-over');
    const gateType=e.dataTransfer.getData('text/plain');
    if(gateType) handleDrop(gateType);
  });
  // Tap-to-place fallback
  dz.addEventListener('click',()=>{
    if(G._tapSelected) handleDrop(G._tapSelected);
  });
}

function handleDrop(gateType){
  if(G.paused||!G.q||G.screen!=='game') return;
  G.shots++;
  const correct=gateType===G.q.answer;

  if(correct){
    G.hits++; G.hitsThisLevel++; G.combo++;
    const dm=G.level>=2?2:1;
    const pts=Math.round((100+G.timerLeft*4)*dm*(1+Math.min(G.combo-1,5)*0.2));
    G.score+=pts;
    sfx.correct();
    flashScreen('good');
    setFeedback(`✓ Correct! +${pts} pts`, true);
    renderCircuit(G.q, gateType);
    const dz=document.getElementById('drop-zone');
    dz.classList.add('correct-placed');
    updateHUD();
    G.paused=true;
    setTimeout(()=>{G.paused=false;nextQuestion();},1300);
  } else {
    G.combo=0; updateHUD();
    sfx.wrong();
    flashScreen('bad');
    shakeEl(document.getElementById('main-area'));
    setFeedback(`✗ Wrong — that's ${gateType}`, false);
    loseLife();
  }
}

// ════════════════════════════════════════════
//  TIMER
// ════════════════════════════════════════════
function startTimer(){
  if(G.raf) cancelAnimationFrame(G.raf);
  G.lastTs=performance.now();
  G.raf=requestAnimationFrame(timerLoop);
}
function timerLoop(ts){
  if(G.screen!=='game'){return;}
  const dt=Math.min((ts-G.lastTs)/1000,.1);
  G.lastTs=ts;
  if(!G.paused){
    G.timerLeft=Math.max(0,G.timerLeft-dt);
    updateTimerBar();
    if(G.timerLeft<=8&&G.timerLeft>0){
      const prev=Math.ceil(G.timerLeft+dt),cur=Math.ceil(G.timerLeft);
      if(cur!==prev) sfx.tick();
    }
    if(G.timerLeft<=0){sfx.wrong();G.combo=0;loseLife();}
  }
  G.raf=requestAnimationFrame(timerLoop);
}
function updateTimerBar(){
  const p=G.timerLeft/G.timerSec;
  const f=document.getElementById('tfill');
  f.style.width=`${p*100}%`;
  f.classList.toggle('warn',p<0.28);
}

// ════════════════════════════════════════════
//  FEEDBACK / VISUAL
// ════════════════════════════════════════════
function setFeedback(msg,good){
  const fb=document.getElementById('circuit-feedback');
  fb.textContent=msg;
  fb.className='circ-fb '+(good?'show-good':'show-bad');
  setTimeout(()=>{fb.className='circ-fb';},1400);
}
function flashScreen(type){
  const o=document.getElementById('flash-overlay');
  o.className=''; void o.offsetWidth;
  o.className=type;
}
function shakeEl(el){
  el.classList.remove('shaking'); void el.offsetWidth;
  el.classList.add('shaking');
  setTimeout(()=>el.classList.remove('shaking'),500);
}

// ════════════════════════════════════════════
//  HUD
// ════════════════════════════════════════════
function updateHUD(){
  document.getElementById('h-score').textContent=String(G.score);
  document.getElementById('h-level').textContent=String(G.level);
  document.getElementById('h-lives').textContent='❤️'.repeat(Math.max(0,G.lives))+'🖤'.repeat(Math.max(0,3-G.lives));
  const cp=document.getElementById('h-combo-pill');
  if(G.combo>=2){cp.classList.add('on');document.getElementById('h-combo').textContent=`×${G.combo}`;}
  else cp.classList.remove('on');
}

// ════════════════════════════════════════════
//  LIVES & LEVEL
// ════════════════════════════════════════════
function loseLife(){
  G.lives--;
  updateHUD();
  if(G.lives<=0){endGame();return;}
  G.paused=true;
  setTimeout(()=>{G.paused=false;nextQuestion();},700);
}

function currentPool(){
  return G.level>=2 ? PUZZLES.lv2 : PUZZLES.lv1;
}

function nextQuestion(){
  if(G.hitsThisLevel>=HITS_PER_LEVEL && G.level===1){
    G.level=2; G.hitsThisLevel=0;
    G.timerSec=35; // tighter timer for level 2
    G.usedIds=new Set();
    sfx.lvlup();
    const b=document.createElement('div');
    b.className='lvl-banner';b.textContent='Level 2 — Mixed Circuits! ⚡';
    document.body.appendChild(b);
    setTimeout(()=>b.remove(),2000);
  }

  // Pick next puzzle from current level pool
  const pool=currentPool();
  let avail=pool.filter(p=>!G.usedIds.has(p.id));
  if(!avail.length){G.usedIds.clear();avail=[...pool];}
  const p=avail[rand(0,avail.length-1)];
  G.usedIds.add(p.id);
  G.q=p;

  G.timerLeft=G.timerSec;
  G._tapSelected=null;
  document.getElementById('qtext').textContent=p.q||'What gate completes this circuit?';
  document.getElementById('qtopic').textContent=p.topic||'LOGIC';
  document.getElementById('circuit-feedback').className='circ-fb';
  document.getElementById('drop-zone').classList.remove('correct-placed');

  renderCircuit(p,null);
  renderTruthTable(p);
  renderGateOptions(p.opts);
  updateHUD();
}

// ════════════════════════════════════════════
//  START / END
// ════════════════════════════════════════════
function startGame(){
  G.name=document.getElementById('pname').value.trim()||'ENGINEER';
  G.score=0;G.lives=3;G.level=1;
  G.hits=0;G.shots=0;G.hitsThisLevel=0;
  G.combo=0;G.paused=false;
  G.usedIds=new Set();G._tapSelected=null;
  G.timerSec=48; // level 1 timer; becomes 35 on level 2
  cancelAnimationFrame(G.raf);
  showScreen('game');
  G.screen='game';
  nextQuestion();
  startTimer();
}

function endGame(){
  G.paused=true;
  cancelAnimationFrame(G.raf);
  sfx.over();
  const acc=G.shots>0?Math.round(G.hits/G.shots*100):0;
  saveGameToDB(acc);
  document.getElementById('r-icon').textContent='?';
  document.getElementById('r-title').textContent=G.level>=2?'Circuit Mastered!':'Simulation Complete!';
  document.getElementById('r-hs').textContent='';
  document.getElementById('r-name').textContent=G.name;
  document.getElementById('r-score').textContent=String(G.score);
  document.getElementById('s-lvl').textContent=G.level>=2?'2':'1';
  document.getElementById('s-hits').textContent=String(G.hits);
  document.getElementById('s-acc').textContent=acc+'%';
  setTimeout(()=>showScreen('result'),500);
}

function saveGameToDB(percentage){
  const username=localStorage.getItem('username')||G.name||'Player';
  fetch('/api/save-play',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({username,gameName:'gate-master',score:G.score,percentage})
  }).then(()=>{
    const leaderboard=document.getElementById('leaderboard');
    if(leaderboard&&leaderboard.reloadLeaderboard) leaderboard.reloadLeaderboard();
  }).catch(err=>console.log('Error saving game:',err));
}

// ════════════════════════════════════════════
//  LEADERBOARD
// ════════════════════════════════════════════
function renderLB(){
  const lb=JSON.parse(localStorage.getItem('gm_lb')||'[]');
  const el=document.getElementById('lb-list');
  el.innerHTML='';
  if(!lb.length){el.innerHTML='<div class="lb-empty">No scores yet!<br/>Be the first to wire it up ⚡</div>';return;}
  lb.forEach((e,i)=>{
    const rc=i===0?'g':i===1?'s':i===2?'b':'';
    const rs=i===0?'🏆':i===1?'🥈':i===2?'🥉':`${i+1}`;
    const row=document.createElement('div');row.className='lb-row';
    row.innerHTML=`<span class="lb-rank ${rc}">${rs}</span><span class="lb-name">${e.name}</span><div class="lb-meta"><span class="lb-pts">${e.score}</span><span class="lb-sub">Lv.${e.level} · ${e.hits} correct · ${e.acc}%</span></div>`;
    el.appendChild(row);
  });
}

// ════════════════════════════════════════════
//  SCREEN
// ════════════════════════════════════════════
function showScreen(s){
  document.querySelectorAll('.screen').forEach(e=>e.classList.remove('active'));
  document.getElementById(`screen-${s}`).classList.add('active');
  G.screen=s;
}

// ════════════════════════════════════════════
//  INIT
// ════════════════════════════════════════════
document.addEventListener('DOMContentLoaded',()=>{
  initDropZone();

  document.getElementById('btn-start').addEventListener('click',startGame);
  document.getElementById('pname').addEventListener('keydown',e=>{if(e.key==='Enter')startGame();});
  document.getElementById('btn-again').addEventListener('click',startGame);

  document.getElementById('btn-lb-main').addEventListener('click',()=>{
    showScreen('leaderboard');
    createLeaderboard('leaderboard','gate-master',{ compact:true });
  });
  document.getElementById('btn-lb-result').addEventListener('click',()=>{
    showScreen('leaderboard');
    createLeaderboard('leaderboard','gate-master',{ compact:true });
  });
  document.getElementById('btn-choose-result').addEventListener('click',()=>{
    window.location.href='../choose.html';
  });
  document.getElementById('btn-back').addEventListener('click',()=>showScreen('welcome'));
});
