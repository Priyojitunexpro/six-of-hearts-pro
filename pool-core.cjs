(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.PoolCore=api})(typeof globalThis!=='undefined'?globalThis:this,()=>{
'use strict';
const W=2.54,H=1.27,R=.028575,DT=1/480,POCKET=.066,MAX_SPEED=4.8,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const pockets=[[0,0],[W/2,0],[W,0],[0,H],[W/2,H],[W,H]];
const cues=[{name:'Club Classic',price:0,power:1,spin:1,guide:1,color:0xb78d59},{name:'Carbon Pro',price:400,power:1.04,spin:1.12,guide:1.3,color:0x313a46},{name:'Obsidian',price:900,power:1.08,spin:1.22,guide:1.5,color:0x7565c4},{name:'Royal Maple',price:1500,power:1.1,spin:1.35,guide:1.7,color:0xd9aa65},{name:'Apex Tour',price:2400,power:1.14,spin:1.48,guide:2,color:0x32b6a4}];
function freshCareer(){return {credits:300,owned:[0],selected:0,wins:0,played:0,rewarded:[]}}
function normalizeCareer(v){let c=freshCareer();if(!v||typeof v!=='object')return c;c.credits=clamp(Number.isSafeInteger(v.credits)?v.credits:300,0,9999999);c.owned=[...new Set([0,...(Array.isArray(v.owned)?v.owned.filter(x=>Number.isInteger(x)&&cues[x]):[])])];c.selected=c.owned.includes(v.selected)?v.selected:0;c.played=clamp(Number.isSafeInteger(v.played)?v.played:0,0,999999);c.wins=clamp(Number.isSafeInteger(v.wins)?v.wins:0,0,c.played);c.rewarded=Array.isArray(v.rewarded)?v.rewarded.filter(x=>typeof x==='string').slice(-100):[];return c}
function buy(c,i){if(!Number.isInteger(i)||!cues[i]||c.owned.includes(i)||c.credits<cues[i].price)return false;c.credits-=cues[i].price;c.owned.push(i);c.selected=i;return true}
function reward(c,id,won,difficulty){if(!id||c.rewarded.includes(id))return 0;let value=won?({easy:180,medium:300,hard:480}[difficulty]||300):40;c.credits+=value;c.played++;if(won)c.wins++;c.rewarded.push(id);c.rewarded=c.rewarded.slice(-100);return value}
function group(n){return n===8||n===0?null:n<8?'solid':'stripe'}
function shuffle(a,random){for(let i=a.length-1;i>0;i--){let j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function rack(random=Math.random){let a=shuffle([1,2,3,4,5,6,7,9,10,11,12,13,14,15],random),order=Array(15).fill(null);order[4]=8;let solid=a.find(n=>n<8),stripe=a.find(n=>n>8);order[10]=solid;order[14]=stripe;a=a.filter(n=>n!==solid&&n!==stripe);for(let i=0;i<15;i++)if(order[i]===null)order[i]=a.pop();let balls=[{n:0,x:W*.25,y:H/2,p:false}],k=0;for(let row=0;row<5;row++)for(let j=0;j<=row;j++)balls.push({n:order[k++],x:W*.72+row*Math.sqrt(3)*(R+.00025),y:H/2+(2*j-row)*(R+.00025),p:false});return balls.sort((a,b)=>a.n-b.n)}
function start(random=Math.random){return {balls:rack(random),turn:0,groups:[null,null],winner:null,rev:0,break:true,ballInHand:false,called:null,log:'Break shot: Player 1',last:null,frames:[]}}
function remaining(s,g){return s.balls.filter(b=>!b.p&&group(b.n)===g).length}
function legalPlace(s,x,y){return Number.isFinite(x)&&Number.isFinite(y)&&x>=R&&x<=W-R&&y>=R&&y<=H-R&&!pockets.some(p=>Math.hypot(x-p[0],y-p[1])<POCKET+R)&&s.balls.every(b=>b.n===0||b.p||Math.hypot(x-b.x,y-b.y)>=2*R+.001)}
function place(s,x,y){if(!s.ballInHand||!legalPlace(s,x,y))return false;let b=s.balls[0];Object.assign(b,{x,y,p:false});s.ballInHand=false;s.log='Cue ball placed. Take your shot.';s.rev++;s.frames=[];return true}
function shoot(s,angle,power,side=0,top=0,called=-1,cueId=0){
 if(s.winner!==null||s.ballInHand||![angle,power,side,top].every(Number.isFinite)||power<.05||power>1||Math.abs(side)>1||Math.abs(top)>1||!Number.isInteger(called)||called< -1||called>5)return false;
 let cue=cues[cueId]||cues[0],who=s.turn,other=1-who,g=s.groups[who],onEight=!!g&&remaining(s,g)===0,wasBreak=s.break;
 let balls=s.balls.map(b=>({...b,vx:0,vy:0,spin:0,roll:0})),white=balls[0],first=null,afterRail=false,railBalls=new Set(),pot=[],frames=[],time=0;
 let speed=MAX_SPEED*power*cue.power;white.vx=Math.cos(angle)*speed;white.vy=Math.sin(angle)*speed;white.spin=side*cue.spin;white.roll=top*cue.spin;
 const frame=()=>balls.map(b=>[Math.round(b.x*10000)/10000,Math.round(b.y*10000)/10000,b.p?1:0]);
 frames.push(frame());
 for(let step=0;step<DT**-1*18;step++){
  let moving=false;for(let b of balls){if(b.p)continue;let v=Math.hypot(b.vx,b.vy);if(v<.012){b.vx=b.vy=0;continue}moving=true;b.x+=b.vx*DT;b.y+=b.vy*DT;let factor=Math.max(0,1-(.22+.035*v)*DT/v);b.vx*=factor;b.vy*=factor;b.spin*=.9994;b.roll*=.999;
   let pi=pockets.findIndex(p=>Math.hypot(b.x-p[0],b.y-p[1])<POCKET);if(pi>=0){b.p=true;b.vx=b.vy=0;pot.push({n:b.n,pocket:pi});continue}
   let hit=false;
   if(b.x<R||b.x>W-R){b.x=clamp(b.x,R,W-R);b.vx=-b.vx*.79;b.vy+=b.spin*.09*Math.sign(b.vx);hit=true}
   if(b.y<R||b.y>H-R){b.y=clamp(b.y,R,H-R);b.vy=-b.vy*.79;b.vx-=b.spin*.09*Math.sign(b.vy);hit=true}
   if(hit){railBalls.add(b.n);if(first!==null)afterRail=true;b.spin*=.6}
  }
  for(let i=0;i<balls.length;i++){let a=balls[i];if(a.p)continue;for(let j=i+1;j<balls.length;j++){let b=balls[j];if(b.p)continue;let dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);if(d>=2*R||d<1e-9)continue;let nx=dx/d,ny=dy/d,over=(2*R-d+.00001)/2;a.x-=nx*over;a.y-=ny*over;b.x+=nx*over;b.y+=ny*over;let rel=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;if(rel<=0)continue;if(first===null&&a.n===0)first=b.n;let impulse=rel*.965;a.vx-=impulse*nx;a.vy-=impulse*ny;b.vx+=impulse*nx;b.vy+=impulse*ny;if(a.n===0&&Math.abs(a.roll)>.01){let k=a.roll*rel*.22;a.vx+=nx*k;a.vy+=ny*k;a.roll=0}}}
  time+=DT;if(step%16===0)frames.push(frame());if(!moving&&step>8)break;
 }
 frames.push(frame());s.balls=balls.map(({n,x,y,p})=>({n,x:clamp(x,R,W-R),y:clamp(y,R,H-R),p}));let scratch=pot.some(p=>p.n===0),eight=pot.find(p=>p.n===8),objects=pot.filter(p=>p.n!==0&&p.n!==8),legalFirst=first!==null&&(wasBreak||(!g?first!==8:onEight?first===8:group(first)===g));let foul=scratch||!legalFirst||(!pot.some(p=>p.n!==0)&&!afterRail)||(wasBreak&&!objects.length&&!eight&&[...railBalls].filter(n=>n!==0).length<4);
 let reason=scratch?'Scratch':!legalFirst?'Wrong or no first contact':foul?'No legal rail or break':'';
 if(wasBreak&&eight){let b=s.balls[8];b.p=false;let x=W*.72,y=H/2;for(let k=0;k<60&&!legalPlace({...s,balls:s.balls.filter(q=>q.n!==8)},x,y);k++)x-=.034;b.x=clamp(x,R,W-R);b.y=y;eight=null}
 if(eight){s.winner=!foul&&onEight&&called===eight.pocket?who:other;s.log=s.winner===who?'Eight ball pocketed legally. You win.':'Eight ball foul. Opponent wins.'}
 else{
  if(!foul&&!wasBreak&&!g&&objects.length){s.groups[who]=group(objects[0].n);s.groups[other]=s.groups[who]==='solid'?'stripe':'solid';g=s.groups[who]}
  if(foul){s.turn=other;s.ballInHand=true;s.balls[0].p=true;s.log=reason+'. Opponent has ball in hand.'}
  else{let keep=objects.some(p=>!g||group(p.n)===g);s.turn=keep?who:other;s.log=keep?'Legal pot. Shoot again.':'Turn passes.'}
 }
 s.break=false;s.rev++;s.last={who,pot,first,foul,reason,duration:Math.min(18,time),called};s.frames=frames;return true
}
function freePlacement(s){for(let i=0;i<30;i++)for(let j=0;j<15;j++){let x=R+.02+i*(W-2*R-.04)/29,y=R+.02+j*(H-2*R-.04)/14;if(legalPlace(s,x,y))return [x,y]}return null}
function blocked(s,a,b,ignore=[]){let dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;return s.balls.some(q=>!q.p&&!ignore.includes(q.n)&&(()=>{let t=clamp(((q.x-a.x)*dx+(q.y-a.y)*dy)/len,0,1);return Math.hypot(q.x-a.x-t*dx,q.y-a.y-t*dy)<2*R+.002})())}
function botMove(s,p,difficulty='medium',random=Math.random){if(s.ballInHand){let a=freePlacement(s);return a?'place:'+a.join(':'):null}let cue=s.balls[0],g=s.groups[p],eight=g&&remaining(s,g)===0,targets=s.balls.filter(b=>!b.p&&b.n!==0&&(eight?b.n===8:!g?b.n!==8:group(b.n)===g));if(!targets.length)return null;if(s.break)return 'shot:'+Math.atan2(H/2-cue.y,W*.72-cue.x)+':1:0:0:-1';let best=null;
 for(let b of targets)for(let k=0;k<6;k++){let [x,y]=pockets[k],dx=x-b.x,dy=y-b.y,d=Math.hypot(dx,dy);if(d<.001)continue;let ghost={x:b.x-dx/d*2*R,y:b.y-dy/d*2*R};if(ghost.x<R||ghost.x>W-R||ghost.y<R||ghost.y>H-R)continue;let a=Math.atan2(ghost.y-cue.y,ghost.x-cue.x),dist=Math.hypot(ghost.x-cue.x,ghost.y-cue.y),cut=(Math.cos(a)*dx+Math.sin(a)*dy)/d;if(cut<.25||blocked(s,cue,ghost,[0,b.n])||blocked(s,b,{x,y},[0,b.n]))continue;let score=cut*2-dist*.65-d*.35;if(!best||score>best.score)best={a,k,score,power:clamp(.28+(dist+d)*.24,.28,.85)}}
 if(!best){let b=targets.reduce((a,b)=>Math.hypot(a.x-cue.x,a.y-cue.y)<Math.hypot(b.x-cue.x,b.y-cue.y)?a:b);best={a:Math.atan2(b.y-cue.y,b.x-cue.x),k:0,power:.65}}
 let noise=({easy:.11,medium:.038,hard:.009}[difficulty]||.038)*(random()-.5);return ['shot',best.a+noise,best.power,0,0,best.k].join(':')
}
function match(rounds=1,n=2,ranking=false,dual=false,difficulty='medium'){return {rounds:clamp(rounds,1,9),round:0,n:2,st:null,history:[],difficulty}}
function nextRound(m,random=Math.random){if(m.st&&m.st.winner===null||m.round>=m.rounds)return false;if(m.st)m.history.push(m.st.winner);m.st=start(random);m.round++;m.st.turn=(m.round-1)%2;return true}
function playMatch(m,p,move,cueId=0){let s=m.st;if(!s||s.winner!==null||p!==s.turn||typeof move!=='string')return false;let [kind,...args]=move.split(':');if(args.some(x=>x.trim()===''||!Number.isFinite(Number(x))))return false;let a=args.map(Number);return kind==='place'&&a.length===2?place(s,...a):kind==='shot'&&a.length===5?shoot(s,...a,cueId):false}
function matchView(m){return {...m.st,round:m.round,rounds:m.rounds,history:m.history,difficulty:m.difficulty}}
return {W,H,R,POCKET,pockets,cues,group,remaining,legalPlace,freePlacement,rack,start,shoot,place,botMove,match,nextRound,playMatch,matchView,freshCareer,normalizeCareer,buy,reward,clamp};
});
