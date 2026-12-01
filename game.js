/* Fortzone 3D — stylized original battle-arena characters, not Fortnite assets. */
const root=document.getElementById('game');
const loading=document.getElementById('loading');
let scene,camera,renderer,clock,player,playerModel,weaponModel,ground,gameRunning=false,locked=false;
let bots=[],botShots=[],tracers=[],decor=[],kills=0,toastTimer=0;
const keys={};
const raycaster=new THREE.Raycaster();
const center=new THREE.Vector2(0,0);
const worldUp=new THREE.Vector3(0,1,0);
const weapons=[
 {name:'PISTOLET',magSize:12,ammo:12,reserve:72,damage:34,rate:.32,spread:.012,range:105,auto:false,color:0x9ea9c2},
 {name:'FUSIL D’ASSAUT',magSize:30,ammo:30,reserve:180,damage:24,rate:.105,spread:.018,range:130,auto:true,color:0x37465d},
 {name:'FUSIL À POMPE',magSize:5,ammo:5,reserve:40,damage:15,rate:.72,spread:.09,range:35,pellets:8,auto:false,color:0xb76a34},
 {name:'SNIPER',magSize:5,ammo:5,reserve:35,damage:100,rate:1.05,spread:.002,range:220,auto:false,color:0x53a7a0}
];
let weaponIndex=1,fireCooldown=0,reloadTimer=0,health=100,shield=100,velocityY=0,grounded=true,mouseDown=false,yaw=0,pitch=-.08;
const rand=(a,b)=>a+Math.random()*(b-a);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function init(){
 scene=new THREE.Scene();scene.background=new THREE.Color(0x9bd3ef);scene.fog=new THREE.Fog(0x9bd3ef,90,245);
 camera=new THREE.PerspectiveCamera(70,innerWidth/innerHeight,.1,350);
 renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputEncoding=THREE.sRGBEncoding;root.appendChild(renderer.domElement);
 clock=new THREE.Clock();scene.add(new THREE.HemisphereLight(0xd8f2ff,0x597346,2.1));
 const sun=new THREE.DirectionalLight(0xfff0ce,2.4);sun.position.set(-45,70,30);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-100;sun.shadow.camera.right=100;sun.shadow.camera.top=100;sun.shadow.camera.bottom=-100;scene.add(sun);
 makeArena();makePlayer();
 addEventListener('resize',resize);addEventListener('keydown',onKeyDown);addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
 document.addEventListener('mousemove',onMouseMove);document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===renderer.domElement;});
 renderer.domElement.addEventListener('mousedown',e=>{if(e.button===0){mouseDown=true;if(gameRunning&&!locked)renderer.domElement.requestPointerLock?.();fire();}});addEventListener('mouseup',()=>mouseDown=false);
 document.getElementById('play').addEventListener('click',startGame);document.getElementById('again').addEventListener('click',startGame);
 loading.hidden=true;animate();
}
function mat(color,roughness=.82){return new THREE.MeshStandardMaterial({color,roughness});}
function cube(parent,x,y,z,sx,sy,sz,material,cast=true){const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),material);m.position.set(x,y,z);m.castShadow=cast;m.receiveShadow=true;parent.add(m);return m;}
function makeArena(){
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(260,260),mat(0x76b95a));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
 const grid=new THREE.GridHelper(260,52,0x589345,0x83c767);grid.position.y=.025;grid.material.transparent=true;grid.material.opacity=.23;scene.add(grid);
 const roadMat=mat(0x9d987b);const road=cube(scene,0,.03,0,18,.06,190,roadMat,false);road.material=roadMat;
 // Colorful low-poly trees, rocks, and small loot-like landmarks frame the battlefield.
 for(let i=0;i<58;i++){const a=rand(0,Math.PI*2),r=rand(70,119),x=Math.cos(a)*r,z=Math.sin(a)*r;if(Math.abs(x)<12)continue;const trunk=cube(scene,x,1.4,z,1.15,2.8,1.15,mat(0x76513a));const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(rand(2.4,4),1),mat([0x3e9b55,0x55ad50,0x298b62,0x72b948][i%4]));crown.position.set(x,4.2,z);crown.castShadow=true;crown.receiveShadow=true;scene.add(crown);decor.push(trunk,crown);}
 const colors=[0xe66b48,0x44a9a0,0xd5a237,0x815fc0];
 for(let i=0;i<10;i++){const a=i/10*Math.PI*2,x=Math.cos(a)*rand(36,54),z=Math.sin(a)*rand(36,54),c=colors[i%colors.length];cube(scene,x,1.5,z,rand(6,10),3,rand(6,10),mat(c));cube(scene,x,3.2,z,rand(6,10),.35,rand(6,10),mat(0x38435b));}
 // Arena boundary beacon pillars
 for(let i=0;i<24;i++){const a=i/24*Math.PI*2,x=Math.cos(a)*124,z=Math.sin(a)*124;const p=new THREE.Mesh(new THREE.CylinderGeometry(.3,.55,4,6),mat(i%2?0x24d4c2:0xffd24d));p.position.set(x,2,z);p.castShadow=true;scene.add(p);}
}
function makeCharacter(torsoColor,accentColor,seed=0){
 const g=new THREE.Group(),torso=mat(torsoColor),accent=mat(accentColor),skin=mat([0xf0bd91,0x9b6247,0xe1a77d,0xc98565][seed%4]),pants=mat([0x263957,0x463d6e,0x344c47,0x543b46][seed%4]);
 cube(g,0,1.55,0,.88,.92,.48,torso);cube(g,0,2.08,0,.9,.13,.5,accent);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.32,12,10),skin);head.position.y=2.28;head.castShadow=true;g.add(head);
 const hair=new THREE.Mesh(new THREE.SphereGeometry(.33,10,7,0,Math.PI*2,0,Math.PI*.56),mat([0x263044,0x302339,0x6a442c,0x111b2b][seed%4]));hair.position.y=2.37;hair.castShadow=true;g.add(hair);
 for(const side of [-1,1]){cube(g,side*.26,.86,0,.27,.68,.32,pants);cube(g,side*.26,.28,.05,.31,.18,.48,accent);const arm=cube(g,side*.59,1.55,0,.25,.72,.28,torso);arm.rotation.z=side*-.12;}
 // Bright shoulder stripe and backpack give each bot a readable, toy-like silhouette.
 cube(g,0,1.62,-.3,.52,.52,.22,accent);cube(g,0,1.49,.29,.26,.45,.2,mat(0x323d56));
 const gun=cube(g,.57,1.38,.36,.19,.16,.78,mat(0x20283a));gun.rotation.x=-.04;
 g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});return g;
}
function makePlayer(){player=new THREE.Group();playerModel=makeCharacter(0x25a9a0,0xffd34d,0);player.add(playerModel);scene.add(player);}
function newBot(i){
 const a=rand(0,Math.PI*2),r=rand(24,105),colors=[0x4f78df,0xe85368,0x8e59cf,0xe09632,0x29a88c,0xd64b9b,0x71819a,0x4eafc4];
 const model=makeCharacter(colors[i%colors.length],[0xffd34d,0x62e4cd,0xff806d,0xe6eaff][i%4],i+1);model.scale.setScalar(rand(.88,1.12));model.position.set(Math.cos(a)*r,0,Math.sin(a)*r);scene.add(model);
 return {model,hp:100,maxHp:100,fire:rand(1,5),wander:rand(0,6),speed:rand(1.8,3),alive:true};
}
function startGame(){
 if(!scene)return;for(const b of bots)scene.remove(b.model);for(const s of botShots)scene.remove(s.mesh);bots=[];botShots=[];tracers=[];
 kills=0;health=100;shield=100;velocityY=0;grounded=true;reloadTimer=0;weaponIndex=1;fireCooldown=0;yaw=0;pitch=-.08;player.position.set(0,0,0);playerModel.visible=true;
 for(let i=0;i<100;i++)bots.push(newBot(i));gameRunning=true;
 document.getElementById('menu').hidden=true;document.getElementById('gameOver').hidden=true;document.getElementById('hud').hidden=false;
 updateHud();selectWeapon(1);notify('100 ADVERSAIRES DANS L’ARÈNE');renderer.domElement.requestPointerLock?.();clock.getDelta();
}
function onKeyDown(e){const k=e.key.toLowerCase();keys[k]=true;if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();if(k==='r')reload();if('1234'.includes(k))selectWeapon(Number(k)-1);if(k===' '&&gameRunning&&grounded){velocityY=8.6;grounded=false;}}
function onMouseMove(e){if(!gameRunning||!locked)return;yaw-=e.movementX*.0022;pitch=clamp(pitch-e.movementY*.0018,-.52,.38);}
function selectWeapon(i){weaponIndex=i;document.querySelectorAll('.weapon-list div').forEach(el=>el.classList.toggle('selected',Number(el.dataset.slot)===i+1));if(weapons[i]){document.getElementById('weaponName').textContent=weapons[i].name;document.getElementById('mag').textContent=weapons[i].ammo;document.getElementById('reserve').textContent=weapons[i].reserve;}}
function reload(){const w=weapons[weaponIndex];if(!gameRunning||reloadTimer>0||w.ammo>=w.magSize||w.reserve<=0)return;reloadTimer=weaponIndex===3?1.8:1.35;notify('RECHARGEMENT…');}
function fire(){if(!gameRunning||reloadTimer>0||fireCooldown>0)return;const w=weapons[weaponIndex];if(w.ammo<=0){reload();return;}w.ammo--;fireCooldown=w.rate;updateHud();
 const camDir=new THREE.Vector3();camera.getWorldDirection(camDir);
 for(let p=0;p<(w.pellets||1);p++){const dir=camDir.clone().add(new THREE.Vector3(rand(-w.spread,w.spread),rand(-w.spread,w.spread),rand(-w.spread,w.spread))).normalize();raycaster.set(camera.position,dir);raycaster.far=w.range;const targets=[];for(const b of bots)if(b.alive)b.model.traverse(o=>{if(o.isMesh)targets.push(o);});const hits=raycaster.intersectObjects(targets,false);let end=camera.position.clone().addScaledVector(dir,w.range);if(hits.length){const hit=hits[0];end.copy(hit.point);const bot=bots.find(b=>b.alive&&b.model===hit.object.parent);let target=bot;if(!target)target=bots.find(b=>b.alive&&b.model.children.some(c=>c===hit.object));if(!target){let obj=hit.object;while(obj&&obj.parent){const found=bots.find(b=>b.alive&&b.model===obj);if(found){target=found;break;}obj=obj.parent;}}
 if(target){target.hp-=w.damage;if(target.hp<=0)eliminate(target);else showHit();}}
 makeTracer(camera.position.clone(),end,w.color);
 }
 document.getElementById('mag').textContent=w.ammo;if(w.ammo===0)reload();
}
function eliminate(bot){bot.alive=false;scene.remove(bot.model);kills++;document.getElementById('killCount').textContent=kills;document.getElementById('alive').textContent=100-kills;notify('ADVERSAIRE ÉLIMINÉ');if(kills>=100)finish(true);}
function showHit(){const el=document.querySelector('.crosshair');el.classList.add('hit');setTimeout(()=>el.classList.remove('hit'),90);}
function makeTracer(start,end,color){const geo=new THREE.BufferGeometry().setFromPoints([start,end]);const line=new THREE.Line(geo,new THREE.LineBasicMaterial({color,transparent:true,opacity:.8}));scene.add(line);tracers.push({line,life:.07});}
function notify(text){const el=document.getElementById('toast');el.textContent=text;el.style.opacity=1;toastTimer=1.5;}
function updateHud(){document.getElementById('hp').textContent=Math.ceil(health);document.getElementById('sp').textContent=Math.ceil(shield);document.getElementById('healthFill').style.width=health+'%';document.getElementById('shieldFill').style.width=shield+'%';document.getElementById('alive').textContent=bots.filter(b=>b.alive).length;document.getElementById('killCount').textContent=kills;}
function hurt(amount){if(!gameRunning)return;let left=amount;if(shield>0){const absorbed=Math.min(shield,left);shield-=absorbed;left-=absorbed;}health=Math.max(0,health-left);updateHud();if(health<=0)finish(false);}
function finish(win){gameRunning=false;document.exitPointerLock?.();document.getElementById('hud').hidden=true;document.getElementById('gameOver').hidden=false;document.getElementById('endTitle').textContent=win?'VICTOIRE ROYALE !':'ÉLIMINÉ';document.getElementById('result').textContent=`${kills} élimination${kills>1?'s':''} · ${100-kills} adversaire${100-kills>1?'s':''} restant${100-kills>1?'s':''}`;}
function update(dt){
 if(!gameRunning)return;fireCooldown=Math.max(0,fireCooldown-dt);if(mouseDown&&weapons[weaponIndex].auto)fire();
 if(reloadTimer>0){reloadTimer-=dt;document.getElementById('reloadText').textContent='RECHARGEMENT…';if(reloadTimer<=0){const w=weapons[weaponIndex],n=Math.min(w.magSize-w.ammo,w.reserve);w.ammo+=n;w.reserve-=n;document.getElementById('mag').textContent=w.ammo;document.getElementById('reserve').textContent=w.reserve;document.getElementById('reloadText').textContent='';}}
 const forward=new THREE.Vector3(Math.sin(yaw),0,-Math.cos(yaw)),right=new THREE.Vector3(Math.cos(yaw),0,Math.sin(yaw));let move=new THREE.Vector3();if(keys.w||keys.z)move.add(forward);if(keys.s)move.sub(forward);if(keys.d)move.add(right);if(keys.a||keys.q)move.sub(right);if(move.lengthSq()>0){move.normalize().multiplyScalar((keys.shift?10:7)*dt);player.position.add(move);playerModel.rotation.y=yaw;}
 player.position.x=clamp(player.position.x,-119,119);player.position.z=clamp(player.position.z,-119,119);
 velocityY-=20*dt;player.position.y+=velocityY*dt;if(player.position.y<=0){player.position.y=0;velocityY=0;grounded=true;}
 let activeAttackers=0;
 for(const b of bots){if(!b.alive)continue;b.fire-=dt;b.wander+=dt;const bp=b.model.position,dx=player.position.x-bp.x,dz=player.position.z-bp.z,dist=Math.hypot(dx,dz)||1;
 if(dist>5){const speed=dist<15?b.speed*.48:b.speed;bp.x+=dx/dist*speed*dt;bp.z+=dz/dist*speed*dt;}b.model.rotation.y=Math.atan2(dx,dz);
 if(dist<45&&activeAttackers<12){activeAttackers++;if(b.fire<=0){b.fire=rand(2.4,4.2);const start=bp.clone().add(new THREE.Vector3(0,1.65,0)),target=player.position.clone().add(new THREE.Vector3(0,1.25,0)),mesh=new THREE.Mesh(new THREE.SphereGeometry(.12,6,6),mat(0xff624d));mesh.position.copy(start);scene.add(mesh);botShots.push({mesh,start,target,duration:.48,life:.48,hit:dist<32&&Math.random()<.42});}}
 }
 for(let i=botShots.length-1;i>=0;i--){const s=botShots[i];s.life-=dt;const t=1-s.life/s.duration;s.mesh.position.lerpVectors(s.start,s.target,t);if(s.life<=0){if(s.hit)hurt(7);scene.remove(s.mesh);botShots.splice(i,1);}}
 for(let i=tracers.length-1;i>=0;i--){tracers[i].life-=dt;if(tracers[i].life<=0){scene.remove(tracers[i].line);tracers.splice(i,1);}}
 if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)document.getElementById('toast').style.opacity=0;}
}
function cameraUpdate(){const forward=new THREE.Vector3(Math.sin(yaw),0,-Math.cos(yaw));const target=player.position.clone().add(new THREE.Vector3(0,1.65,0));const back=forward.clone().multiplyScalar(-6.7);camera.position.copy(target).add(back).add(new THREE.Vector3(0,1.4,0));const viewDir=new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));camera.lookAt(camera.position.clone().addScaledVector(viewDir,100));}
function resize(){if(!renderer)return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04);update(dt);cameraUpdate();renderer.render(scene,camera);}
init();
