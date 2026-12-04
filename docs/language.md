# 화면 언어

공개 화면(홈·서재·독서·설정집·자기소개·데이터 이용 안내)의 문구를 한국어나 영어로 본다. 2026-12-01에 공개 화면부터 만들었고 집필실은 아직 한국어만이다.

## 고르는 곳

- 공개 화면 헤더의 테마 버튼 › **화면** 팝오버 맨 위 **한국어 · English**.
- 설정 › 화면 › **언어**(한국어 · English). **기본값으로**를 누르면 한국어로 돌아간다.

두 곳은 같은 값이다. 고르면 바로 바뀌고 팝오버는 열린 채 남는다.

## 정해진 동작

| 항목 | 동작 |
|---|---|
| 기본값 | 한국어. 첫 방문은 브라우저 언어와 상관없이 한국어다. |
| 저장 | 기기 쿠키 `orbis-locale`(`ko`·`en`, 1년, `Path=/`, `SameSite=Lax`). 계정·백업 ZIP·공개 판본에 들어가지 않는다. 알 수 없는 값은 한국어로 읽는다. |
| 주소 | 그대로다. `/en/` 같은 경로를 만들지 않는다. |
| 서버 렌더 | 루트 레이아웃이 쿠키를 읽어 `<html lang>`과 첫 화면 문구·메타데이터(제목, 설명, `og:locale` `ko_KR`/`en_US`)를 그 언어로 만든다. 고를 때는 쿠키를 쓰고 `router.refresh()`로 서버 부분을 다시 그린다. |
| 영어 문구 | 번역체가 아닌 영어 사이트 말투로 쓰고 가운뎃점(·)을 쓰지 않는다. 정보 배치는 한국어와 같다(홈 제목 아래 **N works**, 서재 **Works (N)**, 날짜는 작품마다 **Published 날짜**). 탭 제목은 `Library | Orbis Tertius`(한국어도 `서재 | Orbis Tertius`). 설정집은 **Lore**. [디자인 가이드 7절](design-guide.md#7-문구) |
| 날짜·숫자 | 한국어는 `2026. 12. 1.`, 영어는 `Dec 1, 2026`. 서버(UTC)와 브라우저 시간대 차이에 따른 Hydration 불일치를 막으려 날짜·저작권 연도 모두 한국 시간(`Asia/Seoul`)으로 고정한다(2026-12-04). 영어 개수는 단수·복수를 맞춘다(1 work, 2 works). |
| 번역하지 않는 것 | 원고, 작품 제목·부제·소개, 설정 문서와 분류 이름, 작가 소개, 저작권 고지, `/about` 제목 **Who I Am**. |
| 집필실 | `/studio` 아래는 고른 언어와 상관없이 한국어로 보이고 `lang="ko"`다. 설정의 언어 줄만 고른 값을 보여준다. |
| 데이터 이용 안내 | 영어판은 한국어 안내를 옮긴 것이며 맨 위에 한국어판이 우선한다고 적었다. 한국어판을 고치면 영어판도 함께 고친다. |

검색 엔진은 쿠키 없이 읽으므로 색인되는 것은 한국어판이다.

## 구현

- 사전: [`src/lib/i18n/messages.ts`](../src/lib/i18n/messages.ts). 한국어 `ko`가 원본이고 `en`은 `Record<MessageKey,string>`이라 키가 빠지면 타입 검사가 실패한다. 문구는 `{이름}` 자리를 쓰고, 영어의 개수가 1일 때 문구는 `enSingular`에 따로 둔다. 색 계열 영어 이름 `paletteNamesEn`, 원고 글꼴 영어 이름 `fontNamesEn`.
- 도우미: [`src/lib/i18n/index.ts`](../src/lib/i18n/index.ts)의 `translator(locale)`가 `t`·`date`·`number`를 준다. 서버 컴포넌트와 메타데이터는 [`src/lib/i18n/server.ts`](../src/lib/i18n/server.ts)의 `requestTranslator()`, 클라이언트는 [`locale-provider.tsx`](../src/components/locale-provider.tsx)의 `useTranslator()`·`useLocaleChoice()`.
- 공개 페이지는 원래 요청마다 그렸고(`force-dynamic`), 루트 레이아웃이 쿠키를 읽어 데이터 이용 안내·집필실도 요청마다 그린다.
- 데이터 이용 안내 영어판: [`src/app/privacy/notice-en.tsx`](../src/app/privacy/notice-en.tsx).

## 다음 단계

집필실 문구(약 3,000곳)를 같은 사전 구조로 옮긴다. 그때 `locale-provider.tsx`의 `/studio` 한국어 고정을 없앤다.

## 검증

[화면 언어 브라우저 검사](../tests/browser/locale-switch.mjs)는 기기 내 미리보기(`pnpm dev`, Supabase 변수 없음)에서 `pnpm exec tsx tests/browser/locale-switch.mjs`로 실행한다. 단위 검사는 [`tests/i18n.test.ts`](../tests/i18n.test.ts). 결과는 [검증 기록](../VERIFICATION.md)에 적는다.
