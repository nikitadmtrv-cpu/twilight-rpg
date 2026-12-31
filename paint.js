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
  unit=limit(Math.min(width/900,height/420),.66,2.3);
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
  const count=style==='снег'?70:39;
  for(let i=0;i<count;i++){
    const seed=i*31.956,fall=['снег','лепестки','листья'].includes(style);
    const x=width*((i*.618+(style==='песок'?time*.075:0))%1)+Math.sin(time*.8+seed)*14*unit;
    const y=height*((i*.471+time*(.032+i%6*.004))%1);
    const sy=fall?y:height-y;
    const r=(i%5+1)*.32*unit;
    ctx.globalAlpha=.48+.34*Math.sin(time*2+seed);
    if(style==='звёзды'||i%9===0)spark(x,sy,r*2.5,col);
    else if(style==='листья'||style==='лепестки'){
      ctx.save();ctx.translate(x,sy);ctx.rotate(time*2+seed);
      oval(0,0,2.7*r,r,style==='листья'?'#d6ff78':col);ctx.restore();
    } else oval(x,sy,style==='песок'?r*3:r,r,col);
  }
  ctx.globalAlpha=1;
  if(style==='разряды' && time%3.7<.24){
    ctx.strokeStyle='#90fffeaa';ctx.lineWidth=unit*1.3;ctx.beginPath();
    const right=Math.floor(time/3.7)%2;
    for(let j=0;j<14;j++)ctx.lineTo(width*(right?.83:.14)+Math.random()*16*unit,height*(.12+j*.017));
    ctx.stroke();
  }
}
function person(n){
  const active=stateOf(n.id)===1,delivery=n.id==='poem'&&stateOf('letter')===1&&!p.found.letter;
  const badge=delivery?'✉':ready(n.id)?'✓':!stateOf(n.id)?'!':active?'…':'';
  const color=delivery||ready(n.id)?'#87ffcb':active?'#a3e7ff':'#ffd16e';
  const lift=Math.sin(time*3+n.sprite)*2;
  oval(0,-1,21,6,'#0d0915a8');
  if(badge) light(0,-21,42,color+'46');
  if(distance(p,n)<90)ctx.globalAlpha=.6;
  sprite(ctx,'pilgrims',n.sprite,0,1,61,(n.x>p.x)!==[8,11].includes(n.sprite));
  ctx.globalAlpha=1;
  if(badge){
    ctx.save();ctx.translate(0,-74+lift);
    light(0,0,22,color+'88');
    shape([0,-14,11,0,0,14,-11,0],'#201227',color);
    label(badge,0,1,color,15);
    ctx.restore();
  }
  if(distance(p,n)>80)label(n.name,0,10,'#fff0c7',12,true);
}
function relic(o){
  const term=o.type==='terminal',done=!!p.cleared[p.zone],locked=alive(p.zone).length>0;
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
  const size=e.boss?82:e.sprite===0?43:49;
  const lift=[0,2,6].includes(e.sprite)?6+Math.sin(time*5+e.max)*4:0;
  const warn=e.wind>0;
  oval(0,0,size*.45,size*.12,'#100921ab');
  if(warn){
    const r=(e.boss?158:111)*width/W/unit;
    oval(0,0,r,r*.72,'#ed303745');
    oval(0,0,r,r*.72,'#ff816f',1.5);
    light(0,-20,size,'#ff3324a0');
  }
  ctx.save();ctx.translate(0,-lift);
  if(e.hurt>0)ctx.globalAlpha=.65;
  sprite(ctx,'guardians',e.sprite,0,1,size,e.x<p.x);
  ctx.restore();
  const len=e.boss?68:34,y=-size-lift-5;
  ctx.fillStyle='#160a18';ctx.fillRect(-len/2-1,y-1,len+2,6);
  ctx.fillStyle=warn?'#ffcc77':'#ff5352';ctx.fillRect(-len/2,y,len*e.hp/e.max,3.2);
  if(e.boss)label(e.name,0,y-10,'#ffe1a8',11,true);
}
function hero(){
  const magic=mage(),color=magic?'#75e6ff':'#ffce68';
  const phase=flash?1-flash/swingLength:0;
  const frame=flash?3:moving?[1,0,2,0][Math.floor(walk/38)%4]:0;
  const size=[72,75,75,76][frame];
  oval(1,0,26,8,'#0b0914c0');
  light(0,-18,44,color+'4d');
  oval(0,0,24,7,color,1.5);
  shape([-5,9,5,9,0,13],color);
  if(!magic&&!flash){
    ctx.save();ctx.scale(look,1);ctx.translate(16,-28);ctx.rotate(moving?.55:-.81);
    shape([-6,-2,0,-2,4,-4,30,-3,42,0,30,3,4,4,0,2,-6,2],'#fff2ce','#2a101c');
    shape([4,0,40,0,29,3,4,3],'#ee985d');
    ctx.fillStyle='#ffe095';ctx.fillRect(0,-7,3,14);ctx.restore();
  }
  sprite(ctx,'pilgrims',frame+(magic?4:0),frame===0?-5*look:0,frame===0?2:0,size,look<0);
  if(!flash&&magic){light(look*20,-36,19,'#41cdffbe');spark(look*20,-36,9,'#daffff')}
  if(!flash)return;
  const r=cfg.range*3*width/W/unit;
  ctx.save();ctx.translate(0,-24);
  if(magic){
    const distance=castLength*width/W/unit;
    ctx.rotate(angle);
    const x=distance*Math.min(1,phase*1.6);
    const beam=ctx.createLinearGradient(0,0,Math.max(x,1),0);
    beam.addColorStop(0,'#1f77ff00');beam.addColorStop(1,'#8dffff');
    shape([0,-1,x,-6,x,7,0,4],beam);
    light(x,0,32,'#56e6ffff');spark(x,0,16,'#fffef1');
  }else{
    const a=angle-1.55+phase*3.1;
    ctx.globalAlpha=Math.min(1,(1-phase)*3);
    ctx.scale(1,.83);
    for(const [radius,w,shade] of [[r*.9,23,'#ff431787'],[r,9,'#ffa434'],[r+2,4,'#fff9db']]){
      ctx.beginPath();ctx.arc(0,0,radius,a-1.5,a+.16);ctx.lineWidth=w;ctx.strokeStyle=shade;ctx.stroke();
    }
    ctx.rotate(a);shape([8,-2,26,-5,r+13,0,27,5,8,2],'#fff7d9','#fcb453');
    ctx.fillStyle='#fffad5';ctx.fillRect(19,-9,4,18);
  }
  ctx.restore();
}
function draw(){
  ctx.clearRect(0,0,width,height);
  ambience();
  const objs=[...objectsHere(),...alive(p.zone),p].sort((a,b)=>a.y-b.y);
  for(const o of objs){
    ctx.save();ctx.translate(o.x*width/W,o.y*height/H);ctx.scale(unit,unit);
    if(o===p)hero();
    else if(o.type==='npc')person(o);
    else if(o.type)relic(o);
    else enemy(o);
    ctx.restore();
  }
  for(const fx of effects){
    ctx.save();ctx.translate(fx.x*width/W,fx.y*height/H-28*unit);ctx.scale(unit,unit);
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
  if(warp){ctx.globalAlpha=warp*3;ctx.fillStyle='#160a1e';ctx.fillRect(0,0,width,height);ctx.globalAlpha=1}
}
function thumbnail(z){
  const g=$('mini').getContext('2d');
  g.fillStyle='#130e20';g.fillRect(0,0,300,150);
  if(art[z])g.drawImage(art[z],0,0,300,150);
  const dot=(o,c,r)=>{
    g.beginPath();g.arc(o.x*300/W,o.y*150/H,r,0,TAU);
    g.fillStyle=c;g.fill();g.strokeStyle='#170d1c';g.lineWidth=2;g.stroke();
  };
  for(const o of npcs.filter(n=>n.z===z))dot(o,'#ffda7f',6);
  for(const o of alive(z))dot(o,'#ff5643',o.boss?8:5);
  if(z===p.zone)dot(p,'#82fff2',8);
}
