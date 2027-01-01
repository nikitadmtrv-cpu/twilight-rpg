'use strict';
// Orthographic camera, with the centre of the player's body locked to screen centre.
// Only the ground is foreshortened. The silhouettes retain their own height.
let zoom=1;
const projectX=x=>width*.5+(x-p.x)*zoom;
const projectY=y=>height*.5+(y-p.y)*zoom*PITCH+46*unit;
const roads=[];
for(let z=0;z<regions.length;z++){
  for(const dir of ['right','down']){
    const dest=neighbor(z,dir);
    if(dest===-1)continue;
    const vert=dir==='down';
    const center=pos(vert?50:100,vert?100:50,z);
    roads.push({z,dest,vert,x:center.x+(vert?0:GX/2),y:center.y+(vert?GY/2:0)});
  }
}
function groundVisible(x,y,w,h){
  return projectX(x+w)>=-4&&projectX(x)<=width+4&&projectY(y+h)>=-5&&projectY(y)<=height+6;
}
function place(x,y){
  ctx.translate(projectX(x),projectY(y));ctx.scale(zoom,zoom);
}
function island(z){
  const h=H*PITCH;
  ctx.save();
  place(origins[z].x,origins[z].y);
  // Stepped edges at the edge of the void, well outside the playable bevels.
  ctx.beginPath();
  const pts=[[0,.11],[.036,.11],[.04,.064],[.11,.012],[.16,0],[.82,0],[.913,.012],
    [.95,.061],[.979,.066],[.98,.128],[1,.14],[1,.86],[.964,.86],[.947,.927],[.864,1],
    [.127,1],[.065,.97],[.051,.923],[0,.88]];
  for(const [x,y] of pts)ctx.lineTo(x*W,y*h);
  ctx.closePath();
  ctx.save();
  ctx.clip();ctx.drawImage(art[z],0,0,W,h);ctx.restore();
  ctx.lineWidth=23;ctx.strokeStyle='#0d0914';ctx.stroke();
  ctx.lineWidth=6;ctx.strokeStyle='#76454a';ctx.stroke();
  ctx.lineWidth=2;ctx.strokeStyle='#efbf71';ctx.stroke();
  // Stop the outermost roads with an inlaid boundary.
  for(const [dir,[dx,dy]] of Object.entries(compass)){
    if(neighbor(z,dir)!==-1)continue;
    ctx.save();ctx.translate((dx+1)*W/2,(dy+1)*h/2);ctx.rotate(Math.atan2(dy,dx));
    const size=(dx?h:W)*.134;
    ctx.fillStyle='#1d1424';ctx.fillRect(-36,-size,38,2*size);
    ctx.fillStyle='#ddaa63';ctx.fillRect(-38,-size,3,2*size);
    for(let j=-2;j<=2;j++){
      const t=size*j/2;
      shape([-41,t,-24,t-26,0,t,-24,t+26],'#4c2d36','#fac876');
    }
    ctx.restore();
  }
  ctx.restore();
}
function bridge(r){
  const across=r.vert?GY*PITCH:GX;
  const span=across+140,depth=r.vert?1450:780;
  ctx.save();place(r.x,r.y);
  if(r.vert)ctx.rotate(Math.PI/2);
  // Keep the walking strip centred. Inked end caps join it to the paving.
  ctx.beginPath();
  const corners=[[-.5,-.24],[-.439,-.28],[-.23,-.274],[0,-.335],[.24,-.28],[.44,-.28],
    [.5,-.24],[.5,.25],[.44,.287],[.14,.28],[0,.333],[-.25,.29],[-.43,.28],[-.5,.25]];
  for(const [x,y]of corners)ctx.lineTo(x*span,y*depth);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(art.bridge,-span/2,-depth/2,span,depth);
  for(const side of [-1,1]){
    const x=(span/2-8)*side;
    ctx.fillStyle='#190e1c';ctx.fillRect(x-10,-depth*.25,20,.5*depth);
    ctx.fillStyle='#c48c52';ctx.fillRect(x-5,-depth*.24,8,.48*depth);
    for(let i=-1;i<=1;i++)spark(x,i*depth*.16,16,'#ffe7ab');
  }
  ctx.restore();
}
function barrier(road){
  const hidden=gate(road.dest)?road.dest:gate(road.z)?road.z:-1;
  if(hidden<0)return;
  ctx.save();place(road.x,road.y);
  if(road.vert)ctx.rotate(Math.PI/2);
  const radius=road.vert?222:122;
  const g=ctx.createLinearGradient(-64,0,64,0);
  g.addColorStop(0,'#ff301000');g.addColorStop(.5,'#ff633ebf');g.addColorStop(1,'#ff3d1600');
  ctx.fillStyle=g;ctx.fillRect(-64,-radius,128,radius*2);
  ctx.lineWidth=3;ctx.strokeStyle='#ffbb66';ctx.beginPath();
  for(let j=0;j<=32;j++)ctx.lineTo(6*Math.sin(j*3+time*6),radius*(j/16-1));
  ctx.stroke();
  for(const side of [-1,1]){
    light(0,side*radius,88,'#ff5524cc');spark(0,side*radius,40,'#fff094');
  }
  if(road.vert)ctx.rotate(-Math.PI/2);
  ctx.scale(unit/zoom,unit/zoom);
  label('Закрыто · '+regions[hidden][1],0,-33,'#ffcb8c',12,true);
  ctx.restore();
}
function ground(){
  // A single, slowly moving sky layer eliminates cut-offs at the edge of the map.
  const w=width*1.3,h=height*1.45;
  ctx.drawImage(art.sky,-width*.3*p.x/(3*W+2*GX),-height*.45*p.y/(3*H+2*GY),w,h);
  for(let z=0;z<regions.length;z++){
    const o=origins[z];
    if(groundVisible(o.x-15,o.y-15,W+30,H+30))island(z);
  }
  for(const r of roads)if(groundVisible(r.x-755,r.y-1020,1510,2040)){
    bridge(r);barrier(r);
  }
}
function radar(){
  // Live local compass. Project the same world positions as the ground, not a separate minimap.
  const el=$('radar'),g=el.getContext('2d'),z=p.zone;
  const cx=112,cy=63;
  g.clearRect(0,0,224,126);
  const scale=.059;
  function at(obj){return [cx+(obj.x-p.x)*scale,cy+(obj.y-p.y)*scale*PITCH]}
  g.fillStyle='#0c091bdd';g.fillRect(0,0,224,126);
  for(const r of roads){
    const [x,y]=at(r);
    g.fillStyle=(gate(r.z)||gate(r.dest))?'#aa4944':'#796856';
    if(r.vert)g.fillRect(x-10,y-33,20,66);
    else g.fillRect(x-35,y-6,70,12);
  }
  for(let i=0;i<regions.length;i++){
    const [x,y]=at(origins[i]);
    g.globalAlpha=i===z?.8:.4;
    if(x<224&&y<126&&x>-W*scale&&y>-H*scale*PITCH)
      g.drawImage(art[i],x,y,W*scale,H*scale*PITCH);
  }
  g.globalAlpha=1;
  g.strokeStyle='#fff0d385';g.lineWidth=1.5;
  g.strokeRect(cx-width/zoom*scale/2,cy-(height/2+unit*46)*scale/zoom,width/zoom*scale,height/zoom*scale);
  for(const o of [...alive(z),...objectsHere(),...p.drops,...(p.loss?[p.loss]:[]),p]){
    const [x,y]=at(o);
    g.beginPath();g.arc(x,y,o===p?5.7:o.boss||o.elite?5:3.65,0,TAU);
    g.fillStyle=o===p?'#f9ffff':o===p.loss?'#ffcd58':o.item?glints[o.item.tier]:o.hunt?'#ef9bff':o.elite?'#ff9427':o.type==='npc'?'#ffe184':o.type?'#56ffec':'#ff5959';
    g.fill();g.lineWidth=1.5;g.strokeStyle='#0d0815';g.stroke();
  }
}
