'use strict';
// All operations in camp run on the pause screen, including the portable market.
let pocket='bag',chosenItem=0;
const pockets={bag:'Рюкзак',gear:'Надето',stash:'Сундук',market:'Рынок'};
const slotPaths=[
  'M7 29 28 5 36 3 35 12 13 34M5 23 19 37M12 30 4 38',
  'M5 23V15Q20-6 35 15V23L24 20V35H16V20L5 23ZM20 6V16M6 26V31L12 35V25M34 26V31L28 35V25',
  'M5 10 14 5Q20 15 26 5L35 10 30 18 29 32 20 37 11 32 10 18Z M9 16 20 23 31 16M20 23V36',
  'M10 36V29L4 19 8 16 13 20 12 8 16 7 18 16 19 4 23 4 24 16 27 7 31 9 30 20 34 14 36 17 29 29V36ZM11 30H28',
  'M12 5H32L27 24 33 28 30 36 5 36 5 30 16 24Z M14 11H30M17 24H26M9 31H30',
  'M12 10 20 3 28 10 20 20ZM10 14C-9 42 49 42 30 14M12 22C9 33 31 33 28 22',
  'M3 6Q20 36 37 6M20 15 29 25 20 37 11 25Z M20 23V30',
  'M4 10 20 4 36 10 32 26 20 37 8 26Z M20 4V36M5 13 20 20 35 13'
];
function itemIcon(slot){
  return '<svg viewBox="0 0 40 40"><path d="'+slotPaths[slot]+'" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" fill="none"/></svg>';
}
function line(parent,html,cls=''){
  const el=document.createElement('div');el.className=cls;el.innerHTML=html;parent.append(el);return el;
}
function infoMods(it,other){
  if(!it.known)return 'Свойства скрыты';
  const mods=modifiers(it),old=modifiers(other);
  return [...new Set([...Object.keys(mods),...Object.keys(old)])].map(k=>{
    const [title,,unit='']=property[k],diff=(mods[k]||0)-(old[k]||0);
    return '<div>'+title+'  +'+(mods[k]||0)+unit+
      (other&&diff?' <b class="'+(diff>0?'plus':'minus')+'">'+(diff>0?'▲ ':'▼ ')+Math.abs(diff)+unit+'</b>':'')+'</div>';
  }).join('');
}
const itemName=it=>it.known?it.name:'Неизвестно · '+slots[it.slot].toLowerCase();
function inventory(where=pocket,id=chosenItem){
  const menu=$('pockets'),list=$('goods'),desc=$('detail');
  const same=where===pocket,top=same?list.scrollTop:0;
  pocket=where;menu.replaceChildren();list.replaceChildren();desc.replaceChildren();
  for(const [k,v] of Object.entries(pockets))addButton(menu,v,()=>inventory(k,0),k===where?'selected':'');
  const saveBag=(to=where,focus=id)=>{recalc();save();inventory(to,focus)};
  const bank=where==='stash',worn=where==='gear';
  const cost=(parent,label,value,fn,enable=true)=>{
    const b=addButton(parent,label+' · '+value+' ◈',()=>{if(p.gold<value||!enable)return;p.gold-=value;fn();saveBag()});
    b.disabled=!enable||p.gold<value;return b;
  };
  if(where==='market'){
    line(list,'Рынок Китса   •   '+p.gold+' ◈','eyebrow');
    cost(list,'Аптечка  +1',12,()=>p.pots++);
    cost(list,'Заряд  +1',10,()=>p.cells++);
    cost(list,'Тайник с вещью',49,()=>p.bag.unshift(rollItem(Math.max(1,rollTier(1)),p.level)),p.bag.length<24);
    cost(list,'Случайная руна',35,()=>p.runes[Math.floor(Math.random()*3)]++);
    cost(list,p.merc?'Усилить дрон':'Нанять дрон',85+65*p.merc,()=>p.merc++,p.merc<5);
    line(desc,'<h2>Мастерская Рин</h2><p>Боевой дрон · '+p.merc+'/5. Сам ищет цель и стреляет раз в 1,2 с.</p>');
    const inputs=p.bag.filter(it=>it.tier<2).sort((a,b)=>a.price-b.price).slice(0,3);
    line(desc,'<p>Переплавка трёх простых или магических вещей в одну редкую.</p><small>'+inputs.map(itemName).join(' · ')+'</small>');
    const forge=addButton(desc,'Переплавить  '+inputs.length+'/3',()=>{
      if(inputs.length<3)return;
      p.bag=p.bag.filter(i=>!inputs.includes(i));
      const out=rollItem(2,Math.max(p.level,...inputs.map(i=>i.level)));
      out.known=true;out.sockets=2;p.bag.unshift(out);saveBag('bag',out.id);
    },'gilt');
    forge.disabled=inputs.length!==3;
    line(desc,'<small>Руны в вещах при переплавке сгорают. Чтобы продать вещь, открой рюкзак.</small>');
    list.scrollTop=top;return;
  }
  const items=Object.values(p[where]),it=items.find(x=>x.id===id)||items[0];
  chosenItem=it?.id||0;
  line(list,pockets[where]+'   '+items.length+' / '+(worn?8:bank?60:24)+'   ·   '+p.gold+' ◈','eyebrow');
  for(const x of items){
    const b=addButton(list,'',()=>inventory(where,x.id),'gearItem'+(it===x?' selected':''));
    b.style.color=glints[x.tier];
    b.innerHTML=itemIcon(x.slot)+'<span>'+itemName(x)+'<small>'+qualities[x.tier]+' · '+slots[x.slot]+'</small></span><b>'+('◆'.repeat(x.runes.length))+('◇'.repeat(x.sockets-x.runes.length))+'</b>';
  }
  list.scrollTop=top;
  if(!it){
    line(desc,'<h2>'+pockets[where]+'</h2><p>'+(worn?'Первый опознанный предмет каждого типа надевается автоматически.':bank?'Переложи сюда вещи из рюкзака.':'Подойди к добыче, чтобы подобрать её. Первые вещи герой надевает сам.')+'</p>');
    addButton(desc,worn?'На рынок':'Надето',()=>inventory(worn?'market':'gear'));return;
  }
  const equipped=worn?null:p.gear[it.slot];
  line(desc,'<div class="eyebrow">'+slots[it.slot]+'   ·   '+qualities[it.tier]+'  ·  ур. '+it.level+'</div><h2 style="color:'+glints[it.tier]+'">'+itemName(it)+'</h2>');
  const row=line(desc,'','commands');
  if(!it.known)cost(row,'Опознать',5,()=>it.known=true);
  else if(!bank&&!worn)addButton(row,equipped?'Заменить':'Надеть',()=>{
    p.bag=p.bag.filter(x=>x!==it);if(equipped)p.bag.unshift(equipped);
    p.gear[it.slot]=it;saveBag('gear',it.id);
  },'gilt');
  if(worn||bank){
    addButton(row,p.bag.length>=24?'Рюкзак полон':worn?'Снять':'В рюкзак',()=>{
      if(p.bag.length>=24)return;
      if(worn)delete p.gear[it.slot];else p.stash=p.stash.filter(x=>x!==it);
      p.bag.unshift(it);saveBag('bag',it.id);
    }).disabled=p.bag.length>=24;
  }else{
    addButton(row,'В сундук',()=>{
      if(p.stash.length>=60)return;
      p.bag=p.bag.filter(x=>x!==it);p.stash.unshift(it);saveBag();
    }).disabled=p.stash.length>=60;
    addButton(row,'Продать · '+it.price+' ◈',()=>{
      if(!p.bag.includes(it))return;
      p.gold+=it.price;p.bag=p.bag.filter(x=>x!==it);saveBag();
    });
  }
  if(equipped)line(desc,'<small>Сравнение с предметом «'+equipped.name+'»</small>');
  line(desc,infoMods(it,equipped),'properties');
  if(it.tier===3)line(desc,'Орион · '+perks.pieces+'/8. Две вещи дают +12 урона и +12% сопротивления. Четыре дают +85 здоровья и +5% кражи жизни.','setNote');
  if(it.known&&!bank){
    const combo=runeBonus(it);
    line(desc,'<div class="eyebrow">'+(combo?combo[0]+' · ':'')+Array.from({length:it.sockets},(_,i)=>it.runes[i]!=null?'◆ '+runeNames[it.runes[i]]:'◇ Гнездо').join('  ')+'</div>');
    if(it.runes.length<it.sockets){
      const runes=line(desc,'','commands');
      runeNames.forEach((r,i)=>addButton(runes,r+' ×'+p.runes[i],()=>{
        if(p.runes[i]&&it.runes.length<it.sockets){it.runes.push(i);p.runes[i]--;saveBag(where,it.id)}
      }).disabled=!p.runes[i]);
      line(desc,'<small>Нажми на руну для вставки. Искра +7 огня, Иней +7 холода, Кровь +3% кражи жизни.</small>');
    }
    if(it.runes.length)cost(desc,'Извлечь руны',15,()=>{for(const n of it.runes)p.runes[n]++;it.runes=[]});
    if(it.sockets===2)line(desc,'<small>Порядок важен. Искра → Иней даёт +15% скорости атаки, Иней → Кровь +22% сопротивления, Кровь → Искра +18 урона.</small>');
  }
  desc.scrollTop=0;
}
function heroPage(preserve=false){
  const stats=$('attributes'),tree=$('talents');
  const l=preserve?stats.scrollTop:0,r=preserve?tree.scrollTop:0;
  stats.replaceChildren();tree.replaceChildren();
  const rerender=()=>{recalc();syncClass();save();heroPage(true)};
  line(stats,'<div class="eyebrow">Уровень '+p.level+'  ·  Опыт '+p.xp+' / '+60*p.level+'  ·  '+p.gold+' ◈</div><h2>'+(mage()?'Оператор поля':'Штурмовик')+'</h2>');
  line(stats,'Характеристики   ·   свободно '+p.statPts,'eyebrow');
  statLabels.forEach((title,i)=>{
    const b=addButton(stats,'',()=>{
      if(p.statPts<=0)return;
      p.statPts--;p.attributes[i]++;
      if(i===2)p.hp+=6;
      rerender();
    },'upgrade');
    b.innerHTML='<span>'+title+'  '+p.attributes[i]+'<small>'+statHints[i]+'</small></span><b>＋</b>';b.disabled=p.statPts<=0;
  });
  line(stats,'<div>Урон '+power()+'  ·  Броня '+perks.armor+'  ·  HP '+maxHealth()+'</div><div>Крит '+perks.crit+'%  ·  Блок '+perks.block+'%  ·  Кража жизни '+perks.leech+'%</div><div>Огонь '+perks.fire+'  ·  Холод '+perks.frost+'  ·  Яд '+perks.venom+'</div><div>Сопротивление '+perks.res+'%  ·  Поиск вещей '+perks.mf+'%</div><div>Победы '+p.kills+'  ·  Сложность «'+modes[p.mode]+'»</div>','properties');
  addButton(stats,'Сменить класс',()=>{switchClass();heroPage()});
  addButton(stats,'Сброс очков  ·  50 ◈',()=>{
    if(p.gold<50)return;
    p.gold-=50;p.attributes.fill(0);p.statPts=5*(p.level-1);p.rank=[1,0,0,1,0,0,0,0,0];p.skillPts=p.level-1;p.active=[0,3];rerender();
  }).disabled=p.gold<50||p.level===1;
  line(tree,'Навыки   ·   свободно '+p.skillPts,'eyebrow');
  const first=mage()?3:0;
  for(const id of [first,first+1,first+2,6,7,8]){
    const [name,hint,level,cost,cd]=talentData[id],live=id===selectedSkill(),learned=p.rank[id];
    const need=level>p.level?'Уровень '+level:id<6&&id%3===2&&!p.rank[id-1]?'Изучи «'+talentData[id-1][0]+'»':'';
    const node=line(tree,'','perk'+(live?' equipped':''));
    const choice=addButton(node,'',()=>{
      if(id<6&&learned){p.active[mage()?1:0]=id;rerender()}
    });
    choice.innerHTML='<span>'+(live?'◆ ':'')+name+'  '+learned+'/5</span><small>'+hint+'</small><small>'+(need||(!cd?'':(live?'Выбрано':learned?'Нажми для выбора':'Активный')+' · '+cost+(mage()?' MP':' CP')+' · '+(cd*(1-.06*Math.max(0,learned-1))).toFixed(1)+' c'))+'</small>';
    const plus=addButton(node,learned>=5?'✓':'＋',()=>{
      if(need||!p.skillPts||p.rank[id]>=5)return;
      p.skillPts--;p.rank[id]++;if(id<6)p.active[mage()?1:0]=id;rerender();
    });
    plus.setAttribute('aria-label','Улучшить · '+name);plus.disabled=!!need||!p.skillPts||learned>=5;
  }
  line(tree,'<small>Уровень даёт 5 очков характеристик и 1 очко навыка. Очки общие для обоих классов.</small>');
  stats.scrollTop=l;tree.scrollTop=r;
}
function travelPanel(z){
  const pane=$('travel');pane.replaceChildren();
  if(p.visited[z]&&z!==p.zone&&!gate(z))addButton(pane,z===0?'Портал в Китс':'К маяку',()=>teleport(z),'gilt');
  if(p.zone===0&&p.portal)addButton(pane,'Назад · '+regions[p.portal.zone][1],()=>teleport(p.portal.zone,p.portal));
  if(p.hunt){
    line(pane,'Охота · '+regions[p.hunt.z][1]+' · волна '+p.hunt.wave+'/3','eyebrow');
  }else if(z===p.zone){
    const b=addButton(pane,insideArena()?'Охота '+(p.hunts+1)+' · 3 волны':'Для охоты иди к центру',()=>{
      box(null,'Охота '+(p.hunts+1),'Отбей две волны и одолей Пожирателя света. Цели отмечены сиреневым. Можно уйти и вернуться в этот район.','Награда · уникальная вещь и '+(90+10*p.hunts)+' монет',[
        ['Начать охоту',startHunt],['Назад',()=>pause()]]);
    },'gilt');
    b.disabled=!insideArena();
  }
  if(p.loss?.z===z)line(pane,'Тайник · '+p.loss.gold+' ◈','eyebrow');
}
function difficulty(){
  box(null,'Сложность мира','На каждом новом уровне враги становятся сильнее, растут опыт и шансы найти редкую вещь. Патрули и побеждённые стражи завершённых районов появятся снова.','Текущий режим · '+modes[p.mode]+'   /   Сопротивление '+(-15*p.mode)+'%',[
    ...modes.map((name,i)=>[name,()=>{setMode(i);pause('settings')}]),['Назад',()=>pause('settings')]
  ]);
}
