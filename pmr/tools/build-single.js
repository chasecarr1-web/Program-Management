#!/usr/bin/env node
/*
 * Builds one self-contained HTML file (styles, scripts and the PowerPoint library inlined) that
 * can be emailed, opened from a file share, or dropped in a SharePoint document library.
 *
 *   node pmr/tools/build-single.js [--out dist/PMR_Central.html]
 *
 * dist/ is git-ignored. The output contains only the fictional demo data.
 */
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const i = process.argv.indexOf('--out');
const out = path.resolve(process.cwd(), i > 0 ? process.argv[i + 1] : path.join(root, '..', 'dist', process.argv.includes('--shared-folder') ? 'PMR_Central_Team.html' : process.argv.includes('--company') ? 'PMR_Central_COMPANY_CONFIDENTIAL.html' : 'PMR_Central.html'));
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const company = process.argv.includes('--company'); // inline the git-ignored data/company.local.js
let html = read('index.html');
const team = process.argv.includes('--shared-folder'); // team file: data lives in a shared (OneDrive-synced) folder, never in the file
if (team) html = html.replace('<script src="js/store.js"></script>', '<script>window.PMR_FOLDER = { required: true };</script>\n  <script src="js/store.js"></script>');
if (company) html = html.replace('<script src="js/store.js"></script>', '<script src="data/company.local.js"></script>\n  <script src="js/store.js"></script>');
html = html.replace('<link rel="stylesheet" href="css/app.css" />', () => '<style>\n' + read('css/app.css') + '\n</style>');
html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, src) => '<script>\n' + read(src).replace(/<\/script/gi, '<\\/script') + '\n</script>');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log('Wrote ' + out + ' (' + Math.round(html.length / 1024) + ' KB)');
