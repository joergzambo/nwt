"""Gegenrechnung Routing-Troubleshooting: Soll-Konfiguration unabhängig berechnen,
mit angezeigter Konfiguration vergleichen und gegen den Lösungsschlüssel prüfen."""
import json, sys
from collections import deque

def neighbors(nets, a):
    out = []
    for nt in nets:
        if nt['kind'] == 'link' and a in nt['routers']:
            o = nt['routers'][1] if nt['routers'][0] == a else nt['routers'][0]
            out.append((o, nt['ip'][str(o)]))
    return out

def bfs(nets, src):
    prev, d, q = {src: None}, {src: 0}, deque([src])
    while q:
        x = q.popleft()
        for o, _ in neighbors(nets, x):
            if o not in prev:
                prev[o] = x; d[o] = d[x] + 1; q.append(o)
    return prev, d

def expected(t, a):
    nets, mode = t['nets'], t['mode']
    if mode == 'rip':
        lan = [n for n in nets if n['kind'] == 'lan' and n['routers'] == [a]][0]
        return {'version 2': ' version 2', 'network 10.0.0.0': ' network 10.0.0.0',
                'network ' + lan['net']: ' network ' + lan['net']}
    if mode == 'ospf':
        return {n['net'] + '/' + str(n['plen']): ' network %s %s area 0' % (n['net'], n['wc'])
                for n in nets if a in n['routers']}
    prev, d = bfs(nets, a)
    res = {}
    for n in nets:
        if a in n['routers']:
            continue
        tgt = min(n['routers'], key=lambda x: (d[x], n['routers'].index(x)))
        hop = tgt
        while prev[hop] != a:
            hop = prev[hop]
        nh = [ip for o, ip in neighbors(nets, a) if o == hop][0]
        res[n['net'] + '/' + str(n['plen'])] = 'ip route %s %s %s' % (n['net'], n['mask'], nh)
    return res

def owner_key(t, line, exp):
    """Ordnet eine falsche (nicht erwartete) Zeile dem Soll-Eintrag zu, den sie ersetzt."""
    if t['mode'] == 'static':
        pre = ' '.join(line.split(' ')[:4])
        return [k for k, v in exp.items() if v.startswith(pre + ' ')]
    if t['mode'] == 'ospf':
        net = line.split(' ')[2]
        return [k for k, v in exp.items() if v.split(' ')[2] == net]
    return [k for k in exp if k.startswith('network 192.168.')]

bad = 0
data = json.load(open(sys.argv[1]))
for t in data:
    n = len(t['routers'])
    for a in range(n):
        exp = expected(t, a)
        shown = t['config'][a]
        faulty = sorted(k for k, v in exp.items() if v not in shown)
        key = sorted(t['faults'][a])
        errs = []
        if faulty != key:
            errs.append('Fehlerschlüssel %s, berechnet %s' % (key, faulty))
        for line in shown:
            if line in exp.values():
                continue
            own = owner_key(t, line, exp)
            if not own or own[0] not in key:
                errs.append('unerklärte Zeile %r' % line)
        if not set(key) <= set(t['opts']):
            errs.append('Option fehlt')
        if errs:
            bad += 1
            if bad <= 15:
                print(t['code'], 'R%d' % (a + 1), '; '.join(errs))
    total = sum(len(f) for f in t['faults'])
    want = {'L': 1, 'M': 2, 'S': 3}[t['level']]
    if total != want:
        bad += 1
        if bad <= 15: print(t['code'], 'Fehleranzahl', total, '!=', want)
print(len(data), 'Aufgaben geprüft,', bad, 'Abweichungen')
sys.exit(1 if bad else 0)
