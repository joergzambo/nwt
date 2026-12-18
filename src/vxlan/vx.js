(function (G) {
'use strict';
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function pick(r, a) { return a[Math.floor(r() * a.length)]; }
function shuffle(r, a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
var OVER = 50;
var HX = {A: 'a', B: 'b', C: 'c', D: 'd', E: 'e', F: 'f', G: '1', H: '2'};
function macOf(x) { var c = HX[x]; return '0050.56' + c + c + '.' + c + c + c + c; } // äußeres Ethernet 14 + IP 20 + UDP 8 + VXLAN 8
function makeTask(seed, lvl) {
  lvl = String(lvl).toUpperCase(); seed = +seed;
  if (!(seed >= 1) || lvl.length !== 1 || 'LMS'.indexOf(lvl) < 0) return null;
  var r = mulberry32((seed * 2654435761 + 'LMS'.indexOf(lvl) * 97) >>> 0);
  var n = lvl === 'L' ? 2 : lvl === 'M' ? 3 : 4, nseg = lvl === 'L' ? 2 : 3;
  var base = pick(r, ['10.1.1.', '10.255.0.', '172.16.0.', '192.168.255.']), off = pick(r, [0, 10, 100]);
  var vlans = shuffle(r, [10, 20, 30, 40, 50, 60, 99, 100]).slice(0, nseg).sort(function (a, b) { return a - b; });
  var vscheme = pick(r, ['10000', '5000', '1000']);
  var segs = vlans.map(function (v, i) { return {vni: vscheme === '10000' ? 10000 + v : vscheme === '5000' ? 5000 + v : 1000 * (i + 1) + v, vlan: v}; });
  var leaves = [];
  for (var i = 0; i < n; i++) leaves.push({name: 'Leaf' + (i + 1), lo: base + (off + i + 1), map: {}});
  // Welche VNIs auf welchem Leaf konfiguriert sind: jedes Segment auf mind. 2 Leafs
  segs.forEach(function (s, k) {
    var on = shuffle(r, leaves.map(function (_, i) { return i; })).slice(0, k === 0 ? n : 2 + Math.floor(r() * (n - 1)));
    on.forEach(function (i) {
      var v = s.vlan;
      if (lvl === 'S' && r() < 0.45) v = pick(r, [110, 120, 130, 200, 210, 300].filter(function (x) { return !Object.keys(leaves[i].map).some(function (q) { return leaves[i].map[q] === x; }); }));
      leaves[i].map[s.vni] = v;
    });
  });
  // Hosts: ein bis zwei pro Leaf
  var hosts = [], letters = 'ABCDEFGH', hid = 0;
  leaves.forEach(function (L, i) {
    var vnis = shuffle(r, Object.keys(L.map).map(Number)), k = Math.min(vnis.length, n === 4 ? 1 + (r() < .5 ? 1 : 0) : 1 + (r() < .6 ? 1 : 0));
    for (var j = 0; j < k; j++) { var x = letters[hid++]; hosts.push({name: 'PC ' + x, leaf: i, vni: vnis[j], vlan: L.map[vnis[j]], mac: macOf(x), ip: '192.168.' + (Math.floor(vnis[j] % 1000) % 250) + '.' + (10 + hid)}); }
  });
  // Paar A -> B: gleiches Segment, verschiedene Leafs
  var pairs = [];
  hosts.forEach(function (a) { hosts.forEach(function (b) { if (a !== b && a.vni === b.vni && a.leaf !== b.leaf) pairs.push([a, b]); }); });
  if (!pairs.length) return makeTask(seed + 100000, lvl) && Object.assign(makeTask(seed + 100000, lvl), {code: lvl + '-' + seed, seed: seed});
  var p = pick(r, pairs), A = p[0], B = p[1];
  var T = {code: lvl + '-' + seed, level: lvl, seed: seed, leaves: leaves, hosts: hosts, segs: segs, src: hosts.indexOf(A), dst: hosts.indexOf(B)};
  T.ans = {vni: A.vni, osrc: leaves[A.leaf].lo, odst: leaves[B.leaf].lo, port: 4789};
  if (lvl !== 'L') T.ans.bum = leaves.map(function (L, i) { return i; }).filter(function (i) { return i !== A.leaf && leaves[i].map[A.vni] !== undefined; });
  if (lvl === 'S') { T.ans.evlan = leaves[B.leaf].map[A.vni]; T.mtu = pick(r, [1500, 1500, 1400, 9000, 4000]); T.ans.umtu = T.mtu + OVER; }
  return T;
}
G.VX = {makeTask: makeTask, OVER: OVER};
})(typeof window !== 'undefined' ? window : globalThis);
