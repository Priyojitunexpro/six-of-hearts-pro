(function(root,factory){const api=factory(typeof module==='object'?require('./card-common.cjs'):root.ClubCardCommon);if(typeof module==='object')module.exports=api;else root.ClubTricks=api})(typeof globalThis!=='undefined'?globalThis:this,C=>{
'use strict';
const {rank,suit,high,deck,sort,take,next,team,partner,log,pick}=C, games=['twenty9','hearts','mindi','rang','spades','bridge'];
const order29=[0,7,0,0,0,0,0,1,2,8,4,9,5,6]; // explicit lookup below
const high29=c=>[7,8,12,13,10,1,9,11].indexOf(rank(c)),points29=c=>({11:3,9:2,1:1,10:1}[rank(c)]||0);
const value=(s,c)=>s.game==='twenty9'?high29(c):high(c);
const trumpActive=s=>s.game==='twenty9'&&!s.revealed?null:s.trump;
const handSeat=s=>s.game==='bridge'&&s.phase==='play'?s.playSeat:s.turn;
const actor=(s,p)=>s.game==='bridge'&&p===s.dummy?s.declarer:p;
function setTurn(s,p){s.playSeat=p;s.turn=actor(s,p)}
function start(game,n,round,difficulty,random){
 let d=deck(random,game==='twenty9'),h=game==='twenty9'?4:game==='rang'?5:13,hands=Array.from({length:4},()=>sort(d.splice(0,h))),first=(round-1)%4;
 let s={game,n:4,round,difficulty,turn:first,first,hands,stock:d,phase:'play',winner:null,winning:[],points:[0,0,0,0],rev:0,log:[],trump:null,revealed:true,tricks:[0,0,0,0],captured:[[],[],[],[]],pile:[],last:[],broken:false,bids:[null,null,null,null],bid:0,bidder:null,passes:0,auction:[],contract:null,declarer:null,dummy:null,playSeat:first,dummyOpen:false,forceTrump:false,passSelections:[null,null,null,null],passDirection:round%4, vulnerability: [false,false]};
 if(game==='twenty9'){s.phase='auction29';s.revealed=false}
 if(game==='rang')s.phase='trump';
 if(game==='spades'){s.phase='bid';s.trump=3}
 if(game==='hearts'){s.passDirection=(round-1)%4;if(s.passDirection!==3)s.phase='passcards';else s.turn=hands.findIndex(h=>h.includes(1))}
 if(game==='bridge'){s.phase='auction';s.vulnerability=[ [false,false],[true,false],[false,true],[true,true] ][(round-1)%4]}
 return s
}
function legalCards(s){let h=s.hands[handSeat(s)],lead=s.pile[0]?.c;
 if(lead!==undefined){let f=h.filter(c=>suit(c)===suit(lead));if(f.length)h=f;else if(s.forceTrump){let tr=h.filter(c=>suit(c)===s.trump);if(tr.length)h=tr}}
 else if(s.game==='hearts'&&s.tricks.every(x=>x===0))return h.filter(c=>c===1);
 else if(s.game==='hearts'&&!s.broken&&h.some(c=>suit(c)!==2))h=h.filter(c=>suit(c)!==2);
 else if(s.game==='spades'&&!s.broken&&h.some(c=>suit(c)!==3))h=h.filter(c=>suit(c)!==3);
 if(s.game==='hearts'&&s.tricks.every(x=>x===0)){let safe=h.filter(c=>suit(c)!==2&&c!==50);if(safe.length)h=safe}
 return h
}
function options(s){if(s.winner!==null)return [];
 if(s.phase==='passcards')return [];
 if(s.phase==='auction29')return [...(s.bidder!==null?['pass']:[]),...Array.from({length:29-Math.max(16,s.bid+1)},(_,i)=>'bid:'+ (Math.max(16,s.bid+1)+i))];
 if(s.phase==='trump')return [...new Set(s.hands[s.turn].map(suit))].map(x=>'trump:'+x);
 if(s.phase==='bid')return Array.from({length:14},(_,i)=>'bid:'+i);
 if(s.phase==='auction'){let a=['pass'],c=s.contract;if(c&&team(s.turn)!==team(c.p)&&c.x===1)a.push('double');if(c&&team(s.turn)===team(c.p)&&c.x===2)a.push('redouble');for(let i=c?c.index+1:0;i<35;i++)a.push('contract:'+i);return a}
 let a=legalCards(s).map(c=>'play:'+c);if(s.game==='twenty9'&&!s.revealed&&s.pile.length&&!s.hands[s.turn].some(c=>suit(c)===suit(s.pile[0].c)))a.push('reveal');return a
}
function finish(s,winning,points){s.winning=winning;s.winner=winning.length===1?winning[0]:winning.length===2&&team(winning[0])===team(winning[1])?winning[0]:-1;s.points=points;s.phase='done'}
function teamFinish(s,t,points){finish(s,[t,t+2],points||[+(t===0),+(t===1),+(t===0),+(t===1)])}
function scoreBridge(level,den,x,vul,tricks){let need=level+6,d=tricks-need,base=den<2?20*level:den===4?40+30*(level-1):30*level;if(d<0){let n=-d;if(x===1)return -n*(vul?100:50);let p=vul?200+(n-1)*300:100+Math.min(2,n-1)*200+Math.max(0,n-3)*300;return -p*(x===4?2:1)}let raw=base*x,bonus=raw>=100?(vul?500:300):50,over=x===1?d*(den<2?20:30):d*(vul?200:100)*(x===4?2:1);return raw+bonus+over+(x===2?50:x===4?100:0)+(level===6?(vul?750:500):level===7?(vul?1500:1000):0)}
function score(s){
 if(s.game==='hearts'){let p=s.captured.map(h=>h.reduce((n,c)=>n+(suit(c)===2?1:c===50?13:0),0));if(p.includes(26))p=p.map(x=>x===26?0:26);let min=Math.min(...p);finish(s,p.flatMap((x,i)=>x===min?[i]:[]),p);return}
 if(s.game==='twenty9'){let p=s.captured.map(h=>h.reduce((n,c)=>n+points29(c),0)),t=team(s.bidder);teamFinish(s,p[t]+p[t+2]>=s.bid?t:1-t);s.cardPoints=p;return}
 if(s.game==='mindi'){let p=s.captured.map(h=>h.filter(c=>rank(c)===10).length),a=p[0]+p[2],b=p[1]+p[3];s.tens=p;teamFinish(s,a===b?(s.tricks[0]+s.tricks[2]>6?0:1):a>b?0:1);return}
 if(s.game==='rang'){teamFinish(s,s.tricks[0]+s.tricks[2]>=7?0:1);return}
 if(s.game==='spades'){let p=[0,0],bags=[0,0];for(let t=0;t<2;t++){let bid=0,won=0;for(let i of [t,t+2]){if(s.bids[i]===0){p[t]+=s.tricks[i]===0?100:-100;bags[t]+=s.tricks[i]}else{bid+=s.bids[i];won+=s.tricks[i]}}if(won>=bid){p[t]+=10*bid+(won-bid);bags[t]+=won-bid}else p[t]-=10*bid} s.bags=bags;let w=p[0]===p[1]?[]:p[0]>p[1]?[0,2]:[1,3];finish(s,w,[p[0],p[1],p[0],p[1]]);return}
 if(s.game==='bridge'){let c=s.contract,t=team(s.declarer),won=s.tricks[t]+s.tricks[t+2],raw=scoreBridge(c.level,c.den,c.x,s.vulnerability[t],won),p=[0,0];p[t]=raw>0?raw:0;p[1-t]=raw<0?-raw:0;s.contractResult={won,score:raw};teamFinish(s,raw>=0?t:1-t,[p[0],p[1],p[0],p[1]])}
}
function dealRest(s){for(let h of s.hands)sort(h.concat(s.stock.splice(0,s.game==='rang'?8:4)).reduce((a,c)=>(a.push(c),a),[])); // replace without leaking stock
}
function play(s,p,m){
 if(s.winner!==null||p!==s.turn||typeof m!=='string')return false;
 if(s.phase==='passcards'){
  if(!/^passcards:\d+(,\d+){2}$/.test(m))return false;let a=m.slice(10).split(',').map(Number);if(new Set(a).size!==3||!a.every(c=>s.hands[p].includes(c)))return false;s.passSelections[p]=a;log(s,'Player '+(p+1)+' selected cards');if(s.passSelections.every(Boolean)){let all=s.passSelections;for(let i=0;i<4;i++)for(let c of all[i])take(s.hands[i],c);for(let i=0;i<4;i++)s.hands[(i+[1,3,2][s.passDirection])%4].push(...all[i]);s.hands.forEach(sort);s.phase='play';s.turn=s.hands.findIndex(h=>h.includes(1));s.playSeat=s.turn}else s.turn=next(p,4);return true
 }
 if(!options(s).includes(m))return false;
 if(s.phase==='auction29'){if(m==='pass'){s.passes++;log(s,'Player '+(p+1)+' passes')}else{s.bid=+m.slice(4);s.bidder=p;s.passes=0;log(s,'Player '+(p+1)+' bids '+s.bid)}if(s.passes===3||s.bid===28){s.turn=s.bidder;s.phase='trump'}else s.turn=next(p,4);return true}
 if(s.phase==='trump'){s.trump=+m.slice(6);let count=s.game==='rang'?8:4;for(let h of s.hands){h.push(...s.stock.splice(0,count));sort(h)}s.phase='play';s.turn=s.first;s.playSeat=s.first;log(s,s.game==='twenty9'?'Trump selected secretly':'Trump is '+C.suits[s.trump]);return true}
 if(s.phase==='bid'){s.bids[p]=+m.slice(4);log(s,'Player '+(p+1)+' bids '+s.bids[p]);s.turn=next(p,4);if(s.bids.every(x=>x!==null)){s.phase='play';s.playSeat=s.turn}return true}
 if(s.phase==='auction'){if(m==='pass'){s.passes++;s.auction.push({p,call:'Pass'})}else{s.passes=0;if(m==='double'||m==='redouble'){s.contract.x=m==='double'?2:4;s.auction.push({p,call:m==='double'?'Double':'Redouble'})}else{let i=+m.slice(9),den=i%5,level=1+Math.floor(i/5);s.contract={index:i,den,level,p,x:1};s.auction.push({p,call:level+(C.suits[den]||'NT'),den,level})}}log(s,'Player '+(p+1)+' '+s.auction.at(-1).call);if(!s.contract&&s.passes===4){finish(s,[],[0,0,0,0]);return true}if(s.contract&&s.passes===3){let c=s.contract;s.declarer=s.auction.find(a=>a.den===c.den&&team(a.p)===team(c.p)).p;s.dummy=partner(s.declarer);s.trump=c.den===4?null:c.den;s.phase='play';setTurn(s,next(s.declarer,4));log(s,'Contract set. Opening lead.')}else s.turn=next(p,4);return true}
 if(m==='reveal'){s.revealed=true;s.forceTrump=true;log(s,'Trump revealed: '+C.suits[s.trump]);return true}
 let c=+m.slice(5),actual=handSeat(s);take(s.hands[actual],c);
 if(s.game==='mindi'&&s.trump===null&&s.pile.length&&suit(c)!==suit(s.pile[0].c)){s.trump=suit(c);log(s,'Trump established: '+C.suits[s.trump])}
 if((s.game==='hearts'&&suit(c)===2)||(s.game==='spades'&&suit(c)===3))s.broken=true;
 s.pile.push({p:actual,c});s.forceTrump=false;log(s,'Player '+(actual+1)+' played '+C.label(c));if(s.game==='bridge')s.dummyOpen=true;
 if(s.pile.length===4){let lead=suit(s.pile[0].c),tr=trumpActive(s),best=s.pile.reduce((a,b)=>{let score=x=>suit(x.c)===tr?100+value(s,x.c):suit(x.c)===lead?value(s,x.c):-1;return score(b)>score(a)?b:a}),w=best.p;s.tricks[w]++;s.captured[w].push(...s.pile.map(x=>x.c));s.last=s.pile;s.pile=[];setTurn(s,w);log(s,'Player '+(w+1)+' wins trick');if(s.hands.every(h=>!h.length)||s.game==='rang'&&Math.max(s.tricks[0]+s.tricks[2],s.tricks[1]+s.tricks[3])>=7)score(s)}else setTurn(s,next(actual,4));return true
}
function bot(s,p,random=Math.random){let a=options(s),h=s.hands[handSeat(s)];if(s.phase==='passcards')return 'passcards:'+h.slice().sort((a,b)=>(b===50?99:high(b)+(suit(b)===2?20:0))-(a===50?99:high(a)+(suit(a)===2?20:0))).slice(0,3).join(',');
 if(!a.length)return null;if(s.phase==='trump'){let strength=x=>s.hands[p].filter(c=>suit(c)===+x.slice(6)).reduce((n,c)=>n+1+value(s,c)/8,0);return a.sort((x,y)=>strength(y)-strength(x))[0]}
 if(s.phase==='auction29'){let strength=s.hands[p].reduce((n,c)=>n+points29(c),0),want=Math.min(24,16+strength);return a.includes('bid:'+Math.max(16,s.bid+1))&&want>=Math.max(16,s.bid+1)&&(!s.bidder||team(s.bidder)!==team(p))?'bid:'+Math.max(16,s.bid+1):a.includes('pass')?'pass':a[0]}
 if(s.phase==='bid'){let b=h.reduce((n,c)=>n+(high(c)>=13?1:suit(c)===3&&high(c)>=10?.5:0),0);return 'bid:'+Math.max(0,Math.min(13,Math.round(b)))}
 if(s.phase==='auction'){let hcp=h.reduce((n,c)=>n+Math.max(0,high(c)-10),0),suitCounts=C.suits.map((_,i)=>h.filter(c=>suit(c)===i).length),best=suitCounts.indexOf(Math.max(...suitCounts));if(hcp>=12&&!s.contract)return 'contract:'+(hcp>=16&&suitCounts.every(n=>n>=2)?4:best);if(s.contract&&team(s.contract.p)!==team(p)&&hcp>=16){let idx=s.contract.index+1;if(idx<10)return 'contract:'+idx}return 'pass'}
 if(s.difficulty==='easy')return pick(a,random);if(a.includes('reveal')&&h.some(c=>suit(c)===s.trump))return 'reveal';let cards=a.filter(x=>x.startsWith('play:')).map(x=>+x.slice(5));if(!cards.length)return a[0];cards.sort((a,b)=>value(s,a)-value(s,b));if(s.game==='hearts'){if(s.pile.length&&!h.some(c=>suit(c)===suit(s.pile[0].c))){if(cards.includes(50))return 'play:50';let hearts=cards.filter(c=>suit(c)===2);if(hearts.length)return 'play:'+hearts.at(-1)}return 'play:'+cards[0]}let best=s.pile.length?cards.at(-1):cards[0];return 'play:'+best
}
function view(s,p){let current=handSeat(s),mine=s.turn===p,publicTrump=s.game==='twenty9'&&!s.revealed&&s.bidder!==p?null:s.trump;return {phase:s.phase,trump:publicTrump,revealed:s.revealed,bid:s.bid,bidder:s.bidder,bids:s.bids.slice(),tricks:s.tricks.slice(),pile:s.pile.map(x=>({...x})),last:s.last.map(x=>({...x})),counts:s.hands.map(h=>h.length),hand:s.hands[p].slice(),actions:mine?options(s):[],select:s.phase==='passcards'&&mine?{kind:'passcards',min:3,max:3}:null,contract:s.contract?{...s.contract}:null,auction:s.auction.slice(),declarer:s.declarer,dummy:s.dummy,dummyHand:s.dummyOpen?s.hands[s.dummy].slice():[],playSeat:current,vulnerability:s.vulnerability.slice(),cardPoints:s.cardPoints||null,tens:s.tens||null,contractResult:s.contractResult||null,bags:s.bags||null}}
return {games,start,options,play,bot,view,scoreBridge,points29,high29};
});
