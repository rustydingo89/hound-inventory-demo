/* Inventory Hound demo - pure helpers shared by the in-browser demo API (demo-api.js), the app, and the Node tests.
   No DOM and no network in here: filter, sort, CSV export, CSV import and catalog building. */
(function (root, factory) {
  const lib = factory();
  if (typeof module === 'object' && module.exports) module.exports = lib;
  else root.HoundLib = lib;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  /* ---------- text matching ---------- */
  const norm = s => String(s == null ? '' : s).toLowerCase().replace(/[.\-_/]/g, '').replace(/\s+/g, ' ').trim();
  const CATSYN = {suppressor: 'suppressor silencer can', handgun: 'handgun pistol revolver', long_gun: 'rifle shotgun long gun', nfa: 'nfa sbr sbs', accessory: 'accessory optic scope part', ammo: 'ammo ammunition rounds', default: 'other'};
  const STOP = new Set(['cal', 'caliber', 'calibre', 'the', 'a', 'for', 'and', 'with']);
  /* "+word -word "exact phrase"" -> [required, excluded] */
  function kwParse(s) {
    const req = [], exc = [];
    String(s || '').replace(/(-?)"([^"]+)"|(-?)(\S+)/g, (m, n1, q, n2, w) => {
      const neg = !!(n1 || n2); const v = norm(String(q || w || '').replace(/^\+/, ''));
      if (v && v !== '-') (neg ? exc : req).push(v);
    });
    return [req, exc];
  }
  const kwOk = (h, req, exc) => req.every(w => h.includes(w)) && !exc.some(w => h.includes(w));
  const num = v => (v === '' || v == null || isNaN(+v)) ? null : +v;
  /* adds the search haystack (_h) and per-distributor quantities (_d) to each row, in place */
  function prepRows(rows, dists) {
    rows.forEach(r => {
      r._h = ' ' + norm([r.brand, r.bname, r.title, r.stitle, r.model, r.mfr_part, r.upc, r.best_item, (r.skus || []).join(' '), r.cal, r.bore, r.thread, r.bclass, CATSYN[r.cat] || r.cat].join(' ')) + ' ';
      if (!r._d) r._d = (r.dq || []).map(([i, q]) => [typeof i === 'number' ? dists[i] : i, q]);
    });
    return rows;
  }
  /* the filter behind Search. p is URLSearchParams (or anything with get()). skip names one facet to ignore (for facet counts). */
  function filterRows(rows, p, skip) {
    const g = k => (p.get(k) || '').trim();
    const q = g('q'), by = g('by'), toks = norm(q).split(' ').filter(t => t && !STOP.has(t));
    const [req, exc] = kwParse(g('kw'));
    const stock = p.get('stock') !== '0', junk = p.get('junk') === '1';
    const pmin = num(g('pmin')), pmax = num(g('pmax')), cmax = num(g('cmax')), low = num(g('low'));
    const c = g('cat'), cal = g('cal'), th = g('thread'), ds = g('dist'), bk = g('bk'), b = g('brand'), a = g('act'), bc = g('bc'), also = p.get('also') === '1';
    const ncal = ' ' + norm(cal) + ' ', nth = ' ' + norm(th) + ' ', nb = norm(b);
    const upcQ = q.replace(/\D/g, '');
    return rows.filter(r => {
      if (stock && !r.instock) return false;
      if (!junk && r.junk) return false;
      if (low != null && !(r.total_qty > 0 && r.total_qty <= (r.low_at != null ? r.low_at : low))) return false;   // an imported "Reorder at" beats the global number
      if (by === 'upc' && q) return !!upcQ && String(r.upc || '').includes(upcQ);
      if (by === 'sku' && q) { if (!norm(r.best_item + ' ' + (r.skus || []).join(' ')).includes(norm(q))) return false; }
      else if (by === 'mpn' && q) { if (!norm(r.mfr_part).startsWith(norm(q))) return false; }
      else if (toks.length && !toks.every(t => r._h.includes(t))) return false;
      if ((req.length || exc.length) && !kwOk(r._h, req, exc)) return false;
      if (c && r.cat !== c) return false;
      if (cal && !(' ' + norm(r.cal) + ' ').includes(ncal)) return false;
      if (th && !(' ' + norm(r.thread) + ' ').includes(nth)) return false;
      if (ds && !(r._d || []).some(([d, qn]) => d === ds && (!stock || qn > 0))) return false;
      if (pmin != null && !(r.sug >= pmin)) return false;
      if (pmax != null && !(r.sug != null && r.sug <= pmax)) return false;
      if (cmax != null && !(r.landed != null && r.landed <= cmax)) return false;
      if (skip !== 'bk' && bk && r.bkey !== bk) return false;
      if (b && !norm((r.bname || '') + ' ' + (r.brand || '')).includes(nb)) return false;
      if (skip !== 'act' && a && r.action !== a) return false;
      if (bc && !(r.bclass === bc || (also && (r.bclass_also || []).includes(bc)))) return false;
      return true;
    });
  }
  /* ---------- sorting ---------- */
  const SORT = {price: r => r.sug, landed: r => r.landed, net: r => r.net_at_sug, qty: r => r.total_qty, srcs: r => r.n_instock,
    map: r => r.map, msrp: r => r.msrp, floor: r => r.floor, cost: r => r.cost,
    brand: r => ((r.bname || r.brand || '') + ' ' + (r.stitle || r.title || '')).toLowerCase(), title: r => (r.stitle || r.title || '').toLowerCase()};
  const CAT_ORDER = {suppressor: 0, handgun: 1, long_gun: 2, nfa: 3, ammo: 4, accessory: 5, default: 6};
  const tie = (a, b) => String(a.title || '').localeCompare(String(b.title || '')) || (a.gid > b.gid ? 1 : a.gid < b.gid ? -1 : 0);
  /* sorts a copy. Empty values (no price, no cost) always go last, whatever the direction. */
  function sortRows(rows, sort, dir, q) {
    const rs = rows.slice(), desc = dir === 'desc';
    if (sort && SORT[sort]) {
      const f = SORT[sort];
      return rs.sort((a, b) => { const x = f(a), y = f(b), xn = x == null || x === '', yn = y == null || y === '';
        if (xn || yn) return xn && yn ? tie(a, b) : xn ? 1 : -1;
        return ((x < y ? -1 : x > y ? 1 : 0) * (desc ? -1 : 1)) || tie(a, b); });
    }
    if (!q) return rs.sort((a, b) => (CAT_ORDER[a.cat] ?? 9) - (CAT_ORDER[b.cat] ?? 9) || (a.bname || a.brand || '').toLowerCase().localeCompare((b.bname || b.brand || '').toLowerCase()) || tie(a, b));
    const nq = norm(q);
    return rs.sort((a, b) => (b.instock - a.instock) || ((norm(b.title).startsWith(nq) ? 1 : 0) - (norm(a.title).startsWith(nq) ? 1 : 0)) || (b.total_qty || 0) - (a.total_qty || 0) || tie(a, b));
  }
  /* ---------- saved searches / URL state ---------- */
  const STATE_KEYS = ['q', 'by', 'cat', 'cal', 'bc', 'also', 'act', 'bk', 'brand', 'thread', 'dist', 'pmin', 'pmax', 'cmax', 'kw', 'stock', 'junk', 'low', 'sort', 'dir'];
  /* keeps only the keys that describe a view, drops empties, fixed order: safe to put in a URL or save */
  function cleanParams(p) {
    const src = typeof p === 'string' ? new URLSearchParams(p.replace(/^[?#]/, '')) : p, out = new URLSearchParams();
    STATE_KEYS.forEach(k => { const v = (src.get(k) || '').trim(); if (v && v.length <= 200) out.set(k, v); });
    if (out.get('by') === 'all' || !out.get('q')) out.delete('by');
    return out;
  }
  /* a short human label for a set of params, e.g. "glock · Handgun · ≤ $600 · low stock ≤ 5" */
  function describeParams(p, names) {
    p = cleanParams(p); names = names || {}; const bits = [];
    if (p.get('q')) bits.push('“' + p.get('q') + '”'); if (p.get('cat')) bits.push((names.cat && names.cat[p.get('cat')]) || p.get('cat'));
    ['cal', 'thread', 'dist'].forEach(k => { if (p.get(k)) bits.push(p.get(k)); }); if (p.get('bk') || p.get('brand')) bits.push(names.brand || p.get('brand') || p.get('bk'));
    if (p.get('pmin') || p.get('pmax')) bits.push('$' + (p.get('pmin') || '0') + '–' + (p.get('pmax') ? '$' + p.get('pmax') : 'any'));
    if (p.get('cmax')) bits.push('landed ≤ $' + p.get('cmax')); if (p.get('low')) bits.push('low stock ≤ ' + p.get('low'));
    if (p.get('kw')) bits.push('filter: ' + p.get('kw')); if (p.get('stock') === '0') bits.push('incl. out of stock');
    return bits.join(' · ') || 'Everything in stock';
  }
  /* ---------- CSV ---------- */
  /* one CSV cell. Cells that start with = + - @ get a leading ' so spreadsheets don't run them as formulas. */
  function csvCell(v) {
    if (v == null) return '';
    let s = typeof v === 'number' ? String(v) : String(v);
    if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\r\n]/.test(s) || /^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  const toCSV = (headers, rows) => [headers].concat(rows).map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
  /* export columns: [header, value(row), costOnly] */
  const CATN = {suppressor: 'Suppressor', handgun: 'Handgun', long_gun: 'Long gun', nfa: 'NFA', accessory: 'Accessory', ammo: 'Ammo', default: 'Other'};
  const EXPORT_COLS = [
    ['Brand', r => r.bname || r.brand || ''], ['Title', r => r.stitle || r.title || ''], ['Category', r => CATN[r.cat] || r.cat || ''],
    ['UPC', r => r.upc || ''], ['MFG part #', r => r.mfr_part || ''], ['Caliber', r => r.cal || ''], ['Action', r => r.action || ''],
    ['In stock', r => r.instock ? 'yes' : 'no'], ['Total qty', r => r.total_qty ?? ''], ['Sources in stock', r => r.n_instock ?? ''],
    ['Best source', r => r.best_dist || ''], ['Best source item #', r => r.best_item || ''],
    ['Cost', r => r.cost ?? '', 1], ['Landed', r => r.landed ?? '', 1], ['MAP', r => r.map ?? ''], ['MSRP', r => r.msrp ?? ''],
    ['Sell', r => r.sug ?? ''], ['Net profit', r => r.net_at_sug ?? '', 1], ['Floor', r => r.floor ?? '', 1]];
  /* customer=true leaves out cost, landed, net and floor (same rule as Customer view) */
  function exportCSV(rows, opts) {
    const cols = EXPORT_COLS.filter(c => !(opts && opts.customer && c[2]));
    return toCSV(cols.map(c => c[0]), rows.map(r => cols.map(c => c[1](r))));
  }
  /* RFC 4180-ish parser. Handles a BOM, quoted fields with commas/newlines/"" escapes, CRLF, and guesses the delimiter
     (comma, tab, semicolon or pipe) from the header line. Returns an array of string arrays; blank lines are dropped. */
  function parseCSV(text) {
    let t = String(text || ''); if (t.charCodeAt(0) === 0xFEFF) t = t.slice(1);
    const first = (t.match(/^[^\r\n]*/) || [''])[0], cand = [',', '\t', ';', '|'];
    const count = d => first.split('"').filter((_, i) => i % 2 === 0).join('').split(d).length - 1;
    const delim = cand.reduce((best, d) => count(d) > count(best) ? d : best, ',');
    const rows = []; let row = [], f = '', q = false, i = 0;
    for (; i < t.length; i++) {
      const c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; continue; }
      if (c === '"' && f === '') q = true;
      else if (c === delim) { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(f); f = ''; if (row.some(x => x.trim() !== '')) rows.push(row); row = []; }
      else f += c;
    }
    row.push(f); if (row.some(x => x.trim() !== '')) rows.push(row);
    return rows;
  }
  /* ---------- import a dealer's own inventory CSV ---------- */
  const IMPORT_FIELDS = [
    {k: 'title', l: 'Description / title', req: true, syn: ['title', 'description', 'desc', 'name', 'itemname', 'productname', 'product', 'itemdescription']},
    {k: 'sku', l: 'SKU / item #', syn: ['sku', 'item', 'itemno', 'itemnumber', 'item#', 'stock#', 'stockno', 'partno', 'part#']},
    {k: 'upc', l: 'UPC', syn: ['upc', 'upccode', 'gtin', 'ean', 'barcode']},
    {k: 'brand', l: 'Brand', syn: ['brand', 'manufacturer', 'mfg', 'mfr', 'make', 'vendor']},
    {k: 'model', l: 'Model / MFG part #', syn: ['model', 'mpn', 'mfgpart', 'mfrpart', 'mfgpart#', 'partnumber', 'modelnumber', 'modelseries']},
    {k: 'category', l: 'Category', syn: ['category', 'cat', 'type', 'department', 'dept', 'class']},
    {k: 'caliber', l: 'Caliber / gauge', syn: ['caliber', 'calibre', 'cal', 'gauge', 'chambering']},
    {k: 'qty', l: 'Qty on hand', syn: ['qty', 'quantity', 'onhand', 'qtyonhand', 'instock', 'stock', 'available', 'avail', 'inventory', 'count']},
    {k: 'cost', l: 'Your cost', syn: ['cost', 'yourcost', 'unitcost', 'dealercost', 'dealerprice', 'dealer', 'wholesale']},
    {k: 'price', l: 'Your sell price', syn: ['price', 'sellprice', 'sell', 'retailprice', 'yourprice', 'saleprice', 'shelfprice']},
    {k: 'map', l: 'MAP', syn: ['map', 'mapprice', 'minadvertisedprice', 'minadvertised']},
    {k: 'msrp', l: 'MSRP', syn: ['msrp', 'listprice', 'list', 'retail']},
    {k: 'low_at', l: 'Reorder at (qty)', syn: ['reorderat', 'reorderpoint', 'reorder', 'min', 'minqty', 'par', 'lowat']},
    {k: 'supplier', l: 'Supplier', syn: ['supplier', 'distributor', 'source', 'vendorname']},
  ];
  const hkey = h => String(h || '').toLowerCase().replace(/[^a-z0-9#]/g, '');
  /* header row -> {field: columnIndex}. Exact synonym match first, then "header contains synonym" for longer words. */
  function guessMapping(headers) {
    const keys = headers.map(hkey), used = new Set(), m = {};
    IMPORT_FIELDS.forEach(f => { const i = keys.findIndex((k, j) => !used.has(j) && f.syn.includes(k)); if (i >= 0) { m[f.k] = i; used.add(i); } });
    IMPORT_FIELDS.forEach(f => { if (m[f.k] != null) return; const i = keys.findIndex((k, j) => !used.has(j) && f.syn.some(s => s.length > 3 && k.includes(s))); if (i >= 0) { m[f.k] = i; used.add(i); } });
    return m;
  }
  const money = v => { if (v == null) return null; const s = String(v).replace(/[$,\s]/g, '').replace(/^\((.*)\)$/, '-$1'); if (s === '') return null; const n = Number(s); return isFinite(n) ? Math.round(n * 100) / 100 : NaN; };
  const intval = v => { const s = String(v == null ? '' : v).replace(/[,\s]/g, ''); if (s === '') return null; const n = Number(s); return isFinite(n) ? Math.trunc(n) : NaN; };
  const CAT_WORDS = [['suppressor', /suppress|silencer|\bcans?\b/], ['nfa', /\bnfa\b|\bsbr\b|\bsbs\b|short barrel|\baow\b/], ['ammo', /ammo|ammunition|cartridge|rounds?\b|\bshells?\b|\brd\b/],
    ['handgun', /handgun|pistol|revolver/], ['long_gun', /rifle|shotgun|long ?gun|carbine/], ['accessory', /accessor|optic|scope|sight|holster|magazine|\bmags?\b|part|light|case|safe|sling|clean|mount|red dot|grip|stock/]];
  /* in a title, "15rd" is magazine capacity, so ammo needs a bullet word (grain, FMJ, JHP, shot); guns need a gun word */
  const TITLE_WORDS = {ammo: /\b\d+\s?gr(ain)?\b|\bammo|ammunition|\bfmj\b|\bjhp\b|\bhp\b.*\bbox|buckshot|birdshot|\bslugs?\b/, accessory: /optic|scope|\bsight|holster|magazine|\bmags?\b|light|\bcase\b|\bsafe\b|sling|clean|mount|red dot|\bgrip\b|\blpvo\b|bipod/};
  const TITLE_ORDER = ['suppressor', 'nfa', 'handgun', 'long_gun', 'ammo', 'accessory'];
  /* category column first (exact words like "Rifle" or "Optic"); if that says nothing, guess from the title, guns before ammo */
  function catFromText(category, title) {
    const c = String(category || '').toLowerCase(); for (const [k, re] of CAT_WORDS) if (re.test(c)) return k;
    const t = String(title || '').toLowerCase(); for (const k of TITLE_ORDER) if ((TITLE_WORDS[k] || CAT_WORDS.find(x => x[0] === k)[1]).test(t)) return k;
    return 'default';
  }
  const DEFAULT_FEE = {pct: 0.0325, fixed: 0.2, min_net: 50};
  /* table (from parseCSV, header first) + mapping -> {items, errors, warnings}. Never throws on bad rows: it reports them. */
  function normalizeImport(table, mapping, opts) {
    opts = opts || {}; const maxRows = opts.maxRows || 20000;
    const errors = [], warnings = [], items = [];
    if (!table || table.length < 2) return {items, errors: ['The file has no data rows. The first row must be column headers.'], warnings};
    if (mapping.title == null) return {items, errors: ['Pick which column holds the item description (title).'], warnings};
    const body = table.slice(1); if (body.length > maxRows) warnings.push(`Only the first ${maxRows.toLocaleString('en-US')} rows were read.`);
    const cell = (r, k) => mapping[k] == null ? '' : String(r[mapping[k]] == null ? '' : r[mapping[k]]).trim();
    const seen = new Map();
    body.slice(0, maxRows).forEach((r, i) => {
      const line = i + 2, title = cell(r, 'title');
      if (!title) { errors.push(`Row ${line}: no description, skipped.`); return; }
      const it = {title: title.slice(0, 200), sku: cell(r, 'sku').slice(0, 60), upc: cell(r, 'upc').replace(/[^0-9]/g, '').slice(0, 14), brand: cell(r, 'brand').slice(0, 80),
        model: cell(r, 'model').slice(0, 80), category: cell(r, 'category').slice(0, 80), caliber: cell(r, 'caliber').slice(0, 60), supplier: cell(r, 'supplier').slice(0, 80)};
      const bad = [];
      [['qty', intval], ['low_at', intval], ['cost', money], ['price', money], ['map', money], ['msrp', money]].forEach(([k, fn]) => {
        const raw = cell(r, k), v = fn(raw); if (Number.isNaN(v)) { bad.push(`${k} “${raw}”`); it[k] = null; } else it[k] = v; });
      if (it.qty != null && it.qty < 0) { bad.push(`negative qty ${it.qty}`); it.qty = 0; }
      if (bad.length) warnings.push(`Row ${line}: couldn't read ${bad.join(', ')} (left blank).`);
      const id = it.sku ? 's:' + it.sku.toLowerCase() : it.upc ? 'u:' + it.upc : '';
      if (id && seen.has(id)) warnings.push(`Row ${line}: same ${it.sku ? 'SKU' : 'UPC'} as row ${seen.get(id)}.`); else if (id) seen.set(id, line);
      items.push(it);
    });
    if (!items.length && !errors.length) errors.push('No rows could be read.');
    return {items, errors, warnings};
  }
  /* imported items -> {rows, products, meta} in the same shape the demo catalog uses, so every screen works on them */
  function buildCatalog(items, fee) {
    fee = fee || DEFAULT_FEE;
    const r2 = n => Math.round(n * 100) / 100;
    const net = (p, l) => p == null || l == null ? null : r2(p - l - (fee.pct * p + fee.fixed));
    const floorOf = l => l == null ? null : Math.ceil((l + fee.min_net + fee.fixed) / (1 - fee.pct) * 100) / 100;
    const rows = [], products = {}, brands = new Set(), dists = new Set(), cals = new Set();
    const keys = new Set();
    items.forEach((it, i) => {
      const gid = 900000 + i, brand = it.brand || '', cat = catFromText(it.category, it.title);
      let key = it.sku ? 'm:s:' + it.sku.toLowerCase() : it.upc ? 'm:u:' + it.upc : 'm:r:' + i; if (keys.has(key)) key += ':' + i; keys.add(key);
      const qty = it.qty == null ? 0 : it.qty, sug = it.price ?? it.map ?? it.msrp ?? null;
      const sugSrc = it.price != null ? 'Price' : it.map != null ? 'MAP' : it.msrp != null ? 'MSRP' : '';
      const dist = it.supplier || 'Your stock'; dists.add(dist); if (brand) brands.add(brand); if (it.caliber) cals.add(it.caliber.toLowerCase());
      const stitle = brand && it.title.toLowerCase().startsWith(brand.toLowerCase() + ' ') ? it.title.slice(brand.length + 1) : it.title;
      const row = {gid, key, brand, bname: brand, bkey: brand.toUpperCase().replace(/[^A-Z0-9]/g, ''), title: brand && stitle === it.title ? brand + ' ' + it.title : it.title, stitle,
        cat, upc: it.upc || '', mfr_part: it.model || '', model: it.model || '', best_dist: dist, best_item: it.sku || '', best_qty: qty, n_src: 1, n_instock: qty > 0 ? 1 : 0, total_qty: qty,
        cost: it.cost, landed: it.cost, ship: null, ship_st: 'ok', ship_known: 2, best_est: false, map: it.map, msrp: it.msrp, sug, sug_src: sugSrc,
        floor: floorOf(it.cost), net_at_sug: net(sug, it.cost), cal: (it.caliber || '').toLowerCase(), bore: '', thread: '', junk: '', instock: qty > 0 ? 1 : 0, alloc: 0,
        action: '', bclass: '', bclass_also: '', low_at: it.low_at, mine: 1, dq: [[dist, qty]]};
      rows.push(row);
      products[gid] = {sources: [{dist, item_no: it.sku || '', brand, model: it.model || '', title: row.title, mfr_part: it.model || '', upc: it.upc || '', cat, cost: it.cost, qty, alloc: 0,
        map: it.map, msrp: it.msrp, ship_mode: 'On hand', junk: '', cal: row.cal, status: '', inbound: 0, ship_known: 2, landed: it.cost, floor: row.floor}],
        photos: [], events: [], tiles: [{dist, state: qty > 0 ? 'stock' : 'zero', qty, cost: it.cost, landed: it.cost, item_no: it.sku || '', ship_mode: 'On hand', est: false, ship_unknown: false, net: row.net_at_sug, best: true}]};
    });
    const cats = ['suppressor', 'handgun', 'long_gun', 'nfa', 'accessory', 'ammo', 'default'];
    return {rows, products, meta: {brands: [...brands].sort(), dists: [...dists].sort(), cals: [...cals].sort(), cats}};
  }
  /* the template a dealer can fill in (all made-up example rows) */
  const TEMPLATE_CSV = toCSV(['SKU', 'UPC', 'Brand', 'Description', 'Model', 'Category', 'Caliber', 'Qty', 'Cost', 'Price', 'MAP', 'MSRP', 'Reorder at', 'Supplier'], [
    ['CNT-1001', '200099000017', 'Example Arms', 'Compact 9mm Pistol 4in 15rd', 'EA-C9-4', 'Handgun', '9mm', 3, 389.5, 459.99, 449, 529, 2, 'Sample Supply Co'],
    ['CNT-1002', '200099000024', 'Example Arms', 'Bolt Rifle 6.5 Creedmoor 22in', 'EA-BR65', 'Rifle', '6.5 Creedmoor', 1, 612, 749.99, '', 829, 1, 'Sample Supply Co'],
    ['CNT-1003', '200099000031', 'Sample Silencer Works', '30 Cal Rifle Suppressor', 'SSW-30', 'Suppressor', '30 cal', 0, 640, 849, 849, 899, 1, 'Demo Wholesale'],
    ['CNT-1004', '200099000048', 'Practice Ammo Co', '9mm 115gr FMJ 50rd', 'PAC-9115', 'Ammo', '9mm', 40, 13.1, 17.99, '', 19.99, 20, 'Demo Wholesale'],
    ['CNT-1005', '200099000055', 'Generic Optics', '1-6x24 LPVO', 'GO-LP16', 'Optic', '', 2, 214, 279.99, 279.99, 329, 1, ''],
  ]);
  return {norm, kwParse, kwOk, prepRows, filterRows, SORT, sortRows, STATE_KEYS, cleanParams, describeParams, csvCell, toCSV, EXPORT_COLS, exportCSV, parseCSV,
    CATN, IMPORT_FIELDS, guessMapping, normalizeImport, buildCatalog, catFromText, TEMPLATE_CSV, DEFAULT_FEE, CATSYN};
});
