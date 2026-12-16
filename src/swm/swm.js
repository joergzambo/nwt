(function (G) {
'use strict';
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
var M = {
  sf: {name: 'Store-and-Forward', short: 'S&F'},
  ff: {name: 'Cut-Through: Fast-Forward', short: 'Fast-Forward'},
  fr: {name: 'Cut-Through: Fragment-Free', short: 'Fragment-Free'}
};
// Byte, die der Switch empfangen haben muss, bevor er zu senden beginnt (Präambel nicht mitgezählt)
function th(m, size) { return m === 'sf' ? size : m === 'ff' ? 6 : Math.min(64, size); }
// Wird der Frame weitergeleitet? err: 'ok' | 'fcs' (Prüfsumme falsch) | 'runt' (Kollisionsfragment < 64 Byte)
function fwd(m, err) {
  if (err === 'ok') return true;
  if (m === 'ff') return true;
  if (m === 'fr') return err !== 'runt';
  return false;
}
function why(m, err) {
  if (fwd(m, err)) return '';
  return err === 'runt' ? 'runt' : 'fcs';
}
function us(bytes, mbit) { return Math.round(bytes * 8 / mbit * 1e6) / 1e6; } // Mikrosekunden
var SIZES = [64, 128, 256, 512, 1000, 1280, 1500, 1518], SPEEDS = [10, 100, 1000];
function pick(r, a) { return a[Math.floor(r() * a.length)]; }
function makeTask(seed, lvl) {
  lvl = String(lvl).toUpperCase(); seed = +seed;
  if (!(seed >= 1) || 'LMS'.indexOf(lvl) < 0 || lvl.length !== 1) return null;
  var r = mulberry32((seed * 7919 + 'LMS'.indexOf(lvl) * 1000003) >>> 0), T = {code: lvl + '-' + seed, level: lvl, seed: seed};
  if (lvl === 'L') {
    var items = [], used = {};
    while (items.length < 4) {
      var m = pick(r, ['sf', 'ff', 'fr']), err = pick(r, ['ok', 'fcs', 'runt', 'fcs']), size = err === 'runt' ? pick(r, [20, 32, 40, 48, 56]) : pick(r, SIZES);
      var key = m + err; if (used[key]) continue; used[key] = 1;
      items.push({m: m, err: err, size: size, fwd: fwd(m, err), th: fwd(m, err) ? th(m, size) : null, why: why(m, err)});
    }
    T.items = items; return T;
  }
  if (lvl === 'M') {
    var m2 = pick(r, ['sf', 'ff', 'fr']), other = m2 === 'sf' ? pick(r, ['ff', 'fr']) : 'sf';
    T.size = pick(r, SIZES.slice(1)); T.R = pick(r, SPEEDS); T.m = m2; T.other = other;
    T.a = us(th(m2, T.size), T.R); T.b = us(th(other, T.size), T.R);
    return T;
  }
  var n = 2 + Math.floor(r() * 3);
  T.n = n; T.size = pick(r, SIZES.slice(2)); T.R = pick(r, SPEEDS); T.ct = pick(r, ['ff', 'fr']);
  T.ser = us(T.size, T.R);
  T.sf = us((n + 1) * T.size, T.R);
  T.cut = us(T.size + n * th(T.ct, T.size), T.R);
  T.diff = Math.round((T.sf - T.cut) * 1e6) / 1e6;
  return T;
}
G.SWM = {M: M, th: th, fwd: fwd, us: us, makeTask: makeTask, SIZES: SIZES, SPEEDS: SPEEDS};
})(typeof window !== 'undefined' ? window : globalThis);
