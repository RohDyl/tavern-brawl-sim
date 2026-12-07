// Drive a rules-engine flow through the real UI: decline optional reactions, press the main button, until the table is free.
export async function drive(page, { prefer = null, max = 60 } = {}) {
  const seen = [];
  for (let i = 0; i < max; i++) {
    await page.waitForTimeout(110);
    const busy = await page.evaluate(() => window.__tb.busy);
    if (!busy) return seen;
    const bar = page.locator('.pbar');
    if (await bar.count()) {
      const title = (await bar.locator('h4').textContent()) || ''; seen.push(title);
      if (prefer) { const b = bar.locator('button.po', { hasText: prefer }); if (await b.count() && await b.first().isEnabled()) { await b.first().click(); continue; } }
      const no = bar.locator('button.po.ghost'); if (await no.count()) { await no.first().click(); continue; }
      await bar.locator('button.po:not([disabled])').first().click(); continue;
    }
    if (await page.locator('.modal.pick').count()) { const g = page.locator('.modal.pick button.ghost'); if (await g.count()) { await g.click(); continue; } await page.locator('.modal.pick .dc-card').first().click(); await page.locator('.modal.pick button.big').click(); continue; }
    const panel = page.locator('.step.attack');
    if (await panel.count()) {
      if (await panel.locator('.pick').count()) { await panel.locator('.die:not(.dim)').first().click(); continue; }
      const main = panel.locator('button.po.main'); if (await main.count()) { seen.push('attack:' + ((await main.first().textContent()) || '')); await main.first().click(); continue; }
      const ghost = panel.locator('button.po.ghost'); if (await ghost.count()) { await ghost.first().click(); continue; }
    }
  }
  return seen;
}
