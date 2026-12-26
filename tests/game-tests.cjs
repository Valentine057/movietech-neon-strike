// Run: node tests/game-tests.cjs
// Exercises the actual game logic in an isolated DOM/Canvas stub.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),web=fs.existsSync(path.join(root,'dist'))?'dist':'web';
const elements=new Map(),storage=new Map();
const context2d={createLinearGradient:()=>({addColorStop(){}}),fillRect(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){},stroke(){}};
function el(id){if(!elements.has(id))elements.set(id,{id,style:{},classList:{toggle(){},add(){},remove(){}},textContent:'',innerHTML:'',replaceChildren(){},append(){},addEventListener(){},getContext:kind=>kind==='webgl'?null:context2d,clientWidth:800,clientHeight:600});return elements.get(id)}
const ctx={document:{getElementById:el,createElement:()=>el('button'+Math.random()),addEventListener(){}},window:{addEventListener(){},devicePixelRatio:1},navigator:{},location:{protocol:'file:'},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},requestAnimationFrame(){},setTimeout(){return 1},clearTimeout(){},console,Math};
let code=fs.readFileSync(path.join(root,web,'game.js'),'utf8');
const exportTest=`globalThis.test={start,update,beginWave,spawn,fire,damage,finish,pauseGame,menu,render,player,keys,nearest,defeat,score:()=>score,wave:()=>wave,state:()=>state,enemies:()=>enemies,spawnLeft:()=>spawnLeft,pickups:()=>pickups,setDash:()=>{dashPressed=true},clearWave:()=>{enemies=[];spawnLeft=0},bullets:()=>bullets,enemyBolts:()=>enemyBolts};`;
code=code.replace(/\}\)\(\);\s*$/,exportTest+'})();');
vm.runInNewContext(code,ctx);const g=ctx.test;
let tests=0;
function test(name,fn){fn();tests++;console.log('PASS '+name)}
test('start/reset initializes wave 1, armor and score',()=>{g.start();assert.equal(g.wave(),1);assert.equal(g.state(),'playing');assert.equal(g.player.hp,100);assert.equal(g.score(),0);assert.equal(g.spawnLeft(),5)});
test('3D software renderer renders menu and game without exceptions',()=>{g.render(1);g.menu();g.render(2);g.start()});
test('movement stays inside the arena',()=>{g.keys.add('d');for(let i=0;i<100;i++)g.update(.04);g.keys.clear();assert.ok(g.player.x>0);assert.ok(g.player.x<=17.5)});
test('dash recharges and grants invulnerability',()=>{g.start();const x=g.player.x,z=g.player.z;g.keys.add('d');g.setDash();g.update(.016);g.keys.clear();assert.ok(g.player.x>x+3);assert.ok(g.player.dash>2.9);assert.ok(g.player.inv>0);g.damage(100);assert.equal(g.player.hp,100)});
test('auto-aim, projectile collision and kill score',()=>{g.start();g.spawn();const target=g.enemies()[0];target.x=0;target.z=2;g.keys.add(' ');for(let i=0;i<180&&g.score()===0;i++)g.update(.016);g.keys.clear();assert.ok(g.score()>=100);assert.ok(g.player.kills>0)});
test('all five waves progress and trigger victory',()=>{g.start();for(let w=1;w<=5;w++){assert.equal(g.wave(),w);g.clearWave();g.update(.016);for(let i=0;i<180&&g.state()==='playing'&&g.wave()===w;i++)g.update(.016)}assert.equal(g.state(),'won');assert.equal(g.score(),2250);assert.equal(Number(storage.get('ns-best')),2250)});
test('lethal damage triggers game over, restart works',()=>{g.start();g.damage(100);assert.equal(g.state(),'lost');assert.equal(g.player.hp,0);g.start();assert.equal(g.player.hp,100);assert.equal(g.state(),'playing')});
test('pause and menu transitions',()=>{g.pauseGame();assert.equal(g.state(),'paused');g.menu();assert.equal(g.state(),'menu')});
test('offline manifest references all required local assets',()=>{const m=JSON.parse(fs.readFileSync(path.join(root,web,'manifest.webmanifest')));assert.equal(m.display,'standalone');for(const icon of m.icons){assert.ok(fs.existsSync(path.join(root,web,icon.src)))}const sw=fs.readFileSync(path.join(root,web,'sw.js'),'utf8');for(const filename of ['index.html','style.css','game.js','manifest.webmanifest','icon-192.png','icon-512.png'])assert.ok(sw.includes(filename))});
console.log(tests+' tests passed.');
