'use strict';

// ═══════════════════════════════════════════
//  GAME STATE
// ═══════════════════════════════════════════
const G = {
  screen:'welcome', name:'Archer', diff:'easy',
  score:0, lives:3, level:1,
  hits:0, shots:0, hitsThisLevel:0,
  combo:0, timerSec:35, timerLeft:35,
  paused:false, q:null, raf:0, lastTs:0,
  hintOn:false, canShoot:true,
};
const HITS_PER_LEVEL = 6;

// ═══════════════════════════════════════════
//  CANVAS OBJECTS
// ═══════════════════════════════════════════
let canvas, ctx;
let mouseX=400, mouseY=300;
let canW=800, canH=500;

const bow = { x:80, y:400 };

const arrow = {
  active:false, x:0, y:0, vx:0, vy:0, angle:0,
  trail:[], done:false,
};

const fruits = [];   // active fruit objects
const particles = []; // explosion particles
const floatingTexts = []; // score popups
let shakePower = 0; // screen shake

// ═══════════════════════════════════════════
//  FRUIT TYPES
// ═══════════════════════════════════════════
const FTYPES = [
  { name:'apple',  color:'#e53935', shine:'#ef9a9a', dark:'#b71c1c'  },
  { name:'orange', color:'#fb8c00', shine:'#ffcc80', dark:'#bf360c'  },
  { name:'lemon',  color:'#fdd835', shine:'#fff9c4', dark:'#f57f17'  },
  { name:'grape',  color:'#8e24aa', shine:'#ce93d8', dark:'#4a148c'  },
  { name:'lime',   color:'#43a047', shine:'#a5d6a7', dark:'#1b5e20'  },
  { name:'plum',   color:'#5e35b1', shine:'#b39ddb', dark:'#311b92'  },
  { name:'peach',  color:'#f4511e', shine:'#ffab91', dark:'#bf360c'  },
  { name:'berry',  color:'#d81b60', shine:'#f48fb1', dark:'#880e4f'  },
];

// ═══════════════════════════════════════════
//  AUDIO
// ═══════════════════════════════════════════
let actx=null;
const getACtx=()=>{ if(!actx)actx=new(window.AudioContext||window.webkitAudioContext)(); if(actx.state==='suspended')actx.resume(); return actx; };
const tone=(f,t,d,v=0.2)=>{ try{ const c=getACtx(),o=c.createOscillator(),g=c.createGain(); o.connect(g);g.connect(c.destination); o.frequency.value=f;o.type=t; g.gain.setValueAtTime(v,c.currentTime); g.gain.exponentialRampToValueAtTime(0.001,c.currentTime+d); o.start();o.stop(c.currentTime+d); }catch(_){} };
const sfx={
  shoot:  ()=>{ tone(180,'sawtooth',.06,.15); setTimeout(()=>tone(220,'sawtooth',.04,.1),40); },
  hit:    ()=>{ [660,880,1100].forEach((f,i)=>setTimeout(()=>tone(f,'sine',.1,.22),i*40)); },
  wrong:  ()=>{ tone(160,'sawtooth',.3,.25); },
  miss:   ()=>{ tone(280,'triangle',.18,.18); },
  lvlup:  ()=>{ [523,659,784,1047].forEach((f,i)=>setTimeout(()=>tone(f,'sine',.18,.26),i*90)); },
  over:   ()=>{ [440,370,310,250].forEach((f,i)=>setTimeout(()=>tone(f,'triangle',.22,.28),i*120)); },
  tick:   ()=>{ tone(600,'sine',.04,.1); },
};

// ═══════════════════════════════════════════
//  HELPERS
// ═══════════════════════════════════════════
const rand=(a,b)=>Math.floor(Math.random()*(b-a+1))+a;
const pick=a=>a[rand(0,a.length-1)];
const shuffle=a=>{ const r=[...a]; for(let i=r.length-1;i>0;i--){const j=rand(0,i);[r[i],r[j]]=[r[j],r[i]];} return r; };
const uniqueVals=(n,lo,hi)=>{ const s=new Set(); let t=0; while(s.size<n&&t++<500)s.add(rand(lo,hi)); return[...s]; };

// ═══════════════════════════════════════════
//  BST
// ═══════════════════════════════════════════
class BN{constructor(v){this.v=v;this.l=null;this.r=null;}}
class BST{
  constructor(){this.root=null;}
  ins(v){const n=new BN(v);if(!this.root){this.root=n;return;}let c=this.root;while(true){if(v<c.v){if(!c.l){c.l=n;return;}c=c.l;}else{if(!c.r){c.r=n;return;}c=c.r;}}}
  inorder(nd=this.root){const r=[];const t=n=>{if(!n)return;t(n.l);r.push(n.v);t(n.r);};t(nd);return r;}
  preorder(nd=this.root){const r=[];const t=n=>{if(!n)return;r.push(n.v);t(n.l);t(n.r);};t(nd);return r;}
  postorder(nd=this.root){const r=[];const t=n=>{if(!n)return;t(n.l);t(n.r);r.push(n.v);};t(nd);return r;}
  height(n=this.root){if(!n)return 0;return 1+Math.max(this.height(n.l),this.height(n.r));}
  leaves(n=this.root){if(!n)return 0;if(!n.l&&!n.r)return 1;return this.leaves(n.l)+this.leaves(n.r);}
  min(){return this.inorder()[0];}
  max(){const a=this.inorder();return a[a.length-1];}
  parent(v){let c=this.root,p=null;while(c){if(v===c.v)return p?p.v:null;p=c;c=v<c.v?c.l:c.r;}return null;}
  successor(v){const a=this.inorder();const i=a.indexOf(v);return i!==-1&&i<a.length-1?a[i+1]:null;}
  searchSteps(v){let s=0,c=this.root;while(c){s++;if(v===c.v)return s;c=v<c.v?c.l:c.r;}return s;}
  lca(a,b,n=this.root){if(!n)return null;if(a<n.v&&b<n.v)return this.lca(a,b,n.l);if(a>n.v&&b>n.v)return this.lca(a,b,n.r);return n.v;}
  rightChild(){return this.root&&this.root.r?this.root.r.v:null;}
  leftChild(){return this.root&&this.root.l?this.root.l.v:null;}
}

// ═══════════════════════════════════════════
//  QUESTION GENERATORS
// ═══════════════════════════════════════════
function genQ(){
  const d=G.diff;
  if(d==='easy')   return genEasy();
  if(d==='medium') return genMedium();
  return genHard();
}

function genEasy(){
  const t=pick(['root','min','max','height3','leaves3','insert_dir','traversal_first','traversal_last','sorted_trav','right_child','left_child']);
  const vals=uniqueVals(rand(3,4),1,20);
  const bst=new BST(); vals.forEach(v=>bst.ins(v));

  if(t==='root'){
    return {text:`BST insert order: [${vals.join(', ')}]\nWhat is the ROOT?`, ans:vals[0], topic:'TREE'};
  }
  if(t==='min'){
    return {text:`BST insert order: [${vals.join(', ')}]\nMinimum value = ?`, ans:bst.min(), topic:'BST'};
  }
  if(t==='max'){
    return {text:`BST insert order: [${vals.join(', ')}]\nMaximum value = ?`, ans:bst.max(), topic:'BST'};
  }
  if(t==='height3'){
    const v3=uniqueVals(3,1,15); const b3=new BST(); v3.forEach(v=>b3.ins(v));
    return {text:`BST insert: [${v3.join(', ')}]\nHeight of the tree = ?`, ans:b3.height(), topic:'HEIGHT'};
  }
  if(t==='leaves3'){
    return {text:`BST insert: [${vals.join(', ')}]\nHow many LEAF nodes?`, ans:bst.leaves(), topic:'LEAVES'};
  }
  if(t==='insert_dir'){
    const root=vals[0], second=vals[1];
    return {text:`BST: root is ${root}, insert ${second}\n${second} goes to which side?`, ans:second<root?'left':'right', topic:'INSERT'};
  }
  if(t==='traversal_first'){
    return {text:`Which traversal visits the\nROOT node FIRST?`, ans:'Preorder', topic:'TRAVERSAL'};
  }
  if(t==='traversal_last'){
    return {text:`Which traversal visits the\nROOT node LAST?`, ans:'Postorder', topic:'TRAVERSAL'};
  }
  if(t==='sorted_trav'){
    return {text:`Which traversal gives SORTED\noutput for a BST?`, ans:'Inorder', topic:'TRAVERSAL'};
  }
  if(t==='right_child'){
    if(!bst.rightChild()) return genEasy();
    return {text:`BST insert: [${vals.join(', ')}]\nRight child of root = ?`, ans:bst.rightChild(), topic:'BST'};
  }
  // left_child
  if(!bst.leftChild()) return genEasy();
  return {text:`BST insert: [${vals.join(', ')}]\nLeft child of root = ?`, ans:bst.leftChild(), topic:'BST'};
}

function genMedium(){
  const t=pick(['inorder','preorder','parent','height','leaves','successor','steps','root_after5']);
  const vals=uniqueVals(rand(4,5),1,30);
  const bst=new BST(); vals.forEach(v=>bst.ins(v));

  if(t==='inorder'){
    return {text:`BST insert: [${vals.join(', ')}]\nInorder traversal = ?`, ans:bst.inorder().join(', '), topic:'INORDER'};
  }
  if(t==='preorder'){
    return {text:`BST insert: [${vals.join(', ')}]\nPreorder traversal = ?`, ans:bst.preorder().join(', '), topic:'PREORDER'};
  }
  if(t==='parent'){
    const target=pick(vals.slice(1));
    const p=bst.parent(target);
    if(p===null) return genMedium();
    return {text:`BST insert: [${vals.join(', ')}]\nParent of node ${target} = ?`, ans:p, topic:'PARENT'};
  }
  if(t==='height'){
    return {text:`BST insert: [${vals.join(', ')}]\nHeight of tree = ?`, ans:bst.height(), topic:'HEIGHT'};
  }
  if(t==='leaves'){
    return {text:`BST insert: [${vals.join(', ')}]\nNumber of leaf nodes = ?`, ans:bst.leaves(), topic:'LEAVES'};
  }
  if(t==='successor'){
    const sorted=bst.inorder();
    if(sorted.length<2) return genMedium();
    const target=pick(sorted.slice(0,-1));
    return {text:`BST insert: [${vals.join(', ')}]\nInorder successor of ${target} = ?`, ans:bst.successor(target), topic:'SUCCESSOR'};
  }
  if(t==='steps'){
    const target=pick(vals);
    return {text:`BST insert: [${vals.join(', ')}]\nComparisons to find ${target} = ?`, ans:bst.searchSteps(target), topic:'SEARCH'};
  }
  // root_after5 – insert 5 vals, what is root?
  return {text:`BST insert: [${vals.join(', ')}]\nRoot of the BST = ?`, ans:vals[0], topic:'BST'};
}

function genHard(){
  const t=pick(['postorder','lca','inorder_nth','max_nodes','level_nodes','size','height_big']);

  if(t==='postorder'){
    const vals=uniqueVals(rand(5,6),1,40);
    const bst=new BST(); vals.forEach(v=>bst.ins(v));
    return {text:`BST insert: [${vals.join(', ')}]\nPostorder traversal = ?`, ans:bst.postorder().join(', '), topic:'POSTORDER'};
  }
  if(t==='lca'){
    const vals=uniqueVals(rand(5,6),1,40);
    const bst=new BST(); vals.forEach(v=>bst.ins(v));
    const sorted=bst.inorder();
    if(sorted.length<3) return genHard();
    const a=pick(sorted), b=pick(sorted.filter(x=>x!==a));
    const l=bst.lca(Math.min(a,b),Math.max(a,b));
    return {text:`BST insert: [${vals.join(', ')}]\nLCA of nodes ${a} and ${b} = ?`, ans:l, topic:'LCA'};
  }
  if(t==='inorder_nth'){
    const vals=uniqueVals(5,1,40);
    const bst=new BST(); vals.forEach(v=>bst.ins(v));
    const sorted=bst.inorder();
    const n=pick([0,1,2,3]);
    return {text:`BST insert: [${vals.join(', ')}]\nInorder element at index ${n} = ?`, ans:sorted[n], topic:'INORDER'};
  }
  if(t==='max_nodes'){
    const h=rand(2,5);
    return {text:`Max nodes in a binary tree\nwith height ${h} = ?`, ans:Math.pow(2,h+1)-1, topic:'THEORY'};
  }
  if(t==='level_nodes'){
    const lvl=rand(0,4);
    return {text:`In a perfect binary tree,\nnodes at level ${lvl} = ?`, ans:Math.pow(2,lvl), topic:'THEORY'};
  }
  if(t==='size'){
    const vals=uniqueVals(rand(5,7),1,40);
    const bst=new BST(); vals.forEach(v=>bst.ins(v));
    return {text:`BST insert: [${vals.join(', ')}]\nTotal number of nodes = ?`, ans:vals.length, topic:'SIZE'};
  }
  // height_big
  const vals=uniqueVals(rand(5,7),1,40);
  const bst=new BST(); vals.forEach(v=>bst.ins(v));
  return {text:`BST insert: [${vals.join(', ')}]\nHeight of the BST = ?`, ans:bst.height(), topic:'HEIGHT'};
}

// Wrong answers
function genWrongs(correct, n){
  // traversal name answers
  if(correct==='Inorder')   return shuffle(['Preorder','Postorder','Level-order']).slice(0,n);
  if(correct==='Preorder')  return shuffle(['Inorder','Postorder','Level-order']).slice(0,n);
  if(correct==='Postorder') return shuffle(['Inorder','Preorder','Level-order']).slice(0,n);
  // direction
  if(correct==='left')  return shuffle(['right','root','parent']).slice(0,n);
  if(correct==='right') return shuffle(['left','root','parent']).slice(0,n);
  // traversal sequence strings: permute elements
  if(typeof correct==='string' && correct.includes(',')){
    const parts=correct.split(', ').map(Number);
    const wrongs=new Set();
    for(let t=0;t<120&&wrongs.size<n;t++){
      const arr=[...parts];
      const i=rand(0,arr.length-1), j=rand(0,arr.length-1);
      [arr[i],arr[j]]=[arr[j],arr[i]];
      const w=arr.join(', ');
      if(w!==correct) wrongs.add(w);
    }
    // shifted fallback
    if(wrongs.size<n){
      wrongs.add([parts[parts.length-1],...parts.slice(0,-1)].join(', '));
      wrongs.add([...parts.slice(1),parts[0]].join(', '));
    }
    return [...wrongs].filter(w=>w!==correct).slice(0,n);
  }
  // numeric
  const num=Number(correct);
  const s=new Set(); let tries=0;
  const spread=Math.max(4,Math.round(Math.abs(num)*0.5)+3);
  while(s.size<n&&tries++<400){
    const d=rand(-spread,spread);
    const c=num+(d===0?1:d);
    if(c!==num&&c>=0) s.add(c);
  }
  return [...s].map(String);
}

// ═══════════════════════════════════════════
//  FRUIT SPAWNING
// ═══════════════════════════════════════════
function spawnFruits(){
  fruits.length=0;
  if(!G.q) return;

  const correct=String(G.q.ans);
  const wrongs=genWrongs(correct,4);
  const answers=shuffle([correct,...wrongs]).slice(0,5);

  const count=answers.length;
  const spacing=canW/(count+1);
  const branchY=Math.round(canH*0.18);
  const types=shuffle([...FTYPES]);

  answers.forEach((ans,i)=>{
    const r=rand(36,46);
    const stringLen=rand(60,110);
    fruits.push({
      anchorX: spacing*(i+1),
      anchorY: branchY,
      stringLen,
      x: spacing*(i+1),
      y: branchY+stringLen,
      r,
      ans,
      isCorrect: ans===correct,
      type: types[i%types.length],
      phase: Math.random()*Math.PI*2,
      hit: false,
      wrongFlash: 0,
      scale: 1,
      opacity: 1,
    });
  });
  G.hintOn=false;
  G.canShoot=true;
}

// ═══════════════════════════════════════════
//  DRAWING
// ═══════════════════════════════════════════
function drawBg(){
  // Sky gradient
  const sky=ctx.createLinearGradient(0,0,0,canH*0.65);
  sky.addColorStop(0,'#1565c0');
  sky.addColorStop(0.5,'#42a5f5');
  sky.addColorStop(1,'#90caf9');
  ctx.fillStyle=sky;
  ctx.fillRect(0,0,canW,canH*0.65);

  // Ground
  const gnd=ctx.createLinearGradient(0,canH*0.62,0,canH);
  gnd.addColorStop(0,'#388e3c');
  gnd.addColorStop(0.15,'#2e7d32');
  gnd.addColorStop(1,'#1b5e20');
  ctx.fillStyle=gnd;
  ctx.fillRect(0,canH*0.62,canW,canH*0.38);

  // Sun
  ctx.save();
  ctx.shadowColor='rgba(255,235,0,0.5)';
  ctx.shadowBlur=30;
  ctx.fillStyle='#fff9c4';
  ctx.beginPath();
  ctx.arc(canW*0.85,canH*0.1,32,0,Math.PI*2);
  ctx.fill();
  ctx.fillStyle='#fff3e0';
  ctx.beginPath();
  ctx.arc(canW*0.85,canH*0.1,24,0,Math.PI*2);
  ctx.fill();
  ctx.restore();

  // Clouds
  drawCloud(canW*0.2,canH*0.08,55);
  drawCloud(canW*0.55,canH*0.12,40);
  drawCloud(canW*0.75,canH*0.06,35);

  // Tree trunk (left side) — archer's tree
  ctx.fillStyle='#5d4037';
  ctx.fillRect(0,canH*0.3,38,canH*0.7);
  ctx.fillStyle='#4e342e';
  ctx.fillRect(0,canH*0.3,8,canH*0.7);

  // Main branch (horizontal)
  const branchY=Math.round(canH*0.18);
  ctx.strokeStyle='#5d4037';
  ctx.lineWidth=14;
  ctx.lineCap='round';
  ctx.beginPath();
  ctx.moveTo(0,branchY+5);
  ctx.bezierCurveTo(canW*0.25,branchY-12,canW*0.6,branchY+8,canW,branchY+4);
  ctx.stroke();
  ctx.strokeStyle='#4e342e';
  ctx.lineWidth=4;
  ctx.beginPath();
  ctx.moveTo(0,branchY-2);
  ctx.bezierCurveTo(canW*0.25,branchY-18,canW*0.6,branchY+2,canW,branchY-2);
  ctx.stroke();

  // Canopy leaves (clusters)
  drawLeafCluster(canW*0.15,branchY-30,70);
  drawLeafCluster(canW*0.38,branchY-25,60);
  drawLeafCluster(canW*0.62,branchY-28,65);
  drawLeafCluster(canW*0.82,branchY-20,55);

  // Grass tufts
  ctx.fillStyle='#4caf50';
  for(let x=0;x<canW;x+=22){
    const h=rand(8,18);
    ctx.beginPath();
    ctx.moveTo(x,canH*0.64);
    ctx.lineTo(x+4,canH*0.64-h);
    ctx.lineTo(x+8,canH*0.64);
    ctx.fill();
  }
}

function drawCloud(cx,cy,r){
  ctx.fillStyle='rgba(255,255,255,0.82)';
  ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx+r*0.7,cy+r*0.2,r*0.72,0,Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx-r*0.6,cy+r*0.2,r*0.65,0,Math.PI*2); ctx.fill();
}

function drawLeafCluster(cx,cy,r){
  ctx.save();
  ctx.shadowColor='rgba(0,100,0,0.3)'; ctx.shadowBlur=8;
  ctx.fillStyle='#2e7d32';
  ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.fill();
  ctx.fillStyle='#388e3c';
  ctx.beginPath(); ctx.arc(cx+r*0.5,cy+r*0.3,r*0.72,0,Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx-r*0.4,cy+r*0.3,r*0.68,0,Math.PI*2); ctx.fill();
  ctx.fillStyle='#43a047';
  ctx.beginPath(); ctx.arc(cx,cy-r*0.2,r*0.65,0,Math.PI*2); ctx.fill();
  ctx.restore();
}

function drawFruits(time){
  const branchY=Math.round(canH*0.18);
  fruits.forEach(f=>{
    if(f.hit&&f.opacity<=0) return;
    const swing=Math.sin(time*0.9+f.phase)*18;
    f.x=f.anchorX+swing;
    f.y=f.anchorY+f.stringLen;

    ctx.save();
    ctx.globalAlpha=f.opacity;

    // String
    ctx.strokeStyle='#795548';
    ctx.lineWidth=1.8;
    ctx.beginPath();
    ctx.moveTo(f.anchorX,f.anchorY);
    ctx.quadraticCurveTo((f.anchorX+f.x)/2+swing*0.4,(f.anchorY+f.y)/2,f.x,f.y);
    ctx.stroke();

    // Fruit
    ctx.save();
    ctx.translate(f.x,f.y);
    ctx.scale(f.scale,f.scale);

    // Hint glow
    if(G.hintOn&&f.isCorrect&&!f.hit){
      ctx.shadowColor='#ffd700';
      ctx.shadowBlur=30;
    }
    // Wrong flash
    if(f.wrongFlash>0){
      ctx.shadowColor='#ff1744';
      ctx.shadowBlur=20;
    }

    // Fruit body
    const grad=ctx.createRadialGradient(-f.r*0.3,-f.r*0.3,f.r*0.1,0,0,f.r);
    grad.addColorStop(0,f.type.shine);
    grad.addColorStop(0.5,f.type.color);
    grad.addColorStop(1,f.type.dark);
    ctx.fillStyle=grad;
    ctx.beginPath();
    ctx.arc(0,0,f.r,0,Math.PI*2);
    ctx.fill();
    ctx.strokeStyle=f.type.dark;
    ctx.lineWidth=2;
    ctx.stroke();
    ctx.shadowBlur=0;

    // Stem
    ctx.strokeStyle='#4e342e';
    ctx.lineWidth=2.5;
    ctx.lineCap='round';
    ctx.beginPath();
    ctx.moveTo(0,-f.r);
    ctx.bezierCurveTo(4,-f.r-10,8,-f.r-14,5,-f.r-18);
    ctx.stroke();

    // Leaf
    ctx.fillStyle='#2e7d32';
    ctx.beginPath();
    ctx.ellipse(8,-f.r-14,8,4,Math.PI*0.3,0,Math.PI*2);
    ctx.fill();

    // Answer text
    const ans=String(f.ans);
    const fs=ans.length>5?Math.min(f.r*0.52,13):ans.length>3?Math.min(f.r*0.6,15):Math.min(f.r*0.72,18);
    ctx.font=`900 ${fs}px 'Fira Code',monospace`;
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.strokeStyle='rgba(255,255,255,0.9)';
    ctx.lineWidth=4;
    ctx.strokeText(ans,0,f.r*0.15);
    ctx.fillStyle='#1a0000';
    ctx.fillText(ans,0,f.r*0.15);

    ctx.restore();
    ctx.restore();
  });
}

function drawBow(){
  const angle=Math.atan2(mouseY-bow.y,mouseX-bow.x);

  // Aim line (dotted)
  ctx.save();
  ctx.setLineDash([7,10]);
  ctx.strokeStyle='rgba(255,255,255,0.2)';
  ctx.lineWidth=1.5;
  ctx.beginPath();
  const tipX=bow.x+Math.cos(angle)*52, tipY=bow.y+Math.sin(angle)*52;
  ctx.moveTo(tipX,tipY);
  const aimLen=Math.min(300,Math.hypot(mouseX-bow.x,mouseY-bow.y));
  ctx.lineTo(bow.x+Math.cos(angle)*aimLen,bow.y+Math.sin(angle)*aimLen);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Crosshair at mouse
  ctx.save();
  ctx.strokeStyle='rgba(255,230,0,0.6)';
  ctx.lineWidth=1.5;
  const cr=12;
  ctx.beginPath(); ctx.moveTo(mouseX-cr,mouseY); ctx.lineTo(mouseX+cr,mouseY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(mouseX,mouseY-cr); ctx.lineTo(mouseX,mouseY+cr); ctx.stroke();
  ctx.beginPath(); ctx.arc(mouseX,mouseY,8,0,Math.PI*2); ctx.stroke();
  ctx.restore();

  // Bow assembly
  ctx.save();
  ctx.translate(bow.x,bow.y);
  ctx.rotate(angle);

  const R=40;
  // Bow limbs
  ctx.strokeStyle='#6d4c41';
  ctx.lineWidth=6;
  ctx.lineCap='round';
  ctx.shadowColor='rgba(100,60,20,0.4)';
  ctx.shadowBlur=6;
  ctx.beginPath();
  ctx.arc(0,0,R,-Math.PI*0.42,Math.PI*0.42);
  ctx.stroke();
  ctx.shadowBlur=0;

  // Bow grip (center wrap)
  ctx.fillStyle='#8d6e63';
  ctx.fillRect(-6,-7,12,14);
  ctx.fillStyle='#5d4037';
  ctx.fillRect(-4,-5,4,10);

  // String endpoints
  const tp={x:R*Math.cos(Math.PI*0.42),y:-R*Math.sin(Math.PI*0.42)};
  const bp={x:R*Math.cos(Math.PI*0.42),y:R*Math.sin(Math.PI*0.42)};

  // Bowstring (with slight pull-back)
  const pull=arrow.active?0:-10;
  ctx.strokeStyle='#e0e0e0';
  ctx.lineWidth=1.5;
  ctx.beginPath();
  ctx.moveTo(tp.x,tp.y);
  ctx.quadraticCurveTo(pull,0,bp.x,bp.y);
  ctx.stroke();

  // Nocked arrow (visible when ready)
  if(!arrow.active){
    // Shaft
    ctx.strokeStyle='#a1887f';
    ctx.lineWidth=3;
    ctx.beginPath();
    ctx.moveTo(-12,0);
    ctx.lineTo(R+22,0);
    ctx.stroke();
    // Arrowhead
    ctx.fillStyle='#78909c';
    ctx.beginPath();
    ctx.moveTo(R+22,0); ctx.lineTo(R+12,-6); ctx.lineTo(R+12,6); ctx.closePath();
    ctx.fill();
    // Fletching
    ctx.fillStyle='#ef5350';
    ctx.beginPath(); ctx.moveTo(-10,0); ctx.lineTo(-20,-10); ctx.lineTo(-14,-3); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-10,0); ctx.lineTo(-20,10); ctx.lineTo(-14,3); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#ffb300';
    ctx.beginPath(); ctx.moveTo(-10,0); ctx.lineTo(-22,0); ctx.lineTo(-16,-2); ctx.closePath(); ctx.fill();
  }

  ctx.restore();
}

function drawArrow(){
  if(!arrow.active) return;

  // Trail
  ctx.save();
  for(let i=1;i<arrow.trail.length;i++){
    const a=(i/arrow.trail.length)*0.5;
    ctx.globalAlpha=a;
    ctx.strokeStyle='rgba(200,160,100,0.7)';
    ctx.lineWidth=2;
    ctx.beginPath();
    ctx.moveTo(arrow.trail[i-1].x,arrow.trail[i-1].y);
    ctx.lineTo(arrow.trail[i].x,arrow.trail[i].y);
    ctx.stroke();
  }
  ctx.globalAlpha=1;
  ctx.restore();

  // Arrow body
  ctx.save();
  ctx.translate(arrow.x,arrow.y);
  ctx.rotate(arrow.angle);

  // Shaft
  ctx.strokeStyle='#8d6e63';
  ctx.lineWidth=3.5;
  ctx.lineCap='round';
  ctx.beginPath();
  ctx.moveTo(-28,0);
  ctx.lineTo(14,0);
  ctx.stroke();

  // Head
  ctx.fillStyle='#546e7a';
  ctx.shadowColor='rgba(0,200,255,0.4)';
  ctx.shadowBlur=6;
  ctx.beginPath();
  ctx.moveTo(14,0); ctx.lineTo(3,-6); ctx.lineTo(3,6); ctx.closePath();
  ctx.fill();
  ctx.shadowBlur=0;

  // Fletching
  ctx.fillStyle='#e53935';
  ctx.beginPath(); ctx.moveTo(-22,0); ctx.lineTo(-32,-9); ctx.lineTo(-26,-3); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-22,0); ctx.lineTo(-32,9); ctx.lineTo(-26,3); ctx.closePath(); ctx.fill();
  ctx.fillStyle='#ffb300';
  ctx.beginPath(); ctx.moveTo(-22,0); ctx.lineTo(-34,0); ctx.lineTo(-28,-2); ctx.closePath(); ctx.fill();

  ctx.restore();
}

function drawParticles(){
  ctx.save();
  particles.forEach(p=>{
    ctx.globalAlpha=Math.max(0,p.life);
    const grad=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,p.r*p.life+1);
    grad.addColorStop(0,p.color1);
    grad.addColorStop(1,p.color2||p.color1);
    ctx.fillStyle=grad;
    ctx.beginPath();
    ctx.arc(p.x,p.y,Math.max(0.1,p.r*p.life),0,Math.PI*2);
    ctx.fill();
  });
  ctx.globalAlpha=1;
  ctx.restore();
}

function drawFloatingTexts(){
  ctx.save();
  floatingTexts.forEach(f=>{
    ctx.globalAlpha=Math.max(0,f.life);
    ctx.font=`900 ${f.size}px 'Cinzel',serif`;
    ctx.textAlign='center';
    ctx.fillStyle=f.color;
    ctx.shadowColor=f.color;
    ctx.shadowBlur=12;
    ctx.fillText(f.text,f.x,f.y);
  });
  ctx.globalAlpha=1;
  ctx.shadowBlur=0;
  ctx.restore();
}

// ═══════════════════════════════════════════
//  PARTICLES & EFFECTS
// ═══════════════════════════════════════════
function spawnExplosion(x,y,color1,color2){
  for(let i=0;i<18;i++){
    const angle=(i/18)*Math.PI*2+Math.random()*0.5;
    const speed=rand(60,200);
    particles.push({
      x,y,
      vx:Math.cos(angle)*speed, vy:Math.sin(angle)*speed,
      r:rand(5,14), life:1.0, color1, color2,
    });
  }
  // Stars
  for(let i=0;i<8;i++){
    const angle=Math.random()*Math.PI*2;
    const speed=rand(100,260);
    particles.push({
      x,y,
      vx:Math.cos(angle)*speed, vy:Math.sin(angle)*speed-50,
      r:rand(3,7), life:1.2, color1:'#ffd700', color2:'#fff9c4',
    });
  }
}

function spawnFloat(x,y,text,color='#ffd700',size=22){
  floatingTexts.push({x,y,text,color,size,life:1.2,vy:-55});
}

// ═══════════════════════════════════════════
//  SHOOTING MECHANIC
// ═══════════════════════════════════════════
function shoot(){
  if(!G.canShoot||arrow.active||G.paused||G.screen!=='game') return;
  const angle=Math.atan2(mouseY-bow.y,mouseX-bow.x);
  const tipX=bow.x+Math.cos(angle)*52;
  const tipY=bow.y+Math.sin(angle)*52;
  arrow.x=tipX; arrow.y=tipY;
  arrow.vx=Math.cos(angle)*820;
  arrow.vy=Math.sin(angle)*820;
  arrow.angle=angle;
  arrow.active=true;
  arrow.done=false;
  arrow.trail=[];
  G.shots++;
  sfx.shoot();
  G.canShoot=false;
}

function updateArrow(delta){
  if(!arrow.active) return;
  arrow.trail.push({x:arrow.x,y:arrow.y});
  if(arrow.trail.length>16) arrow.trail.shift();

  arrow.x+=arrow.vx*delta;
  arrow.y+=arrow.vy*delta;
  arrow.angle=Math.atan2(arrow.vy,arrow.vx);

  // Off-screen
  if(arrow.x<-50||arrow.x>canW+50||arrow.y<-50||arrow.y>canH+50){
    arrow.active=false;
    if(!arrow.done){ sfx.miss(); }
    setTimeout(()=>{ G.canShoot=true; },300);
    return;
  }

  // Collision with fruits
  for(const f of fruits){
    if(f.hit) continue;
    const dx=arrow.x-f.x, dy=arrow.y-f.y;
    if(Math.sqrt(dx*dx+dy*dy)<f.r+8){
      arrow.active=false;
      arrow.done=true;
      handleFruitHit(f);
      return;
    }
  }
}

function handleFruitHit(f){
  f.hit=true;
  if(f.isCorrect){
    G.hits++; G.hitsThisLevel++; G.combo++;
    const elapsed=G.timerSec-G.timerLeft;
    const spd=Math.max(0,Math.round((G.timerSec-elapsed)*5));
    const dm=G.diff==='easy'?1:G.diff==='medium'?2:3;
    const cm=Math.min(G.combo,6);
    const pts=Math.round((130+spd)*dm*(1+(cm-1)*0.22));
    G.score+=pts;

    sfx.hit();
    spawnExplosion(f.x,f.y,f.type.color,f.type.shine);
    spawnFloat(f.x,f.y-f.r-10,`+${pts}${G.combo>=2?' ×'+G.combo:''}`, '#ffd700');

    // Animate fruit scale up then fade
    animFruitPop(f);
    updateHUD();

    G.paused=true;
    setTimeout(()=>{
      G.paused=false;
      nextQuestion();
    },900);
  } else {
    G.combo=0; updateHUD();
    sfx.wrong();
    f.wrongFlash=0.5;
    spawnFloat(f.x,f.y-f.r,'WRONG!','#ff1744',18);
    shakePower=10;
    loseLife();
  }
}

function animFruitPop(f){
  let t=0;
  const step=()=>{
    t+=0.04;
    f.scale=1+Math.sin(t*Math.PI)*0.6;
    f.opacity=Math.max(0,1-t*1.4);
    if(t<1) requestAnimationFrame(step);
  };
  step();
}

// ═══════════════════════════════════════════
//  TIMER & LIVES
// ═══════════════════════════════════════════
function updateTimerBar(){
  const pct=G.timerLeft/G.timerSec;
  const fill=document.getElementById('tfill');
  fill.style.width=`${pct*100}%`;
  fill.classList.toggle('warn',pct<0.3);
}

function loseLife(){
  G.lives--;
  updateHUD();
  if(G.lives<=0){ endGame(); return; }
  G.paused=true;
  setTimeout(()=>{
    G.paused=false;
    G.canShoot=true;
    nextQuestion();
  },800);
}

// ═══════════════════════════════════════════
//  HUD
// ═══════════════════════════════════════════
function updateHUD(){
  document.getElementById('h-score').textContent=String(G.score);
  document.getElementById('h-level').textContent=String(G.level);
  document.getElementById('h-lives').textContent='❤️'.repeat(Math.max(0,G.lives))+'🖤'.repeat(Math.max(0,3-G.lives));
  const cp=document.getElementById('h-combo-pill');
  if(G.combo>=2){ cp.classList.add('on'); document.getElementById('h-combo').textContent=`x${G.combo}`; }
  else cp.classList.remove('on');
}

// ═══════════════════════════════════════════
//  QUESTION FLOW
// ═══════════════════════════════════════════
function nextQuestion(){
  if(G.hitsThisLevel>=HITS_PER_LEVEL){
    G.level++; G.hitsThisLevel=0;
    sfx.lvlup();
    spawnFloat(canW/2,canH/2,`LEVEL ${G.level}! 🌟`,'#ffd700',28);
  }
  arrow.active=false; arrow.trail=[];
  G.q=genQ();
  G.timerLeft=G.timerSec;
  G.hintOn=false;
  G.canShoot=true;
  document.getElementById('qtext').textContent=G.q.text;
  document.getElementById('qtopic').textContent=G.q.topic||'CS';
  updateHUD();
  spawnFruits();
}

// ═══════════════════════════════════════════
//  GAME LOOP
// ═══════════════════════════════════════════
function loop(ts){
  if(G.screen!=='game'){return;}
  const dt=Math.min((ts-G.lastTs)/1000,0.1);
  G.lastTs=ts;

  // Update timer
  if(!G.paused){
    G.timerLeft=Math.max(0,G.timerLeft-dt);
    updateTimerBar();

    // Hint
    if(G.timerLeft<=6&&!G.hintOn){ G.hintOn=true; }

    // Tick
    if(G.timerLeft<=6&&G.timerLeft>0){
      const prev=Math.ceil(G.timerLeft+dt), cur=Math.ceil(G.timerLeft);
      if(cur!==prev) sfx.tick();
    }

    // Timeout
    if(G.timerLeft<=0){ sfx.miss(); G.combo=0; loseLife(); }
  }

  // Update arrow
  if(!G.paused) updateArrow(dt);

  // Update particles
  for(let i=particles.length-1;i>=0;i--){
    const p=particles[i];
    p.x+=p.vx*dt; p.y+=p.vy*dt;
    p.vy+=220*dt;
    p.life-=dt*1.4;
    if(p.life<=0) particles.splice(i,1);
  }

  // Update floats
  for(let i=floatingTexts.length-1;i>=0;i--){
    const f=floatingTexts[i];
    f.y+=f.vy*dt; f.life-=dt*1.3;
    if(f.life<=0) floatingTexts.splice(i,1);
  }

  // Update wrong flash
  fruits.forEach(f=>{ if(f.wrongFlash>0) f.wrongFlash=Math.max(0,f.wrongFlash-dt*2); });

  // Shake decay
  if(shakePower>0) shakePower=Math.max(0,shakePower-dt*60);

  // Draw
  ctx.save();
  if(shakePower>0){
    const sx=(Math.random()-0.5)*shakePower;
    const sy=(Math.random()-0.5)*shakePower;
    ctx.translate(sx,sy);
  }
  drawBg();
  drawFruits(ts/1000);
  drawBow();
  drawArrow();
  drawParticles();
  drawFloatingTexts();
  ctx.restore();

  G.raf=requestAnimationFrame(loop);
}

// ═══════════════════════════════════════════
//  START / END
// ═══════════════════════════════════════════
function startGame(){
  const ni=document.getElementById('pname');
  G.name=ni.value.trim()||'ARCHER';
  G.score=0; G.lives=3; G.level=1;
  G.hits=0; G.shots=0; G.hitsThisLevel=0;
  G.combo=0; G.paused=false; G.canShoot=true;
  G.timerSec=G.diff==='hard'?25:G.diff==='medium'?33:42;
  particles.length=0; floatingTexts.length=0;
  arrow.active=false; arrow.trail=[];
  cancelAnimationFrame(G.raf);
  showScreen('game');
  resizeCanvas();
  G.q=genQ();
  G.timerLeft=G.timerSec;
  document.getElementById('qtext').textContent=G.q.text;
  document.getElementById('qtopic').textContent=G.q.topic||'CS';
  updateHUD();
  spawnFruits();
  G.lastTs=performance.now();
  G.raf=requestAnimationFrame(loop);
}

function endGame(){
  cancelAnimationFrame(G.raf); G.paused=true;
  sfx.over();
  const key=`aa_lb_${G.diff}`;
  let lb=JSON.parse(localStorage.getItem(key)||'[]');
  const acc=G.shots>0?Math.round(G.hits/G.shots*100):0;
  lb.push({name:G.name,score:G.score,level:G.level,hits:G.hits,acc,date:Date.now()});
  lb.sort((a,b)=>b.score-a.score); lb=lb.slice(0,10);
  localStorage.setItem(key,JSON.stringify(lb));
  const isNew=lb[0].date===lb.find(e=>e.date===lb[0].date)?.date&&lb[0].score===G.score;

  document.getElementById('r-icon').textContent=G.level>=4?'🏆':G.level>=2?'🏹':'🎯';
  document.getElementById('r-title').textContent=G.level>=3?'Expert Archer!':'Quiver Empty!';
  document.getElementById('r-name').textContent=G.name;
  document.getElementById('r-score').textContent=String(G.score);
  document.getElementById('r-hs').textContent=isNew?'⭐ New High Score! ⭐':'';
  document.getElementById('s-lvl').textContent=String(G.level);
  document.getElementById('s-hits').textContent=String(G.hits);
  document.getElementById('s-acc').textContent=acc+'%';
  setTimeout(()=>showScreen('result'),400);
}

// ═══════════════════════════════════════════
//  LEADERBOARD
// ═══════════════════════════════════════════
function renderLB(diff){
  const lb=JSON.parse(localStorage.getItem(`aa_lb_${diff}`)||'[]');
  const el=document.getElementById('lb-list');
  el.innerHTML='';
  if(!lb.length){el.innerHTML='<div class="lb-empty">No scores yet!<br/>Be the first to shoot 🏹</div>';return;}
  lb.forEach((e,i)=>{
    const rc=i===0?'g':i===1?'s':i===2?'b':'';
    const rs=i===0?'🏆':i===1?'🥈':i===2?'🥉':`${i+1}`;
    const row=document.createElement('div'); row.className='lb-row';
    row.innerHTML=`<span class="lb-rank ${rc}">${rs}</span><span class="lb-name">${e.name}</span><div class="lb-meta"><span class="lb-pts">${e.score}</span><span class="lb-sub">Lv.${e.level} · ${e.hits} hits · ${e.acc}%</span></div>`;
    el.appendChild(row);
  });
}

// ═══════════════════════════════════════════
//  SCREEN / CANVAS
// ═══════════════════════════════════════════
function showScreen(s){
  document.querySelectorAll('.screen').forEach(e=>e.classList.remove('active'));
  document.getElementById(`screen-${s}`).classList.add('active');
  G.screen=s;
}

function resizeCanvas(){
  canvas=document.getElementById('gc');
  const hud=document.getElementById('hud');
  const qbar=document.getElementById('qbar');
  canW=canvas.offsetWidth;
  canH=window.innerHeight-hud.offsetHeight-qbar.offsetHeight;
  canvas.width=canW;
  canvas.height=canH;
  ctx=canvas.getContext('2d');
  bow.x=80;
  bow.y=canH-80;
}

// ═══════════════════════════════════════════
//  INIT
// ═══════════════════════════════════════════
document.addEventListener('DOMContentLoaded',()=>{
  // Difficulty buttons
  document.querySelectorAll('.diff-btn').forEach(b=>{
    b.addEventListener('click',()=>{
      document.querySelectorAll('.diff-btn').forEach(x=>x.classList.remove('active'));
      b.classList.add('active'); G.diff=b.dataset.diff;
    });
  });

  // Start
  document.getElementById('btn-start').addEventListener('click',startGame);
  document.getElementById('pname').addEventListener('keydown',e=>{if(e.key==='Enter')startGame();});
  document.getElementById('btn-again').addEventListener('click',startGame);

  // Canvas mouse
  document.addEventListener('mousemove',e=>{
    if(G.screen!=='game') return;
    const c=document.getElementById('gc');
    const r=c.getBoundingClientRect();
    mouseX=e.clientX-r.left;
    mouseY=e.clientY-r.top;
  });
  document.addEventListener('click',e=>{
    if(G.screen!=='game') return;
    const c=document.getElementById('gc');
    const r=c.getBoundingClientRect();
    if(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom){
      shoot();
    }
  });

  // Touch support
  document.getElementById('gc') && document.getElementById('gc').addEventListener('touchstart',e=>{
    e.preventDefault();
    const t=e.touches[0];
    const r=document.getElementById('gc').getBoundingClientRect();
    mouseX=t.clientX-r.left; mouseY=t.clientY-r.top;
    shoot();
  },{passive:false});

  document.getElementById('gc') && document.getElementById('gc').addEventListener('touchmove',e=>{
    e.preventDefault();
    const t=e.touches[0];
    const r=document.getElementById('gc').getBoundingClientRect();
    mouseX=t.clientX-r.left; mouseY=t.clientY-r.top;
  },{passive:false});

  // Leaderboard
  document.getElementById('btn-lb-main').addEventListener('click',()=>{
    renderLB(G.diff);
    document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('active',t.dataset.diff===G.diff));
    showScreen('leaderboard');
  });
  document.getElementById('btn-lb-result').addEventListener('click',()=>{
    renderLB(G.diff);
    document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('active',t.dataset.diff===G.diff));
    showScreen('leaderboard');
  });
  document.querySelectorAll('.tab').forEach(b=>{
    b.addEventListener('click',()=>{
      document.querySelectorAll('.tab').forEach(x=>x.classList.remove('active'));
      b.classList.add('active'); renderLB(b.dataset.diff);
    });
  });
  document.getElementById('btn-back').addEventListener('click',()=>showScreen('welcome'));

  // Resize
  window.addEventListener('resize',()=>{ if(G.screen==='game') resizeCanvas(); });
});
