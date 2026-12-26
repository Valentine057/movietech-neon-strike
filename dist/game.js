/* MovieTech: Neon Strike • original, self-contained WebGL action game. */
(() => {
'use strict';
const $=id=>document.getElementById(id);
const canvas=$('arena');
const gl=canvas.getContext('webgl',{alpha:false,antialias:true,preserveDrawingBuffer:false});
const TAU=Math.PI*2, clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), len=(x,z)=>Math.hypot(x,z);
const rand=(a,b)=>a+Math.random()*(b-a);
const rgb=(h)=>[parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255];
const C={floor:rgb('182c40'),grid:rgb('243d50'),dark:rgb('0a1625'),steel:rgb('263b4d'),white:rgb('b8d9e3'),teal:rgb('4afde4'),blue:rgb('49a4e6'),red:rgb('ff515d'),amber:rgb('ffbd58'),purple:rgb('c37dff'),shadow:rgb('0b1b2b')};
const save={get(k,d){try{return localStorage.getItem(k)??d}catch{return d}},set(k,v){try{localStorage.setItem(k,String(v))}catch{}}};
let muted=save.get('ns-muted','0')==='1',best=Math.max(0,Number(save.get('ns-best','0'))||0),audio=null,installEvent=null,toastTimer=0;
const fmt=n=>Math.max(0,Math.floor(n)).toString().padStart(6,'0');
$('best').textContent=fmt(best);
$('sound').textContent=muted?'SOUND OFF':'SOUND ON';
function sound(freq=400,duration=.10,type='triangle',vol=.045,slide=.55){
 if(muted)return;try{
  const A=window.AudioContext||window.webkitAudioContext;if(!A)return;audio??=new A();if(audio.state==='suspended')audio.resume().catch(()=>{});
  const t=audio.currentTime,o=audio.createOscillator(),g=audio.createGain();
  o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(28,freq*slide),t+duration);
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+duration+.015);
 }catch{}
}
function toast(t){$('toast').textContent=t;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2400)}
const show=(el,on)=>$(el).classList.toggle('hidden',!on);
function dialog(kicker,title,body,buttons){
 $('dialog-kicker').textContent=kicker;$('dialog-title').textContent=title;$('dialog-body').innerHTML=body;
 $('dialog-buttons').replaceChildren();
 for(const [label,fn,primary] of buttons){
  const b=document.createElement('button');b.textContent=label;b.className=primary?'primary':'secondary';b.onclick=fn;$('dialog-buttons').append(b);
 }
 show('dialog',true);
}
function closeDialog(){show('dialog',false)}
function instructions(){
 dialog('FIELD MANUAL','HOW TO PLAY','<p>Survive five escalating waves of rogue machines.</p><ul><li><b>Move:</b> drag the left virtual joystick, or use WASD / arrow keys.</li><li><b>Fire:</b> hold FIRE or Space; your blaster locks on to the nearest enemy.</li><li><b>Dash:</b> tap DASH or Shift to evade attacks. It recharges in 3 seconds.</li><li><b>Collect:</b> walk over glowing armor cells and energy drops to recover health and earn points.</li><li>Destroy all machines in each wave. Defeat the Sentinel in the final wave.</li></ul>',[['BACK',closeDialog,true]]);
}
function install(){
 if(window.matchMedia('(display-mode: standalone)').matches||navigator.standalone){toast('Game is already running in app mode.');return}
 if(installEvent){installEvent.prompt();installEvent.userChoice.finally(()=>{installEvent=null});return}
 dialog('INSTALL TO PLAY','ADD TO YOUR PHONE','<p>After opening the hosted game online, wait for the offline-ready message.</p><p><b>Android:</b> In Chrome, open the menu and tap Install app or Add to Home screen.</p><p><b>iPhone:</b> In Safari, tap Share, then Add to Home Screen. If offered, enable Open as Web App.</p><p>Launch from the new icon. This version uses web app installation, not an APK or App Store download.</p>',[['DONE',closeDialog,true]]);
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e});
$('how').onclick=instructions;$('install').onclick=install;
$('sound').onclick=()=>{muted=!muted;save.set('ns-muted',muted?'1':'0');$('sound').textContent=muted?'SOUND OFF':'SOUND ON';if(!muted)sound(680,.15)};
if(location.protocol==='file:')show('install',false);
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol)){
 navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>toast('Offline files ready. Install to play anytime.')).catch(()=>toast('Offline cache unavailable. Try reloading online.'));
}

// Small original 3D renderer. All geometry is generated locally; no asset downloads.
let renderer=null;
function matMul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o}
function perspective(fov,aspect,near,far){const f=1/Math.tan(fov/2),nf=1/(near-far);return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)*nf,-1,0,0,2*far*near*nf,0])}
function normalize(a){const l=Math.hypot(...a)||1;return a.map(v=>v/l)}
function cross(a,b){return[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
function dot(a,b){return a.reduce((s,v,i)=>s+v*b[i],0)}
function view(eye,at){const z=normalize(eye.map((v,i)=>v-at[i])),x=normalize(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1])}
function model(x,y,z,sx,sy,sz,yaw=0){let c=Math.cos(yaw),s=Math.sin(yaw);return new Float32Array([c*sx,0,-s*sx,0,0,sy,0,0,s*sz,0,c*sz,0,x,y,z,1])}
function vertex(out,p,n){out.push(...p,...n)}
function tri(out,a,b,c,n){vertex(out,a,n);vertex(out,b,n);vertex(out,c,n)}
function quad(out,a,b,c,d,n){tri(out,a,b,c,n);tri(out,a,c,d,n)}
function boxMesh(){
 const o=[],q=.5;
 quad(o,[-q,-q,q],[q,-q,q],[q,q,q],[-q,q,q],[0,0,1]);
 quad(o,[q,-q,-q],[-q,-q,-q],[-q,q,-q],[q,q,-q],[0,0,-1]);
 quad(o,[q,-q,q],[q,-q,-q],[q,q,-q],[q,q,q],[1,0,0]);
 quad(o,[-q,-q,-q],[-q,-q,q],[-q,q,q],[-q,q,-q],[-1,0,0]);
 quad(o,[-q,q,q],[q,q,q],[q,q,-q],[-q,q,-q],[0,1,0]);
 quad(o,[-q,-q,-q],[q,-q,-q],[q,-q,q],[-q,-q,q],[0,-1,0]);return o;
}
function cylMesh(n=10,top=.5,bottom=.5){
 const o=[];for(let i=0;i<n;i++){
  let a=i*TAU/n,b=(i+1)*TAU/n,norm=normalize([Math.cos((a+b)/2),(bottom-top),Math.sin((a+b)/2)]);
  const bl=[Math.cos(a)*bottom,-.5,Math.sin(a)*bottom],br=[Math.cos(b)*bottom,-.5,Math.sin(b)*bottom],tl=[Math.cos(a)*top,.5,Math.sin(a)*top],tr=[Math.cos(b)*top,.5,Math.sin(b)*top];
  quad(o,bl,tl,tr,br,norm);tri(o,[0,.5,0],tr,tl,[0,1,0]);tri(o,[0,-.5,0],bl,br,[0,-1,0]);
 }return o;
}
function initGL(){
 if(!gl)throw Error('WebGL is unavailable.');
 const vs=`attribute vec3 position;attribute vec3 normal;uniform mat4 uVP,uModel;uniform vec3 uEye;uniform lowp vec3 uColor;uniform float uGlow;varying vec3 vColor;varying float vFog;void main(){vec4 w=uModel*vec4(position,1.0);vec3 n=normalize(mat3(uModel)*normal);float light=.43+.57*max(0.0,dot(n,normalize(vec3(-.45,1.,.65))));vColor=uColor*(light+uGlow*.65);vFog=clamp((distance(w.xyz,uEye)-20.)/83.,0.,.85);gl_Position=uVP*w;}`;
 const fs=`precision mediump float;varying vec3 vColor;varying float vFog;void main(){gl_FragColor=vec4(mix(vColor,vec3(.035,.071,.12),vFog),1.0);}`;
 function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
 const prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,vs));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
 const pos=gl.getAttribLocation(prog,'position'),norm=gl.getAttribLocation(prog,'normal'),loc={};for(const k of ['uVP','uModel','uEye','uColor','uGlow'])loc[k]=gl.getUniformLocation(prog,k);
 function mesh(v){let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);return{b,n:v.length/6}}
 const meshes={box:mesh(boxMesh()),disk:mesh(cylMesh(18)),hex:mesh(cylMesh(6)),cone:mesh(cylMesh(12,.20,.5))};let current=null;
 gl.enable(gl.DEPTH_TEST);gl.clearColor(.035,.071,.12,1);
 return{
  begin(eye,at){
   const dpr=Math.min(window.devicePixelRatio||1,1.65),width=Math.max(1,Math.round(canvas.clientWidth*dpr)),height=Math.max(1,Math.round(canvas.clientHeight*dpr));
   if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
   gl.viewport(0,0,width,height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.uniformMatrix4fv(loc.uVP,false,matMul(perspective(Math.PI/3.05,width/height,.15,145),view(eye,at)));
   gl.uniform3fv(loc.uEye,eye);
  },
  draw(type,x,y,z,sx,sy,sz,color,yaw=0,glow=0){
   const m=meshes[type];if(m!==current){gl.bindBuffer(gl.ARRAY_BUFFER,m.b);gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(norm);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(norm,3,gl.FLOAT,false,24,12);current=m;}
   gl.uniformMatrix4fv(loc.uModel,false,model(x,y,z,sx,sy,sz,yaw));gl.uniform3fv(loc.uColor,color);gl.uniform1f(loc.uGlow,glow);gl.drawArrays(gl.TRIANGLES,0,m.n);
  }
 }
}
// Perspective software renderer supports devices that do not expose WebGL.
// It renders the exact same 3D geometry, lighting, camera and game world using Canvas2D.
function initSoftware(){
 const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('Canvas2D is unavailable.');
 const F={};
 for(const [name,data] of Object.entries({box:boxMesh(),disk:cylMesh(18),hex:cylMesh(6),cone:cylMesh(12,.20,.5)})){
  F[name]=[];
  for(let i=0;i<data.length;i+=18){
   F[name].push({p:[[data[i],data[i+1],data[i+2]],[data[i+6],data[i+7],data[i+8]],[data[i+12],data[i+13],data[i+14]]],n:[data[i+3],data[i+4],data[i+5]]});
  }
  // Merge adjacent coplanar box triangles into quads.
  if(name==='box')F[name]=F[name].filter((f,i)=>{if(i%2)return false;f.p.push(F[name][i+1].p[2]);return true});
 }
 let eye,right,up,forward,w,h,f,faces=[];
 const fog=[.035,.071,.12],light=normalize([-.45,1,.65]);
 function camera(p){const v=[p[0]-eye[0],p[1]-eye[1],p[2]-eye[2]];return[dot(v,right),dot(v,up),dot(v,forward)]}
 function clip(poly,zlimit,keepGreater){
  const out=[];for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length],ain=keepGreater?a[2]>=zlimit:a[2]<=zlimit,bin=keepGreater?b[2]>=zlimit:b[2]<=zlimit;
   if(ain)out.push(a);if(ain!==bin){const k=(zlimit-a[2])/(b[2]-a[2]);out.push([a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,zlimit])}
  }return out;
 }
 return {
  begin(ey,at){
   eye=ey;forward=normalize(at.map((v,i)=>v-ey[i]));right=normalize(cross(forward,[0,1,0]));up=cross(right,forward);
   const dpr=Math.min(window.devicePixelRatio||1,1.2);w=Math.max(1,Math.round(canvas.clientWidth*dpr));h=Math.max(1,Math.round(canvas.clientHeight*dpr));
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
   f=(h/2)/Math.tan(Math.PI/6.10);faces=[];
   const grad=ctx.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#09121f');grad.addColorStop(1,'#1b3448');ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
  },
  draw(type,x,y,z,sx,sy,sz,color,yaw=0,glow=0){
   const c=Math.cos(yaw),s=Math.sin(yaw);
   const layer=y+sy*.5<=.11?0:1;
   for(const face of F[type]){
    const [nx,ny,nz]=face.n,normal=normalize([nx*c+nz*s,ny,-nx*s+nz*c]);
    const p=face.p.map(q=>[x+c*q[0]*sx+s*q[2]*sz,y+q[1]*sy,z-s*q[0]*sx+c*q[2]*sz]);
    const center=p.reduce((r,v)=>r.map((q,i)=>q+v[i]/p.length),[0,0,0]);
    if(dot(normal,eye.map((v,i)=>v-center[i]))<=0)continue;
    let poly=clip(p.map(camera),.4,true);if(poly.length<3)continue;poly=clip(poly,145,false);if(poly.length<3)continue;
    const coords=poly.map(q=>[w*.5+q[0]*f/q[2],h*.5-q[1]*f/q[2]]);
    if(coords.every(q=>q[0]<-2)||coords.every(q=>q[0]>w+2)||coords.every(q=>q[1]<-2)||coords.every(q=>q[1]>h+2))continue;
    const depth=poly.reduce((a,q)=>a+q[2],0)/poly.length,dist=Math.hypot(center[0]-eye[0],center[1]-eye[1],center[2]-eye[2]),mix=clamp((dist-20)/83,0,.85),shade=.43+.57*Math.max(0,dot(normal,light))+glow*.65;
    const col=color.map((v,i)=>Math.round(clamp(v*shade*(1-mix)+fog[i]*mix,0,1)*255));
    faces.push({coords,depth,layer,y:y+sy*.5,color:'rgb('+col.join(',')+')'});
   }
  },
  end(){
   faces.sort((a,b)=>a.layer-b.layer||(a.layer===0?a.y-b.y:0)||b.depth-a.depth);
   for(const f of faces){ctx.beginPath();ctx.moveTo(...f.coords[0]);for(let i=1;i<f.coords.length;i++)ctx.lineTo(...f.coords[i]);ctx.closePath();ctx.fillStyle=f.color;ctx.fill();ctx.strokeStyle=f.color;ctx.lineWidth=.45;ctx.stroke()}
  }
 };
}
try {renderer=gl?initGL():initSoftware()}catch(e){
 console.warn('3D renderer initialization failed',e);
 if(!gl){try{renderer=initSoftware()}catch{}}
 if(!renderer){dialog('DEVICE COMPATIBILITY','3D NOT AVAILABLE','<p>This device could not create a graphics canvas. Try a newer browser.</p>',[['BACK TO MENU',closeDialog,true]]);$('start').disabled=true}
}
const draw=(...a)=>renderer.draw(...a),box=(...a)=>draw('box',...a),disk=(...a)=>draw('disk',...a),hex=(...a)=>draw('hex',...a);
const arenaSize=18, player={x:0,z:5,hp:100,yaw:Math.PI,dash:0,inv:0,fire:0,boost:0,kills:0};
let enemies=[],bullets=[],enemyBolts=[],particles=[],pickups=[],state='menu',wave=0,planned=0,spawnLeft=0,spawnTimer=0,nextWave=0,score=0,clock=0,announceTimer=0,damageTimer=0,camX=0,camZ=0,shake=0,lastFrame=0;
const keys=new Set();let joy={x:0,z:0,id:null},fireHeld=false,firePointer=null,dashPressed=false;
const waveSizes=[5,8,11,14,15];
const towers=[];
for(let i=0;i<44;i++){
 const side=i%4,along=(Math.floor(i/4)-5)*5.2,perp=24+(i%3)*5.3;
 towers.push({x:side<2?(side===0?-perp:perp):along,z:side>=2?(side===2?-perp:perp):along,h:rand(5,22),w:rand(2.6,5),d:rand(2.5,5),lit:i%3===0?C.teal:C.blue});
}
const crates=[[-11,-7],[11,-7],[-11,8],[11,8],[-5,-12],[5,12]];
function localPart(obj,type,lx,y,lz,sx,sy,sz,color,glow=0){
 const c=Math.cos(obj.yaw),s=Math.sin(obj.yaw);
 draw(type,obj.x+c*lx+s*lz,y,obj.z-s*lx+c*lz,sx,sy,sz,color,obj.yaw,glow);
}
function drawPlayer(obj,t,walking){
 const bob=walking?Math.sin(t*15)*.065:Math.sin(t*3)*.025;
 const part=(type,x,y,z,sx,sy,sz,color,glow=0)=>localPart(obj,type,x,y+bob,z,sx,sy,sz,color,glow);
 disk(obj.x,.036,obj.z,1.55,.035,1.1,C.shadow);
 if(obj.inv>0||state==='menu')disk(obj.x,.058,obj.z,1.9,.025,1.9,C.teal,0,.7);
 for(const sign of [-1,1]){
  let gait=walking?Math.sin(t*15)*sign*.19:0;
  part('box',sign*.29,.36,.02+gait,.32,.64,.42,C.steel);
  part('box',sign*.3,.10,.12+gait,.38,.19,.62,C.white);
  part('box',sign*.29,.63,-.03+gait,.39,.18,.40,C.teal,.4);
 }
 part('box',0,.92,0,.94,.50,.55,C.steel);
 part('box',0,1.32,.02,.84,.56,.55,C.white);
 part('box',0,1.35,.315,.7,.26,.06,C.teal,.85);
 part('box',0,1.67,.04,.48,.18,.45,C.dark);
 part('hex',0,1.9,.04,.67,.46,.63,C.steel);
 part('box',0,1.92,.31,.60,.17,.10,C.teal,1.2);
 part('box',-.61,1.31,.02,.33,.45,.43,C.white);
 part('box',-.6,1.03,.13,.27,.42,.31,C.steel);
 part('box',.59,1.31,.13,.32,.44,.42,C.white);
 part('box',.59,1.13,.48,.27,.27,.70,C.steel);
 part('box',.61,1.15,.87,.26,.23,.27,C.teal,.8);
 if(obj.fire>.1)part('hex',.61,1.15,1.13,.35,.28,.35,C.amber,1.7);
}
function drawEnemy(e,t){
 const size=e.kind==='boss'?1.7:e.kind==='brute'?1.22:1;
 const bob=Math.sin(t*5+e.phase)*.13+1.05*size;
 disk(e.x,.035,e.z,1.6*size,.025,1.4*size,C.shadow);
 const color=e.kind==='boss'?C.purple:e.kind==='shooter'?C.amber:C.red;
 const flash=e.hit>0?C.white:color;
 const part=(typ,x,y,z,sx,sy,sz,col,g=0)=>localPart(e,typ,x*size,bob+y*size,z*size,sx*size,sy*size,sz*size,col,g);
 part('hex',0,0,0,1.12,.62,1.12,C.steel);
 part('hex',0,-.35,0,.7,.24,.7,flash,.9);
 part('box',0,.12,.53,.50,.17,.15,flash,1);
 for(const s of [-1,1]){
  part('box',s*.73,0,0,.43,.39,.88,C.dark);
  part('box',s*.75,.03,.50,.31,.13,.10,flash,1.1);
  part('box',s*.8,-.20,-.1,.32,.13,.62,color,.4);
 }
 if(e.kind==='boss'){
  part('hex',0,.49,0,.43,.5,.43,C.purple,.85);
  part('box',0,.77,0,.19,.36,.19,C.white,.4);
 }
 if(state==='playing'&&e.hp<e.maxHp){
  box(e.x,bob+.83*size,e.z,1.4*size,.08,.18,C.dark);
  box(e.x-.7*size*(1-e.hp/e.maxHp),bob+.90*size,e.z,1.4*size*(e.hp/e.maxHp),.085,.19,color,1);
 }
}
function scenery(t){
 box(0,-.25,0,80,.5,80,C.floor);
 for(let i=-36;i<=36;i+=4){box(i,.009,0,.025,.018,74,C.grid);box(0,.010,i,74,.018,.025,C.grid)}
 box(0,.014,0,36,.018,.06, C.blue,0,.2);box(0,.015,0,.06,.018,36,C.blue,0,.2);
 for(const s of [-1,1]){
  box(s*18.7,.13,0,.6,.26,38,C.steel);box(0,.13,s*18.7,38,.26,.6,C.steel);
  box(s*18.25,.29,0,.09,.04,37,C.teal,0,.7);box(0,.29,s*18.25,37,.04,.09,C.teal,0,.7);
  for(let a=-16;a<=16;a+=8){
   box(s*18.7,.72,a,.73,1.4,.83,C.dark);box(0+a,.72,s*18.7,.83,1.4,.73,C.dark);
   box(s*18.4,.94,a,.1,.26,.55,C.teal,0,.75);box(a,.94,s*18.4,.55,.26,.1,C.teal,0,.75);
  }
 }
 for(const c of crates){const [x,z]=c;box(x,.16,z,1.5,.30,1.5,C.dark);box(x,.32,z,1.30,.08,1.30,C.steel);box(x,.38,z,1.05,.045,.1,C.blue,0,.5);}
 for(const tower of towers){const {x,z,h,w,d,lit}=tower;box(x,h/2,z,w,h,d,C.dark);box(x,h+.15,z,w*.67,.3,d*.67,C.steel);box(x,h*.68,z+d/2+.012,w*.54,.075,.035,lit,0,.42);box(x+w/2+.012,h*.32,z,.035,h*.33,.10,lit,0,.2);}
 // Central reactor plate and luminous objective marker.
 disk(0,.023,0,6.5,.035,6.5,C.grid);
 disk(0,.047,0,5.4,.02,5.4,C.dark);
 disk(0,.063,0,4.98,.02,4.98,C.steel);
 disk(0,.079,0,4.80,.02,4.8,C.floor);
 for(let a=0;a<8;a++){let r=a*TAU/8;box(Math.sin(r)*2.74,.091,Math.cos(r)*2.74,.18,.035,.61,C.teal,r,.85)}
}
function playerMove(){let x=joy.x,z=joy.z;if(keys.has('a')||keys.has('arrowleft'))x--;if(keys.has('d')||keys.has('arrowright'))x++;if(keys.has('w')||keys.has('arrowup'))z--;if(keys.has('s')||keys.has('arrowdown'))z++;let m=len(x,z);if(m>1){x/=m;z/=m}return{x,z,m:Math.min(m,1)}}
function nearest(){let target=null,d=Infinity;for(const e of enemies){const n=len(e.x-player.x,e.z-player.z);if(n<d){d=n;target=e}}return{target,d}}
function burst(x,z,color,count=10,y=.9){for(let i=0;i<count;i++){const a=rand(0,TAU),v=rand(2,7);particles.push({x,z,y,vx:Math.sin(a)*v,vz:Math.cos(a)*v,vy:rand(.5,4),life:rand(.22,.55),color,size:rand(.08,.19)})}}
function beginWave(n){
 wave=n;planned=waveSizes[n-1];spawnLeft=planned;spawnTimer=.20;nextWave=0;player.hp=Math.min(100,player.hp+(n>1?15:0));
 announce('HOSTILES INBOUND',n===5?'FINAL WAVE':'WAVE '+String(n).padStart(2,'0'),2.1);
 sound(300+n*75,.35,'triangle',.085,1.65);updateHUD();
}
function start(){
 Object.assign(player,{x:0,z:5,hp:100,yaw:Math.PI,dash:0,inv:0,fire:0,boost:0,kills:0});
 enemies=[];bullets=[];enemyBolts=[];particles=[];pickups=[];score=0;clock=0;camX=0;camZ=5;shake=0;damageTimer=0;
 resetInputs();state='playing';closeDialog();show('menu',false);show('hud',true);show('controls',true);beginWave(1);$('damage').style.opacity=0;
}
function pauseGame(){
 if(state!=='playing')return;state='paused';resetInputs();show('controls',false);
 dialog('OPERATION CIRCUIT ZERO','PAUSED','<p>Mission suspended. Your current wave and score are preserved.</p>',[
 ['RESUME',()=>{closeDialog();state='playing';show('controls',true)},true],['RESTART MISSION',start,false],['MAIN MENU',menu,false]]);
}
function menu(){state='menu';resetInputs();closeDialog();show('menu',true);show('hud',false);show('controls',false);show('announcement',false);$('best').textContent=fmt(best);$('damage').style.opacity=0}
function finish(win){
 state=win?'won':'lost';resetInputs();show('controls',false);show('announcement',false);show('hud',false);$('damage').style.opacity=0;
 if(score>best){best=score;save.set('ns-best',best);$('best').textContent=fmt(best)}
 sound(win?650:115,.7,'triangle',.10,win?1.85:.4);
 dialog(win?'GRID RESTORED':'SIGNAL LOST',win?'MISSION COMPLETE':'MISSION FAILED',
 '<p>'+(win?'All five waves cleared. The sector is secure.':'Your armor was depleted. Try a different movement and dash strategy.')+'</p><div class="stat-grid"><div><small>SCORE</small><b>'+score+'</b></div><div><small>DESTROYED</small><b>'+player.kills+'</b></div><div><small>WAVE</small><b>'+wave+'/5</b></div><div><small>PERSONAL BEST</small><b>'+best+'</b></div></div>',
 [['PLAY AGAIN',start,true],['MAIN MENU',menu,false]]);
}
function announce(s,b,d){$('announce-small').textContent=s;$('announce-big').textContent=b;announceTimer=d;show('announcement',true)}
function spawn(){
 const kind=wave===5&&spawnLeft===1?'boss':wave>=3&&spawnLeft%4===0?'brute':wave>=2&&spawnLeft%3===0?'shooter':'runner';
 let angle=rand(0,TAU),x=Math.sin(angle)*16,z=Math.cos(angle)*16;
 for(let i=0;i<5&&len(x-player.x,z-player.z)<9;i++){angle+=1.4;x=Math.sin(angle)*16;z=Math.cos(angle)*16}
 const hp=kind==='boss'?350:kind==='brute'?110:kind==='shooter'?64:46;
 enemies.push({x,z,hp,maxHp:hp,kind,yaw:0,shot:rand(.9,2),atk:0,hit:0,phase:rand(0,6)});
 burst(x,z,kind==='boss'?C.purple:C.red,8);spawnLeft--;spawnTimer=Math.max(.30,.95-wave*.10);
}
function damage(n){
 if(player.inv>0||state!=='playing')return;
 player.hp=Math.max(0,player.hp-n);player.inv=.42;damageTimer=.20;shake=.16;sound(92,.17,'sawtooth',.075,.55);
 if(!player.hp)finish(false);
}
function defeat(e,index){
 const value=e.kind==='boss'?1000:e.kind==='brute'?220:e.kind==='shooter'?160:100;
 score+=value;player.kills++;burst(e.x,e.z,e.kind==='boss'?C.purple:C.red,e.kind==='boss'?30:13);sound(180,.22,'triangle',.07,.35);
 if(e.kind==='boss'||player.kills%4===0||Math.random()<.15)pickups.push({x:e.x,z:e.z,type:player.hp<78?'armor':'energy',life:12,phase:rand(0,TAU)});
 enemies.splice(index,1);
}
function fire(){
 let {target,d}=nearest();if(target&&d<19)player.yaw=Math.atan2(target.x-player.x,target.z-player.z);
 const a=player.yaw;bullets.push({x:player.x+Math.sin(a)*.95,z:player.z+Math.cos(a)*.95,y:1.20,vx:Math.sin(a)*26,vz:Math.cos(a)*26,life:.8,yaw:a,damage:player.boost>0?27:21});
 player.fire=.175;sound(player.boost>0?560:455,.075,'triangle',.032,.44);
}
function updateHUD(){
 $('health-value').textContent=Math.ceil(player.hp);$('health-bar').style.width=player.hp+'%';$('health-bar').style.background=player.hp<30?'#ff5365':'linear-gradient(90deg,#14aeab,#70ffdf)';
 $('wave-display').textContent='WAVE '+String(wave).padStart(2,'0')+' / 05';$('enemy-display').textContent=(enemies.length+spawnLeft)+' HOSTILES';$('score').textContent=fmt(score);
 $('dash-state').textContent=player.dash>0?player.dash.toFixed(1)+'s':'READY';$('dash').classList.toggle('cooling',player.dash>0);
}
function update(dt){
 clock+=dt;player.fire=Math.max(0,player.fire-dt);player.inv=Math.max(0,player.inv-dt);player.dash=Math.max(0,player.dash-dt);player.boost=Math.max(0,player.boost-dt);shake=Math.max(0,shake-dt);damageTimer=Math.max(0,damageTimer-dt);$('damage').style.opacity=damageTimer>0?damageTimer*3:0;
 if(announceTimer>0){announceTimer-=dt;if(announceTimer<=0)show('announcement',false)}
 const m=playerMove(),shooting=fireHeld||keys.has(' ');let speed=5.6;
 if(dashPressed&&player.dash<=0){
  const a=m.m>.01?Math.atan2(m.x,m.z):player.yaw;
  player.x=clamp(player.x+Math.sin(a)*4.1,-17.5,17.5);player.z=clamp(player.z+Math.cos(a)*4.1,-17.5,17.5);player.dash=3;player.inv=.43;burst(player.x,player.z,C.teal,12,.3);sound(820,.16,'sine',.08,.2);
 }
 dashPressed=false;player.x=clamp(player.x+m.x*speed*dt,-17.5,17.5);player.z=clamp(player.z+m.z*speed*dt,-17.5,17.5);
 if(m.m>.04&&!shooting)player.yaw=Math.atan2(m.x,m.z);
 if(shooting&&player.fire<=0)fire();
 if(spawnLeft>0){spawnTimer-=dt;if(spawnTimer<=0)spawn()}
 for(const e of enemies){
  e.hit=Math.max(0,e.hit-dt);e.shot-=dt;e.atk=Math.max(0,e.atk-dt);
  const dx=player.x-e.x,dz=player.z-e.z,d=len(dx,dz)||.001;
  e.yaw=Math.atan2(dx,dz);
  let speed=e.kind==='boss'?1.8:e.kind==='brute'?2.05:e.kind==='shooter'?1.95:2.65+wave*.12;
  let dir=e.kind==='shooter'&&d<7?(d<4?-1:0):d>(e.kind==='boss'?1.8:1.15)?1:0;
  // Gentle separation keeps enemies individually readable and prevents a single stack.
  let sx=0,sz=0;for(const other of enemies){if(other===e)continue;let x=e.x-other.x,z=e.z-other.z,l=len(x,z);if(l>.001&&l<1.25){sx+=x/l*(1.25-l)*2;sz+=z/l*(1.25-l)*2}}
  e.x=clamp(e.x+(dx/d*speed*dir+sx)*dt,-17.6,17.6);e.z=clamp(e.z+(dz/d*speed*dir+sz)*dt,-17.6,17.6);
  if(d<(e.kind==='boss'?2.25:1.23)&&e.atk<=0){damage(e.kind==='boss'?19:e.kind==='brute'?14:9);e.atk=.75;if(state!=='playing')return}
  if((e.kind==='shooter'||e.kind==='boss')&&d<16&&e.shot<=0){
   const count=e.kind==='boss'?3:1, a=e.yaw;
   for(let j=0;j<count;j++){let ang=a+(j-(count-1)/2)*.17;enemyBolts.push({x:e.x+Math.sin(ang),z:e.z+Math.cos(ang),vx:Math.sin(ang)*7.8,vz:Math.cos(ang)*7.8,life:2.6,yaw:ang,damage:e.kind==='boss'?13:9})}
   e.shot=e.kind==='boss'?1.3:2.0;sound(200,.10,'sine',.026,.3);
  }
 }
 for(let i=bullets.length-1;i>=0;i--){
  const b=bullets[i],ox=b.x,oz=b.z;b.x+=b.vx*dt;b.z+=b.vz*dt;b.life-=dt;let hit=false;
  for(let j=enemies.length-1;j>=0;j--){
   const e=enemies[j],vx=b.x-ox,vz=b.z-oz,den=vx*vx+vz*vz,t=clamp(((e.x-ox)*vx+(e.z-oz)*vz)/(den||1),0,1);
   if(len(e.x-(ox+vx*t),e.z-(oz+vz*t))<(e.kind==='boss'?1.15:.85)){
    e.hp-=b.damage;e.hit=.12;hit=true;burst(b.x,b.z,C.amber,3,1.15);if(e.hp<=0)defeat(e,j);break;
   }
  }
  if(hit||b.life<=0||Math.abs(b.x)>19||Math.abs(b.z)>19)bullets.splice(i,1);
 }
 for(let i=enemyBolts.length-1;i>=0;i--){
  let b=enemyBolts[i];b.x+=b.vx*dt;b.z+=b.vz*dt;b.life-=dt;if(len(b.x-player.x,b.z-player.z)<.67){damage(b.damage);enemyBolts.splice(i,1);if(state!=='playing')return}else if(b.life<=0||Math.abs(b.x)>20||Math.abs(b.z)>20)enemyBolts.splice(i,1)
 }
 for(let i=pickups.length-1;i>=0;i--){
  const p=pickups[i];p.life-=dt;if(len(p.x-player.x,p.z-player.z)<1.25){if(p.type==='armor')player.hp=Math.min(100,player.hp+24);else{player.boost=7;score+=60}burst(p.x,p.z,C.teal,8);sound(880,.18,'sine',.08,1.6);pickups.splice(i,1)}else if(p.life<=0)pickups.splice(i,1)
 }
 for(let i=particles.length-1;i>=0;i--){let p=particles[i];p.x+=p.vx*dt;p.z+=p.vz*dt;p.vy-=8*dt;p.y=Math.max(.05,p.y+p.vy*dt);p.life-=dt;if(p.life<=0)particles.splice(i,1)}
 if(!spawnLeft&&!enemies.length){
  if(!nextWave){nextWave=2.7;score+=wave*150;enemyBolts=[];announce('SECTOR CLEAR',wave===5?'GRID RESTORED':'WAVE CLEAR',2.4);sound(520,.36,'triangle',.065,1.65)}
  else{nextWave-=dt;if(nextWave<=0){if(wave===5){finish(true);return}beginWave(wave+1)}}
 }
 const blend=1-Math.exp(-dt*6);camX+=(player.x-camX)*blend;camZ+=(player.z-camZ)*blend;updateHUD();
}
function render(t){
 if(!renderer)return;
 let menuMode=state==='menu',wide=canvas.clientWidth>=canvas.clientHeight,aspect=canvas.clientWidth/Math.max(canvas.clientHeight,1),eye,at;
 if(menuMode){
  const sway=Math.sin(t*.23)*1.8;
  eye=wide?[13+sway,10.5,18]:[9+sway,12,20];at=wide?[-4,1,-2]:[0,0,-2];
 }else{
  const dist=wide?12.8:16.9, height=wide?16.5:21.5, jitter=shake>0?Math.sin(t*85)*shake*.9:0;
  eye=[camX+jitter,height,camZ+dist];at=[camX,0,camZ-2.4];
 }
 renderer.begin(eye,at);scenery(t);
 if(menuMode){
  drawPlayer({x:4,z:3,yaw:Math.PI*.88,inv:1,fire:Math.sin(t*3)>.7?.2:0},t,false);
  for(let i=0;i<6;i++){const e={x:-5+i*2.5,z:-6+(i%2)*2.4,kind:i===3?'boss':i%3===0?'shooter':'runner',phase:i,yaw:.3+i*.17,hp:100,maxHp:100,hit:0};drawEnemy(e,t)}
  for(let i=0;i<5;i++)box(4+Math.sin(t*1.1+i*1.6)*3.2,.5+Math.sin(t*2+i)*.3,-2+Math.cos(t*1.1+i*1.6)*4,.15,.15,.15,C.teal,t,.9);
 }else{
  for(const p of pickups){const color=p.type==='armor'?C.teal:C.amber;disk(p.x,.07,p.z,.95,.03,.95,color,0,.7);hex(p.x,.62+Math.sin(t*4+p.phase)*.18,p.z,.51,.65,.51,color,t*1.7,1);box(p.x,.67+Math.sin(t*4+p.phase)*.18,p.z,.70,.14,.20,C.white,t*1.7,.6)}
  drawPlayer(player,t,playerMove().m>.05&&state==='playing');for(const e of enemies)drawEnemy(e,t);
  for(const b of bullets)box(b.x,b.y,b.z,.13,.13,.76,C.teal,b.yaw,1.3);
  for(const b of enemyBolts)hex(b.x,.95,b.z,.30,.25,.30,C.red,b.yaw,1.3);
  for(const p of particles)box(p.x,p.y,p.z,p.size,p.size,p.size,p.color,t*6,1);
 }
 renderer.end?.();
}
function loop(time){
 let dt=Math.min(.20,(time-lastFrame)/1000||.016);lastFrame=time;
 while(state==='playing'&&dt>0){const step=Math.min(.033,dt);update(step);dt-=step;}
 render(time/1000);requestAnimationFrame(loop)
}
function resetInputs(){keys.clear();joy={x:0,z:0,id:null};$('stick').style.transform='translate(0,0)';fireHeld=false;firePointer=null;dashPressed=false;$('fire').classList.remove('active')}
function joyMove(e){
 const r=$('joystick').getBoundingClientRect(),max=r.width*.30;let x=e.clientX-(r.left+r.width/2),z=e.clientY-(r.top+r.height/2),d=len(x,z);
 if(d>max){x=x/d*max;z=z/d*max}joy.x=x/max;joy.z=z/max;$('stick').style.transform='translate('+x+'px,'+z+'px)';
}
$('joystick').addEventListener('pointerdown',e=>{if(state!=='playing'||joy.id!==null)return;e.preventDefault();joy.id=e.pointerId;$('joystick').setPointerCapture(e.pointerId);joyMove(e)});
$('joystick').addEventListener('pointermove',e=>{if(e.pointerId===joy.id){e.preventDefault();joyMove(e)}});
for(const evt of ['pointerup','pointercancel','lostpointercapture'])$('joystick').addEventListener(evt,e=>{if(e.pointerId===joy.id){joy={x:0,z:0,id:null};$('stick').style.transform='translate(0,0)'}});
$('fire').addEventListener('pointerdown',e=>{if(state!=='playing'||firePointer!==null)return;e.preventDefault();firePointer=e.pointerId;$('fire').setPointerCapture(e.pointerId);fireHeld=true;$('fire').classList.add('active')});
for(const evt of ['pointerup','pointercancel','lostpointercapture'])$('fire').addEventListener(evt,e=>{if(e.pointerId===firePointer){firePointer=null;fireHeld=false;$('fire').classList.remove('active')}});
$('dash').addEventListener('pointerdown',e=>{e.preventDefault();if(state==='playing')dashPressed=true});
window.addEventListener('keydown',e=>{
 const k=e.key.toLowerCase();if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();
 if(k==='escape'){if(state==='playing')pauseGame();else if(state==='paused'){state='playing';closeDialog();show('controls',true)}return}
 if(state!=='playing')return;keys.add(k);if(k==='shift'&&!e.repeat)dashPressed=true;
});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
window.addEventListener('blur',()=>{resetInputs();if(state==='playing')pauseGame()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='playing')pauseGame()});
$('start').onclick=start;$('pause').onclick=pauseGame;
if(renderer)requestAnimationFrame(loop);
})();
