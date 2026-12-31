'use strict';
const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),crypto=require('node:crypto'),{WebSocket}=require('ws');
const port=3217,base='http://127.0.0.1:'+port,delay=ms=>new Promise(r=>setTimeout(r,ms)),uuid=()=>crypto.randomUUID();
let server=spawn(process.execPath,['server.cjs'],{env:{...process.env,PORT:String(port),NODE_ENV:'test',GC_DEAD_MS:'700',GC_WAIT_MS:'700',GC_TTL_MS:'4200',GC_RESULTS_MS:'10000'},stdio:'inherit'});
async function req(room='',action='',s=null,body){let r=await fetch(base+'/api/rooms'+(room?'/'+room:'')+(action?'/'+action:''),{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json','X-Game-Controller':s?.controller||uuid(),...(s?.token?{Authorization:'Bearer '+s.token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});return {status:r.status,data:await r.json()}}
async function ok(...args){let r=await req(...args);assert(r.status<300,JSON.stringify(r));return r.data}
async function room(game,count=4,config={}){let a={controller:uuid()},d=await ok('','',a,{name:'Host',game,count,rounds:1,...config});Object.assign(a,d);let seats=[a];for(let i=1;i<count;i++){let s={controller:uuid()};Object.assign(s,await ok(a.room,'join',s,{name:'Friend '+i,game}));seats.push(s)}await action(a,'start');await Promise.all(seats.map(refresh));return seats}
async function refresh(s){let d=await ok(s.room,'',s);Object.assign(s,d);return d}
async function action(s,a,b={},id=uuid()){let d=await ok(s.room,a,s,{...b,actionId:id,matchId:s.matchId});Object.assign(s,d);return d}
function moveFor(s){let v=s.view;if(s.game==='call')return v.phase==='bid'?'bid:1':require('./callbreak.cjs').options(v,v.hand).map(c=>c.s+c.r)[0];if(s.game==='heart')return v.hand.find(c=>c.s==='♥'&&c.r===6).s+6;if(s.game==='ludo'||s.game==='snake')return 'roll';return null}
async function raceClient(){let ws=new WebSocket('ws://127.0.0.1:'+port+'/race-socket'),queue=[],waiters=[];ws.on('message',m=>{m=JSON.parse(m);let i=waiters.findIndex(w=>w.type===m.type);if(i<0)queue.push(m);else waiters.splice(i,1)[0].resolve(m)});await new Promise((r,j)=>{ws.once('open',r);ws.once('error',j)});return {ws,send:m=>ws.send(JSON.stringify(m)),take:(type)=>{const i=queue.findIndex(m=>m.type===type);if(i>=0)return Promise.resolve(queue.splice(i,1)[0]);return Promise.race([new Promise(resolve=>waiters.push({type,resolve})),delay(5000).then(()=>{throw Error('race timeout '+type)})])}}}
(async()=>{
 try{
  for(let i=0;i<100;i++){try{if((await fetch(base+'/health')).ok)break}catch{}await delay(100)}
  for(let game of ['heart','call']){
   let p=await room(game),a=p[0],target=p[a.view.turn],initial=target.view,token=target.token;
   assert.equal(initial.hand.length,13);assert.equal(initial.hands,undefined);
   let other={...target,controller:uuid()};
   assert.equal((await req(target.room,'',other)).status,409);
   Object.assign(other,await ok(target.room,'resume',other,{}));assert.deepEqual(other.view.hand,initial.hand);assert.equal(other.seat,target.seat);assert.equal((await req(target.room,'',target)).status,409);
   const id=uuid(),move=moveFor(other),body={round:other.view.round,rev:other.view.rev,move,actionId:id,matchId:other.matchId};
   let played=await ok(other.room,'move',other,body),duplicate=await ok(other.room,'move',other,body);assert.equal(played.view.rev,duplicate.view.rev);assert.equal((await req(other.room,'move',other,{...body,actionId:uuid()})).status,409);
   assert.equal((await req(a.room,'join',{controller:uuid()},{name:target.name,game})).status,409);
   let recovered={controller:uuid()};Object.assign(recovered,await ok(other.room,'recover',recovered,{recoveryCode:target.recoveryCode}));assert.equal(recovered.seat,target.seat);assert.deepEqual(recovered.view.hand,played.view.hand);assert.notEqual(recovered.token,token);assert.notEqual(recovered.recoveryCode,target.recoveryCode);assert.equal((await req(target.room,'',other)).status,401);assert.equal((await req(target.room,'recover',{controller:uuid()},{recoveryCode:target.recoveryCode})).status,401);
   console.log('PASS:',game,'refresh, exclusive controller, private hand, stale/duplicate move, cross-device rotation')
  }
  let p=await room('call'),a=p[0],offline=p[1];await action(a,'move',{move:'bid:1',round:a.view.round,rev:a.view.rev});assert.equal(a.view.turn,1);let keep=[p[0],p[2],p[3]],loop=setInterval(()=>Promise.all(keep.map(refresh)).catch(()=>{}),150);
  try{
   assert.equal((await req(a.room,'takeover',a,{seat:1,actionId:uuid(),matchId:a.matchId})).status,409);
   await delay(1600);await refresh(a);assert(a.players[1].canTakeover);await action(a,'takeover',{seat:1});assert(a.players[1].temporaryBot);const beforeBot=a.view.rev;for(let i=0;i<35&&a.view.rev===beforeBot;i++){await delay(150);await refresh(a)}assert(a.view.rev>beforeBot,'Temporary bot actually plays the disconnected seat');assert.equal((await req(a.room,'takeover',p[2],{seat:1,actionId:uuid(),matchId:p[2].matchId})).status,409);
   await refresh(offline);assert(!offline.players[1].temporaryBot);keep.push(offline);
   // Host leaves temporarily; after the window, a connected human controls the room.
   await action(a,'away');keep.splice(keep.indexOf(a),1);await delay(1000);await refresh(p[2]);assert.notEqual(p[2].host,0);let migrated=p[p[2].host];Object.assign(a,await ok(a.room,'resume',{...a,controller:uuid()},{}));assert.equal(a.host,migrated.seat);assert.notEqual(a.host,0);
   // Explicit permanent quit revokes credentials, unlike a temporary departure.
   const old=p[3].token;await action(p[3],'leave');keep.splice(keep.indexOf(p[3]),1);assert.equal((await req(p[3].room,'',{...p[3],token:old})).status,401);await refresh(p[2]);assert(p[2].players[3].bot);
  }finally{clearInterval(loop)}
  console.log('PASS: host-only delayed temporary bot, reclaim, host migration and permanent exit');
  for(const [game,n,config] of [['uno',4],['ludo',2],['carrom',2],['pool',2],['snake',2,{dual:true}],['ttt',2],['connect',2],['dots',2],['chess',2],['hearts',4],['spades',4],['twenty9',4],['rummy',2],['bluff',3],['mindi',4],['rang',4],['gin',2],['bridge',4]]){
   const p=await room(game,n,config),x=p[0];if(game==='ludo'||game==='snake'){const turn=p[x.view.turn];await action(turn,'move',{move:'roll',round:turn.view.round,rev:turn.view.rev});await refresh(x)}
   const before=x.view,s={...x,controller:uuid()},d=await ok(x.room,'resume',s,{});assert.equal(d.seat,0);assert.deepEqual(d.view,before);assert.equal((await req(x.room,'',x)).status,409);
  }
  console.log('PASS: 18 additional multiplayer engines restore authoritative state, including dice and pending coin choice');
  let p2=await room('ttt',2);for(let i of [0,3,1,4,2]){let t=p2[0].view.turn;const s=p2[t];await refresh(s);await action(s,'move',{move:'cell:'+i,round:s.view.round,rev:s.view.rev});await refresh(p2[0])}assert(p2[0].finished);let result=await ok(p2[0].room,'status',p2[0]);assert(result.finished);assert(result.completed.length);
  // An inactive unfinished room expires, and finished results remain recoverable meanwhile.
  let idle=await room('ttt',2);await delay(5200);assert.equal((await req(idle[0].room,'status',idle[0])).status,404);assert.equal((await req(p2[0].room,'status',p2[0])).status,200);
  console.log('PASS: inactive room expiration and separate completed results retention');
  let lone={controller:uuid()};Object.assign(lone,await ok('','',lone,{game:'ttt',rounds:1,count:2,name:'Solo host'}));await action(lone,'add-bot',{seat:1});await action(lone,'start');await action(lone,'move',{move:'cell:0',round:1,rev:lone.view.rev});const rev=lone.view.rev;await action(lone,'away');await delay(2800);const resumed=await ok(lone.room,'resume',lone,{});assert.equal(resumed.view.rev,rev,'No unattended bot action while all humans are away');console.log('PASS: all-human departure suspends pending bot turns');

  {let a=await raceClient(),b=await raceClient(),c;try{a.send({type:'create',name:'Host',track:'coast',laps:1,count:2,bike:0});let host=await a.take('session');await a.take('lobby');b.send({type:'join',name:'Rider',code:host.code,bike:0});let guest=await b.take('session');await b.take('lobby');await a.take('lobby');a.send({type:'start'});await a.take('race');await b.take('race');b.ws.close();await delay(150);let snapshots=[];for(let i=0;i<8;i++)snapshots.push(await a.take('race'));assert(snapshots.some(s=>s.paused));c=await raceClient();c.send({type:'recover',code:host.code,recoveryCode:guest.recoveryCode});let newGuest=await c.take('session');assert.equal(newGuest.id,guest.id);assert.notEqual(newGuest.token,guest.token);assert.equal((await c.take('race')).paused,false);console.log('PASS: WebSocket race paused on disconnect, cross-device recovery and unchanged rider ID')}finally{a.ws.terminate();b.ws.terminate();c?.ws.terminate()}}
 }finally{server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1})
