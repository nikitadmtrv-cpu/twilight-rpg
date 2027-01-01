'use strict';
// The original campaign IDs are also the keys used by v0.18 saves.
// Ground units. A region is a portion of one continuous coordinate system.
const W=3200, H=2300, GX=1060, GY=1470, PITCH=.68;
const regions = [
  ['Космопорт Китса','Космопорт','#ffb154','искры'],
  ['Лес тесла-деревьев','Тесла-лес','#5affdb','разряды'],
  ['Мёртвый город поэтов','Город поэтов','#ff9bfb','лепестки'],
  ['Пустоши паломников','Пустоши','#ffce76','песок'],
  ['Станция Техноцентра','Техноцентр','#ffe361','импульсы'],
  ['Гробницы Времени','Гробницы','#89deff','снег'],
  ['Долина Шрайка','Долина','#ff643b','искры'],
  ['Обсерватория Китса','Обсерватория','#94dfff','звёзды'],
  ['Затопленные сады','Сады','#fff4aa','листья']
];
const grid = [[6,7,2],[5,0,1],[4,8,3]];
const compass = {
  up:[0,-1,'↑'], right:[1,0,'→'], down:[0,1,'↓'], left:[-1,0,'←']
};
function neighbor(z, dir) {
  const row = grid.findIndex(r => r.includes(z)), col = grid[row].indexOf(z);
  const [dx,dy] = compass[dir];
  return grid[row+dy]?.[col+dx] ?? -1;
}
const origins=regions.map((_,z)=>{
  const row=grid.findIndex(r=>r.includes(z)),col=grid[row].indexOf(z);
  return {x:col*(W+GX),y:row*(H+GY)};
});
const pos=(x,y,z=0)=>({x:origins[z].x+W*x/100, y:origins[z].y+H*y/100});
const local=(o,z)=>({x:(o.x-origins[z].x)/W,y:(o.y-origins[z].y)/H});
function regionAt(o){
  const col=limit(Math.floor((o.x+GX/2)/(W+GX)),0,2);
  const row=limit(Math.floor((o.y+GY/2)/(H+GY)),0,2);
  return grid[row][col];
}
const limit = (a,min,max) => Math.max(min,Math.min(max,a));
const distance = (a,b) => Math.hypot(a.x-b.x,(a.y-b.y)*PITCH);
const terminals=regions.map((_,z)=>({...pos(77,53,z),type:'terminal',label:'Терминал',z}));
const messages = {
  3:['Маршрут паломников','В журнале семь имён и восемь отпечатков голоса. Восьмой принадлежит тебе. Запись сделана за три дня до твоей высадки.'],
  4:['Ошибка прогноза','Техноцентр просчитал миллионы маршрутов. Во всех ты погибаешь по пути сюда. У самого короткого прогноза стоит твоя подпись.'],
  5:['Обратный отсчёт','Хронодатчик ожил. По ту сторону долины кто-то уже принял твоё предупреждение. Осталось его отправить.'],
  6:['Сигнал из будущего','Ты просишь экспедицию повернуть обратно. Сквозь треск прорывается знакомое «Принято». В космопорту твой голос впервые слышит Галео.']
};
function storyPack(z) {
  // x / y percentages, health, sprite, name, elite
  const packs = {
    1:[[31,44,36,0,'Скарабей'],[64,36,36,1,'Гончая'],[51,73,36,1,'Гончая'],[73,60,36,0,'Разведчик']],
    2:[[44,39,65,2,'Архивная гарпия'],[66,62,145,4,'Архивный страж',true]],
    3:[[27,52,85,3,'Песчаный скорпион'],[49,32,100,1,'Гончая'],[48,76,85,3,'Песчаный скорпион'],[67,54,210,5,'Сторожевой автомат',true]],
    4:[[39,35,115,0,'Перехватчик'],[43,73,120,3,'Патруль'],[63,61,120,0,'Перехватчик'],[68,37,280,5,'Защитный модуль',true]],
    5:[[25,52,145,2,'Хроноаномалия'],[47,72,150,0,'Зонд Гробниц'],[56,34,150,2,'Хроноаномалия'],[47,52,350,6,'Хрональный страж',true]],
    6:[[27,50,180,1,'Металлический фантом'],[50,72,180,2,'Временное эхо'],[49,33,170,3,'Металлический фантом'],[68,55,520,7,'Зверь из будущего',true]]
  };
  return (packs[z]||[]).map(([x,y,hp,sprite,name,boss=false]) =>
    ({...pos(x,y,z),hp,max:hp,sprite,name,boss,cd:.5,wind:0}));
}
// Story targets stay defeated. Patrols have their own timers and never lock terminals.
const danger=[1,2,3,4,5,6,8,2,2];
const breeds=['Разведчик','Гончая','Сирена','Скорпион','Костолом','Автомат','Вестник','Клык'];
const tribes=[[1,0,3],[0,1,2],[2,4,1],[3,1,5],[5,0,3],[2,6,0],[7,4,2],[0,2,1],[1,3,2]];
const patrolPositions=[
 [36,36],[52,37],[57,64],[24,52],[29,57],[72,44],[76,52],[48,78],[53,84],[47,19],[54,24],
 [36,65],[62,34],[61,72],[16,48],[85,52],[49,50],[40,48]
];
const modNames=['Пламя','Лёд','Яд','Броня'];
function patrol(z,i,rank=0,wave=0){
  let [x,y]=patrolPositions[i];
  if(z===0 && i===0){x=36;y=39}
  if(z===0 && i===1){x=49;y=36}
  const sprite=tribes[z][(i+wave)%3],elite=i===6||i===11||i===16;
  const mod=elite?(z+i+wave)%4:-1;
  const hp=Math.round((19+danger[z]**1.3*10)*(elite?2.15:1)*(1+1.15*rank));
  return {...pos(x,y,z),hp,max:hp,sprite,name:breeds[sprite]+(elite?' · '+modNames[mod]:''),
    home:i,wave,elite,mod,ranged:sprite===0||sprite===2,cd:1+(i%3)*.3,wind:0};
}
function populate(z,crew,rank=0){
  const story=crew.filter(e=>e.home==null&&!e.hunt);
  if(!story.length)story.push(...storyPack(z));
  for(const e of story)e.core=true;
  const count=z===0?11:18;
  const group=Array.from({length:count},(_,i)=>crew.find(e=>e.home===i)||patrol(z,i,rank));
  return story.concat(group,crew.filter(e=>e.hunt));
}
function spawn(z,rank=0){
  const original=storyPack(z);
  for(const e of original)e.max=e.hp=Math.round(e.max*(1+rank*1.4));
  return populate(z,original,rank);
}
function fresh() {
  return {...pos(43,53),mapRevision:4,hp:100,max:100,heroClass:'warrior',mp:100,cp:60,
    level:1,xp:0,gold:0,pots:3,kills:0,quest:0,zone:0,weapon:0,done:false,chapter:0,
    cleared:{},final:false,visited:{},jobs:{},found:{},track:'main',stars:0,ending:''};
}
function restored(s) {
  if(!s || !Number.isFinite(s.x) || !Number.isFinite(s.y) || !regions[s.zone] || !(s.level>=1)) return fresh();
  const a = {...fresh(),...s};
  // Keep defeated enemies, boss/terminal flags, inventory and class when moving to the new arenas.
  if(!(s.mapRevision>=3)) {
    const old = {...(s.visited||{})};
    if(Array.isArray(s.enemies)) old[s.zone]=s.enemies;
    a.visited={};
    for(const [k,pack] of Object.entries(old)){
      const list=storyPack(+k);
      if(!Array.isArray(pack)) continue;
      list.forEach((foe,i)=>{
        if(pack[i]) foe.hp=limit(pack[i].hp,0,foe.max);
        if(a.cleared[k] || (+k===2 && a.done && foe.boss)) foe.hp=0;
      });
      a.visited[k]=list;
    }
    Object.assign(a,pos(s.zone===0?43:50,s.zone===0?53:79,s.zone));
    a.jobs.radio=limit(a.quest||0,0,2);
    // Old saves beyond a gate must retain a way back.
    if(a.zone>=3 && a.zone<=6) a.done=true;
    for(let i=3;i<a.zone && i<=5;i++) a.cleared[i]=true;
  }
  if(s.mapRevision===3){
    // v0.19 saved local coordinates. Convert once, including the living patrols.
    const upgrade=(obj,z)=>{
      const dest=pos(limit(obj.x/25.6,6,94),limit(obj.y/16,7,93),z);
      Object.assign(obj,dest);
    };
    upgrade(a,s.zone);
    for(const [id,list] of Object.entries(a.visited)) if(origins[id]&&Array.isArray(list)){
      for(const e of list)upgrade(e,+id);
    }
  }
  a.mapRevision=4;
  delete a.enemies;
  return a;
}
function gate(z) {
  if(z<0) return 'Край карты';
  if(z===3 && !p.done) return 'Победи стража в Городе поэтов';
  if(z>=4 && z<=6 && !p.cleared[z-1]) return 'Нужен терминал • '+regions[z-1][1];
  return '';
}
function pathTo(z,to) {
  const queue=[[z,[]]], seen=new Set([z]);
  while(queue.length){
    const [at,steps]=queue.shift();
    if(at===to) return steps;
    for(const dir of Object.keys(compass)){
      const next=neighbor(at,dir);
      if(seen.has(next) || gate(next)) continue;
      seen.add(next);
      queue.push([next,[...steps,dir]]);
    }
  }
  return null;
}
const npcs=[
  ['radio',0,54,54,'Галео','Связной Гегемонии'],
  ['coil',0,32,63,'Рин','Механик причала'],
  ['stars',7,27,56,'Вея','Астроном'],
  ['letter',8,33,46,'Омар','Почтальон'],
  ['lotus',8,64,66,'Ива','Смотрительница сада'],
  ['poem',2,26,58,'Дион','Последний поэт'],
  ['pulse',4,26,53,'Ноль','Беглый прогнозист'],
  ['echo',5,68,67,'Тея','Слепая провидица']
].map(([id,z,x,y,name,role],i)=>({id,z,...pos(x,y,z),name,role,sprite:8+i,type:'npc'}));

const quests={
  radio:{
    name:'Мёртвая частота',
    offer:'Услышал твой голос за три дня до посадки. Четыре дрона в лесу глушат конец сообщения. Сними помехи, и я узнаю, о чём ты нас предупреждал.',
    goal:'Уничтожь четырёх врагов в лесу',
    reward:'Урон +8  ·  3 аптечки',
    answer:'«Не ходи в долину». Вот твои последние слова. Возьми усилитель. Мы оба знаем, что ты всё равно пойдёшь.',
    after:'Частота чистая. Она по-прежнему передаёт только твоё дыхание.',
    grant(){p.quest=2;p.weapon++;p.pots+=3;}
  },
  coil:{
    name:'Запас хода',
    offer:'Двигатель разбит, а спасательный катер уже подал сигнал с орбиты. Помоги ему взлететь. С тесла-деревьев осыпаются заряженные ядра. Мне хватит трёх.',
    goal:'Собери три ядра в тесла-лесу',
    reward:'Урон +5',
    answer:'Смотри вверх. Видишь огонёк над мачтой? Это мы. Остаток заряда я отвела на твоё оружие.',
    after:'Уже второй час катер шлёт нам благодарности. Один и тот же час.',
    grant(){}
  },
  stars:{
    name:'Небо наизнанку',
    offer:'Три звезды на полу повторяют маршрут пропавшего корабля. Зажги вторую, потом первую, потом третью. Иначе корабль снова начнёт путь с Земли.',
    goal:'Зажги звёзды по порядку  II → I → III',
    reward:'Максимум CP и MP +20',
    answer:'Вот он, между созвездиями. Теперь я вижу, где искать экипаж. Возьми батарею телескопа.',
    after:'Одни ставят памятники погибшим. Я отмечаю их координаты.',
    grant(){}
  },
  letter:{
    name:'Письмо отцу',
    offer:'У меня письмо для поэта Диона. Почерк его дочери. Ей четыре года, а на конверте штамп столетней давности. Отнесёшь в Город поэтов?',
    goal:'Отдай письмо Диону в Городе поэтов',
    reward:'Здоровье +30',
    answer:'Значит, она научилась писать. Хорошая новость. Я так боялся, что её будущее уже стёрли.',
    after:'Сегодня ни одного письма из будущего. Я отвык от тишины.',
    grant(){p.max+=30;}
  },
  lotus:{
    name:'Дождь из лепестков',
    offer:'Вода уходит вверх. Через час в пруду останутся одни воспоминания. Собери три лотоса, пока их можно высушить для лекарств.',
    goal:'Собери три лотоса в садах',
    reward:'Лечение +20  ·  2 аптечки',
    answer:'Понюхай. Видишь, как пахнет дождь, которого ещё не было? Теперь каждая твоя аптечка сильнее.',
    after:'Я оставила одно семя. На случай, если дождь передумает.',
    grant(){p.pots+=2;}
  },
  poem:{
    name:'Разорванная песнь',
    offer:'Мою последнюю песнь ветер разорвал надвое. Один лист унесло к телескопу в обсерватории, другой — к палаткам на пустошах. Верни их, пока я ещё помню мелодию.',
    goal:'Найди листы в обсерватории и пустошах',
    reward:'40 опыта  ·  2 аптечки',
    answer:'Листы чистые. Чернила ещё не высохли у меня на пальцах. Теперь я знаю, что мне предстоит их написать.',
    after:'Песнь готова. Никак не решу, в каком порядке петь куплеты.',
    grant(){p.pots+=2;gain(40);}
  },
  pulse:{
    name:'Свободная переменная',
    offer:'Я спрятал своё имя в памяти станции. Пока работает защита, Техноцентр видит каждый мой шаг. Останови охрану и запусти терминал.',
    goal:'Запусти терминал Техноцентра',
    reward:'Здоровье +25  ·  урон +6',
    answer:'Впервые за двести лет я не знаю, куда пойду. Какое редкое чувство. Вот код доступа к моему силовому контуру.',
    after:'Я решил остаться здесь. Теперь это моё решение.',
    grant(){p.max+=25;}
  },
  echo:{
    name:'Два отражения',
    offer:'Одно зеркало в Гробницах помнит твою смерть. Второе, в затопленном саду, помнит тебя ребёнком. Коснись обоих и принеси мне то, что услышишь.',
    goal:'Коснись зеркал в Гробницах и садах',
    reward:'Другой финал на выбор  ·  3 аптечки',
    answer:'Оба голоса твои. Когда доберёшься до передатчика в долине, реши, кому дать слово.',
    after:'Я слышу два голоса. Удивительно, как по-разному они молчат.',
    grant(){p.pots+=3;}
  }
};
const pickups=[
  ['coil',1,33,68,'Ядро'],['coil',1,50,30,'Ядро'],['coil',1,66,65,'Ядро'],
  ['lotus',8,25,63,'Лотос'],['lotus',8,50,32,'Лотос'],['lotus',8,74,46,'Лотос'],
  ['stars',7,50,33,'I'],['stars',7,40,69,'II'],['stars',7,67,56,'III'],
  ['poem',7,69,35,'Лист'],['poem',3,67,32,'Лист'],
  ['echo',5,34,34,'Зеркало'],['echo',8,48,72,'Зеркало']
].map(([id,z,x,y,label],i)=>({id,z,...pos(x,y,z),label,type:'item',key:'item'+i}));
const starOrder=['II','I','III'];
const stateOf=id=>p.jobs[id]||0;
const finished=id=>stateOf(id)===2;
const host=id=>npcs.find(n=>n.id===id);
const pack=z=>p.visited[z] || [];
const alive=z=>pack(z).filter(e=>e.hp>0);
const guards=z=>alive(z).filter(e=>e.core);
const forestKills=()=>Math.min(4,p.forest||0);
function remaining(id){
  return pickups.filter(item=>item.id===id && !p.found[item.key]);
}
function objective(id){
  const q=quests[id];
  if(id==='radio') return forestKills()<4 ? {z:1,txt:q.goal+' • '+forestKills()+'/4'} : null;
  if(id==='pulse') return p.cleared[4]?null:{z:4,txt:q.goal};
  if(id==='letter') return p.found.letter?null:{z:2,txt:q.goal};
  if(id==='stars') return p.stars>=3?null:{z:7,txt:q.goal+' • '+p.stars+'/3'};
  const left=remaining(id);
  if(!left.length) return null;
  const total=pickups.filter(i=>i.id===id).length;
  const target=left.find(i=>i.z===p.zone)||left.find(i=>!gate(i.z))||left[0];
  return {z:target.z,txt:q.goal+' • '+(total-left.length)+'/'+total};
}
const ready=id=>stateOf(id)===1 && !objective(id);
function task(id) {
  if(id!=='main'){
    const n=host(id);
    if(!stateOf(id)) return {z:n.z,txt:'Поговори • '+n.name+' · '+regions[n.z][1]};
    if(finished(id)) return {z:n.z,txt:'Выполнено • '+quests[id].reward};
    return objective(id)||{z:n.z,txt:'Забери награду • '+n.name+' · '+regions[n.z][1]};
  }
  if(p.final) return {z:0,txt:'Сигнал передан. Экспедиция завершена'};
  if(!p.done){
    if(!p.quest && !pack(1).length && !pack(2).length) return {z:0,txt:'Подойди к Галео в космопорту'};
    if(forestKills()<4 && p.zone!==2) return {z:1,txt:'Очисти частоту • Тесла-лес  '+forestKills()+'/4'};
    return {z:2,txt:'Победи архивного стража • Город поэтов'};
  }
  const z=[3,4,5,6].find(i=>!p.cleared[i]);
  if(!z) return {z:0,txt:'Экспедиция завершена'};
  const num=guards(z).length;
  return {z,txt:p.zone===z && num?'Отключи охрану • осталось '+num:'Запусти терминал • '+regions[z][1]};
}
function guidance(){
  const t=task(p.track);
  if(p.track==='main' && p.final) return {txt:t.txt};
  const steps=pathTo(p.zone,t.z);
  if(!steps) return {txt:gate(t.z)};
  return {dir:steps[0],txt:t.txt};
}
function objectsHere(z=p.zone){
  const list=npcs.filter(n=>n.z===z);
  if(messages[z]) list.push(terminals[z]);
  for(const i of pickups){
    if(i.z!==z || stateOf(i.id)!==1 || p.found[i.key]) continue;
    list.push(i);
  }
  return list;
}
function nearby(){
  return objectsHere().filter(o=>distance(o,p)<(o.type==='terminal'?235:205))
    .sort((a,b)=>distance(a,p)-distance(b,p))[0];
}
function take(item){
  if(item.id==='stars'){
    if(item.label!==starOrder[p.stars]){
      p.stars=0;
      for(const star of pickups.filter(i=>i.id==='stars')) delete p.found[star.key];
      say('Созвездие погасло. Начни с II → I → III');
      save();return;
    }
    p.stars++;
  }
  p.track=item.id;
  p.found[item.key]=true;
  burst(item,'#7affdd');
  say(ready(item.id)?'Готово • '+task(item.id).txt:task(item.id).txt);
  save();
}
