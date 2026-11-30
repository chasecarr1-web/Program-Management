#!/usr/bin/env node
/*
 * A small in-memory stand-in for the SharePoint REST endpoints that js/backend-sp.js uses, so the
 * shared (multi-user) mode can be exercised without a tenant.
 *
 *   node pmr/tools/mock-sharepoint.js [port]          then open http://localhost:8787/?user=you@example.com&name=You
 *
 * Add &owner=0 to sign in as someone who is not a site owner. Each browser profile is one user.
 * It mimics: request digest, current user, list and field creation, unique Title enforcement,
 * item create / read / MERGE with ETag (412 on mismatch), Modified filters with one-second
 * resolution, paging links and file upload. It is NOT SharePoint: behaviour verified here still
 * has to be confirmed on a real site.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const port = +process.argv[2] || 8787;
const lists = {}; // title -> { fields:Set, items:[], next:1, unique:false, template }
const files = {};
let clock = 0;
const now = () => new Date(Date.now() + clock++ * 0).toISOString().replace(/\.\d+Z$/, 'Z');
const send = (res, code, body, headers) => { res.writeHead(code, Object.assign({ 'Content-Type': 'application/json' }, headers || {})); res.end(body == null ? '' : typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)); };
const err = (res, code, msg) => send(res, code, { 'odata.error': { code: String(code), message: { lang: 'en-US', value: msg } } });
const cookie = (req, k) => { const m = new RegExp('(?:^|; )' + k + '=([^;]*)').exec(req.headers.cookie || ''); return m ? decodeURIComponent(m[1]) : null; };
const out = (it) => Object.assign({ 'odata.etag': '"' + it._v + '"' }, Object.fromEntries(Object.entries(it).filter(([k]) => k[0] !== '_')));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x'), p = decodeURIComponent(url.pathname), q = url.searchParams;
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    const raw = Buffer.concat(chunks);
    let body = null; try { body = raw.length ? JSON.parse(raw.toString()) : null; } catch (e) { body = null; }
    try { route(req, res, p, q, body, raw); } catch (e) { err(res, 500, 'mock error: ' + e.message); }
  });
}).listen(port, () => console.log('Mock SharePoint on http://localhost:' + port + '/?user=you@example.com&name=You'));

function route(req, res, p, q, body, raw) {
  // ---- the page and its static files
  if (!p.startsWith('/_api/')) {
    if (p === '/' || p === '/index.html') {
      const headers = { 'Content-Type': 'text/html' };
      if (q.get('user')) headers['Set-Cookie'] = ['mu=' + encodeURIComponent(q.get('user')) + '; Path=/', 'mn=' + encodeURIComponent(q.get('name') || q.get('user')) + '; Path=/', 'mo=' + (q.get('owner') === '0' ? '0' : '1') + '; Path=/'];
      const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace('<script src="js/store.js"></script>', '<script>window.PMR_SP = { siteUrl: location.origin, pollSeconds: ' + (+q.get('poll') || 3) + ' };</script>\n  <script src="js/store.js"></script>');
      return send(res, 200, html, headers);
    }
    if (p === '/team') { // shared-folder mode, using the browser's private file system in place of a OneDrive-synced folder
      const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace('<script src="js/store.js"></script>', '<script>window.PMR_FOLDER = { required: true, test: ' + JSON.stringify(q.get('dir') || true) + ', me: ' + JSON.stringify(q.get('me')) + ', pollSeconds: ' + (+q.get('poll') || 2) + ' };</script>\n  <script src="js/store.js"></script>');
      return send(res, 200, html, { 'Content-Type': 'text/html' });
    }
    if (p === '/webpart') { // the packed web part inside a page with its own (hostile) styles, like a SharePoint page
      const headers = { 'Content-Type': 'text/html' };
      if (q.get('user')) headers['Set-Cookie'] = ['mu=' + encodeURIComponent(q.get('user')) + '; Path=/', 'mn=' + encodeURIComponent(q.get('name') || q.get('user')) + '; Path=/', 'mo=1; Path=/'];
      const js = fs.readFileSync(path.join(root, 'sharepoint/src/webparts/pmrCentral/app.generated.js'), 'utf8');
      return send(res, 200, '<!doctype html><meta charset="utf-8"><title>Mock SharePoint page</title><style>body{margin:0;font:13px Georgia;color:purple}h1,h2{color:red;font-size:40px}table{border:3px solid red}.btn,.card,button{background:orange}#suite{height:48px;background:#03787c;color:#fff;padding:12px;box-sizing:border-box}#canvas{height:calc(100vh - 48px);overflow:auto}</style><div id="suite">Mock SharePoint suite bar <button class="btn">A page button</button></div><div id="canvas"><div id="wp"></div></div><script>var pmrModule={exports:{}};(function(module,exports,define,require){' + js.replace(/<\/script/gi, '<\\/script') + '\n})(pmrModule,pmrModule.exports,function(){},function(){});pmrModule.exports.mount(document.getElementById("wp"),{siteUrl:location.origin});</script>', headers);
    }
    if (p === '/built') { // the real webpack bundle from the .sppkg build, loaded through a minimal stand-in for the SPFx module loader
      const dir = path.join(root, 'sharepoint/dist'), file = fs.existsSync(dir) && fs.readdirSync(dir).find((f) => /^pmr-central-web-part.*\.js$/.test(f));
      if (!file) return send(res, 404, 'Build the web part first: cd pmr/sharepoint && npm run build');
      const headers = { 'Content-Type': 'text/html' };
      if (q.get('user')) headers['Set-Cookie'] = ['mu=' + encodeURIComponent(q.get('user')) + '; Path=/', 'mn=' + encodeURIComponent(q.get('name') || q.get('user')) + '; Path=/', 'mo=1; Path=/'];
      return send(res, 200, '<!doctype html><meta charset="utf-8"><title>Mock SharePoint page (built bundle)</title><style>body{margin:0;font:13px Georgia}h1{color:red}#suite{height:48px;background:#03787c}#canvas{height:calc(100vh - 48px);overflow:auto}</style><div id="suite"></div><div id="canvas"><div id="wp"></div></div><script>var stubs={"@microsoft/sp-core-library":{Version:{parse:function(v){return v}}},"@microsoft/sp-webpart-base":{BaseClientSideWebPart:function(){}}};function define(name,deps,factory){var m=factory.apply(null,deps.map(function(d){return stubs[d]}));var C=m.default||m;var wp=new C();wp.domElement=document.getElementById("wp");wp.context={pageContext:{web:{absoluteUrl:location.origin}}};wp.render();window.__wp=wp}define.amd={};</script><script src="/sharepoint/dist/' + file + '"></script>', headers);
    }
    if (p.startsWith('/PMR Files/')) return files[p] ? send(res, 200, files[p], { 'Content-Type': 'application/octet-stream' }) : send(res, 404, 'not found');
    const f = path.join(root, p);
    return f.startsWith(root) && fs.existsSync(f) && fs.statSync(f).isFile() ? send(res, 200, fs.readFileSync(f), { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }) : send(res, 404, 'not found');
  }
  const user = cookie(req, 'mu'), owner = cookie(req, 'mo') !== '0', write = req.method === 'POST';
  if (!user) return err(res, 401, 'Not signed in');
  if (p === '/_api/contextinfo') return send(res, 200, { FormDigestValue: 'digest-' + user, FormDigestTimeoutSeconds: 1800 });
  if (write && !String(req.headers['x-requestdigest'] || '').startsWith('digest-')) return err(res, 403, 'The security validation for this page is invalid.');
  if (p === '/_api/web/currentuser') return send(res, 200, { Id: 7, Title: cookie(req, 'mn'), Email: user, LoginName: 'i:0#.f|membership|' + user, IsSiteAdmin: owner });
  if (p === '/_api/web/lists') {
    if (!write) return send(res, 200, { value: Object.keys(lists).filter((t) => t.startsWith('PMR ')).map((Title) => ({ Title })) });
    if (!owner) return err(res, 403, 'Access denied. You do not have permission to perform this action or access this resource.');
    if (lists[body.Title]) return err(res, 500, 'A list, survey, discussion board, or document library with the specified title already exists in this Web site.');
    lists[body.Title] = { fields: new Set(), items: [], next: 1, unique: false, template: body.BaseTemplate };
    return send(res, 201, { Title: body.Title, Id: 'guid' });
  }
  const m = /^\/_api\/web\/lists\/getbytitle\('([^']+)'\)(.*)$/i.exec(p);
  if (!m) return err(res, 404, 'Mock does not implement ' + p);
  const list = lists[m[1]], rest = m[2];
  if (!list) return err(res, 404, "List '" + m[1] + "' does not exist at site.");
  if (/^\/fields$/i.test(rest)) return send(res, 200, { value: [...list.fields].map((InternalName) => ({ InternalName })) });
  if (/^\/fields\/createfieldasxml$/i.test(rest)) { if (!owner) return err(res, 403, 'Access denied.'); const n = /Name="([^"]+)"/.exec(body.parameters.SchemaXml)[1]; list.fields.add(n); return send(res, 200, { InternalName: n }); }
  if (/^\/fields\/getbyinternalnameortitle\('Title'\)$/i.test(rest)) { if (body && body.EnforceUniqueValues) list.unique = true; return send(res, 204, null); }
  if (/^\/RootFolder\/Files\/add\(/i.test(rest)) { const name = /url='((?:[^']|'')*)'/.exec(rest)[1].replace(/''/g, "'"), rel = '/' + m[1] + '/' + name; files[rel] = raw; return send(res, 200, { Name: name, ServerRelativeUrl: rel }); }
  const one = /^\/items\((\d+)\)$/i.exec(rest);
  if (one) {
    const it = list.items.find((x) => x.Id === +one[1]);
    if (!it) return err(res, 404, 'Item does not exist. It may have been deleted by another user.');
    if (!write) return send(res, 200, out(it), { ETag: '"' + it._v + '"' });
    const match = req.headers['if-match'];
    if (match && match !== '*' && match !== '"' + it._v + '"') return err(res, 412, 'The request ETag value does not match the object\'s ETag value.');
    for (const k of Object.keys(body)) if (k !== 'Title' && !list.fields.has(k)) return err(res, 400, "The property '" + k + "' does not exist on type 'SP.Data.ListItem'.");
    Object.assign(it, body, { Modified: now() }); it._v++;
    return send(res, 204, null, { ETag: '"' + it._v + '"' });
  }
  if (/^\/items$/i.test(rest)) {
    if (write) {
      for (const k of Object.keys(body)) if (k !== 'Title' && !list.fields.has(k)) return err(res, 400, "The property '" + k + "' does not exist on type 'SP.Data.ListItem'.");
      if (list.unique && list.items.some((x) => x.Title === body.Title)) return err(res, 500, 'The list item could not be added or updated because duplicate values were found in the following field(s) in the list: [Title].');
      const it = Object.assign({ Id: list.next++, Modified: now(), _v: 1 }, body); list.items.push(it);
      return send(res, 201, out(it), { ETag: '"1"' });
    }
    let rows = list.items.slice();
    const f = q.get('$filter');
    if (f) {
      let x;
      if ((x = /^Modified (gt|ge) datetime'([^']+)'$/.exec(f))) rows = rows.filter((r) => (x[1] === 'gt' ? r.Modified > x[2] : r.Modified >= x[2]));
      else if ((x = /^Id gt (\d+)$/.exec(f))) rows = rows.filter((r) => r.Id > +x[1]);
      else if ((x = /^Title eq '((?:[^']|'')*)'$/.exec(f))) rows = rows.filter((r) => r.Title === x[1].replace(/''/g, "'"));
      else return err(res, 400, 'Mock does not implement filter: ' + f);
    }
    if (/desc/i.test(q.get('$orderby') || '')) rows.reverse();
    const top = +q.get('$top') || 100, skip = +q.get('$mockskip') || 0, page = rows.slice(skip, skip + Math.min(top, 400)), o = { value: page.map(out) };
    if (skip + page.length < rows.length && top > 400) { const n = new URL('http://' + req.headers.host + req.url); n.searchParams.set('$mockskip', skip + page.length); o['odata.nextLink'] = n.toString(); }
    return send(res, 200, o);
  }
  return err(res, 404, 'Mock does not implement ' + p);
}
