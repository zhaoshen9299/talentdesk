from pathlib import Path
from tempfile import TemporaryDirectory
from app import Store, visible
from simulation import generate


def expect_error(error, fn):
    try:
        fn()
    except error:
        return
    raise AssertionError(error)


with TemporaryDirectory() as folder:
    normal = Store(Path(folder)/'normal.sqlite')
    before = normal.read()
    sim = Store(Path(folder)/'simulation.sqlite', True)
    s = sim.read()
    assert s == generate()
    assert [len(s[k]) for k in ('creators','accounts','metrics','deals')] == [30,70,3000,200]
    assert len({d['brand'] for d in s['deals']}) == 50
    accounts = {a['id']:a for a in s['accounts']}
    tasks = {t['id']:t for t in s['tasks']}
    assert len({m['work'] for m in s['metrics']}) == 3000
    for month in range(1,13):
        assert sum(m['date'].startswith(f'2026-{month:02}') for m in s['metrics']) == 250
    for m in s['metrics']:
        a = accounts[m['account']]
        t = tasks[m['work']]
        assert a['creator'] == t['creator'] == m['creator'] and t['account']==a['id']
        assert t['published']==m['date'] and len(a['history'])==12
    for d in s['deals']:
        assert accounts[d['account']]['creator']==d['creator']
        if d['confirmedDate']:
            assert any(t['deal']==d['id'] and t['published'] and t['published']<=d['confirmedDate'] for t in tasks.values())
            rows = [x for x in s['ledger'] if x['deal']==d['id']]
            assert all(d['confirmedDate']<=x['date']<='2026-12-31' for x in rows)
            net = sum(x['amount']*(1 if x['type']=='receipt' else -1) for x in rows if x['type'] in ('receipt','refund'))
            assert 0<=net<=d['confirmed']
    assert 'ledger' not in visible(s,'operator')
    def reset(store, role='admin', revision=0):
        store.update('reset_simulation',dict(revision=revision),role)
    expect_error(PermissionError,lambda:reset(normal))
    expect_error(PermissionError,lambda:reset(sim,'operator'))
    sim.update('creator_add',dict(name='QA',owner='QA',niche='QA',account='QA',platform='抖音',contractEnd='2027-03-01'),'admin')
    expect_error(ValueError,lambda:reset(sim))
    reset(sim,revision=1)
    restored = Store(sim.path,True).read()
    assert restored['revision']==2 and restored['audit'][0]['action']=='reset_simulation'
    assert all(restored[k]==s[k] for k in s if k not in ('audit','revision'))
    assert normal.read()==before
    print('PASS: annual simulation, relations, ledger, reproducibility, reset permissions and isolation')
