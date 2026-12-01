// Local preview only (dev server without Supabase variables): settings › 화면 › 색 계열 sample cards.
// Every family has a card named exactly by its family name with that family's icon, a click switches the palette,
// and each card's sample shows its own family's tokens whatever the current family is.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);

const { chromium } = require(process.env.KOSMOS_PLAYWRIGHT_MODULE || 'playwright-core');

const base = process.env.KOSMOS_TEST_BASE_URL || 'http://localhost:3210';

const output = resolve(process.env.KOSMOS_BROWSER_OUTPUT || 'test-results/palette-cards');

await mkdir(output, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.KOSMOS_CHROMIUM_PATH || undefined, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });

const errors = [];

const tokens = ['--pub-paper', '--pub-line', '--pub-ink', '--pub-brand', '--pub-link', '--pub-title', '--pub-title-weight'];

try {
    for (const width of [1280, 360]) {
        const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
        const page = await context.newPage();
        page.on('pageerror', error => errors.push(error.message));
        await page.goto(`${base}/studio`, { waitUntil: 'networkidle' });
        await page.locator('.studio-tools').getByRole('button', { name: '설정', exact: true }).click();
        const dialog = page.getByRole('dialog', { name: '설정' });
        await dialog.waitFor();

        if (width < 1280)
            await page.setViewportSize({ width, height: 760 });

        const group = dialog.getByRole('group', { name: '색 계열', exact: true });
        const cards = await group.getByRole('button').evaluateAll(list => list.map(button => ({ name: button.textContent.replace('가', '').trim(), icon: !!button.querySelector('.palette-name svg, .palette-name .palette-swatch'), palette: button.querySelector('.palette-sample')?.dataset.palette, width: button.getBoundingClientRect().width, height: button.getBoundingClientRect().height })));
        assert.equal(cards.length, 27, 'one card per family');
        assert.ok(cards.every(card => card.icon), 'every card shows its family icon');
        assert.ok(cards.every(card => card.width >= 44 && card.height >= 44), `${width}: cards are large touch targets`);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, `${width}: no horizontal scroll`);

        // The accessible name stays the bare family name, as the palette tests address it.
        await group.getByRole('button', { name: '카세트', exact: true }).click();
        assert.equal(await page.evaluate(() => document.documentElement.dataset.palette), 'cassette');
        assert.equal(await group.getByRole('button', { name: '카세트', exact: true }).getAttribute('aria-pressed'), 'true');
        await dialog.screenshot({ path: `${output}/cards-cassette-${width}.png` });

        // Samples do not depend on the current family: compare each sample with that family rendered at the root.
        const mismatch = await page.evaluate(tokens => {
            const read = el => { const cs = getComputedStyle(el);

 return tokens.map(key => cs.getPropertyValue(key).trim()).join('|'); };

            const root = document.documentElement, bad = [];
            const probe = document.createElement('span');
            document.body.append(probe);
            const samples = [...document.querySelectorAll('.palette-grid .palette-sample')].map(el => [el.dataset.palette, el.dataset.theme, read(el)]);

            for (const [palette, theme, shown] of samples) {
                const before = [root.dataset.palette, root.dataset.theme];
                root.dataset.palette = palette; root.dataset.theme = theme;

                if (read(probe) !== shown) bad.push(palette);
                [root.dataset.palette, root.dataset.theme] = before;
            }

            probe.remove();

            return bad;
        }, tokens);

        assert.deepEqual(mismatch, [], 'samples match their family');
        await group.getByRole('button', { name: '보라', exact: true }).click();
        await context.close();
    }

    assert.deepEqual(errors, []);
    console.log('palette-cards: ok');
} finally {
    await browser.close();
}
