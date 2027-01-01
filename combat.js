'use strict';
const projectiles=[],spells=[];
let skillCD=0,mercCD=0,armistice=true,slowPlayer=0,drone=null;
const basicRange=()=>cfg.range*(mage()?7.4:3.5);
function ring(o,r,color,duration=.47){
  spells.push({x:o.x,y:o.y,r,color,age:0,duration});
}
function arc(o,to,color){
  spells.push({x:o.x,y:o.y,to:{x:to.x,y:to.y},color,age:0,duration:.29});
}
function kill(e){
  e.hp=0;e.wind=e.burn=e.stun=0;
  p.kills++;
  if(e.home!=null&&!e.hunt){
    const secs=e.elite?65:38;
    e.returnAt=Date.now()+secs*1000;e.respawn=p.timer+secs;
  }
  if(p.zone===1)p.forest=Math.min(4,p.forest+1);
  const big=e.boss||e.elite;
  gain(Math.round((e.boss?74:big?38:e.core?24:12)*(1+.45*p.mode)*(1+.08*danger[p.zone])));
  loot(e);
  if(p.zone===2&&e.boss&&!p.done){
    p.done=true;say('Запись найдена • открыт путь в Пустоши',3);
  }else if(p.zone===1&&p.forest===4&&!p.forestClear){
    p.forestClear=true;say(ready('radio')?'Частота чиста • вернись к Галео':'Частота чиста • город на севере',3);
  }else if(e.core&&messages[p.zone]&&!guards(p.zone).length&&!p.cleared[p.zone])say('Охрана отключена • терминал справа',3);
  if(e.hunt)finishWave();
  if(e.mod===0)projectiles.push({x:e.x,y:e.y,zone:p.zone,blast:true,ttl:.95,element:0});
}
function wound(e,amount,color,crit=false){
  if(e.hp<=0)return;
  const hit=Math.max(1,Math.round(amount));
  e.hp-=hit;e.hurt=.15;e.awake=4;
  burst(e,color,(crit?'✦ ':'−')+hit);
  if(e.hp<=0)kill(e);
}
function strike(e,mult=1,skill=false){
  const crit=Math.random()*100<perks.crit;
  const magic=perks.fire+perks.frost;
  const damage=((power()*(e.mod===3?.67:1)+magic)*mult)*(crit?1.8:1)*(skill?1+p.attributes[3]*.03:1);
  if(perks.leech)p.hp=Math.min(maxHealth(),p.hp+Math.min(e.hp,damage)*perks.leech/100);
  if(perks.frost)e.chill=1.7;
  if(perks.venom){e.burn=3;e.dot=perks.venom}
  wound(e,damage,crit?'#ff9964':mage()?'#8eeafa':'#ffda82',crit);
}
function targets(radius,origin=p){
  return alive(p.zone).filter(e=>distance(origin,e)<radius+(e.boss?46:15)).sort((a,b)=>distance(origin,a)-distance(origin,b));
}
function turnTo(e){
  if(!e)return;
  yaw=angle=Math.atan2(e.y-p.y,e.x-p.x);
}
function attack(){
  if(frozen()||cool>0||p.hp<=0)return;
  armistice=false;
  const magic=mage(),range=basicRange(),hits=targets(range);
  cool=cfg.cooldown/(1+perks.haste/100);
  flash=swingLength=Math.min(.34,cool);
  castLength=hits.length?distance(p,hits[0]):range;
  turnTo(hits[0]);
  if(magic){
    const weak=p.mp<8;
    if(!weak)p.mp-=8;else p.mp=Math.min(maxMP(),p.mp+5);
    if(hits[0])strike(hits[0],weak?.52:1.28);
  }else{
    for(const e of hits)strike(e);
    if(hits.length)p.cp=Math.min(maxCP(),p.cp+3);
  }
  if(hits.length){collect();save()}
}
function cell(){
  if(frozen()||p.hp<=0)return;
  const k=mage()?'mp':'cp',cap=mage()?maxMP():maxCP();
  if(p[k]>=cap)return say('Ресурс полон',1);
  if(!p.cells)return say('Купи заряд на рынке',1.3);
  p.cells--;p[k]=Math.min(cap,p[k]+cap*.65);burst(p,'#96dfff','+⚡');save();
}
function unleash(){
  if(frozen()||p.hp<=0||skillCD>0)return;
  const id=selectedSkill(),k=mage()?'mp':'cp',lvl=p.rank[id], [name,,,cost,cd]=talentData[id];
  if(p[k]<cost)return say('Мало '+k.toUpperCase()+' · нажми ⚡',1);
  const hits=targets([365,325,0,420,610,610][id]);
  if(!hits.length&&id!==2)return say('Подойди ближе к врагам',1);
  armistice=false;
  skillCD=cd*(1-.06*(lvl-1));p[k]-=cost;
  turnTo(hits[0]);flash=swingLength=.33;
  castLength=hits[0]?distance(hits[0],p):0;
  const m=1+.26*(lvl-1);
  if(id===0||id===3){
    ring(p,id===0?365:420,id===0?'#ffbb48':'#7cf7ff');
    for(const e of hits){
      if(id===3)e.stun=(e.boss?.5:1.7)+lvl*.14;
      strike(e,m*(id===0?1.87:1.42),true);
    }
  }else if(id===1){
    hits[0].stun=hits[0].boss?.55:1.8;
    arc(p,hits[0],'#ffcc59');strike(hits[0],3.9*m,true);
  }else if(id===2){
    p.hp=Math.min(maxHealth(),p.hp+maxHealth()*.22*m);invincible=2.3+.39*lvl;
    ring(p,240,'#7bffce');
  }else if(id===4){
    let origin=p;const hitsDone=new Set();
    for(let i=0;i<3+lvl;i++){
      const e=targets(i?465:610,origin).find(e=>!hitsDone.has(e));
      if(!e)break;
      arc(origin,e,'#83efff');strike(e,1.75*m,true);hitsDone.add(e);origin=e;
    }

  }else{
    const focus=hits[0];ring(focus,277,'#ff522d');
    for(const e of targets(277,focus)){
      strike(e,1.97*m,true);
      if(e.hp>0){e.burn=4;e.dot=Math.round(power()*.34*m)+perks.venom}
    }
  }
  collect();save();nextHud=0;
}
function hurt(e,element=-1){
  if(invincible>0||armistice||p.hp<=0)return;
  if(Math.random()*100<perks.block){burst(p,'#ffecab','БЛОК');return}
  let damage=(e.boss?15:e.elite?10:5)+Math.max(0,danger[p.zone]-1)*2;
  damage*=cfg.enemyDamage/100*(1+p.mode*.65);
  damage=Math.round(damage*(element>=0?1-perks.res*.01:75/(75+perks.armor)));
  if(element===1&&damage)slowPlayer=1.25;
  if(element===2&&damage)poisoned=2.5;
  sinceHit=0;
  if(!mage()){
    const blocked=Math.min(p.cp,damage);
    p.cp-=blocked;damage-=blocked;
    if(blocked)burst(p,'#fff1a1','−'+Math.ceil(blocked));
  }
  injury=.21;invincible=.18;
  p.hp=Math.max(0,p.hp-damage);
  if(damage)burst(p,'#ff7964','−'+Math.ceil(damage));
  if(p.hp<=0){
    const lost=Math.floor(p.gold*.15);
    if(lost){
      p.gold-=lost;
      p.loss={x:p.x,y:p.y,z:p.zone,gold:lost+(p.loss?.gold||0)};
    }
    save();defeat();
  }
}
function revival(z){
  for(const e of pack(z)){
    if(e.hp>0||e.core||!(e.respawn<=p.timer||e.returnAt<=Date.now()))continue;
    const fresh=patrol(z,e.home,p.mode,e.wave+1);
    if(distance(p,fresh)<360)continue;
    for(const k of Object.keys(e))delete e[k];
    Object.assign(e,fresh);
  }
}
function missile(e,offset=0){
  const a=Math.atan2((p.y-e.y)*PITCH,p.x-e.x)+offset;
  projectiles.push({x:e.x,y:e.y,vx:Math.cos(a)*330,vy:Math.sin(a)*330/PITCH,ttl:2.2,element:e.mod>=0?e.mod%3:e.sprite%3,zone:p.zone,elite:e.elite,boss:e.boss});
}
function tickCombat(dt){
  p.timer+=dt;
  skillCD=Math.max(0,skillCD-dt);mercCD=Math.max(0,mercCD-dt);slowPlayer=Math.max(0,slowPlayer-dt);
  for(let i=spells.length-1;i>=0;i--)if((spells[i].age+=dt)>=spells[i].duration)spells.splice(i,1);
  for(let i=projectiles.length-1;i>=0;i--){
    const b=projectiles[i];
    if(p.zone!==b.zone){projectiles.splice(i,1);continue}
    b.ttl-=dt;
    if(!b.blast){b.x+=b.vx*dt;b.y+=b.vy*dt}
    const hit=distance(b,p)<(b.blast?165:53)&&(!b.blast||b.ttl<=0);
    if(hit)hurt(b,b.element);
    if(b.ttl<=0||hit){
      if(b.blast)ring(b,165,'#ff6135',.28);
      projectiles.splice(i,1);
    }
  }
  if(p.hp<=0)return;
  if(poisoned>0){
    const tick=Math.ceil(poisoned);poisoned=Math.max(0,poisoned-dt);
    if(Math.ceil(poisoned)!==tick&&!armistice&&p.hp>1){
      p.hp=Math.max(1,p.hp-Math.ceil((2+p.mode)*(1-perks.res*.01)));burst(p,'#a0fe71','Яд');
    }
  }
  if(p.hunt?.z===p.zone&&p.hunt.wait&&p.hunt.wait<=p.timer)startWave();
  revival(p.zone);collect();
  if(p.merc){
    const tx=p.x-114,ty=p.y+64;
    drone??={x:tx,y:ty};drone.x+=(tx-drone.x)*dt*7;drone.y+=(ty-drone.y)*dt*7;
    if(!armistice&&!mercCD){
      const e=targets(530,drone)[0];
      if(e){mercCD=1.22;arc(drone,e,'#82ffcb');wound(e,power()*(.3+p.merc*.16),'#82ffcb')}
    }
  }
}
const reachOf=e=>e.boss?163:e.ranged?397:116;
function stepFoes(dt){
  const foes=alive(p.zone);
  for(const e of foes){
    if(e.hp<=0)continue;
    const fromX=e.x,fromY=e.y, d=distance(p,e);
    e.cd=Math.max(0,e.cd-dt);
    e.hurt=Math.max(0,(e.hurt||0)-dt);
    e.chill=Math.max(0,(e.chill||0)-dt);
    e.awake=Math.max(0,(e.awake||0)-dt);
    if(e.burn>0){
      const old=Math.ceil(e.burn);e.burn=Math.max(0,e.burn-dt);
      if(Math.ceil(e.burn)!==old)wound(e,e.dot,'#9afb74');
      if(e.hp<=0)continue;
    }
    if(armistice||(!e.hunt&&d>1080)){e.moving=false;continue}
    if(e.stun>0){e.stun=Math.max(0,e.stun-dt);e.wind=0;e.moving=false;continue}
    const reach=reachOf(e),aggro=e.boss?540:e.elite?492:e.ranged?452:388;
    if(e.wind>0){
      e.moving=false;
      e.wind=Math.max(0,e.wind-dt);
      if(!e.wind){
        if(e.ranged)missile(e);
        else if(d<=reach+18)hurt(e,e.elite&&e.mod!==3?e.mod:-1);
        if(e.boss)for(let i=0;i<8;i++)missile(e,i*Math.PI/4);
        e.cd=e.ranged?1.8:e.boss?1.33:1.08;
      }
      if(p.hp<=0)break;
      continue;
    }
    if(d<reach&&e.cd===0)e.wind=e.boss?.65:e.ranged?.53:.39;
    else if((e.hunt||d<aggro||e.awake>0)&&d>reach*.77){
      const speed=cfg.enemySpeed*dt*(e.hunt?1.25:1)*(e.boss?1.9:e.elite?2.65:2.35)*(e.chill?.45:1);
      move(e,(p.x-e.x)/d*speed,(p.y-e.y)/d*speed);
      e.awake=Math.max(1,e.awake);
      if(d<aggro)for(const other of foes)if(distance(e,other)<205)other.awake=2;
    }else if(!e.core&&!e.hunt&&d>=aggro&&!e.awake){
      const [a,b]=patrolPositions[e.home],t=time*.82+e.home*1.7;
      const goal=pos(a+Math.sin(t)*2.8,b+Math.cos(t)*4,p.zone),dist=distance(e,goal);
      if(dist>2){
        const pace=Math.min(dist,dt*cfg.enemySpeed*1.15)/dist;
        move(e,(goal.x-e.x)*pace,(goal.y-e.y)*pace);
      }
    }
    for(const o of foes){
      if(o===e)continue;
      const dd=distance(e,o);
      if(dd<(e.boss||o.boss?146:105)&&dd>0)move(e,(e.x-o.x)/dd*dt*80,(e.y-o.y)/dd*dt*80);
    }
    const dist=distance(e,{x:fromX,y:fromY});
    e.stride=(e.stride||0)+dist;e.moving=dist>.02;
  }
}

let poisoned=0;
const huntMobs=()=>p.hunt?alive(p.hunt.z).filter(e=>e.hunt):[];
function startHunt(){
  if(p.hunt||!insideArena())return;
  p.hunt={z:p.zone,wave:0,depth:p.hunts+1,wait:0,level:p.level};
  startWave();resume();
}
function insideArena(){
  const q=local(p,p.zone);
  return Math.abs(q.x-.5)+Math.abs(q.y-.5)<.31;
}
function startWave(){
  const h=p.hunt;
  h.wave++;h.wait=0;
  const z=h.z,eliteWave=h.wave===2,last=h.wave===3;
  const center=insideArena()?p:pos(50,50,z);
  const n=last?1:eliteWave?5:4,baseAngle=Math.random()*TAU;
  const group=pack(z).filter(e=>!e.hunt);
  for(let i=0;i<n;i++){
    const a=baseAngle+TAU*(i+Math.random()*.32)/n;
    const unit=patrol(z,i,p.mode,h.depth+i);
    unit.x=center.x;unit.y=center.y;
    for(let j=0;j<15;j++)move(unit,Math.cos(a)*29,Math.sin(a)*29/PITCH);
    unit.hunt=true;unit.boss=last;unit.elite=eliteWave&&i%2===0;
    unit.mod=unit.elite?Math.floor(Math.random()*4):-1;
    unit.sprite=last?4+Math.floor(Math.random()*4):Math.floor(Math.random()*4);
    unit.ranged=!last&&(unit.sprite===0||unit.sprite===2);
    unit.name=last?'Пожиратель света':breeds[unit.sprite]+(unit.elite?' · '+modNames[unit.mod]:'');
    unit.max=unit.hp=Math.round((35+9*h.level+10*h.depth)*(1+p.mode)*(last?7.5:unit.elite?1.8:1));
    group.push(unit);
  }
  p.visited[z]=group;armistice=false;invincible=1.2;
  say('Охота '+h.depth+' · '+(last?'Пожиратель света':'волна '+h.wave+' / 3'),2);
  save();
}
function finishWave(){
  const h=p.hunt;
  if(!h||huntMobs().length)return;
  if(h.wave<3){h.wait=p.timer+2.5;say('Следующая волна через 2,5 с',2);return}
  p.hunts++;
  const prize=rollItem(4,Math.max(p.level,h.depth)+p.mode*3);
  const gold=80+10*h.depth;
  p.gold+=gold;p.hunt=null;
  p.visited[h.z]=pack(h.z).filter(e=>!e.hunt);
  if(p.bag.length<24)p.bag.unshift(prize);
  else if(p.stash.length<60)p.stash.unshift(prize);
  else p.drops.push({x:p.x,y:p.y,z:p.zone,item:prize});
  say('Охота завершена · уникальная вещь и '+gold+' ◈',3);save();
}
