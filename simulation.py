"""Deterministic fictional operations for the 2026 sandbox. No external data."""
from datetime import date, timedelta
from random import Random

VERSION = 'fiction-2026-v1'
SCENARIOS = ['近期掉粉', '小体量高转化', '偶发爆款', '高收入高成本', '快速成长', '核心合约即将到期']
NICHES = ['力量训练', '体态改善', '户外跑步', '轻食营养', '居家塑形', '运动康复']
PLATFORMS = ['抖音', '小红书', '视频号']


def generate():
    rng = Random(73129)
    creators, accounts, deals, tasks, metrics, ledger = [], [], [], [], [], []
    groups = []
    for i in range(30):
        cid = f'SIM-D{i+1:02}'
        name = '模拟·' + ['青柠', '云杉', '浅夏', '飞羽', '白露'][i//6] + NICHES[i%6]
        end = date(2027, 1, 16) if i == 5 else date(2027, 3, 1) + timedelta(days=rng.randrange(280))
        creators.append(dict(id=cid, name=name, niche=NICHES[i%6], owner=f'运营{i%5+1}组',
                             status=['观察调整','稳定增长','重点孵化','优质核心','重点孵化','优质核心'][i%6],
                             contractEnd=str(end), notes=SCENARIOS[i] if i < 6 else '年度模拟签约达人'))
        group = []
        for j in range(3 if i < 10 else 2):
            platform = PLATFORMS[(i+j)%3]
            base = ([650000, 18500, 85000, 360000, 25000, 800000][i] if i < 6 else rng.randint(35000,260000))//(j+1)
            history = {}
            for m in range(12):
                factor = 1 + .015*m
                if i == 0 and m >= 9:
                    factor = 1.12 - .09*(m-8)
                if i == 4:
                    factor = 1.16**m
                history[f'2026-{m+1:02}'] = round(base*factor)
            account = dict(id=f'SIM-A{len(accounts)+1:03}', creator=cid, platform=platform,
                           followers=history['2026-12'], history=history)
            accounts.append(account)
            group.append(account)
        groups.append(group)

    brands = ['模拟·'+a+b for a in ['晨风','森屿','禾野','星川','麦谷','青石','日光','小满','轻舟','新芽']
              for b in ['跑鞋','运动装备','食品','健身房','运动饮料']]
    def record(d, typ, amount, day):
        ledger.append(dict(id=f'SIM-L{len(ledger)+1:04}', deal=d['id'], type=typ,
                           amount=amount, date=str(day), note='模拟流水'))

    def publish(i, a, day, deal=None):
        n = len(metrics)+1
        title = NICHES[i%6] + ' · ' + rng.choice(['入门实测','避坑指南','周末挑战','三分钟课堂','训练笔记']) + f' {n:04}'
        work = f'SIM-T{n:04}'
        tasks.append(dict(id=work, title=title, deal=deal['id'] if deal else '', creator=a['creator'],
                          account=a['id'], status='已发布', due=str(day), published=str(day),
                          url='https://example.invalid/simulation/'+work, owner=creators[i]['owner'], notes=''))
        audience = a['history'][str(day)[:7]]
        reach = rng.lognormvariate(-1.2, .55)
        if i == 2:
            reach = 16 if day.day == 3 else .07
        views = round(audience * reach)
        metrics.append(dict(date=str(day), creator=a['creator'], platform=a['platform'], account=a['id'],
                            work=work, title=title, views=views if n%103 else None,
                            likes=round(views*rng.uniform(.01,.09)), comments=round(views*.003),
                            saves=None if a['platform']=='视频号' else round(views*.012),
                            source='模拟统一指标 · 非平台原始数据'))

    for month in range(1,13):
        for j in range(15):
            i = [1,3,5,5][j] if j < 4 else (month*11+j)%30
            c, a = creators[i], rng.choice(groups[i])
            day = date(2026,month,3+j)
            value = ([24000,68000,88000,73000][j] if j < 4 else rng.randrange(6,36)*1000)*100
            n = len(deals)
            due = day + timedelta(days=[15,30,45][n%3])
            d = dict(id=f'SIM-B{n+1:03}', title=c['niche']+f' · {month}月合作 {j+1}', brand=brands[n%50],
                     creator=c['id'], account=a['id'], stage='已验收', due=str(day), quote=value,
                     confirmed=value, confirmedDate=str(day), paymentDue=str(due), owner=c['owner'], notes='模拟合作')
            deals.append(d)
            publish(i,a,day-timedelta(days=2),d)
            record(d,'share',value*(55 if i==3 else 45)//100,day)
            record(d,'cost',value*(43 if i==3 else rng.randint(7,18))//100,day)
            record(d,'receipt',value//2,day+timedelta(days=2))
            if n%17 and due <= date(2026,12,31):
                record(d,'receipt',value//2,due)
            if n%41==0:
                record(d,'refund',value//10,day+timedelta(days=4))
        for k in range(235):
            a = accounts[(month*235+k)%70]
            i = int(a['creator'][-2:])-1
            day = date(2026,month,3 if i==2 and k<70 else rng.randint(1,28))
            publish(i,a,day)

    for j in range(20):
        c, a = creators[j], groups[j][0]
        stage = ['线索','洽谈','已签约','执行中','已取消'][j%5]
        due = str(date(2026,12,24)+timedelta(days=j))
        bid = f'SIM-B{181+j:03}'
        deals.append(dict(id=bid, title=c['niche']+' · 跨年计划', brand=brands[j], creator=c['id'],
                          account=a['id'], stage=stage, due=due, quote=(j+8)*100000, confirmed=0,
                          confirmedDate=None, owner=c['owner'], notes='模拟商机'))
        if stage in ('已签约','执行中'):
            tasks.append(dict(id=f'SIM-P{j:02}', title=c['niche']+' · 跨年拍摄', deal=bid, creator=c['id'],
                              account=a['id'], status='脚本' if stage=='已签约' else '剪辑', due=due,
                              published='', url='', owner=c['owner'], notes=''))
    return dict(simulation=VERSION, creators=creators, accounts=accounts, deals=deals, tasks=tasks,
                metrics=metrics, ledger=ledger, imports=[], audit=[], revision=0)
