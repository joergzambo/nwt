"""Setzt page.html + base.css + swm.js zu tools/switching-methoden.html zusammen."""
import os
here = os.path.dirname(os.path.abspath(__file__))
read = lambda n: open(os.path.join(here, n), encoding='utf-8').read()
js = read('swm.js'); assert '</script' not in js
css = open(os.path.join(here, '..', 'intervlan', 'base.css'), encoding='utf-8').read()
out = read('page.html').replace('/*BASECSS*/', css, 1).replace('/*SWMJS*/', js, 1)
open(os.path.join(here, '..', '..', 'tools', 'switching-methoden.html'), 'w', encoding='utf-8').write(out)
print('tools/switching-methoden.html', len(out) // 1024, 'KiB')
