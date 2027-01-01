'use strict';
// Small orthographic 3D renderer for articulated, flat-shaded miniatures.
// Model axes: lateral, forward, height. Project once per vertex, depth-test
// triangles and ink only exposed edges. No network or GPU dependencies.
const Figures=(()=>{
  const {sin,cos,PI,abs,sqrt,min,max,floor,ceil}=Math;
  const cache=new Map(), size=420, base=267, ratio=2, middle=size/2;
  const colors=new Uint32Array(size*size),depth=new Float32Array(size*size);
  const shade=new Uint8Array(size*size);
  const gold=0xffba39, pale=0xffea96, dark=0x201933, ink=0x140f21, steel=0x49536e,
    red=0xea2036, white=0xfff1d8, aqua=0x55fbfd, blue=0x2347ac, brass=0xa65a25, skin=0xc67946;
  let cs,sn,left,right,top,bottom;
  const sides=[-1,1];
  function point(x,y,z){
    const X=x*sn+y*cs,Y=-x*cs+y*sn;
    const u=middle+ratio*X,v=base+ratio*(Y*.4-z*.9165);
    const sx=middle+ratio*(X+.47*z),sy=base+ratio*(Y*.4+.215*z);
    left=min(left,u,sx);right=max(right,u,sx);top=min(top,v,sy);bottom=max(bottom,v,sy);
    return [u,v,ratio*(Y*.9165+z*.4),sx,sy];
  }
  function tri(a,b,c,color){
    const X=b[0]-a[0],Y=b[1]-a[1],Z=b[2]-a[2],x=c[0]-a[0],y=c[1]-a[1],z=c[2]-a[2];
    const area=X*y-Y*x;
    if(abs(area)<.1)return;
    const n1=Y*z-Z*y,n2=Z*x-X*z;
    const s=(area>0?1:-1)/sqrt(n1*n1+n2*n2+area*area);
    const nx=n1*s,ny=n2*s,nz=area*s;
    const key=-.52*nx-.78*ny+.35*nz,edge=max(0,.94*nx-.25*ny-.19*nz);
    const metal=color===gold||color===pale||color===steel||color===brass;
    const beam=max(0,-.29*nx-.52*ny+.80*nz);
    const spec=metal?(beam>.94?145:beam>.82?58:0):beam>.91?29:0;
    const tint=color===aqua?1.04:key<-.3?.37:key<.05?.56:key<.41?.76:key<.77?.96:1.19;
    const rim=edge**4*(metal?153:105);
    const R=min(255,(color>>16)*tint+rim+spec);
    const G=min(255,((color>>8)&255)*tint+rim*.83+spec*.97);
    const B=min(255,(color&255)*tint+rim*.8+spec*.94+max(0,.6-key)*13);
    const paint=(255<<24)|(B<<16)|(G<<8)|R;
    for(let pass=0;pass<2;pass++){
      const k=pass*3,ax=a[k],ay=a[k+1],bx=b[k],by=b[k+1],cx=c[k],cy=c[k+1];
      const dx=bx-ax,dy=by-ay,hx=cx-ax,hy=cy-ay,det=dx*hy-dy*hx;
      if(abs(det)<.07) continue;
      const l=max(1,ceil(min(ax,bx,cx))),r=min(size-2,floor(max(ax,bx,cx)));
      const t=max(1,ceil(min(ay,by,cy))),d=min(size-2,floor(max(ay,by,cy)));
      const du=hy/det,dv=-dy/det;
      for(let j=t;j<=d;j++){
        let u=((l-ax)*hy-(j-ay)*hx)/det,v=((j-ay)*dx-(l-ax)*dy)/det;
        for(let i=j*size+l,end=j*size+r;i<=end;i++,u+=du,v+=dv){
          if(u<-.0001||v<-.0001||u+v>1.0001)continue;
          if(pass){shade[i]=1;continue}
          const D=a[2]+Z*u+z*v;
          if(D>depth[i]){depth[i]=D;colors[i]=paint}
        }
      }
    }
  }
  function strip(a,b,col){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      tri(a[i],a[j],b[i],col);tri(a[j],b[j],b[i],col);
    }
  }
  // Elliptical rings, bottom to top. Each section may have a new centre and material.
  function body(cx,cy,cz,sections,color,n=10){
    let prev;
    for(const [h,w,d=w,ox=0,oy=0,c=color] of sections){
      const ring=[];
      for(let i=0;i<n;i++){
        const a=i*2*PI/n;
        ring.push(point(cx+ox+sin(a)*w,cy+oy+cos(a)*d,cz+h));
      }
      if(prev)strip(prev,ring,c);
      prev=ring;
    }
  }
  function gem(x,y,z,w,d,h,col,n=8){
    body(x,y,z,[[-h,0],[-h*.42,w*.86,d*.86],[h*.3,w,d],[h*.84,w*.64,d*.64],[h,0]],col,n);
  }
  function rod(a,b,r,t,col,n=7){
    let x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
    const len=sqrt(x*x+y*y+z*z)||1;x/=len;y/=len;z/=len;
    const h=sqrt(x*x+y*y),u=h?y/h:1,v=h?-x/h:0;
    const A=[],B=[];
    for(let i=0;i<n;i++){
      const s=sin(i*PI*2/n),c=cos(i*PI*2/n),dx=u*c-z*v*s,dy=v*c+z*u*s,dz=(x*v-y*u)*s;
      A.push(point(a[0]+dx*r,a[1]+dy*r,a[2]+dz*r));
      B.push(point(b[0]+dx*t,b[1]+dy*t,b[2]+dz*t));
    }
    strip(A,B,col);
    for(let i=1;i<n-1;i++){
      if(r)tri(A[0],A[i],A[i+1],col);
      if(t)tri(B[0],B[i],B[i+1],col);
    }
  }
  const lerp=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k];
  function cape(y,z,w,drop,trail,sway,col){
    let prev;
    for(let j=0;j<=6;j++){
      const ring=[],f=[0,.24,.5,.78,.91,.96,1][j];
      for(let i=0;i<=10;i++){
        const t=(i-5)/5;
        ring.push(point(w*(.64+.56*f)*t+f*f*sway,
          y-f*(trail+cos(t*3)*4)+cos(t*13)*2+4*t*t+sin(f*4+sway*.1)*f*3,
          z-f*drop+f*f*(t*t*4+sin(i*2)*2+3*sin(t*4+sway*.14))));
        if(i&&prev){
          const c=j===5||i===1||i===10?gold:col;
          tri(prev[i-1],prev[i],ring[i-1],c);
          tri(prev[i],ring[i],ring[i-1],c);
        }
      }
      prev=ring;
    }
  }
  function human(id,phase,running,hit){
    const pc=id<2,war=id===0,spell=id===1,guide=id===8,rin=id===9,veya=id===10,
      post=id===11,ivy=id===12,poet=id===13,bot=id===14,oracle=id===15;
    const female=spell||rin||veya||ivy||oracle;
    const robe=!(war||rin||guide);
    const cloth=[red,blue,,,,,,,white,0xfb751c,0x963cc5,0xc8522d,0x29965c,0xcd2065,0x2f4d99,white][id];
    const hair=spell?0x14d5cf:rin?0xfa511b:ivy?0x92e468:poet||veya?0x422336:white;
    const face=war?0xd18450:bot?gold:post?0xc37a45:0xf4b27d;
    const clothes=war||guide||bot?0x29314c:post?0xffdf9a:poet?white:cloth;
    const thrust=hit>=0?sin(hit*PI):0;
    const sway=sin(phase),stride=running?sway:0,speed=running?1:0;
    const hip=48-(running?3*cos(2*phase)+3:0)-thrust*5;
    const chest=hip+29+(running?0:sway*1.3),lean=speed*8+thrust*7;
    const shoulders=female?12:15;
    for(const s of sides){
      const f=running?s*stride*19:s*(pc?6:2),lift=running?max(0,-s*cos(phase))*15:0;
      const foot=[s*(running?6:pc?12:8),f+thrust*s*9,lift+5],pelvis=[s*6,0,hip];
      const knee=[s*(running?7:pc?11:8),f*.58+5+lift*.6+thrust*7,(hip+lift)/2+1];
      rod(pelvis,knee,female?6:7,4.9,rin?cloth:dark);
      rod(knee,foot,5,3.2,ink);
      rod(lerp(knee,foot,.09),lerp(knee,foot,.74),5.45,3.8,war||bot?brass:steel);
      rod(knee,lerp(knee,foot,.19),5.7,5,gold);
      rod(lerp(knee,foot,.78),lerp(knee,foot,.9),4.6,4.7,gold);
      gem(foot[0],foot[1]+2.7,lift+3.8,4.8,8.6,4.4,dark);
      gem(foot[0],foot[1]+8,lift+3.9,4.5,4.6,3.5,gold);
      if(pc)gem(knee[0],knee[1]+4,knee[2],4,2.6,5.6,gold,5);
    }
    if(!rin&&!post)cape(lean-6,chest+5,war?20:18,(war?55:69)-speed*27-thrust*10,14+speed*41+thrust*23,6*sway+(war?-9:0),cloth);
    if(robe){
      const low=running?hip-24:9;
      body(0,0,low,[[0,0],[0,19,15,0,-3],[2,19,15,0,-3,gold],[5,18,14,0,-3],[hip-low,11,9]],clothes,12);
      for(const s of sides)rod([s*4,8,hip],[s*8,12,low],1,1.9,gold,4);
    }
    body(0,0,hip,[[-9,13,10],[-8,13,10,0,0,gold],[5,10,8],[11,10,8,0,lean*.4],
      [23,shoulders+1,10,0,lean],[chest-hip,shoulders,9,0,lean],[chest-hip+4,6,6,0,lean]],clothes);
    body(0,0,hip,[[1,12,10],[6,11,9],[7,11,9,0,0,pale]],brass);
    gem(0,10,hip+4,4,2,4,gold,5);gem(0,12,hip+4,2,1,2,cloth,4);
    for(const s of sides){
      rod([s*(shoulders-2),lean+6,chest],[0,lean+10,chest-12],1.6,1,gold,5);
      if(war)rod([s*10,lean+6,chest-9],[0,lean+8,chest-17],1,1,gold,5);
      if(guide||post||poet)rod([s*11,lean+6,chest],[s*8,9,hip-8],1,1.5,gold,5);
    }
    gem(0,lean+10,chest-8,3,1.7,4,spell||bot?aqua:gold,5);
    if(war||spell||post||poet){
      gem(0,lean,chest+3,14,11,5,cloth);
      rod([-5,lean-6,chest+3],[-11-sway*6,lean-29-speed*23,chest-5+sway*5],5,2,cloth,5);
    }
    if(post)body(0,-13,chest-26,[[-6,0],[-5,16,9],[24,16,10],[27,16,10,0,0,gold],[28,0]],0x944f33);
    for(const s of sides){
      const sword=war&&s===1,wand=spell&&s===1;
      const swing=(sword||wand)?.24:1;
      const root=[s*shoulders,lean-stride*s*4,chest-1];
      const elbow=[s*(shoulders+4),lean-2-stride*s*14*swing+thrust*8,chest-15+thrust*7];
      const hand=[s*(shoulders+4),lean+6-stride*s*21*swing,chest-27+speed*10];
      if(sword||wand){
        hand[1]+=8+thrust*13;
        hand[2]+=9+thrust*12-speed*7;
        hand[0]+=thrust*(hit-.5)*-42;
      }
      if(!pc&&s===1){hand[0]-=9;hand[1]+=7;hand[2]+=8}
      rod(root,elbow,5.9,4.4,war||rin||poet?face:clothes);
      rod(elbow,hand,4.7,3.4,war||bot?brass:female?face:clothes);
      rod(lerp(elbow,hand,.58),lerp(elbow,hand,.85),4.7,4.2,gold);
      gem(...hand,3.9,4.4,4.4,war?dark:face);
      if(!rin&&!ivy&&!poet){
        gem(...root,war?9.5:7.2,8.8,7.8,war||guide||bot?gold:cloth);
        body(...root,[[-4,war?10:8,9],[-2,war?10:8,9]],gold);
        if(war)gem(root[0],root[1]+7,root[2]+2,4,3,4,brass,6);
      }
      if(sword){
        const a=hit<0?(running?.5:.26):1.55-hit*3.1;
        const pitch=hit<0?(running?.14:.49):.5-hit*.84;
        const axis=[sin(a)*cos(pitch),cos(a)*cos(pitch),sin(pitch)];
        const at=(d,k=0)=>[hand[0]+axis[0]*d+cos(a)*k,hand[1]+axis[1]*d-sin(a)*k,hand[2]+axis[2]*d];
        rod(at(-11),at(6),2,2,ink);gem(...at(-10),3,3,3,gold);
        rod(at(9,-10),at(9,10),2,2,gold);
        rod(at(10),at(54),4.3,3.1,0xd9e7fc,4);rod(at(53),at(65),3.25,0,pale,4);
        gem(...at(9),4,4,4.4,gold);gem(...at(9),2.4,2.4,5,red,4);
      }
      if(wand||((ivy||oracle||bot||veya)&&s===-1)){
        const [x,y,z]=hand;
        rod([x,y,6],[x,y+thrust*27,96-thrust*19],1.5,1.2,gold);
        const end=[x,y+thrust*27,96-thrust*19];
        for(const k of sides)rod(end,[x+7*k,end[1],end[2]+14],2,0,gold);
        body(...end,[[1,0],[9,4],[17,0]],ivy?0x74ff48:aqua,5);
      }
      if(rin&&s===-1){
        rod(hand,[hand[0],hand[1],79],1.8,2.4,steel);
        gem(hand[0],hand[1],80,5,3,5.5,gold);
      }
      if(poet&&s===1){
        for(const k of sides)rod(hand,[hand[0]+9*k,hand[1]+4,80],3,1.5,gold);
        rod([hand[0]-9,hand[1]+4,79],[hand[0]+9,hand[1]+4,79],1.5,1.5,pale);
      }
    }
    // Head and separate sculpted locks, hair ribbon, laurels and headdresses.
    const h=chest+16,b=lean+2;
    rod([0,lean,chest],[0,b,h-4],5,5,face);
    body(0,b,h,[[-10,2,4,0,2],[-6,7,7,0,2],[1,9,9],[9,8,8],[11,0]],face);
    if(!bot){
      gem(0,b+9,h-3,1.55,2.1,3.1,face,5);
      for(const s of sides){
        rod([s*1.3,b+9.5,h+1],[s*6,b+7.2,h+2],.95,1.25,ink,5);
        gem(3.6*s,b+8.9,h-.9,1.55,1,.89,dark,5);
        gem(8*s,b+1,h-2,1.8,2,3.1,face);
        if(female)gem(8.5*s,b+2,h-5,1,1.2,2.5,gold);
      }
      if(guide||post)body(0,b,h,[[-16,0,0,0,7],[-8,7,5,0,6],[-4,8,4,0,5]],white,8);
      gem(0,b-2,h+6,10,10.5,8.8,hair,10);
      for(let j=-3;j<=3;j++){
        const k=j/3;
        rod([k*8,b+5,h+7-4*k*k],[k*11-4,b-11,h+19-8*k*k],4.1,0,hair,6);
      }
      if(spell||rin||ivy||oracle){
        const tail=[3,b-12,h+13];gem(...tail,4.8,5,5.5,gold);
        const mid=[-5+sway*3,b-23-speed*11,h+6];
        rod(tail,mid,5.6,7,hair);
        rod(mid,[sway*9,b-25-speed*27,h-28+speed*17],7.3,1,hair);
      }
      if(post)gem(0,b,h+9,12,11,9,gold);
      if(veya||oracle||ivy||poet||rin||spell){
        body(0,b,h,[[3,10.5,10],[5,10.5,10]],gold);
        for(const s of sides)rod([s*8,b+4,h+5],[s*13,b-2,h+(veya||ivy?24:12)],3,0,gold);
      }
    }else{
      gem(0,b,h+4,11,11,11,gold);
      gem(0,b+6,h,9,6,5,dark);
      rod([-6,b+10,h],[6,b+10,h],2,2,aqua);
    }
  }

  function beast(id,phase,running,hit){
    const flying=id===0||id===2||id===6, giant=id===4||id===5||id===6;
    const flap=sin(phase),leap=hit>=0?sin(PI*hit):0;
    const col=[0x197972,0x921733,0xab52c1,steel,white,steel,0x78daff,0xa6192a][id];
    const eye=[aqua,0xff3613,0xff56f4,0xff4d2e,0xff69ff,0xffbb26,aqua,0xff5b12][id];
    const h=(giant?54:flying?39:28)+(flying?5*flap:running?3*sin(2*phase):0)-leap*5;
    const snout=id===1||id===7?23:9;
    gem(0,0,h,giant?20:14,giant?14:20,giant?23:13,dark);
    gem(0,-2,h+5,giant?22:16,giant?15:19,giant?19:12,col);
    gem(0,10,h+(giant?2:3),giant?11:8,8,giant?11:8,gold);
    gem(0,15,h+(giant?2:3),7,6,8,eye);
    for(const s of sides){
      if(flying){
        for(let i=0;i<5;i++){
          const root=[s*12,-i*3,h+10-i*3];
          const joint=[s*33,-5-i*4,h+24+flap*7-i*6];
          const tip=[s*(58-i*5),-11-i*6,h+45+flap*16-i*12];
          rod(root,joint,6,6.5,i%2?col:gold,5);rod(joint,tip,6.8,0,i%2?gold:col,5);
        }
      }
      if(giant){
        for(let k=0;k<(id===5?2:1);k++){
          const sh=[s*22,0,h+13-k*14],end=[s*(34+10*k),18+leap*15,h-21+flap*3+leap*21+k*40];
          const elbow=[s*(37+k*12),-2,h-6+k*29];
          gem(...sh,13,12,13,gold);gem(sh[0],1,sh[2]+3,13,13,11,col);
          rod(sh,elbow,9,6,dark);rod(elbow,end,8,11,col);gem(...end,11,10,10,brass);
          for(let j=-1;j<=1;j++)rod([end[0]+j*5,end[1]+6,end[2]],[end[0]+j*6,end[1]+12,end[2]-11],3.8,0,pale);
        }
      }
      const count=giant?1:id===3?4:2;
      for(let j=0;j<count;j++){
        const f=count===1?0:(1-2*j/(count-1));
        const footfall=running?s*sin(phase+j*PI):0;
        const hip=[s*(giant?10:8),f*10,h-(giant?16:3)];
        const knee=[s*(giant?16:id===3?29:15),f*17+footfall*8,h-(giant?31:flying?14:id===3?2:11)];
        const foot=[s*(giant?17:id===3?34:17),f*18+footfall*13+4,(flying?13:3)+max(0,footfall)*7];
        rod(hip,knee,giant?10:5,giant?7:4,col);
        gem(...knee,giant?8:5,5,6,gold);
        rod(knee,foot,giant?8:5,flying||id===3?0:3,dark);
        if(!flying&&id!==3)gem(...foot,giant?9:5,giant?11:7,4,gold);
      }
      if(id===7||id===1)for(let j=0;j<5;j++)
        rod([s*9,15-j*7,h+9],[s*(id===7?25:15),3-j*7,h+(id===7?37:22)-j*2],5,0,id===7?steel:gold,4);
    }
    if(id===3){
      const tail=[[0,-10,h],[0,-32,h+10],[0,-31,h+36],[0,-9,h+44],[0,7,h+32]];
      for(let j=0;j<4;j++)rod(tail[j],tail[j+1],5,j===3?0:6,j===3?eye:gold);
    }
    if(id===0)return;
    const z=h+(giant?26:9)+leap*7,y=snout+leap*6;
    gem(0,y,z,giant?13:11,11,12,col);
    gem(0,y+6,z-2,10,7,7,ink);
    for(const s of sides){
      rod([s*2,y+13,z-3],[s*8,y+11,z],2.5,2.1,eye);
      rod([s*7,y,z+6],[s*14,y-9,z+22],5.5,0,gold);
      if(id===4)rod([s*10,y,z],[s*27,y+4,z+15],7,1,white);
    }
    if(snout>10){
      gem(0,y+10,z-8,8,9,6,ink);
      gem(0,y+13,z-11,7,6,2,eye);
    }
  }

  function render(id,dir,phase,run,hit,monster,image){
    cs=cos(dir);sn=sin(dir);
    left=top=size;right=bottom=0;
    depth.fill(-1e4);shade.fill(0);colors.fill(0);
    if(monster)beast(id,phase,run,hit);
    else human(id,phase,run,hit);
    // Extract only the occupied rectangle. Strong ink on silhouettes,
    // thinner strokes at depth discontinuities inside the same figure.
    const x=max(1,floor(left)-3),y=max(1,floor(top)-3);
    const w=min(size-1,ceil(right)+3)-x,h=min(size-1,ceil(bottom)+3)-y;
    image??=document.createElement('canvas');
    image.width=w;image.height=h;
    const g=image.getContext('2d'),data=g.createImageData(w,h),pix=new Uint32Array(data.data.buffer);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const k=(j+y)*size+i+x,d=depth[k],o=j*w+i;
      const near=max(depth[k+1],depth[k-1],depth[k+size],depth[k-size]);
      if(d< -999){
        if(near> -999)pix[o]=0xff180b0e;
        else if(shade[k])pix[o]=0x831a0c0e;
      }else if(near-d>19||min(depth[k+1],depth[k-1],depth[k+size],depth[k-size])< -999)pix[o]=0xff231421;
      else pix[o]=colors[k];
    }
    g.putImageData(data,0,0);
    return {image,x:(x-middle)/ratio,y:(y-base)/ratio,w:w/ratio,h:h/ratio};
  }
  function draw(g,id,angle,cycle,run=false,strike=-1,monster=false){
    const turns=monster?12:32,phases=monster?(run?8:6):run?16:12;
    const d=(Math.round(angle*turns/(2*PI))%turns+turns)%turns,frame=Math.floor(cycle*phases/(2*PI))%phases;
    const hit=strike<0?-1:Math.round(strike*12);
    const key=[monster,id,d,frame,run,hit].join('.');
    let f=cache.get(key);
    if(!f){
      let image;
      if(cache.size>=108){
        const first=cache.keys().next().value;
        image=cache.get(first).image;
        cache.delete(first);
      }
      f=render(id,d*2*PI/turns,frame*2*PI/phases,run,hit<0?-1:hit/12,monster,image);
    }
    cache.delete(key);cache.set(key,f);
    g.drawImage(f.image,f.x,f.y,f.w,f.h);
  }
  return {draw};
})();
