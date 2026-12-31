'use strict';
const crypto=require('node:crypto'),S=require('./recovery.cjs');
const {err}=S;
function createMultiplayer(games,cards,classic,pool){
 const rooms=new Map(),code=()=>Array.from(crypto.randomBytes(6),b=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b%32]).join('');
 function info(r,seat,extra={}){const now=Date.now();return {room:r.code,game:r.game,seat,host:r.host,matchId:r.matchId,rounds:r.m.rounds,finished:!!r.finishedAt,completed:r.completed||[],...r.game==='snake'?{snakeConfig:{dual:r.m.dual,ranking:r.m.ranking,boardSeed:r.m.boardSeed}}:{},players:r.players.map(p=>S.publicPlayer(p,now)),view:r.m.st?games[r.game].matchView(r.m,seat):null,...extra}}
 function finish(r){if(r.m.st&&r.m.st.winner!==null&&r.m.round===r.m.rounds&&!r.finishedAt){r.finishedAt=Date.now();const views=r.players.map((p,i)=>p&&!p.bot?games[r.game].matchView(r.m,i):null);r.completed=[...(r.completed||[]).slice(-4),{matchId:r.matchId,at:r.finishedAt,players:r.players.map(p=>p?.name),results:views.map(v=>v?{winner:v.winner,winning:v.winning,wins:v.wins,totals:v.totals,points:v.points,ranks:v.ranks,score:v.score,history:v.history}:null)}]}}
 function schedule(r){
  const s=r.m.st,p=r.players[s?.turn];
  const go=rooms.get(r.code)===r&&r.players.some(x=>S.connected(x))&&s&&s.winner===null&&(p?.bot||p?.temporaryBot);
  if(!go){clearTimeout(r.timer);r.timer=null;return}
  if(r.timer)return;
  r.timer=setTimeout(()=>{r.timer=null;S.maintain(r);if(rooms.get(r.code)!==r||r.m.st!==s||s.winner!==null||!r.players.some(x=>S.connected(x))||!(r.players[s.turn]?.bot||r.players[s.turn]?.temporaryBot))return;
   try{let turn=s.turn;const move=r.game==='pool'?pool.botMove(s,turn,r.m.difficulty):games[r.game].botMove(s,turn);if(games[r.game].playMatch(r.m,turn,move)){finish(r);schedule(r)}}catch(e){console.error('Bot action failed',r.game,e.message)}
  },r.game==='pool'?4200:2400);r.timer.unref();
 }
 function prune(){const now=Date.now();for(const [k,r] of rooms){S.maintain(r,now);if(r.completed)r.completed=r.completed.filter(x=>now-x.at<S.RESULTS);if(S.expired(r,now)||!r.players.some(S.isHuman)){clearTimeout(r.timer);rooms.delete(k)}else schedule(r)}}
 const timer=setInterval(prune,1000);timer.unref();
 async function read(req){let s='';for await(const b of req){s+=b;if(s.length>8192)throw err(413,'Request too large.')}try{let b=JSON.parse(s||'{}');if(!b||typeof b!=='object'||Array.isArray(b))throw Error();return b}catch{throw err(400,'Invalid JSON.')}}
 function create(b,controller){
  if(rooms.size>=500)throw err(503,'Server is at capacity.');
  if(!['uno','ludo','carrom'].includes(b.game)&&(!Number.isInteger(b.rounds)||b.rounds<1||b.rounds>20))throw err(400,'Choose 1–20 rounds.');
  const g=b.game==='chess'?'chess':Object.hasOwn(cards.defs,b.game)?b.game:Object.hasOwn(classic.names,b.game)?b.game:b.game==='pool'?'pool':b.game==='carrom'?'carrom':b.game==='ludo'?'ludo':b.game==='uno'?'uno':b.game==='call'?'call':'heart';
  const n=g==='chess'?2:Object.hasOwn(cards.defs,g)?Number(b.count):g==='snake'?Number(b.count):['ttt','connect','dots','pool'].includes(g)?2:['uno','ludo','carrom'].includes(g)?Number(b.count):4;
  if(Object.hasOwn(cards.defs,g)&&(g==='solitaire'||!cards.defs[g].counts.includes(n)))throw err(400,'Invalid player count for this card game.');
  if(g==='snake'&&(!Number.isInteger(n)||n<2||n>4))throw err(400,'Choose 2–4 players.');
  if(g==='pool'&&(!Number.isInteger(b.rounds)||b.rounds<1||b.rounds>9))throw err(400,'Choose 1–9 pool racks.');
  if(!Number.isInteger(n)||n<2||n>(['ludo','carrom'].includes(g)?4:10)||(g==='carrom'&&n!==2&&n!==4))throw err(400,'Invalid player count for this game.');
  let c;do{c=code()}while(rooms.has(c));const h=S.human(b.name,controller);
  const r={code:c,players:[h.p,...Array(n-1).fill(null)],host:0,game:g,m:games[g].match(['uno','ludo','carrom'].includes(g)?1:b.rounds,n,!!b.ranking,!!b.dual,['easy','medium','hard'].includes(b.difficulty)?b.difficulty:'medium',g==='snake'?b.boardSeed:0),matchId:S.secret(),inactiveSince:null,finishedAt:null,receipts:new Map()};
  rooms.set(c,r);return info(r,0,h.credentials)
 }
 async function handle(req,p){
  const b=req.method==='POST'?await read(req):{},controller=S.controller(req.headers['x-game-controller']);const now=Date.now();
  prune();
  if(req.method==='POST'&&p.length===2)return [201,create(b,controller)];
  const r=rooms.get(p[2]);if(!r)throw err(404,'Room not found or expired.');const action=p[3];if(p.length>4)throw err(404,'Unknown action.');
  const token=(req.headers.authorization||'').replace(/^Bearer /,'');
  if(req.method==='POST'&&action==='join'){
   if(b.game&&b.game!==r.game)throw err(409,'This room belongs to another game.');
   const seat=r.players.findIndex(x=>!x);if(seat<0||r.m.st)throw err(409,'Room full or match already started. Resume your saved seat or use your private recovery code.');
   const h=S.human(b.name,controller);r.players[seat]=h.p;S.maintain(r);return [200,info(r,seat,h.credentials)]
  }
  if(req.method==='POST'&&action==='recover'){
   S.rateLimit('room:'+r.code);const seat=r.players.findIndex(x=>S.isHuman(x)&&S.matches(b.recoveryCode,x.recoveryHash));
   if(seat<0)throw err(401,'Invalid recovery code.');const h=r.players[seat],credentials=S.credentials(h);S.touch(h,controller,now);S.maintain(r);schedule(r);return [200,info(r,seat,credentials)]
  }
  const seat=S.authorize(r,token),h=r.players[seat];
  if(req.method==='GET'&&action==='status')return [200,{room:r.code,game:r.game,seat,name:h.name,finished:!!r.finishedAt,round:r.m.round,rounds:r.m.rounds,status:S.status(h),completed:r.completed||[]}];
  if(req.method==='POST'&&action==='resume'){S.touch(h,controller,now);S.maintain(r);schedule(r);return [200,info(r,seat)]}
  if(h.controller!==controller)throw err(409,'This seat is active in another tab or device. Resume explicitly to take control.');
  if(req.method==='GET'&&!action){S.touch(h,controller,now);S.maintain(r);schedule(r);return [200,info(r,seat)]}
  if(req.method!=='POST')throw err(405,'Method not allowed.');
  if(h.awayAt!=null||h.temporaryBot)throw err(409,'Resume your seat before playing.');
  S.touch(h,controller,now);S.maintain(r);
  const host=seat===r.host;
  // Older clients without a controller still get revision checks. New clients also bind actions to a match and idempotency key.
  const id=b.actionId;
  if(controller&&(!id||typeof id!=='string'||!/^[a-zA-Z0-9_-]{16,80}$/.test(id)))throw err(400,'Missing action identifier.');
  const receiptKey=id?seat+':'+id:null;if(receiptKey&&r.receipts.has(receiptKey))return [200,info(r,seat)];
  if(controller&&b.matchId!==r.matchId)throw err(409,'Game changed; synchronize before playing.');
  if(action==='shuffle-board'){if(r.game!=='snake'||!host||r.m.st)throw err(409,'Only the host can shuffle before starting.');r.m.boardSeed=crypto.randomInt(1,4294967296)}
  else if(action==='add-bot'||action==='remove-bot'){
   if(!host||r.m.st||!Number.isInteger(b.seat)||b.seat<0||b.seat>=r.players.length||b.seat===seat)throw err(409,'Only the host can manage bots in the lobby.');
   if(action==='add-bot'){if(r.players[b.seat])throw err(409,'Seat is occupied.');r.players[b.seat]={name:'Bot '+(b.seat+1),bot:true}}else{if(!r.players[b.seat]?.bot)throw err(409,'Not a bot seat.');r.players[b.seat]=null}
  }
  else if(action==='takeover'){
   const target=r.players[b.seat];if(!host||!r.m.st||r.m.st.winner!==null||!Number.isInteger(b.seat)||!S.eligible(target,now))throw err(409,'Only the host may enable a bot for a disconnected player after the waiting period.');target.temporaryBot=true;
  }
  else if(action==='start'){
   if(!host||r.m.st)throw err(409,'Only the host can start.');
   if(r.game==='uno'&&r.players.filter(Boolean).length>=2){const hostPlayer=r.players[r.host];r.players=r.players.filter(Boolean);r.host=r.players.indexOf(hostPlayer);r.m.n=r.players.length}
   if(r.players.some(x=>!x)||!games[r.game].nextRound(r.m))throw err(409,'Only the host can start a full room.');
  }
  else if(action==='next'){
   if(!host||!r.m.st||r.m.st.winner===null)throw err(409,'Only the host can advance a finished round.');
   if(r.m.round===r.m.rounds){r.m=games[r.game].match(r.m.rounds,r.players.length,r.m.ranking,r.m.dual,r.m.difficulty,r.m.boardSeed);r.matchId=S.secret();r.finishedAt=null}
   if(!games[r.game].nextRound(r.m))throw err(409,'Cannot advance.');
  }
  else if(action==='move'){const s=r.m.st;if(!s||b.round!==r.m.round||b.rev!==s.rev||!(b.move===null||typeof b.move==='string')||!games[r.game].playMatch(r.m,seat,b.move))throw err(409,'Invalid or stale move.');finish(r)}
  else if(action==='away'){S.away(h,now);S.maintain(r);schedule(r);return [200,{ok:true}]}
  else if(action==='leave'){
   if(r.m.st){r.players[seat]={name:h.name,bot:true};}else{r.players[seat]=null}
   if(!r.players.some(S.isHuman)){clearTimeout(r.timer);rooms.delete(r.code)}else{S.maintain(r);schedule(r)}return [200,{ok:true}]
  }
  else throw err(404,'Unknown action.');
  if(receiptKey){r.receipts.set(receiptKey,true);if(r.receipts.size>512)r.receipts.delete(r.receipts.keys().next().value)}
  S.maintain(r);schedule(r);return [200,info(r,r.players.indexOf(h))]
 }
 return {handle,rooms,close(){clearInterval(timer);for(const r of rooms.values())clearTimeout(r.timer)}}
}
module.exports=createMultiplayer;
