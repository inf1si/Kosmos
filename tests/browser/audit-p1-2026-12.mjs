// Local preview only (dev server without Supabase variables): regression checks for the 2026-12-01 design audit P1 findings.
// 1. A work whose publication has no public settings shows no 설정집 link in the library or the reader.
// 2. At 360px the studio tab strip shows inactive tabs as icons (no cut label), tabs switch by tap,
//    formatting tools come before the font controls, and visible controls are at least 24px (WCAG 2.5.8).
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { seedWorkspace } from '../../src/lib/seed.ts';

const require = createRequire(import.meta.url);

const { chromium } = require(process.env.KOSMOS_PLAYWRIGHT_MODULE || 'playwright-core');

const base = process.env.KOSMOS_TEST_BASE_URL || 'http://localhost:3210';

const output = resolve(process.env.KOSMOS_BROWSER_OUTPUT || 'test-results/audit-p1-2026-12');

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

// Seed: the first work keeps its public settings, a copy of it has none.
const data = seedWorkspace(), first = data.works[0];

const empty = structuredClone(first), emptyId = '20000000-0000-4000-8000-00000000000e';

empty.id = emptyId;

 empty.title = '설정 없는 작품';

const emptyPub = empty.publications.find(p => p.id === empty.activePublicationId);

emptyPub.id = '80000000-0000-4000-8000-00000000000e';

 emptyPub.workId = emptyId;

 emptyPub.title = '설정 없는 작품';

 emptyPub.wiki = [];

 emptyPub.libraryPosition = 2;

empty.activePublicationId = emptyPub.id;

data.works.push(empty);

assert.ok(first.publications.find(p => p.id === first.activePublicationId).wiki.length > 0, 'seed work should have public settings');

try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${base}/library`, { waitUntil: 'networkidle' });
    await page.locator('.book-list').waitFor();
    await storeWorkspace(page, data);
    await page.reload({ waitUntil: 'networkidle' });
    const entries = await page.locator('.book-entry').evaluateAll(list => list.map(entry => ({ id: entry.id, wiki: !!entry.querySelector('.book-wiki') })));
    assert.deepEqual(entries.find(e => e.id === `library-work-${first.id}`)?.wiki, true, 'work with settings keeps its 설정집 link');
    assert.deepEqual(entries.find(e => e.id === `library-work-${emptyId}`)?.wiki, false, 'work without settings has no 설정집 link');

    await page.goto(`${base}/read/${emptyId}`, { waitUntil: 'domcontentloaded' });
    await page.locator('.reading-end').waitFor();
    assert.equal(await page.locator('.public-header a', { hasText: '설정집' }).count(), 0, 'reader header has no 설정집 link');
    assert.equal(await page.locator('.reading-end a', { hasText: '설정집' }).count(), 0, 'reader end has no 설정집 link');
    await page.goto(`${base}/read/${first.id}`, { waitUntil: 'domcontentloaded' });
    await page.locator('.reading-end').waitFor();
    assert.equal(await page.locator('.public-header a', { hasText: '설정집' }).count(), 1, 'reader header keeps 설정집 when there are settings');
    await context.close();

    const phone = await browser.newContext({ viewport: { width: 360, height: 760 }, isMobile: true, hasTouch: true });
    const studio = await phone.newPage();
    studio.on('pageerror', error => errors.push(error.message));
    await studio.goto(`${base}/studio`, { waitUntil: 'networkidle' });
    await studio.locator('button, a, [role=button]', { hasText: '01. 귀환' }).first().click();
    await studio.locator('.editor-toolbar').waitFor();
    await studio.screenshot({ path: `${output}/studio-editor-360.png` });

    const tabs = () => studio.locator('[role=tab]').evaluateAll(list => list.map(tab => ({ title: tab.textContent, selected: tab.getAttribute('aria-selected') === 'true', color: getComputedStyle(tab).color, width: tab.getBoundingClientRect().width, height: tab.getBoundingClientRect().height })));
    let state = await tabs();
    const inactive = state.find(tab => !tab.selected);
    assert.ok(inactive, 'an inactive tab exists');
    assert.equal(inactive.color, 'rgba(0, 0, 0, 0)', 'inactive tab label is hidden, only its icon shows');
    assert.ok(state.every(tab => tab.height >= 24 && tab.width >= 24), 'tabs are at least 24px');
    await studio.locator('.doc-tab:not(.active)').first().tap();
    state = await tabs();
    assert.equal(state.find(tab => tab.selected)?.title, inactive.title, 'tapping an icon tab selects it');
    await studio.locator('.doc-tab:not(.active)').first().tap();

    // Since 2026-12 the font controls sit behind 더 보기 on a phone; open it to compare the order.
    await studio.getByRole('button', { name: '편집 도구 더 보기' }).tap();

    const order = await studio.locator('.editor-toolbar').evaluate(bar => {
        // Reading order: row first, then position in the row.
        const x = el => { const b = el.getBoundingClientRect();

            return b.top * 10000 + b.left; };

        return { bold: x(bar.querySelector('[aria-label="굵게"]')), font: x(bar.querySelector('.toolbar-type')) };
    });

    assert.ok(order.bold < order.font, 'formatting tools come before the font controls on a phone');

    const small = await studio.evaluate(() => [...document.querySelectorAll('.panel-tabs button, .editor-toolbar button, .editor-toolbar [role=button]')].flatMap(el => {
        const b = el.getBoundingClientRect();

        if (!b.width || b.right < 0 || b.left > innerWidth) return [];

        return b.width < 24 || b.height < 24 ? [`${el.getAttribute('aria-label') || el.textContent} ${Math.round(b.width)}x${Math.round(b.height)}`] : [];
    }));

    assert.deepEqual(small, [], 'tab bar and toolbar controls are at least 24px');
    await phone.close();

    assert.deepEqual(errors, []);
    console.log('audit-p1-2026-12: ok');
} finally {
    await browser.close();
}
