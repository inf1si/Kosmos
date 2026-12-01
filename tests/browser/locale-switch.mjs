// Local preview only (dev server without Supabase variables): choosing the interface language.
// The public header popover and Settings › 화면 › 언어 save the device cookie `orbis-locale`; public pages then render in that language
// on the server and after a reload, with English dates, while the studio stays Korean. Korean pages keep their earlier date form.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);

const { chromium } = require(process.env.KOSMOS_PLAYWRIGHT_MODULE || 'playwright-core');

const base = process.env.KOSMOS_TEST_BASE_URL || 'http://localhost:3210';

const output = resolve(process.env.KOSMOS_BROWSER_OUTPUT || 'test-results/locale-switch');

const work = '20000000-0000-4000-8000-000000000001';

await mkdir(output, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.KOSMOS_CHROMIUM_PATH || undefined, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });

const errors = [];

const lang = page => page.evaluate(() => document.documentElement.lang);

const saved = async context => (await context.cookies()).find(cookie => cookie.name === 'orbis-locale')?.value;

try {
    for (const width of [1280, 360]) {
        const context = await browser.newContext({ viewport: { width, height: 900 } });
        const page = await context.newPage();
        page.setDefaultNavigationTimeout(120000);
        page.on('pageerror', error => errors.push(error.message));

        await page.goto(`${base}/library`, { waitUntil: 'networkidle' });
        await page.getByRole('heading', { name: '수록 작품' }).waitFor();
        assert.equal(await lang(page), 'ko', 'Korean by default');
        assert.equal(await page.locator('.library-heading small').count(), 0, 'the date sits on each work, not in the heading');
        assert.equal(await page.locator('.library-heading span').textContent(), '1', 'the count beside 수록 작품 is a bare number');
        const koreanDate = (await page.locator('.book-actions > span').first().textContent()).replace(/ 공개$/, '');
        assert.match(koreanDate, /^\d{4}\. \d{1,2}\. \d{1,2}\.$/, 'Korean date form unchanged');
        assert.ok(await page.locator('.book-actions > span').first().isVisible(), `${width}: each work shows its date`);

        // Header popover: language first, then the colour families, under one 화면 title.
        await page.getByRole('button', { name: /^테마 · / }).click();
        const popover = page.locator('.palette-popover');
        assert.equal(await popover.locator('.popover-title').textContent(), '화면');
        const languages = popover.getByRole('group', { name: '언어' });
        assert.equal(await languages.getByRole('button', { name: '한국어' }).getAttribute('aria-pressed'), 'true');
        assert.ok(await popover.evaluate(p => p.querySelector('.language-picker').getBoundingClientRect().bottom <= p.getBoundingClientRect().bottom), 'language row is visible without scrolling');
        await languages.getByRole('button', { name: 'English' }).click();
        await page.getByRole('heading', { name: 'Works' }).waitFor();
        assert.equal(await lang(page), 'en');
        assert.equal(await saved(context), 'en', 'cookie saved');
        assert.equal(await popover.getByRole('group', { name: 'Language' }).getByRole('button', { name: 'English' }).getAttribute('aria-pressed'), 'true', 'popover stays open on the new language');
        assert.ok(await popover.getByRole('button', { name: 'Violet theme' }).isVisible(), 'colour families named in English');
        assert.equal(await popover.evaluate(p => [...p.querySelectorAll('button')].filter(b => b.scrollWidth > b.clientWidth + 1).length), 0, 'no clipped English names');
        await page.screenshot({ path: `${output}/library-popover-en-${width}.png` });
        await page.keyboard.press('Escape');

        // Server-rendered after a reload, with English dates and counts.
        await page.reload({ waitUntil: 'networkidle' });
        await page.getByRole('heading', { name: 'Works' }).waitFor();
        assert.equal(await page.locator('.library-heading span').textContent(), '1', 'the count beside Works is a bare number');
        assert.match(await page.locator('.book-actions > span').first().textContent(), /^Published [A-Z][a-z]{2} \d{1,2}, \d{4}$/);
        assert.equal(await page.title(), 'Library | Orbis Tertius');
        assert.doesNotMatch(await page.locator('body').innerText(), /·/, 'no middle dots in English text');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, `${width}: library has no horizontal scroll`);

        await page.goto(`${base}/read/${work}`, { waitUntil: 'networkidle' });
        await page.getByRole('button', { name: 'Reading settings' }).click();
        await page.getByText('Page width').waitFor();
        assert.match(await page.locator('.reading-font [role=combobox]').textContent(), /Gowun Batang/, 'typeface named in English');
        await page.keyboard.press('Escape');
        assert.ok(await page.getByText('End of the published text.').isVisible());
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, `${width}: reader has no horizontal scroll`);

        await page.goto(`${base}/wiki/${work}`, { waitUntil: 'networkidle' });
        assert.ok(await page.getByText('Appears in').isVisible());
        await page.goto(`${base}/privacy`, { waitUntil: 'networkidle' });
        assert.equal((await page.getByRole('heading', { level: 1 }).textContent()).replace(/\s+/g, ' '), 'Privacy and Data Use');
        assert.equal(await page.locator('meta[property="og:locale"]').getAttribute('content'), 'en_US');

        // The studio stays Korean; Settings › 화면 › 언어 shows and changes the same choice.
        await page.goto(`${base}/studio`, { waitUntil: 'networkidle' });
        await page.locator('.studio').waitFor({ timeout: 120000 });
        assert.equal(await lang(page), 'ko', 'studio stays Korean');
        await page.evaluate(() => window.dispatchEvent(new CustomEvent('studio-modal', { detail: 'settings:display' })));
        const row = page.getByRole('group', { name: '언어', exact: true });
        await row.waitFor();
        assert.equal(await row.getByRole('button', { name: 'English' }).getAttribute('aria-pressed'), 'true');
        await row.getByRole('button', { name: '한국어' }).click();
        await page.waitForFunction(() => document.cookie.includes('orbis-locale=ko'));
        assert.equal(await row.getByRole('button', { name: '한국어' }).getAttribute('aria-pressed'), 'true');
        await page.screenshot({ path: `${output}/settings-language-${width}.png` });

        await page.goto(`${base}/library`, { waitUntil: 'networkidle' });
        await page.getByRole('heading', { name: '수록 작품' }).waitFor();
        assert.equal(await lang(page), 'ko', 'back to Korean');
        await context.close();
    }

    assert.deepEqual(errors, [], 'no page errors');
    console.log('locale switch: ok');
} finally {
    await browser.close();
}
