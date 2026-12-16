(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.ClassicGames=api})(typeof globalThis!=='undefined'?globalThis:this,()=>{
'use strict';
const snakes={17:7,54:34,62:19,64:60,87:36,93:73,95:75,99:78},ladders={4:14,9:31,20:38,28:84,40:59,51:67,63:81,71:91};
const names={snake:'Snakes & Ladders',ttt:'Tic-Tac-Toe',connect:'Connect Four',dots:'Dots & Boxes'};
const lines3=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const pick=(a,random)=>a[Math.min(a.length-1,Math.floor(random()*a.length))];
function connectWin(board,p){for(let r=0;r<6;r++)for(let c=0;c<7;c++){if(board[r*7+c]!==p)continue;for(let [dr,dc] of [[0,1],[1,0],[1,1],[1,-1]]){let endR=r+3*dr,endC=c+3*dc;if(endR<0||endR>=6||endC<0||endC>=7)continue;if([1,2,3].every(i=>board[(r+i*dr)*7+c+i*dc]===p))return Array.from({length:4},(_,i)=>(r+i*dr)*7+c+i*dc)}}return null}
function tttWin(board,p){return lines3.find(line=>line.every(i=>board[i]===p))||null}
function start(game,n,difficulty='medium',turn=0){let s={game,n,turn,winner:null,rev:0,event:null,log:'Player '+(turn+1)+' to play',difficulty};if(game==='snake')return {...s,positions:Array(n).fill(0),opened:Array(n).fill(false),ones:0,chainStart:null,dice:null};if(game==='ttt'||game==='connect')return {...s,board:Array(game==='ttt'?9:42).fill(-1),line:[]};if(game==='dots')return {...s,h:Array(20).fill(-1),v:Array(20).fill(-1),boxes:Array(16).fill(-1),scores:[0,0]};throw Error('Unknown classic game')}
function available(s){if(s.winner!==null)return [];if(s.game==='snake')return ['roll'];if(s.game==='ttt')return s.board.flatMap((x,i)=>x===-1?['cell:'+i]:[]);if(s.game==='connect')return Array.from({length:7},(_,c)=>c).filter(c=>s.board[c]===-1).map(c=>'column:'+c);return ['h','v'].flatMap(k=>s[k].flatMap((x,i)=>x===-1?[k+':'+i]:[]))}
function completeBox(s,r,c){return s.h[r*4+c]>=0&&s.h[(r+1)*4+c]>=0&&s.v[r*5+c]>=0&&s.v[r*5+c+1]>=0}
function adjacent(k,i){let r=Math.floor(i/(k==='h'?4:5)),c=i%(k==='h'?4:5);return (k==='h'?[[r-1,c],[r,c]]:[[r,c-1],[r,c]]).filter(([r,c])=>r>=0&&r<4&&c>=0&&c<4)}
function move(s,p,m,random=Math.random){if(s.winner!==null||p!==s.turn||typeof m!=='string'||!available(s).includes(m))return false;s.event=null;
if(s.game==='snake'){
 let dice=1+Math.min(5,Math.floor(random()*6)),from=s.positions[p],land=from,to=from,jump=null,cancelled=false,openedNow=false;
 s.dice=dice;
 if(!s.opened[p]&&dice!==1){s.ones=0;s.chainStart=null;s.turn=(p+1)%s.n;s.log='Roll a 1 to open your gate.'}
 else{
  if(!s.opened[p]){s.opened[p]=true;openedNow=true}
  if(dice===1){if(s.ones===0)s.chainStart=from;s.ones++}
  if(dice===1&&s.ones===3){to=s.chainStart;land=to;s.ones=0;s.chainStart=null;cancelled=true;s.log='Three consecutive ones cancelled. Roll again; the next throw counts afresh.'}
  else{
   land=from+dice;to=land>100?from:land;
   if(to!==from&&Object.hasOwn(snakes,to)){jump='snake';to=snakes[to]}else if(to!==from&&Object.hasOwn(ladders,to)){jump='ladder';to=ladders[to]}
   s.log=land>100?'Need an exact roll to reach 100.':openedNow?'Gate opened!':jump==='snake'?'Oh no! Down the snake.':jump==='ladder'?'Up the ladder!':'Rolled '+dice+'.';
   if(to===100){s.winner=p;s.ones=0;s.chainStart=null;s.log='Player '+(p+1)+' reaches 100!'}
   else if(dice===1)s.log+=' Roll again.';
   else{s.ones=0;s.chainStart=null;s.turn=(p+1)%s.n}
  }
 }
 s.positions[p]=to;s.event={p,from,land:land>100?from:land,to,dice,jump,cancelled,openedNow};
}
else if(s.game==='ttt'||s.game==='connect'){let i=Number(m.split(':')[1]);if(s.game==='connect'){for(let r=5;r>=0;r--)if(s.board[r*7+i]===-1){i=r*7+i;break}}s.board[i]=p;s.event={p,index:i};let line=s.game==='ttt'?tttWin(s.board,p):connectWin(s.board,p);if(line){s.line=line;s.winner=p;s.log='Player '+(p+1)+' wins!'}else if(s.board.every(x=>x!==-1)){s.winner=-1;s.log='Draw!'}else{s.turn=1-p;s.log='Player '+(s.turn+1)+' to play'}}
else{let [k,raw]=m.split(':'),i=Number(raw),claimed=[];s[k][i]=p;for(let [r,c] of adjacent(k,i)){let b=r*4+c;if(s.boxes[b]===-1&&completeBox(s,r,c)){s.boxes[b]=p;s.scores[p]++;claimed.push(b)}}s.event={p,k,i,claimed};if(s.boxes.every(x=>x!==-1)){s.winner=s.scores[0]===s.scores[1]?-1:s.scores[0]>s.scores[1]?0:1;s.log=s.winner===-1?'Draw!':'Player '+(s.winner+1)+' wins!'}else if(claimed.length)s.log='Box claimed. Play again!';else{s.turn=1-p;s.log='Player '+(s.turn+1)+' to play'}}
s.rev++;return true}
function tttSearch(board,p,root){let win=tttWin(board,root)?1:tttWin(board,1-root)?-1:0;if(win||board.every(x=>x!==-1))return win;let best=p===root?-2:2;for(let i=0;i<9;i++)if(board[i]===-1){board[i]=p;let score=tttSearch(board,1-p,root);board[i]=-1;best=p===root?Math.max(best,score):Math.min(best,score)}return best}
function drop(board,c,p){let b=board.slice();for(let r=5;r>=0;r--)if(b[r*7+c]===-1){b[r*7+c]=p;return b}return null}
function evaluate(board,p){let score=0;for(let r=0;r<6;r++)for(let c=0;c<7;c++)for(let [dr,dc] of [[0,1],[1,0],[1,1],[1,-1]]){if(r+3*dr>=6||c+3*dc<0||c+3*dc>=7)continue;let a=Array.from({length:4},(_,i)=>board[(r+i*dr)*7+c+i*dc]),mine=a.filter(x=>x===p).length,opp=a.filter(x=>x===1-p).length;if(!opp)score+=[0,1,6,35,10000][mine];if(!mine)score-=[0,1,7,40,10000][opp]}return score}
function connectSearch(board,turn,root,depth,alpha,beta){if(connectWin(board,root))return 100000+depth;if(connectWin(board,1-root))return -100000-depth;if(board.every(x=>x>=0))return 0;if(!depth)return evaluate(board,root);let max=turn===root,best=max?-Infinity:Infinity;for(let c of [3,2,4,1,5,0,6]){let b=drop(board,c,turn);if(!b)continue;let score=connectSearch(b,1-turn,root,depth-1,alpha,beta);if(max){best=Math.max(best,score);alpha=Math.max(alpha,best)}else{best=Math.min(best,score);beta=Math.min(beta,best)}if(beta<=alpha)break}return best}
function botMove(s,p,random=Math.random){let a=available(s);if(!a.length)return null;if(s.game==='snake'||s.difficulty==='easy')return pick(a,random);let ranked=[];
if(s.game==='ttt')for(let m of a){let i=Number(m.split(':')[1]),b=s.board.slice();b[i]=p;let score=s.difficulty==='hard'?tttSearch(b,1-p,p):tttWin(b,p)?100:0;if(s.difficulty!=='hard'){let opp=s.board.slice();opp[i]=1-p;if(tttWin(opp,1-p))score+=50;score+=i===4?2:0}ranked.push([m,score])}
else if(s.game==='connect')for(let m of a){let c=Number(m.split(':')[1]),b=drop(s.board,c,p);ranked.push([m,connectSearch(b,1-p,p,s.difficulty==='hard'?3:1,-Infinity,Infinity)])}
else for(let m of a){let [k,i]=m.split(':');i=Number(i);let score=0;for(let [r,c] of adjacent(k,i)){let count=[s.h[r*4+c],s.h[(r+1)*4+c],s.v[r*5+c],s.v[r*5+c+1]].filter(x=>x>=0).length;score+=count===3?100:count===2?-10:1}ranked.push([m,score])}
let high=Math.max(...ranked.map(x=>x[1]));return pick(ranked.filter(x=>x[1]===high).map(x=>x[0]),random)}
function engine(game){return {match(rounds=1,n=2,ranking=false,dual=false,difficulty='medium'){return {game,rounds,round:0,n:game==='snake'?Math.max(2,Math.min(4,n)):2,st:null,history:[],difficulty}},nextRound(m){if(m.st&&m.st.winner===null||m.round>=m.rounds)return false;if(m.st)m.history.push(m.st.winner);m.st=start(game,m.n,m.difficulty,m.round%m.n);m.round++;return true},playMatch(m,p,v,random=Math.random){return !!m.st&&move(m.st,p,v,random)},matchView(m){return {...m.st,round:m.round,rounds:m.rounds,history:m.history,finished:m.round===m.rounds&&m.st.winner!==null}},botMove}}
return {names,snakes,ladders,start,available,move,botMove,engine,connectWin,tttWin};
});
