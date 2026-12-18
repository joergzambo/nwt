"""Unabhängige Gegenprobe VXLAN: VNI, VTEP-Adressen, BUM-Empfänger, Ziel-VLAN, MTU; Layout-Plausibilität."""
import json, sys
tasks = json.load(open(sys.argv[1])); bad = 0; seen = set()
for T in tasks:
    L, H, a = T['leaves'], T['hosts'], T['ans']
    A, B = H[T['src']], H[T['dst']]
    if T['code'] in seen: bad += 1
    seen.add(T['code'])
    if A['leaf'] == B['leaf'] or A['vni'] != B['vni']: bad += 1
    la, lb = L[A['leaf']], L[B['leaf']]
    if str(A['vni']) not in la['map'] or la['map'][str(A['vni'])] != A['vlan']: bad += 1
    if a['vni'] != A['vni'] or a['osrc'] != la['lo'] or a['odst'] != lb['lo'] or a['port'] != 4789: bad += 1
    los = [x['lo'] for x in L]
    if len(set(los)) != len(los): bad += 1
    for x in L:  # VLAN-Nummern pro Leaf eindeutig, VNIs 1..16777215
        if len(set(x['map'].values())) != len(x['map']): bad += 1
        if any(not 1 <= int(v) <= 16777215 for v in x['map']): bad += 1
    if len(H) > 2 * len(L) or len(H) < len(L): bad += 1
    if T['level'] != 'L':
        exp = sorted(i for i, x in enumerate(L) if i != A['leaf'] and str(A['vni']) in x['map'])
        if sorted(a['bum']) != exp or T['dst'] is None or B['leaf'] not in exp: bad += 1
    if T['level'] == 'S':
        if a['evlan'] != lb['map'][str(A['vni'])] or a['umtu'] != T['mtu'] + 14 + 8 + 8 + 20: bad += 1
print(len(tasks), 'Aufgaben, Abweichungen:', bad); sys.exit(1 if bad else 0)
