"""Erzeugt aus page.html + rtrb.js drei Einheiten: Troubleshooting statisch / RIP / OSPF."""
import json, os
here = os.path.dirname(os.path.abspath(__file__))
read = lambda *p: open(os.path.join(here, *p), encoding='utf-8').read()
LIST = ['L-1', 'L-2', 'L-3', 'M-1', 'M-2', 'M-3', 'M-4', 'S-1', 'S-2', 'S-3']
js = read('rtrb.js'); assert '</script' not in js
UNITS = [('static', 'troubleshooting-statisch', 'Troubleshooting: statisches Routing'),
         ('rip', 'troubleshooting-rip', 'Troubleshooting: RIP'),
         ('ospf', 'troubleshooting-ospf', 'Troubleshooting: OSPF')]
for mode, name, title in UNITS:
    out = (read('page.html')
           .replace('/*BASECSS*/', read('..', 'intervlan', 'base.css'), 1)
           .replace('/*TITLE*/', title, 1)
           .replace('/*RTRBJS*/', js, 1)
           .replace('/*MODE*/', json.dumps(mode), 1)
           .replace('/*LIST*/', json.dumps(LIST), 1))
    open(os.path.join(here, '..', '..', 'tools', name + '.html'), 'w', encoding='utf-8').write(out)
    print('tools/%s.html' % name, len(out) // 1024, 'KiB')
