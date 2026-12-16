'use strict';
// The board painter is shared with the existing Game Club lifecycle; no separate catalogue or room state.
const ClassicBoardUI=(()=>{
const svgNS='http://www.w3.org/2000/svg',reduced=matchMedia('(prefers-reduced-motion: reduce)'),pc=i=>'var(--classic-p'+i+')';
let classicBoardGame='',lastKey='',lastRound=0;
function dice(n){let map={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};$('classicDice').replaceChildren(...Array.from({length:9},(_,i)=>el('i','die-dot'+(map[n].includes(i)?'':' off'))));$('classicDice').setAttribute('aria-label','Die: '+n)}
function point(n){if(n===0)return [5,105];let row=Math.floor((n-1)/10),col=(n-1)%10;return [(row%2?9-col:col)*10+5,95-row*10]}
function S(tag,attrs){let e=document.createElementNS(svgNS,tag);for(let [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e}
function createSnake(root=$('classicBoard'),layout=v){let board=el('div','snake-board');for(let row=9;row>=0;row--)for(let c=0;c<10;c++){let n=row*10+(row%2?10-c:c+1);board.append(el('div','square'+(n===100?' finish':''),n===100?'100 ★':String(n)))}let svg=S('svg',{viewBox:'0 0 100 100',class:'snake-art','aria-hidden':'true'});for(let [a,b] of Object.entries(layout.ladders)){let [x,y]=point(+a),[u,v]=point(b),dx=u-x,dy=v-y,len=Math.hypot(dx,dy),nx=-dy/len*1.15,ny=dx/len*1.15,g=S('g',{'stroke-linecap':'round',stroke:'#ad773e','stroke-width':'.85'});g.append(S('path',{d:'M'+(x+nx)+' '+(y+ny)+'L'+(u+nx)+' '+(v+ny)+'M'+(x-nx)+' '+(y-ny)+'L'+(u-nx)+' '+(v-ny),fill:'none'}));for(let t=.09;t<.96;t+=Math.min(.21,3.4/len)){let px=x+dx*t,py=y+dy*t;g.append(S('line',{x1:px+nx,y1:py+ny,x2:px-nx,y2:py-ny}))}svg.append(g)}
let palette=['#bd6857','#477f8b','#668e57','#a47b46'];let i=0;for(let [a,b] of Object.entries(layout.snakes)){let [x,y]=point(+a),[u,v]=point(b),dx=u-x,dy=v-y,len=Math.hypot(dx,dy),nx=-dy/len*3.4,ny=dx/len*3.4;let d='M'+x+' '+y+' C'+(x+dx*.2+nx)+' '+(y+dy*.2+ny)+' '+(x+dx*.3+nx)+' '+(y+dy*.3+ny)+' '+(x+dx*.42)+' '+(y+dy*.42)+' S'+(x+dx*.8-nx)+' '+(y+dy*.8-ny)+' '+u+' '+v;let color=palette[i++%palette.length];svg.append(S('path',{d,fill:'none',stroke:'#29463255','stroke-width':2.7,'stroke-linecap':'round',transform:'translate(.35 .5)'}),S('path',{d,fill:'none',stroke:color,'stroke-width':2.4,'stroke-linecap':'round'}),S('path',{d,fill:'none',stroke:'#ffffff55','stroke-width':.4,'stroke-dasharray':'1.2 1.6','stroke-linecap':'round'}),S('ellipse',{cx:x,cy:y,rx:1.9,ry:1.5,fill:color}),S('circle',{cx:x-.55,cy:y-.45,r:.3,fill:'#fff'}),S('circle',{cx:x+.55,cy:y-.45,r:.3,fill:'#fff'}))}
board.append(svg,el('div','token-layer'));root.replaceChildren(board,el('div','start-track','Start'))}
function tokenPosition(e,n,p){let [x,y]=point(n),ox=(p%2?1:-1)*2.35,oy=(p>=2?1:-1)*2.35;e.style.left=(x+ox)+'%';e.style.top=(y+oy)+'%';e.style.visibility=n===0?'hidden':'visible'}
function snakeBoard(same,event){
 if(!same||!$('classicBoard').querySelector('.snake-board'))createSnake();
 let layer=$('classicBoard').querySelector('.token-layer'),total=v.positions.length;
 if(layer.children.length!==total){layer.replaceChildren();for(let i=0;i<total;i++){let e=buttonMove('pawn','coin:'+i,'Move coin '+(i>=v.n?'B':'A'));e.textContent=v.dual?(i%v.n+1)+(i>=v.n?'B':'A'):String(i+1);e.type='button';e.disabled=true;e.style.setProperty('--pc',pc(i));e.title=names[i%v.n];layer.append(e)}}
 let start=$('classicBoard').querySelector('.start-track');start.replaceChildren(el('span','','Start'));
 v.positions.forEach((n,i)=>{let e=layer.children[i];e.classList.toggle('active',v.turn===i%v.n);e.setAttribute('aria-label','Move '+names[i%v.n]+' coin '+(i>=v.n?'B':'A')+' at square '+n);if(n===0){let w=buttonMove('waiting-pawn','coin:'+i,'Move '+names[i%v.n]+' coin '+(i>=v.n?'B':'A')+' from Start');w.type='button';w.disabled=true;w.textContent=v.dual?(i%v.n+1)+(i>=v.n?'B':'A'):String(i+1);w.style.setProperty('--pc',pc(i));w.title=names[i%v.n]+' · '+(v.opened[i]?'Gate open':'Roll 1');start.append(w)}
 if(event&&event.coin===i&&!reduced.matches){tokenPosition(e,event.from,i);let g=generation;requestAnimationFrame(()=>{if(g!==generation||!e.isConnected)return;tokenPosition(e,event.land,i);if(event.jump)setTimeout(()=>{if(g===generation&&e.isConnected)tokenPosition(e,event.to,i)},510)})}
 else if(event?.cancelled&&event.before&&!reduced.matches){tokenPosition(e,event.before[i],i);requestAnimationFrame(()=>{if(e.isConnected)tokenPosition(e,n,i)})}
 else tokenPosition(e,n,i)});
 if(event){dice(v.dice||1);$('classicDice').classList.remove('rolling');void $('classicDice').offsetWidth;if(event.rollOnly||event.cancelled||event.dice)$('classicDice').classList.add('rolling')}
}
function preview(root,seed){createSnake(root,ClassicGames.layout(seed));root.querySelector('.start-track')?.remove()}
function buttonMove(cls,move,aria){let b=el('button',cls);b.dataset.move=move;b.setAttribute('aria-label',aria);b.onclick=()=>moveAction(move);return b}
function moveAction(v){move(v)}
function tttBoard(same,event){let board=$('classicBoard').querySelector('.ttt-board');if(!same||!board){board=el('div','ttt-board');for(let i=0;i<9;i++)board.append(buttonMove('ttt-cell','cell:'+i,'Square '+(i+1)));$('classicBoard').replaceChildren(board)}v.board.forEach((p,i)=>{let b=board.children[i];b.classList.toggle('win',v.line.includes(i));if(b.dataset.p===String(p))return;b.dataset.p=String(p);b.replaceChildren();if(p>=0){let s=S('svg',{viewBox:'0 0 100 100','aria-hidden':'true'});if(p===0)s.append(S('path',{d:'M23 23L77 77M77 23L23 77',stroke:'#cf5849','stroke-width':13,'stroke-linecap':'round',fill:'none'}));else s.append(S('circle',{cx:50,cy:50,r:31,stroke:'#3c83b9','stroke-width':12,fill:'none'}));b.append(s);b.setAttribute('aria-label','Square '+(i+1)+': '+(p===0?'X':'O'))}})}
function connectBoard(same,event){let board=$('classicBoard').querySelector('.connect-board');if(!same||!board){board=el('div','connect-board');for(let c=0;c<7;c++){let b=buttonMove('connect-col','column:'+c,'Drop disc in column '+(c+1));for(let r=0;r<6;r++)b.append(el('div','well'));board.append(b)}$('classicBoard').replaceChildren(board)}v.board.forEach((p,i)=>{let well=board.children[i%7].children[Math.floor(i/7)];if(well.dataset.p!==String(p)){well.dataset.p=String(p);well.replaceChildren();if(p>=0)well.append(el('div','disc p'+p+(event?.index===i?' fresh':'')))}well.firstChild?.classList.toggle('win',v.line.includes(i))})}
function dotsBoard(same,event){let board=$('classicBoard').querySelector('.dots-board');if(!same||!board){board=el('div','dots-board');for(let r=0;r<9;r++)for(let c=0;c<9;c++){if(!(r%2)&&!(c%2))board.append(el('i','classic-dot'));else if(!(r%2)){let i=r/2*4+(c-1)/2;board.append(buttonMove('edge h','h:'+i,'Horizontal line '+(i+1)))}else if(!(c%2)){let i=(r-1)/2*5+c/2;board.append(buttonMove('edge v','v:'+i,'Vertical line '+(i+1)))}else{let box=el('div','claim');box.dataset.box=(r-1)/2*4+(c-1)/2;board.append(box)}}$('classicBoard').replaceChildren(board)}for(let b of board.querySelectorAll('[data-move]')){let [k,i]=b.dataset.move.split(':'),p=v[k][i];b.classList.toggle('filled',p>=0);if(p>=0)b.style.setProperty('--pc',pc(p))}for(let b of board.querySelectorAll('[data-box]')){let p=v.boxes[b.dataset.box];if(b.dataset.p===String(p))continue;b.dataset.p=String(p);b.classList.toggle('owned',p>=0);b.textContent=p>=0?String(p+1):'';if(p>=0)b.style.setProperty('--pc',pc(p))}}
function renderBoard(same,event){classicBoardGame=v.game;if(v.game==='snake')snakeBoard(same,event);else if(v.game==='ttt')tttBoard(same,event);else if(v.game==='connect')connectBoard(same,event);else dotsBoard(same,event)}

function reset(){classicBoardGame='';lastKey='';lastRound=0}
function paint(){
 let root=$('classicBoard'),key=v.round+':'+v.rev,changed=key!==lastKey;
 let same=classicBoardGame===v.game&&lastRound===v.round&&root.childElementCount>0;
 if(changed){let event=same?v.event:null;renderBoard(same,event);lastKey=key;lastRound=v.round;return event}
 return null
}
function refreshControls(){
 let ok=v.turn===seat&&v.winner===null&&!pending&&!animating,moves=ClassicGames.available(v);
 for(let b of $('classicBoard').querySelectorAll('button[data-move]')){
  let selectable=ok&&moves.includes(b.dataset.move);
  if(b.classList.contains('pawn')||b.classList.contains('waiting-pawn')){
   let i=Number(b.dataset.move.slice(5)),atStart=v.positions[i]===0;
   selectable=selectable&&(b.classList.contains('waiting-pawn')===atStart);
   b.classList.toggle('selectable',selectable);b.tabIndex=selectable?0:-1;
  }
  b.disabled=!selectable;
 }
 $('classicRoll').disabled=!ok||!moves.includes('roll');
 let choosing=v.game==='snake'&&v.pendingDice!==null;
 show('classicCoinChoices',choosing);
 txt('classicCoinChoices',choosing?(ok?'Tap a glowing coin on the board or at Start.':'Waiting for '+names[v.turn]+' to choose a coin.'):'');
}
return {paint,reset,refreshControls,dice,reduced,preview};
})();
