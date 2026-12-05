(() => {
'use strict';

const $ = id => document.getElementById(id);
const canvas = $('world');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

const islands = [
  {name:'SUNBEAM COVE',tag:'STARTER ISLAND',weather:'SUNNY · 2:30 PM',ground:'#70bd89',water:'#69bfc1',unlock:1},
  {name:'PALM LEAF ATOLL',tag:'TROPICAL ISLAND',weather:'BREEZY · 3:10 PM',ground:'#76b88a',water:'#58b3bd',unlock:3},
  {name:'MOONLIT REEF',tag:'NIGHT ISLAND',weather:'CALM · 8:45 PM',ground:'#628b78',water:'#4d98aa',unlock:5},
  {name:'FROSTBITE BAY',tag:'SNOW ISLAND',weather:'CHILL · 11:20 AM',ground:'#91b8a5',water:'#79b2ba',unlock:8},
  {name:'EMBER SHORES',tag:'VOLCANIC ISLAND',weather:'WARM · 5:50 PM',ground:'#967c62',water:'#5fa6a5',unlock:12}
];

const rarities = ['Common','Uncommon','Rare','Epic','Legendary','Mythic','Secret'];
const fishNames = ['Bluegill','Sunfish','River Minnow','Coral Darter','Striped Perch','Golden Koi','Spotted Trout','Silver Bass','Amber Snapper','Moon Jelly','Rainbow Mackerel','Pearl Flounder','Firefin','Crystal Eel','Ancient Carp','Celestial Angelfish','Crown Barracuda','Void Ray','Ember Tuna','Aurora Leviathan','Frost Pike','Shadow Seahorse','Starfish','Coral Crab','Golden Grouper'];
const fishIcons = ['🐟','🐠','🐡','🦈','🐙','🦑','🦐','🦀','🐡','🐟'];

const fishCatalog = [];
for(let island=0;island<islands.length;island++){
  for(let r=0;r<rarities.length;r++){
    for(let i=0;i<6;i++){
      const index=island*6+r*42+i;
      fishCatalog.push({
        id:`${island}-${r}-${i}`,
        name:r===6?'WORLD SERPENT':`${i%2?'':'Silver '}${fishNames[(island*5+r*3+i)%fishNames.length]}`,
        island,rating:r===6?6:r,rarity:rarities[r],
        icon:fishIcons[(island+r+i)%fishIcons.length],
        xp:[8,14,28,55,90,150,300][r],
        value:[5,9,18,40,85,180,500][r]
      });
    }
  }
}

const defaultSave = {coins:125,level:1,xp:0,catches:0,streak:0,island:0,fish:[],discovered:[],bait:Infinity,questCaught:0,questDone:false,ownedBoats:['Dinghy'],rod:0,hat:false,sound:true};
let save;
try{save={...defaultSave,...JSON.parse(localStorage.getItem('fishingWorldSave')||'{}')};}
catch{save={...defaultSave};}

const player={x:500,y:390,face:1,emote:'',emoteUntil:0,walking:false};
const joystick={x:0,y:0};
let phase='idle',phaseAt=0,fishAt=0,hookProgress=0,fishTimer=0,bobber=null;
let boatMode=false,cameraAngle=0,cameraTargetAngle=0,cameraZoom=1,cameraTargetZoom=1;
let dialogueLine=0,questOpen=true,toastTimer=null,lastTime=performance.now();
const keys={};

function persist(){localStorage.setItem('fishingWorldSave',JSON.stringify({...save,bait:save.bait===Infinity?-1:save.bait}));}
function restoreSave(){if(save.bait===-1)save.bait=Infinity;}
restoreSave();
save.discovered=Array.isArray(save.discovered)?save.discovered:[];
save.fish.forEach(f=>{if(f.id&&!save.discovered.includes(f.id))save.discovered.push(f.id);});
save.ownedBoats=Array.isArray(save.ownedBoats)?save.ownedBoats:['Dinghy'];

function showToast(text){
  const el=$('toast');el.textContent=text;el.classList.remove('show');void el.offsetWidth;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2600);
}
function openModal(kicker,title,html,wide=false){
  $('modalBackdrop').classList.add('open');$('modal').classList.toggle('wide',wide);
  $('modal').innerHTML=`<div class="modal-title"><div><small>${kicker}</small><h2>${title}</h2></div><button class="close-btn" id="closeModal" aria-label="Close">×</button></div>${html}`;
  $('closeModal').onclick=closeModal;
}
function closeModal(){ $('modalBackdrop').classList.remove('open'); }
$('modalBackdrop').addEventListener('pointerdown',e=>{if(e.target===e.currentTarget)closeModal();});

function awardXP(amount){
  save.xp+=amount;
  while(save.xp>=100){save.xp-=100;save.level++;showToast(`LEVEL ${save.level} REACHED! ⭐`);} 
}
function updateHUD(){
  $('coins').textContent=save.coins.toLocaleString();$('level').textContent=save.level;$('xpText').textContent=`${save.xp} / 100 XP`;$('xpFill').style.width=`${save.xp}%`;
  $('rodName').textContent=save.rod?'CORAL ROD':'BAMBOO BEGINNER';
  $('streak').textContent=save.catches;$('bagCount').textContent=save.fish.length;$('baitCount').textContent=save.bait===Infinity?'∞':save.bait;
  $('islandName').textContent=islands[save.island].name;$('worldLabel').textContent=islands[save.island].name;$('weatherName').textContent=islands[save.island].weather;
  $('questCount').textContent=`Catch 3 fish · ${save.questCaught}/3`;$('questProgress').style.width=`${save.questCaught/3*100}%`;
  $('questCard').classList.toggle('collapsed',!questOpen);
  $('soundBtn').textContent=save.sound?'♫':'♪';
}

function syncFishing(){
  const hud=$('fishingHud'),alert=$('fishAlert');alert.classList.remove('active');
  if(phase==='idle'){
    $('fishingTitle').textContent='CAST YOUR LINE';$('actionBtn').innerHTML='<span>🎣</span><b>CAST LINE</b><small>SPACE</small>';$('actionBtn').disabled=false;$('castMeterFill').style.width='0%';
  }else if(phase==='casting'){
    $('fishingTitle').textContent='CASTING...';$('actionBtn').innerHTML='<span>〰️</span><b>CASTING</b>';$('actionBtn').disabled=true;
  }else if(phase==='waiting'){
    $('fishingTitle').textContent='WAIT FOR A BITE';$('actionBtn').innerHTML='<span>🫧</span><b>WAITING...</b>';$('actionBtn').disabled=true;
  }else if(phase==='bite'){
    $('fishingTitle').textContent='REEL IT IN!';$('actionBtn').innerHTML='<span>⚡</span><b>REEL IN!</b><small>SPACE</small>';alert.classList.add('active');$('actionBtn').disabled=false;
  }else{
    $('fishingTitle').textContent=`REEL IT IN · ${hookProgress}/3`;$('actionBtn').innerHTML='<span>⚡</span><b>REEL NOW!</b><small>SPACE</small>';$('actionBtn').disabled=false;
  }
  $('fishTip').textContent=phase==='idle'?'The best catches are just beyond the dock...':'Stay sharp, angler!';hud.style.opacity='1';
}

function cast(){
  if(phase==='idle'){
    phase='casting';phaseAt=performance.now();bobber={x:player.x+player.face*105,y:player.y+18};syncFishing();showToast('LINE OUT! KEEP AN EYE ON THE BOBBER 🎣');
  }else if(phase==='bite'){
    phase='reel';hookProgress=0;fishAt=performance.now();syncFishing();showToast('GOT A BITE! REEL THREE TIMES!');
  }else if(phase==='reel')reelClick();
}
function reelClick(){
  const t=(performance.now()-fishAt)/1000;
  const marker=(Math.sin(t*2.7)+1)/2,target=.43+Math.sin(t*1.65)*.18;
  if(Math.abs(marker-target)<(save.rod? .22:.16)){
    hookProgress++;$('castMeterFill').style.width=`${hookProgress*33}%`;$('castMeterFill').style.background='#7bd2a0';
    if(hookProgress>=3){landFish();return;}showToast('NICE REEL! KEEP GOING!');
  }else{
    fishTimer++;$('castMeterFill').style.background='#f1846c';showToast('MISS! TIME IT BETTER!');if(fishTimer>=3){missFish();return;}
  }
  syncFishing();
}
function pickFish(){
  const pool=fishCatalog.filter(f=>f.island===save.island);const n=Math.random();
  let r=n<.47?0:n<.75?1:n<.91?2:n<.975?3:n<.994?4:n<.999?5:6;
  if(r===6)return pool.find(f=>f.rarity==='Secret')||pool[0];
  const eligible=pool.filter(f=>f.rarity===rarities[r]);return eligible[Math.floor(Math.random()*eligible.length)]||pool[0];
}
function landFish(){
  phase='idle';fishTimer=0;
  const f=pickFish();const got={...f,caughtAt:Date.now(),uid:Math.random().toString(36).slice(2)};
  save.fish.push(got);if(!save.discovered.includes(f.id))save.discovered.push(f.id);save.catches++;save.streak++;
  if(save.bait!==Infinity&&save.bait>0)save.bait--;
  save.questCaught=Math.min(3,save.questCaught+1);
  if(save.questCaught>=3&&!save.questDone){save.questDone=true;save.coins+=80;awardXP(50);showToast('DAILY QUEST COMPLETE! +80 COINS +50 XP');}
  awardXP(f.xp);persist();updateHUD();syncFishing();showCatch(got);
}
function missFish(){phase='idle';fishTimer=0;bobber=null;syncFishing();showToast('THE FISH GOT AWAY... TRY AGAIN!');}

function showCatch(f){
  openModal('NEW DISCOVERY',`${f.rarity.toUpperCase()} CATCH`,`<div class="catch-screen"><div class="catch-fish">${f.icon}</div><h3>${f.name}</h3><p class="modal-note">Caught at ${islands[save.island].name}<br><b>+${f.xp} XP · Worth 🪙${f.value}</b></p></div><div class="modal-actions"><button class="primary-btn" id="catchKeep">ADD TO BAG</button><button class="soft-btn" id="catchAgain">CATCH AGAIN</button></div>`);$('catchKeep').onclick=closeModal;$('catchAgain').onclick=()=>{closeModal();cast();};
}

function showBag(){
  const cards=save.fish.length?save.fish.map(f=>`<div class="fish-card"><div class="fish-icon">${f.icon}</div><div><strong>${f.name}</strong><small class="rarity">${f.rarity}</small><small>🪙 ${f.value}</small></div><button class="close-btn" data-sell="${f.uid}" title="Sell">$</button></div>`).join(''):'<p class="modal-note">Your bag is empty. Cast a line to catch your first fish!</p>';
  openModal('YOUR COLLECTION','ANGLER’S BAG',`<div class="modal-grid bag-grid">${cards}</div><div class="modal-actions"><button class="primary-btn" id="sellAll">SELL ALL</button></div>`,`bag-grid`); 
  document.querySelectorAll('[data-sell]').forEach(btn=>btn.onclick=()=>{const uid=btn.dataset.sell;const found=save.fish.find(f=>f.uid===uid);if(found){save.coins+=found.value;save.fish=save.fish.filter(f=>f.uid!==uid);persist();updateHUD();showBag();showToast(`SOLD ${found.name} · +🪙${found.value}`);}});
  $('sellAll').onclick=()=>{if(!save.fish.length)return;const total=save.fish.reduce((sum,f)=>sum+f.value,0);save.coins+=total;save.fish=[];persist();updateHUD();showBag();showToast(`SOLD BAG · +🪙${total}`);};
}

function showBook(){
  const seen=new Set(save.discovered);const cards=fishCatalog.filter(f=>f.island===save.island).map(f=>`<div class="fish-card"><div class="fish-icon" style="filter:${seen.has(f.id)?'none':'grayscale(1) brightness(.7)'}">${seen.has(f.id)?f.icon:'?'}</div><div><strong>${seen.has(f.id)?f.name:'Unknown Fish'}</strong><small class="rarity">${f.rarity}</small></div></div>`).join('');
  openModal('FIELD GUIDE',islands[save.island].name,`<div class="modal-grid">${cards}</div>`,true);
}

function showMap(){
  const cards=islands.map((island,i)=>`<button class="island-card" data-island="${i}"><strong>${island.name}</strong><small>${island.tag}</small><span class="rarity">${save.level>=island.unlock?'TRAVEL':'LV '+island.unlock+' REQUIRED'}</span></button>`).join('');
  openModal('WINDROSE CHART','ISLAND MAP',`<div class="modal-grid">${cards}</div>`,true);
  document.querySelectorAll('[data-island]').forEach(btn=>btn.onclick=()=>{const i=+btn.dataset.island;if(save.level<islands[i].unlock){showToast(`REACH LEVEL ${islands[i].unlock} TO TRAVEL!`);return;}save.island=i;player.x=500;player.y=390;persist();updateHUD();closeModal();showToast(`TRAVELLED TO ${islands[i].name}!`);});
}

function showShop(){
  const items=[{name:'WORM BAIT',icon:'🪱',price:30,desc:'A full bundle of lively bait',owned:()=>false,buy(){save.bait=(save.bait===Infinity?20:save.bait+20);}},
    {name:'CORAL ROD',icon:'🎣',price:180,desc:'Sturdier rod · Easier reeling',owned:()=>save.rod>0,buy(){save.rod=1;}},
    {name:'MAP BOAT',icon:'⛵',price:350,desc:'Small boat for big adventures',owned:()=>save.ownedBoats.includes('Map Boat'),buy(){save.ownedBoats.push('Map Boat');}},
    {name:'SKIPPER HAT',icon:'👒',price:90,desc:'A stylish island essential',owned:()=>save.hat,buy(){save.hat=true;}}];
  const cards=items.map((item,i)=>`<div class="item-card"><div class="fish-icon">${item.icon}</div><strong>${item.name}</strong><small>${item.desc}</small><button class="soft-btn shop-buy" data-item="${i}" ${item.owned()?'disabled':''}>${item.owned()?'OWNED':`🪙 ${item.price}`}</button></div>`).join('');
  openModal('MARNIE’S MARKET','ISLAND SHOP',`<div class="modal-grid shop-grid">${cards}</div>`,true);
  document.querySelectorAll('.shop-buy').forEach(btn=>btn.onclick=()=>{const item=items[+btn.dataset.item];if(item.owned())return;if(save.coins<item.price){showToast('NOT ENOUGH COINS!');return;}save.coins-=item.price;item.buy();persist();updateHUD();showShop();showToast(`PURCHASED ${item.name}!`);});
}

function showProfile(){openModal('ANGLER CARD','SKIPPER',`<div class="profile-card"><div class="catch-fish">✿</div><p><strong>Level ${save.level} Angler</strong><br><span class="modal-note">${save.catches} fish caught · ${save.fish.length} in bag</span></p></div><div class="modal-actions"><button class="soft-btn" id="resetSave">RESET SAVE</button></div>`);$('resetSave').onclick=()=>{if(confirm('Reset all Fishing World progress?')){localStorage.removeItem('fishingWorldSave');location.reload();}};}
function showHelp(){openModal('HOW TO PLAY','CAST · WAIT · REEL',`<div class="modal-note"><p><b>Move</b> with WASD or the on-screen joystick.</p><p><b>Cast</b> with SPACE or the fishing button.</p><p>When the bite alert appears, press <b>REEL</b> and match the moving reel three times.</p><p>Visit Marnie with <b>E</b> near the dock shop, then explore the map to travel.</p></div>`);}

function npcTalk(){
  dialogueLine++;const lines=['Hello there, little angler! The water is full of surprises today.','A good rod and a patient heart make a wonderful fisherman.','Have you tried the map? There are so many islands to discover!','The fish here love worms. Just between you and me!'];
  openModal('MEET MARNIE','THE FRIENDLIEST SHOPKEEPER',`<div class="npc-chat"><div class="catch-fish">🧑‍🌾</div><p class="modal-note">“${lines[dialogueLine%lines.length]}”<br><br><b>Catch fish, earn coins, and explore every island!</b></p></div><div class="modal-actions"><button class="primary-btn" id="chatShop">LET’S SHOP</button><button class="soft-btn" id="chatBye">SEE YOU LATER</button></div>`);$('chatShop').onclick=()=>{closeModal();showShop();};$('chatBye').onclick=closeModal;
}

window.addEventListener('keydown',e=>{const key=e.key.toLowerCase();keys[key]=true;if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(key))e.preventDefault();if(key===' '&&!e.repeat)cast();if(key==='e'&&!e.repeat){if(Math.hypot(player.x-705,player.y-305)<95)npcTalk();else showToast('WANDER OVER TO THE LITTLE SHOPKEEPER!');}if(key==='b'&&!e.repeat){if(save.ownedBoats.includes('Map Boat')){boatMode=!boatMode;showToast(boatMode?'BOAT MODE · FULL SPEED AHEAD! ⛵':'BACK ON YOUR FEET!');}else showToast('VISIT THE SHOP TO GET A BOAT!');}if(key==='q')cameraTargetAngle-=.035;if(key==='r')cameraTargetAngle+=.035;});
window.addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false;});
window.addEventListener('blur',()=>Object.keys(keys).forEach(k=>keys[k]=false));

const joy=$('joystick'),knob=$('joyKnob');
function joyMove(e){const r=joy.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,dx=e.clientX-cx,dy=e.clientY-cy,len=Math.min(23,Math.hypot(dx,dy)),a=Math.atan2(dy,dx);joystick.x=Math.cos(a)*len/23;joystick.y=Math.sin(a)*len/23;knob.style.transform=`translate(${joystick.x*18}px,${joystick.y*18}px)`;}
joy.addEventListener('pointerdown',e=>{joy.setPointerCapture(e.pointerId);joyMove(e);});joy.addEventListener('pointermove',e=>{if(e.buttons)joyMove(e);});joy.addEventListener('pointerup',()=>{joystick.x=joystick.y=0;knob.style.transform='translate(0,0)';});

$('actionBtn').addEventListener('click',cast);$('mobileFish').addEventListener('click',cast);$('mobileJump').addEventListener('click',()=>{if(save.ownedBoats.includes('Map Boat')){boatMode=!boatMode;showToast(boatMode?'BOAT MODE! ⛵':'WALKING MODE');}else{player.y-=18;showToast('BOING! ✨');}});
$('bagBtn').onclick=showBag;$('bookBtn').onclick=showBook;$('mapBtn').onclick=showMap;$('shopBtn').onclick=showShop;$('helpBtn').onclick=showHelp;$('profileBtn').onclick=showProfile;$('questToggle').onclick=()=>{questOpen=!questOpen;updateHUD();};$('homeBtn').onclick=()=>showToast('WELCOME TO FISHING WORLD!');$('soundBtn').onclick=()=>{save.sound=!save.sound;persist();updateHUD();showToast(save.sound?'SOUND ON':'SOUND OFF');};
document.querySelectorAll('[data-emote]').forEach(b=>b.onclick=()=>{player.emote=b.dataset.emote;player.emoteUntil=performance.now()+1700;});
window.addEventListener('wheel',e=>{cameraTargetZoom=Math.max(.82,Math.min(1.16,cameraTargetZoom-e.deltaY*.0005));},{passive:true});

function resize(){const dpr=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.round(canvas.clientWidth*dpr);canvas.height=Math.round(canvas.clientHeight*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);}
window.addEventListener('resize',resize);resize();

function pixelRect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));}
function drawWorld(time){
  const w=canvas.clientWidth,h=canvas.clientHeight;cameraAngle+=(cameraTargetAngle-cameraAngle)*.08;cameraZoom+=(cameraTargetZoom-cameraZoom)*.08;
  ctx.save();ctx.translate(w/2,h/2);ctx.rotate(cameraAngle*.12);ctx.scale(cameraZoom,cameraZoom);ctx.translate(-w/2,-h/2);
  const water=islands[save.island].water;
  ctx.fillStyle=water;ctx.fillRect(-300,-300,w+600,h+600);
  ctx.fillStyle=islands[save.island].ground;ctx.beginPath();ctx.moveTo(-40,h*.68);ctx.quadraticCurveTo(w*.12,h*.22,w*.55,h*.28);ctx.quadraticCurveTo(w*.92,h*.32,w+40,h*.62);ctx.lineTo(w+40,h+100);ctx.lineTo(-40,h+100);ctx.closePath();ctx.fill();
  ctx.strokeStyle='rgba(255,255,255,.12)';ctx.lineWidth=3;
  for(let y=h*.62;y<h*.95;y+=18){ctx.beginPath();for(let x=-30;x<w+40;x+=28){ctx.lineTo(x,y+Math.sin(time*.002+x*.025)*3);}ctx.stroke();}
  pixelRect(w*.68,h*.40,110,20,'#9a7352');pixelRect(w*.68,h*.43,110,12,'#815c43');
  for(let i=0;i<5;i++){pixelRect(w*.68+i*23,h*.40,5,58,'#76533f');pixelRect(w*.68+i*23,h*.47,5,12,'#9c7955');}
  for(let i=0;i<7;i++){const x=(i*151+80)%w,y=(i*93+140)%Math.max(300,h*.55);pixelRect(x,y,20,38,'#5f9a66');pixelRect(x-8,y-14,36,20,'#477f55');pixelRect(x-13,y-22,46,18,'#68a66d');}
  const shopX=w*.72,shopY=h*.36;pixelRect(shopX-35,shopY-12,70,52,'#f7dfb0');pixelRect(shopX-43,shopY-22,86,18,'#cf7762');pixelRect(shopX-28,shopY+8,18,32,'#765f50');pixelRect(shopX+16,shopY+2,16,16,'#7ec3c2');
  pixelRect(player.x-player.face*12,player.y-20,24,38,player.emote&&time<player.emoteUntil?'#ffd7a0':'#eebf83');pixelRect(player.x-player.face*10,player.y-25,20,12,'#3e5b53');if(save.hat){pixelRect(player.x-14,player.y-32,28,5,'#e88d68');pixelRect(player.x-8,player.y-39,16,8,'#f1b66f');}pixelRect(player.x-14,player.y+18,10,20,'#4a7aa0');pixelRect(player.x+4,player.y+18,10,20,'#4a7aa0');pixelRect(player.x-18,player.y-2,36,24,'#70aa78');
  if(player.emote&&time<player.emoteUntil){ctx.font='28px sans-serif';ctx.fillText(player.emote,player.x-14,player.y-38);}
  if(boatMode){pixelRect(player.x-34,player.y+28,68,18,'#9d6948');pixelRect(player.x-24,player.y+20,48,12,'#d49a68');}
  if(bobber){ctx.strokeStyle='#744f3d';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(player.x+player.face*14,player.y-8);ctx.lineTo(bobber.x,bobber.y+Math.sin(time*.008)*3);ctx.stroke();ctx.fillStyle='#fff2cf';ctx.beginPath();ctx.arc(bobber.x,bobber.y+Math.sin(time*.008)*3,5,0,Math.PI*2);ctx.fill();}
  ctx.restore();
}

function update(time){
  const dt=Math.min((time-lastTime)/1000,.05);lastTime=time;
  let dx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0)+joystick.x;
  let dy=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0)+joystick.y;
  const len=Math.hypot(dx,dy);if(len>1){dx/=len;dy/=len;}if(dx||dy){player.walking=true;if(dx)player.face=dx>0?1:-1;const speed=boatMode?190:130;player.x+=dx*speed*dt;player.y+=dy*speed*dt;player.x=Math.max(35,Math.min(canvas.clientWidth-35,player.x));player.y=Math.max(canvas.clientHeight*.36,Math.min(canvas.clientHeight*.78,player.y));}else player.walking=false;
  if(phase==='casting'&&time-phaseAt>650){phase='waiting';phaseAt=time;syncFishing();}
  if(phase==='waiting'){const wait=(time-phaseAt)/1000;if(wait>1.8+Math.random()*2.2&&Math.random()<.025){phase='bite';phaseAt=time;syncFishing();showToast('A FISH IS BITING! PRESS REEL!');}}
  if(phase==='bite'&&time-phaseAt>4200){missFish();}
  if(phase==='reel'){$('castMeterFill').style.width=`${((Math.sin((time-fishAt)/370)+1)/2)*100}%`;}
  drawWorld(time);requestAnimationFrame(update);
}

$('questToggle').onclick=()=>{questOpen=!questOpen;updateHUD();};
updateHUD();syncFishing();requestAnimationFrame(update);
})();
