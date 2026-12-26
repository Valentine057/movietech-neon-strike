const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),handlers={},stores=new Map();
const scope='https://neon.test/';
function key(input){return new URL(typeof input==='string'?input:input.url,scope).href}
const caches={async open(name){if(!stores.has(name))stores.set(name,new Map());const entries=stores.get(name);return{async addAll(requests){for(const r of requests)entries.set(key(r),{body:key(r),ok:true});},async match(r){return entries.get(key(r));}}},async keys(){return [...stores.keys()]},async delete(n){stores.delete(n)},async match(r){for(const m of stores.values())if(m.has(key(r)))return m.get(key(r))}};
const self={location:{origin:'https://neon.test'},clients:{claim:async()=>{}},skipWaiting:async()=>{},addEventListener(name,fn){handlers[name]=fn}};
class Request {constructor(url,opts){this.url=new URL(url,scope).href;Object.assign(this,opts)}}
const ctx={self,caches,Request,Response:{error:()=>({error:true})},URL,fetch:async()=>{throw Error('offline')}};
vm.runInNewContext(fs.readFileSync(path.join(root,'dist/sw.js'),'utf8'),ctx);
(async()=>{
 let complete;handlers.install({waitUntil(p){complete=p}});await complete;
 const installed=await caches.keys();assert.equal(installed.length,1);assert.equal(stores.get(installed[0]).size,7);
 handlers.activate({waitUntil(p){complete=p}});await complete;
 handlers.fetch({request:{method:'GET',url:scope,mode:'navigate'},respondWith(p){complete=p}});assert.equal((await complete).body,scope+'index.html');
 handlers.fetch({request:{method:'GET',url:scope+'game.js?v=1.0.3',mode:'cors'},respondWith(p){complete=p}});assert.equal((await complete).body,scope+'game.js?v=1.0.3');
 console.log('PASS offline precaching, offline navigation fallback and cached game script');
})().catch(e=>{console.error(e);process.exitCode=1})
