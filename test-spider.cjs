'use strict';
const assert=require('node:assert/strict'),C=require('./spider-core.cjs'),fs=require('node:fs'),vm=require('node:vm');
const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
for(let level of [1,2,4]){
 for(let seed=1;seed<=30;seed++){
  let s=C.start(level,rng(seed)),v=C.view(s),all=s.tableau.flat().map(x=>x.c).concat(s.stock);
  assert.equal(all.length,104);assert.equal(new Set(all).size,104);assert.equal(new Set(all.map(C.suit)).size,level);assert.equal(v.stockCount,50);assert.deepEqual(s.tableau.map(x=>x.length),[6,6,6,6,5,5,5,5,5,5]);assert(s.tableau.every(h=>h.at(-1).up&&h.slice(0,-1).every(x=>!x.up)));assert(v.tableau.every(h=>h.slice(0,-1).every(x=>x.c===null)));
  for(let suit of new Set(all.map(C.suit)))for(let rank=1;rank<=13;rank++)assert.equal(all.filter(c=>C.rank(c)===rank&&C.suit(c)===suit).length,8/level);
  let before=JSON.stringify(s.tableau),stock=s.stock.slice();assert(C.move(s,'deal'));assert.equal(s.stock.length,40);assert.equal(s.moves,1);assert.equal(s.score,499+100*s.completed.length);assert(C.move(s,'undo'));assert.equal(JSON.stringify(s.tableau),before);assert.deepEqual(s.stock,stock);assert(C.move(s,'restart'));assert.equal(JSON.stringify(s.tableau),before);
  for(let n=0;n<100&&s.winner===null;n++){let h=C.hint(s),a=C.legal(s);if(h){assert(a.some(m=>m.i===h.i&&m.j===h.j&&m.k===h.k));assert(C.move(s,'move:'+h.i+':'+h.j+':'+h.k))}else if(C.canDeal(s))assert(C.move(s,'deal'));else break;assert.equal(s.tableau.flat().length+s.stock.length+13*s.completed.length,104)}
 }
 console.log('PASS: '+level+' suit mode: 30 seeded deals, stock, legal moves, conservation, undo and restart')
}
let s=C.start(4,rng(7));const up=(...cards)=>cards.map(c=>({c,up:true}));s.tableau=[up(10,22),up(11),[],[],[],[],[],[],[],[]];assert(!C.source(s,0,0),'mixed suit run cannot move');assert(C.destinations(s,0,1).includes(1));assert(!C.move(s,'deal'),'cannot deal into empty column');assert(!C.move(s,'move:0:0:1'));assert(C.move(s,'move:0:1:1'));assert.equal(s.tableau[1].length,2);
s=C.start(1,rng(1));s.tableau=[up(12,11,10,9,8,7,6,5,4,3,2,1),up(0),[],[],[],[],[],[],[],[]];s.stock=[];s.completed=Array(7).fill(0);assert(C.move(s,'move:1:0:0'));assert.equal(s.completed.length,8);assert.equal(s.winner,0);assert.equal(s.tableau.flat().length,0);assert.equal(s.score,599);assert(C.move(s,'undo'));assert.equal(s.winner,null);assert.equal(s.completed.length,7);assert.equal(s.tableau[0].length,12);assert.equal(s.tableau[1].length,1);
s=C.start(1,rng(2));s.tableau=[ [{c:8,up:false},{c:0,up:true}],up(1),[],[],[],[],[],[],[],[] ];assert(C.move(s,'move:0:1:1'));assert(s.tableau[0][0].up);
new vm.Script(fs.readFileSync('public/spider-ui.js','utf8'));let html=fs.readFileSync('public/index.html','utf8');assert(html.includes('id="choose-spider"'));assert(html.includes('id="spiderRules"'));console.log('PASS: mixed-suit restrictions, empty-column stock rule, auto-collection, win, reveal and UI syntax');
