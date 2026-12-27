/* Lucille's fitted cashier window. The origin and top of the pad stay fixed
 * so the hand tracks, chips, paper and stamp all share one working surface. */
import * as THREE from 'three';
import { Kit } from './kit.js';
import { mat } from './materials.js';
import * as T from './textures.js';
import { CASHIER_WINDOW } from './room.js';

const { half: W, top, sill: y, wall } = CASHIER_WINDOW;
const back = -1.125, height = top - y, mid = (top + y) / 2;
const sides = [-1, 1], PI = Math.PI;
const std = (props) => new THREE.MeshStandardMaterial(props);
const ink = (map) => new THREE.MeshBasicMaterial({ map, toneMapped: false });
function palette() {
  const wood = (a, b, n) => {
    const m = std({ map: T.wood(a,b,n), roughness: 0.47, envMapIntensity: .4 });
    m.userData.tile = 1.18;
    return m;
  };
  const gold = std({ color: '#efbc62', metalness: .51, roughness: .32, emissive: '#532807', emissiveIntensity:.35 });
  const opal = std({ color:'#ffddb3', emissive:'#ffd08a', emissiveIntensity:1.25, roughness:.28 });
  opal.userData.noCast = true;
  const panel = T.panel(320,320,(c,w,h) => {
    c.fillStyle='#143637'; c.fillRect(0,0,w,h);
    c.strokeStyle='#295051'; c.lineWidth=3;
    for(let j=-1;j<=2;j++) for(let i=-1;i<=2;i++) {
      c.save(); c.translate(i*160+(j%2)*80,j*160);
      for(const r of [75,57,39]){
        c.beginPath(); c.arc(0,0,r,PI*1.12,PI*1.88); c.stroke();
      }
      c.fillStyle='#66816a'; c.rotate(PI/4); c.fillRect(-5,-5,10,10); c.restore();
    }
  },{repeat:true});
  panel.repeat.set(3,3);
  return { dark:wood('#603122','#301917',37), rim:wood('#93492c','#4d2018',132),
    gold, opal, paper:std({map:panel,roughness:.95}), blue:std({color:'#153c3c',roughness:.6}),
    bronze:std({color:'#bc7840',metalness:.58,roughness:.38}), ebony:std({color:'#251c1b',roughness:.48}),
    leaf:std({color:'#126f4e',emissive:'#077747',emissiveIntensity:.58,roughness:.2,metalness:.13,side:THREE.DoubleSide}) };
}

// Three layers of bent moulding around the arch. Fill each corner with
// solid timber. The blind drops in a separate channel behind the facing.
function arch(k,m) {
  const {dark,rim,gold}=m;
  for (const [i,w,r,h,z] of [[0,.796,.198,top-.014,.372],[1,.768,.17,top-.042,.393]]) {
    const a=w-r, start=h-r;
    const rail=[[-w,y,z],[-w,start-.06,z],[-w,start,z]];
    for (const sign of sides) {
      for(let j=0;j<=14;j++){
        const t=(sign<0?j:14-j)*PI/28;
        rail.push([sign*(a+r*Math.cos(t)),start+r*Math.sin(t),z]);
      }
      if(sign<0)rail.push([0,h,z]);
    }
    rail.push([w,start,z],[w,start-.06,z],[w,y,z]);
    k.tube(i?gold:rim,rail,i ? .008 : .031,{len:100,seg:10});
    if(!i) for(const s of sides){
      const shape=new THREE.Shape();
      shape.moveTo(s*a,h); shape.lineTo(s*(w+.1),h);shape.lineTo(s*(w+.1),start);
      for(let j=0;j<=20;j++){
        const t=j*PI/40;
        shape.lineTo(s*(a+r*Math.cos(t)),start+r*Math.sin(t));
      }
      shape.closePath();
      k.add(dark,new THREE.ExtrudeGeometry(shape,{depth:.064,bevelEnabled:false}),0,0,.305);
    }
  }
  for (const s of sides) {
    const x=s*.899;
    k.box(dark,.196,height+.08,.128,x,mid+.04,.345,{r:.015});
    k.box(rim,.148,height-.15,.04,x,mid,.414);
    for(let n=-2;n<=2;n++) k.cyl(n===0?gold:dark,.01,.01,height-.21,x+n*.026,mid,.434,{seg:10});
    for(const t of sides){
      const end=mid+t*(height/2-.05);
      k.box(dark,.22,.105,.147,x,end,.368,{r:.012});
      k.box(gold,.225,.014,.156,x,end-t*.047,.37,{r:.005});
      k.box(rim,.204,.033,.148,x,end-t*.076,.363);
      k.box(mat.brass,.041,.041,.008,x,end,.443,{rz:PI/4});
    }
  }
}

function marquee(k,m) {
  const {dark,rim,gold,blue}=m;
  const h=top+.19;
  k.box(dark,2.04,.39,.116,0,h,.328,{r:.021});
  for(const s of sides) {
    k.box(rim,2.10,.054,.154,0,h+s*.184,.343,{r:.015});
    k.box(gold,2.055,.012,.015,0,h+s*.152,.416);
    for(let i=-1;i<=1;i++) k.box(gold,.24-Math.abs(i)*.078,.013,.018,s*.826,h+i*.045,.395);
    k.box(gold,.079,.079,.024,s*.827,h,.399,{rz:PI/4});
    k.box(blue,.046,.046,.012,s*.827,h,.414,{rz:PI/4});
  }
  k.box(gold,1.396,.32,.065,0,h,.402,{r:.025});
  k.box(blue,1.37,.296,.042,0,h,.422,{r:.018});
  const title=T.panel(1280,256,(c,w,h)=>{
    const bg=c.createLinearGradient(0,0,0,h); bg.addColorStop(0,'#213d3c'); bg.addColorStop(1,'#102424');
    c.fillStyle=bg;c.fillRect(0,0,w,h);
    c.strokeStyle='#e1b976'; c.lineWidth=3; c.strokeRect(8,8,w-16,h-16);
    c.fillStyle='#ffe2a0';c.textAlign='center';c.textBaseline='middle';
    c.font='170px Limelight';c.shadowColor='#ba6e2e';c.shadowBlur=14;
    c.fillText('CASHIER',w/2,h/2+8,890);
    for(const x of [97,w-97]) { c.save();c.translate(x,h/2); c.scale(.75,1.18); c.rotate(PI/4); c.fillRect(-24,-24,48,48); c.restore(); }
  });
  k.add(ink(title),new THREE.PlaneGeometry(1.308,.258),0,h,.445);
  k.box(dark,2.15,.065,.179,0,top+.415,.354,{r:.02});
  k.box(mat.brass,2.116,.011,.166,0,top+.451,.353);
  k.box(rim,1.02,.03,.094,0,top+.47,.349);
  for (const s of sides) k.ball(mat.brass,.024,s*.907,top+.47,.35);
}

function joinery(k,m) {
  const {rim,dark,gold,blue}=m;
  // Continue the lower panels down to the same skirting as the room.
  k.box(dark,1.982,.862,.063,0,.514,.363);
  for(const u of [-1,0,1]){
    const x=u*.624;
    k.box(rim,.598,.718,.023,x,.514,.405,{r:.011});
    k.box(dark,.558,.675,.024,x,.514,.41);
    k.box(u===0?blue:rim,.52,.633,.021,x,.514,.417);
    for(const s of sides){
      k.box(gold,.007,.59,.006,x+s*.236,.514,.431);
      k.box(gold,.479,.007,.006,x,.514+s*.291,.431);
    }
  }
  k.add(gold,new THREE.CylinderGeometry(.206,.206,.018,64),0,.514,.439,{rx:PI/2});
  const emblem=T.panel(384,384,(c,w,h)=>{
    c.fillStyle='#14302d'; c.fillRect(0,0,w,h);
    c.strokeStyle='#d9ac56'; c.lineWidth=4;
    c.beginPath(); c.arc(192,192,180,0,PI*2);c.stroke();
    T.magpie(c,218,172,147,{body:'#f2c271',belly:'#fff0cb',tail:'#be8247',beak:'#ffedbb'});
  });
  k.add(ink(emblem),new THREE.CircleGeometry(.191,64),0,.514,.45);
  k.box(dark,2.045,.125,.108,0,.079,.381,{r:.018});
  k.box(mat.brass,2.048,.014,.11,0,.144,.383);
  k.box(rim,2.046,.09,.153,0,y-.098,.376,{r:.016});
  k.box(mat.brass,2.064,.018,.164,0,y-.076,.376);
  k.box(dark,2.087,.073,.574,0,y-.041,.19,{r:.021});
  k.box(rim,2.085,.025,.575,0,y-.0135,.191,{r:.011});
  k.box(gold,2.042,.009,.012,0,y-.036,.476,{r:.003});
  // The service desk has room for the clerk to stand behind it.
  k.box(dark,2*W,.09,wall-back,0,top+.043,(wall+back)/2);
  // The cabinets extend down below the worktop on either side of Lucille.
  k.box(dark,2*W,.18,wall-back,0,y-.245,(wall+back)/2);
  k.box(dark,1.79,.176,.098,0,y-.087,back+.06);
  k.box(rim,1.788,.053,.176,0,y-.03,back+.083);
  for(const s of sides) {
    k.box(dark,.607,.127,1.096,s*.584,y-.065,-.493);
    k.box(rim,.608,.024,1.092,s*.584,y-.013,-.493);
    k.box(dark,.09,.21,1.1,s*.865,y-.104,-.499);
    k.box(mat.brass,.006,.003,.832,s*.324,y,-.49);
  }
  k.box(rim,.57,.027,.09,0,y-.0145,-.131);
  for(const s of sides) {
    k.box(dark,.083,height,wall-back,s*W,mid,(wall+back)/2);
    for (let i=0;i<5;i++){
      k.box(rim,.045,height-.085,.22,s*.872,mid,back+.14+i*.281);
      k.box(dark,.047,height-.151,.164,s*.864,mid,back+.14+i*.281);
    }
  }
  arch(k,m);marquee(k,m);
}

function interior(k,m) {
  const {dark,rim,blue,gold,opal,bronze}=m;
  k.box(dark,W*2,height+.15,.06,0,mid,back);
  k.add(m.paper,new THREE.PlaneGeometry(1.78,height),0,mid,back+.034);
  k.box(rim,1.76,.15,.084,0,y+.039,back+.053);
  k.box(gold,1.76,.012,.093,0,y+.119,back+.058);
  k.box(rim,1.76,.054,.123,0,top-.03,back+.09);
  k.box(gold,1.76,.012,.124,0,top-.062,back+.094);
  for (const s of sides){
    // A bank of index drawers and a shelf of cloth-bound ledgers.
    k.at(s*.685,mid,back+.167,-s*.11,()=>{
      k.box(m.ebony,.388,.883,.205,0,-.01,0);
      for(const t of sides){
        k.box(rim,.031,.902,.25,t*.19,-.01,.01);
        k.box(gold,.006,.883,.006,t*.19,-.01,.136);
        k.box(dark,.443,.045,.277,0,-.01+t*.448,.023);
        k.box(bronze,.438,.009,.271,0,-.01+t*.424,.02);
      }
      k.box(rim,.369,.035,.249,0,.112,.013);
      for(let j=0;j<4;j++){
        const h=-.368+j*.132;
        k.box(j%2?dark:rim,.341,.119,.059,0,h,.134,{r:.008});
        k.box(bronze,.142,.055,.013,0,h+.009,.166,{r:.005});
        k.box(mat.cream,.114,.03,.004,0,h+.012,.175);
        k.box(m.ebony,.056,.005,.002,0,h+.011,.178);
        k.ball(gold,.025,0,h-.023,.174,{s:[1.25,.57,.72],seg:12,seg2:8});
      }
      const bind=[mat.leather,blue,mat.cognac,bronze,dark,blue,mat.leather];
      for(let j=0;j<7;j++){
        const h=[.237,.245,.206,.228,.258,.236,.239][(j+2*s+7)%7],x=-.142+j*.047;
        k.box(bind[(j+3*s+7)%7],.044,h,.13,x,.13+h/2,.117,{r:.005});
        for(const dy of [.036,h-.036,h-.049]) k.box(gold,.041,.005,.004,x,.13+dy,.184,{r:.001});
      }
    });
    // Frosted glass scoops on fluted brass plates.
    k.at(s*.398,1.713,back+.06,0,()=>{
      k.box(dark,.142,.436,.045,0,0,0,{r:.017});
      k.box(gold,.113,.392,.037,0,0,.019,{r:.013});
      k.box(blue,.09,.37,.006,0,0,.039);
      k.cyl(opal,.048,.034,.246,0,0,.076,{seg:12});
      for(const t of sides){
        k.cyl(bronze,.055,.052,.033,0,t*.13,.076);
        k.cyl(gold,.053,.053,.008,0,t*.155,.076);
        k.ball(gold,.019,0,t*.177,.076,{s:[.73,1.12,.73]});
      }
      for(const dx of [-1,1]) k.cyl(gold,.0032,.0032,.251,dx*.027,0,.109);
    });
  }
}

function bankerLamp(k,m) {
  k.at(-.612,y,-.008,.29,()=>{
    const {bronze,gold,leaf}=m;
    k.cyl(m.ebony,.105,.109,.017,0,.0085,0);
    k.lathe(bronze,[[0,0],[.103,0],[.103,.009],[.089,.016],[.08,.027],[.048,.038],[.033,.039],[.033,.054],[.023,.064],[.018,.074],[.012,.086],[.011,.277],[.021,.284],[.021,.293],[0,.293]],0,.015,0);
    for(const h of [.114,.258]) k.cyl(gold,.017,.017,.011,0,h,0);
    for(const s of sides){
      k.tube(gold,[[0,.258,0],[s*.126,.271,0],[s*.151,.31,0],[s*.151,.367,.042]],.008,{len:16});
      k.cyl(m.bronze,.018,.018,.024,s*.149,.363,.043,{rz:PI/2});
      k.ball(gold,.011,s*.163,.363,.043);
    }
    // Closed ends, domed green shade and a recessed lit underside.
    const pts=Array.from({length:25},(_,i)=>[-.082*Math.cos(i*PI/24),.085*Math.sin(i*PI/24)]);
    const shape=new THREE.Shape();pts.forEach(([x,h],i)=>i?shape.lineTo(x,h):shape.moveTo(x,h));shape.closePath();
    k.add(leaf,new THREE.ExtrudeGeometry(shape,{depth:.261,bevelThickness:.009,bevelSize:.008,bevelSegments:3}),-.13,.33,.046,{ry:PI/2});
    k.box(leaf,.298,.024,.184,0,.333,.046,{r:.011});
    k.box(gold,.283,.007,.178,0,.321,.046,{r:.003});
    k.box(m.opal,.252,.008,.146,0,.316,.046,{r:.004});
    k.cyl(mat.brass,.0025,.0025,.097,-.089,.269,.087);
    k.ball(gold,.008,-.089,.219,.087);
  });
}

// The five windows share a single material. Repaint only when the result changes.
function registerFace() {
  const print = (c,w,h,shown) => {
    c.fillStyle='#1d1716'; c.fillRect(0,0,w,h);
    c.font='78px Limelight'; c.textAlign='center'; c.textBaseline='middle';
    const gradient=c.createLinearGradient(0,0,0,h);
    gradient.addColorStop(0,'#926343'); gradient.addColorStop(.4,shown?'#fff3b6':'#eee4ce'); gradient.addColorStop(1,'#bd9b64');
    const digits='$'+String(shown).padStart(4,'0');
    const step=w/digits.length;
    for(let i=0;i<digits.length;i++) {
      c.fillStyle=gradient; c.fillRect(5+step*i,6,step-10,h-12);
      c.fillStyle=shown?'#472118':'#241c18'; c.fillText(digits[i],step*(i+.5),h*.55,step-14);
    }
  };
  const face=T.panel(448,106,(c,w,h)=>print(c,w,h,0));
  const c=face.image.getContext('2d');
  let reset=0;
  const display=n=>{ print(c,448,106,n); face.needsUpdate=true; reset=n?4:0; };
  return { material:ink(face), display, update(dt) { if(reset>0 && (reset-=dt)<=0)display(0); } };
}
function till(k,m,register) {
  const {bronze,gold,dark,ebony}=m;
  k.at(.621,y,-.031,-.28,()=>{
    k.box(ebony,.337,.03,.293,0,.016,0,{r:.01});
    k.box(dark,.321,.077,.274,0,.064,0,{r:.014});
    k.box(bronze,.276,.054,.012,0,.062,.136);
    k.box(ebony,.250,.038,.012,0,.064,.143,{r:.006});
    k.box(gold,.101,.014,.022,0,.065,.154,{r:.006});
    k.box(bronze,.333,.023,.279,0,.106,0);
    k.box(bronze,.31,.174,.17,0,.187,-.047,{r:.034,seg:4});
    k.box(ebony,.262,.077,.025,0,.221,.037);
    k.box(gold,.275,.009,.027,0,.262,.037);
    for(let r=0;r<3;r++)for(let i=0;i<7;i++){
      const x=(i-3)*.038, z=.048+r*.038, h=.173-r*.021;
      k.cyl(bronze,.007,.007,h-.103,x,(h+.103)/2,z,{seg:8});
      k.cyl(i===0?mat.leather:mat.cream,.014,.014,.013,x,h,z,{rx:.33,seg:14});
    }
    k.box(bronze,.267,.096,.09,0,.31,-.055,{r:.016});
    k.box(gold,.239,.07,.012,0,.307,-.005);
    k.add(register.material,new THREE.PlaneGeometry(.22,.052),0,.307,.002);
    k.cyl(gold,.029,.029,.02,.157,.154,-.04,{rz:PI/2});
    k.tube(mat.brass,[[.16,.154,-.04],[.187,.154,-.04],[.19,.20,.012],[.19,.23,.056]],.008,{len:12});
    k.ball(ebony,.019,.19,.23,.056);
    for(let i=-4;i<=4;i++) k.box(mat.brass,.009,.046,.007,.025*i,.222,.051,{r:.003});
  });
}

function desktop(k,m,{bell,sign,stamp}) {
  const {gold,bronze,dark}=m;
  // The fold of the leather and the gilt edges are on one flush surface.
  const pad=T.panel(1536,816,(c,w,h)=>{
    const bg=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w*.58);
    bg.addColorStop(0,'#2b645b');bg.addColorStop(1,'#0c312e');
    c.fillStyle=bg;c.fillRect(0,0,w,h);
    for(const d of [16,32]) {
      c.lineWidth=d===16?5:2;c.strokeStyle='#cfab66';
      c.beginPath();c.roundRect(d,d,w-2*d,h-2*d,44);c.stroke();
    }
    c.fillStyle='#e6bd68';
    for(const sx of sides)for(const sy of sides) {
      c.save();c.translate(sx<0?69:w-69,sy<0?69:h-69);c.rotate(PI/4);c.fillRect(-10,-10,20,20);c.restore();
    }
  });
  const leather=std({map:pad,roughness:.78});
  k.add(leather,new THREE.PlaneGeometry(.947,.503),0,y,.197,{rx:-PI/2});
  k.lathe(bronze,[[0,0],[.132,0],[.133,.007],[.13,.013],[.125,.012],[.109,.004],[.085,.002],[0,.002]],0,y,.367,{s:[1.25,1,.66],seg:48});
  k.add(mat.brass,new THREE.CircleGeometry(.088,44),0,y+.0023,.367,{rx:-PI/2,s:[1.25,.66,1]});
  k.torus(gold,.126,.0034,0,y+.012,.367,{rx:PI/2,s:[1.25,.66,1],seg:48});
  k.box(m.ebony,.085,.012,.07,stamp[0],y+.006,stamp[2],{r:.004});
  k.box(mat.leather,.07,.004,.055,stamp[0],y+.0125,stamp[2]);
  k.cyl(dark,.047,.051,.012,bell[0],y+.006,bell[2],{seg:32});
  k.cyl(gold,.045,.046,.006,bell[0],y+.014,bell[2],{seg:32});
  k.lathe(mat.brass,[[.039,0],[.037,.011],[.032,.022],[.022,.03],[.009,.035],[.005,.035]],bell[0],y+.017,bell[2],{seg:32});

  for(const [x,z,w,d] of [[bell[0],bell[2],.17,.16],[stamp[0],stamp[2],.145,.117],[sign[0],sign[2],.255,.118],[-.612,.002,.335,.235],[.621,.005,.44,.279]]) {
    k.add(mat.shadow,new THREE.PlaneGeometry(w,d),x,y+.00055,z,{rx:-PI/2});
  }
}
export function buildCashierBooth(parent,anchors) {
  const k=new Kit(),m=palette();
  const register=registerFace();
  joinery(k,m);interior(k,m);bankerLamp(k,m);till(k,m,register);desktop(k,m,anchors);
  k.build(parent);
  return register;
}
