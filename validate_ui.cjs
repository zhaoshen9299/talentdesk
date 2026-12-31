const {spawn}=require('node:child_process');const fs=require('node:fs');const path=require('node:path');const assert=require('node:assert/strict');
const root=__dirname, out=path.join(root,'验收'); fs.mkdirSync(out,{recursive:true});
fs.mkdirSync(path.join(root,'data'),{recursive:true});
const work=fs.mkdtempSync(path.join(root,'data','qa-ui-'));const port=Number(process.env.TALENTDESK_QA_PORT||8766);
const simulation=process.env.TALENTDESK_SIM==='1';
const child=spawn('python',['-u',path.join(root,'app.py'),'--port',String(port),'--db',path.join(work,'ui.sqlite'),...(simulation?['--simulate']:[])],{cwd:root,windowsHide:true,stdio:'pipe'});
const browser=spawn(process.env.TALENTDESK_BROWSER||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',['--headless=new','--disable-gpu','--disable-background-networking','--no-first-run','--no-default-browser-check','--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--user-data-dir='+path.join(work,'edge'),'--window-size=1440,1000','about:blank'],{windowsHide:true,stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function wait(fn,msg){for(let i=0;i<80;i++){try{if(await fn())return;}catch{};await sleep(200)}throw Error(msg)}
async function run(){
await wait(async()=>{const r=await fetch('http://127.0.0.1:'+port+'/api/health');return r.ok},'API unavailable');
const active=path.join(work,'edge','DevToolsActivePort');await wait(()=>fs.existsSync(active),'Edge devtools unavailable');const dp=fs.readFileSync(active,'utf8').split('\n')[0].trim();
const tabs=await (await fetch('http://127.0.0.1:'+dp+'/json/list')).json();const ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej});
let seq=1, pending=new Map(),errors=[];ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);if(p){if(m.error)p.reject(Error(JSON.stringify(m.error)));else p.resolve(m.result)}}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text)};
const cmd=(method,params={})=>new Promise((resolve,reject)=>{let id=seq++;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));setTimeout(()=>{if(pending.delete(id))reject(Error('CDP timeout '+method))},12000).unref()});
const ev=async expression=>{const r=await cmd('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
const click=s=>ev('document.querySelector('+JSON.stringify(s)+').click()');const has=t=>ev('document.body.innerText.includes('+JSON.stringify(t)+')');
const ensure=t=>wait(()=>has(t),'Missing UI text: '+t);
async function screenshot(name){const r=await cmd('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(r.data,'base64'))}
await cmd('Page.enable');await cmd('Runtime.enable');await cmd('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await cmd('Page.navigate',{url:'http://127.0.0.1:'+port+'/'});await ensure('登录经营工作台');await click('#login-form button[type=submit]');if(simulation){
  await ensure('年度模拟');await ensure('模拟·青柠');
  await ensure('经营趋势');await ensure('回款安排');
  await screenshot('12-新版经营驾驶舱');
  for(const key of ['rev','net','profit','out']){
    const selector='[data-act=drill][data-id='+key+']';
    const value=await ev("document.querySelector('"+selector+" .number').innerText");
    await click(selector);assert.ok(await ev("document.querySelector('.modal-head').innerText.includes('"+value+"')"));
    await click('[data-act=close]');
  }
  await click('[data-id=age0]');await ensure('约定回款日');await screenshot('13-逾期明细');
  await click('#modal [data-act=deal-detail]');await ensure('商务合作详情');await click('[data-act=close]');
  await ev("document.querySelector('[data-act=period][data-id=\"2026-11\"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))");
  assert.equal(await ev("document.querySelector('#month').value"),'2026-11');
  await click('[data-id=works]');await ensure('快照日期');await click('[data-act=close]');
  await click('[data-id=stage1]');await ensure('报价');await click('[data-act=close]');
  await ev("document.querySelector('#month').value='all';document.querySelector('#month').dispatchEvent(new Event('change'))");
  await ensure('全部期间 · 查看明细');
  await click('.nav [data-id=creators]');await ensure('共 30 位达人');
  await click('[data-act=creator-detail][data-id=SIM-D01]');await ensure('全年记录');
  await click('[data-act=reset-sim]');await click('[data-act=confirm-sim]');await ensure('已恢复年度模拟数据');
  assert.equal(errors.length,0,errors.join(';'));ws.close();console.log('PASS: annual simulation UI, history and reset');return;
}
await ensure('¥50,000');await screenshot('01-经营总览');
assert(await has('¥14,000'));assert(await has('¥12,000'));
await click('.nav [data-id="creators"]');await ensure('阿岚体态课');await screenshot('02-达人列表');await click('[data-act="creator-detail"][data-id="D001"]');await ensure('关联平台账号');await screenshot('03-达人档案');
await click('.nav [data-id="content"]');await ensure('内容中心');await screenshot('04-内容看板');await click('[data-act="content-view"][data-id="calendar"]');await ensure('交付日历');await screenshot('05-内容日历');
await click('.nav [data-id="deals"]');await ensure('新建商单');await screenshot('06-商务看板');await click('[data-act="new-deal"]');await ensure('新建商务合作');
await ev("document.querySelector('[name=title]').value='QA界面商单';document.querySelector('[name=brand]').value='QA品牌';document.querySelector('[name=quote]').value='10000';document.querySelector('#modal-form button[type=submit]').click()");
await ensure('QA界面商单');await wait(()=>ev("!!document.querySelector('[data-act=deal-advance]')"),'Deal detail did not open');
for(const next of ['洽谈','已签约','执行中']){await click('[data-act=deal-advance]');await wait(()=>ev("document.querySelector('.stepper .current')?.textContent==="+JSON.stringify(next)),'Deal advance failed '+next);}
await click('[data-act=deal-advance]');await ensure('所有交付须已确认发布');
await click('[data-act=new-task]');await ensure('新建内容任务');await ev("document.querySelector('#modal-form [name=title]').value='QA界面内容';document.querySelector('#modal-form button[type=submit]').click()");await wait(()=>ev("!!document.querySelector('[data-act=task-advance]')"),'Task detail not open');
for(const next of ['脚本','拍摄','剪辑','审核','待发布']){await click('[data-act=task-advance]');await wait(()=>ev("document.querySelector('.stepper .current')?.textContent==="+JSON.stringify(next)),'Task advance failed '+next);}
await click('[data-act=task-advance]');await ensure('确认实际发布');await click('#modal-form button[type=submit]');await wait(()=>ev("document.querySelector('.stepper .current')?.textContent==='已发布'"),'Publish failed');
await click('[data-act=close]');await click('.nav [data-id=deals]');await wait(()=>ev("Array.from(document.querySelectorAll('.card')).some(c=>c.innerText.includes('QA界面商单'))"),'New deal not in board');
await ev("Array.from(document.querySelectorAll('.card')).find(c=>c.innerText.includes('QA界面商单')).querySelector('[data-act=deal-detail]').click()");
for(const next of ['待验收','已验收']){await click('[data-act=deal-advance]');await wait(()=>ev("document.querySelector('.stepper .current')?.textContent==="+JSON.stringify(next)),'Acceptance failed '+next);}
await click('[data-act=confirm-revenue]');await ensure('确认已验收商单收入');
await click('#modal-form button[type=submit]');await ensure('收入已确认');
await click('.nav [data-id=finance]');await ensure('财务中心');await screenshot('07-财务中心');
await click('.nav [data-id=data]');await ensure('导入作品快照');
await ev("(()=>{let d=new DataTransfer();d.items.add(new File(['日期,达人编号,平台,账号ID,作品ID,作品标题,播放量,点赞量,评论量,收藏量\\n2026-12-31,D001,抖音,DY-A001,QA-UI-1,QA界面导入,10000,100,0,\\n'],'QA导入.csv',{type:'text/csv'}));let i=document.querySelector('#upload-file');i.files=d.files;i.dispatchEvent(new Event('change',{bubbles:true}));})()");
await ensure('QA导入.csv');await click('[data-act=preview-import]');await ensure('新增 1 条');await screenshot('08-数据导入预览');await click('[data-act=commit-import]');await ensure('导入完成：新增 1 条');

const native='视频描述,视频ID,发布时间,完播率,平均播放时长,播放量,推荐,喜欢,评论量,分享量,关注量,转发聊天和朋友圈,设为铃声,设为状态,设为朋友圈封面,企微链接点击次数,企微链接点击人数,添加到通讯录次数,添加到通讯录人数\nQA原始作品,00001,2026/01/01,25.0%,2.3秒,100,0,1,0,0,0,0,0,0,0,,,,';
await ev("(()=>{let d=new DataTransfer();d.items.add(new File(["+JSON.stringify(native)+"],'native.csv'));let i=document.querySelector('#upload-file');i.files=d.files;i.dispatchEvent(new Event('change',{bubbles:true}));})()");
await ensure('native.csv');await click('[data-act=preview-import]');await ensure('已识别 视频号');
assert.ok(await ev("document.querySelector('[data-act=commit-import]').disabled"));
for(const [key,value] of Object.entries({account:'WX-A004',kind:'区间数据',start:'2026-01-01',end:'2026-01-31'})){
  await ev("(()=>{let el=document.querySelector('[data-report="+key+"]');el.value='"+value+"';el.dispatchEvent(new Event('change',{bubbles:true}));})()");
}
await ensure('校验通过，可以确认入库');await ensure('QA原始作品');
assert.equal(await ev("document.querySelector('[data-act=commit-import]').disabled"),false);
await ev("(()=>{const el=document.querySelector('[data-report=end]');el.value='2025-12-31';el.dispatchEvent(new Event('input',{bubbles:true}))})()");
await ensure('统计区间无效');
assert.ok(await ev("document.querySelector('[data-act=commit-import]').disabled"));
await ev("(()=>{const el=document.querySelector('[data-report=end]');el.value='2026-01-31';el.dispatchEvent(new Event('input',{bubbles:true}))})()");
await ensure('校验通过，可以确认入库');await screenshot('10-平台原始预览');
await click('[data-act=commit-import]');await ensure('平台原始报表');
await click('[data-act=logout]');await ensure('登录经营工作台');await ev("document.querySelector('#login-user').value='operator';document.querySelector('#login-user').dispatchEvent(new Event('change'))");await click('#login-form button[type=submit]');await ensure('运营专员');assert.equal(await ev("!!document.querySelector('.nav [data-id=finance]')"),false);assert.equal(await ev("!!document.querySelector('[data-act=new-deal]')"),false);await screenshot('09-运营权限视图');
assert.equal(errors.length,0,errors.join(';'));ws.close();console.log('PASS: Edge browser: login, all six modules, create deal, sequential content/publish, acceptance, revenue, CSV import, role switching; native archive; 10 screenshots.');
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{child.kill();browser.kill()});
