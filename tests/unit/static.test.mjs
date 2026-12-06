// Static checks: the offline cache covers every file the page loads, and versions agree.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync, existsSync} from 'node:fs';

const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const sw = read('sw.js'), html = read('index.html'), pkg = JSON.parse(read('package.json'));
const FILES = JSON.parse(sw.match(/const FILES = (\[[^\]]*\])/)[1]);

test('service worker cache name carries the package version', () => {
  assert.equal(sw.match(/const CACHE = '([^']+)'/)[1], 'hound-demo-v' + pkg.version);
  assert.ok(html.includes('Inventory Hound demo v' + pkg.version), 'footer shows the same version');
});

test('every local file index.html loads is precached, and exists', () => {
  const refs = [...html.matchAll(/(?:src|href)="(\.\/[^"#?]+)"/g)].map(m => m[1]);
  for (const r of refs) { assert.ok(FILES.includes(r), r + ' is missing from sw.js FILES'); }
  for (const f of FILES) if (f !== './') assert.ok(existsSync(new URL('../../' + f.slice(2), import.meta.url)), f + ' does not exist');
});

test('every data file is precached so the demo works offline', () => {
  for (const f of readdirSync(new URL('../../data/', import.meta.url))) if (f.endsWith('.json')) assert.ok(FILES.includes('./data/' + f), f + ' not in sw.js');
});

test('no shop branding, Mac or Keychain copy in the shipped UI text', () => {
  for (const f of ['index.html', 'app.js', 'settings.js', 'orders.js', 'demo-api.js', 'lib.js']) {
    const t = read(f);
    for (const bad of [/rusty ?dingo/i, /\bRDA\b/, /keychain/i, /\bthe Mac\b/, /fastbound/i, /wp-admin/i]) assert.ok(!bad.test(t), `${f} matches ${bad}`);
  }
});
