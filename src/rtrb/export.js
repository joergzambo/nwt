require('./rtrb.js');
const T = globalThis.RTRB, N = +(process.argv[2] || 3000), out = [];
for (const mode of ['static', 'rip', 'ospf']) for (const lv of ['L', 'M', 'S']) for (let s = 1; s <= N; s++) {
  const t = T.makeTask(s, lv, mode);
  out.push({ code: mode + ':' + t.code, mode, level: lv,
    routers: t.topo.routers.map(r => ({ id: r.id, parent: r.parent })),
    nets: t.topo.nets.map(n => ({ kind: n.kind, net: n.net, mask: n.mask, wc: n.wc, plen: n.plen, routers: n.routers, ip: n.ip })),
    config: t.config, faults: t.faults, opts: t.opts });
}
process.stdout.write(JSON.stringify(out));
