/* Routing-Troubleshooting: Zufalls-Netzplan, korrekte Konfiguration je Router,
   eingebaute Fehler (fehlend/falsch). Modi: static | rip | ospf.
   Browser: window.RTRB · Node: globalThis.RTRB */
(function (G) {
  var LVNAME = { L: 'Leicht', M: 'Mittel', S: 'Schwer' };
  var LVCODE = { L: 3, M: 4, S: 5 };
  var MODECODE = { static: 11, rip: 13, ospf: 17 };
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function ri(r, n) { return Math.floor(r() * n); }
  function pick(r, a) { return a[ri(r, a.length)]; }
  function distinct(r, k, lo, hi) { var s = {}, out = []; while (out.length < k) { var v = lo + ri(r, hi - lo + 1); if (!s[v]) { s[v] = 1; out.push(v); } } return out; }

  /* ---------- Topologie ---------- */
  function topo(r, lvl) {
    var n = lvl === 'L' ? 3 : lvl === 'M' ? 4 : 5;
    var parent = [-1], kids = [0], depth = [0];
    for (var i = 1; i < n; i++) {
      var p;
      if (lvl === 'L') p = i - 1;
      else { var cand = []; for (var j = 0; j < i; j++) if (kids[j] < 2) cand.push(j); p = pick(r, cand); }
      parent.push(p); kids[p]++; kids.push(0); depth.push(depth[p] + 1);
    }
    var lanO = distinct(r, n, 1, 250), linkO = distinct(r, n - 1, 1, 250);
    var routers = [], nets = [];
    for (var a = 0; a < n; a++) routers.push({ id: a, name: 'R' + (a + 1), parent: parent[a], depth: depth[a], ifs: [] });
    for (var b = 0; b < n; b++) {
      var lan = { kind: 'lan', net: '192.168.' + lanO[b] + '.0', mask: '255.255.255.0', wc: '0.0.0.255', plen: 24, routers: [b], ip: {} };
      lan.ip[b] = '192.168.' + lanO[b] + '.1';
      nets.push(lan); routers[b].ifs.push({ name: 'Gi0/0', net: nets.length - 1, ip: lan.ip[b] });
    }
    var k = 0;
    for (var c = 1; c < n; c++) {
      var p2 = parent[c], o = linkO[k++];
      var link = { kind: 'link', net: '10.0.' + o + '.0', mask: '255.255.255.252', wc: '0.0.0.3', plen: 30, routers: [p2, c], ip: {} };
      link.ip[p2] = '10.0.' + o + '.1'; link.ip[c] = '10.0.' + o + '.2';
      nets.push(link);
      routers[p2].ifs.push({ name: 'Gi0/' + routers[p2].ifs.length, net: nets.length - 1, ip: link.ip[p2] });
      routers[c].ifs.push({ name: 'Gi0/' + routers[c].ifs.length, net: nets.length - 1, ip: link.ip[c] });
    }
    return { routers: routers, nets: nets };
  }

  /* Nachbarn und Next-Hop über den Baum */
  function neighbors(T, a) {
    var out = [];
    T.nets.forEach(function (nt) { if (nt.kind === 'link' && nt.routers.indexOf(a) >= 0) { var o = nt.routers[0] === a ? nt.routers[1] : nt.routers[0]; out.push({ r: o, ip: nt.ip[o] }); } });
    return out;
  }
  function firstHop(T, from, to) {      // erster Nachbar auf dem Weg from -> to
    var prev = {}; prev[from] = -1; var q = [from];
    while (q.length) { var x = q.shift(); neighbors(T, x).forEach(function (nb) { if (!(nb.r in prev)) { prev[nb.r] = x; q.push(nb.r); } }); }
    var cur = to; while (prev[cur] !== from) cur = prev[cur];
    return cur;
  }
  function dist(T, from, to) { var prev = {}; prev[from] = -1; var d = {}; d[from] = 0; var q = [from]; while (q.length) { var x = q.shift(); neighbors(T, x).forEach(function (nb) { if (!(nb.r in prev)) { prev[nb.r] = x; d[nb.r] = d[x] + 1; q.push(nb.r); } }); } return d[to]; }
  function connected(nt, a) { return nt.routers.indexOf(a) >= 0; }
  function nhIp(T, a, hopR) { var ip = null; T.nets.forEach(function (nt) { if (nt.kind === 'link' && connected(nt, a) && connected(nt, hopR)) ip = nt.ip[hopR]; }); return ip; }

  /* ---------- korrekte Konfiguration (Items) ---------- */
  function expected(T, mode, a) {
    var items = [];
    if (mode === 'static') {
      T.nets.forEach(function (nt) {
        if (connected(nt, a)) return;
        var tgt = nt.routers.length === 1 ? nt.routers[0] : (dist(T, a, nt.routers[0]) <= dist(T, a, nt.routers[1]) ? nt.routers[0] : nt.routers[1]);
        var hop = firstHop(T, a, tgt);
        items.push({ key: nt.net + '/' + nt.plen, line: 'ip route ' + nt.net + ' ' + nt.mask + ' ' + nhIp(T, a, hop) });
      });
    } else if (mode === 'rip') {
      var lan = T.nets[a];
      items.push({ key: 'version 2', line: ' version 2' });
      items.push({ key: 'network 10.0.0.0', line: ' network 10.0.0.0' });
      items.push({ key: 'network ' + lan.net, line: ' network ' + lan.net });
    } else {
      T.routers[a].ifs.forEach(function (f) { var nt = T.nets[f.net]; items.push({ key: nt.net + '/' + nt.plen, line: ' network ' + nt.net + ' ' + nt.wc + ' area 0' }); });
    }
    return items;
  }

  /* ---------- Fehler einbauen ---------- */
  function corrupt(r, T, mode, lvl, a, it) {
    if (mode === 'static') {
      if (lvl !== 'L' && r() < 0.5) {
        // eindeutig falsch: Nachbar in die falsche Richtung (Schleife) oder eigene Interface-IP
        var cur = it.line.split(' ').pop(), pool = [];
        neighbors(T, a).forEach(function (nb) { if (nb.ip !== cur) pool.push(nb.ip); });
        T.nets.forEach(function (nt) { if (nt.kind === 'link' && connected(nt, a)) pool.push(nt.ip[a]); });
        if (pool.length) { var parts = it.line.split(' '); parts[parts.length - 1] = pick(r, pool); return { type: 'wrong', line: parts.join(' ') }; }
      }
      return { type: 'missing' };
    }
    if (mode === 'rip') {
      if (lvl === 'S' && it.key.indexOf('network 192.168.') === 0 && r() < 0.5) {
        var used = {}; T.nets.forEach(function (nt) { if (nt.kind === 'lan') used[nt.net.split('.')[2]] = 1; });
        var o; do { o = 1 + ri(r, 250); } while (used[o]);
        return { type: 'wrong', line: ' network 192.168.' + o + '.0' };
      }
      return { type: 'missing' };
    }
    // ospf
    var roll = r();
    if (lvl !== 'L' && roll < 0.35) return { type: 'wrong', line: it.line.replace(' area 0', ' area 1') };
    if (lvl === 'S' && roll < 0.7) { var p = it.line.split(' '); p[3] = '0.0.0.0'; return { type: 'wrong', line: p.join(' ') }; }
    return { type: 'missing' };
  }

  function build(r, mode, lvl) {
    var T = topo(r, lvl), n = T.routers.length;
    var exp = [], pairs = [];
    for (var a = 0; a < n; a++) {
      exp.push(expected(T, mode, a));
      exp[a].forEach(function (it, i) { if (mode === 'rip' && lvl === 'L' && it.key === 'version 2') return; pairs.push([a, i]); });
    }
    var nf = lvl === 'L' ? 1 : lvl === 'M' ? 2 : 3, chosen = {}, faults = [];
    for (var f = 0; f < n; f++) faults.push([]);
    while (Object.keys(chosen).length < nf) { var pr = pick(r, pairs), k = pr[0] + ':' + pr[1]; if (!chosen[k]) chosen[k] = pr; }
    var config = [], corr = {};
    Object.keys(chosen).forEach(function (k2) { var pr2 = chosen[k2]; corr[k2] = corrupt(r, T, mode, lvl, pr2[0], exp[pr2[0]][pr2[1]]); faults[pr2[0]].push(exp[pr2[0]][pr2[1]].key); });
    for (var b = 0; b < n; b++) {
      var lines = [];
      exp[b].forEach(function (it, i) { var c = corr[b + ':' + i]; if (!c) lines.push(it.line); else if (c.type === 'wrong') lines.push(c.line); });
      config.push(lines);
    }
    // Ankreuz-Optionen je Router (alle Netze bzw. alle möglichen RIP-Zeilen)
    var opts;
    if (mode === 'rip') { opts = ['version 2', 'network 10.0.0.0'].concat(T.nets.filter(function (nt) { return nt.kind === 'lan'; }).map(function (nt) { return 'network ' + nt.net; })); }
    else opts = T.nets.map(function (nt) { return nt.net + '/' + nt.plen; });
    return { topo: T, config: config, faults: faults, expected: exp.map(function (e) { return e.map(function (x) { return { key: x.key, line: x.line }; }); }), opts: opts };
  }

  function makeTask(seed, lvl, mode) {
    if (!LVCODE[lvl] || !MODECODE[mode] || !(seed >= 1)) return null;
    var r = mulberry32((seed * 7919 + LVCODE[lvl] * 1000003 + MODECODE[mode] * 77777 + 5021) >>> 0);
    var s = build(r, mode, lvl); s.mode = mode; s.level = lvl; s.code = lvl + '-' + seed; return s;
  }

  G.RTRB = { LVNAME: LVNAME, makeTask: makeTask, mulberry32: mulberry32 };
})(typeof window !== 'undefined' ? window : globalThis);
