(function(root,factory){const api=factory(typeof module==='object'?require('./card-common.cjs'):root.ClubCardCommon);if(typeof module==='object')module.exports=api;else root.ClubMelds=api})(typeof globalThis!=='undefined'?globalThis:this,C=>{
'use strict';
const {printed,crank,csuit,sort,shuffle,take,log,pick,popcount}=C;
const wild=(c,r)=>printed(c)||r>0&&crank(c)===r;
const cost=(c,r)=>wild(c,r)?0:Math.min(10,crank(c));
// Classify a subset without relying on card ordering or treating duplicate suit/rank cards as valid naturals.
function classify(cards,r=0,aceHigh=true){
 let n=cards.length;if(n<3)return 0;
 let natural=cards.filter(c=>!wild(c,r)),w=n-natural.length,flags=0;
 function run(a){if(a.some(printed)||new Set(a.map(csuit)).size>1)return false;for(let high of aceHigh?[false,true]:[false]){let ranks=a.map(c=>high&&crank(c)===1?14:crank(c));if(new Set(ranks).size!==ranks.length)continue;let lo=high?2:1,hi=high?14:13;if(n<=hi-lo+1&&(!ranks.length||Math.max(...ranks)-Math.min(...ranks)<n&&Math.max(lo,Math.max(...ranks)-n+1)<=Math.min(Math.min(...ranks),hi-n+1)))return true}return false}
 if(n<=13&&natural.length>=1&&run(natural))flags|=1;
 if(!cards.some(printed)&&n<=13&&run(cards))flags|=3;
 if(n<=4&&natural.length>=1&&new Set(natural.map(crank)).size===1&&new Set(natural.map(csuit)).size===natural.length)flags|=4;
 return flags
}
// A mask solver enumerates candidate melds once, then uses memoized set packing.
// For Rummy track number of runs (capped at two) and pure run, not just covered cards.
function solver(hand,r=0,aceHigh=true){
 let n=hand.length,N=1<<n,all=N-1,weights=new Uint8Array(N),groups=Array.from({length:n},()=>[]),flags=new Uint8Array(N);
 for(let m=1;m<N;m++){let bit=m&-m,i=31-Math.clz32(bit);weights[m]=weights[m^bit]+cost(hand[i],r);if(popcount(m)<3)continue;let cards=[];for(let j=0;j<n;j++)if(m>>j&1)cards.push(hand[j]);let f=classify(cards,r,aceHigh);if(f){flags[m]=f;for(let j=0;j<n;j++)if(m>>j&1)groups[j].push(m)}}
 const memo=new Map(),choice=new Map();
 function dead(m){if(!m)return 0;if(memo.has(m))return memo.get(m);let bit=m&-m,i=31-Math.clz32(bit),best=cost(hand[i],r)+dead(m^bit),selected=0;for(let g of groups[i])if((g&m)===g){let v=dead(m^g);if(v<best){best=v;selected=g;if(!best)break}}memo.set(m,best);choice.set(m,selected);return best}
 function partition(m){let melds=[],unused=[];dead(m);while(m){let bit=m&-m,i=31-Math.clz32(bit),g=choice.get(m)||0;if(!g){unused.push(hand[i]);m^=bit}else{melds.push(hand.filter((_,j)=>g>>j&1));m^=g}}return {melds,unused,deadwood:unused.reduce((a,c)=>a+cost(c,r),0)}}
 const validMemo=new Map(),validChoice=new Map();
 function valid(m,seq=0,pure=false){if(!m)return seq>=2&&pure;let key=m*6+seq*2+ +pure;if(validMemo.has(key))return validMemo.get(key);let i=31-Math.clz32(m&-m);for(let g of groups[i])if((g&m)===g){let f=flags[g];for(let type of (f&2?[2]:f&1?[1]:[]).concat(f&4?[4]:[])){let ns=Math.min(2,seq+(type===4?0:1)),np=pure||type===2;if(valid(m^g,ns,np)){validMemo.set(key,true);validChoice.set(key,{g,ns,np,type});return true}}}validMemo.set(key,false);return false}
 function declaration(m){if(!valid(m))return null;let a=[],seq=0,pure=false;while(m){let q=validChoice.get(m*6+seq*2+ +pure);a.push({kind:q.type===2?'Pure sequence':q.type===1?'Sequence':'Set',cards:hand.filter((_,i)=>q.g>>i&1)});m^=q.g;seq=q.ns;pure=q.np}return a}
 return {all,dead,partition,valid,declaration,groups,weights,flags}
}
// Lay off unmatched cards against an ordinary Gin run or set; explore all legal placements.
function layoff(unused,melds){let best=unused.reduce((a,c)=>a+cost(c,0),0);let seen=new Set();function dfs(u,g){let value=u.reduce((a,c)=>a+cost(c,0),0);best=Math.min(best,value);if(!u.length)return;let k=u.slice().sort((a,b)=>a-b).join(',')+'|'+g.map(h=>h.slice().sort((a,b)=>a-b).join(',')).join(';');if(seen.has(k))return;seen.add(k);for(let i=0;i<u.length;i++)for(let j=0;j<g.length;j++){let c=u[i],h=g[j],newH=h.concat(c);if(classify(newH,0,false)){let a=u.slice();a.splice(i,1);let b=g.slice();b[j]=newH;dfs(a,b)}}}dfs(unused,melds);return best}
// Minimize defender deadwood including all possible own meld packings and layoffs.
function defend(h,knock){let q=solver(h,0,false),best=q.weights[q.all],visited=new Set();function rec(mask,unused){let key=mask+':'+unused;if(visited.has(key))return;visited.add(key);if(!mask){best=Math.min(best,layoff(h.filter((_,i)=>unused>>i&1),knock));return}let bit=mask&-mask,i=31-Math.clz32(bit);rec(mask^bit,unused|bit);for(let g of q.groups[i])if((g&mask)===g)rec(mask^g,unused)}rec(q.all,0);return best}
function start(game,n,round,difficulty,random){let gin=game==='gin',d=shuffle(gin?Array.from({length:52},(_,i)=>i):Array.from({length:108},(_,i)=>i),random),h=gin?10:13,first=(round-1)%n;let hands=Array.from({length:n},()=>sort(d.splice(0,h))),cut=gin?null:d.find(c=>!printed(c)),wildRank=gin?0:crank(cut);if(!gin)take(d,cut);let discard=[d.pop()];
 return {game,n,round,difficulty,hands,stock:d,discard,wildRank,cut,turn:first,phase:'draw',winner:null,winning:[],points:Array(n).fill(0),rev:0,log:[],drawnFrom:null,drawnCard:null,recycles:0,result:null,moves:0}
}
function finish(s,winning,points,result){s.winning=winning;s.winner=winning.length===1?winning[0]:-1;s.points=points;s.result=result;s.phase='done'}
const analysisCache=new WeakMap();function analysis(s,p){let h=s.hands[p],key=p+':'+h.join(','),old=analysisCache.get(s);if(old?.key===key)return {h,q:old.q};let q=solver(h,s.wildRank,s.game!=='gin');analysisCache.set(s,{key,q});return {h,q}}
function options(s,deep=true){if(s.winner!==null)return [];if(s.phase==='draw')return [...(s.stock.length>(s.game==='gin'?2:0)||s.game==='rummy'&&s.discard.length>1&&s.recycles<2?['draw']:[]),...(s.discard.length?['take']:[])];let h=s.hands[s.turn],a=h.filter(c=>!(s.drawnFrom==='take'&&c===s.drawnCard));let result=a.map(c=>'discard:'+c);if(!deep)return result;
 let {q}=analysis(s,s.turn);for(let c of a){let mask=q.all^(1<<h.indexOf(c));if(s.game==='gin'?q.dead(mask)<=10:q.valid(mask))result.push('declare:'+c)}return result
}
function settleExhausted(s){if(s.game==='gin'&&s.stock.length<=2||s.game==='rummy'&&s.stock.length===0&&(s.recycles>=2||s.discard.length<2)||s.moves>=600){finish(s,[],Array(s.n).fill(0),{text:'Stock exhausted. Draw.'});return true}return false}
function play(s,p,m,random=Math.random){if(s.winner!==null||p!==s.turn||typeof m!=='string')return false;
 if(s.phase==='draw'){if(!['draw','take'].includes(m)||!options(s,false).includes(m))return false;if(m==='draw'){if(!s.stock.length){let top=s.discard.pop();s.stock=shuffle(s.discard,random);s.discard=[top];s.recycles++}s.drawnCard=s.stock.pop()}else s.drawnCard=s.discard.pop();s.hands[p].push(s.drawnCard);sort(s.hands[p]);s.drawnFrom=m;s.phase='discard';log(s,'Player '+(p+1)+(m==='take'?' took the discard':' drew from stock'));return true}
 let match=/^(discard|declare):(\d+)$/.exec(m);if(!match)return false;let c=+match[2],h=s.hands[p];if(!h.includes(c)||s.drawnFrom==='take'&&s.drawnCard===c)return false;let declare=match[1]==='declare';
 if(declare){let {q}=analysis(s,p),mask=q.all^(1<<h.indexOf(c));if(s.game==='rummy'){let groups=q.declaration(mask);if(!groups)return false;take(h,c);s.discard.push(c);finish(s,[p],Array.from({length:s.n},(_,i)=>i===p?1:0),{text:'Valid declaration',groups});return true}
 let k=q.partition(mask);if(k.deadwood>10)return false;let opp=1-p,d=k.deadwood===0?solver(s.hands[opp],0,false).dead((1<<10)-1):defend(s.hands[opp],k.melds),w=k.deadwood===0||k.deadwood<d?p:opp,points=[0,0];points[w]=k.deadwood===0?25+d:w===p?d-k.deadwood:25+k.deadwood-d;take(h,c);s.discard.push(c);finish(s,[w],points,{text:k.deadwood===0?'Gin!':w===p?'Successful knock':'Undercut!',groups:k.melds.map(cards=>({kind:'Meld',cards})),deadwood:k.deadwood,opponentDeadwood:d});return true}
 take(h,c);s.discard.push(c);log(s,'Player '+(p+1)+' discarded '+C.label(c));s.phase='draw';s.turn=(p+1)%s.n;s.drawnCard=null;s.drawnFrom=null;s.moves++;settleExhausted(s);return true
}
function affinity(c,h,r){if(wild(c,r))return 100;let score=0;for(let x of h){if(x===c)continue;if(wild(x,r))score+=.2;else if(crank(x)===crank(c)&&csuit(x)!==csuit(c))score+=2;else if(csuit(x)===csuit(c)){let diff=Math.abs(crank(x)-crank(c));if(diff===1||diff===12&&r>0)score+=2.5;else if(diff===2)score+=.7}}return score}
function bot(s,p,random=Math.random){let h=s.hands[p];if(s.phase==='draw'){let top=s.discard.at(-1);return top!==undefined&&affinity(top,h,s.wildRank)>=3?'take':options(s,false).includes('draw')?'draw':'take'}let a=options(s);let d=a.find(x=>x.startsWith('declare:'));if(d)return d;let candidates=a.filter(x=>x.startsWith('discard:')).map(x=>+x.slice(8));if(s.difficulty==='easy')return 'discard:'+pick(candidates,random);let {q}=analysis(s,p);candidates.sort((a,b)=>{let sa=q.dead(q.all^(1<<h.indexOf(a))),sb=q.dead(q.all^(1<<h.indexOf(b)));return sa-sb||affinity(a,h,s.wildRank)-affinity(b,h,s.wildRank)||cost(b,s.wildRank)-cost(a,s.wildRank)});return 'discard:'+candidates[0]}
function view(s,p){return {phase:s.phase,counts:s.hands.map(h=>h.length),hand:s.hands[p].slice(),stockCount:s.stock.length,discard:s.discard.at(-1)??null,wildRank:s.wildRank,cut:s.cut,actions:p===s.turn?options(s):[],result:s.result}}
return {start,options,play,bot,view,solver,classify,defend};
});
