'use strict';
// Saved campaign and equipment share one record. No class swap deletes items or learned skills.
const qualities=['Обычный','Магический','Редкий','Комплект','Уникальный'];
const glints=['#efe4d1','#91bfff','#ffe47b','#77f2aa','#ff9960'];
const slots=['Оружие','Шлем','Броня','Перчатки','Сапоги','Кольцо','Амулет','Щит'];
const models=['Резак','Венец','Панцирь','Краги','Поножи','Перстень','Медальон','Бастион'];
const relicNames=['Тринадцатый час','Зенит','Чёрная орбита','Руки ваятеля','Семимильный шаг','Узел памяти','Голос без эха','Последняя стена'];
const prefixes=['прилива','искр','бездны','сполоха','пилигрима','бури','изгнания','молний'];
const property={
  atk:['Урон',1],armor:['Броня',1],life:['Здоровье',3],mana:['Ресурс',3],crit:['Крит. шанс',.7,'%'],
  fire:['Огонь',1],frost:['Холод',1],venom:['Яд',1],speed:['Скорость',1,'%'],mf:['Поиск вещей',3,'%'],
  leech:['Кража жизни',.45,'%'],block:['Блок',.8,'%'],res:['Сопротивление',2,'%'],haste:['Скорость атаки',1.2,'%']
};
const statLabels=['Сила','Ловкость','Живучесть','Энергия'];
const statHints=['+1 к урону','+1% крита, +0,5% блока','+6 здоровья','+5 ресурса, +3% к урону навыков'];
const runeNames=['Искра','Иней','Кровь'],runeProps=['fire','frost','leech'];
const combinations={
  '01':['Затмение','haste',15],'12':['Ледник','res',22],'20':['Пульсар','atk',18]
};
const modes=['Рассвет','Сумерки','Затмение'];
const talentData=[
  ['Вихрь','Круговой удар по всем целям рядом.',1,12,3.4],
  ['Пролом','Тяжёлый удар по одной цели и оглушение.',2,16,2.6],
  ['Знамя','Лечение и щит неуязвимости на несколько секунд.',4,22,10],
  ['Нова','Кольцо льда замораживает всех вокруг.',1,22,4],
  ['Цепь','Молния перескакивает с цели на цель.',2,25,3.2],
  ['Вспышка','Огненный взрыв на цели с длительным горением.',4,32,5],
  ['Точность','Пассивно · +4% к криту за ранг.',1],
  ['Панцирь','Пассивно · +5 к броне за ранг.',2],
  ['Паразит','Пассивно · +2% к краже жизни за ранг.',3]
];
function prepare(s){
  const legacy=!s.arpg;
  if(legacy){
    s.forest=Math.min(4,s.jobs.radio===2?4:(s.visited[1]||[]).filter(e=>e.hp<=0).length);
    s.arpg=1;s.timer=0;s.mode=0;s.bag=[];s.gear={};s.stash=[];s.drops=[];
    s.attributes=[0,0,0,0];s.rank=[1,0,0,1,0,0,0,0,0];s.active=[0,3];
    s.statPts=5*(s.level-1);s.skillPts=s.level-1;
    s.cells=3;s.runes=[1,1,0];s.merc=0;s.portal=null;s.loss=null;s.serial=0;s.lootCount=0;
  }
  s.hunts??=0;s.hunt??=null;
  s.visited[0]??=[];
  s.visited[s.zone]??=[];
  for(const [id,crew] of Object.entries(s.visited)){
    if(!regions[id])continue;
    const z=+id;
    s.visited[id]=populate(z,crew,s.mode);
    for(const e of s.visited[id]){
      if(legacy&&e.core&&(s.cleared[z]||z===2&&s.done&&e.boss))e.hp=0;
      if(e.home!=null&&e.hp<=0&&e.returnAt<=Date.now())Object.assign(e,patrol(z,e.home,s.mode,e.wave+1));
    }
  }
  return s;
}
const selectedSkill=()=>p.active[mage()?1:0];
const runeBonus=it=>it&&combinations[it.runes.join('')];
function modifiers(it){
  if(!it)return {};
  const out={...it.mods};
  for(const r of it.runes){
    const key=runeProps[r];
    out[key]=(out[key]||0)+(r===2?3:7);
  }
  const combo=runeBonus(it);
  if(combo)out[combo[1]]=(out[combo[1]]||0)+combo[2];
  return out;
}
let perks={};
function recalc(){
  const [str,dex,vit,int]=p.attributes;
  const bonus=Object.fromEntries(Object.keys(property).map(k=>[k,0]));
  Object.assign(bonus,{atk:str,crit:5+dex+p.rank[6]*4,block:dex*.5,life:vit*6,mana:int*5,
    leech:p.rank[8]*2,armor:p.rank[7]*5});
  let pieces=0;
  for(const it of Object.values(p.gear)){
    if(it.tier===3)pieces++;
    for(const [k,v] of Object.entries(modifiers(it)))bonus[k]+=v;
  }
  if(pieces>=2){bonus.atk+=12;bonus.res+=12}
  if(pieces>=4){bonus.life+=85;bonus.leech+=5}
  perks={...bonus,pieces,crit:Math.min(80,bonus.crit),block:Math.min(55,bonus.block),leech:Math.min(30,bonus.leech),
    res:limit(bonus.res-p.mode*15,-30,75),speed:Math.min(45,bonus.speed),haste:Math.min(95,bonus.haste)};
  p.hp=Math.min(maxHealth(),p.hp);p.mp=Math.min(maxMP(),p.mp);p.cp=Math.min(maxCP(),p.cp);
}
function rollItem(tier,level,slot=Math.floor(Math.random()*slots.length)){
  const base=['atk','armor','life','haste','speed','crit','mana','block'][slot];
  const mods={},pool=Object.keys(property).filter(k=>k!==base);
  const stat=k=>Math.max(1,Math.round((3+Math.min(25,level)*.62+tier*.9)*property[k][1]*(.75+Math.random()*.5)));
  mods[base]=stat(base)*(slot===0||slot===2?2:1);
  for(let i=0;i<[0,1,2,2,3][tier];i++){
    const k=pool.splice(Math.floor(Math.random()*pool.length),1)[0];mods[k]=stat(k);
  }
  const name=tier===4?relicNames[slot]:models[slot]+(tier===3?' Ориона':tier?' '+prefixes[Math.floor(Math.random()*8)]:'');
  return {id:++p.serial,name,tier,slot,level,mods,runes:[],sockets:tier===4||Math.random()<.33?2:1,
    known:tier<2||tier===3,price:6+tier*11+2*level};
}
function rollTier(luck=0){
  const n=Math.random()/(1+Math.min(180,perks.mf)*.01+luck+p.mode*.35);
  return n<.025?4:n<.079?3:n<.23?2:n<.63?1:0;
}
function loot(e){
  const big=e.boss||e.elite;
  const coins=(big?27:4)+danger[p.zone]*2+p.mode*5;
  p.gold+=coins;
  const chance=Math.random();
  if(chance<.12||e.boss)p.pots++;
  if(chance>.86||e.elite)p.cells++;
  let msg='+'+coins+' ◈';
  if(Math.random()<.11||big){
    const n=Math.floor(Math.random()*3);p.runes[n]++;
    msg+=' · '+runeNames[n];
  }
  if(chance<.12||e.boss)msg+=' · +♥';
  if(chance>.86||e.elite)msg+=' · +⚡';
  burst(e,'#ffe090',msg);
  if(p.lootCount&& !big && Math.random()>.4)return;
  const first=!p.lootCount++;
  const it=first?rollItem(1,1,0):rollItem(Math.max(e.boss?2:e.elite?1:0,rollTier(big?1.2:0)),danger[p.zone]+p.mode*6);
  if(first){it.sockets=2;it.mods.atk=8}
  p.drops.push({x:e.x,y:e.y,z:p.zone,item:it});
  if(p.drops.length>72){
    const i=p.drops.findIndex(d=>d.item.tier<2);
    p.drops.splice(Math.max(0,i),1);
  }
}
function collect(){
  if(p.loss&&distance(p,p.loss)<165){
    p.gold+=p.loss.gold;say('Тайник найден · +'+p.loss.gold+' монет');p.loss=null;save();
  }
  for(let i=p.drops.length-1;i>=0;i--){
    const d=p.drops[i];
    if(d.z!==p.zone||distance(d,p)>(d.item.id===1?610:245))continue;
    if(p.bag.length>=24){if(time>=until)say('Рюкзак полон · продай вещи',1);continue}
    const it=d.item;
    p.bag.unshift(it);p.drops.splice(i,1);
    if(!p.gear[it.slot]&&it.known){
      p.gear[it.slot]=p.bag.shift();recalc();
      say('Надето · '+it.name+'   ✦   Пауза → Рюкзак',2);
    }else say('В рюкзаке · '+(it.known?it.name:'Неизвестный предмет'),1.6);
    save();
  }
}
function teleport(z,point=null){
  if(!p.visited[z]||gate(z)||p.hp<=0)return;
  const source={zone:p.zone,x:p.x,y:p.y};
  p.zone=z;Object.assign(p,point?{x:point.x,y:point.y}:pos(z?50:43,z?55:53,z));
  p.portal=!point&&z===0&&source.zone!==0?source:null;
  clearMotion();armistice=true;resume();onEnter();save();
}
function setMode(level){
  if(level===p.mode||p.hunt)return;
  p.mode=level;
  for(const id of Object.keys(p.visited)){
    const z=+id,old=p.visited[z],next=spawn(z,level);
    // Switching difficulty cannot heal a living boss or reset an unfinished objective.
    next.forEach((e,i)=>{
      if(e.core&&old[i]?.core&&!p.cleared[z]&&!(z===2&&p.done))e.hp=Math.ceil(e.max*old[i].hp/old[i].max);
    });
    p.visited[z]=next;
  }
  clearMotion();armistice=true;recalc();save();
}
