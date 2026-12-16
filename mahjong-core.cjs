(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.ClubMahjong=api})(typeof globalThis!=='undefined'?globalThis:this,()=>{
'use strict';
const layouts={turtle:'Turtle',dragon:'Dragon',cat:'Cat',fortress:'Fortress',crab:'Crab',spider:'Spider'};
const rules='Match pairs of free tiles to clear all 144 tiles. A tile is free if no remaining tile overlaps it from a higher layer and at least one of its left or right sides is open. Identical tiles match; any two flowers match, and any two seasons match. Every new deal has a verified solution. A wrong pair is never removed. Hint highlights an available pair; Undo restores the last pair or shuffle. Shuffle rearranges only the remaining tiles into a solvable configuration. Six original layouts are inspired by Mahjong Titans, not copies of the Windows artwork.';
const ranks=['One','Two','Three','Four','Five','Six','Seven','Eight','Nine'];
const faces=[...['Dots','Bamboo','Characters'].flatMap(g=>ranks.map((n,i)=>({group:g,rank:i+1,label:n+' '+g}))),...['East','South','West','North'].map(label=>({group:'Wind',label})),...['Red','Green','White'].map(label=>({group:'Dragon',label:label+' Dragon'})),...['Plum','Orchid','Chrysanthemum','Bamboo'].map(label=>({group:'Flower',label:label+' Flower'})),...['Spring','Summer','Autumn','Winter'].map(label=>({group:'Season',label}))];
const matchKey=f=>f>=38?'season':f>=34?'flower':f;
function rect(out,z,x,y,w,h){for(let j=0;j<h;j++)for(let i=0;i<w;i++)out.push({x:x+2*i,y:y+2*j,z})}
function rows(out,z,widths,cx=14,cy=0){for(let y=0;y<widths.length;y++){let w=widths[y];rect(out,z,cx-w+1,cy+y*2,w,1)}}
function layout(name='turtle'){
 let a=[];
 switch(name){
 case 'turtle':
  rows(a,0,[12,8,10,12,12,10,8,12],14,0); // 84
  rect(a,0,-1,7,1,1);rect(a,0,29,7,2,1); // 87
  rect(a,1,9,2,6,6);rect(a,2,11,4,4,4);rect(a,3,13,6,2,2);rect(a,4,14,7,1,1);break;
 case 'dragon':
  rows(a,0,[6,10,14,14,14,14,10,6]); // 88
  rect(a,1,7,2,8,4);rect(a,2,9,4,6,3);rect(a,3,13,5,2,3);break;
 case 'cat':
  rows(a,0,[10,10,12,12,12,12,10,10]); // 88
  rect(a,1,7,2,8,4);rect(a,2,9,4,6,3);rect(a,3,9,4,1,3);rect(a,3,19,4,1,3);break;
 case 'fortress':
  rect(a,0,3,0,12,8);rect(a,1,5,2,10,4);rect(a,2,11,4,4,2);break;
 case 'crab':
  rows(a,0,[6,10,14,14,14,14,10,6]);rect(a,1,3,4,5,4);rect(a,1,17,4,5,4);rect(a,2,5,6,3,2);rect(a,2,19,6,3,2);rect(a,3,7,7,1,2);rect(a,3,21,7,1,2);break;
 case 'spider':
  rows(a,0,[8,12,12,12,12,12,12,8]);rect(a,1,7,2,8,5);rect(a,2,11,4,4,3);rect(a,3,13,6,2,2);break;
 default:throw Error('Unknown Mahjong layout');
 }
 if(a.length!==144)throw Error('Invalid layout size '+name+' '+a.length);
 return a.map((t,id)=>({...t,id}));
}
function geometry(tiles){return tiles.map(t=>({above:tiles.filter(u=>u.z>t.z&&Math.abs(u.x-t.x)<2&&Math.abs(u.y-t.y)<2).map(u=>u.id),left:tiles.filter(u=>u.z===t.z&&u.x===t.x-2&&Math.abs(u.y-t.y)<2).map(u=>u.id),right:tiles.filter(u=>u.z===t.z&&u.x===t.x+2&&Math.abs(u.y-t.y)<2).map(u=>u.id)}))}
function free(g,active,id){return active[id]&&!g[id].above.some(i=>active[i])&&(!g[id].left.some(i=>active[i])||!g[id].right.some(i=>active[i]))}
function shuffle(a,random){for(let i=a.length-1;i>0;i--){let j=Math.min(i,Math.floor(random()*(i+1)));[a[i],a[j]]=[a[j],a[i]]}return a}
function removalOrder(g,remaining,random=Math.random){let base=remaining.slice(),count=base.filter(Boolean).length;if(count%2)return null;
 // Geometry-only constructive solver. Each trial removes two legal tiles; prefer
 // higher layers and allow varied side choices. Bounded retries avoid a frozen UI.
 for(let attempt=0;attempt<160;attempt++){let active=base.slice(),out=[];while(out.length<count/2){let f=[];for(let i=0;i<active.length;i++)if(free(g,active,i))f.push(i);if(f.length<2)break;shuffle(f,random);let i=f[0],j=f[1];active[i]=active[j]=false;out.push([i,j])}if(out.length===count/2)return out}
 return null
}
function allFaces(){let a=[];for(let f=0;f<34;f++)for(let i=0;i<4;i++)a.push(f);for(let f=34;f<42;f++)a.push(f);return a}
function facePairs(list,random){let groups=new Map();for(let f of list){let k=matchKey(f);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(f)}let out=[];for(let a of groups.values()){if(a.length%2)return null;shuffle(a,random);for(let i=0;i<a.length;i+=2)out.push([a[i],a[i+1]])}return shuffle(out,random)}
function distribute(s,pairs,order,random){for(let k=0;k<order.length;k++){let [a,b]=order[k],p=pairs[k];if(random()<.5)[p[0],p[1]]=[p[1],p[0]];s.tiles[a].face=p[0];s.tiles[b].face=p[1]}}
function snapshot(s){return {active:s.active.slice(),faces:s.tiles.map(t=>t.face),moves:s.moves,shuffles:s.shuffles,winner:s.winner}}
function record(s){s.undo.push(snapshot(s));if(s.undo.length>160)s.undo.shift()}
function restore(s,h){s.active=h.active;s.tiles.forEach((t,i)=>t.face=h.faces[i]);s.moves=h.moves;s.shuffles=h.shuffles;s.winner=h.winner}
function start(name='turtle',random=Math.random){let tiles=layout(name),g=geometry(tiles),active=tiles.map(()=>true),order=removalOrder(g,active,random);if(!order)throw Error('Unable to construct a solvable layout');let s={game:'mahjong',layout:name,n:1,turn:0,tiles,g,active,moves:0,shuffles:0,hints:0,undo:[],winner:null,rev:0,event:null,log:'Find two matching free tiles.',initial:null};distribute(s,facePairs(allFaces(),random),order,random);s.initial=snapshot(s);return s}
function available(s){let a=[];for(let i=0;i<s.active.length;i++)if(free(s.g,s.active,i))a.push(i);return a}
function pairs(s){let grouped=new Map(),out=[];for(let i of available(s)){let k=matchKey(s.tiles[i].face);if(!grouped.has(k))grouped.set(k,[]);let a=grouped.get(k);for(let j of a)out.push([j,i]);a.push(i)}return out}
function hint(s){return pairs(s)[0]||null}
function move(s,m,random=Math.random){
 if(typeof m!=='string'||m.length>40)return false;
 if(m==='restart'){restore(s,{...s.initial,active:s.initial.active.slice(),faces:s.initial.faces.slice()});s.undo=[];s.hints=0;s.log='Original deal restored.';s.event={type:'restart'};s.rev++;return true}
 if(m==='undo'){if(!s.undo.length)return false;restore(s,s.undo.pop());s.log='Last action undone.';s.event={type:'undo'};s.rev++;return true}
 if(s.winner!==null)return false;
 if(m==='hint'){let p=hint(s);if(!p)return false;s.hints++;s.event={type:'hint',ids:p};s.log='A matching free pair is highlighted.';s.rev++;return true}
 if(m==='shuffle'){let order=removalOrder(s.g,s.active,random),p=facePairs(s.tiles.filter(t=>s.active[t.id]).map(t=>t.face),random);if(!order||!p){s.log='Remaining geometry cannot be shuffled into a solution. Undo a previous pair or restart.';s.event={type:'blocked'};s.rev++;return true}record(s);distribute(s,p,order,random);s.shuffles++;s.event={type:'shuffle'};s.log='Remaining tiles reshuffled into a solvable deal.';s.rev++;return true}
 let q=/^pair:(\d+):(\d+)$/.exec(m);if(!q)return false;let a=+q[1],b=+q[2];if(a===b||!s.tiles[a]||!s.tiles[b]||!free(s.g,s.active,a)||!free(s.g,s.active,b)||matchKey(s.tiles[a].face)!==matchKey(s.tiles[b].face))return false;record(s);s.active[a]=s.active[b]=false;s.moves++;s.event={type:'pair',ids:[a,b]};if(!s.active.some(Boolean)){s.winner=0;s.log='All 144 tiles cleared!'}else s.log=pairs(s).length?'Pair matched.':'No free matches. Undo or shuffle to continue.';s.rev++;return true
}
function view(s){let f=available(s),p=pairs(s);return {game:'mahjong',layout:s.layout,n:1,turn:0,tiles:s.tiles.filter(t=>s.active[t.id]).map(t=>({...t,free:f.includes(t.id)})),remaining:s.active.filter(Boolean).length,freeCount:f.length,pairCount:p.length,moves:s.moves,hints:s.hints,shuffles:s.shuffles,canUndo:s.undo.length>0,winner:s.winner,rev:s.rev,event:s.event,log:s.log}}
return {layouts,rules,faces,layout,geometry,free,matchKey,allFaces,removalOrder,start,move,view,pairs};
});
