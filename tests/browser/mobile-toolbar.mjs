// Local preview only (dev server without Supabase variables): the studio editor toolbar's 더 보기 on a phone.
// At 360px one row holds 실행 취소·굵게·기울임·문단 스타일·각주 and the count/AI end; 더 보기 adds the other tools on rows below,
// they act on the selected text, and the first row stays where it was. Wide screens never show the toggle.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);

const { chromium } = require(process.env.KOSMOS_PLAYWRIGHT_MODULE || 'playwright-core');

const base = process.env.KOSMOS_TEST_BASE_URL || 'http://localhost:3210';

const output = resolve(process.env.KOSMOS_BROWSER_OUTPUT || 'test-results/mobile-toolbar');

await mkdir(output, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.KOSMOS_CHROMIUM_PATH || undefined, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });

const errors = [];

const keep = ['실행 취소', '굵게', '기울임', '문단 스타일', '각주 추가', '편집 도구 더 보기'];

async function openEditor(context) {
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${base}/studio`, { waitUntil: 'networkidle' });
    await page.locator('button, a, [role=button]', { hasText: '01. 귀환' }).first().click();
    await page.locator('.editor-toolbar').waitFor();

    return page;
}

// Visible direct controls of the toolbar (the end group counted as one), in screen order.
const visible = page => page.locator('.editor-toolbar').evaluate(bar => [...bar.children].flatMap(el => {
    const b = el.getBoundingClientRect();

    return b.width ? [{ name: el.classList.contains('toolbar-end') ? 'end' : el.getAttribute('aria-label') || el.className, x: Math.round(b.left), y: Math.round(b.top), right: b.right, width: b.width, height: b.height }] : [];
}).sort((a, b) => a.y - b.y || a.x - b.x));

const overflow = page => page.locator('.editor-toolbar').evaluate(bar => bar.scrollWidth - bar.clientWidth);

// Select the first three characters of the first body paragraph that has text.
async function selectWord(page) {
    await page.evaluate(() => {
        const p = [...document.querySelectorAll('.manuscript p')].find(el => el.textContent.trim().length > 3), text = document.createTreeWalker(p, NodeFilter.SHOW_TEXT).nextNode();
        const range = document.createRange();
        range.setStart(text, 0);
        range.setEnd(text, 3);
        p.closest('.manuscript').focus();
        getSelection().removeAllRanges();
        getSelection().addRange(range);
    });
    await page.waitForTimeout(100);
}

const marked = (page, tag) => page.evaluate(tag => !!document.querySelector(`.manuscript p ${tag}`), tag);

try {
    const phone = await browser.newContext({ viewport: { width: 360, height: 760 }, isMobile: true, hasTouch: true });
    const page = await openEditor(phone);
    const closed = await visible(page);
    assert.deepEqual(closed.map(c => c.name), [...keep, 'end'], 'one row: the most used tools, then count and AI');
    assert.equal(new Set(closed.map(c => c.y)).size, 1, 'collapsed toolbar is a single row');
    assert.ok(closed.every(c => c.right <= 360 && c.width >= 24 && c.height >= 24), 'every control fits on screen at 24px or more');
    assert.equal(await overflow(page), 0, 'no side scroll');
    assert.equal(await page.locator('.toolbar-scroll').count(), 0, 'no scroll arrows');
    assert.equal(await page.getByRole('button', { name: '밑줄', exact: true }).isVisible(), false, 'underline waits behind 더 보기');
    await page.locator('.editor-shell').screenshot({ path: `${output}/closed-360.png` });

    await selectWord(page);
    await page.getByRole('button', { name: '굵게', exact: true }).tap();
    assert.equal(await marked(page, 'strong'), true, '굵게 bolds the selected text');
    await page.getByRole('button', { name: '실행 취소', exact: true }).tap();
    assert.equal(await marked(page, 'strong'), false, '실행 취소 removes it again');

    await page.getByRole('button', { name: '편집 도구 더 보기' }).tap();
    assert.equal(await page.getByRole('button', { name: '편집 도구 접기' }).getAttribute('aria-expanded'), 'true');
    const open = await visible(page);
    const firstRow = open.filter(c => c.y === open[0].y).map(c => c.name);
    assert.deepEqual(firstRow, [...keep.slice(0, -1), '편집 도구 접기', 'end'], 'the first row stays as it was');
    // The end group may change width (a selection count), so compare the tools only.
    assert.deepEqual(open.slice(0, keep.length).map(c => c.x), closed.slice(0, keep.length).map(c => c.x), 'first-row tools do not move');
    assert.ok(open.length > closed.length + 10, 'the other tools are shown');
    assert.ok(open.every(c => c.right <= 360 && c.width >= 24 && c.height >= 24), 'opened tools wrap inside the screen at 24px or more');
    assert.equal(await overflow(page), 0, 'opened toolbar has no side scroll');
    await page.screenshot({ path: `${output}/open-360.png` });

    await selectWord(page);
    await page.getByRole('button', { name: '밑줄', exact: true }).tap();
    assert.equal(await marked(page, 'u'), true, '밑줄 from the opened rows underlines the selected text');
    assert.equal(await page.getByRole('button', { name: '편집 도구 접기' }).isVisible(), true, 'the rows stay open after using a tool');
    await page.getByRole('button', { name: '줄과 문단 간격' }).tap();
    await page.getByRole('dialog', { name: '줄과 문단 간격' }).waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: '편집 도구 접기' }).tap();
    assert.deepEqual((await visible(page)).map(c => c.name), [...keep, 'end'], 'folding returns to one row');
    await phone.close();

    const wide = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const desk = await openEditor(wide);
    assert.equal(await desk.getByRole('button', { name: '편집 도구 더 보기' }).isVisible(), false, 'no toggle on a wide screen');
    assert.equal(await desk.getByRole('button', { name: '밑줄', exact: true }).isVisible(), true, 'every tool shows on a wide screen');
    await wide.close();

    assert.deepEqual(errors, []);
    console.log('mobile-toolbar: ok');
} finally {
    await browser.close();
}
