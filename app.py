# -*- coding: utf-8 -*-
"""MCN pilot: local-only demo. No remote integrations."""
from contextlib import contextmanager
import argparse, base64, csv, datetime as dt, io, json, os, re, secrets, sqlite3, threading, webbrowser
from decimal import Decimal, InvalidOperation
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlparse
ROOT=Path(__file__).resolve().parent
DEAL_STAGES=['线索','洽谈','已签约','执行中','待验收','已验收','已取消']
TASK_STAGES=['选题','脚本','拍摄','剪辑','审核','待发布','已发布']
HEADERS=['日期','达人编号','平台','账号ID','作品ID','作品标题','播放量','点赞量','评论量','收藏量']
LOCK=threading.RLock()
SESSIONS={}
PORT=8765
DATE='2026-12-31'
USERS={'负责人':('admin','demo123'), '运营专员':('operator','demo456')}
def today(): return dt.date.today().isoformat()
def money(n):
    try:
        d=Decimal(str(n))
        if not d.is_finite() or d<0 or d>Decimal('100000000') or d.as_tuple().exponent < -2: raise ValueError()
        return int(d*100)
    except (ValueError,InvalidOperation): raise ValueError('金额必须为0至1亿元的有效数字，最多两位小数')
def date(v):
    try: return dt.date.fromisoformat(str(v)).isoformat()
    except: raise ValueError('日期需为 YYYY-MM-DD')
def clean(v, field, limit=150, required=True):
    s=str(v or '').strip()
    if required and not s: raise ValueError(field+'不能为空')
    if len(s)>limit: raise ValueError(field+'长度过长')
    return s
def lookup(items, id, message='记录不存在'):
    for x in items:
        if x['id']==id: return x
    raise ValueError(message)
def new_id(prefix): return prefix+secrets.token_hex(4).upper()
def seed():
    cs=[
      ('D001','阿岚体态课','体态改善','小周','稳定增长','2027-09-30',[('抖音','DY-A001',286000),('小红书','XHS-A001',98000)]),
      ('D002','林野力量','力量训练','小王','优质核心','2027-06-30',[('抖音','DY-A002',412000),('B站','BILI-A002',63000)]),
      ('D003','元气生活研究所','科学减脂','小周','重点孵化','2027-12-31',[('小红书','XHS-A003',126000)]),
      ('D004','轻松动起来','中老年运动','小陈','重点孵化','2027-04-30',[('视频号','WX-A004',182000)]),
      ('D005','每周三练','居家健身','小王','稳定增长','2027-11-30',[('抖音','DY-A005',168000)]),
      ('D006','小满伸展','拉伸放松','小陈','观察调整','2027-02-28',[('小红书','XHS-A006',53000)])
    ]
    creators=[];accounts=[]
    for cid,name,niche,owner,status,end,acs in cs:
        creators.append(dict(id=cid,name=name,niche=niche,owner=owner,status=status,contractEnd=end,notes='虚构演示达人；可编辑运营定位及签约信息。'))
        for platform,aid,followers in acs: accounts.append(dict(id=aid,creator=cid,platform=platform,followers=followers))
    deals=[
      ('B001','冬季体态训练推广','悦动装备','D001','DY-A001','已验收','2026-12-20',30000,30000,'2026-12-20','小周'),
      ('B002','力量器械测评','劲能运动','D002','DY-A002','已验收','2026-12-26',20000,20000,'2026-12-26','小王'),
      ('B003','轻食品牌合作','青禾食品','D003','XHS-A003','执行中','2027-01-05',18000,0,None,'小周'),
      ('B004','春节运动公益内容','活力空间','D004','WX-A004','待验收','2026-12-28',15000,0,None,'小陈'),
      ('B005','家用训练装备','悦动装备','D005','DY-A005','洽谈','2027-01-15',12000,0,None,'小王'),
      ('B006','运动恢复用品','青禾食品','D001','XHS-A001','已签约','2027-01-10',16000,0,None,'小周'),
      ('B007','伸展课程合作','轻羽生活','D006','XHS-A006','线索','2027-01-20',8000,0,None,'小陈'),
      ('B008','训练计划短视频','劲能运动','D002','BILI-A002','执行中','2027-01-08',23000,0,None,'小王')]
    ds=[dict(id=i,title=t,brand=b,creator=c,account=a,stage=s,due=due,quote=q*100,confirmed=rv*100,confirmedDate=rd,owner=o,notes='虚构商务项目') for i,t,b,c,a,s,due,q,rv,rd,o in deals]
    ts=[
      ('T001','冬季肩颈训练短视频','B001','D001','DY-A001','已发布','2026-12-18','小周'),
      ('T002','核心力量器械对比','B002','D002','DY-A002','已发布','2026-12-24','小王'),
      ('T003','一周轻食选题脚本','B003','D003','XHS-A003','脚本','2027-01-02','小周'),
      ('T004','公益健身动作演示','B004','D004','WX-A004','已发布','2026-12-26','小陈'),
      ('T005','居家深蹲选题','', 'D005','DY-A005','选题','2027-01-03','小王'),
      ('T006','睡前拉伸课','', 'D006','XHS-A006','审核','2026-12-30','小陈'),
      ('T007','新年恢复计划短视频','B006','D001','XHS-A001','选题','2027-01-05','小周'),
      ('T008','初学者力量指南','B008','D002','BILI-A002','剪辑','2027-01-04','小王')]
    tasks=[dict(id=i,title=t,deal=b,creator=c,account=a,status=s,due=d,owner=o,notes='',published=('2026-12-18' if i=='T001' else '2026-12-24' if i=='T002' else '2026-12-26') if s=='已发布' else '',url=('https://example.invalid/demo/'+i) if s=='已发布' else '') for i,t,b,c,a,s,d,o in ts]
    ledger=[]
    for b,rows in [('B001',[('receipt',30000,'2026-12-24'),('share',18000,'2026-12-20'),('cost',6000,'2026-12-20')]),('B002',[('receipt',8000,'2026-12-29'),('share',8000,'2026-12-26'),('cost',4000,'2026-12-26')])]:
        for typ,n,d in rows: ledger.append(dict(id=new_id('L'),deal=b,type=typ,amount=n*100,date=d,note='样例记录'))
    metrics=[]
    for j,a in enumerate(accounts):
        for k,day in enumerate([3,10,17,24,30]):
            v=(j+3)*7000+(k+1)*5300+(j%3)*k*1200
            metrics.append(dict(date=f'2026-12-{day:02}',creator=a['creator'],platform=a['platform'],account=a['id'],work=f'WORK-{j+1:02}-{k+1:02}',title=['基础动作拆解','一周训练计划','日常训练小技巧','内容复盘','训练常见误区'][k],views=v,likes=int(v*.052),comments=int(v*.004),saves=int(v*.013),source='演示数据'))
    return dict(creators=creators,accounts=accounts,deals=ds,tasks=tasks,ledger=ledger,metrics=metrics,imports=[],audit=[],revision=0)
class Store:
    def __init__(self,path,simulate=False):
        self.simulate=simulate
        if simulate and Path(path).name!='simulation.sqlite':
            raise ValueError('模拟模式只允许使用专用数据库')
        self.path=Path(path);self.path.parent.mkdir(parents=True,exist_ok=True)
        with self.connect() as c:
            c.execute('CREATE TABLE IF NOT EXISTS demo_state (id INTEGER PRIMARY KEY CHECK(id=1), body TEXT NOT NULL)')
            row=c.execute('SELECT body FROM demo_state WHERE id=1').fetchone()
            if simulate:
                from simulation import generate, VERSION
                if row and json.loads(row[0]).get('simulation')!=VERSION:
                    raise ValueError('数据库不属于当前模拟版本')
            if not row:
                initial=generate() if simulate else seed()
                c.execute('INSERT INTO demo_state VALUES(1,?)',(json.dumps(initial,ensure_ascii=False),))
    @contextmanager
    def connect(self):
        c=sqlite3.connect(self.path,timeout=8)
        try:
            with c: yield c
        finally: c.close()
    def read(self):
        with LOCK,self.connect() as c: return json.loads(c.execute('SELECT body FROM demo_state WHERE id=1').fetchone()[0])
    def update(self,action,body,role):
        with LOCK,self.connect() as c:
            c.execute('BEGIN IMMEDIATE')
            s=json.loads(c.execute('SELECT body FROM demo_state WHERE id=1').fetchone()[0])
            if action=='reset_simulation':
                from simulation import generate, VERSION
                if not self.simulate or role!='admin' or s.get('simulation')!=VERSION:
                    raise PermissionError('仅模拟库负责人可重置')
                if body.get('revision')!=s['revision']:
                    raise ValueError('数据已变化，请刷新后重新确认')
                previous=s['revision']
                s=generate()
                s['revision']=previous
                result={'message':'已恢复年度模拟数据'}
            else:
                result=mutate(s,action,body,role)
            s['revision']+=1
            s['audit'].insert(0,dict(date=dt.datetime.now().isoformat(timespec='seconds'),action=action,role=role,detail=result.get('message','')))
            s['audit']=s['audit'][:300]
            c.execute('UPDATE demo_state SET body=? WHERE id=1',(json.dumps(s,ensure_ascii=False),))
            return result
def account_check(s,cid,aid):
    a=lookup(s['accounts'],aid,'账号不存在')
    if a['creator']!=cid: raise ValueError('账号与达人不匹配')
    return a
def net_received(s,bid):
    return sum((1 if l['type']=='receipt' else -1 if l['type']=='refund' else 0)*l['amount'] for l in s['ledger'] if l['deal']==bid)
def mutate(s,action,p,role):
    financial={'deal_add','deal_quote','deal_confirm','ledger_add'}
    if role!='admin' and action in financial: raise PermissionError('运营专员没有财务及商单金额权限')
    if action=='creator_add':
        name=clean(p.get('name'),'达人昵称')
        if any(x['name']==name for x in s['creators']): raise ValueError('昵称已存在，请使用独立达人并核实重复档案')
        cid=new_id('D'); s['creators'].append(dict(id=cid,name=name,niche=clean(p.get('niche'),'定位'),owner=clean(p.get('owner'),'负责人'),status='重点孵化',contractEnd=date(p.get('contractEnd')),notes=clean(p.get('notes'),'备注',300,False)))
        aid=clean(p.get('account'),'账号ID',80)
        if any(x['id']==aid for x in s['accounts']): raise ValueError('账号ID已存在')
        platform=clean(p.get('platform'),'平台',20);f=int(p.get('followers') or 0)
        if f<0: raise ValueError('粉丝数不能为负')
        s['accounts'].append(dict(id=aid,creator=cid,platform=platform,followers=f))
        return {'message':'已新增达人 '+name,'id':cid}
    if action=='creator_edit':
        d=lookup(s['creators'],p['id']);name=clean(p.get('name'),'达人昵称')
        if any(x['id']!=d['id'] and x['name']==name for x in s['creators']): raise ValueError('昵称已存在')
        status=clean(p.get('status'),'阶段')
        if status not in ['重点孵化','稳定增长','优质核心','观察调整']: raise ValueError('阶段无效')
        d.update(name=name,niche=clean(p.get('niche'),'定位'),owner=clean(p.get('owner'),'负责人'),status=status,contractEnd=date(p.get('contractEnd')),notes=clean(p.get('notes'),'备注',300,False))
        return {'message':'达人资料已更新'}
    if action=='account_add':
        cid=p['creator'];lookup(s['creators'],cid)
        aid=clean(p.get('account'),'账号ID',80)
        if any(x['id']==aid for x in s['accounts']): raise ValueError('账号ID重复')
        f=int(p.get('followers') or 0)
        if f<0: raise ValueError('粉丝数不能为负')
        s['accounts'].append(dict(id=aid,creator=cid,platform=clean(p.get('platform'),'平台',20),followers=f))
        return {'message':'平台账号已新增'}
    if action=='deal_add':
        cid=p['creator'];account_check(s,cid,p['account'])
        bid=new_id('B')
        s['deals'].append(dict(id=bid,title=clean(p.get('title'),'商单名称'),brand=clean(p.get('brand'),'品牌'),creator=cid,account=p['account'],stage='线索',due=date(p.get('due')),quote=money(p.get('quote')),confirmed=0,confirmedDate=None,owner=clean(p.get('owner'),'商务负责人'),notes=clean(p.get('notes'),'备注',300,False)))
        return {'message':'商单已建立','id':bid}
    if action=='deal_stage':
        d=lookup(s['deals'],p['id']);target=p['stage'];old=d['stage']
        if old in ('已验收','已取消'): raise ValueError('已结束商单不可再次推进')
        if target=='已取消':
            if role!='admin': raise PermissionError('仅负责人可以取消商单')
            if d['confirmed'] or any(l['deal']==d['id'] for l in s['ledger']): raise ValueError('已有财务记录，不能直接取消')
            if not clean(p.get('reason'),'取消原因'): raise ValueError('需要取消原因')
        elif DEAL_STAGES.index(old)+1>=6 or target!=DEAL_STAGES[DEAL_STAGES.index(old)+1]: raise ValueError('请按业务节点逐步推进')
        if target in ('待验收','已验收'):
            related=[t for t in s['tasks'] if t['deal']==d['id']]
            if not related or any(t['status']!='已发布' for t in related): raise ValueError('该商单至少有一项内容交付，且所有交付须已确认发布')
        d['stage']=target
        return {'message':d['title']+'：'+old+' → '+target}
    if action=='deal_quote':
        d=lookup(s['deals'],p['id'])
        if d['stage'] in ('已验收','已取消'): raise ValueError('已结束商单报价锁定')
        d['quote']=money(p.get('quote'));return {'message':'商单报价已更新'}
    if action=='deal_confirm':
        d=lookup(s['deals'],p['id'])
        if d['stage']!='已验收': raise ValueError('商单验收后才可确认收入')
        if d['confirmedDate']: raise ValueError('收入已确认，Demo不支持覆盖已入账收入')
        n=money(p.get('amount'))
        if n<=0: raise ValueError('确认收入须大于0')
        if n<net_received(s,d['id']): raise ValueError('确认收入不能低于已净收款，请核对预收及退款')
        d['confirmed']=n; d['confirmedDate']=date(p.get('date'));return {'message':'收入已确认'}
    if action=='task_add':
        cid=p['creator'];account_check(s,cid,p['account'])
        bid=p.get('deal','')
        if bid:
            d=lookup(s['deals'],bid)
            if d['creator']!=cid or d['account']!=p['account'] or d['stage'] in ('待验收','已验收','已取消'): raise ValueError('达人、账号或商单状态不允许建立此交付')
        tid=new_id('T');s['tasks'].append(dict(id=tid,title=clean(p.get('title'),'内容名称'),deal=bid,creator=cid,account=p['account'],status='选题',due=date(p['due']),owner=clean(p.get('owner'),'负责人'),notes=clean(p.get('notes'),'备注',300,False),published='',url=''))
        return {'message':'内容任务已创建','id':tid}
    if action=='task_stage':
        t=lookup(s['tasks'],p['id']);old=t['status'];target=p['status']
        if old=='已发布' or target!=TASK_STAGES[TASK_STAGES.index(old)+1]: raise ValueError('请按任务节点逐步推进')
        if target=='已发布':
            url=clean(p.get('url'),'已发布作品链接',500)
            if not re.match(r'^https?://',url,re.I): raise ValueError('请输入 http/https 作品链接')
            t['url']=url;t['published']=date(p.get('date'))
        t['status']=target; return {'message':t['title']+'：'+old+' → '+target}
    if action=='ledger_add':
        d=lookup(s['deals'],p['deal']); typ=p['type']; amount=money(p.get('amount')); day=date(p.get('date'))
        if typ not in ('receipt','share','cost','refund'):raise ValueError('未知流水类型')
        if not amount: raise ValueError('流水金额须大于0')
        if d['stage'] not in ('已签约','执行中','待验收','已验收'):raise ValueError('尚未签约的商单不可记账')
        if typ=='refund' and amount>net_received(s,d['id']): raise ValueError('退款不得超过已净收款')
        if typ=='receipt' and d['confirmedDate'] and amount+net_received(s,d['id'])>d['confirmed']:raise ValueError('净收款不能超过确认收入；请核对是否重复录入')
        s['ledger'].append(dict(id=new_id('L'),deal=d['id'],type=typ,amount=amount,date=day,note=clean(p.get('note'),'流水说明',200)))
        return {'message':'财务流水已登记'}
    if action=='import':
        parsed=inspect_import(s,p)
        if parsed['errors']: raise ValueError('存在错误行，请先修正后导入（本次不入库）')
        if parsed.get('pending'): raise ValueError('请确认账号、统计口径和日期')
        batch=new_id('I')
        meta=parsed.get('report',{})
        if meta:
            meta['collected']=dt.datetime.now().isoformat(timespec='seconds')
            s.setdefault('reports',[]).extend(dict(row,batch=batch) for row in parsed['new'])
        else:
            s['metrics'].extend(parsed['new'])
        s['imports'].insert(0,dict(id=batch,**meta,date=today(),file=clean(p['filename'],'文件名',150),count=len(parsed['new']),duplicates=parsed['duplicates'],role=role))
        return {'message':f"导入完成：新增 {len(parsed['new'])} 条，跳过重复 {parsed['duplicates']} 条"}
    raise ValueError('不支持的操作')
def metric_key(x): return (x['date'],x['platform'],x['account'],x['work'])
def inspect_import(s,p):
    filename=clean(p['filename'],'文件名',150)
    try: raw=base64.b64decode(p['data'],validate=True)
    except: raise ValueError('文件编码无效')
    if not raw or len(raw)>2_000_000: raise ValueError('文件为空或超过2MB')
    if filename.lower().endswith('.xlsx'):
        encoding='XLSX'
        import zipfile
        try:
            with zipfile.ZipFile(io.BytesIO(raw)) as z:
                if sum(i.file_size for i in z.infolist())>20_000_000: raise ValueError('Excel 解压体积过大')
            import openpyxl
            wb=openpyxl.load_workbook(io.BytesIO(raw),read_only=True,data_only=False,keep_links=False)
            sheet=wb.active; rows=[]
            def cell_text(v):
                if isinstance(v,dt.datetime):
                    return v.date().isoformat() if rows and rows[0]==HEADERS else v.isoformat(' ')
                if isinstance(v,dt.date):return v.isoformat()
                return '' if v is None else str(v)
            for idx,r in enumerate(sheet.iter_rows(values_only=True)):
                if idx>1001: raise ValueError('最多1000行')
                rows.append([cell_text(v) for v in r])
            wb.close()
        except ImportError: raise ValueError('本机缺少Excel解析库，请另存CSV')
        except ValueError:raise
        except Exception: raise ValueError('无法解析Excel，请使用模板')
    else:
        try: txt=raw.decode('utf-8-sig'); encoding='UTF-8 BOM' if raw.startswith(b'\xef\xbb\xbf') else 'UTF-8'
        except UnicodeDecodeError:
            try:txt=raw.decode('gb18030'); encoding='GB18030'
            except:raise ValueError('CSV文件编码不支持')
        rows=list(csv.reader(io.StringIO(txt)))
    if not rows or [v.strip() for v in rows[0]]!=HEADERS:
        from platform_reports import inspect_report
        return inspect_report(s,p,rows,raw,encoding)
    if len(rows)>1001: raise ValueError('最多1000行')
    old={metric_key(x):x for x in s['metrics']}; new=[]; errors=[]; duplicates=0
    for i,row in enumerate(rows[1:],2):
        if not any(str(v).strip() for v in row):continue
        try:
            if len(row)!=len(HEADERS):raise ValueError('列数量不正确')
            if any(str(v).startswith(('=','+','@','-')) for v in row):raise ValueError('不接受公式或负数')
            day,cid,platform,aid,work,title,v,l,c,f=row;day=date(day); a=account_check(s,cid,aid)
            if a['platform']!=platform:raise ValueError('平台与账号不匹配')
            vals=[None if str(n).strip()=='' else int(n) for n in (v,l,c,f)]
            if any(n is not None and (n<0 or n>10**12) for n in vals):raise ValueError('指标应为合法非负整数')
            x=dict(date=day,creator=cid,platform=platform,account=aid,work=clean(work,'作品ID',100),title=clean(title,'作品标题'),views=vals[0],likes=vals[1],comments=vals[2],saves=vals[3],source=filename)
            key=metric_key(x)
            if key in old:
                if all(x[q]==old[key][q] for q in ('creator','title','views','likes','comments','saves')):duplicates+=1;continue
                raise ValueError('同一作品同日已有不同数据，禁止覆盖')
            old[key]=x;new.append(x)
        except (ValueError,KeyError,TypeError) as e:errors.append({'row':i,'error':str(e)})
    return {'new':new,'duplicates':duplicates,'errors':errors,'total':max(0,len(rows)-1)}
def visible(s,role):
    s=json.loads(json.dumps(s))
    s['role']=role;s['date']='2026-12-31' if s.get('simulation') else today()
    if role!='admin':
        for d in s['deals']:
            for key in ('quote','confirmed','confirmedDate'): d.pop(key,None)
        s.pop('ledger',None);s.pop('audit',None)
    return s
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def send(self,code,obj):
        data=json.dumps(obj,ensure_ascii=False).encode()
        self.send_response(code);self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Content-Length',str(len(data)));self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(data)
    def session_name(self):
        if self.server.store.simulate:
            return f'mcn_sim_{self.server.server_port}'
        return 'mcn_demo'
    def role(self):
        cookies=self.headers.get('Cookie','')
        token=next((x.split('=',1)[1] for x in cookies.split('; ') if x.startswith(self.session_name()+'=')),'')
        return SESSIONS.get(token),token
    def do_GET(self):
        path=urlparse(self.path).path
        if path=='/api/health': return self.send(200,{'app':'mcn-pilot','ok':True})
        if path=='/api/state':
            role,_=self.role()
            if not role:return self.send(401,{'error':'请登录'})
            return self.send(200,visible(self.server.store.read(),role))
        targets={'/':'index.html','/index.html':'index.html','/app.js':'app.js','/styles.css':'styles.css'}
        if path not in targets:return self.send(404,{'error':'不存在'})
        file=ROOT/'web'/targets[path];data=file.read_bytes()
        self.send_response(200);self.send_header('Content-Type',{'html':'text/html; charset=utf-8','js':'text/javascript; charset=utf-8','css':'text/css; charset=utf-8'}[file.suffix[1:]]);self.send_header('Content-Length',str(len(data)));self.send_header('Cache-Control','no-store');self.send_header('X-Content-Type-Options','nosniff');self.send_header('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'");self.end_headers();self.wfile.write(data)
    def do_POST(self):
        path=urlparse(self.path).path
        try:
            if self.headers.get('Origin') not in (None,f'http://127.0.0.1:{self.server.server_port}',f'http://localhost:{self.server.server_port}'):return self.send(403,{'error':'仅允许本地应用请求'})
            if self.headers.get_content_type()!='application/json':return self.send(415,{'error':'需要JSON'})
            n=int(self.headers.get('Content-Length',0))
            if not 0<n<=3_000_000:return self.send(413,{'error':'请求体大小不合法'})
            p=json.loads(self.rfile.read(n))
            if not isinstance(p,dict):raise ValueError('请求格式无效')
            if path=='/api/login':
                user=p.get('user');pw=p.get('password')
                found=next((k for k,(u,v) in USERS.items() if u==user and v==pw),None)
                if not found:return self.send(401,{'error':'演示账号或密码不正确'})
                token=secrets.token_urlsafe(32);SESSIONS[token]='admin' if user=='admin' else 'operator'
                data=json.dumps({'message':'登录成功'}).encode();self.send_response(200);self.send_header('Set-Cookie',f'{self.session_name()}={token}; HttpOnly; SameSite=Strict; Path=/');self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data);return
            role,token=self.role()
            if not role:return self.send(401,{'error':'请登录'})
            if path=='/api/logout':SESSIONS.pop(token,None);return self.send(200,{'message':'已退出'})
            if path=='/api/import/preview':
                result=inspect_import(self.server.store.read(),p)
                return self.send(200,{**result,'new':len(result['new']),'preview':result.get('preview',result['new'][:6])})
            if path=='/api/action':
                return self.send(200,self.server.store.update(p['action'],p.get('data',{}),role))
            return self.send(404,{'error':'不存在'})
        except PermissionError as e:return self.send(403,{'error':str(e)})
        except (KeyError,ValueError,TypeError,IndexError,OverflowError) as e:return self.send(400,{'error':str(e)})
        except Exception as e:
            print('request error:',type(e).__name__,flush=True)
            return self.send(500,{'error':'内部处理失败，请检查文件或重试'})
def serve(port,db,open_browser=False,simulate=False):
    server=ThreadingHTTPServer(('127.0.0.1',port),Handler);server.store=Store(db,simulate)
    if open_browser:threading.Timer(.5,lambda:webbrowser.open(f'http://127.0.0.1:{port}/')).start()
    print(f'MCN pilot ready: http://127.0.0.1:{port}/',flush=True);server.serve_forever()
if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--port',type=int,default=8765);parser.add_argument('--db',default=str(ROOT/'data'/'demo.sqlite'));parser.add_argument('--open',action='store_true');parser.add_argument('--simulate',action='store_true');args=parser.parse_args()
    db=Path(args.db).parent/'simulation.sqlite' if args.simulate else args.db
    serve(args.port,db,args.open,args.simulate)
