// End-to-end smoke tests: what a dealer actually does on the page.
const {test, expect} = require('@playwright/test');

const isPhone = testInfo => testInfo.project.name.startsWith('phone');
let errors;
test.beforeEach(async ({page}) => {
  errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
});
test.afterEach(() => { expect(errors, 'no console errors').toEqual([]); });

const count = async page => { await expect(page.locator('#rcount')).toHaveText(/Results: \d/); await expect(page.locator('#gridwrap')).not.toHaveClass(/busy/);
  return +((await page.locator('#rcount').textContent()).match(/Results: ([\d,]+)/)[1].replace(/,/g, '')); };
const results = (page, ti) => isPhone(ti) ? page.locator('#cards .pcard') : page.locator('#results tbody tr[data-gid]');

test('dashboard loads with live counts, low stock and saved searches', async ({page}) => {
  await page.goto('./');
  await expect(page.locator('#statcards a.card').first()).toBeVisible();
  await expect(page.locator('#boot')).toHaveCount(0);
  await expect(page.locator('#statcards')).toContainText('Low stock');
  await expect(page.locator('#home-saved .chiplink')).toHaveCount(3);
  await page.locator('#statcards a.card', {hasText: 'Suppressors'}).click();
  await expect(page).toHaveURL(/#\/search\?cat=suppressor$/);
  expect(await count(page)).toBe(75);
});

test('filters combine, live in the URL, survive reload, and Back returns to the dashboard', async ({page}, ti) => {
  await page.goto('./');
  await page.locator('#statcards a.card', {hasText: 'Handguns'}).click();
  await page.fill('#q', 'glock');
  await expect(page).toHaveURL(/q=glock&cat=handgun/);
  const n = await count(page);
  expect(n).toBeGreaterThan(0);
  await page.reload();
  await expect(page.locator('#q')).toHaveValue('glock');
  await expect(page.locator('#f-cat')).toHaveValue('handgun');
  expect(await count(page)).toBe(n);
  await page.goBack();
  await expect(page.locator('#v-home')).toHaveClass(/on/);
});

test('sort by price low to high', async ({page}, ti) => {
  await page.goto('./#/search?cat=suppressor&sort=price');
  await expect(page.locator('#f-sort')).toHaveValue('price');
  const prices = await page.evaluate(async () => (await (await fetch('./api/search?cat=suppressor&sort=price&limit=20')).json()).results.map(r => r.sug).filter(x => x != null));
  expect(prices).toEqual([...prices].sort((a, b) => a - b));
  await page.selectOption('#f-sort', 'price:desc');
  await expect(page).toHaveURL(/sort=price&dir=desc/);
});

test('no results shows a clear-all button that resets everything', async ({page}, ti) => {
  await page.goto('./#/search?q=zzzznotathing&cat=ammo&low=2');
  await expect(page.locator('.view.on .empty').first()).toContainText('No matches');
  await page.locator('[data-clearall]:visible').click();
  await expect(page).toHaveURL(/#\/search$/);
  expect(await count(page)).toBe(973);
  await expect(page.locator('#p-low')).toHaveAttribute('aria-pressed', 'false');
});

test('low stock toggle shows only items at or under the threshold', async ({page}, ti) => {
  await page.goto('./#/search');
  await page.click('#p-low');
  await expect(page).toHaveURL(/low=5/);
  await page.selectOption('#f-low', '2');
  await expect(page).toHaveURL(/low=2/);
  const qtys = await page.evaluate(async () => (await (await fetch('./api/search?low=2&all=1')).json()).results.map(r => r.total_qty));
  expect(qtys.length).toBe(await count(page));
  expect(qtys.every(q => q >= 1 && q <= 2)).toBe(true);
});

test('CSV export downloads every row of the current view; Customer view drops cost', async ({page}, ti) => {
  await page.goto('./#/search?cat=suppressor&pmax=700');
  const n = await count(page);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#f-csv')]);
  expect(dl.suggestedFilename()).toMatch(/^inventory-hound-.*\.csv$/);
  const text = require('fs').readFileSync(await dl.path(), 'utf8').replace(/^\ufeff/, '');
  const lines = text.trim().split(/\r\n/);
  expect(lines.length).toBe(n + 1);
  expect(lines[0]).toContain('Landed');
  await page.evaluate(() => document.body.classList.add('cust'));
  const [dl2] = await Promise.all([page.waitForEvent('download'), page.click('#f-csv')]);
  const head2 = require('fs').readFileSync(await dl2.path(), 'utf8').split(/\r\n/)[0];
  expect(head2).not.toContain('Landed');
  expect(head2).not.toContain('Cost');
});

test('save a search, find it on the dashboard, open it, delete it', async ({page}, ti) => {
  await page.goto('./#/search?cat=nfa');
  page.once('dialog', d => d.accept('My NFA'));
  await page.click('#savedbtn');
  await page.click('#sv-add');
  await expect(page.locator('#savedbtn')).toHaveText('★ My NFA');
  await page.goto('./#/');
  await page.locator('#home-saved .chiplink', {hasText: 'My NFA'}).click();
  await expect(page).toHaveURL(/#\/search\?cat=nfa$/);
  await page.click('#savedbtn');
  await page.locator('#savedmenu [aria-label="Delete saved search My NFA"]').click();
  await expect(page.locator('#savedbtn')).toHaveText('☆ Saved');
});

test('import the template CSV, browse it, then go back to the demo', async ({page}, ti) => {
  await page.goto('./#/import');
  await page.click('#imp-sample');
  await expect(page.locator('#imp-msg')).toContainText('5 ready to import');
  await expect(page.locator('#imp-prev tbody tr')).toHaveCount(5);
  await page.click('#imp-go');
  await expect(page.locator('#minebar')).toContainText('5 items');
  expect(await count(page)).toBe(5);
  await page.goto('./#/search?low=5');
  await expect(page.locator('#rcount')).toHaveText(/Results: 1\b/);
  await page.click('#mine-off');
  await expect(page.locator('#minebar')).toBeHidden();
  await page.goto('./#/search');
  expect(await count(page)).toBe(973);
});

test('import reports problems in a messy file instead of failing', async ({page}) => {
  await page.goto('./#/import');
  await page.setInputFiles('#imp-file', {name: 'messy.csv', mimeType: 'text/csv', buffer: Buffer.from('Description;Qty;Cost\nGood;2;10\n;1;1\nBad;lots;x\n')});
  await expect(page.locator('#imp-msg')).toContainText('2 ready to import');
  await expect(page.locator('#imp-msg')).toContainText('Row 3: no description');
  await expect(page.locator('#imp-msg')).toContainText('couldn\'t read qty “lots”');
  await page.setInputFiles('#imp-file', {name: 'empty.csv', mimeType: 'text/csv', buffer: Buffer.from('\n\n')});
  await expect(page.locator('#imp-msg2')).toContainText('looks empty');
});

test('product sheet opens from results and closes with Escape', async ({page}, ti) => {
  await page.goto('./#/search?q=sparrow');
  const first = results(page, ti).first();
  if (isPhone(ti)) await first.click(); else await first.dblclick();
  await expect(page.locator('#drawer')).toBeVisible();
  await expect(page.locator('#dbody')).toContainText('Every distributor');
  await page.keyboard.press('Escape');
  await expect(page.locator('#drawer')).toBeHidden();
});

test('no sideways scrolling and key controls reachable on every main view', async ({page}, ti) => {
  for (const h of ['#/', '#/search', '#/lists', '#/deals', '#/changes', '#/watch', '#/quote', '#/import', '#/feeds', '#/orders', '#/settings']) {
    await page.goto('./' + h);
    await page.waitForTimeout(300);
    const [sw, w] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    expect(sw, h + ' overflows').toBeLessThanOrEqual(w + 1);
  }
  await page.goto('./#/lists');
  await expect(page.locator('#l-new')).toBeVisible();
  await expect(page.getByText('Export CSV')).toBeVisible();
  await page.goto('./#/deals');
  await expect(page.locator('#d-days')).toBeVisible();
});

test('keyboard: / focuses search, Enter on a phone card opens it', async ({page}, ti) => {
  await page.goto('./#/');
  await expect(page.locator('#statcards a.card').first()).toBeVisible();
  await page.keyboard.press('/');
  await expect(page.locator('#q')).toBeFocused();
  if (isPhone(ti)) {
    await page.goto('./#/search?q=sparrow');
    await page.locator('#cards .pcard').first().focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#drawer')).toBeVisible();
  }
});

test('works offline after the first visit', async ({page, context}, ti) => {
  test.skip(isPhone(ti), 'one viewport is enough');
  await page.goto('./');
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, {timeout: 20000});
  await page.waitForFunction(async () => (await (await caches.open((await caches.keys())[0])).keys()).length > 20);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#statcards a.card').first()).toBeVisible();
  await page.goto('./#/search?q=glock');
  await expect(page.locator('#rcount')).toHaveText(/Results: [1-9]/);
  await context.setOffline(false);
});

test('still works when the browser blocks storage (private mode, strict cookies)', async ({browser}) => {
  const ctx = await browser.newContext({serviceWorkers: 'block'});
  await ctx.addInitScript(() => { for (const n of ['localStorage', 'sessionStorage']) Object.defineProperty(window, n, {get() { throw new DOMException('blocked', 'SecurityError'); }}); });
  const page = await ctx.newPage(), errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  await page.goto('./#/search?cat=ammo');
  await expect(page.locator('#rcount')).toHaveText(/Results: 182/);
  expect(errs).toEqual([]);
  await ctx.close();
});

test('a failed catalog download shows a clear message and a Reload button', async ({browser}) => {
  const ctx = await browser.newContext({serviceWorkers: 'block'});
  await ctx.route('**/data/core.json', r => r.fulfill({status: 404, body: 'nope'}));
  const page = await ctx.newPage();
  await page.goto('./');
  await expect(page.locator('#boot')).toContainText("The demo catalog didn't load");
  await expect(page.locator('#boot button', {hasText: 'Reload'})).toBeVisible();
  await ctx.close();
});

test('Escape closes the Saved menu and returns focus to its button', async ({page}) => {
  await page.goto('./#/search?cat=handgun');
  await count(page);
  await page.click('#savedbtn');
  await expect(page.locator('#savedmenu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#savedmenu')).toBeHidden();
  await expect(page.locator('#savedbtn')).toBeFocused();
  await expect(page.locator('#savedbtn')).toHaveAttribute('aria-expanded', 'false');
});
