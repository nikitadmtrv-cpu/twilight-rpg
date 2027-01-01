'use strict';
const portrait=matchMedia('(orientation: portrait)');
const frozen=()=>portrait.matches || !$('veil').hidden || !$('loading').hidden || document.hidden || loadingZone;
let loadingZone=true,notice='',until=0,nextHud=0,opened='',currentJob='',lastSave=0;
function say(text,seconds=2.2){notice=text;until=time+seconds;nextHud=0}
const str=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value};
function addButton(parent,text,fn,style=''){
  const b=document.createElement('button');b.textContent=text;b.className=style;
  b.onclick=fn;parent.append(b);return b;
}
function resetJoy(){
  const id=joy.id;joy.id=null;joy.x=joy.y=0;
  $('stick').style.transform='none';
  $('joystick').classList.remove('active');
  if(id!==null&&$('joystick').hasPointerCapture(id))$('joystick').releasePointerCapture(id);
}
function stopInput(){keys.clear();hold=false;resetJoy()}
function show(dialog){
  stopInput();save();
  $('hud').hidden=true;$('veil').hidden=false;
  $('dialogue').hidden=!dialog;$('menu').hidden=dialog;
}
function resume(){
  $('veil').hidden=true;$('hud').hidden=false;
  stopInput();opened='';nextHud=0;drawHUD();save();
}
function box(n,title,body,terms,choices){
  show(true);
  illustrate(n);
  str('speaker',title);str('role',n?n.name+'  /  '+n.role:'Гиперион   ✦   Сигнал из будущего');
  str('words',body);str('terms',terms);
  $('choices').replaceChildren();
  for(const [i,[text,fn]] of choices.entries()) addButton($('choices'),text,fn||resume,i===0?'gilt':'');
  document.querySelector('.lines').scrollTop=0;
}
function converse(n){
  const id=n.id,q=quests[id];
  if(id==='poem'&&stateOf('letter')===1&&!p.found.letter){
    return box(n,'Письмо отцу','Она пишет, что слышит меня всякий раз, когда идёт дождь. Как странно. Именно тогда я и читаю ей вслух.','Письмо Омара • Город поэтов',[
      ['Передать письмо',()=>{p.found.letter=true;p.track='letter';resume();say(task('letter').txt)}],['Позже']]);
  }
  if(!stateOf(id)){
    return box(n,q.name,q.offer,q.goal+'\nНаграда · '+q.reward,[
      ['Принять',()=>{
        p.jobs[id]=1;if(id==='radio')p.quest=1;
        p.track=id;resume();say(task(id).txt,2.8);
      }],['Позже']]);
  }
  if(ready(id)){
    return box(n,q.name,q.answer,q.reward,[
      ['Забрать награду',()=>{
        if(ready(id)){
          p.jobs[id]=2;q.grant();restore();if(p.track===id)p.track='main';
          burst(p,'#fff0a6');
        }
        resume();say('Получено • '+q.reward,3);
      }],['Позже']]);
  }
  if(finished(id))return box(n,q.name,q.after,'Задание выполнено',[[id==='radio'?'Восстановить силы':'Дальше',()=>{
    if(id==='radio'){restore();say('Силы восстановлены')}
    resume();
  }]]);
  box(n,q.name,q.offer,task(id).txt,[['Следить',()=>{p.track=id;resume()}],['Закрыть']]);
}
function activate(){
  const z=p.zone,[title,body]=messages[z];
  if(!p.cleared[z]&&guards(z).length) return say('Охрана у терминала • осталось '+guards(z).length);
  const set=(ending)=>{
    if(!p.cleared[z]){
      p.cleared[z]=true;p.chapter=Math.max(p.chapter,z-2);p.weapon++;p.pots+=4;restore();
    }
    if(z===6){p.final=true;p.ending=ending}
    p.track='main';save();
    const endingText=ending==='child'?'Ты оставляешь ребёнку одну фразу. «Если услышишь мой голос, не бойся». На записи из космопорта впервые слышен смех. Круг разомкнулся.':body;
    box(null,ending==='child'?'Другой голос':title,endingText,
      z===6?'Экспедиция завершена • можно продолжать путешествие':task('main').txt,[['Дальше',()=>{resume();onEnter()}]]);
  };
  if(z===6 && finished('echo') && (!p.ending || p.ending==='warning')){
    return box(null,'Два голоса','В одном канале слышны шаги экспедиции. В другом ребёнок ждёт, что кто-нибудь ответит. Кому отправить сигнал?','Тея открыла вторую частоту',[
      ['Предупредить отряд',()=>set('warning')],['Ответить ребёнку',()=>set('child')],['Позже']]);
  }
  set(p.ending||'warning');
}
function interact(){
  if(frozen()||p.hp<=0)return;
  const o=nearby();
  if(!o) return pause('journal');
  if(o.type==='npc')converse(o);
  else if(o?.type==='terminal')activate();
  else take(o);
}
function defeat(){
  box(null,'Связь потеряна','Запись твоего голоса снова звучит в космопорту.',p.loss?'Вернись за тайником · '+p.loss.gold+' монет · '+regions[p.loss.z][1]:'Все задания, находки и победы сохранены.',[['Вернуться в Китс',()=>{resume();revive()}]]);
}
function switchClass(){
  p.heroClass=mage()?'warrior':'mage';flash=0;syncClass();save();
}
function syncClass(){
  const id=selectedSkill();
  $('skillIcon').setAttribute('href','#'+['star','sword','shield','star','spell','star'][id]);
  str('skillName',talentData[id][0]);$('cast').setAttribute('aria-label',talentData[id][0]);
  str('difficulty','Сложность · '+modes[p.mode]+(p.hunt?' · идёт охота':''));
  $('difficulty').disabled=!!p.hunt;
  $('attack').classList.toggle('magic',mage());
  $('resource').classList.toggle('mp',mage());
  $('resourceIcon').setAttribute('href',mage()?'#star':'#shield');
  $('weapon').setAttribute('href',mage()?'#spell':'#sword');
  $('attack').setAttribute('aria-label',mage()?'Импульс':'Клинок');
  str('classToggle','Класс · '+(mage()?'Оператор поля':'Штурмовик')+' ↔');
}
function exits(){
  $('exits').replaceChildren();
  for(const dir of Object.keys(compass)){
    const z=neighbor(p.zone,dir);if(z<0)continue;
    const node=document.createElement('div');node.id='to-'+dir;
    node.className='exit '+dir+(gate(z)?' locked':'');
    node.innerHTML='<svg><use href="#'+(gate(z)?'lock':'arrow')+'"/></svg><span>'+regions[z][1]+'</span>';
    $('exits').append(node);
  }
}
function drawHUD(){
  str('hpText','HP  '+Math.ceil(p.hp)+' / '+maxHealth());
  str('charges',String(p.cells));
  $('xpFill').style.width=(100*p.xp/(60*p.level))+'%';
  str('xpText','УР. '+p.level+'   ·   '+p.xp+' / '+(60*p.level)+(p.skillPts+p.statPts?'    ＋':''));
  $('experience').classList.toggle('upgradeable',!!(p.skillPts+p.statPts));
  str('cooldown',skillCD>0?skillCD.toFixed(1):'');
  $('cast').classList.toggle('spent',skillCD>0||(mage()?p.mp:p.cp)<talentData[selectedSkill()][3]);
  $('hpFill').style.width=100*p.hp/maxHealth()+'%';
  const val=mage()?p.mp:p.cp, max=mage()?maxMP():maxCP();
  str('resourceText',(mage()?'MP  ':'CP  ')+Math.ceil(val)+' / '+max);
  $('resourceFill').style.width=100*val/max+'%';
  str('pots',String(p.pots));
  str('district',p.hunt?.z===p.zone?'ОХОТА '+p.hunt.depth+'  ·  '+p.hunt.wave+'/3  ·  ЦЕЛЕЙ '+huntMobs().length:'ГИПЕРИОН  ✦  ВРАГОВ '+alive(p.zone).length);
  $('attack').classList.toggle('swinging',flash>0);
  const o=nearby(),guide=guidance(),q=local(p,p.zone);
  radar();
  $('talk').classList.toggle('ready',!!o);
  const action=!o?'Задания':o.type==='npc'?'Говорить':o?.type==='terminal'?'Открыть':'Взять';
  str('actName',action);
  $('talk').setAttribute('aria-label',action);
  $('actIcon').setAttribute('href',o&&o.type!=='npc'?'#star':'#speech');
  str('msg',time<until?notice:armistice&&!p.kills&&p.zone===0?'Зажми атаку или нажми «'+talentData[selectedSkill()][0]+'»':o&&o.type==='npc'?'◇  '+o.name+'  ·  '+quests[o.id].name:
    o&&o.type==='item'?'◇  '+o.label:o?.type==='terminal'?'◇  '+messages[p.zone][0]:guide.txt);
  $('msg').classList.toggle('award',time<until||!!o);
  for(const dir of Object.keys(compass)){
    const el=$('to-'+dir);if(!el)continue;
    const [dx,dy]=compass[dir];
    const d=dx?(dx>0?1-q.x:q.x):(dy>0?1-q.y:q.y);
    el.classList.toggle('tracked',guide.dir===dir);
    const next=neighbor(p.zone,dir),locked=!!gate(next);
    el.classList.toggle('reveal',d<.24||p.zone===0);
    el.style.opacity=d>.64&&guide.dir!==dir?'.28':'1';
    if(locked!==el.classList.contains('locked')){
      el.classList.toggle('locked',locked);
      el.querySelector('use').setAttribute('href',locked?'#lock':'#arrow');
    }
  }
}
function onEnter(){
  until=0;nextHud=0;
  syncClass();exits();str('zoneName',regions[p.zone][0]);
  drawHUD();
}
function showMap(z=p.zone){
  $('grid').replaceChildren();
  for(const id of grid.flat()){
    const here=id===p.zone,locked=gate(id),n=task(p.track).z===id&&!(p.track==='main'&&p.final);
    const b=addButton($('grid'),'',()=>showMap(id),
      [here?'here':'',locked?'unknown':'',id===z?'selected':''].join(' '));
    const shade=here?'#130b2390':locked?'#0d0a17cb':'#100a1a99';
    b.style.backgroundImage='linear-gradient('+shade+',#100a1ac9),url(art/'+id+'.webp)';
    b.innerHTML='<small>'+(here?'◆ Ты здесь':locked?'Закрыто':n?'✦ Цель':p.visited[id]?'◇':'·')+'</small><span>'+regions[id][1]+'</span>';
  }
  const path=pathTo(p.zone,z);
  const names=npcs.filter(n=>n.z===z).map(n=>n.name+(ready(n.id)?' ✓':stateOf(n.id)?'':' !'));
  str('mapTitle',regions[z][0]);
  str('mapStatus',!path?'Проход закрыт':path.length?'Путь  '+path.map(i=>compass[i][2]).join('  '):'Твой район');
  str('mapInfo',[gate(z),names.join('  ·  '),p.cleared[z]?'Терминал активен':'',z===p.zone?task(p.track).txt:''].filter(Boolean).join('\n'));
  str('stats','Ур. '+p.level+'  ·  Урон '+power()+'\nОпыт '+p.xp+' / '+p.level*60+'\nМонеты '+p.gold+'\nАптечки '+p.pots);
  travelPanel(z);
  thumbnail(z);texture(z).then(()=>{if($('mapTitle').textContent===regions[z][0])thumbnail(z)}).catch(()=>{});
}
function journal(selected=p.track){
  currentJob=selected;
  const list=$('questList'),info=$('brief');
  const scroll=list.scrollTop;list.replaceChildren();info.replaceChildren();
  const status=id=>id==='main'?(p.final?'Завершено':'Сюжет'):finished(id)?'Выполнено':ready(id)?'За наградой':stateOf(id)?'В пути':'Доступно';
  const title=id=>id==='main'?'Сигнал из будущего':quests[id].name;
  const order=Object.keys(quests).sort((a,b)=>Number(stateOf(b)===1)-Number(stateOf(a)===1));
  for(const id of ['main',...order]){
    const b=addButton(list,'',()=>journal(id),id===selected?'selected':'');
    b.innerHTML=(p.track===id?'✦ ':'')+title(id)+'<span>'+status(id)+(id==='main'?'':' · '+host(id).name)+'</span>';
  }
  list.scrollTop=scroll;
  const main=selected==='main',q=quests[selected],t=task(selected),path=pathTo(p.zone,t.z);
  const route=!path?gate(t.z):path.length?path.map(i=>compass[i][2]).join('  ')+'   '+regions[t.z][1]:'В этом районе';
  const done=main?p.final:finished(selected);
  const heading=main?'Экспедиция':host(selected).name+'  /  '+regions[host(selected).z][1];
  info.innerHTML='<div class="eyebrow">'+heading+'</div><h2>'+title(selected)+'</h2><p>'+t.txt+'</p>'+
    (done?'':'<strong>'+route+'</strong>')+(main?'<small>Записи терминалов · '+Object.values(p.cleared).filter(Boolean).length+' / 4</small>':
     '<div class="rewards">'+q.reward+'</div>');
  if(!done)addButton(info,'Отслеживать',()=>{p.track=selected;until=0;resume()},'gilt');
  const bio=document.createElement('p');
  bio.textContent=main?(p.final?(p.ending==='child'?'Круг разомкнулся. Ребёнок услышал твой голос.':messages[6][1]):'Связной Гегемонии получил твоё предупреждение раньше, чем ты его отправил. Выясни, откуда пришёл сигнал.')
    :done?q.answer:q.offer;
  info.append(bio);info.scrollTop=0;
}
function pause(tab='atlas'){
  if(p.hp<=0||portrait.matches||loadingZone)return;
  show(false);opened=tab;
  for(const b of document.querySelectorAll('[data-tab]')){
    const chosen=b.dataset.tab===tab;
    b.classList.toggle('selected',chosen);$(b.dataset.tab).hidden=!chosen;
  }
  syncClass();
  if(tab==='heroPage')heroPage();
  if(tab==='inventory')inventory(!p.bag.length&&Object.keys(p.gear).length?'gear':'bag',0);
  if(tab==='atlas')showMap();
  if(tab==='journal')journal();
  if(storageError)str('offline','Браузер запретил сохранение');
}
for(const b of document.querySelectorAll('[data-tab]')) b.onclick=()=>pause(b.dataset.tab);
$('pauseToggle').onclick=()=>pause();
$('resume').onclick=resume;
$('talk').onclick=interact;$('heal').onclick=heal;
$('classToggle').onclick=switchClass;
$('difficulty').onclick=difficulty;
$('experience').onclick=()=>pause('heroPage');
$('cast').onclick=unleash;
$('cell').onclick=cell;
$('reset').onclick=()=>box(null,'Начать заново?','Текущий прогресс, задания и награды будут сброшены.','',[
  ['Отмена',()=>pause('settings')],['Начать заново',()=>{resetCampaign();resume()}]]);
function sliders(){
  $('sliders').replaceChildren();
  for(const [k,label,min,max,,step] of specs){
    const row=document.createElement('label'),out=document.createElement('output'),inp=document.createElement('input');
    out.textContent=cfg[k];inp.type='range';inp.min=min;inp.max=max;inp.step=step;inp.value=cfg[k];
    inp.oninput=()=>{cfg[k]=Number(inp.value);out.textContent=inp.value;persistCfg()};
    row.append(label,out,inp);$('sliders').append(row);
  }
}
$('defaults').onclick=()=>{for(const [k,,,,d] of specs)cfg[k]=d;persistCfg();sliders()};
$('refresh').onclick=async()=>{
  save();str('offline','Проверка обновления…');
  try{
    if(!navigator.onLine)throw Error();
    const reg=await navigator.serviceWorker?.getRegistration();
    if(reg) await reg.update();
    location.replace('./?update='+Date.now());
  }catch{str('offline','Нет связи для обновления')}
};
$('full').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch{
    $('installTip').hidden=false;$('installTip').scrollIntoView({block:'nearest'});
  }
};
$('full').hidden=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
document.addEventListener('fullscreenchange',()=>str('full',document.fullscreenElement?'Выйти из полного экрана':'Во весь экран'));
const base=$('joystick'),blade=$('attack');
const stage=$('play'),hud=$('hud');
const touchOptions={capture:true,passive:false};
const stopGesture=e=>{if(e.cancelable)e.preventDefault()};

// The stick and blade use pointer capture. Suppress native page gestures, not
// the pointer events needed by two independent fingers. Menus keep native taps
// and vertical scrolling, including the settings sliders.
for(const type of ['gesturestart','gesturechange','gestureend','dblclick']){
  document.addEventListener(type,stopGesture,touchOptions);
}
document.addEventListener('wheel',e=>{
  if(e.ctrlKey&&!frozen())stopGesture(e);
},touchOptions);
const capturedTaps=new Set();
function gameTouch(e){
  const field=e.target===stage||hud.contains(e.target);
  if(!field){
    if(e.touches.length>1)stopGesture(e);
    return;
  }
  stopGesture(e);
  if(e.type==='touchmove')return;
  // If the start was cancelled, some browsers deliver a non-cancelable
  // touchend without a click. Forward one tap, even with another finger down.
  const button=e.target.closest('button');
  if(!button||button===blade||!hud.contains(button))return;
  let activate=false;
  for(const t of e.changedTouches){
    if(e.type==='touchstart'){
      if(e.cancelable)capturedTaps.add(t.identifier);
      continue;
    }
    const captured=capturedTaps.delete(t.identifier);
    if(e.type!=='touchend'||(!captured&&!e.cancelable)||frozen())continue;
    const r=button.getBoundingClientRect();
    if(t.clientX>=r.left&&t.clientX<=r.right&&t.clientY>=r.top&&t.clientY<=r.bottom)activate=true;
  }
  if(activate)button.click();
}
for(const type of ['touchstart','touchmove','touchend','touchcancel']){
  document.addEventListener(type,gameTouch,touchOptions);
}

// Some browsers can restore a previously magnified visual viewport. Keep the
// entire stage (world and HUD) in that viewport without changing camera units.
let pageScale=1;
function alignStage(){
  const v=window.visualViewport;
  pageScale=v&&v.scale>1.001?v.scale:1;
  stage.style.transform=pageScale===1?'':'translate('+v.offsetLeft+'px,'+v.offsetTop+'px) scale('+(1/pageScale)+')';
}
for(const type of ['resize','scroll'])window.visualViewport?.addEventListener(type,alignStage);
addEventListener('pageshow',alignStage);
alignStage();
function steer(e){
  const r=base.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
  const d=Math.hypot(x,y)||.001,radius=r.width*.29,strength=limit((d/radius-.1)/.9,0,1);
  const scale=Math.min(1,radius/d);
  $('stick').style.transform='translate('+x*scale*pageScale+'px,'+y*scale*pageScale+'px)';
  joy.x=x/d*strength;joy.y=y/d*strength;
}
base.onpointerdown=e=>{
  if(joy.id!==null||frozen())return;
  e.preventDefault();joy.id=e.pointerId;base.setPointerCapture(joy.id);base.classList.add('active');steer(e);
};
base.onpointermove=e=>{if(e.pointerId===joy.id)steer(e)};
blade.onpointerdown=e=>{
  if(frozen())return;
  e.preventDefault();blade.setPointerCapture(e.pointerId);hold=true;attack();
};
blade.onclick=e=>{if(!e.detail)attack()};
for(const event of ['pointerup','pointercancel','lostpointercapture']){
  base.addEventListener(event,e=>{if(e.pointerId===joy.id)resetJoy()});
  blade.addEventListener(event,()=>{hold=false});
}
for(const type of ['contextmenu','dragstart','selectstart'])document.addEventListener(type,e=>e.preventDefault());
const keymap={ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Space:'attack'};
addEventListener('keydown',e=>{
  if(portrait.matches||!$('loading').hidden||p.hp<=0)return;
  if(e.code==='Escape'&&!e.repeat){
    e.preventDefault();
    if($('veil').hidden)pause();
    else resume();
    return;
  }
  if(frozen())return;
  if(keymap[e.code]){e.preventDefault();keys.add(keymap[e.code]);if(e.code==='Space'&&!e.repeat)attack()}
  else if(!e.repeat){
    if(e.code==='KeyE'||e.code==='Enter'){e.preventDefault();interact()}
    if(e.code==='KeyQ')heal();
    if(e.code==='KeyJ')pause('journal');
    if(e.code==='KeyM')pause();
  }
});
addEventListener('keyup',e=>keys.delete(keymap[e.code]));
function suspend(){capturedTaps.clear();stopInput();save()}
addEventListener('blur',suspend);addEventListener('pagehide',suspend);
document.addEventListener('visibilitychange',suspend);
portrait.addEventListener('change',()=>{suspend();alignStage();fit()});
addEventListener('resize',()=>{alignStage();fit()});
let last=0;
function loop(t){
  const dt=last?Math.min(.08,(t-last)/1000):0;last=t;
  if(!frozen()){
    step(dt);draw();
    if(t>nextHud){nextHud=t+75;drawHUD()}
    if(t-lastSave>1800){lastSave=t;save()}
  }
  requestAnimationFrame(loop);
}
function failed(){
  $('loading').hidden=false;$('retry').hidden=false;
  $('loading').querySelector('span').textContent='Нет связи';
}
$('retry').onclick=()=>location.reload();
async function start(){
  fit();sliders();
  try{
    await Promise.all(['pilgrims','bridge','sky',...grid.flat()].map(texture));
    $('loading').hidden=true;loadingZone=false;
    onEnter();draw();if(p.hp<=0)defeat();
    requestAnimationFrame(loop);
  }catch(err){console.error(err);failed()}
}
start();
if('serviceWorker' in navigator){
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'})
    .then(()=>navigator.serviceWorker.ready).then(()=>str('offline','Доступно без сети'))
    .catch(()=>str('offline','Офлайн-режим недоступен'));
}else str('offline','Офлайн-режим недоступен');
