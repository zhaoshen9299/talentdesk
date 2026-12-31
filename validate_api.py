# -*- coding: utf-8 -*-
"""End-to-end API checks using a fresh disposable SQLite DB; never touch user demo."""
import app, base64, json, tempfile, threading, urllib.request, urllib.error, http.cookiejar
from pathlib import Path
def main():
    (app.ROOT/'data').mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='qa-',dir=app.ROOT/'data') as td:
        db=Path(td)/'qa.sqlite'
        server=app.ThreadingHTTPServer(('127.0.0.1',0),app.Handler)
        server.store=app.Store(db)
        threading.Thread(target=server.serve_forever,daemon=True).start()
        url=f'http://127.0.0.1:{server.server_port}'
        def client():
            op=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
            def req(path,data=None,want=200):
                r=urllib.request.Request(url+path,data=json.dumps(data).encode() if data is not None else None,headers={'Content-Type':'application/json'} if data is not None else {})
                try:
                    with op.open(r) as res: code=res.status; payload=json.loads(res.read())
                except urllib.error.HTTPError as e: code=e.code;payload=json.loads(e.read())
                assert code==want,(path,code,want,payload)
                return payload
            return req
        def act(c,name,data,want=200):return c('/api/action',{'action':name,'data':data},want)
        admin=client();operator=client()
        admin('/api/state',want=401)
        admin('/api/login',{'user':'admin','password':'demo123'})
        operator('/api/login',{'user':'operator','password':'demo456'})
        s=admin('/api/state');assert len(s['creators'])==6 and sum(x['confirmed'] for x in s['deals'])==5000000
        op=operator('/api/state');assert 'ledger' not in op and 'audit' not in op and all('quote' not in d and 'confirmed' not in d for d in op['deals'])
        act(operator,'ledger_add',{'deal':'B001','type':'receipt','amount':1,'date':'2026-12-31','note':'should fail'},403)
        print('PASS: unauthenticated access and server-side financial permissions')
        p={'name':'QA测试达人','niche':'体态','owner':'QA','contractEnd':'2027-12-31','account':'QA-ACC','platform':'抖音','followers':100,'notes':''}
        cid=act(admin,'creator_add',p)['id']
        act(admin,'creator_add',p,400)
        bid=act(admin,'deal_add',{'title':'QA商单','brand':'QA品牌','creator':cid,'account':'QA-ACC','quote':10000,'due':'2027-01-15','owner':'QA'})['id']
        other=act(admin,'deal_add',{'title':'QA同时合作','brand':'QA第二品牌','creator':cid,'account':'QA-ACC','quote':20000,'due':'2027-01-15','owner':'QA'})['id']
        for st in ('洽谈','已签约','执行中'):act(admin,'deal_stage',{'id':bid,'stage':st})
        act(admin,'deal_stage',{'id':bid,'stage':'待验收'},400)
        tid=act(admin,'task_add',{'title':'QA测试内容','deal':bid,'creator':cid,'account':'QA-ACC','due':'2027-01-15','owner':'QA'})['id']
        act(admin,'task_stage',{'id':tid,'status':'已发布'},400)
        for st in ('脚本','拍摄','剪辑','审核','待发布'):act(operator,'task_stage',{'id':tid,'status':st})
        act(operator,'task_stage',{'id':tid,'status':'已发布'},400)
        act(operator,'task_stage',{'id':tid,'status':'已发布','url':'https://example.invalid/qa','date':'2026-12-31'})
        for st in ('待验收','已验收'):act(admin,'deal_stage',{'id':bid,'stage':st})
        act(admin,'deal_confirm',{'id':bid,'amount':10000,'date':'2026-12-31'})
        act(admin,'deal_confirm',{'id':bid,'amount':10000,'date':'2026-12-31'},400)
        for typ,amount in [('receipt','3500.25'),('receipt','2499.75'),('share',4000),('cost',1000),('refund',1000)]:
            act(admin,'ledger_add',{'deal':bid,'type':typ,'amount':amount,'date':'2026-12-31','note':'QA'})
        act(admin,'ledger_add',{'deal':bid,'type':'receipt','amount':6000,'date':'2026-12-31','note':'重复超收'},400)
        s=admin('/api/state'); d=app.lookup(s['deals'],bid)
        rows=[x for x in s['ledger'] if x['deal']==bid]
        net=sum(x['amount']*(1 if x['type']=='receipt' else -1 if x['type']=='refund' else 0) for x in rows)
        profit=d['confirmed']-sum(x['amount'] for x in rows if x['type'] in ('share','cost'))
        assert (net,profit,d['confirmed']-net)==(500000,500000,500000)
        assert app.lookup(s['deals'],other)['stage']=='线索' and app.lookup(s['deals'],other)['confirmed']==0
        print('PASS: creator, parallel deals, sequential content publish, acceptance gate, income record, partial receipts/refunds and integer cents')
        content=','.join(app.HEADERS)+'\n2026-12-31,'+cid+',抖音,QA-ACC,QA-WORK,QA标题,1000,20,0,\n'
        imp={'filename':'test.csv','data':base64.b64encode(content.encode('utf-8')).decode()}
        assert operator('/api/import/preview',imp)['new']==1
        act(operator,'import',imp)
        assert operator('/api/import/preview',imp)['duplicates']==1
        act(operator,'import',imp)
        assert sum(x['work']=='QA-WORK' for x in admin('/api/state')['metrics'])==1
        conflict={'filename':'test.csv','data':base64.b64encode(content.replace(',1000,',',2000,').encode()).decode()}
        assert operator('/api/import/preview',conflict)['errors']
        act(operator,'import',conflict,400)
        import openpyxl,io
        workbook=openpyxl.Workbook();sheet=workbook.active;sheet.append(app.HEADERS);sheet.append(['2026-12-31',cid,'抖音','QA-ACC','QA-XLSX','Excel样例',100,0,None,None]);bio=io.BytesIO();workbook.save(bio)
        xlsx={'filename':'test.xlsx','data':base64.b64encode(bio.getvalue()).decode()}
        assert operator('/api/import/preview',xlsx)['new']==1;act(operator,'import',xlsx)
        restored=app.Store(db).read();assert sum(x['work'] in ('QA-WORK','QA-XLSX') for x in restored['metrics'])==2
        assert app.lookup(restored['deals'],bid)['confirmed']==1000000
        print('PASS: CSV and XLSX, blank vs zero, duplicate import, conflict rejection and persisted reload')

        from platform_reports import SCHEMAS, NOTICE
        before=admin('/api/state')
        for platform,headers in SCHEMAS.items():
            account=next(a['id'] for a in before['accounts'] if a['platform']==platform)
            stamp={'抖音':'2026-01-01 10:20:30','小红书':'2026年01月01日10时20分30秒','视频号':'2026/01/01'}[platform]
            values={headers[0]:'QA作品','视频ID':'00001','发布时间':stamp,'首次发布时间':stamp,
                    '播放量':'100','观看量':'100','封面点击率':'-','评论量':'0','评论':'0'}
            def fixture():
                row=[values.get(k,'') for k in headers]
                if platform=='视频号':
                    raw=(','.join(headers)+'\n'+','.join(row)).encode('utf-8-sig')
                    name='raw.csv'
                else:
                    w=openpyxl.Workbook()
                    if platform=='小红书': w.active.append([NOTICE])
                    w.active.append(headers);w.active.append(row)
                    buf=io.BytesIO();w.save(buf);raw=buf.getvalue();name='raw.xlsx'
                return dict(filename=name,data=base64.b64encode(raw).decode())
            def check(params):
                return operator('/api/import/preview',params)
            source=fixture()
            result=check(source)
            assert result['report']['platform']==platform and result['pending']
            act(operator,'import',source,400)
            bound=dict(source,account=account,kind='区间数据',start='2026-02-01',end='2026-02-28')
            assert check(dict(bound,account='UNKNOWN'))['errors']
            wrong=next(a['id'] for a in before['accounts'] if a['platform']!=platform)
            assert check(dict(bound,account=wrong))['errors']
            operator('/api/import/preview',dict(bound,start='2026-03-01'),400)
            assert check(dict(bound,start='2025-01-01',end='2025-02-01'))['errors']
            result=check(bound)
            assert not result['errors'] and not result['pending'] and result['new']==1
            fields=result['preview'][0]['fields']
            assert fields.get('评论量',fields.get('评论'))=='0'
            assert fields['企微链接点击人数' if platform=='视频号' else '封面点击率'] is None
            act(operator,'import',bound)
            assert check(bound)['duplicates']==1
            act(operator,'import',bound)
            assert check(dict(bound,end='2026-03-01'))['errors']
            key='观看量' if platform=='小红书' else '播放量'
            values[key]='130'
            changed=dict(bound,**fixture())
            assert check(changed)['errors']
            act(operator,'import',changed,400)
            act(operator,'import',dict(changed,kind='累计快照',start='',end='2026-03-01'))
            values[key]='150'
            act(operator,'import',dict(bound,**fixture(),kind='累计快照',start='',end='2026-03-02'))
        saved=app.Store(db).read()
        assert len(saved['reports'])==9 and saved['metrics']==before['metrics']
        print('PASS: three native formats, metadata, account, dates, null, conflict, replay and isolated snapshots')
        server.shutdown();server.server_close()
if __name__=='__main__':main()
