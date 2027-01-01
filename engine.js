'use strict';
const key='hyperion-rpg-v1';
const specs=[
  ['speed','Скорость героя',60,300,145,5],
  ['enemySpeed','Скорость врагов',10,140,48,2],
  ['damage','Урон героя',5,100,20,1],
  ['enemyDamage','Урон врагов, %',0,300,100,5],
  ['range','Радиус удара',25,120,62,1],
  ['cooldown','Интервал ударов, сек',.15,1.5,.42,.01],
  ['heal','Сила аптечки',10,150,45,5]
];
function read(k){
  try{return JSON.parse(localStorage.getItem(k))}catch{return null}
}
const cfg={}, stored=read('twilight-config');
for(const [k,,min,max,def] of specs) cfg[k]=Number.isFinite(stored?.[k])?limit(stored[k],min,max):def;
function persistCfg(){
  try{localStorage.setItem('twilight-config',JSON.stringify({...cfg,zoomRevision:3}))}catch{}
}
let p=prepare(restored(read(key)));
const mage=()=>p.heroClass==='mage';
const maxHealth=()=>p.max+perks.life;
const maxMP=()=>100+perks.mana+(p.level-1)*10+(finished('stars')?20:0);
const maxCP=()=>60+perks.mana+(p.level-1)*8+(finished('stars')?20:0);
const power=()=>cfg.damage+perks.atk+(p.level-1)*4+p.weapon*8+(finished('coil')?5:0)+(finished('pulse')?6:0);
function restore(){p.hp=maxHealth();p.cp=maxCP();p.mp=maxMP()}
recalc();
function save(){
  try{localStorage.setItem(key,JSON.stringify(p))}
  catch{storageError=true}
}
let storageError=false;
const effects=[],keys=new Set(),joy={id:null,x:0,y:0};
let angle=.7,yaw=.7,walk=0,moving=false,flash=0,cool=0,blockDelay=0,swingLength=.32,
    sinceHit=10,injury=0,time=0,hold=false,invincible=.8,castLength=0;
function burst(o,color,number=''){
  effects.push({x:o.x,y:o.y,color,age:0,number});
}
function gain(amount){
  p.xp+=amount;
  while(p.xp>=p.level*60){
    p.xp-=p.level*60;
    p.level++;
    p.max+=14;p.statPts+=5;p.skillPts++;
    restore();burst(p,'#aaffd2','Ур. '+p.level);
  }
}
function clearMotion(){
  flash=cool=injury=walk=0;
  moving=hold=false;
  effects.length=0;spells.length=projectiles.length=0;
  skillCD=mercCD=slowPlayer=poisoned=0;armistice=true;drone=null;
  sinceHit=10;
  invincible=1.2;
  blockDelay=0;
}
// One connected floor. The four long, narrow arms join the neighbours' arms.
// Directional input slides along each sloping boundary toward the road.
const THROAT=.062;
function move(actor,dx,dy){
  const hero=actor===p,z=p.zone,base=origins[z];
  const ox=actor.x-base.x-W*.5,oy=actor.y-base.y-H*.5;
  let x=ox+dx,y=oy+dy;
  const ax=Math.abs(x)/W,ay=Math.abs(y)/H,excess=ax+ay-.5-THROAT;
  // Slide along the bevel to the lip of a bridge. Never pull an actor
  // already on a bridge back to the island when they touch a railing.
  if(excess>0 && ax>THROAT+1e-9 && ay>THROAT+1e-9 &&
      ((Math.abs(ox)<=W*.5 && Math.abs(oy)<=H*.5) || (ax<=.5 && ay<=.5))){
    const k=W/(PITCH*H);
    const u=limit(ax-excess/(1+k*k),THROAT,.5);
    x=Math.sign(x)*u*W;
    y=Math.sign(y)*(.5+THROAT-u)*H;
  }
  const side=Math.abs(x)/W>=Math.abs(y)/H;
  const along=Math.abs(side?x:y),half=(side?W:H)*.5;
  if(along>=half-58){
    const dir=side?(x>0?'right':'left'):(y>0?'down':'up');
    const next=neighbor(z,dir),reason=gate(next);
    const stop=(!hero||next<0)?half-58:half+(side?GX:GY)/2-92;
    if(reason&&hero&&along>=stop&&!blockDelay){
      say(reason,1.5);blockDelay=1.7;
    }
    // Open paths have no discontinuity at the centre line.
    if(side){
      if(reason||!hero)x=limit(x,-stop,stop);
      if(along>=half)y=limit(y,-H*THROAT,H*THROAT);
    }else{
      if(reason||!hero)y=limit(y,-stop,stop);
      if(along>=half)x=limit(x,-W*THROAT,W*THROAT);
    }
  }
  actor.x=base.x+W*.5+x;
  actor.y=base.y+H*.5+y;
  if(!hero)return;
  const next=regionAt(p);
  if(next!==z){
    p.zone=next;
    p.visited[next]??=spawn(next,p.mode);
    // No camera cut, control reset, healing, or position change at a district boundary.
    onEnter();save();
  }
}
function heal(){
  if(frozen()||p.hp<=0)return;
  if(p.hp>=maxHealth()) return say('Здоровье полное',1);
  if(!p.pots) return say('Аптечки закончились',1.3);
  const amount=Math.min(maxHealth()-p.hp,cfg.heal+Math.floor(maxHealth()*.1)+(finished('lotus')?20:0));
  p.pots--;p.hp+=amount;
  burst(p,'#84ffc8','+'+Math.ceil(amount));
  save();
}
function revive(){
  restore();p.pots=Math.max(p.pots,1);
  p.zone=0;Object.assign(p,pos(43,53));p.visited[0]??=[];
  clearMotion();onEnter();save();
}
function resetCampaign(){
  p=prepare(fresh());recalc();
  clearMotion();yaw=angle=.7;onEnter();save();
}
function step(dt){
  if(frozen()||p.hp<=0) return;
  time+=dt;
  blockDelay=Math.max(0,blockDelay-dt);
  invincible=Math.max(0,invincible-dt);
  cool=Math.max(0,cool-dt);flash=Math.max(0,flash-dt);
  injury=Math.max(0,injury-dt);
  for(let i=effects.length-1;i>=0;i--){
    effects[i].age+=dt;
    if(effects[i].age>.62) effects.splice(i,1);
  }
  sinceHit+=dt;
  if(mage()) p.mp=Math.min(maxMP(),p.mp+6*dt);
  else if(sinceHit>4) p.cp=Math.min(maxCP(),p.cp+8*dt);
  tickCombat(dt);if(p.hp<=0)return;
  const axis=(plus,minus)=>Number(keys.has(plus))-Number(keys.has(minus));
  let dx=axis('right','left'),dy=axis('down','up');
  if(joy.id!==null){dx=joy.x;dy=joy.y}
  moving=!!(dx||dy);
  if(moving){
    armistice=false;
    const velocity=cfg.speed*dt*2.25*(1+perks.speed*.01)*(slowPlayer?.65:1)/Math.max(1,Math.hypot(dx,dy));
    const ox=p.x,oy=p.y;
    move(p,dx*velocity,dy*velocity/PITCH);
    const stride=Math.hypot(p.x-ox,(p.y-oy)*PITCH);
    moving=stride>.01;
    walk+=stride;
    if(!flash&&moving)angle=Math.atan2(p.y-oy,p.x-ox);
  }
  const delta=angle-yaw;
  yaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,dt*19);
  if(hold||keys.has('attack'))attack();
  stepFoes(dt);
  if(p.hp>0)collect();
}
