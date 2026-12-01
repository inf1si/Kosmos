// Local preview only (dev server without Supabase variables): the home page shelf facts and latest work, and one public header.
// Home shows the shelf count under the title ("수록 작품 N") and the most recently published work, which carries its own date; an empty shelf shows neither.
// Home, about, privacy and the library share the same .public-header, and the home footer links 자기소개.
// In English the count moves into the library link and the date stays on the latest work.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { seedWorkspace } from '../../src/lib/seed.ts';

const require = createRequire(import.meta.url);

const { chromium } = require(process.env.KOSMOS_PLAYWRIGHT_MODULE || 'playwright-core');

const base = process.env.KOSMOS_TEST_BASE_URL || 'http://localhost:3210';

const output = resolve(process.env.KOSMOS_BROWSER_OUTPUT || 'test-results/home-shelf');

await mkdir(output, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.KOSMOS_CHROMIUM_PATH || undefined, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });

const errors = [];

async function storeWorkspace(page, data) {
    await page.evaluate(async data => {
        await new Promise((resolve, reject) => {
            const request = indexedDB.open('orbit-novel-studio-v1');
            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                const db = request.result, tx = db.transaction('workspaces', 'readwrite');
                tx.objectStore('workspaces').put({ namespace: 'preview', data, localVersion: 1, cloudVersion: 0, dirty: false, lastExportAt: null });
                tx.oncomplete = () => { db.close(); resolve(); };

                tx.onerror = () => reject(tx.error);
            };
        });
    }, data);
}

// Two works: the older one first in library order, the newer one second, so "latest" is not just the first entry.
const data = seedWorkspace(), first = data.works[0];

const newer = structuredClone(first), newerId = '20000000-0000-4000-8000-0000000000a2';

newer.id = newerId;

newer.title = '나중에 공개한 작품';

const newerPub = newer.publications.find(p => p.id === newer.activePublicationId);

Object.assign(newerPub, { id: '80000000-0000-4000-8000-0000000000a2', workId: newerId, title: '나중에 공개한 작품', libraryPosition: 2, publishedAt: '2026-11-20T09:00:00.000Z' });

newer.activePublicationId = newerPub.id;

first.publications.find(p => p.id === first.activePublicationId).publishedAt = '2026-10-03T09:00:00.000Z';

data.works.push(newer);

try {
    for (const width of [1280, 360]) {
        const context = await browser.newContext({ viewport: { width, height: 900 } });
        const page = await context.newPage();
        page.on('pageerror', error => errors.push(error.message));
        await page.goto(`${base}/library`, { waitUntil: 'networkidle' });
        await page.locator('.book-list').waitFor();
        await storeWorkspace(page, data);
        await page.goto(`${base}/`, { waitUntil: 'networkidle' });

        // The count stays under the title on its own; the date sits on the latest work.
        const count = page.locator('.home-count');
        await count.waitFor();
        assert.equal(await count.textContent(), '수록 작품 2', 'the count of the whole shelf');
        assert.equal(await count.locator('strong').textContent(), '2');
        const date = await page.evaluate(() => new Date('2026-11-20T09:00:00.000Z').toLocaleDateString('ko-KR'));
        const recent = page.getByRole('region', { name: '최근 공개' });
        assert.equal(await recent.locator('.book-actions > span').textContent(), `${date} 공개`, 'the latest work carries its date');
        assert.ok(await recent.locator('.book-actions > span').isVisible(), `${width}: the date is visible`);
        assert.equal(await page.getByRole('link', { name: /^서재 둘러보기/ }).count(), 1);
        assert.equal(await recent.locator('.book-entry').count(), 1, 'one latest work');
        assert.equal(await recent.locator('.book-info h2').textContent(), '나중에 공개한 작품', 'the latest by date, not the first on the shelf');
        assert.equal(await recent.locator('.book-no').count(), 0, 'no shelf number on the home page');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, `${width}: no horizontal scroll`);
        await page.screenshot({ path: `${output}/home-${width}.png`, fullPage: true });

        // One header everywhere.
        const headers = {};

        for (const path of ['/', '/about', '/privacy', '/library']) {
            await page.goto(`${base}${path}`, { waitUntil: 'networkidle' });
            headers[path] = await page.locator('header').evaluateAll(list => list.map(h => ({ className: h.className, height: Math.round(h.getBoundingClientRect().height), width: Math.round(h.getBoundingClientRect().width) })));
        }

        for (const [path, list] of Object.entries(headers)) assert.deepEqual(list, headers['/library'], `${width}: ${path} uses the library header`);

        await page.goto(`${base}/`, { waitUntil: 'networkidle' });
        await page.getByRole('region', { name: '최근 공개' }).getByRole('link', { name: /작품 읽기/ }).click();
        await page.waitForURL(`**/read/${newerId}`);
        await page.goto(`${base}/`, { waitUntil: 'networkidle' });
        await page.locator('footer').getByRole('link', { name: '자기소개', exact: true }).click();
        await page.waitForURL('**/about');

        // English places the same facts the same way.
        await context.addCookies([{ name: 'orbis-locale', value: 'en', url: base }]);
        await page.goto(`${base}/`, { waitUntil: 'networkidle' });
        await page.getByRole('link', { name: /^Browse the library/ }).waitFor();
        assert.equal(await page.locator('.home-count').textContent(), 'Works 2', 'English: the count under the title');
        const recentEn = page.getByRole('region', { name: 'Recently published' });
        assert.equal(await recentEn.locator('.book-info h2').textContent(), '나중에 공개한 작품');
        const englishDate = await page.evaluate(() => new Date('2026-11-20T09:00:00.000Z').toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }));
        assert.equal(await recentEn.locator('.book-actions > span').textContent(), `Published ${englishDate}`);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, `${width}: English home has no horizontal scroll`);
        await page.screenshot({ path: `${output}/home-en-${width}.png`, fullPage: true });
        await context.clearCookies();

        // An empty shelf shows the title and links only.
        await storeWorkspace(page, { ...data, works: [] });
        await page.goto(`${base}/`, { waitUntil: 'networkidle' });
        await page.getByRole('link', { name: /서재 둘러보기/ }).waitFor();
        assert.equal(await page.locator('.home-count, .home-recent').count(), 0, 'empty shelf: no count, no latest work');
        await context.close();
    }

    assert.deepEqual(errors, []);
    console.log('home-shelf: ok');
} finally {
    await browser.close();
}
