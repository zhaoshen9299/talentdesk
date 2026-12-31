(function browser(){
'use strict';
const $=s=>document.querySelector(s), root=$('#app'), box=$('#modal');
let S, page='dash', detail='', month='2026-12', search='', contentView='board', calMonth='2026-12', financeDeal='', upload=null, toastTimer;
const stages=['线索','洽谈','已签约','执行中','待验收','已验收','已取消'];
const taskStages=['选题','脚本','拍摄','剪辑','审核','待发布','已发布'];
const nav=[['dash','◈','经营驾驶舱'],['creators','◎','达人中心'],['content','▦','内容中心'],['deals','▤','商务中心'],['finance','¥','财务中心'],['data','▥','数据中心']];
const names=Object.fromEntries(nav.map(x=>[x[0],x[2]]));
const ledgerNames={receipt:'回款',refund:'退款',share:'达人分成',cost:'直接运营成本'};
const esc=v=>String(v??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'})[c]);
const attr=esc;
const find=(arr,id)=>arr.find(x=>x.id===id);
const creator=id=>find(S.creators,id), account=id=>find(S.accounts,id), deal=id=>find(S.deals,id);
const cname=id=>creator(id)?.name||'未知达人';
const admin=()=>S?.role==='admin';
const fmt=n=>new Intl.NumberFormat('zh-CN',{minimumFractionDigits:0,maximumFractionDigits:2}).format((n||0)/100);
const integer=n=>n==null?'—':new Intl.NumberFormat('zh-CN').format(n);
const short=n=>n==null?'—':n>=1e4?`${(n/1e4).toFixed(n>=1e6?0:1)}万`:integer(n);
const percent=n=>n==null?'—':`${(n*100).toFixed(1)}%`;
const inMonth=d=>month==='all'||String(d||'').startsWith(month);
const dueDate=()=>S.date;
const today=()=>S?.date||'2026-12-31';
const label=(v,kind='')=>`<span class="pill ${kind||({'已验收':'green','已发布':'green','优质核心':'green','稳定增长':'green','已取消':'red','待验收':'orange','待发布':'orange','审核':'orange','观察调整':'orange','执行中':'blue','重点孵化':'blue','已签约':'blue','洽谈':'purple','剪辑':'purple','拍摄':'blue'})[v]||''}">${esc(v)}</span>`;
const action=(label,act,id='',cls='btn',extra='')=>`<button type="button" class="${cls}" data-act="${act}" data-id="${attr(id)}" ${extra}>${esc(label)}</button>`;
const link=(name,act,id)=>action(name,act,id,'btn link');
const empty=t=>`<div class="emptyrecord">${esc(t)}</div>`;
const rowTable=(cols,rows)=>rows.length?`<div class="scroll"><table class="table"><thead><tr>${cols.map(c=>`<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:empty('暂无符合条件的数据');
function showToast(msg,err=false){clearTimeout(toastTimer);$('#toast').innerHTML=`<div class="toast ${err?'error':''}">${esc(msg)}</div>`;toastTimer=setTimeout(()=>$('#toast').innerHTML='',3500)}
async function api(path,data){const r=await fetch(path,data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const j=await r.json();if(!r.ok)throw Error(j.error||'请求失败');return j}
async function refresh(){S=await api('/api/state');render()}
async function mutate(a,p){const j=await api('/api/action',{action:a,data:p});S=await api('/api/state');return j}
function login(){
S=null;box.innerHTML='';root.innerHTML=`<div class="login-screen"><section class="login-brand"><img class="logo" src="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMDk1IDM1NSI+PHBhdGggZmlsbD0iI0ZGRkZGRiIgZmlsbC1ydWxlPSJldmVub2RkIiBkPSJNODAgMjEgTDE5OCA5NCBMMTk4IDE0MyBMODAgMjQ1IFogTTE2IDMzNSBMMTQ1IDMzNSBDMjA0IDI3MCAyNDMgMjAzIDI2NyA5NCBaIE0yNjggOTQgTDM4MiAyMSBMMzgyIDMzNSBMMjY4IDMzNSBaIi8+PHBhdGggZmlsbD0iI0ZGRkZGRiIgZmlsbC1ydWxlPSJldmVub2RkIiBkPSJNNzk5LDU3IEw4MjcsNTggTDgyNywxMTQgTDg1OSwxMTMgTDg1OSw1NyBMOTEyLDU3IEw5MTEsMjA3IEw4NTksMjA3IEw4NTgsMTUwIEw4MjcsMTUxIEw4MjYsMjA3IEw3NzUsMjA2IEw3NzQsNTggWiBNOTIyLDU3IEwxMDc1LDU3IEwxMDQ4LDk4IEwxMDEzLDk5IEwxMDEzLDIwNyBMOTU5LDIwNyBMOTU5LDk4IEw5MjIsOTcgWiBNNTk4LDU4IEw2NDIsNTggTDY0MiwyMDYgTDU4OSwyMDUgTDU5MCwxNDUgTDU4OCwxMjkgTDU0MiwxODcgTDUwMCwxMzMgTDUwMCwyMDcgTDQ1MCwyMDggTDQ1MCw2MCBMNTA1LDYwIEw1NDUsMTE0IEw1NTEsMTE3IFogTTY1Myw1OCBMNzAyLDU4IEw3MDIsMTY0IEw3NjUsMTY1IEw3MzksMjA2IEw2NTMsMjA2IFogTTUwMiwyMjYgTDUyNSwyMjYgTDUyNywyNjQgTDU3NiwyNjQgTDU3NiwyODIgTDU1MSwyODMgTDU4MSwzMzUgTDU1NywzMzUgTDUyOCwyODMgTDUyNiwyODMgTDUyNiwzMzcgTDUwMiwzMzcgTDUwMiwyODQgTDUwMCwyODQgTDQ4OSwzMDMgTDQ3MywzMzUgTDQ0OCwzMzUgTDQ3NywyODQgTDQ3NywyODIgTDQ1MiwyODIgTDQ1MiwyNjQgTDUwMSwyNjMgWiBNNjI4LDIyNiBMNjQ2LDIyNyBMNjU1LDI0MyBMNjgwLDI0MyBMNjg1LDIzOCBMNjkwLDIyNiBMNzExLDIyNiBMNzEzLDIzMCBMNzA3LDI0MyBMNzI3LDI0MyBMNzI3LDI2MCBMNjA5LDI2MCBMNjEwLDI0MyBMNjMwLDI0MiBMNjIzLDIyOCBaIE03NzcsMjI2IEw3OTcsMjI2IEw3OTcsMjQ5IEw3OTksMjU0IEw4MDMsMjU2IEw4MDksMjc2IEw4MDksMjgwIEw4MDIsMjgwIEw3OTksMjc2IEw3OTcsMjc4IEw3OTcsMzM3IEw3NzcsMzM3IEw3NzcsMjc0IEw3NzYsMjYxIEw3NzQsMjYwIEw3NzIsMjYxIEw3NzIsMzEwIEw3NTYsMzEwIEw3NTgsMjQ1IEw3NzIsMjQ0IEw3NzMsMjQ5IEw3NzYsMjQ5IFogTTQ2NCwyMjggTDQ4MSwyMjggTDQ5NCwyNTkgTDQ3MiwyNTkgTDQ1OSwyMzAgWiBNNTQ5LDIyOCBMNTcwLDIzMCBMNTU3LDI1OSBMNTM1LDI1OSBaIE04MDgsMjI4IEw4ODcsMjI4IEw4ODYsMjQ2IEw4NTUsMjQ2IEw4NTMsMjUxIEw4NTUsMjYzIEw4NzQsMjY0IEw4NzksMjg2IEw4ODgsMzEwIEw4ODgsMzE1IEw4NzAsMzE1IEw4NTcsMjY5IEw4NTUsMjY5IEw4NTUsMzM3IEw4MzUsMzM3IEw4MzQsMjkzIEw4MjMsMzE1IEw4MDIsMzE1IEw4MzIsMjQ4IEw4MzIsMjQ2IEw4MDgsMjQ2IFogTTkyOCwyMjggTDEwMzMsMjI5IEwxMDMzLDI0NiBMOTkwLDI0NiBMOTg5LDI2NiBMMTAzOSwyNjcgTDEwMzksMjg1IEw5OTYsMjg1IEw5OTYsMjg3IEwxMDM1LDMyNiBMMTA0MywzMzcgTDEwMTAsMzM3IEw5NzcsMjk5IEw5NzQsMjk5IEw5NDAsMzM3IEw5MTEsMzM3IEw5MTIsMzMyIEw5NTUsMjg3IEw5NTUsMjg1IEw5MTYsMjg1IEw5MTYsMjY3IEw5NjQsMjY2IEw5NjQsMjQ3IEw5MjIsMjQ2IEw5MjIsMjI5IFogTTY1NywyNzkgTDcxNiwyNzkgTDcxOSwyODAgTDcxOSwyOTggTDYxOCwyOTggTDYxOCwyODAgWiBNNjA2LDMxOCBMNzMwLDMxOCBMNzMwLDMzNSBMNjA2LDMzNSBaIi8+PC9zdmc+" alt="米兰怀天 MLHT"><h1>让达人增长，<br><span class="accent">真正变成经营成果。</span></h1><p>客户、达人、内容、商务与财务使用同一个数据事实。<br>从合作到利润，每个数字都能追溯。</p><div class="brand-strap">● LOCAL FIRST　 ● 虚拟数据　 ● 无外部连接</div></section><section class="login-card"><img class="login-card-brand" src="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMDk1IDM1NSI+PHBhdGggZmlsbD0iI0Q3MTkyMCIgZmlsbC1ydWxlPSJldmVub2RkIiBkPSJNODAgMjEgTDE5OCA5NCBMMTk4IDE0MyBMODAgMjQ1IFogTTE2IDMzNSBMMTQ1IDMzNSBDMjA0IDI3MCAyNDMgMjAzIDI2NyA5NCBaIE0yNjggOTQgTDM4MiAyMSBMMzgyIDMzNSBMMjY4IDMzNSBaIi8+PHBhdGggZmlsbD0iIzE0MTQxNCIgZmlsbC1ydWxlPSJldmVub2RkIiBkPSJNNzk5LDU3IEw4MjcsNTggTDgyNywxMTQgTDg1OSwxMTMgTDg1OSw1NyBMOTEyLDU3IEw5MTEsMjA3IEw4NTksMjA3IEw4NTgsMTUwIEw4MjcsMTUxIEw4MjYsMjA3IEw3NzUsMjA2IEw3NzQsNTggWiBNOTIyLDU3IEwxMDc1LDU3IEwxMDQ4LDk4IEwxMDEzLDk5IEwxMDEzLDIwNyBMOTU5LDIwNyBMOTU5LDk4IEw5MjIsOTcgWiBNNTk4LDU4IEw2NDIsNTggTDY0MiwyMDYgTDU4OSwyMDUgTDU5MCwxNDUgTDU4OCwxMjkgTDU0MiwxODcgTDUwMCwxMzMgTDUwMCwyMDcgTDQ1MCwyMDggTDQ1MCw2MCBMNTA1LDYwIEw1NDUsMTE0IEw1NTEsMTE3IFogTTY1Myw1OCBMNzAyLDU4IEw3MDIsMTY0IEw3NjUsMTY1IEw3MzksMjA2IEw2NTMsMjA2IFogTTUwMiwyMjYgTDUyNSwyMjYgTDUyNywyNjQgTDU3NiwyNjQgTDU3NiwyODIgTDU1MSwyODMgTDU4MSwzMzUgTDU1NywzMzUgTDUyOCwyODMgTDUyNiwyODMgTDUyNiwzMzcgTDUwMiwzMzcgTDUwMiwyODQgTDUwMCwyODQgTDQ4OSwzMDMgTDQ3MywzMzUgTDQ0OCwzMzUgTDQ3NywyODQgTDQ3NywyODIgTDQ1MiwyODIgTDQ1MiwyNjQgTDUwMSwyNjMgWiBNNjI4LDIyNiBMNjQ2LDIyNyBMNjU1LDI0MyBMNjgwLDI0MyBMNjg1LDIzOCBMNjkwLDIyNiBMNzExLDIyNiBMNzEzLDIzMCBMNzA3LDI0MyBMNzI3LDI0MyBMNzI3LDI2MCBMNjA5LDI2MCBMNjEwLDI0MyBMNjMwLDI0MiBMNjIzLDIyOCBaIE03NzcsMjI2IEw3OTcsMjI2IEw3OTcsMjQ5IEw3OTksMjU0IEw4MDMsMjU2IEw4MDksMjc2IEw4MDksMjgwIEw4MDIsMjgwIEw3OTksMjc2IEw3OTcsMjc4IEw3OTcsMzM3IEw3NzcsMzM3IEw3NzcsMjc0IEw3NzYsMjYxIEw3NzQsMjYwIEw3NzIsMjYxIEw3NzIsMzEwIEw3NTYsMzEwIEw3NTgsMjQ1IEw3NzIsMjQ0IEw3NzMsMjQ5IEw3NzYsMjQ5IFogTTQ2NCwyMjggTDQ4MSwyMjggTDQ5NCwyNTkgTDQ3MiwyNTkgTDQ1OSwyMzAgWiBNNTQ5LDIyOCBMNTcwLDIzMCBMNTU3LDI1OSBMNTM1LDI1OSBaIE04MDgsMjI4IEw4ODcsMjI4IEw4ODYsMjQ2IEw4NTUsMjQ2IEw4NTMsMjUxIEw4NTUsMjYzIEw4NzQsMjY0IEw4NzksMjg2IEw4ODgsMzEwIEw4ODgsMzE1IEw4NzAsMzE1IEw4NTcsMjY5IEw4NTUsMjY5IEw4NTUsMzM3IEw4MzUsMzM3IEw4MzQsMjkzIEw4MjMsMzE1IEw4MDIsMzE1IEw4MzIsMjQ4IEw4MzIsMjQ2IEw4MDgsMjQ2IFogTTkyOCwyMjggTDEwMzMsMjI5IEwxMDMzLDI0NiBMOTkwLDI0NiBMOTg5LDI2NiBMMTAzOSwyNjcgTDEwMzksMjg1IEw5OTYsMjg1IEw5OTYsMjg3IEwxMDM1LDMyNiBMMTA0MywzMzcgTDEwMTAsMzM3IEw5NzcsMjk5IEw5NzQsMjk5IEw5NDAsMzM3IEw5MTEsMzM3IEw5MTIsMzMyIEw5NTUsMjg3IEw5NTUsMjg1IEw5MTYsMjg1IEw5MTYsMjY3IEw5NjQsMjY2IEw5NjQsMjQ3IEw5MjIsMjQ2IEw5MjIsMjI5IFogTTY1NywyNzkgTDcxNiwyNzkgTDcxOSwyODAgTDcxOSwyOTggTDYxOCwyOTggTDYxOCwyODAgWiBNNjA2LDMxOCBMNzMwLDMxOCBMNzMwLDMzNSBMNjA2LDMzNSBaIi8+PC9zdmc+" alt="米兰怀天 MLHT"><h2>登录经营工作台</h2><p>请选择一个演示角色，体验负责人与运营专员的不同权限。</p><form id="login-form"><label>账号</label><select class="input" name="user" id="login-user"><option value="admin">负责人 · admin</option><option value="operator">运营专员 · operator</option></select><label>密码</label><input class="input" id="login-pass" name="password" type="password" value="demo123" required><div class="err" id="login-error"></div><button class="btn primary" type="submit">进入工作台</button></form><div class="sample"><b>演示账号</b><br>负责人：admin / demo123<br>运营专员：operator / demo456<br>均为本地虚构账号，仅用于验证权限边界。</div></section></div>`;
$('#login-user').addEventListener('change',e=>$('#login-pass').value=e.target.value==='admin'?'demo123':'demo456');
$('#login-form').addEventListener('submit',async e=>{e.preventDefault();try{await api('/api/login',Object.fromEntries(new FormData(e.target)));page='dash';detail='';await refresh()}catch(err){$('#login-error').textContent=err.message}})
}
function title(text,desc,buttons=''){return `<div class="titleline"><div><div class="eyebrow">MLHT / TALENTDESK · OPERATIONS</div><h1>${esc(text)}</h1><div class="subtitle">${esc(desc)}</div></div><div class="actions">${buttons}</div></div>`}
function panel(title,desc,content,right=''){return `<section class="panel"><div class="panelhead"><div><h2>${esc(title)}</h2>${desc?`<p>${esc(desc)}</p>`:''}</div>${right}</div>${content}</section>`}
function stat(label,value,hint,ico,warning=false){return `<div class="stat ${warning?'warn':''}"><div class="label">${esc(label)}<span class="ic">${ico}</span></div><div class="number">${value}</div><div class="hint">${esc(hint)}</div></div>`}
function monthPicker(){const months=[...new Set(['2026-12','2027-01',today().slice(0,7),...S.metrics.map(x=>x.date.slice(0,7)),...S.deals.filter(x=>x.confirmedDate).map(x=>x.confirmedDate.slice(0,7)),...(S.ledger||[]).map(x=>x.date.slice(0,7))])].sort().reverse();return `<select class="input" id="month"><option value="all" ${month==='all'?'selected':''}>全部期间</option>${months.map(m=>`<option value="${m}" ${m===month?'selected':''}>${m.replace('-',' 年 ')} 月</option>`).join('')}</select>`}
function ledgerFor(deals,period=false){const ids=new Set(deals.map(d=>d.id));return (S.ledger||[]).filter(l=>ids.has(l.deal)&&(!period||inMonth(l.date)))}
function totals(deals,period=true){let rev=deals.filter(d=>d.confirmedDate&&(!period||inMonth(d.confirmedDate))).reduce((a,d)=>a+d.confirmed,0),l=ledgerFor(deals,period),sum=type=>l.filter(x=>x.type===type).reduce((a,b)=>a+b.amount,0),net=sum('receipt')-sum('refund'),share=sum('share'),cost=sum('cost'),profit=rev-share-cost;
let all=ledgerFor(deals,false),out=deals.filter(d=>d.confirmedDate).reduce((a,d)=>{let received=all.filter(x=>x.deal===d.id).reduce((n,l)=>n+(l.type==='receipt'?l.amount:l.type==='refund'?-l.amount:0),0);return a+Math.max(0,d.confirmed-received)},0);
return {rev,net,share,cost,profit,out,margin:rev?profit/rev:null}}
function selectedMetrics(cid){const latest=new Map();for(const m of S.metrics.filter(x=>(!cid||x.creator===cid)&&inMonth(x.date))){const key=m.platform+'|'+m.account+'|'+m.work;if(!latest.has(key)||latest.get(key).date<m.date)latest.set(key,m)}return [...latest.values()]}
function metricSum(rows,key){let items=rows.filter(x=>x[key]!=null);return items.length?items.reduce((a,r)=>a+r[key],0):null}
function statViews(rows){return metricSum(rows,'views')}
function overdue(){return [...S.deals.filter(d=>!['已验收','已取消'].includes(d.stage)&&d.due<dueDate()).map(d=>({id:d.id,title:d.title,sub:d.brand+' · 商务',due:d.due,act:'deal-detail'})),...S.tasks.filter(t=>t.status!=='已发布'&&t.due<dueDate()).map(t=>({id:t.id,title:t.title,sub:cname(t.creator)+' · 内容',due:t.due,act:'task-detail'}))]}
function bar(label,value,max,kind=''){return `<div class="barrow"><div class="barrow-head"><span>${esc(label)}</span><b>${esc(value)}</b></div><div class="bartrack"><div class="barfill ${kind}" style="width:${Math.max(0,max)}%"></div></div></div>`}
function render(){
if(!S)return login();
if(page==='finance'&&!admin())page='dash';
root.innerHTML=`<div class="shell"><aside class="sidebar"><div class="brand"><img class="brand-logo" src="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMDk1IDM1NSI+PHBhdGggZmlsbD0iI0ZGRkZGRiIgZmlsbC1ydWxlPSJldmVub2RkIiBkPSJNODAgMjEgTDE5OCA5NCBMMTk4IDE0MyBMODAgMjQ1IFogTTE2IDMzNSBMMTQ1IDMzNSBDMjA0IDI3MCAyNDMgMjAzIDI2NyA5NCBaIE0yNjggOTQgTDM4MiAyMSBMMzgyIDMzNSBMMjY4IDMzNSBaIi8+PHBhdGggZmlsbD0iI0ZGRkZGRiIgZmlsbC1ydWxlPSJldmVub2RkIiBkPSJNNzk5LDU3IEw4MjcsNTggTDgyNywxMTQgTDg1OSwxMTMgTDg1OSw1NyBMOTEyLDU3IEw5MTEsMjA3IEw4NTksMjA3IEw4NTgsMTUwIEw4MjcsMTUxIEw4MjYsMjA3IEw3NzUsMjA2IEw3NzQsNTggWiBNOTIyLDU3IEwxMDc1LDU3IEwxMDQ4LDk4IEwxMDEzLDk5IEwxMDEzLDIwNyBMOTU5LDIwNyBMOTU5LDk4IEw5MjIsOTcgWiBNNTk4LDU4IEw2NDIsNTggTDY0MiwyMDYgTDU4OSwyMDUgTDU5MCwxNDUgTDU4OCwxMjkgTDU0MiwxODcgTDUwMCwxMzMgTDUwMCwyMDcgTDQ1MCwyMDggTDQ1MCw2MCBMNTA1LDYwIEw1NDUsMTE0IEw1NTEsMTE3IFogTTY1Myw1OCBMNzAyLDU4IEw3MDIsMTY0IEw3NjUsMTY1IEw3MzksMjA2IEw2NTMsMjA2IFogTTUwMiwyMjYgTDUyNSwyMjYgTDUyNywyNjQgTDU3NiwyNjQgTDU3NiwyODIgTDU1MSwyODMgTDU4MSwzMzUgTDU1NywzMzUgTDUyOCwyODMgTDUyNiwyODMgTDUyNiwzMzcgTDUwMiwzMzcgTDUwMiwyODQgTDUwMCwyODQgTDQ4OSwzMDMgTDQ3MywzMzUgTDQ0OCwzMzUgTDQ3NywyODQgTDQ3NywyODIgTDQ1MiwyODIgTDQ1MiwyNjQgTDUwMSwyNjMgWiBNNjI4LDIyNiBMNjQ2LDIyNyBMNjU1LDI0MyBMNjgwLDI0MyBMNjg1LDIzOCBMNjkwLDIyNiBMNzExLDIyNiBMNzEzLDIzMCBMNzA3LDI0MyBMNzI3LDI0MyBMNzI3LDI2MCBMNjA5LDI2MCBMNjEwLDI0MyBMNjMwLDI0MiBMNjIzLDIyOCBaIE03NzcsMjI2IEw3OTcsMjI2IEw3OTcsMjQ5IEw3OTksMjU0IEw4MDMsMjU2IEw4MDksMjc2IEw4MDksMjgwIEw4MDIsMjgwIEw3OTksMjc2IEw3OTcsMjc4IEw3OTcsMzM3IEw3NzcsMzM3IEw3NzcsMjc0IEw3NzYsMjYxIEw3NzQsMjYwIEw3NzIsMjYxIEw3NzIsMzEwIEw3NTYsMzEwIEw3NTgsMjQ1IEw3NzIsMjQ0IEw3NzMsMjQ5IEw3NzYsMjQ5IFogTTQ2NCwyMjggTDQ4MSwyMjggTDQ5NCwyNTkgTDQ3MiwyNTkgTDQ1OSwyMzAgWiBNNTQ5LDIyOCBMNTcwLDIzMCBMNTU3LDI1OSBMNTM1LDI1OSBaIE04MDgsMjI4IEw4ODcsMjI4IEw4ODYsMjQ2IEw4NTUsMjQ2IEw4NTMsMjUxIEw4NTUsMjYzIEw4NzQsMjY0IEw4NzksMjg2IEw4ODgsMzEwIEw4ODgsMzE1IEw4NzAsMzE1IEw4NTcsMjY5IEw4NTUsMjY5IEw4NTUsMzM3IEw4MzUsMzM3IEw4MzQsMjkzIEw4MjMsMzE1IEw4MDIsMzE1IEw4MzIsMjQ4IEw4MzIsMjQ2IEw4MDgsMjQ2IFogTTkyOCwyMjggTDEwMzMsMjI5IEwxMDMzLDI0NiBMOTkwLDI0NiBMOTg5LDI2NiBMMTAzOSwyNjcgTDEwMzksMjg1IEw5OTYsMjg1IEw5OTYsMjg3IEwxMDM1LDMyNiBMMTA0MywzMzcgTDEwMTAsMzM3IEw5NzcsMjk5IEw5NzQsMjk5IEw5NDAsMzM3IEw5MTEsMzM3IEw5MTIsMzMyIEw5NTUsMjg3IEw5NTUsMjg1IEw5MTYsMjg1IEw5MTYsMjY3IEw5NjQsMjY2IEw5NjQsMjQ3IEw5MjIsMjQ2IEw5MjIsMjI5IFogTTY1NywyNzkgTDcxNiwyNzkgTDcxOSwyODAgTDcxOSwyOTggTDYxOCwyOTggTDYxOCwyODAgWiBNNjA2LDMxOCBMNzMwLDMxOCBMNzMwLDMzNSBMNjA2LDMzNSBaIi8+PC9zdmc+" alt="米兰怀天 MLHT"><div class="brand-meta"><strong>TalentDesk</strong><small>达人经营工作台</small></div></div><div class="navheading">经营管理 / WORKSPACE</div><nav class="nav">${nav.filter(n=>admin()||n[0]!=='finance').map(([id,ico,n])=>`<button data-act="nav" data-id="${id}" class="${page===id?'on':''}"><span class="ico">${ico}</span>${n}</button>`).join('')}</nav><div class="sidefoot"><b>LOCAL DEMO · TalentDesk</b>数据仅存你当前电脑<br>所有示例均为虚构经营数据<br>不连接真实平台或公司账户</div></aside><main class="main"><div class="topbar"><div class="crumb">经营工作台 / <b>${names[page]}</b>${detail?' / 详情':''}</div><div class="topright"><span class="demo-tag">● 虚拟数据环境</span><span class="avatar">${admin()?'责':'运'}</span><b style="font-size:12px">${admin()?'负责人':'运营专员'}</b>${action('切换账号','logout','','btn small')}</div></div><div class="wrap" id="view"></div></main></div>`;
$('#view').innerHTML=({dash:dashboard,creators:creators,content:content,deals:deals,finance:finance,data:dataCenter}[page])()+`<div class="footer">TalentDesk · 独立本地演示 · 更新序号 ${S.revision} · 数据口径：北京时间 / 人民币</div>`;
if(S.simulation){
  $('#view').insertAdjacentHTML('afterbegin',`<div class="actions" style="margin-bottom:12px"><strong>年度模拟 · 2026 年 12 月 31 日</strong>${admin()?action('重置模拟数据','reset-sim','','btn small'):''}</div>`);
}
const m=$('#month');if(m)m.addEventListener('change',e=>{month=e.target.value;render()});
const s=$('#search');if(s)s.addEventListener('change',e=>{search=e.target.value;render()});
const f=$('#finance-deal');if(f)f.addEventListener('change',e=>{financeDeal=e.target.value;render()});
const file=$('#upload-file');
if(file) file.addEventListener('change',e=>{
  const f=e.target.files[0];
  upload=null;
  if(!f||f.size>2e6){render();if(f)showToast('文件不得超过2MB',true);return}
  const reader=new FileReader();
  reader.onload=()=>{
    if(!file.isConnected||file.files[0]!==f)return;
    upload={filename:f.name,data:String(reader.result).split(',')[1],result:null};
    render()
  };
  reader.onerror=()=>{render();showToast('文件读取失败',true)};
  reader.readAsDataURL(f)
});
}
function trendChart(){
const m=selectedMetrics(), groups={}; for(const x of m){if(x.views!=null)groups[x.date]=(groups[x.date]||0)+x.views}
let data=Object.entries(groups).sort(([a],[b])=>a.localeCompare(b));if(!data.length)return empty('所选期间无有效播放数据');if(data.length>10)data=data.slice(-10);
const max=Math.max(...data.map(e=>e[1]),1),W=650,H=225,left=51,bottom=185,top=20,step=(W-left-15)/Math.max(1,data.length),bw=Math.min(48,step*.55);
let lines=[0,.25,.5,.75,1].map(k=>{let y=bottom-(bottom-top)*k;return `<line x1="${left}" y1="${y}" x2="${W-15}" y2="${y}" stroke="#e6eeee"/><text x="${left-7}" y="${y+4}" text-anchor="end">${short(max*k)}</text>`}).join('');
return `<svg class="chart" viewBox="0 0 ${W} ${H}" aria-label="作品记录播放量按日期"><defs><linearGradient id="g" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#F3B9BB"/><stop offset="1" stop-color="#D71920"/></linearGradient></defs>${lines}${data.map(([d,v],i)=>{let x=left+step*i+(step-bw)/2,h=(bottom-top)*v/max;return `<rect x="${x}" y="${bottom-h}" width="${bw}" height="${h}" rx="5" fill="url(#g)"><title>${d}：${integer(v)}</title></rect><text text-anchor="middle" x="${x+bw/2}" y="${bottom+21}">${esc(d.slice(5))}</text>`}).join('')}</svg>`
}
function shiftMonth(key,n){
  const [year,m]=key.split('-').map(Number);
  return new Date(Date.UTC(year,m-1+n,1)).toISOString().slice(0,7)
}
function monthStats(key){
  const ds=S.deals.filter(d=>d.confirmedDate?.startsWith(key));
  const rows=S.ledger.filter(l=>l.date.startsWith(key));
  const sum=type=>rows.filter(l=>l.type===type).reduce((v,l)=>v+l.amount,0);
  const rev=ds.reduce((v,d)=>v+d.confirmed,0);
  return {rev,net:sum('receipt')-sum('refund'),profit:rev-sum('share')-sum('cost'),known:!!(ds.length||rows.length)}
}
function comparison(k,now){
  if(month==='all')return '全部期间 · 查看明细';
  return [[-1,'环比'],[-12,'同比']].map(([n,name])=>{
    const base=monthStats(shiftMonth(month,n));
    if(!base.known||base[k]<=0||!monthStats(month).known)return name+' —';
    const delta=now/base[k]-1;
    return name+' '+(delta>0?'+':'')+percent(delta)
  }).join('　')
}
function businessChart(){
  const end=month==='all'?[...S.ledger.map(x=>x.date),...S.deals.map(d=>d.confirmedDate||'')].sort().pop()?.slice(0,7)||today().slice(0,7):month;
  const data=Array.from({length:12},(_,i)=>{const key=shiftMonth(end,i-11);return {key,...monthStats(key)}});
  if(!data.some(d=>d.known))return empty('过去十二个月暂无财务记录');
  const vals=data.flatMap(d=>[d.rev,d.net,d.profit]);
  const hi=Math.max(1,...vals),lo=Math.min(0,...vals),y=v=>182-158*(v-lo)/(hi-lo);
  const grid=Array.from({length:5},(_,i)=>{
    const value=lo+(hi-lo)*i/4;
    return `<line x1="49" x2="660" y1="${y(value)}" y2="${y(value)}" stroke="#eee"/><text x="43" y="${y(value)+4}" text-anchor="end">${+(value/1e6).toFixed(2)}</text>`
  }).join('');
  return `<svg class="chart" viewBox="0 0 670 220" aria-label="近十二个月收入、回款与贡献利润，单位万元">${grid}${data.map((d,i)=>{
    const x=75+i*50;
    const marks=[['rev','#d71920'],['net','#32373e'],['profit','#cd9145']].map(([key,color],j)=>
      `<rect x="${x-16+j*11}" y="${Math.min(y(d[key]),y(0))}" width="9" height="${Math.abs(y(0)-y(d[key]))}" rx="2" fill="${color}"/>`).join('');
    return `<g class="period" data-act="period" data-id="${d.key}"><title>${d.key} · ${d.known?'收入 ¥'+fmt(d.rev)+' / 净回款 ¥'+fmt(d.net)+' / 贡献利润 ¥'+fmt(d.profit):'暂无记录'}</title><rect x="${x-24}" y="9" width="48" height="202" fill="${month===d.key?'#fff1f1':'transparent'}"/>${d.known?marks:`<text x="${x}" y="170" text-anchor="middle">—</text>`}<text x="${x}" y="203" text-anchor="middle">${d.key.slice(5)}月</text></g>`
  }).join('')}</svg>`
}
function openBalances(){
  const receipts=new Map();
  for(const l of S.ledger)if(['receipt','refund'].includes(l.type))
    receipts.set(l.deal,(receipts.get(l.deal)||0)+(l.type==='receipt'?l.amount:-l.amount));
  return S.deals.filter(d=>d.confirmedDate).map(d=>({
    d,balance:d.confirmed-(receipts.get(d.id)||0),
    days:d.paymentDue?Math.round((Date.parse(today())-Date.parse(d.paymentDue))/86400000):null
  })).filter(x=>x.balance>0).sort((a,b)=>(b.days??-Infinity)-(a.days??-Infinity))
}
const ageBands=[
  ['逾期 31 天以上',n=>n>30],['逾期 1–30 天',n=>n>0&&n<=30],
  ['未来 30 天到期',n=>n!==null&&n<=0&&n>=-30],['30 天后到期',n=>n< -30],['未约定回款日',n=>n===null]
];
const sumDue=rows=>rows.reduce((n,x)=>n+x.balance,0);
function drill(key){
  if(!admin())return;
  const amount=n=>'¥'+fmt(n);
  let body,heading;
  if(key==='out'||key.startsWith('age')){
    const band=ageBands[Number(key.slice(3))];
    const rows=openBalances().filter(x=>key==='out'||band[1](x.days));
    heading=(key==='out'?'应收余额':band[0])+' · '+amount(sumDue(rows));
    body=rowTable(['商单','品牌','约定回款日','未收余额'],rows.map(({d,balance})=>[link(d.title,'deal-detail',d.id),esc(d.brand),esc(d.paymentDue||'未约定'),amount(balance)]))
  }else if(key.startsWith('stage')){
    heading=stages[Number(key.slice(5))];
    body=rowTable(['商单','品牌','达人','报价'],S.deals.filter(d=>d.stage===heading).map(d=>[link(d.title,'deal-detail',d.id),esc(d.brand),esc(cname(d.creator)),amount(d.quote)]))
  }else if(key==='works'){
    heading='作品表现 · 每个作品取期间最新快照';
    body=rowTable(['快照日期','作品','达人','平台','播放'],selectedMetrics().sort((a,b)=>(b.views??-1)-(a.views??-1)).map(m=>[esc(m.date),S.tasks.some(t=>t.id===m.work&&t.account===m.account)?link(m.title,'task-detail',m.work):esc(m.title),esc(cname(m.creator)),esc(m.platform),integer(m.views)]))
  }else{
    const rows=key==='net'?[]:S.deals.filter(d=>d.confirmedDate&&inMonth(d.confirmedDate)).map(d=>[d.confirmedDate,d,'确认收入',d.confirmed]);
    for(const l of S.ledger.filter(l=>inMonth(l.date))){
      if((key==='net'&&['receipt','refund'].includes(l.type))||(key==='profit'&&['share','cost'].includes(l.type)))
        rows.push([l.date,deal(l.deal),ledgerNames[l.type],l.type==='receipt'?l.amount:-l.amount])
    }
    heading={rev:'已确认收入',net:'净回款',profit:'贡献利润'}[key]+' · '+amount(rows.reduce((n,r)=>n+r[3],0));
    body=rowTable(['日期','商单','项目','金额'],rows.sort((a,b)=>b[0].localeCompare(a[0])).map(([date,d,name,n])=>[esc(date),link(d.title,'deal-detail',d.id),name,amount(n)]))
  }
  modal(heading,body,true)
}

function overview(){
  const t=totals(S.deals), balances=openBalances(), works=selectedMetrics();
  const rank=S.creators.map(c=>({c,...totals(S.deals.filter(d=>d.creator===c.id))})).sort((a,b)=>b.profit-a.profit);
  const top=[...rank].sort((a,b)=>b.rev-a.rev).slice(0,3).reduce((s,x)=>s+x.rev,0);
  const cards=[['rev','已确认收入'],['net','净回款'],['profit','贡献利润'],['out','应收余额 · 全量']].map(([key,name])=>
    `<button class="stat overview-stat ${key==='out'?'warn':''}" data-act="drill" data-id="${key}"><span class="label">${name}<span class="ic">↗</span></span><div class="number">¥${fmt(t[key])}</div><div class="hint">${key==='out'?'其中逾期 ¥'+fmt(sumDue(balances.filter(x=>x.days>0))):comparison(key,t[key])}</div></button>`).join('');
  const ages=ageBands.map(([name,match],i)=>{
    const rows=balances.filter(x=>match(x.days)),n=sumDue(rows);
    return `<button class="overview-line" data-act="drill" data-id="age${i}">${bar(name+' · '+rows.length+' 单','¥'+fmt(n),t.out?100*n/t.out:0,i<2?'warn':'')}</button>`
  }).join('');
  const pipeline=stages.slice(0,5).map((name,i)=>{
    const rows=S.deals.filter(d=>d.stage===name);
    return [link(name,'drill','stage'+i),rows.length,'¥'+fmt(rows.reduce((n,d)=>n+d.quote,0))]
  });
  const imminent=S.creators.filter(c=>c.contractEnd&&Date.parse(c.contractEnd)-Date.parse(today())<=30*86400000);
  const latest=new Map();
  for(const x of S.tasks)if(x.published&&x.published>(latest.get(x.account)||''))latest.set(x.account,x.published);
  const inactive=S.accounts.filter(a=>latest.has(a.id)&&Date.parse(today())-Date.parse(latest.get(a.id))>=14*86400000);
  const warnings=[...imminent.map(c=>[c.contractEnd<today()?'合约已到期':'合约将到期',link(c.name,'creator-detail',c.id),c.contractEnd]),
    ...overdue().map(w=>['交付逾期',link(w.title,w.act,w.id),w.due]),
    ...inactive.map(a=>['停更 ≥ 14 天',link(cname(a.creator)+' · '+a.platform,'creator-detail',a.creator),latest.get(a.id)])];
  const valid=works.filter(x=>x.views!=null).map(x=>x.views).sort((a,b)=>a-b);
  const median=valid.length?(valid[Math.floor((valid.length-1)/2)]+valid[Math.floor(valid.length/2)])/2:null;
  const metrics=[...new Set(works.map(x=>x.platform))].map(p=>{
    const rows=works.filter(x=>x.platform===p);
    return [esc(p),rows.length,integer(statViews(rows)),integer(metricSum(rows,'likes')),integer(metricSum(rows,'comments'))]
  });
  return title('经营驾驶舱','收入按确认日，回款和成本按流水日。应收、商机与风险反映当前状态。',monthPicker()+action('新建商单','new-deal','','btn primary'))+
    `<div class="statgrid">${cards}</div><div class="cols overview-cols">
    ${panel('经营趋势','截至所选月份的近 12 个月 · 万元 · 点击月份切换',businessChart(),'<div class="series"><b>收入</b><b>净回款</b><b>贡献利润</b></div>')}
    ${panel('回款安排','按约定回款日分组，未约定日期不推算逾期',ages)}</div>
    <div class="cols overview-cols">
    ${panel('达人贡献','按贡献利润排序 · 收入前三位合计占比 '+percent(t.rev?top/t.rev:null),'<div class="overview-list">'+rowTable(['达人','收入','贡献利润','利润率','全量应收'],rank.map(x=>[link(x.c.name,'creator-detail',x.c.id),'¥'+fmt(x.rev),'¥'+fmt(x.profit),percent(x.margin),'¥'+fmt(x.out)]))+'</div>')}
    ${panel('商务进度','在谈及履约中的报价不计入收入',rowTable(['当前阶段','商单数','报价合计'],pipeline),action('查看商单','nav','deals','btn small'))}</div>
    <div class="cols overview-cols">
    ${panel('内容表现','有效播放 '+valid.length+' / '+works.length+' · 单篇播放中位数 '+integer(median),rowTable(['平台','作品','播放','点赞','评论'],metrics),action('作品明细','drill','works','btn small'))}
    ${panel('经营风险','合约到期日、交付截止日或最近发布日期','<div class="overview-list">'+rowTable(['事项','对象','日期'],warnings)+'</div>')}</div>
    <div class="note">贡献利润扣除达人分成和直接成本，未分摊公共成本。内容仅取期间内每个作品的最新通用快照。缺少可比基期或基期非正时，增幅显示为 —。</div>`
}

function dashboard(){
if(admin())return overview();
let t=admin()?totals(S.deals):null,m=selectedMetrics(),waiting=overdue(),active=S.deals.filter(d=>!['已验收','已取消'].includes(d.stage)),rank=S.creators.map(c=>({c, t:admin()?totals(S.deals.filter(d=>d.creator===c.id)):null,views:statViews(selectedMetrics(c.id))})).sort((a,b)=>admin()?b.t.profit-a.t.profit:(b.views||0)-(a.views||0));
const cards=admin()?[stat('已确认收入','¥'+fmt(t.rev),'按收入确认日期统计','¥'),stat('净回款','¥'+fmt(t.net),'期间实收减退款','↙'),stat('贡献利润','¥'+fmt(t.profit),'确认收入−分成−直接成本','↑'),stat('应收余额 · 全量','¥'+fmt(t.out),'已确认收入未收余额','!',t.out>0)]:[stat('签约达人',integer(S.creators.length),'演示档案数','◎'),stat('平台账号',integer(S.accounts.length),'一名达人可挂多个账号','◉'),stat('推进中商单',integer(active.length),'不含验收或取消','▤'),stat('逾期事项',integer(waiting.length),'按当前演示日期判断','!',waiting.length>0)];
let rankRows=rank.map(({c,t,views},i)=>[`${i+1}`,`<span class="maincell">${link(c.name,'creator-detail',c.id)}</span><div class="subcell">${esc(c.niche)}</div>`,integer(views),...(admin()?[`¥${fmt(t.rev)}`,`<span class="${t.profit>=0?'positive':'negative'}">¥${fmt(t.profit)}</span>`,percent(t.margin),`¥${fmt(t.out)}`]:[]),label(c.status)]);
let max=Math.max(1,...stages.map(st=>active.filter(x=>x.stage===st).length));
return title('经营驾驶舱','把达人增长、商务推进、内容交付与真实经营结果串在一起。',monthPicker()+(admin()?action('新建商单','new-deal','','btn primary'):''))+
`<div class="statgrid">${cards.join('')}</div><div class="cols"><div>${panel('内容表现趋势','所选期间每个作品取最新快照，按快照日期汇总；非平台增量播放',trendChart(),`<span class="tag">播放量 ${short(statViews(m))}</span>`)}</div><div>${panel('商务阶段分布','当前未结束的全部商单',stages.slice(0,5).map((st,i)=>{let n=active.filter(x=>x.stage===st).length;return bar(st,`${n} 单`,n/max*100,i===4?'warn':'')}).join(''),action('查看商单','nav','deals','btn small'))}</div></div><div class="cols"><div>${panel('达人经营排行',admin()?'按期间贡献利润排序，未摊销固定公共成本':'按作品有效播放量排序',rowTable(['排名','达人','播放量',...(admin()?['确认收入','贡献利润','利润率','全量应收']:[]),'经营状态'],rankRows))}</div><div>${panel('待办与风险','截止日早于今日且尚未完成',waiting.length?`<div class="progress-list">${waiting.slice(0,7).map(w=>`<div class="progress-item"><span class="pill red">逾期</span><div class="grow"><strong>${esc(w.title)}</strong><small>${esc(w.sub)} · ${w.due}</small></div>${action('处理',w.act,w.id,'btn small')}</div>`).join('')}</div>`:empty('目前无逾期事项'))}</div></div><div class="note">数据完整性：${m.length} 条去重作品快照，${m.filter(x=>x.views!=null).length} 条有效播放统计。广告服务收入与粉丝、GMV 和现金流分别核算；公共成本不计入本版本贡献利润。</div>`;
}
function creators(){
if(detail)return creatorDetail();
const q=search.trim().toLowerCase(), arr=S.creators.filter(c=>[c.name,c.niche,c.owner,c.id].join(' ').toLowerCase().includes(q));
return title('达人中心','以达人为核心，管理旗下多平台账号、内容成长、合作与利润。',action('+ 新增达人','new-creator','','btn primary'))+`<div class="filters"><input class="input" id="search" placeholder="搜索达人、定位或负责人" value="${attr(search)}">${action('搜索','search','','btn')}<span class="muted">共 ${arr.length} 位达人</span></div><div class="cards">${arr.map((c,i)=>{const ac=S.accounts.filter(a=>a.creator===c.id),t=admin()?totals(S.deals.filter(d=>d.creator===c.id)):null,n=S.deals.filter(d=>d.creator===c.id&&!['已验收','已取消'].includes(d.stage)).length;
return `<article class="creator-card"><div class="profile"><div class="profilepic c${i%4}">${esc(c.name[0])}</div><div><h3>${esc(c.name)}</h3><p>${esc(c.niche)} · ${esc(c.owner)}</p></div></div>${label(c.status)}<div style="margin:11px 0">${ac.map(a=>`<span class="tag">${esc(a.platform)}</span>`).join('')}</div><div class="detailmini"><div class="mini">累计账号粉丝<b>${short(ac.reduce((n,a)=>n+a.followers,0))}</b></div><div class="mini">推进中商单<b>${n}</b></div>${admin()?`<div class="mini">期间贡献利润<b class="positive">¥${fmt(t.profit)}</b></div>`:''}</div><div class="foot"><span class="tiny muted">合约至 ${c.contractEnd}</span>${action('查看档案','creator-detail',c.id,'btn small')}</div></article>`}).join('')}</div>${!arr.length?empty('没有匹配达人'):''}`;
}
function creatorDetail(){
const c=creator(detail);if(!c){detail='';return creators()}
const ac=S.accounts.filter(a=>a.creator===c.id), ds=S.deals.filter(d=>d.creator===c.id),tasks=S.tasks.filter(t=>t.creator===c.id),m=selectedMetrics(c.id),t=admin()?totals(ds):null;
return `${action('← 返回达人列表','back','','back')}<div class="panel sectiongap"><div class="detailhero"><div class="profilepic">${esc(c.name[0])}</div><div style="flex:1"><div class="eyebrow">${esc(c.id)} / CREATOR PROFILE</div><h1>${esc(c.name)}</h1>${label(c.status)} <span class="muted">${esc(c.niche)} · ${esc(c.owner)}</span></div>${action('编辑档案','edit-creator',c.id,'btn')}</div><div class="details"><div class="detailbox">达人定位<b>${esc(c.niche)}</b></div><div class="detailbox">负责人<b>${esc(c.owner)}</b></div><div class="detailbox">合约到期<b>${esc(c.contractEnd)}</b></div></div><p class="subtitle">${esc(c.notes)}</p></div><div class="statgrid">${stat('账号粉丝合计',short(ac.reduce((n,a)=>n+a.followers,0)),'不同平台非去重用户','◎')}${stat('期间有效播放',short(statViews(m)),`${m.length} 条作品快照`,'▶')}${admin()?stat('贡献利润','¥'+fmt(t.profit),'按期间核算','¥'):stat('合作记录',ds.length,'全部商单','▤')}${admin()?stat('全量应收余额','¥'+fmt(t.out),'跨期间已确认未收','!'):stat('内容任务',tasks.length,'全部任务','▦')}</div><div class="cols half"><div>${panel('关联平台账号','同一达人可关联多个账号',rowTable(['平台','账号ID','粉丝',...(S.simulation?['月末粉丝记录']:[])],ac.map(a=>[esc(a.platform),esc(a.id),integer(a.followers),...(S.simulation?[a.history?`<details><summary>全年记录</summary>${Object.entries(a.history).map(([m,n])=>esc(m)+' · '+integer(n)).join('<br>')}</details>`:'—']:[])])),action('+ 添加账号','new-account',c.id,'btn small'))}</div><div>${panel('经营备注及合作','按独立商单编号跟踪',rowTable(['品牌','商单','状态',...(admin()?['报价']:[])],ds.map(d=>[esc(d.brand),link(d.title,'deal-detail',d.id),label(d.stage),...(admin()?[`¥${fmt(d.quote)}`]:[])])),admin()?action('建商单','new-deal',c.id,'btn small'):'')}</div></div><div class="cols half"><div>${panel('内容交付','达人相关任务',rowTable(['内容','状态','负责人'],tasks.map(t=>[link(t.title,'task-detail',t.id),label(t.status),esc(t.owner)])),action('建内容任务','new-task',c.id,'btn small'))}</div><div>${panel('近期作品数据','按所选期间取每作品最新快照',rowTable(['作品','平台','播放','点赞'],m.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,8).map(x=>[esc(x.title),esc(x.platform),integer(x.views),integer(x.likes)])))}</div></div>`;
}
function content(){
const buttons=`${action('看板','content-view','board',`btn ${contentView==='board'?'primary':''}`)}${action('日历','content-view','calendar',`btn ${contentView==='calendar'?'primary':''}`)}${action('+ 新建内容','new-task','','btn primary')}`;
let records=S.tasks.filter(t=>[t.title,cname(t.creator),t.owner].join(' ').toLowerCase().includes(search.toLowerCase()));
let data=contentView==='board'?`<div class="board">${taskStages.map(st=>{let arr=records.filter(t=>t.status===st);return `<div class="lane"><div class="lanehead">${st}<span class="badge">${arr.length}</span></div>${arr.map(t=>`<div class="card"><span class="tag">${esc(account(t.account)?.platform)}</span><div class="card-title">${esc(t.title)}</div><div class="card-meta">${esc(cname(t.creator))} · ${esc(t.owner)}</div><div class="card-meta">${t.deal?`商单 ${esc(t.deal)}`:'日常内容'}</div><div class="card-foot"><span class="${t.due<dueDate()&&st!=='已发布'?'overdue':'tiny muted'}">${esc(t.due.slice(5))} 截止</span>${action('详情','task-detail',t.id,'btn small')}</div></div>`).join('')}${arr.length?'':empty('暂无任务')}</div>`}).join('')}</div>`:calendar(records);
return title('内容中心','把选题、脚本、拍摄、剪辑、审核及发布变成可追踪的交付链。',buttons)+`<div class="filters"><input class="input" id="search" placeholder="按内容标题、达人、负责人搜索" value="${attr(search)}">${action('搜索','search','','btn')}<span class="muted">当前 ${records.length} 项任务</span></div>${data}<div class="note">内容任务可以关联商单，也可以是日常运营；发布必须记录实际作品链接和日期，不能仅靠排期日期判定成功。</div>`;
}
function calendar(records){let [y,m]=calMonth.split('-').map(Number),n=new Date(y,m,0).getDate(),start=(new Date(y,m-1,1).getDay()+6)%7;
return `<div class="panel sectiongap"><div class="panelhead"><h2>${y} 年 ${m} 月 · 交付日历</h2><div class="actions">${action('‹ 上月','calendar-move','-1','btn small')}${action('下月 ›','calendar-move','1','btn small')}</div></div><div class="calendar">${['周一','周二','周三','周四','周五','周六','周日'].map(d=>`<div class="dayhead">${d}</div>`).join('')}${Array(start).fill('<div class="day empty"></div>').join('')}${Array.from({length:n},(_,i)=>{let d=calMonth+'-'+String(i+1).padStart(2,'0');return `<div class="day"><b>${i+1}</b>${records.filter(t=>t.due===d).map(t=>action(t.title,'task-detail',t.id,'cal-event')).join('')}</div>`}).join('')}</div></div>`
}
function deals(){
let records=S.deals.filter(d=>[d.title,d.brand,cname(d.creator),d.owner].join(' ').toLowerCase().includes(search.toLowerCase())),active=records.filter(d=>!['已验收','已取消'].includes(d.stage)),sum=admin()?active.reduce((a,d)=>a+d.quote,0):0;
return title('商务中心','按每一个独立合作单管理品牌、报价、执行、验收和回款，避免串单。',admin()?action('+ 新建商单','new-deal','','btn primary'):'')+
`<div class="statgrid">${stat('全部合作',records.length,'查询范围内','▤')}${stat('推进中',active.length,'未验收、未取消','→')}${stat('已验收',records.filter(x=>x.stage==='已验收').length,'验收不等于收款','✓')}${admin()?stat('储备报价合计','¥'+fmt(sum),'未结束商单报价，非确认收入','¥'):stat('待验收',records.filter(x=>x.stage==='待验收').length,'等待业务确认','!')}</div><div class="filters"><input class="input" id="search" placeholder="搜索品牌、商单、达人" value="${attr(search)}">${action('搜索','search','','btn')}</div><div class="board">${stages.map(st=>{let arr=records.filter(d=>d.stage===st);return `<div class="lane"><div class="lanehead">${st}<span class="badge">${arr.length}</span></div>${arr.map(d=>`<article class="card"><span class="tag">${esc(d.brand)}</span><div class="card-title">${esc(d.title)}</div><div class="card-meta">${esc(cname(d.creator))} · ${esc(d.owner)}</div>${admin()?`<div style="font-weight:700;color:#16826b;">¥${fmt(d.quote)}</div>`:''}<div class="card-foot"><span class="${d.due<dueDate()&&!['已验收','已取消'].includes(st)?'overdue':'tiny muted'}">${d.due.slice(5)} 截止</span>${action('详情','deal-detail',d.id,'btn small')}</div></article>`).join('')}${arr.length?'':empty('暂无记录')}</div>`}).join('')}</div>`;
}
function finance(){
const ds=financeDeal?S.deals.filter(d=>d.id===financeDeal):S.deals,t=totals(ds),l=ledgerFor(ds,true).sort((a,b)=>b.date.localeCompare(a.date));
const rows=ds.map(d=>{let t=totals([d]);return [link(d.title,'deal-detail',d.id),esc(cname(d.creator)),label(d.stage),`¥${fmt(t.rev)}`,`¥${fmt(t.net)}`,`¥${fmt(t.share)}`,`¥${fmt(t.cost)}`,`<span class="${t.profit>=0?'positive':'negative'}">¥${fmt(t.profit)}</span>`,`¥${fmt(t.out)}`,d.stage==='已验收'&&!d.confirmedDate?action('确认收入','confirm-revenue',d.id,'btn small'):['已签约','执行中','待验收','已验收'].includes(d.stage)?action('记流水','ledger-new',d.id,'btn small'):'—'];});
return title('财务中心','区分合同报价、收入确认、回款、达人分成及直接成本；按整数分核算。',monthPicker()+action('+ 新增流水','ledger-new','','btn primary'))+`<div class="statgrid">${stat('期间确认收入','¥'+fmt(t.rev),'仅已验收后人工确认','¥')}${stat('期间净回款','¥'+fmt(t.net),'回款−退款','↙')}${stat('期间贡献利润','¥'+fmt(t.profit),'收入−分成−直接成本','↑')}${stat('全量应收余额','¥'+fmt(t.out),'不受期间筛选影响','!',t.out>0)}</div><div class="filters"><select class="input" id="finance-deal"><option value="">全部商单</option>${S.deals.map(d=>`<option value="${attr(d.id)}" ${financeDeal===d.id?'selected':''}>${esc(d.title)}</option>`).join('')}</select><span class="tag">贡献利润率 ${percent(t.margin)}</span></div><div class="panel sectiongap"><div class="panelhead"><div><h2>合作经营账本</h2><p>报价不计收入，已结束历史不因归档而消失。公共成本暂不摊销。</p></div></div>${rowTable(['商单','达人','状态','确认收入','净回款','分成','直接成本','贡献利润','全量应收','操作'],rows)}</div>${panel('资金及成本流水','每笔均关联具体商单及达人，可追踪新增回款、退款和直接成本',rowTable(['发生日期','商单','达人','类型','金额','说明'],l.map(x=>[x.date,link(deal(x.deal)?.title||x.deal,'deal-detail',x.deal),esc(cname(deal(x.deal)?.creator)),label(ledgerNames[x.type],x.type==='receipt'?'green':x.type==='refund'?'red':'blue'),`¥${fmt(x.amount)}`,esc(x.note)])))}`;
}
function reportControls(r){
  const p=r.report.platform,o=upload.options||{};
  const accounts=S.accounts.filter(a=>a.platform===p);
  return `<div class="sectiongap"><b>已识别 ${esc(p)} · ${r.total} 条作品 · 最多预览 6 条</b>
    <p>原表无账号及统计范围，请核对后台。发布时间仅用于识别作品。原始数据单独归档，不计入看板。</p>
    <div class="formgrid">
      <label>归属账号<select class="input" data-report="account"><option value="">请选择同平台账号</option>${accounts.map(a=>`<option value="${esc(a.id)}" ${a.id===o.account?'selected':''}>${esc(cname(a.creator))} · ${esc(a.id)}</option>`).join('')}</select></label>
      <label>统计口径<select class="input" data-report="kind"><option value="">请确认</option>${['累计快照','区间数据'].map(k=>`<option ${o.kind===k?'selected':''}>${k}</option>`).join('')}</select></label>
      ${o.kind==='区间数据'?`<label>统计开始日<input class="input" type="date" data-report="start" value="${esc(o.start||'')}"></label>`:''}
      <label>统计截止日<input class="input" type="date" data-report="end" value="${esc(o.end||'')}"></label>
    </div>
    <details><summary>查看作品匹配和指标说明</summary><p>${p==='视频号'?'按视频ID匹配，推荐与喜欢分列。':'无作品ID，按标题与发布时间匹配，改名可能重复。比率及观看时长单位待确认。'}${p==='小红书'?'最多前 1000 条，曝光与观看量分列。':''} 空缺显示为 —。</p></details>
    <strong id="report-status" role="status">${esc(reportStatus())}</strong></div>`
}
function reportTable(rows){
  return rowTable(['源行','发布时间','作品','原始字段与数值'],rows.map(x=>[
    x.row+(x.duplicate?' · 重复':''),esc(x.published),esc(x.title||'（无描述）'),
    `<details><summary>${'观看量' in x.fields?'观看量':'播放量'} ${esc(('观看量' in x.fields?x.fields['观看量']:x.fields['播放量'])??'—')} · 查看全部</summary>${Object.entries(x.fields).map(([k,v])=>esc(k)+' '+esc(v??'—')).join('<br>')}</details>`]))
}
function reportHistory(){
  const batches=S.imports.filter(b=>b.checksum);
  if(!batches.length)return '';
  return panel('平台原始报表','按批次查看，区间可能重叠，不合计',batches.map(b=>
    `<details><summary>${esc(b.platform)} · ${esc(b.account)} · ${esc(b.kind)} ${esc(b.start?b.start+' 至 ':'')}${esc(b.end)} · ${esc(b.file)} · 新增 ${b.count} / 重复 ${b.duplicates}</summary>
    <p>${esc(b.id)} · ${esc(b.collected)} · ${esc(b.encoding)} · v${b.version} · SHA-256 ${esc(b.checksum)}</p>
    ${reportTable(S.reports.filter(x=>x.batch===b.id))}</details>`).join(''))
}
function reportStatus(){
  const o=upload.options||{},r=upload.result;
  if(upload.failure)return upload.failure+'，请修正后重试';
  if(upload.checking)return '正在校验，请稍候…';
  if(!S.accounts.some(a=>a.platform===r.report.platform))return '请先在达人中心绑定'+r.report.platform+'账号';
  const missing=[];
  if(!o.account)missing.push('归属账号');
  if(!o.kind)missing.push('统计口径');
  if(o.kind==='区间数据'&&!o.start)missing.push('统计开始日');
  if(!o.end)missing.push('统计截止日');
  if(missing.length)return '请补充'+missing.join('、')+'，填齐后自动校验';
  if(upload.dirty)return '等待自动校验…';
  if(r.errors.length)return '校验未通过：'+r.errors[0].error;
  if(r.pending.length)return r.pending.join('、');
  return '校验通过，可以确认入库';
}
function readyToImport(){
  return upload?.result&&!upload.dirty&&!upload.checking&&!upload.result.pending?.length&&!upload.result.errors.length;
}
function refreshChecks(){
  const status=$('#report-status');
  if(!status)return;
  status.textContent=reportStatus();
  $('[data-act=commit-import]').disabled=!readyToImport();
  $('[data-act=preview-import]').disabled=!!upload.checking;
  $('#import-results').innerHTML=importResults(upload.result);
}
async function checkUpload(current){
  if(!current||current!==upload||current.checking)return;
  clearTimeout(current.timer);
  const opts=current.options;
  current.checking=true;
  current.failure='';
  current.dirty=true;
  refreshChecks();
  try{
    const result=await api('/api/import/preview',{filename:current.filename,data:current.data,...opts});
    if(current!==upload||opts!==current.options)return;
    current.result=result;
    current.dirty=false;
  }catch(err){
    if(current!==upload||opts!==current.options)return;
    current.failure=err.message;
    if(!current.result?.report)showToast(err.message,true);
  }finally{
    if(current===upload&&opts===current.options){
      current.checking=false;
      if($('#report-status'))refreshChecks();
      else render();
    }
  }
}
function changeReport(e){
  const key=e.target.dataset.report;
  if(!key||!upload||upload.options?.[key]===e.target.value)return;
  const current=upload;
  clearTimeout(current.timer);
  const o=current.options={...current.options,[key]:e.target.value};
  if(key==='kind')delete o.start;
  current.dirty=true;
  current.failure='';
  current.checking=false;
  if(key==='kind')render();
  refreshChecks();
  if(o.account&&o.kind&&o.end&&(o.kind!=='区间数据'||o.start))
    current.timer=setTimeout(()=>checkUpload(current),250);
}
document.addEventListener('change',changeReport);
document.addEventListener('input',e=>{if(e.target.type==='date')changeReport(e)});
function importResults(r){return r&&!upload.dirty?`<div style="margin-top:12px" class="note ${r.errors.length?'warn':''}">${r.pending?.length?"初步识别：候选":"校验结果：新增"} ${r.new} 条 · 重复跳过 ${r.duplicates} 条 · 错误 ${r.errors.length} 条。${r.errors.map(e=>`<div>第 ${e.row} 行：${esc(e.error)}</div>`).join('')}</div>${r.report?reportTable(r.preview):rowTable(['日期','达人','平台','作品','播放'],r.preview.map(x=>[x.date,esc(cname(x.creator)),esc(x.platform),esc(x.title),integer(x.views)]))}`:''}
function dataCenter(){
const m=selectedMetrics(),r=upload?.result;
return title('数据中心','使用合法导出的数据文件进行归集，校验达人、账号、日期、作品和重复项。',monthPicker()+action('↓ CSV导入模板','download-template','','btn')+action('↓ 示例数据','download-example','','btn'))+`<div class="statgrid">${stat('有效账号',S.accounts.length,'由达人资料关联','◉')}${stat('作品快照',m.length,'期间去重后作品数','▥')}${stat('有效播放记录',m.filter(x=>x.views!==null).length,'缺失值不视为零','✓')}${stat('期间有效播放',short(statViews(m)),'每作品最新快照合计','▶')}</div><div class="panel sectiongap"><div class="panelhead"><div><h2>导入作品快照</h2><p>支持 CSV（UTF-8/GB18030）和 XLSX，最多 1000 行、2MB；支持通用模板及抖音、小红书、视频号原始表。</p></div></div><div class="uploadbox"><b style="font-size:16px">选择平台后台导出的数据表</b><br><label class="btn" style="display:inline-block;margin:12px auto 8px" for="upload-file">${upload?"更换文件":"选择文件"}</label><input hidden id="upload-file" type="file" accept=".csv,.xlsx">${upload?`<div class="tiny">${esc(upload.filename)}</div>${r?.report?reportControls(r):""}`:''}<div class="actions" style="justify-content:center;margin-top:10px">${action('预览校验','preview-import','','btn primary',upload?'':'disabled')}${action('确认入库','commit-import','','btn',readyToImport()?'':'disabled')}</div></div><div id="import-results">${importResults(r)}</div></div>${reportHistory()}<div class="panel sectiongap"><div class="panelhead"><div><h2>作品数据快照</h2><p>可核对原始来源；同一作品同日冲突不自动覆盖。</p></div></div>${rowTable(['日期','达人','平台','账号','作品','播放','点赞','评论','收藏','来源'],m.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,50).map(x=>[x.date,esc(cname(x.creator)),esc(x.platform),esc(x.account),esc(x.title),integer(x.views),integer(x.likes),integer(x.comments),integer(x.saves),esc(x.source)]))}</div><div class="cols half"><div>${panel('导入历史','若无有效新增，重复导入也会留下审计记录',rowTable(['时间','文件','新增','重复'],S.imports.map(x=>[x.date,esc(x.file),x.count,x.duplicates])))}</div>${admin()?`<div>${panel('操作审计','负责人可查看最近操作',`<div class="timeline">${S.audit.slice(0,9).map(a=>`<div class="timeline-row"><i class="dot"></i><div><b>${esc(a.detail||a.action)}</b><div class="tiny muted">${esc(a.date)} · ${a.role==='admin'?'负责人':'运营专员'}</div></div></div>`).join('')||empty('暂无操作记录')}</div>`)}</div>`:''}</div>`;
}
const field=(label,name,value='',type='text',opts={})=>`<div class="field ${opts.full?'full':''}"><label>${esc(label)}</label>${type==='textarea'?`<textarea class="input" name="${name}" maxlength="300" ${opts.required===false?'':'required'}>${esc(value)}</textarea>`:type==='select'?`<select class="input" name="${name}" ${opts.required===false?'':'required'}>${(opts.options||[]).map(o=>`<option value="${attr(o[0])}" ${String(o[0])===String(value)?'selected':''}>${esc(o[1])}</option>`).join('')}</select>`:`<input class="input" type="${type}" name="${name}" value="${attr(value)}" ${opts.required===false?'':'required'} ${type==='number'?`min="0" step="${opts.step||'1'}"`:''} maxlength="150">`}</div>`;
function modal(title,inner,wide=false){box.innerHTML=`<div class="modal-overlay"><section class="modal-box ${wide?'wide':''}"><div class="modal-head"><h2>${esc(title)}</h2>${action('×','close','','close')}</div>${inner}</section></div>`;box.querySelector('.modal-overlay').addEventListener('click',e=>{if(e.target===e.currentTarget)close()})}
function close(){box.innerHTML=''}
function formModal(title,fields,a,extra={},bind=null,onDone=null){modal(title,`<form id="modal-form"><div class="formgrid">${fields}</div><div class="err" id="modal-err"></div><div class="modal-footer">${action('取消','close','','btn')}<button class="btn primary" type="submit">保存</button></div></form>`);const f=$('#modal-form');if(bind)bind(f);f.addEventListener('submit',async e=>{e.preventDefault();const b=f.querySelector('[type=submit]');b.disabled=true;try{const j=await mutate(a,{...extra,...Object.fromEntries(new FormData(f))});close();if(onDone)onDone(j);render();showToast(j.message)}catch(e){$('#modal-err').textContent=e.message;b.disabled=false}})}
function choices(arr,get=v=>v){return arr.map(x=>[get(x),get(x)])}
const platforms=choices(['抖音','小红书','视频号','快手','B站','其他']);
function creatorForm(c){let fields=field('达人昵称','name',c?.name||'')+field('内容定位','niche',c?.niche||'')+field('运营负责人','owner',c?.owner||'小周')+field('合约到期日','contractEnd',c?.contractEnd||'2027-12-31','date');if(c){fields+=field('经营状态','status',c.status,'select',{options:choices(['重点孵化','稳定增长','优质核心','观察调整'])})}else{fields+=field('平台','platform','抖音','select',{options:platforms})+field('账号ID（唯一）','account','')+field('粉丝数量','followers',0,'number')};fields+=field('备注','notes',c?.notes||'','textarea',{full:true,required:false});formModal(c?'编辑达人档案':'新增达人',fields,c?'creator_edit':'creator_add',c?{id:c.id}:{},null,j=>{if(j.id){page='creators';detail=j.id}})}
function accountForm(cid){formModal('新增平台账号',field('平台','platform','抖音','select',{options:platforms})+field('账号ID（唯一）','account','')+field('粉丝数量','followers',0,'number'), 'account_add',{creator:cid})}
function creatorOptions(){return S.creators.map(c=>[c.id,c.name+' · '+c.id])}
function accountOptions(cid){return S.accounts.filter(a=>a.creator===cid).map(a=>[a.id,a.platform+' · '+a.id])}
function updateOptions(el,opts){el.innerHTML=opts.map(([v,n])=>`<option value="${attr(v)}">${esc(n)}</option>`).join('')}
function dealForm(cid=''){if(!admin())return showToast('运营专员无商单金额权限',true);cid=creator(cid)?cid:S.creators[0].id;
formModal('新建商务合作',field('合作标题','title','')+field('品牌客户','brand','')+field('合作达人','creator',cid,'select',{options:creatorOptions()})+field('关联平台账号','account',accountOptions(cid)[0]?.[0],'select',{options:accountOptions(cid)})+field('报价（元）','quote',10000,'number',{step:'0.01'})+field('交付截止','due','2027-01-15','date')+field('商务负责人','owner','小周')+field('合作备注','notes','','textarea',{full:true,required:false}),'deal_add',{},f=>{f.elements.creator.addEventListener('change',()=>updateOptions(f.elements.account,accountOptions(f.elements.creator.value)))},j=>{page='deals';search='';setTimeout(()=>openDeal(j.id),20)})}
function taskForm(id=''){
const d=deal(id);let cid=d?d.creator:creator(id)?id:S.creators[0].id,aid=d?d.account:accountOptions(cid)[0]?.[0];
const dealOptions=(c,a)=>[['','日常内容（不关联商单）'],...S.deals.filter(x=>x.creator===c&&x.account===a&&!['待验收','已验收','已取消'].includes(x.stage)).map(x=>[x.id,x.title])];
formModal('新建内容任务',field('内容标题','title','')+field('关联达人','creator',cid,'select',{options:creatorOptions()})+field('平台账号','account',aid,'select',{options:accountOptions(cid)})+field('关联商单','deal',d?.id||'','select',{options:dealOptions(cid,aid),required:false})+field('负责人','owner',creator(cid).owner)+field('交付日期','due','2027-01-10','date')+field('内容要求','notes','','textarea',{full:true,required:false}),'task_add',{},f=>{const sync=()=>updateOptions(f.elements.deal,dealOptions(f.elements.creator.value,f.elements.account.value));f.elements.creator.addEventListener('change',()=>{updateOptions(f.elements.account,accountOptions(f.elements.creator.value));sync()});f.elements.account.addEventListener('change',sync)},j=>{page='content';search='';setTimeout(()=>openTask(j.id),20)})
}
function stepper(list,current){let n=list.indexOf(current);return `<div class="stepper">${list.map((v,i)=>`<span class="${i<n?'done':i===n?'current':''}">${esc(v)}</span>`).join('')}</div>`}
function openTask(id){const t=find(S.tasks,id);if(!t)return;let index=taskStages.indexOf(t.status),next=taskStages[index+1];modal('内容交付详情',`<div class="eyebrow">${esc(t.id)} / CONTENT</div><h2 style="margin:8px 0">${esc(t.title)}</h2>${stepper(taskStages,t.status)}<div class="details"><div class="detailbox">达人<b>${esc(cname(t.creator))}</b></div><div class="detailbox">账号<b>${esc(t.account)}</b></div><div class="detailbox">负责人<b>${esc(t.owner)}</b></div><div class="detailbox">截止日期<b>${t.due}</b></div><div class="detailbox">合作商单<b>${esc(deal(t.deal)?.title||'日常内容')}</b></div><div class="detailbox">实际发布<b>${esc(t.published||'未确认')}</b></div></div><p class="subtitle">${esc(t.notes||'暂无备注')}</p>${t.url?`<div class="note">已记录作品地址：${esc(t.url)}</div>`:''}<div class="modal-footer">${next?action('推进到 '+next,'task-advance',id,'btn primary'):''}${action('关闭','close','','btn')}</div>`,true)}
function openDeal(id){const d=deal(id);if(!d)return;let i=stages.indexOf(d.stage),next=i<5?stages[i+1]:null,ts=S.tasks.filter(t=>t.deal===id),t=admin()?totals([d],false):null;modal('商务合作详情',`<div class="eyebrow">${esc(d.id)} / COMMERCIAL DEAL</div><h2 style="margin:8px 0">${esc(d.title)}</h2>${d.stage==='已取消'?label(d.stage):stepper(stages.slice(0,6),d.stage)}<div class="details"><div class="detailbox">合作品牌<b>${esc(d.brand)}</b></div><div class="detailbox">达人<b>${esc(cname(d.creator))}</b></div><div class="detailbox">渠道账号<b>${esc(d.account)}</b></div><div class="detailbox">负责人<b>${esc(d.owner)}</b></div><div class="detailbox">交付截止<b>${d.due}</b></div>${admin()?`<div class="detailbox">当前报价<b>¥${fmt(d.quote)}</b></div>`:''}</div>${admin()?`<div class="details" style="margin-top:10px"><div class="detailbox">确认收入<b>¥${fmt(t.rev)}</b></div><div class="detailbox">净回款<b>¥${fmt(t.net)}</b></div><div class="detailbox">应收余额<b>¥${fmt(t.out)}</b></div></div>`:''}<div style="margin-top:16px"><div class="panelhead"><h2>交付任务</h2>${!['待验收','已验收','已取消'].includes(d.stage)?action('+ 新建交付','new-task',id,'btn small'):''}</div>${rowTable(['内容任务','发布状态','截止日期'],ts.map(x=>[link(x.title,'task-detail',x.id),label(x.status),x.due]))}</div><p class="subtitle">${esc(d.notes)}</p>${next==='待验收'&&(!ts.length||ts.some(t=>t.status!=='已发布'))?'<div class="note warn">待验收门槛：至少一项交付，并且所有关联内容已确认发布。</div>':''}<div class="modal-footer">${next?action('推进到 '+next,'deal-advance',id,'btn primary'):''}${admin()&&d.stage==='已验收'&&!d.confirmedDate?action('确认收入','confirm-revenue',id,'btn primary'):''}${admin()&&['已签约','执行中','待验收','已验收'].includes(d.stage)?action('新增流水','ledger-new',id,'btn'):''}${admin()&&next?action('修改报价','edit-quote',id,'btn'):''}${admin()&&next?action('取消商单','cancel-deal',id,'btn danger'):''}${action('关闭','close','','btn')}</div>`,true)}
function ledgerForm(id=''){let allowed=S.deals.filter(d=>['已签约','执行中','待验收','已验收'].includes(d.stage));if(!allowed.length)return showToast('没有已签约商单',true);if(id&&!allowed.some(d=>d.id===id))return showToast('仅已签约或执行中的商单可登记财务流水',true);if(!id)id=allowed[0].id;formModal('登记财务流水',field('关联商单','deal',id,'select',{options:allowed.map(d=>[d.id,d.title+' · '+cname(d.creator)])})+field('流水类型','type','receipt','select',{options:Object.entries(ledgerNames)})+field('发生日期','date',today(),'date')+field('金额（元）','amount','','number',{step:'0.01'})+field('流水说明','note','','textarea',{full:true}),'ledger_add',{},null,()=>{if(page==='deals')setTimeout(()=>openDeal(id),20)})}
async function doAction(act,id){try{
if(act==='drill')return drill(id);
if(act==='period'){month=id;render();return}
if(act==='reset-sim'){
  modal('恢复年度模拟数据',`<p>仅清除当前模拟库的修改和导入记录，恢复初始的 30 位达人和全年业务数据。此操作无法撤销。</p><div class="modal-footer">${action('取消','close')}${action('确认重置','confirm-sim',S.revision,'btn primary')}</div>`);
  return
}
if(act==='confirm-sim'){
  const result=await mutate('reset_simulation',{revision:Number(id)});
  upload=null;page='dash';month=calMonth='2026-12';detail=search=financeDeal='';close();render();showToast(result.message);return
}
if(act==='nav'){page=id;detail='';search='';upload=null;close();render();return}
if(act==='logout'){await api('/api/logout',{});upload=null;login();return}
if(act==='close'){close();return}
if(act==='back'){detail='';render();return}
if(act==='search'){search=$('#search')?.value||'';render();return}
if(act==='creator-detail'){page='creators';detail=id;close();render();return}
if(act==='new-creator')return creatorForm(null);
if(act==='edit-creator')return creatorForm(creator(id));
if(act==='new-account')return accountForm(id);
if(act==='new-deal')return dealForm(id);
if(act==='new-task')return taskForm(id);
if(act==='content-view'){contentView=id;render();return}
if(act==='calendar-move'){const [y,m]=calMonth.split('-').map(Number),d=new Date(y,m-1+Number(id),1);calMonth=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;render();return}
if(act==='deal-detail')return openDeal(id);
if(act==='task-detail')return openTask(id);
if(act==='task-advance'){let t=find(S.tasks,id),next=taskStages[taskStages.indexOf(t.status)+1];if(next==='已发布')return formModal('确认实际发布',field('实际作品链接','url','https://example.invalid/demo/'+t.id,'url',{full:true})+field('实际发布日期','date',today(),'date'),'task_stage',{id,status:next},null,()=>setTimeout(()=>openTask(id),20));const j=await mutate('task_stage',{id,status:next});render();openTask(id);showToast(j.message);return}
if(act==='deal-advance'){let d=deal(id),next=stages[stages.indexOf(d.stage)+1];const j=await mutate('deal_stage',{id,stage:next});render();openDeal(id);showToast(j.message);return}
if(act==='cancel-deal')return formModal('取消商单',field('取消原因','reason','','textarea',{full:true}),'deal_stage',{id,stage:'已取消'},null,()=>setTimeout(()=>openDeal(id),20));
if(act==='edit-quote')return formModal('调整报价',field('报价（元）','quote',deal(id).quote/100,'number',{step:'0.01'}),'deal_quote',{id},null,()=>setTimeout(()=>openDeal(id),20));
if(act==='confirm-revenue')return formModal('确认已验收商单收入',field('确认收入（元）','amount',deal(id).quote/100,'number',{step:'0.01'})+field('确认日期','date',today(),'date'),'deal_confirm',{id},null,()=>{if(page==='deals')setTimeout(()=>openDeal(id),20)});
if(act==='ledger-new')return ledgerForm(id);
if(act==='download-template'||act==='download-example'){let headers='日期,达人编号,平台,账号ID,作品ID,作品标题,播放量,点赞量,评论量,收藏量\n';let txt=headers+(act==='download-example'?'2026-12-31,D001,抖音,DY-A001,DEMO-IMPORT-001,示例导入作品,24000,1320,95,240\n2026-12-31,D002,抖音,DY-A002,DEMO-IMPORT-002,示例力量训练,35000,1680,120,370\n':'');let b=new Blob(['\uFEFF'+txt],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(b),a=document.createElement('a');a.href=url;a.download=act==='download-example'?'演示作品数据.csv':'作品数据导入模板.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),500);return}
if(act==='preview-import')return checkUpload(upload);
if(act==='commit-import'){if(!readyToImport())return;const j=await mutate('import',{filename:upload.filename,data:upload.data,...upload.options});upload=null;render();showToast(j.message);return}
}catch(e){showToast(e.message,true)}}
document.addEventListener('click',e=>{let b=e.target.closest('[data-act]');if(!b||b.disabled)return;e.preventDefault();doAction(b.dataset.act,b.dataset.id||'')});
document.addEventListener('keydown',e=>{if(e.key==='Escape')close();if(e.key==='Enter'&&e.target.id==='search'){e.preventDefault();doAction('search','')}});
api('/api/state').then(s=>{S=s;render()}).catch(login);
})();
