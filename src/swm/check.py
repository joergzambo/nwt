"""Unabhängige Gegenprobe der Switching-Verfahren (Latenz, Weiterleiten/Verwerfen)."""
import json, sys
tasks = json.load(open(sys.argv[1])); bad = 0
need = lambda m, L: L if m == 'sf' else (6 if m == 'ff' else min(64, L))
def passes(m, e):
    if e == 'ok': return True
    if m == 'sf': return False
    if m == 'fr': return e == 'fcs'
    return True
us = lambda b, R: b * 8 / R
for T in tasks:
    lv = T['level']
    if lv == 'L':
        if len(T['items']) != 4 or len({(i['m'], i['err']) for i in T['items']}) != 4: bad += 1
        for i in T['items']:
            if i['fwd'] != passes(i['m'], i['err']): bad += 1
            if i['err'] == 'runt' and not i['size'] < 64: bad += 1
            if i['fwd'] and i['th'] != need(i['m'], i['size']): bad += 1
    elif lv == 'M':
        if abs(T['a'] - us(need(T['m'], T['size']), T['R'])) > 1e-6 or abs(T['b'] - us(need(T['other'], T['size']), T['R'])) > 1e-6: bad += 1
        if T['m'] == T['other']: bad += 1
    else:
        L, R, n = T['size'], T['R'], T['n']
        sf = sum(us(L, R) for _ in range(n + 1)); ct = us(L, R) + n * us(need(T['ct'], L), R)
        if abs(T['sf'] - sf) > 1e-6 or abs(T['cut'] - ct) > 1e-6 or not ct < sf: bad += 1
print(len(tasks), 'Aufgaben, Abweichungen:', bad); sys.exit(1 if bad else 0)
