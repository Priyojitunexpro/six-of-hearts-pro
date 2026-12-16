'use strict';
const MahjongUI=(()=>{
const C=ClubMahjong,NS='http://www.w3.org/2000/svg';
let state=null,selected=null,hinted=[],nodes=new Map(),layoutName='turtle',started=0,elapsed=0,timer=null,zoom=1,sound=false,audio=null,animating=false,epoch=0,notice='';
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const $m=id=>document.getElementById(id);
function element(tag,cls,text){let e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function svg(tag,attrs={}){let e=document.createElementNS(NS,tag);for(let [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e}
function path(d,stroke='#315a4c',width=2.5,fill='none'){return svg('path',{d,fill,stroke,'stroke-width':width,'stroke-linecap':'round','stroke-linejoin':'round'})}
function circle(cx,cy,r,fill,stroke='none',w=1){return svg('circle',{cx,cy,r,fill,stroke,'stroke-width':w})}
function txt(x,y,t,fill='#35574c',size=13){let e=svg('text',{x,y,fill,'font-size':size,'font-weight':700,'text-anchor':'middle','font-family':'Georgia,serif'});e.textContent=t;return e}
const ink={green:'#24684f',red:'#a43a36',blue:'#305e89',black:'#34423c',gold:'#b68745'};
const spots={1:[[22,28]],2:[[22,16],[22,40]],3:[[12,12],[22,28],[32,44]],4:[[12,15],[32,15],[12,41],[32,41]],5:[[12,15],[32,15],[22,28],[12,41],[32,41]],6:[[12,11],[32,11],[12,28],[32,28],[12,45],[32,45]],7:[[12,11],[32,11],[12,28],[22,28],[32,28],[12,45],[32,45]],8:[[12,10],[32,10],[12,22],[32,22],[12,34],[32,34],[12,46],[32,46]],9:[[10,12],[22,12],[34,12],[10,28],[22,28],[34,28],[10,44],[22,44],[34,44]]};
const numeral=['','M12 18H32','M13 13H31M10 23H34','M12 10H32M14 17H30M10 25H34','M11 10H33V25H11ZM18 10V20L14 23M26 10V21H32','M13 10H32M12 17H29V25M10 26H34M22 10L19 25','M22 7L24 11M11 14H33M18 19L12 26M27 19L33 26','M11 14L33 11M23 8V25Q23 28 34 26','M20 10Q18 20 11 26M25 10Q27 21 34 26','M14 12H29V24Q29 28 34 26M22 8Q23 19 12 26'];
const marks={East:'M9 12H35M22 7V43M12 19H32V32H12ZM12 25H32M22 32L10 42M22 32L34 42',South:'M10 12H34M22 7V18M11 20H33V45M11 20V45M16 25L19 29M28 25L25 29M15 31H29M14 36H30M22 29V42',West:'M8 12H36M11 20H33V42H11ZM18 12V30L14 34M26 12V31H33',North:'M16 10V43M8 22H16M8 38L16 34M25 10V39Q25 43 35 40M25 23L35 16',Red:'M22 7V48M9 18H35V35H9Z',Green:'M10 12L19 8M13 17L19 22L10 30M24 8L33 13L26 19L35 27M14 31H30M17 31V38M27 31V38M13 38H31M19 39L12 47M25 39L34 47'};
const artCache=new Map();
function faceArt(f){
 if(artCache.has(f))return artCache.get(f).cloneNode(true);
 let a=C.faces[f],g=svg('svg',{viewBox:'0 0 44 56','aria-hidden':'true',focusable:'false'}),rank=a.rank;
 if(a.group==='Dots'){
  let r=rank===1?14:rank>=8?4.7:rank>=6?5.3:6;
  for(let [i,[x,y]] of spots[rank].entries()){let color=rank===1?ink.green:[ink.blue,ink.red,ink.green][(i+Math.floor(rank/3))%3];g.append(circle(x,y,r,'none',color,1.6),circle(x,y,r*.62,color),circle(x,y,r*.28,'#faf4df'));if(rank===1){for(let j=0;j<8;j++){let t=j*Math.PI/4;g.append(circle(x+Math.cos(t)*10,y+Math.sin(t)*10,1.1,ink.red))}}}
 }else if(a.group==='Bamboo'){
  if(rank===1){g.append(path('M9 44Q23 34 32 13M13 39Q5 28 15 20M23 29Q37 29 37 18',ink.green,2.1),path('M13 26Q8 12 22 10Q29 2 35 11L31 19Q37 33 21 35Q12 36 13 26Z',ink.green,1.5,'#63966b'),circle(29,11,2.8,ink.red),circle(30,10,1,'#fff'),path('M22 18Q17 23 24 28L29 21',ink.gold,2.4),path('M35 11L40 13L35 16',ink.red,1.1,ink.red))}
  else for(let [i,[x,y]] of spots[rank].entries()){let col=(i===Math.floor(rank/2)&&rank%2)?ink.red:ink.green,len=rank>=8?9:rank>=6?12:15;g.append(path('M'+x+' '+(y-len/2)+'V'+(y+len/2),col,4.3),path('M'+(x-3)+' '+(y-len/4)+'H'+(x+3)+'M'+(x-3)+' '+(y+len/4)+'H'+(x+3),col,1.4),path('M'+(x-1)+' '+(y-len/2+1)+'V'+(y+len/2-1),'#f6f0d0',.7))}
 }else if(a.group==='Characters'){
  g.append(path(numeral[rank],ink.black,2.3),path('M10 31H34M17 28V34M27 28V34M14 36H30V43H14ZM22 35V49M11 46H33V51M16 48L27 46M27 45L31 50',ink.red,1.9));
 }else if(a.group==='Wind'){
  g.append(path(marks[a.label],ink.black,2.1),txt(22,53,a.label[0],ink.gold,7))
 }else if(a.group==='Dragon'){
  let color=a.label.startsWith('Red')?ink.red:a.label.startsWith('Green')?ink.green:ink.blue;
  if(a.label.startsWith('White'))g.append(svg('rect',{x:9,y:10,width:26,height:36,rx:2,fill:'none',stroke:color,'stroke-width':2.7}),svg('rect',{x:13,y:14,width:18,height:28,rx:1,fill:'none',stroke:color,'stroke-width':.9}),...[[10,11],[34,11],[10,45],[34,45]].map(([x,y])=>circle(x,y,2.2,ink.gold)));else g.append(path(marks[a.label.split(' ')[0]],color,3));
 }else{
  let i=f>=38?f-38:f-34,col=[ink.red,ink.blue,ink.gold,ink.green][i];
  g.append(path('M15 48Q23 35 22 18M22 35Q9 27 7 39Q14 43 22 35M22 28Q35 20 37 32Q30 37 22 28',ink.green,1.8,'#71976a'));
  if(a.group==='Flower'){for(let j=0;j<5+i;j++){let t=j*2*Math.PI/(5+i);g.append(svg('ellipse',{cx:22+Math.cos(t)*7,cy:16+Math.sin(t)*7,rx:5.3,ry:8,transform:'rotate('+(t*180/Math.PI+90)+' '+(22+Math.cos(t)*7)+' '+(16+Math.sin(t)*7)+')',fill:col,stroke:'#f5e8cd','stroke-width':.7}))}g.append(circle(22,16,3.6,'#d5b14e'))}
  else if(i===0)g.append(circle(22,16,10,'#a5c791'),path('M13 17Q22 3 31 17Q22 30 13 17',ink.green,1.2,'#6f9c6c'));
  else if(i===1){g.append(circle(22,15,7,ink.gold));for(let j=0;j<8;j++){let t=j*Math.PI/4;g.append(path('M'+(22+Math.cos(t)*10)+' '+(15+Math.sin(t)*10)+'L'+(22+Math.cos(t)*14)+' '+(15+Math.sin(t)*14),ink.gold,1.5))}}
  else if(i===2)g.append(path('M22 5L27 12L35 10L30 19L34 24L22 22L12 25L14 18L8 10L17 12Z',ink.red,1.5,'#c78b48'));
  else g.append(path('M22 4V26M12 9L32 21M12 21L32 9M18 6L22 10L26 6M18 24L22 20L26 24',ink.blue,2));
  g.append(txt(6,9,String(i+1),col,8),txt(22,54,a.group==='Flower'?'FLOWER':'SEASON',ink.black,5.5))
 }
 if(rank)g.append(txt(4,7,String(rank),ink.black,6));
 artCache.set(f,g.cloneNode(true));return g
}
function announce(s){notice=s;$m('mjMessage').textContent=s}
function clock(){let ms=state&&state.winner===null?elapsed+Math.max(0,performance.now()-started):elapsed,sec=Math.floor(ms/1000);return String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')}
function playSound(kind){if(!sound)return;try{audio??=new(window.AudioContext||window.webkitAudioContext)();audio.resume();let t=audio.currentTime;for(let [i,f] of (kind==='win'?[440,554,659,880]:kind==='match'?[620,830]:kind==='error'?[160]:[380]).entries()){let o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.value=f;o.connect(g);g.connect(audio.destination);let k=t+i*.055;g.gain.setValueAtTime(0,k);g.gain.linearRampToValueAtTime(.055,k+.009);g.gain.exponentialRampToValueAtTime(.001,k+.14);o.start(k);o.stop(k+.16)}}catch{}}
function setTile(b,t){let face=b.querySelector('.mj-face');if(b.dataset.face!==String(t.face)){b.dataset.face=t.face;face.replaceChildren(faceArt(t.face))}b.dataset.free=String(t.free);b.disabled=!t.free||animating;b.setAttribute('aria-label',C.faces[t.face].label+', layer '+(t.z+1)+(t.free?', free':', blocked'));b.setAttribute('aria-pressed',String(selected===t.id));b.classList.toggle('mj-selected',selected===t.id);b.classList.toggle('mj-hinted',hinted.includes(t.id));b.tabIndex=t.free&&!animating?0:-1}
function update(animate=false){
 if(!state)return;let v=C.view(state);$m('mjRemaining').textContent=v.remaining;$m('mjPairs').textContent=v.pairCount;$m('mjMoves').textContent=v.moves;$m('mjTime').textContent=clock();$m('mjUndo').disabled=!v.canUndo||animating;$m('mjHint').disabled=!v.pairCount||animating||v.winner!==null;$m('mjShuffle').disabled=v.remaining<2||animating;$m('mjRestart').disabled=animating;$m('mjSound').setAttribute('aria-pressed',String(sound));$m('mjSound').textContent=sound?'Sound on':'Sound off';$m('mjLayoutTitle').textContent=C.layouts[v.layout];$m('mjProgress').style.width=(144-v.remaining)/144*100+'%';$m('mjProgress').parentNode.setAttribute('aria-valuenow',String(144-v.remaining));
 let active=new Set(v.tiles.map(t=>t.id));for(let [id,b] of nodes)if(!active.has(id)){b.remove();nodes.delete(id)}
 for(let t of v.tiles){let b=nodes.get(t.id);if(!b){b=element('button','mj-tile');b.type='button';b.dataset.id=t.id;b.style.setProperty('--x',t.x);b.style.setProperty('--y',t.y);b.style.setProperty('--z',t.z);b.style.zIndex=String(t.z*1000+t.y*20+t.x+40);b.append(element('span','mj-tile-base'),element('span','mj-face'));b.onclick=()=>chooseTile(t.id);$m('mjBoard').append(b);nodes.set(t.id,b);if(animate&&!reduced.matches)b.classList.add('mj-enter')}setTile(b,t)}
 let win=v.winner!==null;$m('mjWin').classList.toggle('hidden',!win);$m('mjNoMoves').classList.toggle('hidden',win||v.pairCount>0);if(win){$m('mjFinal').textContent=clock()+' · '+v.moves+' pairs · '+v.hints+' hints · '+v.shuffles+' shuffles';try{let key='gameclub-mahjong-best:'+layoutName,old=Number(localStorage.getItem(key));if(!old||elapsed<old)localStorage.setItem(key,String(elapsed));let best=Math.min(old||Infinity,elapsed);$m('mjRecord').textContent='Best time: '+Math.floor(best/60000)+'m '+Math.floor(best/1000)%60+'s'}catch{}}
 if(!notice)announce(v.log)
}
function chooseTile(id){if(!state||animating||state.winner!==null||!C.free(state.g,state.active,id))return;hinted=[];if(selected===id){selected=null;announce('Select a matching free tile.');update();return}if(selected===null){selected=id;playSound('select');announce('Selected '+C.faces[state.tiles[id].face].label+'. Choose its match.');update();return}
 let a=selected;if(C.matchKey(state.tiles[a].face)!==C.matchKey(state.tiles[id].face)){playSound('error');nodes.get(id)?.classList.add('mj-wrong');setTimeout(()=>nodes.get(id)?.classList.remove('mj-wrong'),300);selected=id;announce('These tiles do not match. New tile selected.');update();return}
 if(!C.move(state,'pair:'+a+':'+id))return;selected=null;animating=true;let g=epoch;for(let t of [a,id]){let b=nodes.get(t);if(b){b.disabled=true;b.classList.add('mj-remove')}}for(let b of nodes.values())b.disabled=true;playSound('match');announce(state.log);if(state.winner!==null){elapsed+=performance.now()-started;clearInterval(timer);playSound('win')}
 setTimeout(()=>{if(g!==epoch)return;animating=false;update();if(state.winner===null){let first=C.view(state).tiles.find(t=>t.free);if(first&&document.activeElement===document.body)nodes.get(first.id)?.focus({preventScroll:true})}},reduced.matches?0:230);
}
function command(m){if(!state||animating)return;let won=state.winner!==null;if(!C.move(state,m))return;selected=null;hinted=m==='hint'?state.event.ids:[];announce(state.log);if(m==='restart'){elapsed=0;started=performance.now();clearInterval(timer);timer=setInterval(()=>{$m('mjTime').textContent=clock()},1000)}else if(won&&state.winner===null){started=performance.now();clearInterval(timer);timer=setInterval(()=>{$m('mjTime').textContent=clock()},1000)}if(m==='shuffle'&&state.event.type==='shuffle'){$m('mjBoard').classList.remove('mj-shuffling');void $m('mjBoard').offsetWidth;$m('mjBoard').classList.add('mj-shuffling');setTimeout(()=>$m('mjBoard').classList.remove('mj-shuffling'),350)}playSound('select');update(m==='restart'||m==='undo')}
function stop(){epoch++;clearInterval(timer);timer=null;state=null;animating=false;selected=null;hinted=[];nodes.clear();$m('mjBoard').replaceChildren()}
function applyZoom(){let board=$m('mjBoard');board.style.setProperty('--zoom',zoom);$m('mjZoomLabel').textContent=Math.round(zoom*100)+'%';$m('mjZoomOut').disabled=zoom<=1;$m('mjZoomIn').disabled=zoom>=2.5}
function start(name){stop();layoutName=name;state=C.start(name);notice='';started=performance.now();elapsed=0;zoom=1;$m('mjBoard').dataset.layout=name;applyZoom();update(true);timer=setInterval(()=>{$m('mjTime').textContent=clock()},1000)}
function init(){try{sound=localStorage.getItem('gameclub-mahjong-sound')==='on'}catch{};for(let [id,m] of [['mjHint','hint'],['mjUndo','undo'],['mjShuffle','shuffle'],['mjRestart','restart']])$m(id).onclick=()=>{if(m!=='restart'||confirm('Restart this exact deal?'))command(m)};$m('mjNew').onclick=()=>start(layoutName);$m('mjWinNew').onclick=()=>start(layoutName);$m('mjSound').onclick=()=>{sound=!sound;try{localStorage.setItem('gameclub-mahjong-sound',sound?'on':'off')}catch{}playSound('select');update()};$m('mjZoomIn').onclick=()=>{zoom=Math.min(2.5,zoom+.25);applyZoom()};$m('mjZoomOut').onclick=()=>{zoom=Math.max(1,zoom-.25);applyZoom()};$m('mjFit').onclick=()=>{zoom=1;applyZoom();$m('mjViewport').scrollTo(0,0)};document.addEventListener('keydown',e=>{if(!state||$m('mahjongGame').classList.contains('hidden')||e.target.matches('input,select,textarea'))return;if(e.key==='Escape'){selected=null;hinted=[];update()}else if(e.key.toLowerCase()==='h'){e.preventDefault();command('hint')}else if(e.key.toLowerCase()==='u'){e.preventDefault();command('undo')}})}
function previews(){let root=$m('mjLayoutChoices');if(root.childElementCount)return;for(let [name,label] of Object.entries(C.layouts)){let b=element('button','mj-layout-choice');b.type='button';b.dataset.layout=name;b.setAttribute('aria-pressed',String(name===layoutName));let art=svg('svg',{viewBox:'-3 -3 37 21','aria-hidden':'true'});for(let t of C.layout(name).slice().sort((a,b)=>a.z-b.z||a.y-b.y||a.x-b.x)){let x=t.x-t.z*.26,y=t.y-t.z*.24;art.append(svg('rect',{x,y:y+.26,width:1.92,height:1.92,rx:.15,fill:'#426b58',stroke:'#234839','stroke-width':.1}),svg('rect',{x,y,width:1.92,height:1.78,rx:.14,fill:['#d9d9b5','#e7e4c8','#f1ecd5','#fff7dc','#fffdf2'][t.z],stroke:'#8a9c7d','stroke-width':.11}))}b.append(art,element('strong','',label),element('span','','144 tiles'));b.onclick=()=>{layoutName=name;for(let x of root.children)x.setAttribute('aria-pressed',String(x===b));$m('mjStart').textContent='Play '+label};root.append(b)}}
return {init,start,stop,previews,getLayout:()=>layoutName};
})();
