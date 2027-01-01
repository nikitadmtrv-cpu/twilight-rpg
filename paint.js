'use strict';
const $=id=>document.getElementById(id);
const world=$('world'), ctx=world.getContext('2d');
const art={},textures={};
let width=0,height=0,unit=1;
const TAU=Math.PI*2;
function texture(name){
  return textures[name]??=new Promise((resolve,reject)=>{
    const img=new Image();
    img.onload=()=>{art[name]=img;resolve(img)};
    img.onerror=reject;img.src='art/'+name+'.webp';
  });
}
function fit(){
  width=world.clientWidth;height=world.clientHeight;
  const scale=Math.min(2,window.devicePixelRatio||1,2200/width);
  world.width=Math.round(width*scale);world.height=Math.round(height*scale);
  ctx.setTransform(scale,0,0,scale,0,0);
  unit=limit(Math.min(width/825,height/414),.63,2.5);
  zoom=Math.max(unit*.584, width/2140, height/1140);
  if(!loadingZone&&width&&height)draw();
}
function sprite(g,sheet,frame,x,y,size,flip=false){
  const im=art[sheet], side=im.naturalWidth/4;
  const border=sheet==='guardians'?1:1.5;
  g.save();g.translate(x,y);
  if(flip)g.scale(-1,1);
  g.drawImage(im,frame%4*side+border,Math.floor(frame/4)*side+border,
    side-border*2,side-border*2,-size/2,-size,size,size);
  g.restore();
}
function illustrate(n){
  const el=$('portrait'),g=el.getContext('2d');
  el.hidden=!n;if(!n)return;
  g.clearRect(0,0,320,400);
  const grad=g.createRadialGradient(160,196,0,160,196,200);
  grad.addColorStop(0,'#a25134');grad.addColorStop(1,'#ea762000');
  g.fillStyle=grad;g.fillRect(0,0,320,400);
  g.strokeStyle='#c9955b';g.lineWidth=2;
  for(const r of [126,135]){g.beginPath();g.arc(160,177,r,0,TAU);g.stroke()}
  for(let i=0;i<24;i++){
    g.save();g.translate(160,177);g.rotate(i*TAU/24);
    g.beginPath();g.moveTo(0,119);g.lineTo(0,i%3===0?158:132);g.stroke();g.restore();
  }
  sprite(g,'pilgrims',n.sprite,160,413,371,[8,11].includes(n.sprite));
}
function oval(x,y,w,h,col,stroke=0){
  ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,TAU);
  if(stroke){ctx.strokeStyle=col;ctx.lineWidth=stroke;ctx.stroke()}
  else{ctx.fillStyle=col;ctx.fill()}
}
function light(x,y,r,col){
  const fill=ctx.createRadialGradient(x,y,0,x,y,r);
  fill.addColorStop(0,col);fill.addColorStop(1,col.slice(0,7)+'00');
  ctx.fillStyle=fill;ctx.fillRect(x-r,y-r,2*r,2*r);
}
function shape(pts,fill,stroke){
  ctx.beginPath();
  for(let i=0;i<pts.length;i+=2)ctx.lineTo(pts[i],pts[i+1]);
  ctx.closePath();ctx.fillStyle=fill;ctx.fill();
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.3;ctx.stroke()}
}
function label(text,x,y,color,size=12,tag=false){
  ctx.save();
  const k=limit(unit,.89,1.45)/unit;
  ctx.translate(x,y);ctx.scale(k,k);
  ctx.font='bold '+size+'px Georgia, serif';
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
  if(tag){
    const a=ctx.measureText(text).width*.5+10;
    shape([-a,0,-a+5,-9,a-5,-9,a,0,a-5,9,-a+5,9],'#110a19d9');
    ctx.fillStyle='#e4b472';ctx.fillRect(-a+8,8,a*2-16,.6);
  }
  ctx.lineWidth=3;ctx.strokeStyle='#160b1d';ctx.strokeText(text,0,0);
  ctx.fillStyle=color;ctx.fillText(text,0,0);ctx.restore();
}
function spark(x,y,r,color){
  shape([x,y-r,x+r*.2,y-r*.24,x+r*.7,y,x+r*.2,y+r*.2,x,y+r,x-r*.2,y+r*.2,x-r*.7,y,x-r*.2,y-r*.24],color);
}
function ambience(){
  const [, ,col,style]=regions[p.zone];
  // Fade the district's weather to clear sky at the middle of the bridge.
  const q=local(p,p.zone);
  const fade=limit(1-2*Math.max((Math.abs(q.x-.5)-.5)*W/GX,(Math.abs(q.y-.5)-.5)*H/GY),0,1);
  const count=style==='снег'?70:39;
  for(let i=0;i<count;i++){
    const seed=i*31.956,fall=['снег','лепестки','листья'].includes(style);
    const x=width*((i*.618+(style==='песок'?time*.075:0))%1)+Math.sin(time*.8+seed)*14*unit;
    const y=height*((i*.471+time*(.032+i%6*.004))%1);
    const sy=fall?y:height-y;
    const r=(i%5+1)*.32*unit;
    ctx.globalAlpha=fade*(.48+.34*Math.sin(time*2+seed));
    if(style==='звёзды'||i%9===0)spark(x,sy,r*2.5,col);
    else if(style==='листья'||style==='лепестки'){
      ctx.save();ctx.translate(x,sy);ctx.rotate(time*2+seed);
      oval(0,0,2.7*r,r,style==='листья'?'#d6ff78':col);ctx.restore();
    } else oval(x,sy,style==='песок'?r*3:r,r,col);
  }
  ctx.globalAlpha=1;
  if(style==='разряды' && time%3.7<.24){
    ctx.globalAlpha=fade;
    ctx.strokeStyle='#90fffeaa';ctx.lineWidth=unit*1.3;ctx.beginPath();
    const right=Math.floor(time/3.7)%2;
    for(let j=0;j<14;j++)ctx.lineTo(width*(right?.83:.14)+Math.random()*16*unit,height*(.12+j*.017));
    ctx.stroke();ctx.globalAlpha=1;
  }
}
function person(n){
  const active=stateOf(n.id)===1,delivery=n.id==='poem'&&stateOf('letter')===1&&!p.found.letter;
  const badge=delivery?'✉':ready(n.id)?'✓':!stateOf(n.id)?'!':active?'…':'';
  const color=delivery||ready(n.id)?'#87ffcb':active?'#a3e7ff':'#ffd16e';
  const lift=Math.sin(time*3+n.sprite)*2;
  oval(0,0,22,7,'#12091688');
  if(badge)light(0,-34,56,color+'38');
  if(distance(p,n)<94)ctx.globalAlpha=.54;
  const facing=Math.atan2(p.y-n.y,p.x-n.x);
  ctx.save();ctx.scale(.91,.91);
  Figures.draw(ctx,n.sprite,facing,time*1.6+n.sprite);
  ctx.restore();
  ctx.globalAlpha=1;
  if(badge){
    ctx.save();ctx.translate(0,-116+lift);
    light(0,0,22,color+'88');
    shape([0,-14,11,0,0,14,-11,0],'#201227',color);
    label(badge,0,1,color,15);
    ctx.restore();
  }
  if(distance(p,n)>80)label(n.name,0,20,'#fff0c7',12,true);
}
function relic(o){
  const term=o.type==='terminal',done=!!p.cleared[o.z],locked=alive(o.z).length>0;
  const col=term?(done?'#79fac1':locked?'#ff996c':'#83f7ff'):'#9cffeb';
  const bob=Math.sin(time*3+o.x)*3;
  oval(0,1,18,5,'#100b21a8');
  light(0,-20,38,col+'70');
  if(term){
    shape([-20,-6,0,-13,20,-6,20,0,0,7,-20,0],'#190f22','#cb924c');
    shape([-12,-31,12,-31,9,-4,0,0,-9,-4],'#301d32','#edc17c');
    shape([-16,-34,0,-40,16,-34,0,-28],'#121422',col);
    shape([0,-52+bob,8,-43+bob,0,-34+bob,-8,-43+bob],col,'#251226');
    label(done?'✓':locked?'×':'!',0,-15,col,17);
    label(done?'Активен':'Терминал',0,15,col,11,true);
    return;
  }
  ctx.translate(0,bob-19);
  if(o.id==='lotus'){
    for(let i=-2;i<=2;i++){ctx.save();ctx.rotate(i*.56);shape([0,3,-4,-5,0,-14,4,-5],i%2?'#fc8ba8':'#fff5de','#522541');ctx.restore()}
  } else if(o.id==='poem'){
    shape([-6,-11,11,-7,5,12,-11,7],'#fff4bb','#643926');
    ctx.fillStyle='#845441';for(let i=0;i<3;i++)ctx.fillRect(-5,-5+i*4,8,1);
  } else if(o.id==='stars')spark(0,0,18,'#ffef9e');
  else if(o.id==='echo'){oval(0,0,10,14,'#231c52');oval(0,0,10,14,'#ffdb83',2);spark(0,0,10,'#effeff')}
  else{shape([0,-15,10,-2,0,13,-10,-2],'#167c8a','#ffdc94');spark(0,-1,11,'#cafffb')}
  label(o.label,0,24,'#b3fff2',11,true);
}
function enemy(e){
  const size=e.boss?1.16:.86;
  const warn=e.wind>0;
  oval(0,0,size*27,size*9,'#11091a88');
  if(warn){
    const r=(e.boss?158:111)*zoom/unit;
    oval(0,0,r,r,'#ed303730');oval(0,0,r,r,'#ff816f',1.5);
    light(0,-20,52,'#ff3324a0');
  }
  ctx.save();
  if(e.hurt>0)ctx.globalAlpha=.65;
  ctx.scale(size,size);
  const angle=Math.atan2(p.y-e.y,p.x-e.x);
  const beat=[0,2,6].includes(e.sprite)?time*3.1+e.max:e.moving?(e.stride||0)/21:time*1.6;
  Figures.draw(ctx,e.sprite,angle,beat,e.moving,warn?e.wind/(e.boss?.56:.32):-1,true);
  ctx.restore();
  const len=e.boss?82:36,y=-[88,65,88,85,113,109,122,85][e.sprite]*size;
  ctx.fillStyle='#160a18';ctx.fillRect(-len/2-1,y-1,len+2,6);
  ctx.fillStyle=warn?'#ffcc77':'#ff5352';ctx.fillRect(-len/2,y,len*e.hp/e.max,3.2);
  if(e.boss)label(e.name,0,y-12,'#ffe1a8',11,true);
}
function hero(){
  const magic=mage(),color=magic?'#75e6ff':'#ffce68';
  const phase=flash?1-flash/swingLength:0;
  oval(0,0,25,9,'#0b09149b');
  light(0,-4,51,color+'45');
  oval(0,0,29,11,color,1.35);
  shape([-4,12,4,12,0,16],color);
  Figures.draw(ctx,magic?1:0,yaw,moving?walk/34:time*2,moving,flash?phase:-1);
  if(!flash)return;
  const r=cfg.range*3*zoom/unit;
  ctx.save();ctx.translate(0,-42);
  if(magic){
    const len=castLength*zoom/unit;
    ctx.rotate(Math.atan2(Math.sin(angle)*PITCH,Math.cos(angle)));
    const x=len*Math.min(1,phase*1.6);
    const beam=ctx.createLinearGradient(0,0,Math.max(x,1),0);
    beam.addColorStop(0,'#1f77ff00');beam.addColorStop(1,'#8dffff');
    shape([0,-1,x,-6,x,7,0,4],beam);
    light(x,0,32,'#56e6ffff');spark(x,0,16,'#fffef1');
  }else{
    const a=angle-1.55+phase*3.1;
    ctx.globalAlpha=Math.min(1,phase*5,(1-phase)*3);
    ctx.scale(1,PITCH);
    for(const [radius,w,shade] of [[r*.9,23,'#ff431759'],[r,9,'#ffa434'],[r+2,4,'#fff9db']]){
      ctx.beginPath();ctx.arc(0,0,radius,a-1.3,a+.12);ctx.lineWidth=w;ctx.strokeStyle=shade;ctx.stroke();
    }
  }
  ctx.restore();
}
function draw(){
  if(!width||!height)return;
  ground();
  ambience();
  const objs=[p];
  for(let z=0;z<regions.length;z++){
    const base=origins[z];
    if(!groundVisible(base.x-240,base.y-250,W+480,H+500))continue;
    for(const o of [...objectsHere(z),...alive(z)]){
      const x=projectX(o.x),y=projectY(o.y);
      if(x<-115*unit||x>width+115*unit||y< -60*unit||y>height+176*unit)continue;
      objs.push(o);
    }
  }
  objs.sort((a,b)=>a.y-b.y);
  for(const o of objs){
    ctx.save();ctx.translate(projectX(o.x),projectY(o.y));ctx.scale(unit,unit);
    if(o===p)hero();
    else if(o.type==='npc')person(o);
    else if(o.type)relic(o);
    else enemy(o);
    ctx.restore();
  }
  for(const fx of effects){
    ctx.save();ctx.translate(projectX(fx.x),projectY(fx.y)-48*unit);ctx.scale(unit,unit);
    const t=fx.age/.62;
    ctx.globalAlpha=Math.min(1,2*(1-t));
    for(let i=0;i<9;i++){
      const a=i*TAU/9,r=5+t*(42+i%3*12);
      spark(Math.cos(a)*r,Math.sin(a)*r,5*(1-t),fx.color);
    }
    if(fx.number) label(fx.number,0,-28-38*t,fx.color,17);
    ctx.restore();
  }
  if(injury){
    const vignette=ctx.createRadialGradient(width*.5,height*.5,height*.28,width*.5,height*.5,width*.55);
    vignette.addColorStop(0,'#fe172000');vignette.addColorStop(1,'#fc1830');
    ctx.globalAlpha=injury*2.8;ctx.fillStyle=vignette;ctx.fillRect(0,0,width,height);ctx.globalAlpha=1;
  }
}
function thumbnail(z){
  const g=$('mini').getContext('2d');
  g.fillStyle='#130e20';g.fillRect(0,0,300,150);
  if(art[z])g.drawImage(art[z],0,0,300,150);
  const dot=(o,c,r)=>{
    const q=local(o,z);g.beginPath();g.arc(limit(q.x*300,5,295),limit(q.y*150,5,145),r,0,TAU);
    g.fillStyle=c;g.fill();g.strokeStyle='#170d1c';g.lineWidth=2;g.stroke();
  };
  for(const o of npcs.filter(n=>n.z===z))dot(o,'#ffda7f',6);
  for(const o of alive(z))dot(o,'#ff5643',o.boss?8:5);
  if(z===p.zone){
    const q=local(p,z),w=width*300/(zoom*W),h=height*150/(zoom*PITCH*H);
    g.strokeStyle='#fff0d3aa';g.lineWidth=2;
    g.strokeRect(q.x*300-w/2,q.y*150-h*(.5+46*unit/height),w,h);
    dot(p,'#82fff2',8);
  }
}
