require('./swm.js'); var S = globalThis.SWM, out = [], N = +process.argv[2] || 3000;
['L', 'M', 'S'].forEach(function (l) { for (var s = 1; s <= N; s++) out.push(S.makeTask(s, l)); });
process.stdout.write(JSON.stringify(out));
