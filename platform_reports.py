"""Versioned native report archive. Never combine these observations with generic metrics."""
import datetime as dt
import hashlib
import json
import re
from decimal import Decimal, InvalidOperation

SCHEMAS = {
    '抖音': '作品名称 发布时间 体裁 审核状态 播放量 完播率 5s完播率 封面点击率 2s跳出率 平均播放时长 点赞量 分享量 评论量 收藏量 主页访问量 粉丝增量'.split(),
    '小红书': '笔记标题 首次发布时间 体裁 曝光 观看量 封面点击率 点赞 评论 收藏 涨粉 分享 人均观看时长 弹幕'.split(),
    '视频号': '视频描述 视频ID 发布时间 完播率 平均播放时长 播放量 推荐 喜欢 评论量 分享量 关注量 转发聊天和朋友圈 设为铃声 设为状态 设为朋友圈封面 企微链接点击次数 企微链接点击人数 添加到通讯录次数 添加到通讯录人数'.split(),
}
FORMATS = {'抖音': '%Y-%m-%d %H:%M:%S', '小红书': '%Y年%m月%d日%H时%M分%S秒', '视频号': '%Y/%m/%d'}
NOTICE = '最多导出排序后前1000条笔记'


def digest(data):
    return hashlib.sha256(data).hexdigest()


def metric(name, value, platform):
    if value in ('', '-', '--', '—'):
        return None
    suffix = ('%' if name.endswith('率') else '秒' if name.endswith('时长') else '') if platform == '视频号' else ''
    number = value.removesuffix(suffix)
    try:
        if not re.fullmatch(r'-?\d+(?:\.\d+)?', number) or len(number) > 40:
            raise InvalidOperation
        n = Decimal(number)
        if abs(n) > 10**12 or (n < 0 and name not in ('粉丝增量', '涨粉')):
            raise InvalidOperation
        if not name.endswith(('率', '时长')) and n != int(n):
            raise InvalidOperation
        if suffix and (not value.endswith(suffix) or (suffix == '%' and n > 100)):
            raise InvalidOperation
    except InvalidOperation:
        raise ValueError(name + ' 数值或单位异常') from None
    return value


def observation(platform, fields, row, end):
    if len(row) != len(fields) or any(v.startswith('=') for v in row):
        raise ValueError('列数不符或含公式')
    values = dict(zip(fields, row))
    keys = SCHEMAS[platform]
    title = values.pop(keys[0]).strip()
    video = platform == '视频号'
    work = values.pop('视频ID', '').strip()
    try:
        stamp = dt.datetime.strptime(values.pop('首次发布时间' if platform == '小红书' else '发布时间').strip(), FORMATS[platform])
    except ValueError:
        raise ValueError('发布时间格式异常') from None
    if end and stamp.date().isoformat() > end:
        raise ValueError('发布时间晚于统计截止日')
    published = stamp.date().isoformat() if video else stamp.isoformat(' ')
    if (video and not work) or (not video and not title):
        raise ValueError('缺少视频ID或作品标题')
    if not video:
        work = digest(json.dumps([published, title]).encode())
    data = {k: (v or None) if k in ('体裁', '审核状态') else metric(k, v.strip(), platform)
            for k, v in values.items()}
    return dict(work=work, title=title, published=published, fields=data)


def inspect_report(state, params, rows, raw, encoding):
    offset = int(bool(rows and rows[0] and rows[0][0].strip() == NOTICE))
    fields = [v.strip() for v in rows[offset]] if len(rows) > offset else []
    platform = next((p for p, keys in SCHEMAS.items()
                     if sorted(fields) == sorted(keys) and (not offset or p == '小红书')), None)
    if not platform:
        raise ValueError('无法匹配通用模板或三平台原始表头，请检查缺列、额外列或重复列')
    if len(rows) - offset - 1 > 1000:
        raise ValueError('最多1000行')
    errors, pending, fresh, sample = [], [], [], []
    account = params.get('account', '')
    owner = next((a for a in state['accounts'] if a['id'] == account), None)
    if not account:
        pending.append('选择并核对导出账号')
    elif not owner or owner['platform'] != platform or not any(c['id'] == owner['creator'] for c in state['creators']):
        errors.append(dict(row=offset+1, error='账号不存在、未绑定达人或平台不符'))
    kind = params.get('kind', '')
    start, end = params.get('start', ''), params.get('end', '')
    if not kind:
        pending.append('确认累计快照或区间数据')
    elif kind not in ('累计快照', '区间数据'):
        raise ValueError('统计口径无效')
    if not end or (kind == '区间数据' and not start):
        pending.append('补齐统计日期')
    for day in (start, end):
        if day and dt.date.fromisoformat(day).isoformat() != day:
            raise ValueError('日期格式应为 YYYY-MM-DD')
    if start and (kind != '区间数据' or (end and start > end)):
        raise ValueError('统计区间无效')
    meta = dict(platform=platform, account=account, creator=owner['creator'] if owner else '',
                kind=kind, start=start, end=end, checksum=digest(raw), encoding=encoding, version=1)
    for batch in state['imports']:
        if batch.get('checksum') == meta['checksum'] and not pending and any(
                meta[k] != batch[k] for k in ('account', 'creator', 'kind', 'start', 'end')):
            errors.append(dict(row=offset+1, error='同一文件已绑定其他账号或统计范围，请核对原批次'))
            break
    def key(x):
        return tuple(x[k] for k in ('platform', 'account', 'kind', 'start', 'end', 'work'))
    old = {key(x): x for x in state.get('reports', [])}
    duplicates = total = 0
    for i, row in enumerate(rows[offset+1:], offset+2):
        if not any(v.strip() for v in row):
            continue
        total += 1
        try:
            item = observation(platform, fields, row, end)
            entry = dict(**meta, **item, row=i)
            previous = old.get(key(entry))
            if previous and any(previous[k] != entry[k] for k in (*item, 'creator')):
                raise ValueError('同作品同口径同区间数据冲突，禁止覆盖')
            if previous:
                duplicates += 1
            else:
                fresh.append(entry)
                old[key(entry)] = entry
            if len(sample) < 6:
                sample.append(dict(**item, row=i, duplicate=bool(previous)))
        except ValueError as exc:
            errors.append(dict(row=i, error=str(exc)))
    if not total:
        errors.append(dict(row=offset+1, error='没有作品记录'))
    return dict(report=meta, pending=pending, new=fresh, preview=sample,
                errors=errors, duplicates=duplicates, total=total)
