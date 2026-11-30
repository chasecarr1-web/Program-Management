#!/usr/bin/env node
/*
 * Generates the example executive review (PowerPoint) from the demo data without a browser,
 * using the same model and deck code the application runs. This is what a scheduled server job
 * would do in production.
 *
 *   npm install pptxgenjs@3.12.0      (once, anywhere on the module path)
 *   node pmr/tools/sample-deck.js [--out dist/Sample_Monthly_Program_Review.pptx] [--approved]
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Pptx = require('pptxgenjs');
const root = path.resolve(__dirname, '..');
const i = process.argv.indexOf('--out');
const out = path.resolve(process.cwd(), i > 0 ? process.argv[i + 1] : path.join(root, '..', 'dist', 'Sample_Monthly_Program_Review.pptx'));
const sb = { window: {}, console };
sb.window.window = sb.window;
vm.createContext(sb);
['js/model.js', 'js/seed.js', 'js/store.js', 'js/deck.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sb, { filename: f }));
const P = sb.window.PMR;
P.seed(); P.userId = 'me';
const pid = P.currentPeriod().id;
if (process.argv.includes('--approved')) {
  // finish the month the way the team would: outstanding owners submit, managers approve
  const full = P.seedFullMonth ? P.seedFullMonth() : null;
  P.progress(pid).rows.forEach((r) => { if (!P.isLive(r.entry)) { r.entry.data = JSON.parse(JSON.stringify((full && full[r.prog][r.key].data) || P.entry(P.prevPeriod(pid), r.prog, r.key).data)); r.entry.status = 'submitted'; } });
  P.approveAll(pid);
}
fs.mkdirSync(path.dirname(out), { recursive: true });
P.buildPptx(pid, Pptx).writeFile({ fileName: out }).then(() => console.log('Wrote ' + out + ' — ' + P.deckModel(pid).length + ' slides for ' + P.u.plabel(pid)));
