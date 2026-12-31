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
let p=restored(read(key));
p.visited[p.zone]??=spawn(p.zone);
const mage=()=>p.heroClass==='mage';
const maxMP=()=>100+(p.level-1)*15+(finished('stars')?20:0);
const maxCP=()=>60+(p.level-1)*10+(finished('stars')?20:0);
const power=()=>cfg.damage+(p.level-1)*7+p.weapon*8+(finished('coil')?5:0)+(finished('pulse')?6:0);
function restore(){p.hp=p.max;p.cp=maxCP();p.mp=maxMP()}
function save(){
  try{localStorage.setItem(key,JSON.stringify(p))}
  catch{storageError=true}
}
let storageError=false;
const effects=[],keys=new Set(),joy={id:null,x:0,y:0};
let angle=0,look=1,walk=0,moving=false,flash=0,cool=0,edgeWait=0,swingLength=.32,
    sinceHit=10,injury=0,warp=0,time=0,hold=false,invincible=.8,castLength=0;
function burst(o,color,number=''){
  effects.push({x:o.x,y:o.y,color,age:0,number});
}
function gain(amount){
  p.xp+=amount;
  while(p.xp>=p.level*60){
    p.xp-=p.level*60;
    p.level++;
    p.max+=20;
    restore();burst(p,'#aaffd2','Ур. '+p.level);
  }
}
function clearMotion(){
  flash=cool=injury=walk=0;
  moving=hold=false;
  effects.length=0;
  sinceHit=10;
  invincible=1.2;
  edgeWait=.34;
}
function enter(z,dir){
  const [x,y]=compass[dir];
  const start=pos(x===1?7:x===-1?93:limit(100*p.x/W,42,58),
                  y===1?18:y===-1?85:limit(100*p.y/H,48,55));
  p.zone=z;Object.assign(p,start);
  p.visited[z]??=spawn(z);
  for(const e of pack(z)){ e.wind=0; e.cd=.6 }
  clearMotion();
  if(x) look=x;
  warp=.25;
  onEnter();
  save();
}
function tryEdge(dir){
  const next=neighbor(p.zone,dir);
  const reason=gate(next);
  if(reason){
    edgeWait=1.2;
    say(reason,1.4);
    return false;
  }
  enter(next,dir);
  return true;
}
// The bevels follow the four painted corners. Slide into the opening even on a diagonal.
function move(unit,dx,dy){
  const hero=unit===p;
  let x=limit((unit.x+dx)/W,hero?.016:.06,hero?.984:.94);
  let y=limit((unit.y+dy)/H,hero?.112:.17,hero?.955:.89);
  const vx=Math.abs(x-.5), vy=Math.abs(y-.515);
  const edge=vx+.82*vy-.524;
  if(edge>0){
    const k=Math.abs(dx)>Math.abs(dy)*.85;
    // Lose a portion of the step along the blocked axis, so corners never trap a unit.
    const alongX=k?.22:.86;
    x-=Math.sign(x-.5)*edge*alongX;
    y-=Math.sign(y-.515)*edge*(1-alongX)/.82;
  }
  unit.x=x*W;unit.y=y*H;
}
function attack(){
  if(frozen() || cool>0 || p.hp<=0) return;
  const magic=mage();
  if(magic && p.mp<15){if(!cool) say('Мана восстанавливается',.8);cool=.22;return}
  if(magic) p.mp-=15;
  cool=cfg.cooldown;
  flash=swingLength=Math.min(.34,cfg.cooldown);
  const range=cfg.range*(magic?6:3);
  let hits=alive(p.zone).filter(e=>distance(p,e)<range+(e.boss?46:15))
    .sort((a,b)=>distance(p,a)-distance(p,b));
  if(magic) hits=hits.slice(0,1);
  castLength=hits.length?distance(p,hits[0]):range;
  if(hits.length){
    const e=hits[0];
    angle=Math.atan2((e.y-p.y)*.84,e.x-p.x);
    if(Math.abs(e.x-p.x)>10) look=e.x>=p.x?1:-1;
  }
  for(const e of hits){
    const damage=power();
    e.hp-=damage;
    burst(e,magic?'#8eeafa':'#ffda82','−'+damage);
    e.hurt=.15;
    if(e.hp>0) continue;
    p.kills++;
    const extra=Math.max(0,p.zone-2);
    p.gold+=(e.boss?40:8)+extra*10;
    gain((e.boss?100:30)+extra*15);
    if(p.zone===2 && e.boss){
      p.done=true;
      say('Запись найдена • открыт путь в Пустоши',3);
    }else if(!alive(p.zone).length){
      if(p.zone===1) say(ready('radio')?'Частота чиста • вернись к Галео':'Частота чиста • город на севере',3);
      if(messages[p.zone]&&!p.cleared[p.zone]) say('Охрана отключена • терминал справа',3);
    }
  }
  save();
}
function heal(){
  if(frozen()||p.hp<=0)return;
  if(p.hp>=p.max) return say('Здоровье полное',1);
  if(!p.pots) return say('Аптечки закончились',1.3);
  const amount=Math.min(p.max-p.hp,cfg.heal+(finished('lotus')?20:0));
  p.pots--;p.hp+=amount;
  burst(p,'#84ffc8','+'+Math.ceil(amount));
  save();
}
function hurt(e){
  if(invincible>0) return;
  let damage=Math.round(((e.boss?18:8)+Math.max(0,p.zone-2)*3)*cfg.enemyDamage/100);
  sinceHit=0;
  if(!mage()){
    const blocked=Math.min(p.cp,damage);
    p.cp-=blocked;damage-=blocked;
    if(blocked) burst(p,'#fff1a1','−'+Math.ceil(blocked));
  }
  injury=.21;
  p.hp=Math.max(0,p.hp-damage);
  if(damage) burst(p,'#ff7964','−'+Math.ceil(damage));
  if(p.hp<=0){save();defeat()}
}
function revive(){
  restore();p.pots=Math.max(p.pots,1);
  p.zone=0;Object.assign(p,pos(42,56));p.visited[0]??=[];
  clearMotion();onEnter();save();
}
function resetCampaign(){
  p=fresh();p.visited[0]=[];
  clearMotion();look=1;angle=0;onEnter();save();
}
function stepFoes(dt){
  const foes=alive(p.zone);
  for(const e of foes){
    e.cd=Math.max(0,e.cd-dt);
    e.hurt=Math.max(0,(e.hurt||0)-dt);
    const d=distance(p,e),reach=e.boss?158:111;
    if(e.wind>0){
      e.wind=Math.max(0,e.wind-dt);
      if(!e.wind){
        if(d<=reach+20) hurt(e);
        e.cd=e.boss?1:.79;
      }
      if(p.hp<=0) break;
      continue;
    }
    if(d<reach && e.cd===0) e.wind=e.boss?.56:.32;
    else if(d<(p.zone>=3?560:435) && d>reach*.78){
      const speed=cfg.enemySpeed*dt*(e.boss?1.45:1.95);
      move(e,(p.x-e.x)/d*speed,(p.y-e.y)/d*speed);
    }
    for(const o of foes){
      if(o===e)continue;
      const dd=distance(e,o);
      if(dd<(e.boss||o.boss?148:100) && dd>0) move(e,(e.x-o.x)/dd*dt*55,(e.y-o.y)/dd*dt*55);
    }
  }
}
function step(dt){
  if(frozen()||p.hp<=0) return;
  time+=dt;
  edgeWait=Math.max(0,edgeWait-dt);
  invincible=Math.max(0,invincible-dt);
  cool=Math.max(0,cool-dt);flash=Math.max(0,flash-dt);
  warp=Math.max(0,warp-dt);injury=Math.max(0,injury-dt);
  for(let i=effects.length-1;i>=0;i--){
    effects[i].age+=dt;
    if(effects[i].age>.62) effects.splice(i,1);
  }
  sinceHit+=dt;
  if(mage()) p.mp=Math.min(maxMP(),p.mp+6*dt);
  else if(sinceHit>4) p.cp=Math.min(maxCP(),p.cp+8*dt);
  const axis=(plus,minus)=>Number(keys.has(plus))-Number(keys.has(minus));
  let dx=axis('right','left'),dy=axis('down','up');
  if(joy.id!==null){dx=joy.x;dy=joy.y}
  moving=!!(dx||dy);
  if(moving){
    const velocity=cfg.speed*dt*2/Math.max(1,Math.hypot(dx,dy));
    if(!flash){
      angle=Math.atan2(dy,dx);
      if(Math.abs(dx)>.07)look=dx>0?1:-1;
    }
    walk+=Math.hypot(dx,dy)*velocity;
    move(p,dx*velocity,dy*velocity/.84);
    if(!edgeWait){
      const dir=dx>0&&p.x>=W*.98?'right':dx<0&&p.x<=W*.02?'left':
        dy<0&&p.y<=H*.116?'up':dy>0&&p.y>=H*.95?'down':null;
      if(dir&&tryEdge(dir))return;
    }
  }
  if(hold||keys.has('attack'))attack();
  stepFoes(dt);
}
