// Fortzone — original 15-player arena inspired by 2V2-style build-and-shoot games.
const canvas=document.getElementById('game');
const ctx=canvas.getContext('2d');
const menu=document.getElementById('menu'),hud=document.getElementById('hud'),gameOver=document.getElementById('gameOver');
const clamp=(v,a,b)=>Math.max(a,Math.min(b)), rand=(a,b)=>a+Math.random()*((b-a));

let W=innerWidth,H=innerHeight,gameRunning=false,last=0;
let player,enemies=[],builds=[],particles=[],tracers=[],keys={};
let mouse={x:0,y:0,down:false},camera={x:0,y:0},kills=0,shake=0;

const weapons=[
 {name:'PISTOLET',mag:12,ammo:12,reserve:72,damage:34,delay:.28,spread:.025,color:'#aab7cd'},
 {name:'FUSIL D’ASSAUT',mag:30,ammo:30,reserve:180,damage:19,delay:.09,spread:.055,color:'#6682ad'},
 {name:'FUSIL À POMPE',mag:5,ammo:5,reserve:40,damage:12,delay:.7,spread:.16,pellets:7,color:'#d39548'},
 {name:'SNIPER',mag:5,ammo:5,reserve:35,damage:100,delay:1.15,spread:.008,color:'#54aaa1'}
];
let weaponIndex=1,fireWait=0,reloading=0;

function resize(){W=innerWidth;H=innerHeight;canvas.width=W*devicePixelRatio;canvas.height=H*devicePixelRatio;canvas.style.width=W+'px';canvas.style.height=H+'px';ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0)}
addEventListener('resize',resize);resize();

function makeCharacter(x,dir=1){return{x,y:300,vx:0,vy:0,w:34,h:54,hp:100,shield:50,fire:rand(.5,1.5),dir,grounded:false,alive:true,moveDir:rand(0,1)<.5?-1:1}}

function start(){
 player=makeCharacter(0,1);enemies=[];builds=[];particles=[];tracers=[];kills=0;weaponIndex=1;
 weapons.forEach(w=>w.ammo=w.mag);fireWait=0;reloading=0;
 for(let i=0;i<14;i++){let angle=i/14*Math.PI*2;enemies.push(makeCharacter(Math.cos(angle)*rand(300,900),Math.sin(angle)>0?-1:1))}
 gameRunning=true;menu.hidden=true;gameOver.hidden=true;hud.hidden=false;updateHud();last=performance.now();updateAlive();requestAnimationFrame(loop);
}
document.getElementById('play').onclick=start;document.getElementById('again').onclick=start;

addEventListener('keydown',e=>{const k=e.key.toLowerCase();keys[k]=true;if(k===' ')e.preventDefault();if(k==='e')reload();if(k==='a')placeBuild();if('1234'.includes(k))selectWeapon(+k-1)});
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
addEventListener('mousemove',e=>{mouse.x=e.clientX;mouse.y=e.clientY});
addEventListener('mousedown',e=>{if(e.button===0)mouse.down=true});
addEventListener('mouseup',e=>{if(e.button===0)mouse.down=false});
addEventListener('wheel',e=>selectWeapon((weaponIndex+(e.deltaY>0?1:-1)+4)%4));

function selectWeapon(i){weaponIndex=i;document.getElementById('weaponName').textContent=weapons[i].name;updateHud()}
function reload(){const w=weapons[weaponIndex];if(reloading||w.ammo===w.mag||w.reserve<=0)return;reloading=1.35;document.getElementById('reloadText').textContent='RECHARGEMENT…'}
function placeBuild(){if(!gameRunning)return;const wx=worldMouseX(),wy=worldMouseY();builds.push({type:'wall',x:Math.round((wx-25)/50)*50,y:Math.max(300,Math.round((wy-75)/50)*50),w:50,h:150,hp:250})}
function worldMouseX(){return mouse.x+camera.x}function worldMouseY(){return mouse.y+camera.y}

function fire(shooter){
 const w=weapons[weaponIndex],sx=shooter.x+shooter.w/2,sy=shooter.y+18;
 let tx,ty;
 if(shooter===player){if(reloading||fireWait>0||w.ammo<=0){if(w.ammo<=0)reload();return}w.ammo--;fireWait=w.delay;tx=worldMouseX();ty=worldMouseY();updateHud()}else{tx=player.x+player.w/2;ty=player.y+22}
 const pellets=w.pellets||1;
 for(let i=0;i<pellets;i++){const a=Math.atan2(ty-sy,tx-sx)+(Math.random-.5)*(shooter===player?w.spread:.12),dx=Math.cos(a),dy=Math.sin(a);let hit=null,best=900;
  for(let d=0;d<900;d+=6){const x=sx+dx*d,y=sy+dy*d;if(builds.some(b=>x>b.x&&x<b.x+b.w&&y>b.y&&y<b.y+b.h)){best=d;break}
   const targets=shooter===player?enemies:[player];for(const t of targets){if(t.alive&&d>12&&Math.abs(x-(t.x+t.w/2))<t.w/2&&Math.abs(y-(t.y+t.h/2))<t.h/2){hit=t;best=d;break}}if(hit)break}
  const ex=sx+dx*best,ey=sy+dy*best;tracers.push({x1:sx,y1:sy,x2:ex,y2:ey,life:.08,color:w.color});if(hit){hurt(hit,w.damage);burst(ex,ey,w.color)}
 }
}

function hurt(target,damage){if(!target.alive)return;if(target.shield>0){const a=Math.min(target.shield,damage);target.shield-=a;damage-=a}target.hp=Math.max(0,target.hp-damage);shake=4;
 if(target===player&&target.hp<=0)finish(false);if(target!==player&&target.hp<=0){target.alive=false;kills++;updateAlive();document.getElementById('kills').textContent=kills;if(enemies.every(e=>!e.alive))finish(true)}updateHud()}
function burst(x,y,color){for(let i=0;i<5;i++)particles.push({x,y,vx:(Math.random-.5)*180,vy:(Math.random-.5)*180,life:.3,color})}
function updateAlive(){document.getElementById('alive').textContent=1+enemies.filter(e=>e.alive).length}
function finish(win){gameRunning=false;hud.hidden=true;gameOver.hidden=false;document.getElementById('endTitle').textContent=win?'VICTOIRE':'ÉLIMINÉ';document.getElementById('result').textContent='Éliminations : '+kills}

function update(dt){if(!gameRunning)return;fireWait=Math.max(0,fireWait-dt);
 if(reloading>0){reloading-=dt;if(reloading<=0){const w=weapons[weaponIndex],n=Math.min(w.mag-w.ammo,w.reserve);w.ammo+=n;w.reserve-=n;document.getElementById('reloadText').textContent='';updateHud()}}

 const left=keys.q||keys.z,right=keys.d,sprint=keys.shift;
 player.vx=(right?260:0)-(left?260:0)*(sprint?1.35:1);
 if((keys[' ']||keys.arrowup)&&player.grounded){player.vy=-620;player.grounded=false}
 if(mouse.down)fire(player);
 player.vy+=1500*dt;player.x+=player.vx*dt;player.y+=player.vy*dt;groundCharacter(player);

 for(const bot of enemies){if(!bot.alive)continue;bot.fire-=dt;const dx=player.x-bot.x,dist=Math.abs(dx);bot.moveDir*=Math.random()<.002?-1:1;bot.vx=clamp(dx/10,-110,110)+(dist<260?bot.moveDir*45:0);bot.vy+=1500*dt;bot.x+=bot.vx*dt;bot.y+=bot.vy*dt;groundCharacter(bot);if(bot.fire<=0&&dist<650){bot.fire=rand(.7,1.7);fire(bot)}}

 camera.x+=(clamp(player.x-W/2,-1600,1600)-camera.x)*Math.min(1,dt*7);camera.y+=(clamp(player.y-H*.55,-100,80)-camera.y)*Math.min(1,dt*7);
 for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=400*dt;if(p.life<=0)particles.splice(i,1)}for(let i=tracers.length-1;i>=0;i--){tracers[i].life-=dt;if(tracers[i].life<=0)tracers.splice(i,1)}shake*=.85;
}

function groundCharacter(c){c.grounded=false;let ground=c.y+c.h;if(ground>600){c.y=600-c.h;c.vy=0;c.grounded=true}for(const b of builds){if(c.x+c.w>b.x&&c.x<b.x+b.w&&ground>=b.y&&c.y+c.h-b.vy*.016<=b.y){c.y=b.y-c.h;c.vy=0;c.grounded=true}}}

function drawBackground(){ctx.fillStyle='#79bbea';ctx.fillRect(0,0,W,H);ctx.save();ctx.translate(-camera.x*.25,-camera.y*.15);ctx.fillStyle='#fff';ctx.globalAlpha=.55;for(let i=-200;i<2100;i+=260){ctx.beginPath();ctx.arc(i,130+(i%3)*35,38,0,Math.PI*2);ctx.fill()}ctx.restore()}
function draw(){ctx.clearRect(0,0,W,H);ctx.save();ctx.translate(rand(-shake,shake),rand(-shake,shake));drawBackground();ctx.save();ctx.translate(-camera.x,-camera.y);
 ctx.fillStyle='#67a84e';ctx.fillRect(-1600,600,3200,400);ctx.fillStyle='#89c56d';ctx.fillRect(-1600,600,3200,18);ctx.fillStyle='rgba(0,0,0,.08)';ctx.fillRect(-1600,618,3200,382);
 ctx.fillStyle='#416d3d';for(let i=-1200;i<1300;i+=180){ctx.fillRect(i,530,12,70);ctx.beginPath();ctx.arc(i+6,510,42,0,Math.PI*2);ctx.fill()}
 for(let i=-1400;i<1600;i+=220){ctx.fillStyle='#c58b51';ctx.fillRect(i,560,150,40);ctx.fillStyle='#8c6038';ctx.fillRect(i+15,600,14,18);ctx.fillRect(i+120,600,14,18)}
 for(const b of builds){ctx.fillStyle='#d4a95c';ctx.strokeStyle='#4d6a73';ctx.lineWidth=3;ctx.fillRect(b.x,b.y,b.w,b.h);ctx.strokeRect(b.x,b.y,b.w,b.h)}
 if(player.alive)drawCharacter(player,'#24a5a0','#ffd34d');for(const e of enemies)if(e.alive)drawCharacter(e,'#6b74d4','#ff6d70');
 for(const t of tracers){ctx.strokeStyle=t.color;ctx.globalAlpha=Math.min(1,t.life/.08);ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(t.x1,t.y1);ctx.lineTo(t.x2,t.y2);ctx.stroke();ctx.globalAlpha=1}for(const p of particles){ctx.globalAlpha=Math.max(0,p.life/.3);ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,4,4)}ctx.restore();ctx.restore()}
function drawCharacter(c,body,accent){ctx.save();ctx.translate(c.x+c.w/2,c.y);ctx.fillStyle='#263957';ctx.fillRect(-13,32,10,22);ctx.fillRect(3,32,10,22);ctx.fillStyle=body;ctx.fillRect(-17,10,34,26);ctx.fillStyle=accent;ctx.fillRect(-17,8,34,7);ctx.fillStyle='#e5b18a';ctx.beginPath();ctx.arc(0,2,12,0,Math.PI*2);ctx.fill();ctx.fillStyle='#30283d';ctx.beginPath();ctx.arc(0,-2,12,Math.PI,0);ctx.fill();ctx.fillStyle='#20283a';ctx.fillRect(c.dir>0?10:-25,16,25,7);ctx.restore()}

function updateHud(){const w=weapons[weaponIndex];document.getElementById('health').textContent=Math.ceil(player?player.hp:100);document.getElementById('shield').textContent=Math.ceil(player?player.shield:50);document.getElementById('healthFill').style.width=(player?player.hp:100)+'%';document.getElementById('shieldFill').style.width=(player?player.shield:50)*2+'%';document.getElementById('weaponName').textContent=w.name;document.getElementById('mag').textContent=w.ammo;document.getElementById('reserve').textContent=w.reserve}
function loop(now){const dt=Math.min(.033,(now-last)/1000||0);last=now;update(dt);draw();if(gameRunning)requestAnimationFrame(loop)}
