'use strict';
const crypto=require('node:crypto');
const envMs=(key,fallback)=>process.env.NODE_ENV==='test'&&Number(process.env[key])>0?Number(process.env[key]):fallback;
const DEAD=envMs('GC_DEAD_MS',20000), WAIT=envMs('GC_WAIT_MS',60000), TTL=envMs('GC_TTL_MS',24*3600000), RESULTS=envMs('GC_RESULTS_MS',7*24*3600000);
const secret=()=>crypto.randomBytes(32).toString('base64url');
const hash=value=>crypto.createHash('sha256').update(String(value)).digest('hex');
const matches=(value,digest)=>typeof value==='string'&&value.length<=128&&!!digest&&crypto.timingSafeEqual(Buffer.from(hash(value),'hex'),Buffer.from(digest,'hex'));
const err=(status,message)=>Object.assign(Error(message),{status});
function credentials(p){const token=secret(),recoveryCode=secret();p.tokenHash=hash(token);p.recoveryHash=hash(recoveryCode);return {token,recoveryCode}}
function human(name,controller='',now=Date.now()){let p={name:String(name||'Player').trim().slice(0,24)||'Player',controller,lastSeen:now,awayAt:null,temporaryBot:false};return {p,credentials:credentials(p)}}
function isHuman(p){return !!p&&!p.bot}
function disconnectedAt(p,now=Date.now()){if(!isHuman(p))return null;if(p.awayAt!==null&&p.awayAt!==undefined)return p.awayAt;return now-p.lastSeen>=DEAD?p.lastSeen+DEAD:null}
function connected(p,now=Date.now()){return isHuman(p)&&disconnectedAt(p,now)===null}
function eligible(p,now=Date.now()){const at=disconnectedAt(p,now);return at!==null&&now-at>=WAIT}
function status(p,now=Date.now()){if(!p)return null;if(p.bot)return 'bot';if(p.temporaryBot)return 'temporary bot';if(connected(p,now))return 'connected';return eligible(p,now)?'disconnected':'reconnecting'}
function touch(p,controller,now=Date.now()){p.controller=controller;p.lastSeen=now;p.awayAt=null;p.temporaryBot=false}
function away(p,now=Date.now()){p.awayAt=now;p.controller=null}
function maintain(r,now=Date.now()){
 const live=r.players.some(p=>connected(p,now));
 if(live){r.inactiveSince=null;const h=r.players[r.host];if(!isHuman(h)||eligible(h,now)){let i=r.players.findIndex(p=>connected(p,now));if(i>=0)r.host=i}}
 else if(r.inactiveSince==null){let dates=r.players.filter(isHuman).map(p=>disconnectedAt(p,now)).filter(x=>x!==null);r.inactiveSince=dates.length?Math.max(...dates):now}
 return live;
}
function expired(r,now=Date.now()){return r.finishedAt?now-r.finishedAt>=RESULTS:r.inactiveSince!=null&&now-r.inactiveSince>=TTL}
function publicPlayer(p,now=Date.now()){return p?{name:p.name,bot:!!p.bot,connected:connected(p,now),status:status(p,now),temporaryBot:!!p.temporaryBot,canTakeover:eligible(p,now)&&!p.temporaryBot}:null}
function controller(value){if(value===undefined||value==='')return '';if(typeof value!=='string'||!/^[a-zA-Z0-9_-]{16,80}$/.test(value))throw err(400,'Invalid device connection.');return value}
function authorize(r,token){const seat=r.players.findIndex(p=>isHuman(p)&&matches(token,p.tokenHash));if(seat<0)throw err(401,'Your seat session is invalid or has been transferred.');return seat}
// Bound recovery guesses per room, including requests from distributed IPs. No credentials are logged.
const attempts=new Map();
function rateLimit(key,now=Date.now()){let a=attempts.get(key);if(!a||now>=a.until){a={count:0,until:now+300000};attempts.set(key,a)}if(++a.count>15)throw err(429,'Too many recovery attempts. Try again in five minutes.');if(attempts.size>1000)for(const [k,v] of attempts)if(v.until<=now)attempts.delete(k)}
module.exports={DEAD,WAIT,TTL,RESULTS,secret,hash,matches,err,credentials,human,isHuman,connected,eligible,status,touch,away,maintain,expired,publicPlayer,controller,authorize,rateLimit};
