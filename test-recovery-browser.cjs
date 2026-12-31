'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),fs=require('node:fs');
const PORT=3218,URL='http://127.0.0.1:'+PORT,delay=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{let server=spawn(process.execPath,['server.cjs'],{env:{...process.env,PORT:String(PORT),NODE_ENV:'test',GC_DEAD_MS:'2500',GC_WAIT_MS:'1300',GC_TTL_MS:'60000'},stdio:'inherit'}),browser,errors=[];
try{
 for(let i=0;i<100;i++){try{if((await fetch(URL+'/health')).ok)break}catch{}await delay(100)}
 browser=await chromium.launch({headless:true,...(fs.existsSync(chromium.executablePath())?{executablePath:chromium.executablePath()}:{}),args:['--no-sandbox']});
 for(const game of ['heart','call']){
  const contexts=await Promise.all(Array.from({length:4},(_,i)=>browser.newContext({viewport:i===2?{width:390,height:844}:{width:1280,height:900},isMobile:i===2,hasTouch:i===2})));
  const pages=await Promise.all(contexts.map(c=>c.newPage()));for(const p of pages)p.on('pageerror',e=>errors.push(e.message));
  const choose=game==='heart'?'#chooseHeart':'#chooseCall';
  for(const [i,p] of pages.entries()){await p.goto(URL);await p.click(choose);await p.fill('#name','Friend '+i)}
  const host=pages[0];await host.click('#create');await host.locator('#lobby').waitFor();const code=(await host.locator('#roomCode').textContent()).trim();assert.match(code,/^[A-Z2-9]{6}$/);
  for(const p of pages.slice(1)){await p.fill('#code',code);await p.click('#join');await p.locator('#lobby').waitFor()}
  await host.waitForFunction(()=>!document.querySelector('#start').disabled);await host.click('#start');
  await Promise.all(pages.map(p=>p.waitForFunction(()=>v&&v.hand?.length===13&&!animating)));
  const target=pages[2],before=await target.evaluate(()=>({hand:v.hand,seat,rev:v.rev,room,token}));
  await target.reload();await target.waitForFunction(()=>v&&v.hand?.length===13&&!animating);assert.deepEqual(await target.evaluate(()=>({hand:v.hand,seat,rev:v.rev,room,token})),before);
  const saved=await target.evaluate(()=>GameRecovery.find(room));assert(saved.recoveryCode);
  await target.context().setOffline(true);
  await host.waitForFunction(()=>roomData.players[2].canTakeover===true,{},{timeout:15000});
  const row=host.locator('.recovery-panel .recovery-row').filter({hasText:'Friend 2'});await row.getByRole('button',{name:'Enable temporary bot'}).click();await host.waitForFunction(()=>roomData.players[2].temporaryBot);
  await target.context().setOffline(false);
  await host.waitForFunction(()=>roomData.players[2].status==='connected',{},{timeout:20000});assert.equal(await target.evaluate(()=>seat),before.seat);
  // Close the tab entirely and revisit the homepage; saved seat is recoverable from the dashboard.
  await target.close();const reopened=await contexts[2].newPage();reopened.on('pageerror',e=>errors.push(e.message));await reopened.goto(URL);const resumable=reopened.locator('.recovery-dashboard .recovery-row').filter({hasText:code});await resumable.getByRole('button',{name:'Resume',exact:true}).click();await reopened.waitForFunction(()=>v&&seat===2);
  const fresh=await browser.newContext(),newPage=await fresh.newPage();newPage.on('pageerror',e=>errors.push(e.message));await newPage.goto(URL);await newPage.getByRole('button',{name:'Recover from another device'}).click();const dialog=newPage.locator('.recovery-dialog');await dialog.getByLabel('Room code').fill(code);await dialog.getByLabel('Private recovery code').fill(saved.recoveryCode);await dialog.getByRole('button',{name:'Recover seat'}).click();await newPage.waitForFunction(()=>v&&seat===2);assert.equal(await newPage.evaluate(()=>room),code);assert.notEqual(await newPage.evaluate(()=>token),saved.token);await reopened.waitForFunction(()=>mode===null,{},{timeout:15000});
  // Explicit temporary departure returns to dashboard; resuming does not create a new seat.
  await newPage.click('#home');await newPage.getByRole('button',{name:'Leave temporarily'}).click();await newPage.locator('#choose').waitFor();await newPage.locator('.recovery-dashboard .recovery-row').filter({hasText:code}).getByRole('button',{name:'Resume',exact:true}).click();await newPage.waitForFunction(()=>v&&seat===2);
  assert(await newPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  // Keep the original seat while creating another room in the same browser.
  await newPage.click('#home');await newPage.getByRole('button',{name:'Leave temporarily'}).click();await newPage.locator('#choose').waitFor();await newPage.click(game==='heart'?'#chooseCall':'#chooseHeart');await newPage.click('#create');await newPage.locator('#lobby').waitFor();const second=(await newPage.locator('#roomCode').textContent()).trim();assert.notEqual(second,code);await newPage.click('#home');await newPage.getByRole('button',{name:'Leave temporarily'}).click();await newPage.locator('#choose').waitFor();assert.equal(await newPage.locator('.recovery-dashboard .recovery-row').count(),2);assert(await newPage.locator('.recovery-dashboard .recovery-row').filter({hasText:code}).isVisible());assert(await newPage.locator('.recovery-dashboard .recovery-row').filter({hasText:second}).isVisible());

  console.log('PASS:',game,'four real browser contexts, mobile refresh, network outage, temporary bot, reopen, device recovery, old controller rejection, temporary exit');
  await fresh.close();await Promise.all(contexts.map(c=>c.close()));
 }
 assert.deepEqual(errors,[]);
}finally{await browser?.close();server.kill()}})().catch(e=>{console.error(e);process.exitCode=1})
