const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

let w, h, running = false, last = 0, kills = 0;
const keys = {};
const player = { x: 0, y: 0, angle: 0, hp: 100, shield: 50, ammo: 30, reserve: 120, reload: 0, invincible: 0 };
let enemies = [], bullets = [], particles = [], pickups = [];

function resize() { w = canvas.width = innerWidth * devicePixelRatio; h = canvas.height = innerHeight * devicePixelRatio; canvas.style.width = innerWidth+'px'; canvas.style.height = innerHeight+'px'; }
addEventListener('resize', resize); resize();

const rand = (a,b) => a + Math.random()*(b-a);

function start() {
  running = true; kills = 0;
  Object.assign(player, {x:0,y:0,angle:0,hp:100,shield:50,ammo:30,reserve:120,reload:0,invincible:0});
  enemies=[]; bullets=[]; particles=[]; pickups=[];
  for (let i=0;i<8;i++) spawnEnemy();
  document.getElementById('menu').hidden = true;
  document.getElementById('gameOver').hidden = true;
  document.getElementById('hud').hidden = false;
  updateHud();
}

function spawnEnemy() {
  const angle = rand(0,Math.PI*2), dist = rand(400,900);
  enemies.push({x:player.x+Math.cos(angle)*dist,y:player.y+Math.sin(angle)*dist,hp:60,angle:0,cooldown:rand(.5,2),phase:rand(0,6)});
}

function shoot() {
  if (!running || player.reload) return;
  if (player.ammo <= 0) { reload(); return; }
  player.ammo--;
  bullets.push({x:player.x,y:player.y,vx:Math.cos(player.angle)*700,vy:Math.sin(player.angle)*700,life:.9,enemy:false});
  for(let i=0;i<4;i++) particles.push({x:player.x+Math.cos(player.angle)*20,y:player.y+Math.sin(player.angle)*20,vx:rand(-80,80),vy:rand(-80,80),life:.18,color:'#ffe35b'});
  updateHud();
}
function reload() { if(player.reload || player.reserve<=0 || player.ammo>=30) return; player.reload=1.2; }

addEventListener('keydown', e => { keys[e.key.toLowerCase()] = true; if(e.key.toLower()){} if(e.key.toLowerCase()==='r') reload(); });
addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);
canvas.addEventListener('mousemove', e => { if(!running)return; const sx=innerWidth/2, sy=innerHeight/2; player.angle=Math.atan2(e.clientY-sy,e.clientX-sx); });
canvas.addEventListener('mousedown', shoot);
canvas.addEventListener('touchstart', e => { if(!running)return; shoot(); }, {passive:true});
canvas.addEventListener('touchmove', e => { if(!running)return; const t=e.touches[0]; player.angle=Math.atan2(t.clientY-innerHeight/2,t.clientX-innerWidth/2); }, {passive:false});
document.getElementById('play').onclick=start;
document.getElementById('again').onclick=start;

function updateHud() {
  document.getElementById('hp').textContent=Math.max(0,Math.ceil(player.hp));
  document.getElementById('sp').textContent=Math.max(0,Math.ceil(player.shield));
  document.getElementById('health').firstElementChild.style.width=player.hp+'%';
  document.getElementById('shield').firstElementChild.style.width=(player.shield/50*100)+'%';
  document.getElementById('mag').textContent=player.ammo;
  document.getElementById('killCount').textContent=kills;
}

function damage(amount) {
  if(player.invincible>0) return;
  if(player.shield>0) { const absorbed=Math.min(player.shield,amount); player.shield-=absorbed; amount-=absorbed; }
  player.hp-=amount; player.invincible=.12; updateHud();
  if(player.hp<=0) endGame();
}
function endGame() {
  running=false; document.getElementById('hud').hidden=true; document.getElementById('gameOver').hidden=false;
  document.getElementById('result').textContent='Éliminations : '+kills;
}

function update(dt) {
  let dx=0,dy=0;
  if(keys.z||keys.w)dy-=1; if(keys.s)dy+=1; if(keys.q||keys.a)dx-=1; if(keys.d)dx+=1;
  const len=Math.hypot(dx,dy)||1; if(dx||dy){ dx=dx/len*220*dt; dy=dy/len*220*dt; player.x+=dx; player.y+=dy; }
  if(player.reload>0){ player.reload-=dt; if(player.reload<=0){ const need=30-player.ammo, take=Math.min(need,player.reserve); player.ammo+=take; player.reserve-=take; player.reload=0; updateHud(); } }
  player.invincible=Math.max(0,player.invincible-dt);

  for(let i=bullets.length-1;i>=0;i--) {
    const b=bullets[i]; b.x+=b.vx*dt; b.y+=b.vy*dt; b.life-=dt;
    if(b.life<=0){bullets.splice(i,1);continue;}
    if(!b.enemy){
      for(let j=enemies.length-1;j>=0;j--){ const e=enemies[j]; if(Math.hypot(b.x-e.x,b.y-e.y)<24){ enemies.splice(j,1); bullets.splice(i,1); kills++; updateHud(); for(let p=0;p<16;p++)particles.push({x:e.x,y:e.y,vx:rand(-160,160),vy:rand(-160,160),life:rand(.25,.6),color:'#ffcf5a'}); if(Math.random()<.25)pickups.push({x:e.x,y:e.y,type:Math.random()<.5?'shield':'ammo'}); if(enemies.length<8&&Math.random()<.7)setTimeout(spawnEnemy,700); break; } }
    } else if(Math.hypot(b.x-player.x,b.y-player.y)<22){ bullets.splice(i,1); damage(8); }
  }
  enemies.forEach(e=>{
    e.phase+=dt; e.cooldown-=dt;
    const dx=player.x-e.x,dy=player.y-e.y,dist=Math.hypot(dx,dy)||1; e.angle=Math.atan2(dy,dx);
    if(dist>170) {e.x+=dx/dist*75*dt;e.y+=dy/dist*75*dt;} else if(dist<110){e.x-=dx/dist*45*dt;e.y-=dy/dist*45*dt;}
    if(dist<650 && e.cooldown<=0){e.cooldown=rand(.8,1.7);bullets.push({x:e.x,y:e.y,vx:dx/dist*430,vy:dy/dist*430,life:1.5,enemy:true});}
  });
  for(let i=pickups.length-1;i>=0;i--){ const p=pickups[i]; if(Math.hypot(p.x-player.x,p.y-player.y)<28){ if(p.type==='shield')player.shield=Math.min(50,player.shield+25); else player.reserve=Math.min(120,player.reserve+30); pickups.splice(i,1); updateHud(); } }
  particles.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;}); particles=particles.filter(p=>p.life>0);
}

function draw() {
  ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);
  const cw=innerWidth,ch=innerHeight;
  ctx.fillStyle='#69b9dc'; ctx.fillRect(0,0,cw,ch);
  ctx.save(); ctx.translate(cw/2-player.x,ch/2-player.y);

  ctx.fillStyle='#6fae55';
  for(let x=-2000;x<2000;x+=100) for(let y=-2000;y<2000;y+=100){ ctx.fillRect(x,y,98,98); ctx.fillStyle=((x+y)/100%2)?'#74b85c':'#69ac51'; }
  ctx.fillStyle='#567f43'; ctx.fillRect(-2000,-2000,4000,70); ctx.fillRect(-2000,1930,4000,70); ctx.fillRect(-2000,-2000,70,4000); ctx.fillRect(1930,-2000,70,4000);

  ctx.fillStyle='#9d7445';
  [[-500,-300],[420,-460],[650,250],[-650,500],[-100,700]].forEach(([x,y])=>{ctx.fillRect(x-20,y-20,40,40);ctx.fillStyle='#755638';ctx.fillRect(x-18,y-18,36,36);ctx.fillStyle='#d89c59';ctx.fillRect(x-14,y-18,28,8);ctx.fillStyle='#9d7445';});

  pickups.for.forEach?.(()=>{});
  pickups.forEach(p=>{ ctx.fillStyle=p.type==='shield'?'#54aaff':'#ffe34d'; ctx.beginPath();ctx.arc(p.x,p.y,12,0,Math.PI*2);ctx.fill();ctx.fillStyle='white';ctx.font='bold 12px Arial';ctx.textAlign='center';ctx.fillText(p.type==='shield'?'+':'A',p.x,p.y+4); });

  enemies.forEach(e=>{
    ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.angle);
    ctx.fillStyle='#4b315f';ctx.beginPath();ctx.arc(0,0,20,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#2a203a';ctx.fillRect(-12,-7,30,14);
    ctx.fillStyle='#ef5e68';ctx.beginPath();ctx.arc(-5,-5,4,0,Math.PI*2);ctx.fill();ctx.restore();
  });
  bullets.forEach(b=>{ctx.fillStyle=b.enemy?'#ff4e4e':'#fff49a';ctx.beginPath();ctx.arc(b.x,b.y,4,0,Math.PI*2);ctx.fill();});

  ctx.save();ctx.translate(player.x,player.y);ctx.rotate(player.angle);
  ctx.fillStyle='#d8e5ff';ctx.beginPath();ctx.arc(0,0,21,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#314875';ctx.fillRect(-13,-14,26,28);
  ctx.fillStyle='#ffcf55';ctx.fillRect(10,-5,28,10);
  ctx.fillStyle='#24304a';ctx.beginPath();ctx.moveTo(24,-5);ctx.lineTo(40,-3);ctx.lineTo(40,3);ctx.lineTo(24,5);ctx.fill();ctx.restore();
  particles.forEach(p=>{ctx.globalAlpha=Math.max(0,p.life*3);ctx.fillStyle=p.color;ctx.fillRect(p.x-3,p.y-3,6,6);});ctx.globalAlpha=1;
  ctx.restore();
}

function loop(t) {
  const dt=Math.min(.033,(t-last)/1000||0); last=t;
  if(running) update(dt);
  draw(); requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
