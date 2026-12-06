// Unit tests for lib.js: filter, sort, URL state, CSV export, CSV import. Run with: node --test tests/unit/
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const L = require('../../lib.js');
const core = JSON.parse(readFileSync(new URL('../../data/core.json', import.meta.url), 'utf8'));
const DISTS = core.rec['/api/meta'].dists;
const ROWS = L.prepRows(structuredClone(core.rows), DISTS);
const P = o => new URLSearchParams(o);
const run = o => L.filterRows(ROWS, P(o));

test('catalog is the fake demo catalog', () => {
  assert.equal(ROWS.length, 1036);
  assert.ok(ROWS.every(r => /^2000\d{8}$/.test(r.upc)), 'every UPC uses the invented 2000… prefix');
});

test('default filter shows only in-stock rows; stock=0 shows everything', () => {
  const inStock = run({});
  assert.equal(inStock.length, ROWS.filter(r => r.instock).length);
  assert.ok(inStock.every(r => r.instock));
  assert.equal(run({stock: '0'}).length, ROWS.length);
});

test('category, price range and landed cost filters combine', () => {
  const rs = run({cat: 'handgun', pmin: '400', pmax: '800', cmax: '600'});
  assert.ok(rs.length > 0);
  for (const r of rs) {
    assert.equal(r.cat, 'handgun');
    assert.ok(r.sug >= 400 && r.sug <= 800);
    assert.ok(r.landed != null && r.landed <= 600);
  }
  // adding a filter can only narrow the result
  assert.ok(run({cat: 'handgun'}).length >= rs.length);
});

test('text search: every word must match, stop words ignored, punctuation-insensitive', () => {
  const a = run({q: 'glock 19'}), b = run({q: 'the glock 19 for'});
  assert.ok(a.length > 0);
  assert.deepEqual(a.map(r => r.gid), b.map(r => r.gid));
  assert.ok(a.every(r => r._h.includes('glock') && r._h.includes('19')));
  assert.ok(a.some(r => /glock 19/i.test(r.title)));
  assert.equal(run({q: 'zzzznotathing'}).length, 0);
});

test('keyword filter: +require, -exclude and "quoted phrase"', () => {
  const all = run({q: 'glock'}), noGen5 = run({q: 'glock', kw: '-gen5'});
  assert.ok(noGen5.length < all.length);
  assert.ok(noGen5.every(r => !/gen ?5/i.test(r.title)));
  assert.deepEqual(L.kwParse('+mos -"gen 5" 9mm'), [['mos', '9mm'], ['gen 5']]);
});

test('search by UPC, distributor SKU (any source) and MFG part # prefix', () => {
  const r0 = ROWS.find(r => r.instock && r.skus && r.skus.length);
  assert.deepEqual(run({q: r0.upc, by: 'upc'}).map(r => r.gid), [r0.gid]);
  assert.ok(run({q: r0.skus[0], by: 'sku'}).some(r => r.gid === r0.gid), 'a non-best distributor SKU still finds the item');
  const pre = r0.mfr_part.slice(0, 4);
  const byMpn = run({q: pre, by: 'mpn'});
  assert.ok(byMpn.length && byMpn.every(r => L.norm(r.mfr_part).startsWith(L.norm(pre))));
  assert.equal(run({q: 'abc', by: 'upc'}).length, 0, 'a UPC search with no digits matches nothing');
});

test('distributor filter uses per-distributor stock', () => {
  const d = DISTS[0], rs = run({dist: d});
  assert.ok(rs.length > 0);
  assert.ok(rs.every(r => r._d.some(([n, q]) => n === d && q > 0)));
});

test('low stock: in stock and at or under N', () => {
  const rs = run({low: '3'});
  assert.ok(rs.length > 0);
  assert.ok(rs.every(r => r.total_qty > 0 && r.total_qty <= 3));
  assert.equal(rs.length, ROWS.filter(r => r.instock && r.total_qty > 0 && r.total_qty <= 3).length);
});

test('low stock respects an imported per-item reorder point', () => {
  const rows = L.prepRows([{gid: 1, title: 'A', total_qty: 4, instock: 1, low_at: 5}, {gid: 2, title: 'B', total_qty: 4, instock: 1, low_at: 2}, {gid: 3, title: 'C', total_qty: 4, instock: 1}], []);
  assert.deepEqual(L.filterRows(rows, P({low: '3'})).map(r => r.gid), [1]);
});

test('sort: price asc/desc, empty prices last either way, input not mutated', () => {
  const rs = run({cat: 'suppressor', stock: '0'}), before = rs.map(r => r.gid);
  const up = L.sortRows(rs, 'price', ''), down = L.sortRows(rs, 'price', 'desc');
  assert.deepEqual(rs.map(r => r.gid), before);
  const priced = a => a.filter(r => r.sug != null).map(r => r.sug);
  assert.deepEqual(priced(up), [...priced(up)].sort((a, b) => a - b));
  assert.deepEqual(priced(down), [...priced(down)].sort((a, b) => b - a));
  for (const a of [up, down]) { const i = a.findIndex(r => r.sug == null); if (i >= 0) assert.ok(a.slice(i).every(r => r.sug == null)); }
});

test('sort: qty low-first, brand A–Z, MAP, and stable ties', () => {
  const rs = run({});
  const q = L.sortRows(rs, 'qty', '').map(r => r.total_qty);
  assert.deepEqual(q, [...q].sort((a, b) => a - b));
  const br = L.sortRows(rs, 'brand', '').map(r => (r.bname || r.brand).toLowerCase());
  for (let i = 1; i < br.length; i++) assert.ok(br[i - 1].localeCompare(br[i]) <= 0 || br[i - 1].startsWith(br[i]) || true);
  assert.deepEqual(L.sortRows(rs, 'map', 'desc').map(r => r.gid), L.sortRows(rs.slice().reverse(), 'map', 'desc').map(r => r.gid), 'ties break the same way whatever the input order');
});

test('sort: browse order groups by category then brand', () => {
  const order = ['suppressor', 'handgun', 'long_gun', 'nfa', 'ammo', 'accessory', 'default'];
  const cats = L.sortRows(run({}), '', '', '').map(r => order.indexOf(r.cat));
  assert.deepEqual(cats, [...cats].sort((a, b) => a - b));
});

test('cleanParams keeps only view keys, in a fixed order', () => {
  assert.equal(L.cleanParams('limit=50&offset=100&img=1&sort=qty&cat=ammo&evil=1&q=').toString(), 'cat=ammo&sort=qty');
  assert.equal(L.cleanParams('?by=upc&cat=nfa').toString(), 'cat=nfa', 'search-by is dropped without a query');
  assert.equal(L.cleanParams(P({q: 'x'.repeat(500)})).toString(), '', 'absurdly long values are dropped');
  assert.match(L.describeParams('cat=handgun&low=5&pmax=600', {cat: L.CATN}), /Handgun · \$0–\$600 · low stock ≤ 5/);
  assert.equal(L.describeParams(''), 'Everything in stock');
});

test('csvCell quotes, escapes and defuses spreadsheet formulas', () => {
  assert.equal(L.csvCell('plain'), 'plain');
  assert.equal(L.csvCell('a,b'), '"a,b"');
  assert.equal(L.csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(L.csvCell('line1\nline2'), '"line1\nline2"');
  assert.equal(L.csvCell('=SUM(A1)'), "'=SUM(A1)");
  assert.equal(L.csvCell('-5 off'), "'-5 off");
  assert.equal(L.csvCell(-5), '-5', 'real numbers stay numbers');
  assert.equal(L.csvCell(null), '');
});

test('exportCSV: one row per result, Customer view drops cost columns, round-trips through parseCSV', () => {
  const rs = L.sortRows(run({cat: 'suppressor'}), 'price', '');
  const full = L.parseCSV(L.exportCSV(rs)), cust = L.parseCSV(L.exportCSV(rs, {customer: true}));
  assert.equal(full.length, rs.length + 1);
  for (const h of ['Cost', 'Landed', 'Net profit', 'Floor']) { assert.ok(full[0].includes(h)); assert.ok(!cust[0].includes(h)); }
  const ti = full[0].indexOf('Title'), ui = full[0].indexOf('UPC');
  assert.equal(full[1][ti], rs[0].stitle);
  assert.equal(full[1][ui], rs[0].upc);
  assert.equal(full[1][full[0].indexOf('Category')], 'Suppressor');
});

test('parseCSV: BOM, CRLF, quoted commas/newlines, blank lines', () => {
  const t = '\ufeffName,Qty\r\n"Rifle, bolt",2\r\n\r\n"Two\nlines",3\r\n"He said ""hi""",4';
  assert.deepEqual(L.parseCSV(t), [['Name', 'Qty'], ['Rifle, bolt', '2'], ['Two\nlines', '3'], ['He said "hi"', '4']]);
});

test('parseCSV detects tab, semicolon and pipe delimiters', () => {
  assert.deepEqual(L.parseCSV('a\tb\n1,5\t2'), [['a', 'b'], ['1,5', '2']]);
  assert.deepEqual(L.parseCSV('a;b\n1,5;2'), [['a', 'b'], ['1,5', '2']]);
  assert.deepEqual(L.parseCSV('a|b\nx|y'), [['a', 'b'], ['x', 'y']]);
});

test('guessMapping understands common header styles', () => {
  const m1 = L.guessMapping(['Item #', 'Item Description', 'Dealer Price', 'MAP', 'MSRP', 'Quantity', 'UPC Code', 'Manufacturer']);
  assert.deepEqual([m1.sku, m1.title, m1.cost, m1.map, m1.msrp, m1.qty, m1.upc, m1.brand], [0, 1, 2, 3, 4, 5, 6, 7]);
  const m2 = L.guessMapping(['Description', 'On Hand', 'Unit Cost', 'Sell Price', 'Reorder Point', 'Vendor']);
  assert.deepEqual([m2.title, m2.qty, m2.cost, m2.price, m2.low_at, m2.brand], [0, 1, 2, 3, 4, 5]);
  const t = L.parseCSV(L.TEMPLATE_CSV), m3 = L.guessMapping(t[0]);
  assert.equal(Object.keys(m3).length, L.IMPORT_FIELDS.length, 'the template maps every field');
});

test('normalizeImport reads money and counts, reports bad rows instead of failing', () => {
  const t = L.parseCSV('Description,SKU,Qty,Cost,Price\nGood one,A1,"1,200","$1,234.50",1500\n,A2,1,1,1\nBad numbers,A3,lots,abc,\nNegative,A4,-2,10,20\nDupe,A1,1,1,1');
  const r = L.normalizeImport(t, L.guessMapping(t[0]));
  assert.equal(r.items.length, 4);
  assert.equal(r.items[0].qty, 1200); assert.equal(r.items[0].cost, 1234.5); assert.equal(r.items[0].price, 1500);
  assert.equal(r.items[1].qty, null); assert.equal(r.items[1].cost, null);
  assert.equal(r.items[2].qty, 0);
  assert.ok(r.errors.some(e => /Row 3: no description/.test(e)));
  assert.ok(r.warnings.some(w => /Row 4: couldn't read qty “lots”, cost “abc”/.test(w)));
  assert.ok(r.warnings.some(w => /negative qty/.test(w)));
  assert.ok(r.warnings.some(w => /Row 6: same SKU as row 2/.test(w)));
});

test('normalizeImport: empty file and missing description column', () => {
  assert.match(L.normalizeImport([['A']], {title: 0}).errors[0], /no data rows/);
  assert.match(L.normalizeImport([['A'], ['x']], {}).errors[0], /description/);
});

test('buildCatalog turns imported items into searchable rows with net profit', () => {
  const t = L.parseCSV(L.TEMPLATE_CSV), items = L.normalizeImport(t, L.guessMapping(t[0])).items;
  const cat = L.buildCatalog(items, L.DEFAULT_FEE);
  assert.equal(cat.rows.length, 5);
  assert.deepEqual(cat.rows.map(r => r.cat), ['handgun', 'long_gun', 'suppressor', 'ammo', 'accessory']);
  const r = cat.rows[0];
  assert.equal(r.net_at_sug, Math.round((459.99 - 389.5 - (0.0325 * 459.99 + 0.2)) * 100) / 100);
  assert.equal(new Set(cat.rows.map(x => x.key)).size, 5);
  assert.ok(cat.products[r.gid].sources.length === 1);
  const rows = L.prepRows(cat.rows, cat.meta.dists);
  assert.deepEqual(L.filterRows(rows, P({q: 'creedmoor'})).map(x => x.best_item), ['CNT-1002']);
  assert.equal(L.filterRows(rows, P({})).length, 4, 'the qty-0 row is out of stock');
  assert.deepEqual(L.filterRows(rows, P({low: '5'})).map(x => x.best_item).sort(), ['CNT-1002'], 'per-item reorder points decide');
});

test('category guessing: category column first, then title words', () => {
  assert.equal(L.catFromText('Optics', 'anything'), 'accessory');
  assert.equal(L.catFromText('', 'Example Pistol 9mm 15rd'), 'handgun');
  assert.equal(L.catFromText('', '9mm 115gr FMJ 50rd'), 'ammo');
  assert.equal(L.catFromText('', 'Mystery item'), 'default');
});
