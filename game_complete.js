
// MadMaxCat — Complete Edition (large but organized JS)
// This script implements: world, player, movement, skins, shop, items, quests, bosses, particles, sounds,
// balanced XP/prices, achievements, local & Firebase leaderboard integration (client-side scaffold).

/* ------------------ Basic setup ------------------ */
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

// Balanced constants
const BAL = {
  xpTree: 18, xpRock: 28, coinsPerLevel: 60, baseXpNeed: 120
};

// assets mapping (assets are provided in /assets)
const ASSETS = {
  base: 'assets/avatar_base.png',
  astronaut: 'assets/avatar_astronaut.png',
  warrior: 'assets/avatar_warrior.png',
  futuristic: 'assets/avatar_futuristic.png',
  particle: 'assets/particle.png',
  coin: 'assets/coin.png',
  bgMusic: 'assets/bg_music.ogg',
  sfxRoar: 'assets/sfx_roar.ogg',
  sfxScratch: 'assets/sfx_scratch.ogg',
  boss: 'assets/boss.png',
};

const IMG = {};
Object.keys(ASSETS).forEach(k=>{ const im = new Image(); im.src = ASSETS[k]; IMG[k]=im; });

// world generation
const WORLD_W = 80, WORLD_H = 50;
const tiles = new Array(WORLD_W*WORLD_H).fill(0); // 0 grass,1 water,2 sand,3 tree,4 rock
function genWorld(){ for(let y=0;y<WORLD_H;y++) for(let x=0;x<WORLD_W;x++){ const r=Math.random(); tiles[y*WORLD_W+x] = r<0.06?1:(r<0.09?2:(r<0.15?3:(r<0.17?4:0))); } }
genWorld();

// player state
const player = { x:Math.floor(WORLD_W/2), y:Math.floor(WORLD_H/2), hp:100, energy:100, xp:0, level:1, coins:0, skin:'base', equipped:null, roarCD:0, scratchCD:0 };
const inv = { wood:0, stone:0 };

// items + weapons + bosses + quests
const ITEMS = {
  sword:{name:'Espada',price:200,req:3,atk:8},
  laser:{name:'Pistola Láser',price:650,req:9,atk:20},
  armor:{name:'Armadura',price:480,req:6,def:10},
  pickaxe:{name:'Pico',price:120,req:2,gather:1.6},
  axe:{name:'Hacha',price:120,req:2,gather:1.6}
};

const BOSSES = [
  {id:'stone_golem', name:'Gólem de Piedra', lvlReq:6, hp:220, reward:{coins:250, xp:220}},
  {id:'skylord', name:'Señor del Cielo', lvlReq:12, hp:420, reward:{coins:600, xp:520}}
];

const QUESTS = [
  {id:'collect_wood', title:'Recolecta madera', desc:'Reúne 20 piezas de madera', progress:() => inv.wood || 0, goal:20, reward:{xp:80, coins:80}},
  {id:'defeat_golem', title:'Derrota al Gólem', desc:'Derrota al jefe Gólem de Piedra (lvl6)', progress:()=>0, goal:1, reward:{xp:300, coins:300}, requiresBoss:'stone_golem'}
];

// achievements
const ACH = [
  {id:'first_tree', name:'Primer árbol', desc:'Corta tu primer árbol', unlocked:false},
  {id:'builder', name:'Constructor', desc:'Coloca 10 estructuras', unlocked:false},
  {id:'lvl10', name:'Ascenso', desc:'Llegar a nivel 10', unlocked:false}
];

// UI refs
const inventoryList = document.getElementById('inventoryList');
const skinsList = document.getElementById('skinsList');
const shopList = document.getElementById('shopList');
const questList = document.getElementById('questList');
const bossList = document.getElementById('bossList');
const leadList = document.getElementById('leadList');
const xpDom = document.getElementById('xp');
const hpDom = document.getElementById('hp');
const energyDom = document.getElementById('energy');
const coinsDom = document.getElementById('coins');
const preview = document.getElementById('preview');
const notif = document.getElementById('notif');

// Particles system
const particles = [];
function spawnParticle(x,y,color='#ffb86b',count=16){ for(let i=0;i<count;i++){ particles.push({x,y,vx:(Math.random()-0.5)*3,vy:(Math.random()-1.5)*3,life:40+Math.random()*40,size:4+Math.random()*6,color}); } }
function updateParticles(){ for(let i=particles.length-1;i>=0;i--){ const p=particles[i]; p.x+=p.vx; p.y+=p.vy; p.vy+=0.06; p.life--; if(p.life<=0) particles.splice(i,1); } }

// Audio (WebAudio simple tones + placeholders for files)
let audioCtx = null;
function initAudio(){ if(audioCtx) return; audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }
function playTone(freq, dur=0.12, type='sine'){ try{ initAudio(); const o = audioCtx.createOscillator(); const g = audioCtx.createGain(); o.type=type; o.frequency.value=freq; g.gain.value=0.06; o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime+dur); }catch(e){} }

// balanced XP and leveling
function xpNeeded(lv){ return BAL.baseXpNeed + (lv-1)*80; }
function checkLevel(){ while(player.xp >= xpNeeded(player.level)){ player.xp -= xpNeeded(player.level); player.level++; player.coins += BAL.coinsPerLevel; spawnParticle(player.x*10, player.y*10,'#7cffb2',80); showNotif('Subiste de nivel: '+player.level); playTone(880,0.16,'sine'); if(player.level>=10) unlockAch('lvl10'); } }

// actions: gather, roar, scratch
function gatherAt(px,py){
  if(px<0||py<0||px>=WORLD_W||py>=WORLD_H) return;
  const t = tiles[py*WORLD_W+px];
  if(t===3){ const gain = Math.floor(2 + Math.random()*3); inv.wood += gain; player.xp += BAL.xpTree; tiles[py*WORLD_W+px]=0; spawnParticle(px*10+8,py*10+8); playTone(560,0.08,'square'); unlockAch('first_tree'); showNotif('Madera +'+gain); }
  else if(t===4){ const gain = Math.floor(1 + Math.random()*3); inv.stone += gain; player.xp += BAL.xpRock; tiles[py*WORLD_W+px]=0; spawnParticle(px*10+8,py*10+8,'#c7c7c7'); playTone(320,0.08,'sawtooth'); showNotif('Piedra +'+gain); }
  else { if(Math.random()<0.08){ const c = 6 + Math.floor(Math.random()*16); player.coins += c; showNotif('Coins +'+c); playTone(1200,0.05,'triangle'); } }
  checkLevel(); refreshUI(); saveGame();
}

function doRoar(){ if(player.roarCD>0) return; player.roarCD=240; player.xp += 8; spawnParticle(player.x*10, player.y*10,'#ffd27a',40); showNotif('Rugido: XP bonus'); playTone(180,0.18,'sine'); checkLevel(); saveGame(); }
function doScratch(){ if(player.scratchCD>0) return; player.scratchCD=60; player.xp += 6; spawnParticle(player.x*10, player.y*10,'#ff9aa2',28); showNotif('Arañazo: XP +6'); playTone(1200,0.06,'square'); checkLevel(); saveGame(); }

// shop, equip, skins
const SKINS = [
  {id:'base',name:'Base',lvl:1,img:ASSETS.base},
  {id:'astronaut',name:'Astronauta',lvl:5,img:ASSETS.astronaut},
  {id:'warrior',name:'Guerrero',lvl:10,img:ASSETS.warrior},
  {id:'futuristic',name:'Futurista',lvl:15,img:ASSETS.futuristic}
];

function buyItem(key){ const it=ITEMS[key]; if(player.level<it.req){ alert('Necesitas nivel '+it.req); return; } if(player.coins<it.price){ alert('No tienes monedas'); return; } player.coins -= it.price; inv[key] = (inv[key]||0)+1; showNotif('Comprado: '+it.name); saveGame(); refreshUI(); }
function equipItem(key){ if((inv[key]||0)<=0){ alert('No tienes ese item'); return; } player.equipped = key; showNotif('Equipado: '+key); saveGame(); refreshUI(); }
function equipSkin(id){ const s = SKINS.find(x=>x.id===id); if(player.level < s.lvl){ alert('Desbloquea nivel '+s.lvl); return; } player.skin = id; showNotif('Skin equipada: '+s.name); saveGame(); refreshUI(); }

// quests and boss system (simplified)
// boss battle is agnostic and triggers a simple fight simulation
function attemptBossFight(bossId){
  const boss = BOSSES.find(b=>b.id===bossId); if(!boss) return;
  if(player.level < boss.lvlReq){ alert('Necesitas nivel '+boss.lvlReq); return; }
  // simulate fight: player atk = base + weapon, boss hp reduced; simple RNG
  const playerAtk = 8 + (player.equipped && ITEMS[player.equipped] ? ITEMS[player.equipped].atk || 0 : 0);
  let bossHp = boss.hp;
  let rounds=0;
  while(bossHp>0 && rounds<100){
    bossHp -= Math.max(1, playerAtk + Math.floor(Math.random()*6)); // player's strike
    if(bossHp<=0) break;
    // boss strikes back
    player.hp -= Math.max(2, Math.floor(Math.random()*12));
    rounds++;
    if(player.hp <= 0) break;
  }
  if(player.hp > 0 && bossHp <= 0){
    // victory
    player.coins += boss.reward.coins; player.xp += boss.reward.xp;
    showNotif('Derrotaste a '+boss.name+'! Recompensas: '+boss.reward.coins+' coins');
    spawnParticle(player.x*10, player.y*10,'#ffd27a',80); checkLevel(); saveGame();
    // mark quest progress if needed
  } else {
    showNotif('Has sido derrotado por '+boss.name+'... recupera y vuelve a intentar');
    player.hp = Math.max(10, Math.floor(player.hp/2)); saveGame();
  }
}

// achievements
function unlockAch(id){ const a = ACH.find(x=>x.id===id); if(a && !a.unlocked){ a.unlocked = true; showNotif('Logro desbloqueado: '+a.name); saveGame(); refreshUI(); } }

// leaderboards: local + Firebase scaffold
const LB_KEY = 'mmc_complete_leaderboard_v1';
function loadLeaderboard(){ const raw = localStorage.getItem(LB_KEY); return raw ? JSON.parse(raw) : []; }
function saveLeaderboard(lb){ localStorage.setItem(LB_KEY, JSON.stringify(lb)); }
function addScore(name, score){ const lb = loadLeaderboard(); lb.push({name,score,date:Date.now()}); lb.sort((a,b)=>b.score-a.score); if(lb.length>100) lb.length=100; saveLeaderboard(lb); refreshLeaderboard(); }
function refreshLeaderboard(){ const lb = loadLeaderboard(); leadList.innerHTML=''; lb.slice(0,30).forEach((e,i)=>{ const el = document.createElement('div'); el.className='invItem'; el.textContent = `${i+1}. ${e.name} — ${e.score}`; leadList.appendChild(el); }); }

// Firebase scaffold: uses FIREBASE_CONFIG from firebase-config.example.js if user fills it
async function initFirebaseIfAvailable(){
  if(typeof FIREBASE_CONFIG === 'undefined') return false;
  // load firebase scripts dynamically
  const s1 = document.createElement('script'); s1.src='https://www.gstatic.com/firebasejs/9.22.1/firebase-app-compat.js'; document.head.appendChild(s1);
  const s2 = document.createElement('script'); s2.src='https://www.gstatic.com/firebasejs/9.22.1/firebase-database-compat.js'; document.head.appendChild(s2);
  await new Promise(r=>setTimeout(r,1200)); // wait for scripts to load (simple)
  try{
    const app = firebase.initializeApp(FIREBASE_CONFIG);
    const db = firebase.database();
    window._mmc_firebase = {app, db};
    console.log('Firebase inicializado');
    return true;
  }catch(e){ console.warn('Firebase init failed', e); return false; }
}

async function pushScoreToFirebase(name, score){
  if(!window._mmc_firebase) { alert('Firebase no configurado.'); return; }
  const db = window._mmc_firebase.db;
  const ref = db.ref('/leaderboard_v1');
  const newRef = ref.push();
  await newRef.set({name,score,date:Date.now()});
  alert('Score enviado a Firebase');
}

// simple UI update function
function refreshUI(){
  inventoryList.innerHTML=''; Object.entries(inv).forEach(([k,v])=>{ const el=document.createElement('div'); el.className='invItem'; el.innerHTML = `<strong>${k}</strong> x${v}`; inventoryList.appendChild(el); });
  skinsList.innerHTML=''; SKINS.forEach(s=>{ const unlocked = player.level>=s.lvl; const el=document.createElement('div'); el.className='skinItem'; const img=document.createElement('img'); img.src=s.img; el.appendChild(img); const info=document.createElement('div'); info.style.flex='1'; info.innerHTML=`<strong>${s.name}</strong><div>Desbloquea nivel ${s.lvl}</div>`; el.appendChild(info); const btn=document.createElement('button'); btn.textContent=unlocked?'Equipar':'Bloqueado'; btn.disabled=!unlocked; btn.onclick=()=>{ if(unlocked) { player.skin = s.id; previewSkin(s.id); saveGame(); refreshUI(); } }; el.appendChild(btn); skinsList.appendChild(el); });
  shopList.innerHTML=''; Object.entries(ITEMS).forEach(([k,v])=>{ const el=document.createElement('div'); el.className='shopItem'; const info=document.createElement('div'); info.style.flex='1'; info.innerHTML=`<strong>${v.name}</strong><div>Precio: ${v.price} · Req Lv ${v.req}</div>`; const btn=document.createElement('button'); btn.textContent='Comprar'; btn.onclick=()=>buyItem(k); el.appendChild(info); el.appendChild(btn); shopList.appendChild(el); });
  questList.innerHTML=''; QUESTS.forEach(q=>{ const el=document.createElement('div'); el.className='questItem'; const prog = q.progress(); el.innerHTML=`<strong>${q.title}</strong><div>${q.desc}</div><div style="margin-left:auto">${prog}/${q.goal}</div>`; questList.appendChild(el); });
  bossList.innerHTML=''; BOSSES.forEach(b=>{ const el=document.createElement('div'); el.className='bossItem'; el.innerHTML=`<strong>${b.name}</strong> <div style="opacity:.8">Req Lv ${b.lvlReq}</div>`; const btn=document.createElement('button'); btn.textContent='Desafiar'; btn.onclick=()=>attemptBossFight(b.id); el.appendChild(btn); bossList.appendChild(el); });
  xpDom.textContent = `★ Lv ${player.level} (${player.xp}/${xpNeeded(player.level)})`; hpDom.textContent = '❤ ' + Math.round(player.hp); energyDom.textContent = '⚡ ' + Math.round(player.energy); coinsDom.innerHTML = `<img src="assets/coin.png"/> ${player.coins}`;
  document.getElementById('equipped').textContent = player.equipped ? player.equipped : 'Ninguno';
  previewSkin(player.skin);
  refreshLeaderboard();
}

function previewSkin(id){ const s = SKINS.find(x=>x.id===id); preview.innerHTML=''; const img=document.createElement('img'); img.src = s.img; preview.appendChild(img); }

// save/load
function saveGame(){ const data = {player,inv,tiles,ACH:ACH}; localStorage.setItem('mmc_complete_save_v1', JSON.stringify(data)); }
function loadGame(){ const raw = localStorage.getItem('mmc_complete_save_v1'); if(!raw) return; try{ const d = JSON.parse(raw); Object.assign(player, d.player); Object.assign(inv, d.inv); for(let i=0;i<tiles.length;i++) tiles[i]=d.tiles[i]; if(d.ACH) d.ACH.forEach(a=>{ const loc = ACH.find(x=>x.id===a.id); if(loc) loc.unlocked = a.unlocked; }); }catch(e){ console.warn('Load fail', e); } }
loadGame(); refreshUI(); refreshLeaderboard();

// input and interactions
document.getElementById('btn-roar').onclick = ()=> doRoar();
document.getElementById('btn-scratch').onclick = ()=> doScratch();
canvas.addEventListener('click', (e)=>{ const rect = canvas.getBoundingClientRect(); const mx = e.clientX - rect.left, my = e.clientY - rect.top; const tw = canvas.width / WORLD_W, th = canvas.height / WORLD_H; const gx = Math.floor(mx / tw), gy = Math.floor(my / th); player.x = gx; player.y = gy; gatherAt(gx, gy); refreshUI(); });

// keyboard movement
window.addEventListener('keydown', (e)=>{ if(['w','a','s','d'].includes(e.key.toLowerCase())){ e.preventDefault(); if(e.key.toLowerCase()==='w' && player.y>0) player.y--; if(e.key.toLowerCase()==='s' && player.y < WORLD_H-1) player.y++; if(e.key.toLowerCase()==='a' && player.x>0) player.x--; if(e.key.toLowerCase()==='d' && player.x < WORLD_W-1) player.x++; refreshUI(); } if(e.key === ' ') gatherAt(player.x, player.y); if(e.key==='l') { const name = prompt('Tu nombre para ranking')||'Player'; addScore(name, player.coins + Math.floor(player.xp*0.5) + player.level*10); } });

// main loop
let last = performance.now();
function loop(t){ const dt = t - last; last = t; if(player.roarCD>0) player.roarCD--; if(player.scratchCD>0) player.scratchCD--; updateParticles(); draw(); requestAnimationFrame(loop); }
function draw(){ ctx.fillStyle='#00121a'; ctx.fillRect(0,0,canvas.width,canvas.height); const tw = canvas.width / WORLD_W, th = canvas.height / WORLD_H; for(let y=0;y<WORLD_H;y++){ for(let x=0;x<WORLD_W;x++){ const t = tiles[y*WORLD_W+x]; if(t===0) ctx.fillStyle='#1b6b3a'; else if(t===1) ctx.fillStyle='#0b4a7b'; else if(t===2) ctx.fillStyle='#d2c08a'; else if(t===3) ctx.fillStyle='#2f5a2b'; else ctx.fillStyle='#6e6e72'; ctx.fillRect(x*tw,y*th,tw,th); } } particles.forEach(p=>{ ctx.globalAlpha = Math.max(0, p.life/80); ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, p.size, p.size); ctx.globalAlpha = 1; }); const skinObj = SKINS.find(s=>s.id===player.skin); if(skinObj){ const img = new Image(); img.src = skinObj.img; ctx.drawImage(img, player.x*tw, player.y*th, tw, th); } }

requestAnimationFrame(loop);

// Export/import leaderboard UI
document.getElementById('exportLB').onclick = ()=>{ const data = JSON.stringify(loadLeaderboard()); navigator.clipboard.writeText(data).then(()=> alert('Leaderboard JSON copiado al portapapeles')); };
document.getElementById('importLB').onclick = ()=>{ const data = prompt('Pega JSON del ranking'); try{ const parsed = JSON.parse(data); saveLeaderboard(parsed); refreshLeaderboard(); alert('Importado'); }catch(e){ alert('JSON inválido'); } };

// README helper
console.log('MadMaxCat Complete loaded. Replace firebase-config.example.js with your Firebase config to enable global leaderboard.');
