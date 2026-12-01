import assert from 'node:assert/strict';
import test from 'node:test';
import { LOCALES, localeCookie, parseLocale, translator } from '../src/lib/i18n';
import { en, ko, type MessageKey } from '../src/lib/i18n/messages';
import { libraryDescription, pageMetadata } from '../src/lib/site-metadata';

test('unknown or missing languages fall back to Korean', () => {
  assert.equal(parseLocale('en'), 'en');
  assert.equal(parseLocale('ko'), 'ko');
  assert.equal(parseLocale('fr'), 'ko');
  assert.equal(parseLocale(undefined), 'ko');
  assert.equal(localeCookie('en'), 'orbis-locale=en; Path=/; Max-Age=31536000; SameSite=Lax');
});

test('every language fills every slot it is given', () => {
  const vars = { count: 2, date: 'D', title: 'T', author: 'A', name: 'N', index: 3, text: 'X', entries: 'E' };

  for (const locale of LOCALES) {
    const { t } = translator(locale);

    // SAFETY: Object.keys of the Korean dictionary returns exactly its own keys, which define MessageKey.
    for (const key of Object.keys(ko) as MessageKey[]) {
      const text = t(key, vars);

      // The separator between a shelf number and the kind may be a plain space.
      if (key !== 'book.numberSeparator') assert.ok(text.trim(), `${locale} ${key} is empty`);

      assert.doesNotMatch(text, /\{\w+\}/, `${locale} ${key} leaves a slot`);
    }
  }

  assert.deepEqual(Object.keys(en).sort(), Object.keys(ko).sort());
});

test('Public text uses no middle dots in either language', () => {
  for (const [key, text] of [...Object.entries(ko), ...Object.entries(en)]) assert.doesNotMatch(text, /·/, key);
});

test('Counts keep their unit and dates name what they date', () => {
  assert.equal(translator('en').t('wiki.count', { count: 1 }), '1 entry');
  assert.equal(translator('en').t('wiki.count', { count: 3 }), '3 entries');
  assert.equal(translator('ko').t('library.count', { count: 5 }), '5편');
  assert.equal(translator('ko').t('home.count', { count: 5 }), '수록 작품 5편');
  assert.equal(translator('en').t('home.count', { count: 1 }), '1 work');
  assert.equal(translator('en').t('home.count', { count: 5 }), '5 works');
  assert.equal(translator('ko').t('book.published', { date: '2026. 12. 1.' }), '2026. 12. 1. 공개');
  assert.equal(translator('en').t('book.published', { date: 'Dec 1, 2026' }), 'Published Dec 1, 2026');
});

test('Korean dates keep the form the pages used before', () => {
  const at = '2026-12-01T03:00:00Z';
  assert.equal(translator('ko').date(at), new Date(at).toLocaleDateString('ko-KR'));
  assert.match(translator('en').date(at), /^(Nov 30|Dec 1), 2026$/);
});

test('metadata follows the language', () => {
  assert.equal(libraryDescription([], 'Ann', 'en'), 'Ann’s library.');
  assert.equal(libraryDescription([], '', 'en'), 'A library of fiction and its lore.');
  // SAFETY: pageMetadata always sets an openGraph object for a page without an article.
  const og = pageMetadata({ description: 'd', path: '/', locale: 'en' }).openGraph as { locale?: string };
  assert.equal(og.locale, 'en_US');
});
