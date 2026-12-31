# 구현 검증

## 2026-12-14 — 노트 이동 손잡이

- 기준 `main 97d58fa`. 수정 전 수집함에서 드래그가 잠긴 노트에 마우스를 올리면 손잡이가 보였다. [노트 검색 브라우저 검사](tests/browser/notes-search.mjs)에 수집함·아이스박스의 손잡이 숨김, 제목 정렬, 전체 보기 복귀를 추가했다.
- 로컬 Chromium에서 합성 계정·노트와 모의 Google Fonts 응답으로 확인했다. 1280px과 360px에서 54개 테마 조합을 검사해 전체 보기의 손잡이와 필터 적용 시 제목 위치가 유지됨을 확인했다. 두 폭 모두 수집함에서 우클릭으로 **이동과 순서 변경**을 열고 Esc로 닫았다. 운영 계정은 사용하지 않았다.

## 2026-12-13 — 백업 복원 중 다른 탭 편집 보호

- 기준 main `6d340ea` (PR #160 병합 뒤).
- **합성 Supabase Chromium 브라우저 회귀 검사 ([`tests/browser/studio-integrity.mjs`](tests/browser/studio-integrity.mjs)) 11/11 통과** (`Google Chrome`, 합성 `NEXT_PUBLIC_SUPABASE_URL` 빌드, 로컬 서버 포트 3224):
  - 신규 `backup-tab-race`: 기존 로컬 복구 이력 50개(가장 오래된 이력 포함)를 채운 상태에서 ① A 탭의 `readBackup(file)` 중 B 탭에서 새 노트를 작성·저장하면 A 탭이 복원을 중단하고 B 탭 노트와 기존 이력 50개(가장 오래된 이력 포함)를 모두 보존함, ② 첨부 확인 중 B 탭에서 새 노트를 작성·저장해도 동일하게 복원 중단·노트 및 기존 이력 50개 보존함, ③ 이어서 복원을 다시 실행하면 구형 백업 원고와 두 새 노트가 모두 보존되고 `백업 복원 전 원고`가 기록된 채 클라우드 동기화까지 완료됨, 페이지 오류 0건 확인.
  - 기존 10개 시나리오(`table`, `tabs`, `resolve`, `retry`, `fetch`, `cached`, `backup`, `publish`, `publish-refresh`, `image`) 모두 통과.
- **정적·단위·빌드 검사**: `pnpm test` 391/391 통과, `pnpm lint` (345개 파일·19개 규칙, 경고 0·오류 0), `pnpm typecheck` 통과, Google Fonts 모의 응답 프로덕션 빌드(`pnpm build`) 통과.
- **미확인**: 운영 Supabase·Vercel 환경, 실제 계정 두 탭 수동 조작, GitHub Actions CI.

## 2026-12-13 — 복원 전 병합 한도 검증 및 노트 복사 첨부 한도 안내

- 기준 main `139c85d` (PR #159 병합 뒤).
- **신규 회귀 테스트 ([`tests/studio-integrity.test.ts`](tests/studio-integrity.test.ts)) 4건**:
  - 구형 ZIP 첨부 1,999개 + 보존할 과거 노트 이미지 1개 → `prepareRestoredWorkspace` 및 `applyWorkspaceEdit` 2,000개 통과, `createBackupArchive`·`readBackup` 왕복 및 이미지 보존 확인.
  - 구형 ZIP 첨부 2,000개 + 보존할 과거 노트 이미지 1개 → `prepareRestoredWorkspace`가 저장 전에 한국어 오류(`2,001개`/`2,000개`)로 복원 중단 확인.
  - 직접 첨부 199개/200개 + 과거 노트 이미지 1개(및 전체 2,000개 한도 초과) → 200개까지 `prepareNoteCopy`·`prepareFolderWork` 통과, 201개·2,001개에서 수정 전 `ZodError` 노출(Red) → 수정 후 노트 제목과 개수를 담은 한국어 오류 반환(Green) 확인.
  - 본문에 동일 이미지 ID가 3번 등장해도 `prepareNoteCopy`·`prepareFolderWork`가 한 번만 계산·복사함 확인.
- **전체 정적·단위·빌드 검사**: `pnpm test` 391/391 통과, `pnpm lint` (345개 파일·19개 규칙, 경고 0·오류 0), `pnpm typecheck` 통과, Google Fonts 모의 응답 프로덕션 빌드(`pnpm build`) 통과.
- **미확인**: 운영 Supabase·Vercel 환경, 실제 브라우저의 전체 복원·이력 복원 화면, GitHub Actions CI.

## 2026-12-13 — AI 되돌리기 대화·아이스박스 보호 및 과거 노트 이미지 복사 보완

- 기준 main `bb06c2a` (PR #158 병합 뒤).
- **신규 회귀 테스트 ([`tests/studio-integrity.test.ts`](tests/studio-integrity.test.ts)) 4건 (Red → Green 확인)**:
  - AI가 새로 만든 노트에 `aiMessages` 추가 또는 `box: 'icebox'` 이동 후 `resolveAgentCommit`·`agentMergeRevert` 되돌리기 시 모두 `null` 반환 확인(수정 전 노트·대화 삭제 실패 → 수정 후 통과).
  - AI가 새로 만든 작품 문서에 `aiConversations` 메시지 추가 후 되돌리기 시 ZodError 대신 `null` 반환, 빈 대화 껍데기(`messages: []`)만 있을 때는 정상 되돌리기 및 스키마 통과 확인.
  - 원본 노트를 영구 삭제한 과거 타 노트 붙여넣기 이미지에 대해 `prepareNoteCopy`, `prepareFolderWork`, `preserveNotes` 모두 첨부 복사·메타 보존 및 `workspaceSchema.parse` 통과 확인.
  - `pasteNoteImages`에서 `view.posAtDOM`이 `RangeError`를 던지는 모의 `NotePasteView`에서도 `true`를 반환하고 ProseMirror 선택으로 폴백해 복제 ID로 삽입 확인.
- **전체 정적·단위·빌드 검사**: `pnpm test` 387/387 통과, `pnpm lint` (344개 파일·19개 규칙, 경고 0·오류 0), `pnpm typecheck` 통과, Google Fonts 모의 응답 프로덕션 빌드(`pnpm build`) 통과.
- **미확인**: 운영 Supabase·Vercel 환경, 실제 브라우저 수동 조작, GitHub Actions CI.

## 2026-12-13 — 집필실 저장과 게시 점검

- 기준은 PR #156과 #157을 포함한 main `df04ab7`이다. 로컬 Node 24와 Chromium, 합성 원고와 모의 Supabase 응답을 사용했다. 새 운영 백업, 실제 원고 수정, 운영 게시, DB 적용은 하지 않았다.
- [저장·노트 회귀 검사](tests/studio-integrity.test.ts)와 [PostgreSQL 검사](tests/internal-references.test.ts)를 포함한 `pnpm test` 383개 통과. PGlite에서 버전 누락·변경, 다른 문서 ID, 중복 ID, 이전 게시 함수 직접 호출을 거부했다. 기존 공개본은 보존하고 새 판본에서는 비공개 참조를 제거했다.
- [브라우저 회귀 검사](tests/browser/studio-integrity.mjs) 10개 통과. 표 안 체크리스트 편집과 새로고침, 새 탭의 원고 갱신, 충돌 선택 중 다른 탭의 새 글과 이력, 용량 거절 후 수정·재전송, 첫 조회 실패와 기기 사본 유무에 따른 복귀, 수동 백업 중단과 재시도, 게시 버전 변경과 열린 창의 내용 변경, 다른 노트의 이미지 붙여넣기를 확인했다. 이미지 붙여넣기 직후 커서 갱신 시점에 따라 삽입이 중단되는 경우를 고친 뒤 실행 취소·다시 실행, 새로고침, 템플릿, 원본 영구 삭제 후 이력 없는 ZIP 복원과 파일 바이트까지 확인했다.
- [기존 동기화 복구 검사](tests/browser/sync-recovery.mjs) 6개 통과. 응답을 잃은 저장은 같은 ID로 재시도했다. 브라우저 검사는 로컬 앱과 같은 Supabase 프로젝트 이름의 합성 로그인 키를 `KOSMOS_TEST_AUTH_STORAGE_KEY`에 지정하고 [Playwright 환경](docs/personal-notes.md)을 설정한 뒤 `pnpm exec tsx tests/browser/studio-integrity.mjs`로 실행한다.
- 기존 [작업공간](tests/browser/note-spaces.mjs)과 [전체 검색](tests/browser/notes-search.mjs) 검사에서 모듈 경로와 합성 로그인 키를 로컬 빌드에 맞춘 사본으로 빠른 검사를 실행했다. 1,280px와 360px에서 작업공간 16건과 검색 8건을 통과했다. 54개 테마 조합 전체는 실행하지 않았다.
- 타입 검사와 Anti Slop 린트, Next.js 프로덕션 빌드 통과. 빌드에는 CI와 같은 Google Fonts 모의 응답을 사용했다. 실제 글꼴 다운로드와 운영 서버 연결, 기기 간 실시간 전달은 검증 범위 밖이다.

## 2026-12-11 — 처음 적용되는 테마를 카세트로

- 기준 main `872e4fb` (PR #156 병합 뒤). 사용자: "디폴트 테마를 이미 있는 카세트퓨처리즘 테마로 바꾸는거 어떻냐고"
- 단위: [`tests/theme.test.ts`](tests/theme.test.ts)에서 저장값 없음·모르는 값·저장소 오류는 카세트, 저장한 `violet`은 보라로 남음을 머리 스크립트와 `preferredPalette` 양쪽에서 확인. `pnpm test` 377/377, `tsc --noEmit`, `oxlint .`(19개 규칙, 진단 0), `pnpm docs:check` 통과.
- 로컬 dev 서버(Supabase 없는 기기 내 미리보기) Chromium 검사: 저장값 없음 → `data-palette=cassette`, 헤더 버튼 이름 **테마: 카세트**, 팝오버 첫 버튼 **카세트** 눌림. `orbis-palette=violet` → 보라 유지, `cassette` → 카세트, `orange` → 카세트. 집필실 설정에서 잉크로 바꿔 둔 뒤 **기본값으로** → `data-palette`와 저장값 모두 `cassette`, 카세트 카드 눌림. 홈 라이트 1280px, 다크 1280·360px, 라이트 360px 화면을 눈으로 보았다.
- [`sidebar-resize.mjs`](tests/browser/sidebar-resize.mjs)의 보라 `--link` 고정값을 지금 계열의 토큰 값으로 바꿨다(실행은 하지 않음).
- **미확인**: Vercel 미리보기와 운영, Safari, 실제 휴대폰, CI.

## 2026-12-04 — 코드 리뷰 결함 수정

- 기준 main `c3c8ea3` (PR #155 병합 뒤).
- **신규 회귀 테스트 ([`tests/code-review-fixes.test.ts`](tests/code-review-fixes.test.ts)) 6건**:
  - 병합 적용(`resolveAgentCommit`) 직후 되돌리기에서 다른 문서 편집·첨부 메타 보존 확인.
  - PGlite 실제 SQL 마이그레이션 순차 적용: 기존 `20261008055311`에서 44메시지 AI 대화 노트 휴지통 저장 거절(Red) → 신규 `20261204120000` 적용 후 저장 통과 및 홀수 대화 거절 유지(Green), `agent_commit_workspace`의 `workspace_revisions` 50건 상한 정리와 반영 후 `agent_record_step` 거절 확인.
  - `editorExtensions` 각주·설정 링크 `parseDOM`/`toDOM`, `Superscript` `sup:not([data-note-id])` 제외, `uniqueFootnoteIdPlugin` 중복 ID 재발급 확인.
  - `AgentLanguageModel` 직렬화 하위 호환 + `runId`/`workflow` 보존, `publicAgentUrl` 숫자 시작 공개 도메인(`3m.com`, `11st.co.kr`) 허용 및 IP 차단, `agentRunRecord` 속성 변경 기록 확인.
  - HWP 5.0 2GiB `root.size` 거절, AI 모델 쿠키 300초 시계 오차 허용, 잘못된 UTF-8 `SyntaxError`, 4MiB 초과 백업 다운로드 사전 차단(`storage.read` 0회), 과거 100MiB 초과 리비전 첨부 정리 후 현재 원고 백업 성공, Google Drive `orderBy=modifiedTime desc` 확인.
- **전체 정적·단위·빌드 검사**: `pnpm lint` (341개 파일·19개 규칙, 경고 0·오류 0), `pnpm typecheck` 통과, `pnpm test` 377/377 통과 (신규 6건 + `tests/i18n.test.ts` `Asia/Seoul` 고정 시간대 확인 포함), `NEXT_FONT_GOOGLE_MOCKED_RESPONSES` 모의 글꼴 프로덕션 빌드(`pnpm build`) 통과.
- **로컬 Chrome 실제 브라우저 검증 (`ALLOW_LOCAL_PREVIEW=true pnpm exec next start`, Google Chrome 158)**:
  - 편집기 각주 추가·설정 링크 추가 → `Ctrl+A`·`Ctrl+C`·`Ctrl+V` 실제 클립보드 복사/붙여넣기 → 각주 4개 모두 `data-note-text` 보존 및 고유 `data-note-id` 발급, 설정 링크 `data-wiki-id` 유지, 새로고침 후 IndexedDB 영속 유지 및 붙여넣은 각주 팝오버 표시, 페이지 오류 0건 확인. (최초 검증에서 `@tiptap/extension-superscript`가 `<sup>`를 가로채던 추가 결함을 발견·수정 후 재검증 통과.)
  - [`tests/browser/locale-switch.mjs`](tests/browser/locale-switch.mjs) (1280·360px), [`tests/browser/home-shelf.mjs`](tests/browser/home-shelf.mjs) (1280·360px) 통과.
- **미확인**: 운영 Supabase DB 마이그레이션(`20261204120000_fix_trash_and_agent_guards.sql`) 적용, 실제 Supabase 계정 로그인·Realtime·Vertex AI·Google Drive·R2 운영 환경, Safari·실기기 휴대폰, GitHub Actions CI.

## 2026-12-02 — DB 백업 감시 Down·Up 반복 원인

- 사용자: "백업 DB가 다운됐다가 올라갔다가 하는데 왜이럴까"
- GitHub API로 `disaster-backup.yml` 예약 실행 목록 확인: 2026-10-22~12-01 40회 모두 성공. 예약 UTC 18:23 대비 실제 시작이 3~14시간 늦음(11-30분은 12-01 08:34 UTC 시작). 12-01분은 12-02 12:14 UTC까지 시작 기록 없음.
- 판단: Healthchecks DB 항목의 12시간 grace를 넘긴 날 Down, 늦은 실행이 성공 신호를 보내면 Up. 백업 실패가 아님.
- 조치: 사용자가 DB 항목 grace를 24시간으로 늘리기로 결정. Healthchecks 설정 변경과 이후 Down 해소는 미확인.

## 2026-12-01 — 집필실 가운뎃점 제거

- 기준 main `a16db3b`(PR #153 병합 뒤). 사용자: "· 쓰지 말라 했는데 아직도 남았는데?"
- 단위 검사 371개(부 이름 `제1부: 남겨진 시간`·작중 시간 `귀환일, 08:40`과 예전 가운뎃점 값을 함께 나누는 검사 포함)·타입 검사·`oxlint .` 0·문서 검사 통과.
- 합성 Supabase 브라우저 검사 통과: `settings-navigation`(**저장과 백업**, **가져오기와 내보내기**), `studio-home`(`작품 3, 원고 N, N자`), `count-and-footnote`(`13자 (공백 포함), 문서 통계 열기`), `work-actions`(휴지통 `작품: 문서 N개`), `note-quick-capture`(**노트 필터 1개 적용**), `note-spaces`, `notes-search`, `note-import-formats`(`노트 4개, 첨부 2개`), `note-ideation`, `interchange-dialog`, `book-export`(**책으로 내보내기 (PDF, EPUB, HTML)**), `fiction-palettes`, `mobile-toolbar`, `app-settings`.
- `author-profile`, `manuscript-spacing`, `manuscript-paper`, `folder-restore`, `note-inline-commands`는 같은 곳에서 main 코드로도 실패한다(바꾸기 전 main에서 다시 돌려 확인). `work-views`는 자체 Next 서버를 띄우다 종료돼 실행하지 못했다. `writing-agent.mjs`는 로컬 Postgres가 없어 실행하지 않았다.
- 기기 내 미리보기에서 실제 화면 확인: 집필실 홈·작품 메뉴·설정·문서 화면 본문(원고 제외)과 `aria-label`·`title`·`placeholder`의 가운뎃점 0, 도구 모음 **줄과 문단 간격** 버튼이 같은 이름의 팝오버를 엶, 글자 수 버튼 이름 `545자 (공백 포함), 문서 통계 열기`, 플롯보드가 `제1부: 남겨진 시간`을 작은 글자 `제1부`와 제목 `남겨진 시간`으로 나누고 작중 시간 칩 `귀환일, 08:40`.
- 미확인: 운영 화면, AI 대화 실제 실행 화면.

## 2026-12-01 — 작품 수 단위, 한국어 공개 화면 가운뎃점 제거

- 기준 main `25fbc69`(PR #152 병합 뒤). 사용자: "5만 덩그러니 있으면…", "· 쓰지 말라 했는데 아직도 남았는데?"
- [`home-shelf.mjs`](tests/browser/home-shelf.mjs)(홈 `수록 작품 2편` / `2 works`), [`locale-switch.mjs`](tests/browser/locale-switch.mjs)(서재 `1편` / `(1)`), `public-copyright.mjs`, `library-mobile.mjs`, `new-palettes.mjs`(테마 버튼 `테마: 보라`) 통과. 테마 버튼 이름·미리보기 안내·탭 제목을 쓰는 다른 검사도 같은 문구로 고쳤다.
- 공개 6쪽을 한국어·영어로 열어 본문(원고·작품 소개·설정 본문 제외), 탭 제목, `aria-label`에서 가운뎃점 0. 남은 하나는 예시 작품 원고의 부 이름 `제1부 · 남겨진 시간`(작가가 쓴 값이고 플롯보드가 이 구분으로 부 번호와 제목을 나눔).
- 공개 6쪽 × 54조합 × 360·1280px, 한국어·영어 모두 가로 넘침·화면 문구 가운뎃점 0.
- 단위 검사 371개(한국어 사전도 가운뎃점 없음 확인)·타입 검사·`oxlint .` 0·문서 검사 통과.
- 미확인: 운영 화면, 집필실(가운뎃점 남음).

## 2026-12-01 — 작품 수와 날짜 배치(한국어·영어)

- 기준 main `12903ca`(PR #151 병합 뒤). 사용자 요청: 한국어도 바꾸고 총 개수는 남길 것, 브릿G·조아라·문피아·노벨피아 등 국내 사이트를 참고할 것. Chromium으로 브릿G 작가·작품 화면(작가 상자 **작품 15편**, 작품마다 날짜 열), 문피아 작품 화면(**작가의 다른 작품 6**, **전체 103**, 회차마다 날짜), 노벨피아 작품 화면(**회차 62회차**, 회차마다 날짜), 브런치 작가 화면(탭 **글 405**·**작품 12**, 글마다 날짜)을 열어 보았다. 조아라 최신 작품 목록도 작품마다 회차 수(**40화**)를 따로 붙였다.
- [`home-shelf.mjs`](tests/browser/home-shelf.mjs) 1280·360px 통과: 두 작품일 때 `.home-count`가 `수록 작품 2` / `Works 2`, 최근 작품 날짜 `<날짜> 공개` / `Published Nov 20, 2026`이 두 폭 모두 보임, 링크는 **서재 둘러보기** / **Browse the library**, 빈 서재에는 개수·최근 공개 없음. [`locale-switch.mjs`](tests/browser/locale-switch.mjs) 통과(서재 제목 줄에 날짜 없음, 개수 `1`, 항목 날짜 한국어 형식 그대로 보임).
- 단위 검사 371개·타입 검사·`oxlint .` 진단 0·문서 검사 통과. `empty-states.mjs`는 서재 불러오기 실패 안내를 기다리다 시간 초과로 실패하며, 바꾸기 전 main에서도 똑같이 실패한다. `odyssey-palette.mjs`는 고른 계열 버튼 모서리(`8px`, 기대 `2px`)에서 실패하며 main 코드로 되돌려도 같다.
- 공개 6쪽 × 54조합 × 360·1280px: 영어는 가로 넘침·가운뎃점 0, 한국어는 가로 넘침 0(가운뎃점은 한국어 규칙대로 남은 번호·분류, 미리보기 안내, 공개 판본 줄만).
- 미확인: 운영 화면, CI.

## 2026-12-01 — 영어 홈 정보 배치

- 기준 main `0f4f47f`(PR #150 병합 뒤). 사용자 질문: 가운뎃점 대신 모든 정보를 한 줄·한 곳에 넣어야 하는지, 다른 사이트를 참고할 것. Standard Ebooks·Clarkesworld·Lightspeed의 목록·작품 화면을 읽어 정보마다 따로 놓는 방식을 확인했다.
- [`home-shelf.mjs`](tests/browser/home-shelf.mjs)에 영어 확인을 더해 1280·360px 통과: 두 작품일 때 **Browse all 2 works**, 사실 줄 없음, 최근 작품 날짜 `Published Nov 20, 2026`, 가로 스크롤 0. 한국어 확인은 그대로 통과. [`locale-switch.mjs`](tests/browser/locale-switch.mjs) 통과(서재 개수 `1`, 항목 날짜 `Published …`).
- 단위 검사 371개·타입 검사·`oxlint .` 진단 0·문서 검사 통과. 영어 공개 6쪽 × 54조합 × 360·1280px 가로 넘침·화면 문구 가운뎃점 0.
- 미확인: 운영 화면, CI.

## 2026-12-01 — 영어 문구 다듬기

- 기준 main `b42cd68`(PR #149 병합 뒤). 사용자 지적: 영어가 번역체, 가운뎃점 구분이 싫음.
- 단위 검사 371개 통과(새 검사: 영어 사전 값에 가운뎃점 없음, 단수 `1 work, last published …`, `Ann’s library.`). 타입 검사·`oxlint .` 진단 0·문서 검사 통과.
- [`locale-switch.mjs`](tests/browser/locale-switch.mjs)(1280·360px) 통과. 탭 제목 `Library | Orbis Tertius`와 영어 서재 화면 본문에 가운뎃점 없음 단언을 더함.
- 영어 홈·서재·독서·설정집·자기소개·데이터 이용 안내 × 54조합 × 360·1280px(648쪽): 가로 넘침 0, 헤더·조작·바닥글 등 화면 문구 영역의 가운뎃점 0(원고 속 장 제목 같은 작가 글은 제외).
- 미확인: 운영 화면, CI, 영어판 데이터 이용 안내의 작가 검토.

## 2026-12-01 — 공개 화면 영어 전환

- 기준 main `0b36c76`. 사용자가 범위 카드에서 **공개 화면부터** 선택.
- 단위 검사 [`tests/i18n.test.ts`](tests/i18n.test.ts): 알 수 없는 값은 한국어, 두 언어 모든 키가 빈 문자열·남은 `{자리}` 없이 채워짐, 영어 단수·복수, 한국어 날짜가 `toLocaleDateString('ko-KR')`와 같음, 영어 메타데이터 설명·`og:locale en_US`. 전체 단위 검사 370개 통과(처음엔 공급자 없이 그리는 `RichReader` 검사 2개가 실패해 공급자 밖 기본값을 한국어로 바꿈). 타입 검사 통과. 첫 CI의 Anti Slop lint가 `typeof` 분기 한 건으로 실패해 영어 단수 문구를 `enSingular`로 나누었고, 로컬 `oxlint .` 진단 0.
- 새 브라우저 검사 [`locale-switch.mjs`](tests/browser/locale-switch.mjs)(기기 내 미리보기, 1280·360px) 통과: 기본 `lang=ko`·한국어 날짜 형식 그대로, 헤더 **화면** 팝오버 맨 위 언어 줄이 스크롤 없이 보임, **English** → 제목 **Works**·`lang=en`·쿠키 `orbis-locale=en`·팝오버 유지·영어 계열 이름 잘림 없음, 새로고침 뒤 서버 렌더도 영어(`Last published Dec 1, 2026`, `1 work`, 탭 제목 `Library · …`), 독서 읽기 설정·글꼴 이름·끝 문구, 설정집, 데이터 이용 안내 영어판과 `og:locale`, 집필실은 `lang=ko`, 설정 › 화면 › 언어가 English 선택을 보이고 **한국어** → 쿠키 `ko`, 서재가 한국어로 돌아옴, 페이지 오류 0. 기존 `palette-picker-shapes.mjs`·`home-shelf.mjs` 통과.
- 쉰네 조합: 영어 헤더 팝오버 360·1280px와 한국어 360px를 찍어 비교(처음엔 `Ancient Circuit` 등 긴 영어 이름이 260px 격자를 밀어내고 언어 줄이 팝오버 스크롤 아래에 있어, 이름을 줄이고 언어 줄을 맨 위로 옮김). 영어로 홈·서재·독서·설정집·자기소개·데이터 이용 안내 × 54조합 × 360·1280px(648쪽) 가로 넘침 0. 360px 설정집 헤더가 두 줄인 것은 한국어도 같음(기존).
- 미확인: Supabase 공개 데이터로 그리는 운영 화면, 실제 휴대폰·Safari, CI, 데이터 이용 안내 영어판의 작가 검토.

## 2026-12-01 — 디자인 스킬 Impeccable·Hallmark 설치

- 기준 main `44fcdb9`. Impeccable `d0a9235405a0e7878f6dc674679806d580fd5d8e`의 `.agents/skills/impeccable`(Markdown 51개)과 Hallmark `04977e15f3dfd6ee4b74c887dac3eb52665d6c92`의 `skills/hallmark`(Markdown 101개), 라이선스·NOTICE를 복사하고 파일마다 SHA-256을 [.agents/upstream.json](.agents/upstream.json)에 적었다. 실행 파일·이미지·에이전트 설정이 없는지 확인했다.
- Claude 진입점 두 개가 [사용 규칙](docs/design-skills.md)과 원본 경로를 가리킨다. 문서 검사 통과. 앱 코드·테스트 변경 없음.
- 작업 중인 Claude Code 세션의 스킬 목록에 `impeccable`·`hallmark`가 진입점 설명 그대로 나타났다.
- 미확인: Codex의 스킬 발견, 실제 화면 작업에서 사용 규칙(가이드 우선·실행기 금지)을 지키는지.

## 2026-12-01 — 홈 사실 한 줄·최근 공개와 공개 헤더 통일

- 기준 main `40c41ab`(PR #146 병합 뒤). 디자인 점검 업그레이드 C(사용자 선택 "세 가지 모두"; 시안 설명에 바닥글 **자기소개** 변경 포함).
- 새 브라우저 검사 [`home-shelf.mjs`](tests/browser/home-shelf.mjs)(기기 내 미리보기, 1280·360px): 공개일이 다른 두 작품에서 사실 줄이 `수록 작품 2편 · 마지막 공개 <나중 날짜>`, 최근 공개는 서재 첫 작품이 아닌 나중 작품 하나(번호 없음), **작품 읽기** → `/read/<id>`, 바닥글 **자기소개** → `/about`, 홈·자기소개·데이터 이용 안내·서재 헤더의 클래스·높이·폭이 같음, 빈 서재에는 사실 줄·최근 공개 없음, 가로 스크롤 0. 수정 전 코드에서는 사실 줄을 찾지 못해 실패, 수정 후 통과.
- 쉰네 조합 1280·360px 홈을 찍어 비교, 홈·자기소개·데이터 이용 안내 가로 넘침 0. 타입 검사 통과.
- 미확인: Supabase 공개 데이터로 그리는 운영 홈(서버 렌더), 실제 휴대폰·Safari, CI.

## 2026-12-01 — 휴대폰 편집 도구 더 보기

- 기준 main `bb2544a`(견본 카드 PR #145 병합 뒤). 디자인 점검 업그레이드 B(사용자 선택 "세 가지 모두"). 시안은 메뉴 목록이었으나 글꼴·크기·서식 팝오버를 메뉴 안에 겹쳐 열지 않도록 같은 도구를 아래 줄에 펼치는 방식으로 만들었다.
- 새 브라우저 검사 [`mobile-toolbar.mjs`](tests/browser/mobile-toolbar.mjs)(기기 내 미리보기, 360px 터치): 접힌 줄이 정해진 다섯 도구·더 보기·글자 수 묶음 한 줄이고 화면 안·24px 이상·옆 스크롤과 화살표 없음, 글자 세 자를 골라 **굵게** → `strong`, **실행 취소** → 사라짐, **더 보기** → `aria-expanded`, 첫 줄 도구 위치 그대로, 나머지 도구가 화면 안에서 줄바꿈, **밑줄** → `u`, 펼친 채 유지, **줄·문단 간격** 팝오버 열림, 접으면 한 줄로. 1280px에는 더 보기 없음·밑줄 보임. 수정 전 코드에서는 첫 단언에서 실패, 수정 후 통과.
- [`audit-p1-2026-12.mjs`](tests/browser/audit-p1-2026-12.mjs)는 글꼴 묶음이 더 보기 뒤로 갔으므로 펼친 뒤 줄·위치 순서로 비교하게 바꿔 통과. 쉰네 조합 360px 접힘·펼침 화면을 찍어 비교: 모든 조합 한 줄·옆 넘침 0(카세트·사이버는 카운터를 줄여 맞춤). 노트 편집기 360px도 한 줄. 타입 검사 통과.
- 미확인: 실제 휴대폰·Safari(글꼴 폭이 다르면 카세트·사이버가 몇 px 넘칠 수 있음), CI·운영.

## 2026-12-01 — 설정의 색 계열 견본 카드

- 기준 main `baa5194`. 디자인 점검 업그레이드 A(사용자 선택 "세 가지 모두").
- 새 브라우저 검사 [`palette-cards.mjs`](tests/browser/palette-cards.mjs)(기기 내 미리보기): 1280·360px에서 카드 27개 모두 아이콘, 카드 44px 이상, 가로 스크롤 0, **카세트** 카드를 누르면 `data-palette=cassette`·`aria-pressed`, 각 견본의 `--pub-*`·제목 글꼴 값이 그 계열을 루트에 적용했을 때와 같음(지금 계열과 무관). 기존 [`palette-picker-shapes.mjs`](tests/browser/palette-picker-shapes.mjs)(계열별 선택 모양)·`tron-matrix-palettes.mjs` 통과.
- 쉰네 조합 설정 화면(1280·360)을 찍어 견본·선택 표시를 눈으로 비교, 카드 글자 대비 검사 미달 0. 나사펑크 점은 계열 모양대로 각진 것을 허용.
- 미확인: 실제 휴대폰·Safari, CI·운영.

## 2026-12-01 — 디자인 점검 P1 수정

- 기준 main `89986bb`. Impeccable·Hallmark 기준 디자인 점검(운영 사이트 공개 화면, 로컬 집필실)에서 나온 P1 세 건. 운영 서재 5편 모두 공개 설정 0개인데 설정집 링크가 보였고, 360px 집필실 탭 제목이 '실홈'처럼 잘리고 버튼 39개가 32px 미만이었다.
- 새 브라우저 검사 [`audit-p1-2026-12.mjs`](tests/browser/audit-p1-2026-12.mjs)(기기 내 미리보기, Supabase 변수 없는 개발 서버): 설정 없는 작품은 서재·독서 위·끝에 설정집 링크가 없고 설정 있는 작품은 남음, 360px에서 비활성 탭 제목이 투명·탭 24px 이상·아이콘 탭을 눌러 전환, 굵게가 글꼴 묶음보다 앞, 탭 줄·도구 모음 버튼 24px 이상. 수정 전 코드에서는 첫 단언에서 실패, 수정 후 통과. 타입 검사 통과.
- 쉰네 조합 360px 집필실 편집기 상단을 찍어 비교: 24px 미만 버튼·가로 넘침 0. 1280px 도구 모음은 수정 전후 픽셀 차이 없음.
- 미확인: 실제 휴대폰 터치·Safari, 키보드 Tab 순서(휴대폰에서만 보이는 순서가 DOM 순서와 다름), 노트 편집기의 360px 화면, CI·운영.

## 2026-11-19 — 작가가 다시 쓴 창작 파트너 지침

- 기준 main `b081169`. 기본 지침 문구, 기본 프리셋의 우선 작업 태그, revision만 바꿨다. 기본 지침 검사를 새 문구로 바꾸고 하네스와 부딪치는 "승인 없이 수정 금지"·"필요한 파일만" 문구가 없는지, 기본 프리셋만 `<preset_focus>`가 없는지 단언한다. 전체 Node 365개·타입 검사·바뀐 파일 lint 통과.
- 미확인: 실제 Vertex 모델의 답과 말투. 브라우저 검사는 다시 돌리지 않았다(화면·요청 구조 변경 없음). CI·운영 미확인.

## 2026-11-17 — PDF 가져오기와 AI 이미지 읽기

- 기준: main f29a2cc(PR #141) 위. 사용자 요청: 3묶음 중 B(PDF·OCR). 저장 형식·DB 변경 없음.
- 바꾼 것: [`agent-transcribe.ts`](src/lib/agent-transcribe.ts)(첫 바이트로 형식 판별, Gemini 판독), `POST /api/agent/transcribe`(4MB 이하, 저장 안 함), 에이전트 `readImage`·`readSource`의 `images`, [`pdf-transcribe.ts`](src/lib/pdf-transcribe.ts)(pdf-lib로 4쪽·3.5MB 이하 묶음, 3개씩 보냄), `readInterchange`의 `pdf` 선택, 노트 가져오기 파일 형식·진행 표시.
- 단위 [`agent-ocr.test.ts`](tests/agent-ocr.test.ts) 4개: 형식 판별, 9쪽 PDF가 4·4·1쪽으로 나뉘고 크기 한도에서 반씩 줄며 쪽 순서 유지·한 쪽도 넘으면 거절·깨진 PDF 거절, PDF 노트 하나(제목·문단·경고)와 읽는 방법이 없을 때 건너뜀, Gemini 연결이 있을 때만 도구. 전체 단위 365개 통과.
- 브라우저 [`writing-agent.mjs`](tests/browser/writing-agent.mjs) quick: 29경우·페이지 오류 0. 1280px에서 첫 장면에 PNG를 첨부해 **그림 글자 읽어줘** → `readSource`의 이미지 목록 → `readImage`가 합성 저장소에서 내려받아 Gemini에 `image/png`로 보냄 → 작업 내역 `이미지 읽기 · 문서 · 관측 메모.png`, 답에 읽은 글. 설정 → 저장 · 백업 → 노트 가져오기에서 6쪽 PDF 선택 → 서버 요청 2번(`application/pdf`), **노트 1개 · 첨부 0개**, 폴더 이름 `관측 일지` → 가져오기 → DB 작업 공간에 두 문단 노트 저장. 화면은 `test-results/writing-agent/notes-import-pdf-1280.png`(저장소에 넣지 않음)에서 확인.
- 미확인: 실제 Gemini의 한국어·손글씨·스캔 판독 품질과 요금, 300쪽 PDF의 시간·Vercel 60초 한도 안 처리, 암호 PDF 실제 파일, 운영. `note-import-formats.mjs`는 다시 돌리지 않음(바뀐 것은 PDF 분기와 파일 형식 목록뿐).

## 2026-11-17 — AI 대화: 의미 검색

- 기준: main dbfc61f(PR #140) 위. 사용자 요청: 3묶음 중 A(의미 검색)와 B(PDF·OCR)만. 비용 질문에는 Vertex `gemini-embedding-001` 입력 100만 토큰당 0.15달러(Google 개발자 블로그·요금 정리 사이트, 2026-11-17 확인)로 답함. 읽은 안내: [설계](docs/personal-knowledge-agent-design.md) 검색 절, [작업 대화](docs/writing-agent.md).
- 바꾼 것: 마이그레이션 [`20261117090000_agent_meaning_search.sql`](supabase/migrations/20261117090000_agent_meaning_search.sql)(`agent_embeddings`, `agent_match_passages`, 확장 없음), [`agent-meaning.ts`](src/lib/agent-meaning.ts)(대목 나누기·정규화), [`agent-meaning-server.ts`](src/lib/agent-meaning-server.ts)(바뀐 문서만 색인·사라진 문서 정리·검색), 도구 `searchMeaning`, 지침 한 줄. pgvector를 쓰는 PGlite 확장 패키지 추가가 막혀 `real[]` 내적으로 바꿨다.
- 단위 [`agent-meaning.test.ts`](tests/agent-meaning.test.ts) 4개: 대목 위치가 원문과 일치·긴 문단 자르기, 정규화, Gemini 연결이 있을 때만 도구·지침, PGlite에 실제 마이그레이션(요청한 문서·소유자·모델만, 가까운 순, 768차원 검사, 작가 역할은 테이블·함수 모두 거절, 작업공간 삭제 시 함께 삭제).
- 브라우저 [`writing-agent.mjs`](tests/browser/writing-agent.mjs) quick: 29경우·페이지 오류 0. 1280px에서 합성 임베딩(글자 묶음)으로 **뜻으로 찾아줘** → 작업 내역 `의미 검색 · 새로 색인한 문서 n개 · 임베딩 토큰 n`, 첫 출처가 낱말을 가장 많이 공유한 문서, DB에 범위 문서 대목·모델 저장, 같은 검색을 다시 하면 검색어 임베딩 한 번뿐.
- 고친 결함(검사 중 발견): 검사용 가짜 PostgREST가 표를 돌려주는 함수를 문자열 하나로 돌려줘 실행이 실패했다. 실제 PostgREST처럼 행 배열을 돌려주게 고쳤다.
- 미확인: 운영 Supabase 마이그레이션, 실제 Vertex 임베딩의 한국어 검색 품질·요금·`global` 지역 지원(안 되면 `VERTEX_EMBEDDING_LOCATION`), 대목 수만 개에서의 검색 시간, 첫 색인 시간.

## 2026-11-17 — AI 대화: 위키

- 기준: AI 자료 가져오기(같은 브랜치) 위. 사용자 요청: 설계 대비 빠진 기능 구현(2묶음 LLM 위키). 읽은 안내: [설계](docs/personal-knowledge-agent-design.md)의 위키 범위·설정과 아이디어 구분·위키 동작 절, [작업 대화](docs/writing-agent.md), [디자인 가이드](docs/design-guide.md) AI 대화 절.
- 바꾼 것: 마이그레이션 [`20261117040000_agent_wiki.sql`](supabase/migrations/20261117040000_agent_wiki.sql), [`agent-wiki.ts`](src/lib/agent-wiki.ts)(범위 키·출처 지문·최신성·검색·목차·자료 역할), 도구 `searchWiki`·`readWiki`·`writeWiki`, 지침의 위키 목차·자료 역할 절, `GET wiki`·`DELETE wiki/:id`·`POST wiki/roles`, 내보내기·가져오기의 `wikiPages`·`wikiScopes`, 패널 **위키** 보기와 **위키 정리** 시작 버튼.
- 단위 [`agent-wiki.test.ts`](tests/agent-wiki.test.ts) 6개: 출처 그대로·바뀜·사라짐, 범위 키, 검색·목차·역할 힌트와 지침(위키가 없으면 위키 절 없음), 세 실행 방식의 도구와 객체 인자, 가져오기 행 변환, PGlite에 실제 마이그레이션(범위·종류·길이 검사, 작가는 자기 행만 읽고 쓰지 못함, 작업공간 삭제 시 함께 삭제). 전체 단위 357개 통과.
- 브라우저 [`writing-agent.mjs`](tests/browser/writing-agent.mjs) quick(실제 Next 개발 서버, PGlite에 두 마이그레이션, 합성 모델): 29경우·페이지 오류 0. 1280·360px 각각 **이 문서** 역할을 확정 설정으로 저장 → **위키 정리해줘** 실행이 페이지를 쓰고 찾고 읽음(작업 내역 위키 정리·검색·읽기, DB 범위·종류·출처·소유자 확인) → 지침에 위키 목차와 `확정 설정: [문서 제목]` → 위키 보기에서 펼쳐 출처 칩 확인. 1280px에서 출처 문서를 다른 기기가 고친 뒤 **출처 바뀜**과 `· 바뀜` 표시, 360px 실행의 지침 목차에 그 페이지가 `출처 바뀜`으로 실림, 360px에서 **지우기**. 내보낸 파일에 페이지·역할이 있고, 페이지를 지운 뒤 가져오기로 되살아남("· 위키 1개"). 위키 보기 violet 라이트·cyber 다크에서 가로 넘침 없음.
- 고친 결함(검사 중 발견): 노트 시작 버튼이 5개가 되어 기존 단언을 고쳤다. 되돌리기 뒤 이미 열린 문서를 사이드바에서 다시 누르면 좁은 화면 서랍이 닫히지 않아 검사가 막혔다(기존 동작, 이번 변경 아님). 검사는 이미 열린 경우 다시 열지 않게 했다.
- 미확인: 운영 Supabase 마이그레이션(사용자 SQL 실행 필요), 실제 모델의 위키 정리 품질, 쉰네 조합 전부(두 조합만), 큰 위키에서의 목차·지문 계산 시간, Safari·Firefox.

## 2026-11-17 — AI 자료 가져오기

- 기준: PR #140(문서 단위 병합, 병합 대기) 위. 사용자 요청: 설계 대비 빠진 기능 구현(2묶음 AI 자료 가져오기). 읽은 안내: [작업 대화](docs/writing-agent.md) 백업 절, [백업과 복구](docs/backup-restore.md), [설정](docs/settings.md).
- 바꾼 것: [`agent-api.ts`](src/lib/agent-api.ts)의 `POST import`(행 검사, 소유자·작업공간 교체, `on conflict do nothing`, 실행·기억은 이 계정 대화에만), [`writing-agent.ts`](src/lib/writing-agent.ts)의 `agentImportRows`, [`writing-agent.tsx`](src/components/writing-agent.tsx)의 `importAgentData`(3.5MB 단위로 나눠 보냄), 설정 › 저장 · 백업 버튼. 패널 질문 칸 초점 복귀를 `busy`가 풀린 뒤로 옮김.
- 단위 [`writing-agent.test.ts`](tests/writing-agent.test.ts): 가져온 행의 소유자·작업공간 교체, 진행 중 실행은 중단·workflow 비움, 형식이 틀린 행 제외.
- 브라우저 [`writing-agent.mjs`](tests/browser/writing-agent.mjs) quick: 25경우·페이지 오류 0. 내보낸 파일에서 지운 대화를 **AI 자료 가져오기**로 되살림(1280·360px 각각: 대화 1개·실행 2개 복원, 소유자 일치, 나머지는 건너뜀 수로 표시), 새로 고침 뒤 패널에 그 대화의 질문이 다시 보임.
- 고친 결함(검사 중 발견): 360px에서 요청 직후 질문 칸 초점이 빠져 "accepted request returns focus to the input"이 한 번 실패했다. 초점을 칸이 켜진 뒤 주게 고친 뒤 통과했다.
- 미확인: 수십 MB 내보내기 파일, 다른 계정으로의 가져오기, 운영 Supabase, Safari·Firefox. 원고 ZIP 포함은 하지 않았다.

## 2026-11-17 — AI 대화: 문서 단위로 변경 적용·되돌리기

- 기준: main 307c5fc(PR #139) 위. 사용자 요청: 설계 대비 빠진 기능 구현(2묶음 문서 단위 병합). 읽은 안내: [작업 대화](docs/writing-agent.md)의 적용·합치기 절, [설계](docs/personal-knowledge-agent-design.md)의 원본 반영 절.
- 바꾼 것: [`writing-agent.ts`](src/lib/writing-agent.ts)의 `agentMergeApply`·`agentMergeRevert`(대상 문서 비교는 블록 ID·null 속성을 뺀 제목·본문·서식·속성, 구조 변경은 범위 트리 비교), [`agent-server.ts`](src/lib/agent-server.ts)의 `commitAgentChanges`가 범위 해시가 다를 때 이것을 쓴다.
- 단위 [`writing-agent.test.ts`](tests/writing-agent.test.ts): 다른 문서가 바뀐 뒤 적용(두 편집 모두 남음), 대상 문서가 바뀌면 거절, 트리가 그대로면 새 문서 적용·트리가 바뀌면 거절, 적용 뒤 다른 문서 편집을 남기며 되돌리기(새 문서·트리 노드 제거), 편집기를 연 것(블록 ID·null 속성)만으로는 거절하지 않음, 대상 문서를 다시 고치면 되돌리기 거절.
- 브라우저 [`writing-agent.mjs`](tests/browser/writing-agent.mjs) quick(실제 Next 개발 서버, PGlite에 실제 마이그레이션, 합성 모델): 25경우·페이지 오류 0. 1280px에서 다른 기기가 다른 문서를 저장한 뒤 패널 **변경 적용** → 적용되고 그 문장이 남음, 다시 다른 문서를 저장한 뒤 **되돌리기**(그 사이 새 문서를 편집기로 열었음) → 새 문서가 빠지고 그 문장이 남음. API로 폴더 이름을 바꾼 뒤 새 문서를 만드는 변경 적용은 409·원고 그대로, 폴더 이름을 되돌리면 다른 문서의 제목 변경을 남긴 채 200, 이어 되돌리기 200.
- 고친 결함(검사 중 발견): 처음 비교는 본문 JSON 전체여서 편집기로 연 새 문서(블록 ID·빈 속성이 채워짐)의 되돌리기가 거절됐다. 그 차이를 무시하도록 고쳤다.
- 미확인: 운영 Supabase, 큰 작품에서의 비교 시간, 실제 모델이 만든 여러 문서 변경, Safari·Firefox.

## 2026-11-17 — AI 대화: 구조 변경 비교

- 기준: main 6af5e33(PR #138) 위. 사용자 요청: 설계 대비 빠진 기능 구현(1묶음 마지막, 구조 변경 비교 화면). 읽은 안내: [작업 대화](docs/writing-agent.md), [디자인 가이드](docs/design-guide.md) AI 대화 절.
- 바꾼 것: [`writing-agent.ts`](src/lib/writing-agent.ts)의 `agentStructure`와 `agentChangesSchema.structure`(수 → 목록), 이름 바꾼 문서의 `제목` 속성 행, 변경 보기의 `ul.agent-structure`. [`writing-agent.tsx`](src/components/writing-agent.tsx)의 요청 전 동기화가 진행 중인 자동 저장을 기다린다.
- 단위 [`writing-agent.test.ts`](tests/writing-agent.test.ts): 새 폴더 위치, 폴더로 옮긴 문서(이전·이후 위치, 바뀐 제목), 새 문서 위치, 이름 바꾼 문서의 `제목` 행, 같은 자리에서 옮긴 항목만 순서 변경으로 보고, 본문만 바꾼 변경은 구조 목록 없음.
- 브라우저 [`writing-agent.mjs`](tests/browser/writing-agent.mjs) quick: 25경우·페이지 오류 0. 새 문서가 구조 목록에 **새로 만듦**으로 하나 보이고 요약이 `구조 변경 1개`. 360px 변경 보기 넘침 없음.
- 고친 결함(검사 중 발견): 이 검사가 7번 중 2번 "원고 동기화를 마친 뒤 다시 시도하세요"로 실패했다(커서 AI 질문 직후 자동 저장이 올라가는 중에 보낸 요청에서 `syncNow`가 바로 돌아옴). 기다렸다 다시 동기화하게 고친 뒤 2번 연속 통과했다(드문 경합이라 두 번으로 재발 없음을 보장하지는 않는다).
- 미확인: 실제 모델이 만든 큰 구조 변경의 목록 길이, CI·운영, Safari·Firefox.

## 2026-11-17 — AI 대화: 사용량·기억 고치기·대화 삭제·분기

- 기준: main 46be590(PR #137) 위. 사용자 요청: 설계 대비 빠진 기능 구현(1묶음 둘째 부분). 읽은 안내: [작업 대화](docs/writing-agent.md), [설계](docs/personal-knowledge-agent-design.md)의 세션 분기·기억 수정·사용량, [디자인 가이드](docs/design-guide.md) AI 대화 절.
- 바꾼 것: [`agent-api.ts`](src/lib/agent-api.ts)의 `DELETE sessions/:id`·`POST sessions/:id/branch`·`PATCH memories/:id`, API 경로의 `DELETE` 내보내기, [`writing-agent.ts`](src/lib/writing-agent.ts)의 `agentBranchMemory`·`agentUsageTotal`·`agentMemoryEditSchema`, [`agent-workflow.ts`](src/lib/agent-workflow.ts)의 사용량 미보고 시 `null`, 패널의 토큰 표시·고치기·여기서 분기·대화 삭제 확인 창. 응답이 JSON이 아니면 브라우저 원문 오류 대신 기본 문구를 보인다.
- 단위 [`writing-agent.test.ts`](tests/writing-agent.test.ts): 분기 기억(고른 요청까지·완료한 것만·예산·없는 요청 거절), 사용량 합(끝난 작업만, 보고 없음은 미확인), 기억 고치기 입력 검사.
- 브라우저 [`writing-agent.mjs`](tests/browser/writing-agent.mjs) quick(실제 Next 개발 서버, 합성 Supabase·PGlite에 실제 마이그레이션, 합성 모델): 25경우·페이지 오류 0. 작업 내역 줄의 `토큰 N`이 DB `usage` 합과 같고, 두 번째 실행 뒤 **이 대화 · 토큰 N**이 보인다. 기억 **고치기**로 내용이 DB에 바뀌고 출처는 남는다. 첫 답의 **여기서 분기**가 `· 분기` 대화를 같은 범위로 만들고 **분기 전 대화** 기억에 그 요청까지만 담긴다. **대화 삭제** 확인 뒤 분기 대화와 그 기억이 DB에서 없어지고 원래 대화는 남으며, 초점은 질문 칸으로 돌아온다. 360px 대화·변경·기억 보기에 가로 넘침 없음.
- 고친 결함(검사 중 발견): API 경로가 `DELETE`를 내보내지 않아 405와 브라우저 원문 오류가 보였다.
- 미확인: 실제 Vertex 모델의 사용량 보고, 운영 Supabase에서의 삭제·대량 삽입, CI·운영 배포, Safari·Firefox, 쉰네 조합 전체(quick은 팔레트 하나).

## 2026-11-17 — AI 대화: 연결 찾기·속성 고치기·변경 점검

- 기준: main 8904ebc(PR #136) 위. 사용자 요청: 설계 대비 빠진 기능 구현(1묶음 첫 부분). 읽은 안내: [작업 대화](docs/writing-agent.md), [설계](docs/personal-knowledge-agent-design.md)의 첫 도구 목록, [디자인 가이드](docs/design-guide.md) AI 대화.
- 바꾼 것: [`writing-agent.ts`](src/lib/writing-agent.ts)의 `properties` 변경·`agentReferences`·`agentValidate`·변경 보기 속성 행, [`agent-tools.ts`](src/lib/agent-tools.ts)·[`agent-tool-runtime.ts`](src/lib/agent-tool-runtime.ts)의 `findReferences`·`validateChanges`, 지침, 패널 변경 보기.
- 단위 [`writing-agent.test.ts`](tests/writing-agent.test.ts): 속성 변경(null은 그대로, 작품 문서 태그·노트 다른 속성 거절, 노트 태그 중복 제거, 새 문서는 정한 속성만 표시), 연결 찾기(설정 연결·@ 참조·노트 백링크·없는 문서), 변경 점검(빈 새 문서·없는 시점 인물·지운 노트 참조·겹치는 제목), 도구 명세. 전체 단위 345개, 타입 검사, Anti Slop(oxlint) 통과.
- 브라우저 [`writing-agent.mjs`](tests/browser/writing-agent.mjs) quick(합성 모델이 연결 찾기 → 속성 변경 → 변경 점검까지 호출): 25경우·페이지 오류 0. 실행의 변경 4개, 작업 내역 **연결 찾기**·**속성 변경**·**변경 점검**(문서 1개 · 문제 없음), 변경 보기의 `요약 없음 → …` 행을 확인했다. 360px 변경 보기 화면을 눈으로 보았다.
- 미확인: 실제 Vertex 모델이 새 도구를 언제 쓰는지, CI·운영 배포, Safari·Firefox.

## 2026-11-17 — 참고 패널 폭 조절과 크게 보기

- 기준: main 1a42892(PR #135) 위. 사용자 요청: AI 대화 창 크기 조절과 크게 보기. 읽은 안내: [디자인 가이드](docs/design-guide.md) 0절·참고 패널, [설정](docs/settings.md).
- 바꾼 것: [`reference-panel-size.tsx`](src/components/reference-panel-size.tsx)(손잡이·크게 보기 버튼·상태), [`app-preferences.ts`](src/lib/app-preferences.ts)의 `referenceWidth`, 집필실·노트 참고 패널, `studio-tools.css`.
- 단위 [`app-preferences.test.ts`](tests/app-preferences.test.ts): 기본값·CSS 변수·범위 밖 값. 전체 단위 341개, 타입 검사, Anti Slop(oxlint) 통과. 기존 `app-settings.mjs`·`sidebar-resize.mjs`도 통과.
- 브라우저 [`reference-panel-size.mjs`](tests/browser/reference-panel-size.mjs)(실제 Next 개발 서버, 합성 Supabase, Chromium): 1280px에서 끌기(360→560, 편집 창 쪽으로 넓어짐)·다른 탭도 같은 폭·새로 고침 뒤 유지·최대(줄의 70%)·최소 280·←/→ 16px·두 번 눌러 기본값, 크게 보기(줄 전체·편집 창 숨김·손잡이 없음·가운데 880px 열)·원래 크기로·닫았다 열면 원래 크기, 원고 글 그대로; 노트에서 같은 폭·끌기 저장·크게 보기; 쉰네 조합에서 탭 줄 버튼이 패널 안·가로 스크롤 없음; 900/360px에서 손잡이 없음·크게 보기가 줄을 채움. 58경우·페이지 오류 0. 보라·카세트·사이버 화면과 360px·노트 화면을 눈으로 보았다.
- 미확인: CI·운영 배포, Safari·Firefox·터치 끌기, 실제 계정.

## 2026-11-16 — 사이드바 작업 대화 창 없애기

- 기준: main 7881df8(PR #134 병합) 위. 사용자 보고: 병합 뒤에도 노트 사이드바에 작업 대화가 남아 있음. 읽은 안내: [작업 대화](docs/writing-agent.md), [설정](docs/settings.md), [디자인 가이드](docs/design-guide.md) 0절.
- 바꾼 것: [`writing-agent.tsx`](src/components/writing-agent.tsx)에서 `WritingAgentDialog`·`openWritingAgent`를 지우고 내보내기를 `exportAgentData`로 뺐다. 집필실·노트 사이드바 버튼과 [`studio/page.tsx`](src/app/studio/page.tsx)의 창을 지웠고, [`settings-dialog.tsx`](src/components/settings-dialog.tsx) 저장 · 백업 버튼 줄에 기존 `.button`으로 **AI 자료 내보내기**를 더했다. 창 전용 CSS는 지웠다.
- 브라우저 [`writing-agent.mjs`](tests/browser/writing-agent.mjs)의 창 흐름(검토 실행·중단 중 잠금·작업 개수·변경 비교·적용·문서 열기·열어 둔 문서·기억 잊기·되돌리기·보기 전환과 색 계열·새 대화·세션 고르기·새로 고침 뒤 세션)을 AI 대화 패널로 옮기고, 사이드바에 작업 대화 버튼이 없음과 설정에서의 내보내기를 검사한다. 노트의 맡겨 실행 세션도 노트 AI 대화에서 고르고 문서 열기·열어 둔 문서를 검사한다.
- 결과: 단위 340개, 타입 검사, Anti Slop(oxlint), `pnpm docs:check` 통과. `writing-agent.mjs` quick(1280/360px) 25경우·페이지 오류 0. 옮기며 바뀐 점: 패널의 **문서 열기**는 기존대로 같은 작품 문서를 옆에 열므로(대화가 보이게) 검사도 옆 편집기에서 본문을 확인하고, 열어 둔 문서 검사는 그 문서를 사이드바에서 연 뒤 한다. 새 대화 첫 요청에 이어 온 AI 대화가 실리면 작업 개수에서 뺀다. 360px 설정 저장 · 백업 화면을 눈으로 보았다(새 색·모양 없음).
- 미확인: CI·운영 배포, Safari·Firefox·터치, 실제 계정의 예전 작업 대화 세션.

## 2026-11-16 — 문서 옆 AI 대화를 작업 대화 에이전트로

- 기준: 같은 날 1단계(PR #133, 다른 작품·노트 읽기와 스스로 쓰는 웹 조사) 위. 사용자 결정: 문서 AI 대화와 작업 대화를 하나로 합치기. 읽은 안내: [작업 대화](docs/writing-agent.md), [AI](docs/ai.md), [디자인 가이드](docs/design-guide.md) 0절·8절 참고 패널·AI 대화·32절, [설정](docs/settings.md), [실제 조작 검증](docs/interaction-verification.md).
- 바꾼 것: [`writing-agent.tsx`](src/components/writing-agent.tsx)의 `AgentPanel`(집필실·노트 참고 패널의 AI 대화), 요청의 `sourceIds`·`previous`와 서버 확인([`agent-api.ts`](src/lib/agent-api.ts)), 연 문서 본문 싣기([`agent-workflow.ts`](src/lib/agent-workflow.ts)·[`agent-instructions.ts`](src/lib/agent-instructions.ts)), `ai-chat.tsx` 삭제, 설정 › AI의 보낼 자료 두 줄 삭제. 대상과 기대: 패널은 연 문서의 작품·노트 공간 세션을 이어 가고, 고치기는 실행 방식과 **변경** 보기만 거치며, 예전 기록은 읽기 전용으로 남고 커서 AI 질문은 그대로다. DB·저장 형식은 그대로다.
- 단위 [`writing-agent.test.ts`](tests/writing-agent.test.ts)에 연 문서 본문·가리킨 자료·이어 온 대화가 지침에 자료로 실리는 검사를 더했다. 전체 단위 340개, 타입 검사, Anti Slop(oxlint) 통과.
- 브라우저 [`writing-agent.mjs`](tests/browser/writing-agent.mjs) quick(실제 Next 개발 서버·Workflow·SDK, 합성 Postgres·Supabase·모델, Chromium 1280/360px): 25경우·페이지 오류 0. 패널에 웹 조사·자료 선택 칸이 없음, Gemini 높음·Claude 중간으로 보낸 두 질문이 한 세션이며 요청에 연 문서 ID가 실리고 지침에 그 본문이 있음, 커서 AI 질문 뒤 **AI 대화에서 계속**을 누르면 **이전 AI 대화**가 펼쳐지고 다음 요청 하나에만 그 질문·답이 실림, 노트 패널은 작품 세션을 보이지 않고 자동 단계면 생각 설정을 보내지 않음, 패널을 쉰네 조합 × 두 폭에서 가로 넘침 없이 측정. `KOSMOS_CHAT_MENTIONS_ONLY=1` 흐름(22경우): `@` 검색의 키보드·클릭·IME·Esc·칩 빼기, 같은 제목 두 자료 중 고른 것만 `sourceIds`와 지침의 가리킨 자료 줄에 실림.
- 같은 검사에서 찾아 고친 것: 패널을 연 직후 고른 제공자가 늦게 온 세션 기록에 덮여 서버가 409로 거절하던 경합(세션 목록에서 바로 정하고, 목록을 읽는 동안 방식·제공자를 잠금).
- 그 밖의 브라우저 검사: `app-settings.mjs`, `note-inline-commands.mjs`(AI 대화에서 계속 → 이전 AI 대화·Claude 유지), `ai-limits-copy.mjs`(긴 예전 기록 48개가 열려도 1280/360px 쉰네 조합에서 전송 버튼이 화면 안) 통과. `studio-inline-commands.mjs`는 main에서도 나는 각주 입력칸 문구 대기에서 먼저 멈춰 바꾼 줄(분할 편집의 AI 대화에서 계속)까지 가지 못했다.
- 색 계열: 보라 라이트, 카세트 라이트, 사이버 다크 화면을 1280/360px로 눈으로 보았다. 새 색은 없고 두 칸 격자(`.agent-panel-settings`)만 더했다.
- 미확인: 실제 Vertex 모델의 답과 도구 사용, CI·운영 배포, Safari·Firefox·터치, 실제 계정의 긴 예전 기록.

## 2026-11-16 — 작업 대화의 다른 작품·노트 읽기와 스스로 쓰는 웹 조사

- 기준 main `6f0472d`(PR #131 병합). 사용자 요청: AI 대화가 에이전트라면 필요한 자료와 웹 검색을 버튼 없이 스스로 찾아 쓸 것. 읽은 안내: [작업 대화](docs/writing-agent.md), [AI](docs/ai.md), [프롬프트 설계](docs/ai-prompts.md), [실제 조작 검증](docs/interaction-verification.md).
- 바꾼 것: [`writing-agent.ts`](src/lib/writing-agent.ts)의 `agentLibrary`·`agentLiveIds`·`agentLibraryMap`, 도구 `searchLibrary`와 `readSource`의 범위 밖 읽기([`agent-tool-runtime.ts`](src/lib/agent-tool-runtime.ts)), 지침의 다른 작품·노트 목록과 웹 조사 문장([`agent-instructions.ts`](src/lib/agent-instructions.ts)), API가 실행마다 서버의 Gemini 검색 연결 여부로 웹 조사를 정함([`agent-api.ts`](src/lib/agent-api.ts)), 작업 대화 창의 웹 조사 버튼 삭제. 대상과 기대: 범위 밖 문서는 검색·읽기만 되고 `stageChange`·적용은 고른 범위 문서만 바꾸며, 휴지통 문서는 찾지 않는다. DB·저장 형식은 그대로다.
- 단위 [`writing-agent.test.ts`](tests/writing-agent.test.ts): 다른 작품·노트 공간이 서재로 모이고 지금 범위·휴지통은 빠짐, 서재 목록 예산, 지침 문장, 도구 목록. 전체 단위 337개 통과, 타입 검사 통과.
- 브라우저 [`writing-agent.mjs`](tests/browser/writing-agent.mjs) quick(실제 Next 개발 서버·Workflow·SDK, 합성 Postgres·Supabase·모델, Chromium 1280/360px): 작업 대화 창에 웹 조사 버튼이 없음, 합성 모델이 `researchWeb`·`searchLibrary`·범위 밖 `readSource`를 차례로 부르면 작업 내역에 **Google 웹 조사**, **다른 작품·노트 검색**, **다른 자료 읽기**(`작품|노트 이름 · 제목`)가 남고 변경은 범위 안 세 개뿐이며, 지침에 다른 작품·노트 목록과 웹 조사 문장이 실림, Claude로 실행해도 웹 조사 문장이 실림. 23경우·페이지 오류 0·합성 모델 120회. 웹 조사 결과의 Google 검색 제안이 샌드박스 iframe으로 그려질 때 검사용 로그인 주입 스크립트가 그 iframe에서도 돌아 생긴 오류는 검사 쪽 문제라 주입을 최상위 창으로 한정했다.
- 미확인: 실제 Vertex 모델이 언제 이 도구들을 쓰는지와 늘어난 토큰, CI·운영 배포, Safari·Firefox·터치.

## 2026-11-16 — AI 생각 단계: 자동 Gemini 응답 실패 수정

- 기준 main `6f0472d`(PR #131 병합). 사용자 보고: 배포 뒤 문서·노트 **AI 대화**에서 생각 **자동**, 모델 Gemini 4 Carbon으로 **AI 응답 실패**. 자동은 PR #131 전과 같은 요청(생각 설정 없음, 출력 8,192토큰)이라 이 변경이 요청을 바꾼 것은 아니다. Google Cloud의 Gemini 4 Carbon 안내를 읽어 확인한 것: 기본 생각 단계 중간, 출력 한도에 생각이 포함, `generateContent` 비스트리밍 한 번에 32,768토큰(넘으면 `CONTINUATION`으로 이어 받기), global 지원. 앱은 `length`로 끝난 답을 실패로 돌려 502를 낸다. 실제 운영 요청의 끝난 이유는 Vercel·Vertex 기록에 접근할 수 없어 확인하지 못했고, 생각이 8,192토큰을 다 쓴 것이 가장 유력한 원인이라는 추정이다. 45초 시간 제한 초과일 수도 있다.
- 바꾼 것: [`ai-vertex.ts`](src/lib/ai-vertex.ts) 자동이어도 생각 단계가 있는 Gemini는 출력 40,960토큰. [`ai-reasoning.ts`](src/lib/ai-reasoning.ts) 즉시 답에서 Claude 단계는 SDK가 네이티브 구조화 출력을 쓰는 Opus 5.5·Sonnet 5.5·Fable 5.1에만(설치된 `@ai-sdk/anthropic` 4.0.99의 모델 능력표를 읽어 확인). 다른 Claude에서 높음을 보내면 요청 본문이 `tool_choice:any`와 `thinking:adaptive`를 함께 싣는 것을 단위 검사로 재현했다.
- 단위 [`ai-reasoning.test.ts`](tests/ai-reasoning.test.ts) 6개: Gemini 4 Carbon 추가, 자동 Gemini 출력 40,960, 첫 응답이 `CONTINUATION`이면 SDK가 이어 받은 요청에 `continuationToken`을 싣고 답을 돌려줌, 생각이 켜진 Claude 요청에 도구 강제가 없음. [`ai-provider.test.ts`](tests/ai-provider.test.ts)의 Gemini 출력 기대값을 40,960으로 바꿨다. 전체 단위 337개·타입 검사·문서 검사 통과.
- 브라우저 [`writing-agent.mjs`](tests/browser/writing-agent.mjs) quick(실제 Next 개발 서버·SDK, 합성 모델, Chromium 1280/360px): 노트 대화의 자동 요청 기대 출력을 40,960으로 바꾸고 23경우·페이지 오류 0·합성 모델 92회 통과. 화면 모양은 바뀌지 않았다.
- 미확인: 실제 Gemini 4 Carbon이 이 한도로 45초 안에 답하는지, CI·운영 배포, Safari·Firefox.

## 2026-11-16 — AI 생각 단계 선택

- 기준 main `a609b4e`(PR #129 병합), 작업 뒤 `24fb4db`(PR #130)를 합침. 사용자 요청: thinking 단계별 선택과 자동. 읽은 안내: [AI](docs/ai.md), [작업 대화](docs/writing-agent.md), [Vertex 연결](docs/vertex-ai.md), [디자인 가이드](docs/design-guide.md) 8절 AI 설정·커서 명령·32절, [실제 조작 검증](docs/interaction-verification.md). 설치된 SDK(`ai` 7.0.166, `@ai-sdk/google` 4.0.114, `@ai-sdk/anthropic` 4.0.99)의 `reasoning` 처리와 모델별 단계표를 읽고 단계 목록을 맞췄다.
- 바꾼 것: [`ai-reasoning.ts`](src/lib/ai-reasoning.ts)(모델별 단계·가까운 아래 단계로 맞추기·작업 내역 항목), [`ai-vertex.ts`](src/lib/ai-vertex.ts)(단계와 늘린 출력 한도), AI 대화 경로·작업 대화 API/Workflow, [`use-ai-connection.ts`](src/components/use-ai-connection.ts)(기기 설정 `kosmos:ai-reasoning:<namespace>`), AI 대화·커서 AI 질문·작업 대화의 공용 `Select`. 대상과 기대: 고른 단계가 다음 요청 하나에만이 아니라 같은 계정의 세 화면에 이어지고, 자동은 생각 설정을 보내지 않으며, 모델에 없는 단계는 보이지도 보내지지도 않는다.
- 단위 [`ai-reasoning.test.ts`](tests/ai-reasoning.test.ts) 4개: 21개 모델 ID의 단계표, 저장 단계 맞추기, 실제 SDK로 만든 Vertex 요청 본문(Gemini 3 `thinkingLevel`, Gemini 2.5 예산, Claude `adaptive`+`effort`, 자동이면 생각 필드 없음·출력 8,192)과 요청 형식 거절. Claude 4.5 이하에 생각을 켜면 SDK가 JSON 답 도구 강제를 풀어 버리는 것을 이 검사에서 발견해 AI 대화·AI 질문에서는 자동만 두었다. 전체 단위 334개 통과, 타입 검사 통과.
- 브라우저 [`writing-agent.mjs`](tests/browser/writing-agent.mjs) quick(실제 Next 개발 서버·Workflow·SDK, 합성 Postgres·Supabase·모델, Chromium 1280/360px): 23경우·페이지 오류 0·합성 모델 92회. AI 대화에서 Gemini 높음·Claude 중간을 골라 보낸 요청 본문, 커서 AI 질문이 같은 설정을 이어받고 낮음으로 바꾸면 그 값이 실림, 새로고침 뒤 노트 대화에 저장 단계가 남고 자동이면 생각 설정·늘린 한도가 없음, 작업 대화의 모든 단계 요청에 중간이 실리고 실행 중 잠김, 작업 내역의 **생각 단계** 항목이 작업 개수에서 빠짐, API로 모델에 없는 최대는 높음으로 저장·전송, 모르는 값 400, Claude 작업 대화 최대.
- 색 계열: 같은 검사에서 세 화면의 생각 선택 칸과 펼친 목록을 쉰네 조합 × 두 폭에서 열어 화면·줄 밖으로 나가지 않고 가로 스크롤이 없음을 측정했다. 보라 다크, 카세트 라이트, 사이버 다크를 1280/360px 화면으로 눈으로 보았다. 새 색·모양·글자 크기는 없다.
- 미확인: 실제 Vertex 모델이 각 단계를 받는지와 단계별 지연·요금·답의 차이, CI·운영 배포, Safari·Firefox·터치.

## 2026-11-16 — 원고 줄·문단 간격 기본값과 도구 모음 조절

- 기준 main `a609b4e`(PR #129 병합). 사용자 요청: 독서 화면은 그대로 두고 줄간격·문단 간격 기본값을 좁히며, 설정에서만 바꾸던 이 값을 편집기 도구 모음으로 꺼낼 것. 읽은 안내: [디자인 가이드](docs/design-guide.md) 0절·8절 서식 도구·설정·글꼴·노트·32절, [설정](docs/settings.md), [실제 조작 검증](docs/interaction-verification.md).
- 바꾼 것: [`app-preferences.ts`](src/lib/app-preferences.ts) 기본값(줄간격 1.8, 문단 간격 0.6)과 `spacingDefaults` 표시, `studio.css`의 변수 대체값, [`editor-format-tools.tsx`](src/components/editor-format-tools.tsx)의 `ManuscriptSpacingControl`(원고 편집기에만)과 문단 서식 **기본** 표시. 대상과 기대: 기기 보기 설정 두 값이며 원고 전체에 바로 적용되고 원고 JSON·백업·공개 판본은 바뀌지 않는다. 문단 서식의 줄간격은 선택한 문단에 저장되는 별개 값으로 그대로다.
- 저장값 처리: 설정 창과 사이드바 폭 끌기도 모든 값을 함께 저장하므로 기존 사용자 대부분은 `lineHeight:2`·`paragraphGap:1.2`가 저장되어 있다. 기본값만 바꾸면 반영되지 않아, 표시가 없는 옛 저장값이 옛 기본값과 같을 때만 새 기본값으로 읽는다. 옛 기본값과 다른 값, 그리고 표시가 있는 저장값의 2·1.2는 그대로다.
- 단위 [`app-preferences.test.ts`](tests/app-preferences.test.ts) 5개(옛 기본값 이동, 고른 값 유지, 이동 뒤 다시 고른 2 유지)와 Node 단위 전체 331개.
- 브라우저 [`manuscript-spacing.mjs`](tests/browser/manuscript-spacing.mjs), 실제 Next 개발 서버와 합성 Supabase, Chromium 1280px·360px: 옛 저장값(2, 1.2, 사이드바 300px)으로 시작해 원고가 1.8·0.6em(목록 항목 포함)이고 사이드바 폭은 유지, 도구 모음 팝오버에서 2.2·1.2줄을 연달아 고르는 동안 열려 있고 원고 계산된 스타일이 바로 바뀜, Esc로 원고에 초점 복귀, 저장값, 열린 팝오버에서 **문단 서식**으로 한 번에 전환되고 그 줄간격 기본 항목이 `기본 · 2.2배`, 설정 › 원고 표시가 같은 값을 보이고 거기서 1.6을 고르면 원고와 도구 모음이 따라옴, 다시 고른 2가 새로고침 뒤에도 유지, 노트에는 버튼이 없고 1.85·0.6em 그대로(`기본 · 1.85배`). 페이지 오류 0.
- 색 계열: 같은 검사에서 쉰네 조합 × 두 폭으로 열린 팝오버의 버튼이 팝오버·화면 안에 있고 눌린 값 두 개의 글자색과 바탕색이 다름을 측정했다. 보라 라이트, 카세트·사이버 다크, 잉크 라이트를 두 폭으로 눈으로 보았다(카세트 주황 키, 사이버 분홍, 잉크 남색 눌림 표시). 새 색·모양 토큰은 없다.
- 기존 검사: `app-settings.mjs`(새 기본값으로 기대값 갱신)·`list-item-style.mjs` 통과. `heading-font-size.mjs`는 이 브랜치와 main 모두에서 저장 시점·선택 대기 때문에 간헐적으로 실패했다(main 4회 중 2회 실패). `split-toolbar-publish.mjs`는 main에서도 없는 `보라 테마` 버튼을 찾다 실패한다.
- 그 밖: 타입 검사, Anti Slop(oxlint), `pnpm docs:check`.
- 미확인: CI·운영 배포, Safari·Firefox·터치, 실제 사용자 기기의 옛 저장값.

## 2026-11-16 — 조회수 칩

- 기준 main `9dc71eb`(PR #128 병합). 사용자 보고: 운영에서 조회수가 보이며, 표시가 더 잘 보여도 되겠다고 했다. 읽은 안내: [디자인 가이드](docs/design-guide.md) 0절·8절 집필실 홈·작품 정보·32절.
- 바꾼 것: [`work-actions.tsx`](src/components/work-actions.tsx)의 `WorkViewChips`를 집필실 홈 작품 카드와 작품 정보 창의 공개 상태 줄이 함께 쓴다. 대상과 기대: 게시 중인 작품 카드의 둘째 줄 아래에 칩 `조회 N`(Eye)과 `최근 7일 N`이 가로로 놓이고, 둘째 줄에는 `게시 중`만 남으며, 게시하지 않은 작품과 합계를 읽지 못한 때에는 칩이 없다.
- 단위 [`work-views.test.ts`](tests/work-views.test.ts) 5개(합계를 읽기 전 null, 연 적 없는 작품 0).
- 브라우저 [`work-views.mjs`](tests/browser/work-views.mjs), 실제 Next 개발 서버와 합성 Supabase, Chromium 1280px·360px: 카드의 칩 글자 두 개와 Eye 하나, 칩과 그 줄의 계산된 배치가 가로(`row`)·12px·높이 24px이고 글자색이 둘째 줄의 `--muted`와 다르며 둘째 줄 아래에 놓임, 게시하지 않은 카드·최근 수정 문서 카드에는 없음, 작품 정보 창의 칩 두 개, 합계 함수가 없는 서버에서는 표시가 빠짐. 기록 쪽 검사(하루 한 번·로그인 브라우저 제외)는 그대로 통과했다.
- 색 계열: 같은 검사에서 쉰네 조합 × 두 폭으로 칩과 줄이 카드·대화상자·화면 밖으로 나가지 않고 가로 스크롤이 없음을 측정했다. 새 색·모서리·글자 크기는 없고 기존 `.chip`에 플롯 카드 칩과 같은 높이 24px만 주었다. 보라 라이트·다크, 카세트 라이트, 사이버 다크 화면을 눈으로 보았다(카세트의 키 테두리, 사이버의 각진 칩이 그대로 적용됨).
- 미확인: 운영 배포에서의 표시, Safari·Firefox·터치.

## 2026-11-15 — 작품 조회수

- 기준 main `c7f6887`(PR #127 병합). 읽은 안내: [검색 노출·방문 통계](docs/search-and-visits.md), [디자인 가이드](docs/design-guide.md) 0절·8절 집필실 홈·작품 정보, [실제 조작 검증](docs/interaction-verification.md).
- 바꾼 것: 마이그레이션 [`20261115143500_work_views.sql`](supabase/migrations/20261115143500_work_views.sql), 기록 경로 `POST /api/views`([`route.ts`](src/app/api/views/route.ts)), 독서 화면의 기록 요청([`use-record-view.ts`](src/components/use-record-view.ts)), 집필실 홈 카드와 작품 정보 창의 조회 표시([`use-work-views.ts`](src/components/use-work-views.ts)). 대상과 기대: 게시 중인 작품의 독서 화면을 연 브라우저마다 하루 한 번 서버 횟수가 1 늘고, 작가가 집필실에서 합계를 본다. 원고·판본·기기 보기 설정은 바꾸지 않는다.
- 단위 [`work-views.test.ts`](tests/work-views.test.ts) 5개: 한국 날짜 경계, 로봇 판별(카카오톡 인앱 브라우저는 독자), 브라우저별 하루 한 번, 표시 문구, 기록 경로(같은 사이트의 독자 브라우저만 서비스 키로 한 번 호출하고 로봇·다른 사이트·잘못된 본문·키 없음·서버 오류는 호출 없이 204).
- DB: 같은 파일에서 PGlite에 마이그레이션을 실제로 적용했다. 서비스 역할의 기록이 활성 작품만 늘리고(철회·없는 작품은 행 없음), 익명·로그인 역할은 기록 함수 실행과 테이블 쓰기가 거절되며, 익명은 읽기도 거절되고, 작가는 자기 작품의 전체·최근 7일 합계만 받는다(7일 전 행은 최근에서 제외).
- 브라우저: [`work-views.mjs`](tests/browser/work-views.mjs). 실제 Next 개발 서버와 합성 Supabase HTTP 서비스, Chromium 1280px·360px. 독자 브라우저의 첫 열람이 서버에 한 번 기록되고 새로고침·서재를 거쳐 다시 열기·없는 작품 주소는 기록되지 않으며, 브라우저는 이 사이트의 `/api/views`에만 요청한다. 다른 브라우저는 다시 한 번 기록되고, 로그인 토큰이 있는 브라우저는 기록되지 않는다. 집필실 홈의 게시 중 카드에 `게시 중 · 조회 1,234`, 게시하지 않은 작품에는 조회 없음, 카드 우클릭 **작품 정보 편집**의 공개 상태 줄에 `조회 1,234 · 최근 7일 56`. 합계 함수가 없는 서버로 바꾸면 조회 표시만 빠진다. 페이지 오류 0.
- 색 계열: 같은 검사에서 쉰네 조합 × 두 폭으로 카드 둘째 줄과 공개 상태 줄이 카드·대화상자·화면 밖으로 나가지 않고 가로 스크롤이 없음을 측정했다. 새 색·모양은 없고 기존 12px 줄에 글자만 이었다. 360px 작품 정보 창은 공개 상태 줄이 두 줄로 접힌다(눈으로 확인).
- 검사 중 확인한 것: 헤드리스 Chromium은 이름에 `HeadlessChrome`이 있어 서버가 로봇으로 걸러 낸다. 검사는 일반 브라우저 이름을 지정한다.
- PR #127 운영 확인(병합 뒤, curl): `https://www.orbiter.ink`의 robots가 전체 허용과 sitemap 주소를 내고, sitemap에 홈·서재·자기소개와 작품 다섯 개가 있으며, 독서 화면의 제목·소개·canonical·og 태그가 `<head>`에 운영 도메인으로 나오고 미리보기 그림이 200 PNG다. `kosmos-ashy.vercel.app`으로 열어도 canonical은 운영 도메인을 가리킨다.
- 소유 확인 태그(2026-11-16 추가): 운영 빌드(`pnpm build` → `next start`)에서 홈·서재·독서 화면의 `<head>`에 `naver-site-verification`·`google-site-verification` 태그가 사용자가 준 값으로 나온다. 네이버·Google의 실제 확인은 사용자가 배포 뒤에 한다.
- 그 밖: 타입 검사, Node 단위 전체, 바뀐 파일 Anti Slop, `pnpm docs:check --base`.
- 운영 DB(2026-11-16): 사용자가 SQL Editor에서 마이그레이션을 실행했다고 알렸다. 그 뒤 운영 사이트 번들에 있는 공개 키로 밖에서 확인했다. `work_views` 읽기, `record_work_view`·`work_view_totals` 실행이 모두 `42501 permission denied`로 거절되고(없는 표는 `PGRST205`로 구분됨), 따라서 표와 두 함수가 있으며 익명 접근은 막혀 있다. 서비스 역할의 기록 권한과 작가의 합계 읽기는 밖에서 볼 수 없어 확인하지 못했다.
- 미확인: 운영에서의 실제 기록과 집필실 표시, Safari·Firefox·터치, CI.

## 2026-11-15 — 검색 노출·링크 미리보기·방문 통계

- 기준 main `e9e7c89`. 운영 사이트에서 먼저 확인한 것: 서재·독서 화면·설정집의 제목이 모두 `Orbis Tertius`이고 소개·미리보기 태그가 없으며 `/robots.txt`·`/sitemap.xml`이 404였다. 본문은 서버 응답에 들어 있었다. 읽은 안내: Next.js 16.3.8 내장 문서의 generateMetadata·robots·sitemap·opengraph-image, [유지 규칙](docs/maintenance.md).
- 바꾼 것: 화면별 제목·소개·대표 주소·미리보기 태그([`site-metadata.ts`](src/lib/site-metadata.ts)), 미리보기 그림([`share-image.tsx`](src/lib/share-image.tsx)), `/sitemap.xml`·`/robots.txt`, 방문 통계 연결([`site-analytics.tsx`](src/components/site-analytics.tsx)), 데이터 이용 안내의 **방문 통계** 문단. 화면 모양·저장 형식·DB는 바꾸지 않았다. 한 요청 안에서 화면과 제목이 공개 판본을 한 번만 읽도록 `getPublicData`를 요청 단위로 공유한다.
- 단위: [`site-metadata.test.ts`](tests/site-metadata.test.ts) 8개. 주소 결정 순서, 운영 배포만 검색 허용, 소개의 길이·줄바꿈·마크다운 제거, 작품 소개 → 부제 → 본문 첫 문단 순서, sitemap 목록(설정이 없는 설정집과 집필실 제외, 잘못된 날짜), 방문을 세는 경로와 로그인한 브라우저 판별.
- 서버 응답: 합성 localhost(webpack dev, 공개 판본 두 개와 필명을 돌려주는 가짜 Supabase REST). curl로 홈·서재·자기소개·데이터 이용 안내·집필실·독서 화면·설정집·없는 작품 주소의 `<head>`를 읽었다. 제목·소개·canonical·og 태그가 모두 `<head>` 안에 있고, 소개가 없는 작품은 본문 첫 문단(150자, 말줄임표)을 쓰며, 없는 작품 주소와 설정이 없는 설정집·집필실은 noindex다. 독서 화면의 og:image는 작품별 그림 주소, 다른 화면은 `/opengraph-image`다. sitemap은 여섯 주소(설정이 없는 작품의 설정집 제외)를 냈다.
- 미리보기 그림: 짧은 제목과 부제, 33자 제목 두 경우의 PNG(1200×630)를 눈으로 확인했다. 긴 제목은 글자를 줄여 세 줄 안에 들어가고 오른쪽 궤도 무늬와 겹치지 않게 글 너비를 720px로 묶었다.
- 브라우저: Chromium 1280px·360px. 서재에서 작품을 눌러 독서 화면으로 가면 탭 제목이 작품 제목으로, 뒤로 가면 `서재 · Orbis Tertius`로 바뀐다. 페이지 오류 0. 개발 실행의 통계 스크립트 기록으로 서재 방문은 전송 대상, 집필실 방문과 로그인 토큰이 있는 브라우저의 서재 방문은 `beforeSend`에서 제외됨을 확인했다(개발 실행은 실제로 보내지 않는다).
- 운영 빌드: CI와 같은 글꼴 응답으로 `pnpm build`한 뒤 `VERCEL_ENV=production`과 가짜 운영 도메인으로 `next start`를 띄웠다. robots가 전체 허용·`/api/`·`/auth/` 제외·sitemap 주소를 내고, sitemap과 canonical·og 주소가 그 도메인으로 나오며, 독서 화면은 `index, follow`, 집필실과 없는 작품 주소는 noindex다. 그림 경로 두 곳의 빌드 추적 목록에 마루 부리 Regular·Bold가 들어 있고 그림이 200 PNG로 나온다. 개발 실행에서는 운영 배포가 아니므로 robots가 전체 차단, 모든 화면이 noindex다.
- 그 밖: 타입 검사, Node 단위 전체, 바뀐 파일 Anti Slop, `pnpm docs:check`.
- 미확인: Vercel 배포에서의 운영 도메인 값과 그림, 카카오톡·X·Slack의 실제 미리보기, Google·네이버 등록과 색인, Vercel 대시보드에서 통계를 켠 뒤의 실제 수집, Safari·Firefox, CI·운영.

## 2026-11-15 — 제목·문단으로 바꾼 목록 항목은 목록 밖으로

- 기준 main `76d50c6`. 사용자 보고: 같은 날 앞선 수정 뒤 하위 항목을 제목으로 바꿔도 들여쓴 채 남는다. 앞선 수정은 바꾼 줄을 상위 항목 안에 두었다. [`blockStyle`](src/lib/editor-block-style.ts)을 바꿔, 바꾼 줄과 그 뒤에 딸린 내용을 한 단계씩 끌어올려 목록 밖(목록이 놓인 곳의 왼쪽 끝)까지 내보낸다. 인용 안의 목록은 인용 안에 남는다. 읽은 안내: [편집 도구](docs/editor-tools.md#문자문단)·[본문 우클릭](docs/editor-context-menu.md)·[실제 조작 검증](docs/interaction-verification.md).
- 대상과 기대: 커서가 있는 목록 줄(선택 범위면 선택한 줄 모두). 바꾼 줄은 본문 왼쪽 끝의 제목·문단이 되고, 그 위의 항목은 구조와 화면 위치가 그대로다. 그 아래 같은 단계의 항목과 그 줄의 하위 항목은 뒤따르는 한 목록이 된다(부모가 없어져 한 단계 이상 올라옴). 본문 JSON에 저장되는 편집이며 도구 모음·우클릭에서 바꾼 것은 실행 취소 한 번으로 돌아온다.
- 단위: [`editor-block-style.test.ts`](tests/editor-block-style.test.ts) 7개. 글머리·번호·체크리스트의 가운데·첫·마지막 하위 항목, 셋째 단계 항목, 하위 항목을 가진 항목(종류가 다른 목록은 합치지 않음), 여러 항목 선택, 항목의 둘째 블록과 앞선 수정이 항목 안에 남긴 제목, 인용 안의 목록, 목록 밖 문단·제목·인용의 기존 동작과 정렬·들여쓰기 유지.
- 브라우저: 합성 localhost(webpack dev, 가로챈 Supabase), Chromium 1280px·360px, 보라 라이트. [`list-item-style.mjs`](tests/browser/list-item-style.mjs)가 실제 클릭·우클릭·키보드로 집필실 원고(글머리 목록), 노트(체크리스트), 노트(번호 목록)를 확인했다. 도구 모음 제목 1·2·3, 우클릭 제목 2·일반 문단(그 뒤 메뉴의 **일반 문단**은 비활성), `/h2`, 첫·마지막 하위 항목, 하위 항목을 가진 상위 항목. 매번 저장된 본문 구조와 화면 위치(바꾼 줄은 앞 문단과 같은 왼쪽 끝, 위 항목은 제자리, 아래 항목은 최상위 항목과 같은 위치), Ctrl+Z 복귀를 보고, 원고는 새로고침 뒤에도 유지되는지 확인했다. 페이지 오류 0.
- 함께 확인한 질문(코드 변경 없음): 집필실과 노트는 같은 편집기이고 간격만 다르다. 18px 기준 원고는 줄 높이 36px·문단 아래 21.6px(원고 표시 설정의 줄간격 2·문단 간격 1.2줄), 노트는 33.3px·10.8px(고정 1.85·0.6em)로 재었다. 목록 항목도 문단 간격을 따르므로 원고 쪽 목록이 더 성기다. Tab 들여쓰기는 여섯 단계까지 실제로 들어갔고 단계마다 25px씩 깊어진다. 기호만 점·빈 원·네모 뒤로 계속 네모다.
- 그 밖: 타입 검사, Node 단위 317개, 바뀐 파일 Anti Slop, `pnpm docs:check` 통과. 기존 [`note-inline-commands.mjs`](tests/browser/note-inline-commands.mjs)는 네 번 돌려 세 번 통과했다. 다른 검사 직후에 돌린 첫 실행은 실패했는데 출력을 남기지 못해 원인은 확인하지 못했다.
- 바꾸지 않은 기존 동작: 목록 항목은 도구 모음에 **본문**으로 표시되어 같은 값을 다시 골라도 아무 일도 없다. 목록 항목 안에서 `## ` 입력은 제목으로 바뀌지 않는다. 번호 목록은 나뉜 뒤쪽 목록 번호가 1부터 다시 시작한다.
- 새 색·모양·배치가 없어 다른 색 계열은 다시 보지 않았다. 미확인: Safari·Firefox·터치, 분할 창(같은 부품이라 따로 돌리지 않음), CI·운영.

## 2026-11-15 — 하위 목록 항목의 문단 스타일 변경

- 기준 main `1e863ce`. 원인: Tiptap의 `setParagraph`·`setHeading`은 목록 항목의 첫 문단을 바로 바꿀 수 없으면 `clearNodes`로 넘어가는데, 이 명령이 커서의 모든 상위 노드를 차례로 끌어올려 하위 목록 전체가 한 단계 올라갔다. 세 진입점(도구 모음 **문단 스타일**, 우클릭 **문단 스타일**, `/` 명령)을 [`blockStyle`](src/lib/editor-block-style.ts)로 바꿔, 목록 안에서는 선택한 항목만 목록에서 빼고 문단 종류를 바꾼다. 목록 밖에서는 기존 명령을 그대로 부른다. 읽은 안내: [편집 도구](docs/editor-tools.md#문자문단)·[본문 우클릭](docs/editor-context-menu.md)·[실제 조작 검증](docs/interaction-verification.md).
- 대상과 기대: 커서가 있는 목록 항목 하나(선택 범위면 선택한 줄 모두). 바꾼 항목은 상위 항목 안의 제목·문단이 되고, 같은 단계의 앞뒤 항목은 구조와 화면의 왼쪽 위치가 그대로다. 본문 JSON에 저장되는 편집이며 도구 모음·우클릭에서 바꾼 것은 실행 취소 한 번으로 돌아온다(`/` 명령은 입력한 글자까지 여러 번).
- 단위: [`editor-block-style.test.ts`](tests/editor-block-style.test.ts) 6개. 글머리·번호·체크리스트의 가운데·첫·마지막 하위 항목, 하위 항목을 가진 상위 항목, 여러 항목 선택, 항목의 둘째 문단(제목은 제자리에서, 일반 문단은 변화 없음), 목록 밖 문단·제목·인용의 기존 동작과 정렬·들여쓰기 유지.
- 브라우저: 합성 localhost(webpack dev, 가로챈 Supabase), Chromium 1280px·360px, 보라 라이트. [`list-item-style.mjs`](tests/browser/list-item-style.mjs)가 실제 클릭·우클릭·키보드로 집필실 원고(글머리 목록), 노트(체크리스트), 노트(번호 목록)를 확인했다. 도구 모음에서 제목 1·2·3, 우클릭에서 제목 2·일반 문단(두 번 눌러도 그대로), `/h2` 명령, 첫·마지막 하위 항목, 하위 항목을 가진 상위 항목. 매번 저장된 본문 구조와 앞뒤 항목의 화면 왼쪽 위치가 그대로인지, Ctrl+Z로 원래 구조로 돌아오는지 보고, 원고는 새로고침 뒤에도 유지되는지 확인했다. 페이지 오류 0.
- 회귀 확인: 같은 검사를 수정 전 코드에 돌리면 첫 단계(도구 모음 제목 2)에서 실패한다. 화면에서도 앞뒤 항목이 최상위 목록으로 올라간 것을 확인했다.
- 그 밖: 타입 검사, Node 단위 316개, 바뀐 파일 Anti Slop, `pnpm docs:check` 통과. 기존 [`note-inline-commands.mjs`](tests/browser/note-inline-commands.mjs) 통과. [`editor-position-menu.mjs`](tests/browser/editor-position-menu.mjs)와 [`studio-inline-commands.mjs`](tests/browser/studio-inline-commands.mjs)는 문단 스타일 단계를 지난 뒤 각주 입력칸 안내 문구(`각주 내용을 입력하세요`)를 찾다가 멈춘다. 이 문구는 main의 코드에 없어 이번 변경과 무관한 오래된 검사다(고치지 않음).
- 함께 본 기존 동작(바꾸지 않음): 목록 항목은 도구 모음에 **본문**으로 표시되어 같은 값을 다시 골라도 아무 일도 없다. 목록 항목 안에서 `## ` 입력은 제목으로 바뀌지 않고 글자로 남는다. 번호 목록은 가운데 항목이 빠지면 뒤쪽 목록 번호가 1부터 다시 시작한다. 하위 항목을 가진 항목을 빼면 올라온 하위 목록과 뒤따르는 목록이 이어 붙지 않고 두 목록으로 남는다.
- 새 색·모양·배치가 없어 다른 색 계열은 다시 보지 않았다. 미확인: Safari·Firefox·터치, 분할 창(같은 부품이라 따로 돌리지 않음), 독서 화면·책 내보내기에서 목록 항목 안 제목의 모양, CI·운영.

## 2026-11-15 — 제목 글자를 선택하면 보이는 크기 표시

- 기준 main `af77a5c`. 바꾼 것은 편집 도구 크기 입력칸의 표시값과 **기본 크기로** 활성 조건뿐이다. 읽은 안내: [편집 도구](docs/editor-tools.md#글꼴크기)·[실제 조작 검증](docs/interaction-verification.md). 대상과 기대: 커서만 있으면 문단·제목 모두 **본문 크기**(기기 보기 설정) 그대로, 제목 글자를 선택하면 본문 크기 × 제목 배수를 0.5px 단위로, 저장 내용은 변화 없음.
- 환경: 합성 localhost(webpack dev, 가로챈 Supabase), Chromium 1280px·360px, 보라 라이트. 새 색·모양·배치가 없어 다른 색 계열은 다시 보지 않았다.
- 조작·관찰: [`heading-font-size.mjs`](tests/browser/heading-font-size.mjs)가 실제 클릭·드래그·키보드로 원고의 제목 1·2·3과 노트의 제목 2를 확인했다. 본문 18px에서 제목 글자를 드래그하면 `29`·`23.5`·`20.5`, 본문 문단은 `18`, 제목과 문단을 함께 드래그하면 `–`. 목록의 **기본 크기로**는 직접 준 크기가 없으면 꺼져 있고, 목록에서 32를 고르면 선택한 제목 글자만 32px가 되고 입력칸이 `32`, **기본 크기로**와 실행 취소는 각각 제목 크기로 되돌린다. 커서만 두고 본문 크기를 20으로 바꾸면 제목 2가 26px로 따라가고 선택 시 `26`, 노트 제목 2는 `23`. 본문 JSON에 `fontSize`가 남지 않고 `orbis-editor-preferences`만 20으로 바뀐다. 페이지 오류 0.
- 회귀 확인: 같은 검사를 수정 전 코드에 돌리면 제목 1 선택에서 `29`를 기다리다 실패한다(18 표시).
- 그 밖: 타입 검사, Node 단위 310개, 바뀐 파일 Anti Slop, `pnpm docs:check` 통과.
- 함께 본 기존 동작(바꾸지 않음): 독서 화면은 본문 속 제목(`h2`·`h3`·`h4`)에 크기 규칙이 없어 본문과 같은 크기·굵기로 그린다. 앱 CSS가 실린 페이지에 `.reading-body` 조각을 넣어 재 보니 19px 본문에서 세 제목 모두 19px·400이었다(실제 공개 장면으로는 확인하지 않음). 책 PDF는 제목을 본문의 1.48·1.36·1.24배로 그리고 글자에 준 크기는 그 위에 비율로 곱한다(`book-layout.ts`). 편집 화면의 1.6·1.3·1.15배와 서로 다르다.
- 미확인: Safari·Firefox·터치 선택, 분할 창(같은 부품이라 따로 돌리지 않음), CI·운영.

## 2026-11-14 — 작업 대화 문맥 관리

- 기준 main `14a6870`. 단위: [`agent-context.test.ts`](tests/agent-context.test.ts) 3개(예산 안에서는 그대로·오래된 결과부터 필요한 만큼만 줄이기·최근 네 묶음과 호출 ID·문서 ID 유지·짧은 결과 유지, 마지막 단계만 도구 없음과 알림 문구, 작업 기록의 반영·작업본·되돌림·변경 없음). 작업 대화 지침 검사에 새 문구 단언. 전체 Node 단위·타입·바뀐 파일 Anti Slop 통과.
- 브라우저: [`writing-agent.mjs`](tests/browser/writing-agent.mjs) quick(보라 한 계열, 1280/360px)이 17경우·페이지 오류 0·합성 모델 92회로 통과했다. 매 단계 실행되는 문맥 정리가 기존 실행·적용·되돌리기·합치기 흐름을 깨지 않는 회귀 확인이다. 합성 실행은 80단계·80,000자에 닿지 않아 마지막 단계와 결과 줄이기가 실제 Workflow 안에서 작동하는 것은 보지 못했다.
- 미확인: 실제 Vertex Gemini·Claude가 도구 없는 마지막 단계(`toolChoice: none`)와 줄인 결과로 답하는 모습, `[작업 기록]`을 답에 따라 쓰지 않는지. CI·운영 미확인.

## 2026-11-14 — 창작 파트너 지침 평가 반영

- 기준 main `b67f3ab`. 기본 지침 문장 다섯 곳과 revision만 바꿨다. 기본 지침 검사에 새 문구 단언을 더하고 바뀐 문구의 단언을 고쳤다. 전체 Node 단위 검사·타입 검사 통과.
- 미확인: 실제 Vertex 모델의 답. 애매한 질문에 인상부터 말하는지, 매 답 끝 가지가 줄었는지, 쓴 문장의 번역투가 줄었는지는 작가가 써 보고 판단해야 한다. 브라우저 검사는 다시 돌리지 않았다(화면·요청 구조 변경 없음). CI·운영 미확인.

## 2026-11-13 — 창작 프롬프트 리뷰: 하네스와 지침 맞추기

- 기준 main `e09d796`. 프롬프트 문구, revision, AI 질문 출력 한도만 바꿨다. 기본 지침·AI 질문 고정 규칙·작업 대화 지침 검사에 새 문구 단언을 더했고 출력 한도 검사를 8,192로 바꿨다. 전체 Node 307개·타입 검사·바뀐 파일 Anti Slop 통과.
- 미확인: 실제 Vertex 모델의 답. 2,200토큰에서 긴 답이 실제로 실패했는지는 운영 기록으로 확인하지 못했고(Gemini 생각 토큰이 한도에 든다는 제공자 동작에서 추론), 8,192토큰 답이 45초 안에 끝나는지도 모른다. 브라우저 검사는 다시 돌리지 않았다(화면·요청 구조 변경 없음). CI·운영 미확인.

## 2026-11-13 — 왕도·대중적인 요소를 청할 때의 지침

- 기준 main `751d983`. 기본 지침 문장 하나와 revision만 바꿨다. 기본 지침 검사에 새 문구의 단언을 더했고 전체 Node 단위 검사와 타입 검사가 통과했다.
- 미확인: 실제 Vertex 모델의 답. 왕도를 청했을 때 비틀지 않고 따라가는지는 작가가 써 보고 판단해야 한다. 브라우저 검사는 다시 돌리지 않았다(화면·요청 구조 변경 없음). CI·운영 미확인.

## 2026-11-13 — 창작 파트너 지침에 공동 저자 방향 추가

- 기준 main `2540bd4`. 기본 지침 문구와 revision만 바꿨다. 기본 지침 검사에 새 문구 네 개의 단언을 더했고 프리셋·작업 대화 단위 26개와 타입 검사가 통과했다.
- 미확인: 실제 Vertex 모델의 답. 이 문구가 대필을 줄이고 제안을 늘리는지는 작가가 써 보고 판단해야 한다. 브라우저 검사는 다시 돌리지 않았다(화면·요청 구조 변경 없음). CI·운영 미확인.

## 2026-11-13 — 창작 파트너 성격과 작업 대화 하네스 보강

- 기준 main `990a2b7`. 작가가 적어 준 창작 파트너 지침을 기본 성격으로 넣고, 작업 대화에 프리셋·스킬·문서 지도·열어 둔 문서를 전달하며, 검색 결과의 일치 대목과 이어 쓰기 변경을 더한다. 원고·DB 저장 형식과 마이그레이션은 없다.
- 단위: 전체 Node 307개 통과(이전 302개). 새 검사는 이어 쓰기(인용한 문단 뒤·문서 끝·빈 문서·여러 문단에 나오는 인용 거절·서식 보존·노트), 검색(제목 일치 우선·일치 대목과 그 위치에서 읽기·여러 검색어·빈 검색어 목록), 문서 지도(섹션·폴더 들여쓰기·ID·속성·예산 초과 안내·노트 공간), 에이전트 지침(실행 방식별 규칙·프리셋 JSON 인용·스킬·열어 둔 문서·프리셋이 제목 줄을 덧붙이지 못함), 요청의 `focusId` 형식이다. 기본 지침 검사는 창작 파트너 문구가 있고 이전의 고정 형식 문구가 없는지 본다. 타입 검사와 바뀐 파일 Anti Slop 통과.
- 브라우저: [`writing-agent.mjs`](tests/browser/writing-agent.mjs) quick(보라 한 계열, 1280/360px)이 17경우·페이지 오류 0·합성 모델 92회로 통과했다. 합성 모델의 실행 순서에 이어 쓰기 단계를 넣어 변경 창의 변경 후 글, 적용한 뒤 실제 편집기의 두 문단을 확인한다. 모델이 받은 시스템 지침에 실행 방식·창작 파트너 문구·작품 제목·문서 ID가 들어 있는지 요청 본문에서 확인한다. 문서를 연 채 작업 대화를 열고 질문하면 요청에 그 문서 ID가 실리고, 지침에 **열어 둔 문서** 제목이 들어가며, 작업 내역에는 **열어 둔 문서** 한 줄만 있고 작업 개수로 세지 않는 것을 집필실(두 폭)과 노트(360px)에서 확인한다.
- 첫 실행은 기존 단언 한 곳(대화 질문이 하나라고 가정한 선택자)이 질문이 둘이 되면서 실패해 선택자를 고쳤다. 둘째 실행은 검사 중에 소스를 고쳐 개발 서버가 다시 읽으면서 이동이 끊겨 실패했고, 소스를 건드리지 않은 뒤의 세 번은 모두 통과했다. 마지막 실행은 최종 소스 기준이다.
- 화면: 작업 내역의 **열어 둔 문서** 줄을 1280·360px 스크린샷으로 직접 봤다. 제목과 문서 칩이 붙어 보여 간격 8px을 더하고 다시 찍어 확인했다. 새 화면·새 모양은 없어 54테마 전체는 돌리지 않았다.
- 프리셋 편집 화면의 회귀로 [`ai-limits-copy.mjs`](tests/browser/ai-limits-copy.mjs)를 로컬 개발 서버에서 돌려 통과했다(표시 108경우·오류 0).
- 미확인: 실제 Vertex 모델의 답. 합성 모델은 정해진 순서로 도구를 부르므로 새 지침이 말투·도구 사용·이어 쓰기 선택을 실제로 어떻게 바꾸는지는 보지 못했다. Gemini·Claude가 `insert` 변경 명세(널 허용 `after`)를 받아들이는지도 실제 호출로는 확인하지 못했다. CI·운영 화면·WebKit·실기기 미확인.

## 2026-11-13 — 맡겨 실행 중 다른 곳에서 쓴 글 합치기

- 기준 main `c7122be` + 리뷰 수정 `3f8a9b1`. 리뷰에서 재현한 저장 충돌(작품을 맡겨 실행하고 노트에서 입력)을 범위 단위 합치기로 없앤다.
- 단위: `agentCommitJoiner` 검사 3개(작품 범위·노트 범위 합치기, 범위 안 편집·서버 범위 불일치 거절, 합친 범위 해시가 `applied_hash`와 같음)를 추가했다. 전체 Node 302개·타입·바뀐 파일 Anti Slop 통과.
- 브라우저: [`writing-agent.mjs`](tests/browser/writing-agent.mjs)에 세 경우를 추가했다. (1) 노트 저장 요청을 붙잡아 둔 채 작품 맡겨 실행을 끝낸 뒤 풀면 충돌 창 없이 노트 글과 에이전트 문서가 모두 서버에 남고, 노트 편집기 초점이 유지돼 이어 쓴 글도 저장되며, 그 뒤 되돌리기 API가 200이다. (2) 저장을 끊은 채 쓰고 맡겨 실행을 끝낸 뒤 새로고침하면 충돌 창 없이 열리고 이어 쓴 글과 에이전트 문서가 서버에 남는다. (3) 노트 공간을 맡기고 그 공간의 노트를 고치면 기존 저장 충돌 창이 뜬다. quick(보라 한 계열, 1280/360px) 17경우·오류 0·합성 모델 81회.
- 같은 검사를 합치기를 끈 코드로 돌려 (1)에서 저장 충돌 창이 뜨며 실패하는 것을 확인했다.
- 실제 Next 개발 서버·Workflow·SDK를 쓰고 Supabase·모델 응답은 합성이다. 미확인: CI·운영 화면·실제 Supabase Realtime 알림 경로·실제 Vertex 모델·WebKit·실기기·OS 한글 IME 조합 중 합치기. 54테마 전체가 아니라 quick만 돌렸다(화면 모양 변경 없음).

## 2026-11-12 — main 리뷰: 작업 내역 문서 이름·문장 속 @

- 기준 main `c7122be`(PR #114~#116). 리뷰 중 작성자의 [`writing-agent.mjs`](tests/browser/writing-agent.mjs) quick(보라 한 계열, 1280/360px)이 변경 전 코드에서 17경우·오류 0·합성 모델 57회로 통과하는 것을 먼저 확인했다. 타입 검사와 단위 298개도 통과했다.
- 직접 찍은 1280·360px 대화 화면에서 **문장 수정** 단계가 문서 ID(`970a1442-…`)로 표시되는 것을 봤다. 단계 기록이 제목 없는 작업의 `detail`에 ID를 넣고 있었다. 작업본의 문서·폴더 제목을 넣도록 바꾸고 같은 검사에 `문장 수정` 단계의 `detail`이 `에이전트 개요`인지 단언을 더했다. quick 17경우·오류 0으로 통과했다.
- `chatMentionQuery`가 "SNS에서 @username 같은 표기는 어떻게 써?" 전체를 자료 질의로 읽어 결과 없는 목록이 열린 채 Enter가 전송되지 않는 것을 함수 호출로 확인했다. `@` 뒤 글에 공백이 있고 일치 자료가 없으면 목록을 닫는다. 단위 검사 한 개와 브라우저 단언(문장 입력 뒤 목록 없음)을 더했다. 이 변경으로 같은 검사의 360px 흐름에서 문장 입력 뒤 누르던 Esc가 참고 패널 서랍을 닫아 전송 대기에서 멈췄고(첫 실행 실패), 필요 없어진 Esc를 목록 닫힘 단언으로 바꾼 뒤 `KOSMOS_CHAT_MENTIONS_ONLY=1` quick 두 폭 × 집필실/노트 16경우·오류 0·합성 모델 14회로 통과했다. 그 사이 한 번은 앞선 실패가 남긴 개발 서버가 포트를 잡고 있어 시작하지 못했고 서버를 정리한 뒤 다시 실행했다.
- 리뷰에서 재현했지만 고치지 않은 동작: 작품에 **맡겨 실행**을 요청하고 노트에서 계속 입력하면, 에이전트 반영(서버 버전 3) 뒤 다음 자동 저장이 **저장 충돌**로 멈춘다(입력 105자 중 서버 41자, 에이전트가 만든 문서는 서버에만 있음). 합성 환경에는 실시간 구독이 없어 운영과 시점이 다를 수 있다.
- 미확인: CI·운영 화면·실제 Vertex 모델·WebKit·실기기. 54테마 전체가 아니라 quick(한 계열)만 돌렸다.

## 2026-11-12 — AI 대화 @ 참고 자료

- PR #115를 main `fc7998f`에 병합하고 PR/main CI·운영 `dpl_HgTVZz9vhXaiZ3CyCUQcRUTLbPPH` READY를 확인했다. 운영 프런트엔드와 합성 API/DB/모델을 연결한 Chromium 검사에서 집필실 전체 흐름을 통과했으나 노트의 체크박스 창 Esc→질문 입력에서 이전 버튼의 늦은 초점 복귀가 메뉴를 닫았다. 기존 Popover의 onReturnFocus 보호를 AI 참고 자료에 연결했다. 후속 로컬 Chromium 두 폭·16경우·합성 모델 14회·페이지 오류 0과 타입·린트·문서를 통과했다. 후속 운영 검사 결과는 PR에 별도로 기록한다. 실제 작가 자료·설정은 쓰지 않았으며 유료 호출도 없다.

- 기준 main `ab60691`. 노트·집필실의 공유 AI 질문 칸에서 자료를 검색하고 기존 체크박스의 자료 ID 선택에 연결한다. 집필실의 명시적 참고 자료 범위에 개인 노트를 추가하며 다른 작품 문서·삭제/없는 ID는 거절한다. DB·원고 스키마·백업 형식은 바꾸지 않는다.
- 집필실의 노트 자료 거절을 기존 코드에서 실패로 확인한 뒤 수정했다. 전체 Node 298개와 공백/UTF-16 보존을 추가한 최종 핵심 8개·타입·Anti Slop을 통과했다.
- 실제 Next.js/SDK와 합성 Supabase/PGlite/모델 서비스에서 AI 대화 전용 `KOSMOS_CHAT_MENTIONS_ONLY=1` 모드를 실행했다. 최종 두 폭(1280/360px) × 54개 테마의 328경우(자료 검색 216·모델 설정 108·전송 흐름 4), 합성 모델 14회·페이지 오류 0을 확인했다. 커서 뒤 문장·키보드/포인터 선택·초점·체크박스 해제/중복 선택·같은 제목/다른 경로·이메일/결과 없음·Esc/Tab·합성 composition/Shift+Enter와 실제 Vertex 요청 본문의 선택 노트 전문/미선택 노트 제외를 검사했다. 긴 제목의 실제 계산 스타일(4px 패딩·말줄임)과 화면 경계를 확인했고 360px 노트·1280px 집필실 화면을 직접 봤다.
- 선택 후 이어 쓰면 메뉴가 다시 열리는 실패를 별도 Chromium 검사에서 재현하고 고른 제목 뒤의 입력을 유지하도록 수정했다. 위 최종 328경우는 이 수정을 포함한다. 기존 통합 에이전트 UI 실행은 AI 대화 두 공간을 통과한 뒤 에이전트 전송 후 초점 복귀 단언에서 실패했다. 이번 변경의 UI 증거는 공유 AI 대화 전용 모드이며 에이전트 UI 전체 통과를 주장하지 않는다.
- 로컬 최적화 Webpack 빌드(테스트 글꼴, 35단계·1 Workflow)를 통과했다. CI·운영 배포는 이 기록 시점에 미검증이며 이후 결과는 PR에 별도로 기록한다. 실제 모델·실기기·OS 한글 IME·WebKit은 미검증이다. 합성 입력/DB만 사용했고 실제 원고를 쓰거나 유료 모델을 호출하지 않았다. [증거](docs/evidence/ai-chat-mentions-2026-11-12.json).

## 2026-11-12 — Gemini·Claude 여러 모델 선택

- 기준 PR #114 `2556223`, main `2c111c9`. 모델 목록·기본값·대화별 선택을 추가하고 Vertex 통합을 유지한다. 개인 프로젝트 `orbiter-ai` 사용은 사용자 확인, Opus 5.5 접근 승인은 사용자 보고다. Production 변수 7개의 이름/범위 등록은 메타데이터로 확인했다. 실제 값이나 GCP 호출 성공을 확인했다는 뜻은 아니다.
- 새 목록 검사 2개가 이전 코드에서 실패했고 목록 저장·선택/기본값 보존·중복/잘못된 ID/크기 거절·이전 쿠키 읽기를 구현한 뒤 통과했다. 전체 Node 295개와 타입·Anti Slop을 통과했다.
- 실제 로컬 Next.js + Workflow + SDK + 합성 PGlite/Supabase/모델 서비스에서 두 폭(1280/360) × 54개 테마의 설정/작업 대화 등 433경우, 합성 모델 57회·페이지 오류 0을 확인했다. Gemini·Claude의 두 번째 모델 선택→실제 Vertex 요청 경로·응답 모델 ID, 문서/노트/커서 질문, 에이전트 모델 고정·활성 시 잠금, 생성/수정/반영/되돌리기/재접속과 기존 상태 보호를 검증했다.
- 최종 간격 정리와 200자 모델 ID를 추가해 두 폭 빠른 검사 17경우·합성 모델 57회·페이지 오류 0도 통과했다. 설정·대화·커서·에이전트의 실제 모델 메뉴 경계/가로 넘침을 확인했다. 기본값 복구와 이전 모델 하나만 저장한 설정도 검사했다. 예전 원고 검토 UI는 현재 앱에서 마운트하지 않으며 그 API 경로는 Node 검사로 확인했다.
- 로컬 최적화 빌드는 Google 다운로드를 대체한 테스트 글꼴 응답으로 통과했다(35단계·1 Workflow). 실제 Google 글꼴은 Vercel 빌드에서 구분한다. [증거](docs/evidence/ai-models-2026-11-12.json).
- `ddde8e9`의 [PR CI](https://github.com/inf1si/Kosmos/actions/runs/43220012596)와 실제 Google Fonts를 받는 [Vercel 미리보기](https://vercel.com/kosmos42/kosmos/8CZxFj8Z8xj2T3bzuwJKaZBUYx48)가 성공했다.
- 운영 Supabase에 `personal_writing_agent`를 원격 버전 `20261112124759`로 적용했다(저장소 파일 버전 `20261109135502`). 세 테이블 RLS·소유자 읽기·브라우저 쓰기/익명 읽기/RPC 실행 거절·service_role 전용 invoker RPC를 확인했다. 합성 계정/작업공간을 한 트랜잭션에 만들고 역할별 접근·실행 소유권·단계 중복·버전 충돌·반영 중복·복구·재반영 차단을 검사한 뒤 모두 롤백했다. 이후 세 테이블은 0행이며 실제 원고/계정 자료는 바꾸지 않았다. 보안 advisor는 새 항목 없이 기존 2개 INFO·8개 WARN을 유지했다.
- 이 기록 시점의 운영 코드 배포·실제 GCP IAM 추론·모델별 품질/요금·WebKit/실기기는 미검증이다. 배포 이후 결과는 [PR #114](https://github.com/inf1si/Kosmos/pull/114)에 별도로 기록한다. 모델 목록 저장만으로 Model Garden 권한을 부여하지 않는다.


## 2026-11-09 — Vertex AI 통합

- 기준: 개인 집필 작업 대화 브랜치 `1590994`, 사용자 지정 GCP 프로젝트 `orbiter-ai`. 일반 문서·노트·커서 AI와 에이전트의 전송을 Vertex로 통일한다.
- 로컬 Node 전체 290개와 별도 GCP 설정 스크립트 검사 2개를 통과했다. 실제 SDK의 Gemini/Claude 구조화 출력·Claude JSON 도구 출력·중단 거절·대화 역할·전체 원고/자료 전송·권한/시점 검사를 확인했다. 모델 선택 암호화·만료·계정 구분·직접 키 입력 거절·기존 키 쿠키 무시/삭제도 확인했다.
- GCP 스크립트는 모의 gcloud로 API 활성화·최소 역할·Production 주체/전용 audience·재실행·미결제/잘못된 프로젝트 중단을 검사했다. 실제 IAM 생성 검사가 아니다.
- 로컬 Chromium 실제 Next/Workflow의 빠른 검사에서 문서/노트의 일반 대화·커서 AI·두 모델 설정 저장·작업본 반영/복구 흐름을 수행했다. 최종 전체 표시/조작 433경우(54개 테마 × 두 폭 × 작업 대화 세 보기·모델 설정 + API 흐름)·합성 모델 57회·페이지 오류 0과 최적화 빌드(로컬 글꼴 응답, 35단계·1 Workflow)를 통과했다. [증거](docs/evidence/vertex-ai-2026-11-09.json). 처음 확대한 검사는 테스트의 빈 tools 접근 때문에 마지막 단언에서 실패했고 빈 목록을 처리하도록 고쳤다. 다음 동시 개발 실행에서는 Next.js의 초기 스트리밍 hydration 오류와 테스트의 사이드바 준비 대기가 겹쳤다. 준비 대기를 추가하고 파일 변경 없이 전체를 다시 실행해 통과했다.
- Vertex 인증 라이브러리가 Workflow VM에 들어가던 개발 빌드 오류는 Node 실행 단계 안의 지연 로드와 도구 실행 모듈 분리로 고쳤다. 최종 타입·Anti Slop·문서 검사와 합성 실제 Workflow·빌드로 확인했다.
- 모델 초기화와 저장 모델의 실행 반영 단언을 추가한 최종 빠른 Chromium 검사 9경우·합성 모델 42회·페이지 오류 0 및 핵심 Node 13개도 통과했다. Claude 기본 모델 사용이 실제 입력칸에 반영되고 Gemini 선택 모델 ID가 durable run에 고정됨을 확인했다.
- 후속 오류 경계 검사에서 웹 조사 인증 실패의 상세 메시지가 그대로 전달되는 것을 합성 실패로 재현했다. 일반 대화/모델 실행과 같은 오류 경계를 적용해 상세 인증 오류와 원인 객체를 작업 실행에 넘기지 않도록 보완하고 후속 핵심 22개 검사를 통과했다. `b0c57ec`의 CI 및 실제 Google Fonts를 받는 Vercel 미리보기 빌드도 성공했으며 오류 경계 후속 커밋의 검사는 PR #114에서 별도로 확인한다.
- 운영 GCP 관리자 인증이 없어 설정 스크립트·모델 허용·WIF 연결은 실행하지 않았다. 실제 유료 응답·요금·외부 URL 읽기·운영 migration·배포·재개·DB 재난 복구·WebKit·실기기는 미검증이다. [연결 절차](docs/vertex-ai.md).


## 2026-11-09 — 개인 집필 작업 대화

- 시작 기준 main `2c111c9`. 목표는 이어지는 작업 세션에서 자료 탐색·문서/폴더 생성·부분 수정·구조 정리·기억·Gemini 웹 조사를 수행하고 검토/자동 반영·되돌리기로 연결하는 것이다. [구현 계약](docs/writing-agent.md).
- 실제 PGlite에 새 migration을 적용하는 단위 검사와 전체 Node 검사 **292개**가 통과했다. 범위 격리·원본 불변 작업본·자신이 생성한 문서 재수정·서식/각주 보존·중복 인용 거절·문맥 관리·삭제된 출처 제외·공개 URL 검증·RLS·서버 전용 함수·중복 기록·버전 충돌·반영 전 복구 이력·취소 후 쓰기 차단/이미 반영한 변경 되돌리기·격리한 SQL 환경에서 허용 목록 제거 후 이력 보존/읽기 차단을 포함한다. 기존 계정 테이블의 삭제 절차 전체를 시험한 것은 아니다.
- 로컬 실제 Next.js·Workflow·AI SDK에 합성 인증/모델과 PGlite 기반 Supabase HTTP 서비스를 연결한 브라우저 검사를 수행했다. 초기 검사에서 중복 Workflow 시작과 익명 단계 등록 누락을 발견해 시작 토큰/실행 ID 보관·이름 있는 단계로 고쳤다. 적용 후 JSONB 필드 순서에 의한 잘못된 충돌도 재현해 정규화 해시로 고쳤다. 실제 작가 자료·유료 제공자는 사용하지 않았다.
- 최종 [`writing-agent.mjs`](tests/browser/writing-agent.mjs)는 1280/360px × 54테마 조합 × 대화/변경/기억의 **324개 표시 경우**, 메뉴와 모바일 대화 선택/새 대화/내보내기의 실제 경계, 원고 적용·편집기 열기·기억 삭제·되돌리기·새로고침, 노트의 자동 반영/다시 열기/출처 이동, OpenAI·Claude·Gemini 세 요청 형식의 도구 호출, 논의 모드·중복 요청·취소·취소 직후 복구·오래된 원고 거절·내보내기·인증/Origin 차단을 통과했다. 합성 모델 전송 55회·페이지 오류 0. [증거 요약](docs/evidence/writing-agent-2026-11-09.json).
- 화면을 직접 보고 모바일의 고정 높이 도구 줄에 대화 선택/새 대화/내보내기가 잘리는 것을 고쳤다. 최종 검사는 이 버튼들이 도구 줄 안에 온전히 있는지를 모든 테마에서 단언한다. 보라·사이버·궤도 PC/모바일 화면과 실제 열린 원고를 직접 확인했다. 글꼴은 아래 로컬 대체 응답을 사용했다.
- `NEXT_FONT_GOOGLE_MOCKED_RESPONSES=.../tests/fixtures/agent-fonts.cjs pnpm build --webpack`의 최적화 빌드가 성공했다(33개 단계·1개 Workflow와 API/생성 route 포함). 실제 Google 글꼴 다운로드를 대체한 검사이며 기본 글꼴 빌드 성공으로 기록하지 않는다.
- 타입·Anti Slop·문서 링크/변경 범위 검사를 통과했다. 실행 중에는 방식·제공자·웹 조사 설정을 잠가 다음 요청의 설정과 현재 실행 권한이 엇갈리지 않도록 했고 추가 두 폭 빠른 검사 13경우·오류 0으로 확인했다. 실제 JSON 파일 다운로드·새 대화 초기화/초점·이전 세션 재선택도 단독 빠른 검사 7경우·오류 0으로 확인했다.
- 최초 PR CI는 Node 290개·린트·문서 검사 뒤 Turbopack의 `next/font/google queries have exactly one entry` 오류로 실패했다. Vercel 미리보기 빌드는 성공했다. 기본 빌드 명령을 `next build --webpack`으로 고정했다. 후속 CI 결과는 PR #114의 해당 커밋 검사로 확인한다. 로컬 일반 Webpack 빌드는 Google 글꼴 다운로드 오류로 실패했다. 테스트용 글꼴 응답을 쓰는 검사와 실제 글꼴 빌드는 구분한다. 임시 글꼴은 레이아웃·조작 검사용이며 운영 설정에 포함하지 않는다.
- Webpack으로 바꾼 두 번째 CI와 Vercel 빌드에서도 Google의 확장자 없는 `/l/font?kit=...` 파일에 `next/font` 로더가 `Cannot read properties of null (reading '1')`로 실패했다. `patchedDependencies`로 URL 확장자가 없을 때 파일의 실제 헤더에서 형식을 판별하게 보완했다. [`google-font-build.test.ts`](tests/google-font-build.test.ts)는 패치를 제거한 Next에서 같은 TypeError를 재현했고 다시 설치하면 확장자 유무와 관계없이 원본 WOFF2 바이트 그대로 출력·잘못된 파일 거절을 통과했다. 테스트 글꼴 CSS의 `src: url`도 실제 Next 파서가 읽는 형식으로 맞췄다.
- 로더 패치를 포함한 `acc88a1`의 Vercel 실제 Google 글꼴 빌드는 성공했다. 같은 커밋의 GitHub CI는 검사 291개 뒤 Google 접속이 `ECONNREFUSED`로 거절되어 실패했다. CI 빌드에는 로컬 글꼴 응답만 지정하고 실제 글꼴 검증은 Vercel 체크로 구분한다. 두 검사 모두 성공해야 배포 빌드를 확인한 것으로 다룬다.
- 제공자에게 보내는 도구 명세의 최상위 `oneOf`를 구조 검사에서 실패로 재현했다. 변경 명령은 최상위 object 안의 `change` 필드로 감싸고 내부 분기는 `anyOf`로 제공한다. 서버의 명령 검증·원고 변경 묶음 형식은 그대로다. 되돌리기에서 같은 작품의 모든 문서가 최근 수정으로 표시되던 것도 실패로 재현하고 원래 문서 수정 시각을 보존하도록 고쳤다. 세 제공자 합성 서비스도 실제 전송 명세의 root object를 검사한다. 버린 작업본의 늦은 적용 요청을 SQL 회귀 검사에서 실패로 재현하고 API/SQL에서 차단했다. 버리기도 아직 미적용인 행에만 조건부로 기록하며 원격 되돌리기는 열린 대화에서 원고를 재조회한다. 접수 중 새 입력이 지워지지 않도록 입력/시작 버튼을 잠그고 접수 후 입력칸으로 초점을 돌린다. 요청 직전의 세션 사용자와 재조회한 DB 원고 ID도 기존 계정과 대조한다.
- 최종 명세/버리기/원격 되돌리기/입력 초점/계정 대조를 포함한 단독 빠른 브라우저 검사 7경우·합성 모델 45회·페이지 오류 0을 통과했다. 전체 Node 292개 이후 변경된 핵심 SQL/명세·글꼴 회귀 11개도 다시 통과했다. CI 컴파일에는 테스트 글꼴을 쓰고, 실제 Google 글꼴 빌드는 Vercel 검사를 기준으로 한다.
- 운영 DB migration·환경 변수·배포는 아직 적용하지 않았다. 운영 서버 제공자 키가 없어 실제 모델 답변·출처 정확도·지연·요금·외부 페이지 읽기·Vercel 재개·새 테이블의 클라우드 백업 복원, WebKit·실기기는 미검증이다. 전체 설계의 모든 위키·품질 기준을 통과했다는 뜻이 아니다.

## 2026-11-09 — 섹션 + 툴팁 겹침

- 기준 main `1f28e0d`. 사용자 보고: 새 작업공간 기본 섹션 **노트**의 `+` 툴팁이 "노트 노트 추가".
- [`note-spaces.mjs`](tests/browser/note-spaces.mjs)에 새 공간 섹션 `+`의 화면 읽기 이름 `노트 섹션에 노트 추가`와 툴팁 `노트 추가` 단언을 더했다(이전 코드에는 이 이름이 없어 단언이 성립하지 않는다; 이전 코드로 직접 돌려 보지는 않았다). 로컬 Chromium 개발 실행 quick 두 폭 16경우·오류 0, 전체 두 폭 × 54테마 432경우, 타입·변경 파일 Anti Slop·문서 검사를 통과했다.
- 미확인: CI·운영·WebKit·실기기.

## 2026-11-09 — 노트 작업공간 기억·추가 메뉴 통일

- 기준 main `dcc3695`. 목표: 노트 화면을 다시 열면 마지막 공간이 보이고, 노트 머리·노트 홈에서 지금 공간을 알 수 있으며, 집필실과 노트의 트리 머리 `+`가 같은 추가 메뉴를 연다.
- 공간 기억 단언을 처음 넣었을 때 360px에서 주소로 연 노트의 공간이 기억되지 않는 실패를 확인했다(선택 공간이 열린 노트를 따라가지 않음). 열린 노트의 공간으로 선택을 맞춘 뒤 통과했다.
- [`note-spaces.mjs`](tests/browser/note-spaces.mjs)에 노트 머리 공간 이름, 새로고침 뒤 기억, 노트 홈 강조, `+` 메뉴 항목(노트·폴더·섹션 추가)과 메뉴로 섹션 만들기를 더했다. 로컬 Chromium(Webpack 개발 실행, 합성 인증/REST)에서 두 폭 × 54테마 432경우·오류 0·합성 저장 9/8회로 통과했다.
- [`document-rename.mjs`](tests/browser/document-rename.mjs)에 집필실 `+` 메뉴 항목, **문서 추가**가 연 문서의 섹션 최상위에 저장되는지, 폴더·섹션 폼 열기와 `+`로 초점 복귀, 두 폭 × 54테마 메뉴가 화면 안에 있고 글자가 잘리지 않는지를 더했다. 108경우 통과. 첫 실행은 다른 검사와 같은 개발 서버를 함께 쓰는 중 360px에서 페이지가 다시 로드되어 멈췄고, 단독 재실행에서 통과했다. 보라 라이트·카세트·사이버 다크·히치하이커 라이트 1280/360px 메뉴를 직접 봤다.
- `untitled-trash-sync.mjs`·`note-quick-capture.mjs` 회귀, 단위 281개·타입·Anti Slop(변경 파일)·문서 검사를 통과했다.
- 미확인: CI·운영 화면·WebKit·실기기.

## 2026-11-09 — 노트 작업공간 전환 메뉴 정리

- 기준 main `8895894`. 리뷰 중 1280·360px 스크린샷에서 전환 팝오버의 버튼 줄(`flex-wrap:nowrap`, 내용 폭 266px)이 왼쪽으로 넘쳐 **새 작업공간**이 잘리고, 현재 공간 강조 규칙이 `.studio-home` 안에만 있어 목록에서 현재 공간이 구별되지 않는 것을 계산 스타일로 확인했다.
- [`note-spaces.mjs`](tests/browser/note-spaces.mjs)에 54테마 × 두 폭마다 메뉴 버튼이 메뉴 안에 있는지, 현재 공간 배경이 다른 항목과 다른지, 공간·섹션이 하나씩일 때 이동 메뉴가 없는지 단언을 더했다. 로컬 Chromium(Webpack 개발 실행, 합성 인증/REST)에서 432경우·오류 0으로 통과했고 보라 다크·카세트 라이트·사이버 다크 1280/360px 메뉴를 직접 봤다.
- 공용 `useDismiss`로 옮긴 집필실 메뉴는 `editor-tabs.mjs`(quick)·`work-shelves.mjs`·`note-quick-capture.mjs`가 통과했다. 타입·Anti Slop(변경 파일)·문서 검사를 통과했다.
- 미확인: CI·운영 화면·WebKit·실기기.

## 2026-11-09 — 노트 작업공간과 섹션

- 기준 main `e772aae`. 같은 계정 안에서 노트의 공간·섹션·폴더·문서 구조를 확장한다. 노트 UUID·본문·첨부·AI 대화·작품 연결은 보존하며 공개 범위는 유지한다. 기존 노트/템플릿/백업 호환과 이전 탭의 누락 저장 방지를 함께 다룬다.
- 초기 공간 팝오버에서 이름 폼으로 전환할 때 초점 복귀로 폼이 닫히는 것을 브라우저에서 재현해, 닫힘 정리 후 폼을 열도록 바꿨다. 노트 위치가 기본 공간으로만 돌아가던 폴더 휴지통 경로도 공간별 구조로 연결했다. 기존 삭제 검사 기대값과 브라우저의 이전 형식 합성 폴더에 새 소속 필드를 반영했다.
- 로컬 전체 Node 280개·타입·전체 Anti Slop·문서 검사를 통과했다. 이후 빠른 메모 경계를 추가로 재현/보완하고 이전의 빈 백업도 공간 이름·섹션을 유지하도록 보완한 최종 핵심/참조 66개(PGlite 이전 탭·다른 섹션 부모·이전/새 백업, 실제 ZIP 왕복 포함)·타입·전체 린트를 통과했다. 기본 공간은 비고 다른 공간에만 문서가 있을 때 빠른 메모가 잘못된 형제 ID로 실패하는 red를 확인하고, 대상 섹션의 형제만 고르도록 보완한 뒤 통과했다.
- Chromium Webpack 개발 실행에서 합성 인증/REST로 공간 만들기·빈 공간·섹션/폴더/노트 추가·문서/폴더 하위 구조 이동·기존 참조 미리보기·공간 범위 검색/구절 이동·새로고침·빈 이름·공간 삭제 후 기본 공간에 내용 보존을 확인했다. 두 폭(1280/360px) × 54테마 × 트리/공간 선택/이름 폼/검색의 432개 표시 경우, 페이지 오류 0·각 폭 합성 저장 8회로 통과했다. `test-results/note-spaces/`가 증거다. 추가 보드 포인터 드래그로 다른 공간 이동을 확인한 quick도 두 폭/16개 표시 경우·오류 0·합성 저장 9/8회로 통과했다(`test-results/note-spaces-board/`). 새 서버의 최종 전체 432개 표시 경우도 오류 0·합성 저장 9/8회로 통과했다(`test-results/note-spaces-final/`). 이전 최종 실행은 로컬 개발 서버가 종료되어 실패했고 정상 서버에서 새 세션으로 검사했다. 모바일 궤도 다크 이름 입력과 보라 다크 검색을 직접 봤다.
- 최종 보완 뒤 새 작업공간 quick은 두 폭/16개 표시 경우·오류 0·합성 저장 9/8회로 통과했다(`test-results/note-spaces-final-quick/`). 기존 빠른 메모 UI 회귀도 노트 5개·합성 저장 4회·원고 들여쓰기 18px 유지·오류 0으로 통과했다(`test-results/note-spaces-capture/`). 기존 `notes-search.mjs` quick은 두 폭/두 공간의 8개 경우·오류/원고 쓰기 0회로 통과했다. `note-ideation.mjs`의 기존 보드·체크리스트·이미지·링크/백링크·ENEX 가져오기·폴더→작품 흐름도 합성 노트 6개·작품 3개·저장 4회·페이지 오류 0으로 통과했다.
- 운영 DB에 CLI로 파일을 생성한 `20261108083801_note_spaces_guard.sql`을 적용했다. 실제 함수/트리거를 쓰는 임시 합성 테이블의 transaction에서 이전 탭의 메타데이터 누락·다른 섹션 부모를 거절하고 정상 이동을 저장한 뒤 rollback했다. 트리거 설치·anon 직접 실행 불가를 확인했으며 실제 작가 자료는 바꾸지 않았다. 보안 advisor는 전후 동일한 3종(1 INFO·2 WARN)이었다. 기존 RLS·노트/대화·휴지통 보호는 유지한다.
- [PR #110](https://github.com/inf1si/Kosmos/pull/110)의 `d33384f`를 main `3dff6abdaa073d6bc1cf3368a3ed0805865ffbb4`에 병합했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/42494154800)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/42494410891)의 전체 281개 검사·기본 빌드·타입·문서·age·전체 린트를 통과했다. 프리뷰 `dpl_HX3DrkuzuLETi3KhLTuKi5HAm4Gy` READY와 정확한 SHA를 확인했다.
- 정확한 main SHA의 운영 `dpl_8Qkfykk7oRdwzbLtG3m5HXHwC4hk` READY와 www/root/기존 Vercel 별칭을 확인했다. 실제 www의 동일 Chromium 합성 회귀에서 두 폭 × 54테마 × 네 화면 432개 표시 경우와 공간 생성·섹션/폴더/노트·문서/하위 폴더 이동·기존 참조·공간 범위 검색·구절 이동·보드 포인터 드래그·새로고침·빈 이름·공간 삭제 후 내용 보존을 통과했다. 페이지 오류 0·합성 저장 9/8회이며 실제 계정/원고에는 쓰지 않았다. `test-results/note-spaces-production/report.json`과 같은 폴더 화면이 증거다. 운영 360px 궤도 다크 새 공간 폼을 직접 봤다.
- 실제 작가 로그인·원고 쓰기·실제 첨부 업로드·WebKit·실제 휴대폰·OS 한글 IME는 미검증이다.

## 2026-11-08 — 집필실·노트 검색 화면 통일

- 기준 main `a40bffa`(#107 테마 그림 수정 포함). 이전 수정은 검색 엔진/결과 내용만 공유하고 노트에 별도 검색칸·결과 목록을 남겨 사용자가 요청한 같은 화면/조작에 맞지 않았다. 중복 검색을 제거하고 두 공간의 **전체 검색** 버튼·Ctrl/Cmd+K가 같은 창을 쓰도록 한다. 목록 필터는 보기 전환 옆에 두며 저장·DB·백업 계약은 유지한다.
- 수정한 브라우저 회귀를 기존 코드에 실행해 노트 사이드바 검색칸이 남아 있다는 단언(1 != 0)으로 실패하는 것을 확인했다. 후속 타입·전체 269개 Node 검사·전체 Anti Slop 린트·문서/기준 diff 검사를 통과했다.
- Chromium Webpack 개발 실행의 합성 인증/자료에서 노트와 집필실의 같은 창·네 범위·검색어/범위 유지·본문/폴더/속성 발췌·클릭/Enter 구절 선택/스크롤·같은 노트 반복 초점(300ms 뒤에도 유지)·Ctrl F·55개 더 보기·작품↔노트 이동·취소 초점·Ctrl K 닫기를 확인했다. 두 폭(1280/360px) × 54테마 × 두 공간의 216개 표시 경우에서 검색/범위 높이·글자/두 줄 발췌·창 폭이 두 공간에서 동일하고 목록 보기/필터 줄에 가로 넘침이 없었다. 태그·연결 작품·보관함 필터와 초기화도 실제 조작했다. 페이지 오류·원고 쓰기 0회이며 증거는 `test-results/notes-search-parity/report.json`과 같은 폴더 화면이다. 모바일 궤도 다크 노트 검색과 데스크톱 보라 다크 집필실 검색을 직접 봤다.
- 초기 개발 실행의 청크 로딩·본문 선택 대기는 실패했으며 앱 코드 수정을 끝낸 뒤 새 세션의 quick과 전체 회귀를 통과했다. 기존 전체 검색 `workspace-search.mjs` quick 회귀도 두 폭/보라 라이트·다크에서 통과했다(의도한 편집/실행 취소의 합성 저장 각 1회, 실제 계정 아님).
- [PR #109](https://github.com/inf1si/Kosmos/pull/109)의 `df146d0`을 main `fa66f70d7d06e3cd3a60ce815cf2f3a206c0ef1d`에 병합했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/42462043720)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/42462211941)의 기본 빌드·269개 검사·문서·타입·age·전체 린트를 통과했다. 프리뷰 `dpl_JbSimVAy1QVfmEL4LZ9vy4gSJZCd`는 정확한 SHA로 READY였다.
- 정확한 main SHA의 운영 `dpl_3PnGEbwcYLdTJEGo1gwLACeNiFhi` READY와 www/root/기존 Vercel 별칭을 확인했다. 실제 www의 동일 합성 Chromium 회귀에서 두 폭 × 54테마 × 두 공간 216개 표시 경우와 범위/검색어 유지·구절 이동·같은 노트 반복 초점·목록 필터·취소·더 보기를 통과했다. 페이지 오류·원고 쓰기 0회다. 증거는 `test-results/notes-search-parity-production/report.json`과 같은 폴더 화면이며 궤도 다크 360px 노트 검색 화면을 직접 봤다.
- 실제 작가 로그인·원고 쓰기·WebKit·실제 휴대폰·OS 한글 IME는 미검증이다.

## 2026-11-08 — 제국 테마 초공간 도약

- 기준 main `217341d`. 제국 계열의 `--em-death`(전투 요새 SVG)를 `--em-jump`(표지 초공간 줄기)·`--em-mark`(기호 빛 갈래)로 바꾸고 `--em-saber`의 손잡이를 지웠다. 쓰는 곳 다섯(공개 헤더 기호·자기소개 기호·서재 표지·집필실 사이트 이름 기호·작품 미니 표지)과 구분선 두 곳(독서·집필실)을 확인했다.
- 로컬 브라우저: [`starwars-palettes.mjs`](tests/browser/starwars-palettes.mjs)에 표지·기호가 전투 요새(방사 그러데이션 SVG)가 아니고 구분선에 손잡이가 없다는 단언을 더해 Supabase 없는 `next dev --webpack` Chromium에서 통과(두 계열 × 라이트·다크 × 1280·360px, 홈·서재·독서·집필실 홈·편집, 팝오버·설정).
- 로컬 수동: 위 스크린샷과 `/about` 두 밝기 헤더를 봤다. 1280px 표지는 처음에 위 시리즈 글자가 줄기에 묻혀 위쪽을 표지 색으로 덮도록 고쳤고, 360px(시리즈 글자 숨김)은 덮지 않는다. 기호는 15·17·19px에서 두 밝기 모두 보인다.
- 미확인: CI·운영 화면·웹폰트 실제 로드·Safari/WebKit·실기기.

## 2026-11-08 — 노트 화면 검색 통합

- 기준 main `217341d`. 사용자 지적대로 노트 화면의 기존 검색칸은 예전 목록 필터였고, 전체 검색 창과 분리되어 있었다. 공유 검색 엔진·결과 내용·본문 위치 이동을 노트 검색칸에 연결하고 기존 보관함/태그/작품 필터를 유지한다. 검색/범위는 메모리 상태이며 Workspace·저장·백업·발행·DB 계약은 유지한다.
- 새 브라우저 회귀를 기존 코드에 실행해 노트 검색 결과 listbox 부재로 실패하는 것을 확인한 뒤 새 코드로 복구했다. 로컬 타입·검색/편집 19개·전체 269개 검사·전체 Anti Slop 린트·문서 검사를 통과했다.
- Chromium Webpack 개발 실행에서 실제 노트 검색칸의 제목 우선 정렬·늦은 본문 발췌/강조/2곳·속성/폴더 경로 검색·클릭/키보드 위치 선택/스크롤·같은 노트 반복 이동·Ctrl F 이어 찾기·태그/작품/보관함 필터/초기화·검색어를 전체 범위로 넘겨 다른 작품 이동·55개 결과 더 보기·지우기/기존 보기 복귀를 확인했다. 1280/360px × 54테마의 108개 표시 경우와 글자 12px·두 줄·넘침 없음, 페이지 오류/원고 쓰기 0회로 통과했다. 보라 다크 데스크톱·궤도 다크 모바일을 직접 봤다. 증거는 `test-results/notes-search/report.json`과 같은 폴더 화면이다.
- 공용 결과 내용 분리와 검색 열기 동작의 회귀는 기존 `workspace-search.mjs`의 Chromium quick(두 폭·보라 라이트/다크) 전체 검색/작품↔노트/본문 선택/실행 취소/분할/취소 초점/더 보기를 통과했다. 이 별도 회귀의 의도한 편집/실행 취소로 각 폭에서 합성 저장 1회가 있었으며 실제 계정에는 쓰지 않았다.
- [PR #106](https://github.com/inf1si/Kosmos/pull/106)의 `9e21890`을 main `a63fac1802965894a638c1b2426fb42b838f50a3`에 병합했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/42458234772)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/42458447109)의 기본 빌드·전체 검사·age·린트가 통과했다. 프리뷰 `dpl_8Dz8kNPuS9EjE16a84BohxJ2NgU6` READY·보호된 `/studio` 200을 확인했다.
- 첫 운영 `dpl_9jCi6vFznugvD12Ak6Zpq15nwBmc`는 Turbopack의 next/font import map `queries have exactly one entry` 오류로 실패했다. 같은 SHA를 새로 빌드한 `dpl_8EgXfij6pT3JKaYzL4C8HQ5zRFHs`는 READY·www/root 별칭을 확인했다. 폰트·빌드 설정은 바꾸지 않았다.
- 실제 www의 같은 합성 회귀는 1280px을 마쳤지만 360px에서 같은 노트를 Enter로 다시 열 때 초점이 sidebar-toggle에 남아 실패했다. 구절 선택/스크롤은 적용되어 있었으며 useDrawerFocus의 닫힘 복귀가 뒤늦게 본문 초점을 가져가는 경합이었다. 모바일은 먼저 사이드바를 닫고 그 정리 후 보류한 결과/검색 위치를 적용하도록 보완했다. 후속 로컬 Chromium 두 폭/54테마 108개 경우는 오류/원고 쓰기 0회로 통과했고 검색/편집 19개·타입·전체 린트·문서 검사도 통과했다.
- 후속 [PR #108](https://github.com/inf1si/Kosmos/pull/108)의 `993591d`를 main `3e9cb69a71daedbcb37d6262b1a07cc0c3e8d1e2`에 병합했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/42459088615)의 전체 검사·기본 빌드·age·린트를 통과했다. [main CI](https://github.com/inf1si/Kosmos/actions/runs/42459228765)는 첫 실행과 같은 SHA의 재실행 모두 문서·타입·269개 검사를 통과한 뒤 Turbopack의 Hahmlet next/font import map `queries have exactly one entry` 오류로 실패했다. 이 실행의 후속 age·린트 단계는 미실행이며 PR CI와 로컬 린트 통과와 구분한다. 검색 수정은 글꼴·빌드 설정을 바꾸지 않았으며 독립된 운영 빌드는 아래처럼 성공했다. 프리뷰 `dpl_AoCuppewCYQf96vTHCm5KuQj6g2t`는 READY였다.
- 정확한 최종 main SHA의 운영 `dpl_EACd2dREaWW7foG9vcCowLnBvRrh` READY와 www/root/기존 Vercel 별칭을 확인했다. 실제 www에서 합성 인증·REST만 사용하는 동일 Chromium 회귀를 다시 실행해 두 폭 × 54테마 108개 경우, 제목 우선·본문 발췌/강조/개수·속성/폴더 검색·클릭과 같은 노트의 키보드 반복 이동/초점·필터·전체 검색 연결·더 보기·지우기를 모두 통과했다. 페이지 오류·원고 쓰기 0회이며 증거는 `test-results/notes-search-production-focus/report.json`과 같은 폴더 화면이다. 운영 보라 다크 데스크톱·궤도 다크 360px 화면을 직접 봤다.
- 실제 작가 로그인·원고 쓰기·WebKit·실제 모바일 기기·OS 한글 IME 입력은 미검증이다.

## 2026-11-03 — 서재 책 파일 다운로드

- 기준 main `114229f`. 책 내보내기의 공개·교체·해제, 서재/독서 화면의 형식 메뉴, 익명 목록/첨부 API와 비공개 Storage·RLS 마이그레이션을 추가했다. 선택 문서가 공개 대상이며 등록 파일은 원고 편집·재게시·백업 복원과 독립이다.
- 단위/PGlite: 파일명·소유 경로·형식, 익명 API 응답/첨부/캐시/HTML 헤더, 업로드 고아 객체 비공개·다른 작가의 쓰기 차단·파일 ID 충돌·등록 해제·작품 철회 검사를 통과했다. 실제 모델·원고·작가 계정은 사용하지 않았다.
- 전체 Node 269개·타입·전체 Anti Slop 린트·문서/기준 diff 검사를 통과했다. 공개 화면을 일반 Node SSR로 불러오는 기존 테스트가 새 CSS module import에서 실패하여 기존 글로벌 CSS 패턴으로 옮겼고 해당 회귀 14개와 전체 검사를 재실행해 통과했다.
- Chromium은 실제 Next Webpack 개발 서버와 별도 합성 Supabase HTTP 서버로 브라우저 → 익명/작가 API → 메타데이터·파일 저장소 → 응답을 검증했다. 두 폭(1280/360px)에서 PDF·EPUB·HTML을 실제 생성·등록하고 받은 바이트와 한글 파일명을 대조했다. 업로드·등록 실패 후 기존 파일 유지/임시 파일 정리, 교체와 이전 객체 제거, 새로고침 목록 보존/옵션 기본 꺼짐, 공개/철회 API 차단, 형식별 해제와 메뉴 제거, Esc 초점 복귀를 확인했다. 공개 옵션을 끈 실제 EPUB 생성은 Storage/등록을 쓰지 않는 것도 확인했다. 54개 테마의 창·메뉴 216개 표시 경우, 등록 8회·해제 6회·원고 저장 0회·페이지 오류 0으로 통과했다. 보라/사이버/궤도 다크의 두 폭 화면과 기존 내보내기 부품 규격을 대조했다. 증거는 `test-results/book-downloads/report.json`과 같은 폴더의 생성 파일/화면이다.
- 최초 Turbopack 개발 실행은 외부 Google 글꼴 요청 실패로 500을 반환해 Webpack 개발 실행으로 전환했다. Webpack 개발 글꼴은 외부 요청 실패 시 기존 fallback을 사용했다. 합성 HTTP 서버 CORS, 미리보기 iframe에 대한 인증 init script 제외, 개발 route 사전 컴파일과 마지막 해제 저장 대기를 보완했다. 제품의 폰트·네트워크 설정은 바꾸지 않았다.
- 운영 DB에 `20261102154315_library_book_downloads.sql`을 적용했다. 실제 활성 판본·메타데이터를 합성 값으로 만든 transaction에서 작가 등록/익명 읽기와 철회 후 읽기 차단을 검사한 뒤 rollback했다. 기존 작품/파일을 공개하거나 수정하지 않았고 등록 파일 수는 0이다. 버킷 private·50MiB·허용 MIME을 확인했다. `20261102161150_protect_registered_book_files.sql`은 응답 유실 뒤 정리가 현재 등록 객체를 삭제하지 못하게 하며 PGlite에서 등록 중 삭제 차단·교체 뒤 삭제 허용을 확인했다. 보안 advisor는 이전과 동일한 2 INFO·8 WARN이며 새 항목은 없다([기존 보안 함수 경고](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable)).
- [PR #105](https://github.com/inf1si/Kosmos/pull/105)의 `5cdabb7`을 main `08de3de49fba2e8c5b0f2d4d85ef2c946cc0f11c`에 병합했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/41479577508)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/41480070648)의 기본 빌드·269개 검사·타입·문서·age 왕복·전체 린트를 통과했다. 프리뷰 `dpl_4QDvPYb4eBLenBF6EVWrcTb9gv6y` READY와 보호된 `/studio` 200·`/api/books` 200/빈 배열을 확인했다.
- 정확한 main SHA의 운영 `dpl_Eb6NZTU5Tk8QbPLhoh3288FnoWWd` READY와 www/root/기존 Vercel 별칭을 확인했다. 실제 www의 익명 `/api/books`는 200/빈 배열, 잘못된 작품 ID 첨부 요청은 no-store 404였다. 운영 앱의 Chromium 두 폭 × 54테마 216개 표시 경우에서 합성 인증·REST 파일 메타데이터로 등록 목록/공개 옵션 기본 꺼짐/공개 메뉴의 형식 선택을 검사했다. 옵션을 끄고 실제 EPUB 2개를 생성·다운로드해 ZIP mimetype을 확인했고 Storage·REST 쓰기 0회·페이지 오류 0이었다. 공개 서재/독서 본문은 실제 공개 데이터, 다운로드 메뉴 자료만 합성 응답이며 공개 파일을 등록하지 않았다. `test-results/library-books-production/report.json`과 같은 폴더의 EPUB/화면이 증거이며 360px 궤도 다크 내보내기·보라 다크 독서 메뉴를 직접 봤다.
- 등록 객체 삭제 보호 마이그레이션도 운영에 적용하고 실제 정책 정의의 NOT EXISTS 보호를 확인했다. 최종 보안 advisor는 동일했다. 이번 검사에 실제 작가 로그인·원고 쓰기·Storage 실제 파일 업로드는 사용하지 않았다. WebKit·실제 휴대폰·50MiB 파일 전송과 다중 실제 기기는 미검증이다.

## 2026-11-02 — AI 제한과 화면 문구

- 기준 main `5c182fc`에서 별도 worktree로 구현했다. 앱 TSX 64개와 JSX 텍스트·설명 props·placeholder·기본값 hint·간접 설정/노트 링크 설명·툴팁·CSS content를 조사했다. [제거·유지 범위](docs/ui-copy-audit-2026-11-02.md). 사용자 원고·개인 소개는 변경하지 않았다.
- 합성 서버 검사: 세 제공자 각각 대화 12회·이전 검토 12회·긴 노트 1회(총 75회), 긴 질문·25,000자 원고·참고 10개 전문 전달을 확인했다. 일일 RPC 호출 0회이며 인증 없음·비허용 작가·stale 문서는 제공자 호출 전에 거절한다. 긴 질문과 문서/노트 대화 24회가 스키마·ZIP에서 보존된다. 실제 제공자 호출은 없다.
- SQL: 기존 노트 trigger로 24회 대화가 거절되는 것을 재현하고 새 migration에서 저장·질문/답변 짝·이전 탭의 AI 누락 보호를 확인했다. 로컬 PGlite에서 이전 예약 RPC의 12회 호출과 비작가/익명 거절을 검사했다. 운영 `krakjollsufgnwealroh`의 두 함수 정의를 먼저 대조한 뒤 `20261102064805_remove_ai_conversation_caps.sql`을 적용했다. 임시 테이블의 48메시지 저장 및 실제 예약 RPC 12회 시험을 한 트랜잭션에서 성공 후 rollback했다. 함수 정의의 제한 제거와 anon 실행 불가를 재조회했다. 기존 작가 자료·사용 기록은 이 시험으로 바꾸지 않았다.
- 로컬 Chromium(개발 실행, 합성 인증/REST/AI): `ai-limits-copy.mjs`는 24회 기존 대화 뒤 긴 질문 12회, 참고 10개 선택, 세 제공자 전환, 13,001자 문서/노트의 커서 AI, 원문 불변·노트 서버 저장·새로고침을 통과했다(요청 14회·저장 14회·페이지 오류 0). 두 폭 × 54테마 108개 경우에서 질문/지침/스킬 입력 상한 없음·상시 제한/조작 문구 없음·버튼과 창의 화면 경계·계산된 색을 확인했다. 보라/사이버/궤도 다크 두 폭의 설정 스크린샷을 직접 봤다.
- 스킬·선택/문단·삽입/교체·실행 취소 회귀는 12개 표시 경우와 요청 3회·저장 8회로 통과했다. `settings-navigation.mjs`의 하위 창 왕복 10개 흐름·60개 표시 경우, `count-and-footnote.mjs`의 통계·각주 편집·실행 취소·노트 재접속 12개 표시 경우도 통과했다. 최초 설정/노트 전환 대기는 앱 파일을 수정하던 실행에서 실패했으며 파일 수정 종료 후 같은 검사를 재실행해 통과했다.
- 긴 범위 인용이 기존 답변 스키마의 2,000자에서 실패하는 것을 실제로 확인해 응답 문자열 상한도 제거했다. 합성 검사 초기의 이미 선택된 시점 자료·검토 요청 body 형태·서버 저장 대기·노트 선택자는 실제 계약에 맞게 고쳤다. 최종 전체 Node 검사 266개·타입·전체 Anti Slop 린트·문서 51개/내부 링크 1,158개·diff 공백 검사를 통과했다. 로컬 Turbopack·프록시 옵션 재실행·Webpack 빌드는 모두 외부 Google 글꼴 요청의 연결/502 오류로 실패했다. SQL 적용 전후 보안 advisor 항목은 기존 2개 INFO·8개 WARN으로 같았다([기존 보안 함수 경고 설명](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable)).
- [PR #104](https://github.com/inf1si/Kosmos/pull/104)의 `cb735c3`을 main `9417dffba186372c40d1f404fb506bcfe85b9b24`로 병합했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/41405597261)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/41406007211)의 기본 빌드·전체 검사·age 왕복·린트가 모두 통과했다. 프리뷰 `dpl_CrNrUU9DiNT8HxHuLAFPwAyXczCp`의 READY·보호된 `/studio` HTTP 200을 확인했다. 프리뷰 API의 보호 우회는 실패해 앱 인증 검증으로 해석하지 않았다.
- 정확한 main SHA의 운영 배포 `dpl_AoMhpa3wu2FSkM2PhFNnx9uQTN1q` READY와 www/root/기존 Vercel 별칭을 확인했다. 실제 www의 `/api/ai/providers`는 익명 요청에 작가 로그인 필요 401을 반환했다. www Chromium에서 인증·REST·AI를 합성 응답으로 가로챈 동일 흐름(14개 질문·14회 저장·두 폭/54테마 108개 표시 경우·원문 보존·노트 새로고침)이 통과했고 페이지 오류는 0이었다. `test-results/ai-limits-copy-production/`에 결과와 스크린샷을 남겼으며 운영 360px 궤도 다크 설정 화면을 직접 봤다. 실제 계정·원고·유료 모델 호출, WebKit·실제 휴대폰은 이번 검사에 사용하지 않았다.

## 2026-11-01 — 사이드바에서 문서 이름 바꾸기

- 기준 main `72f7142`. 문서 트리 행 메뉴의 **이름 변경**을 문서·노트에도 열고, 저장은 기존 편집기 제목 경로(`patchDoc`, 노트는 `patchNote`)를 쓴다. 저장·DB·백업 형식 변경 없음.
- 브라우저(개발 실행 webpack, 합성 Supabase, Chromium): 새 `document-rename.mjs`가 `…` → 이름 변경 → Enter 저장(서버 사본·탭/편집기 제목·메뉴 버튼으로 초점 복귀·본문 불변), 우클릭 → Esc 취소(저장 호출 없음), 바깥 누르기로 빈 제목 저장과 **제목 없음** 표시·빈 값에서 다시 시작, 노트 이름 변경, 새로고침 후 유지를 확인한다. 기능 없이 "이름 변경" 메뉴 항목 대기로 실패하고, 넣은 뒤 1280/360px × 54조합 108개 경우에서 입력칸이 행 안·가로 스크롤 없음으로 통과했다. 보라·사이버·히치하이커·나사펑크·궤도의 두 폭 스크린샷을 직접 봤다.
- 타입·변경 파일 린트·문서 검사 통과. WebKit·실제 휴대폰·CI·운영은 미확인.

## 2026-10-28 — 휴대폰 탭 줄 넓히기

- 기준 main `5cdfcb9`. 사용자가 고른 안(아이콘 넷을 더 보기로)을 620px 이하에 적용했다. 저장·데이터 형식 변경 없음.
- 브라우저(개발 실행 webpack, 합성 Supabase, Chromium): `editor-tabs.mjs` 360px 단계에 머리 줄에 네 버튼이 없음·탭 줄 150px 이상(실측 171px)·더 보기 첫 네 항목·빠른 메모 팝오버의 화면 안 배치와 입력 초점·계정 팝오버 Esc 후 더 보기로 초점 복귀를 넣었고, 1280/360px × 54조합 108개 경우가 통과했다. 360/420/640px × 보라·사이버·히치하이커·나사펑크·카세트의 머리 줄·메뉴·빠른 메모 스크린샷을 직접 봤다.
- 회귀: `account-logout.mjs`(360px 스튜디오는 더 보기로 열도록 조정, PR #57 이후 바뀐 "Google 연결됨" 문구로 옛 단언 교정), `internal-references.mjs`(두 폭 54조합), `count-and-footnote.mjs`, `note-quick-capture.mjs` 통과. 타입·변경 파일 린트 통과. WebKit·실제 휴대폰·CI·운영은 미확인.

## 2026-10-28 — 탭 가운데 클릭·순서 기억

- 기준 main `1ce95c5`. 탭 행의 가운데 클릭 닫기와 작품별 열린 탭 기억(`kosmos-studio-tabs`, 기기 localStorage, ID만)을 추가했다. DB·작업 공간·백업 형식은 그대로다.
- 단위: `studio-position.test.ts`에 작품별 저장·30개/50작품 제한·깨진 값 무시 검사를 추가했다. 전체 263개·타입·변경 파일 린트 통과.
- 브라우저(개발 실행 webpack, 합성 Supabase, Chromium): `editor-tabs.mjs`에 가운데 클릭 닫기와 순서 변경 후 새로고침 복원 단계를 넣었다. 기능 없이 각각 "middle click closes that tab"·"tab order survives a reload"로 실패하고, 넣은 뒤 1280/360px × 54조합 108개 경우와 기존 드래그·메뉴·분할·닫기·작품 전환·원고 불변 흐름이 통과했다. `studio-home.mjs`·`note-quick-capture.mjs` 회귀도 통과. WebKit·실제 Safari·CI·운영은 미확인.

## 2026-10-28 — main 리뷰: 탭 툴팁

- 기준 main `58f8075`(#98 탭 드래그·우클릭 리뷰). 코드 검토와 로컬 개발 실행(webpack, 합성 Supabase) Chromium `editor-tabs.mjs`에서 기능 결함은 찾지 못했다. 탭 hover title이 조작법을 함께 띄우는 것을 가이드 7절 위반으로 보고 제목만 남겼다.
- 회귀: `editor-tabs.mjs`에 title이 탭 제목과 같다는 단언을 추가했다(수정 전 `'가 · 드래그로 탭 순서 변경 · Alt+←/→'`로 실패, 수정 후 통과). 수정 후 1280/360px × 54조합 108개 경우와 드래그·취소·메뉴·분할·닫기·터치 모사·원고 불변 흐름이 통과했다. WebKit·실제 Safari·CI·운영은 미확인.

## 2026-10-28 — 탭 드래그·우클릭

- 기준 main `6a7455d`. 기존 탭 줄을 EditorTabs로 분리하고 제목 포인터 드래그·삽입선·양끝 자동 스크롤·Alt+좌우 이동과 기존 메뉴 패턴의 탭 우클릭을 추가한다. 이동은 Studio의 기존 탭 상태만 갱신하고 문서/작품 트리·저장·DB·백업 계약은 유지한다. 새 손잡이와 상시 안내는 없다.
- 로컬: 전체 Node 262개·타입·린트 진단 0·최적화 빌드·문서 검사 통과. `editor-tabs.mjs`로 합성 작업 공간의 실제 포인터 드래그·양끝 자동 스크롤·Esc/바깥 놓기 취소·클릭과 작은 흔들림·Alt+좌우 이동·우클릭 각 항목·분할·묶어 닫기/마지막 탭 유지·다시 열기·작품 전환·새로고침을 확인했다. 현재 문서와 분할 본문을 유지하고 IndexedDB 작업 공간은 전후 일치하며 저장 호출·페이지 오류 0건이다.
- 표시: Chromium 최적화 실행과 WebKit 개발 실행에서 각각 1280/360px × 27계열 × 라이트·다크 108개 경우의 삽입선 2px·이동 탭 투명도 0.5·화면 경계와 메뉴를 확인했다. 최종 WebKit 최적화 실행도 첫 계열/두 밝기/두 폭 quick 4개 경우와 같은 조작을 통과했다. 1280px 보라 라이트·360px 궤도 다크 메뉴 스크린샷을 직접 봤다. 최적화 로컬 빌드만 `ALLOW_LOCAL_PREVIEW=true`로 실행했다.
- 재현/수정: WebKit에서 Shift+F10의 기본 contextmenu 이벤트가 없어 명시적인 키 처리를 추가했다. Chromium 터치 모사에서 길게 누른 뒤 손을 떼면 호환 mousedown이 탭으로 초점을 가져가 메뉴가 닫히던 것을 재현했다. 메뉴를 연 제스처의 호환 mousedown/click을 막아 수정하고 가로 스와이프 스크롤→길게 눌러 메뉴→터치로 이동 항목 선택을 최종 최적화 실행에서 통과했다.
- [PR #98](https://github.com/inf1si/Kosmos/pull/98)의 `9d86d40d22ddcf665d9000ba60c5cc2f650a7ecf`을 main `5feac96c6164c7e2cb4ffced6c090a9d34093c48`에 병합했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/40535886306)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/40536298424)가 전체 262개 검사·빌드·age 왕복·린트까지 통과했다. 정확한 main SHA의 `dpl_2fhQtJ62JzvavRzk7JkQmh6n738E` READY와 www/root/기존 Vercel 별칭을 확인했다.
- 운영 www Chromium: 합성 인증/REST/API를 가로채 1280/360px·첫 계열/두 밝기 quick 4개 경우와 같은 드래그·취소·메뉴·분할·닫기·작품 전환·새로고침/원고 불변 흐름을 통과했다. 터치 모사의 스와이프·길게 누르기·이동 선택도 통과했다. 운영의 로그인 계정 버튼 때문에 좁아진 탭 줄에서 검사 포인터가 6px 시작 기준을 넘지 않던 것을 확인해, 검사 동작이 실제 드래그 거리를 넘긴 뒤 가장자리로 돌아오도록 보완했다. 앱의 드래그 시작 기준은 유지한다.
- 운영 WebKit 최종 검사는 완료하지 못했다. 처음 좁은 탭 줄 검사 실패 뒤 재실행에서 로딩 시간 초과, 이어 클라우드 접속 프록시의 `upstream connect error`·`cloudflare_https_tunnel` 오류 화면을 직접 확인했다. 로컬 WebKit의 54조합/최적화 quick 통과와 구분한다. 실제 계정/원고는 사용하지 않았고 실제 휴대폰·Safari/iOS·펜 기기는 미확인이다. 증거는 `test-results/editor-tabs/`와 브라우저 회귀 스크립트다. 이후 작업 환경 연결도 실패해 최종 기록은 GitHub 연결로 반영했다.

## 2026-10-26 — 책 내보내기·링크·우클릭 개선

- 기준 main `dc34b15`. review-2의 개선점(책 PDF 한자·기호, 설정 기억, 부 표제·목차, 두 쪽 펼침, 링크 말풍선, 설정/노트 링크·노트 이미지 우클릭)을 구현했다. DB·작업 공간·백업 형식은 바꾸지 않았다.
- 단위: 전체 262개 통과(책 21개). 한자·가나가 든 책의 PDF에 FontFile2 네 개(기본 둘·보조 둘)와 보조 부분집합 100KB 미만, HTML의 BookFallback, 못 넣는 글자의 문서 이름 안내, 부 표제 한 번·PDF 목차/EPUB nav의 부별 묶음, `bookSpread`, 작품별 설정 저장/복원(localStorage 대역), 보조 글꼴 ZIP 구성과 WASM 바이트 일치를 검사한다. 타입·변경 파일 린트 0건.
- PDF 실제 렌더(pdftoppm): 마루부리·원티드 산스 모두 "天劍"이 보조 글꼴로 그려지고 양쪽 정렬 끝이 맞는다. 목차 쪽에 부 이름 한 줄과 들여 쓴 장 두 개를 확인했다. pdf-lib 자체 부분집합은 보조 글꼴 글리프를 잃는 것을 렌더로 확인해 HarfBuzz 부분집합으로 바꿨다.
- 브라우저 개발 실행(webpack, 합성 Supabase) Chromium 1280/360px × 27계열 × 라이트·다크(54조합): `editor-web-links.mjs`(말풍선의 본문 초점 유지·주소·테마 표시·입력 시 닫힘·해제/실행 취소, 기존 수정 흐름은 말풍선을 거침), `editor-position-menu.mjs`(메뉴 7종; 설정 링크 열기·연결 해제/실행 취소, 노트 링크 열기, 노트 이미지 설명 저장·삭제/실행 취소·파일 선택 교체), `book-export.mjs`(216개 표시 경우·6개 다운로드·원고 불변; 두 쪽 1쪽 단독→2–3쪽, 세로 용지의 1쪽 오른쪽 배치, 가로 용지 위아래 쌓기, 새로고침 후 제목·EPUB·신국판·원티드 산스 기억) 통과. 1280 보라 라이트·360 사이버 다크·1280 히치하이커 다크 미리보기 스크린샷을 직접 봤다.
- 미확인: WebKit·실제 Safari/iOS, 최적화 빌드, CI, 운영, 실제 독서기·인쇄, 휴대폰 길게 누르기 메뉴. 합성 자료만 썼다.

## 2026-10-26 — main 리뷰: 자동 링크·책 내보내기 창

- 기준 main `3d44af1`(#92~#95 리뷰). 결함 둘을 실제 브라우저에서 재현했다. ① Chromium에서 Iterator 도우미(`filter`·`map`·`toArray` 등)를 지워 Safari 18.4 이전 엔진을 흉내 내면 책 내보내기 창이 `toggles.values(...).filter is not a function`으로 열리지 않음. ② 본문에 " Mr.Kim readme.md naver.com "을 입력하면 세 낱말 모두 `https://` 링크가 됨.
- 회귀: `book-export.mjs`는 모든 페이지에서 Iterator 도우미를 지운 채 실행한다(수정 전 실패, 수정 후 통과). `editor-web-links.mjs`에 입력 자동 링크 단계를 넣었다(수정 전 세 낱말 링크로 실패, 수정 후 `https://`만 링크). 단위 `explicitWebAddress` 검사 추가.
- 로컬: 타입, 변경 파일 린트, 단위 256개 통과. 브라우저 개발 실행(webpack, 합성 Supabase) Chromium 1280/360px에서 `book-export.mjs`·`editor-web-links.mjs`·`editor-position-menu.mjs`를 첫 색 계열 × 두 밝기(quick)로 통과. 54조합 전체·WebKit·실제 Safari/iOS·CI·운영은 미확인.

## 2026-10-26 — PDF·EPUB·단일 HTML 책 내보내기

- 기준 main `bf92e2a`. 설정/문서 교환에서 진입하는 책 설정·문서 선택·쪽 미리보기와 세 형식의 실제 다운로드를 추가했다. 원고/DB 스키마·공개 판본·기기 보기 설정은 바꾸지 않는다. [계약](docs/book-export.md).
- 로컬: 전체 254개 검사(책 전용 14개), 타입·최적화 빌드 통과. 트리 순서/선택·원본 불변·비공개 참조/ID 제외·목차/각주/웹 링크·병합 표·4개 방향/단수 조합·긴 제목/제목 없는 문서·없는 PDF 문자 거절·원본 글꼴 바이트·고지를 검사한다. PDF에는 실제 원본 TTF가 임베딩됐는지 스트림 해시로 확인한다.
- 발견/수정: 압축 WOFF2 부분집합의 오류와 원본 TTF 부분집합의 글리프 누락을 실제 PDF 인코딩/쪽 렌더에서 확인했다. 원본 TTF 전체 임베딩 후 두 글꼴의 본문 렌더·pdftotext를 확인했고 실제 PDF 스트림 원본 일치 회귀를 추가했다. 미리보기 iframe의 폭 때문에 두 쪽이 세로로 쌓이던 표시도 고쳤다.
- EPUBCheck 5.4.0: 마루부리/원티드 산스 합성 EPUB 모두 오류·경고 0건. 실제 PDF 페이지의 한글/영문·가로 2단 렌더와 텍스트 추출을 확인했다. 단일 HTML은 HTTP 차단 상태에서 내장 글꼴·쪽·본문을 렌더한다.
- 브라우저 개발 실행: Chromium/WebKit 1280/360px·54개 테마의 책 제어부 경계·입력 초점·가로 넘침을 확인했다. 설정→책→뒤로가기 초점, 기존 문서 교환→책, 연속 용지/방향/단수/글꼴/줄 간격, 실제 쪽 넘기기·두 쪽 수평 펼침, 파일별 실제 내려받기·파싱, 설정 변경의 이전 파일 초기화, 빈 선택 거절, 원고/저장 설정 불변·새로고침을 확인했다. 최종 최적화 실행도 두 브라우저에서 각각 216개 표시 경우(두 폭×54조합×HTML/PDF 제어부·EPUB 제어부), 6개 다운로드와 같은 기능 흐름을 통과했다. 한 쪽/두 쪽 전체가 iframe 안에 들어오는 실제 경계도 단언했다. 최적화 빌드는 로컬에서만 `ALLOW_LOCAL_PREVIEW=true`로 실행했다. 이 설정 없이 빌드한 최초 로컬 실행의 집필실 차단을 확인한 뒤 테스트 설정을 수정했으며 앱의 운영 접근 규칙은 유지했다. [PR #94](https://github.com/inf1si/Kosmos/pull/94)의 `612d8476d25967e511cb0c79b939a289c57c1608`을 main `2a33a76a6df3b895563690774812d42d9602f665`에 반영했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/40330578374)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/40331027339)가 첫 실행에 통과했다.
- 후속: 72px 큰 글자가 섞인 문단/표의 상단 침범을 조판 좌표 검사로 재현했다(기존 코드에서 0통과/1실패). 가장 큰 글자 기준선과 위/아래 여유 높이로 수정했다. 후속 로컬 전용 15개·최적화 빌드(타입 포함)·린트·문서가 통과했다. 실제 큰 글자 PDF 래스터를 확인했고 최적화 Chromium/WebKit의 두 폭·첫 색 계열/두 밝기/두 제어부·6개 파일 다운로드도 다시 통과했다(quick, 앞선 54조합 검사와 구분). [PR #95](https://github.com/inf1si/Kosmos/pull/95)의 `ece18ed1dc5e405410eae2a7e0719a10a3321d9c`을 main `5d45a089c04744369843760fc2fda0a886a79fb6`에 반영했다. [후속 PR CI](https://github.com/inf1si/Kosmos/actions/runs/40333428731)·[후속 main CI](https://github.com/inf1si/Kosmos/actions/runs/40333856396)가 첫 실행에 전체 255개 검사·빌드·age 왕복·린트까지 통과했다. 정확한 SHA의 `dpl_ckVe9n5QKMQeLp7jYtMRR4jkSUaF` READY·www/root 별칭과 실제 www Chromium/WebKit quick(각각 두 폭·8개 표시 경우·6개 다운로드)을 확인했다. Chromium에는 제목 없는 첫 문서의 맨 앞에 72px 큰 글자 문단을 추가한 합성 변형을 사용했다. 두 폭에서 실제 PDF의 44pt 글자 상단이 53.13pt로 여백 51.02pt 안에 있었고 EPUBCheck도 오류/경고 0건이다. 페이지 오류·원고 변경은 없었으며 증거는 test-results/book-large-production/다. 이 후속 검사는 최초 로컬 54조합 및 최초 운영 검사와 구분한다.
- 운영: 정확한 main SHA의 `dpl_72ktGzKKUQFyjYXMH6y4x2LdnQP7` READY와 www/root/기존 Vercel 별칭을 확인했다. 실제 www의 Chromium/WebKit 각각 1280/360px·첫 색 계열×두 밝기·두 제어부(quick 8개 경우)에서 같은 조작·미리보기·6개 실제 다운로드/파일 파싱·원고 불변/새로고침이 통과했고 페이지 오류 0건이다. 운영에서 받은 EPUB도 EPUBCheck 오류/경고 0건이며 두 PDF 글꼴 ZIP의 익명 HTTP 응답 바이트가 배포 원본과 일치한다. 실제 계정 쓰기 없이 합성 인증/REST/API를 가로챘다. 증거는 test-results/book-production/{chromium,webkit}/다. 운영 quick과 로컬 54조합을 구분한다.
- 합성 자료만 사용했고 실제 작가 로그인·원고·게시·외부 서점 업로드는 없다. 증거: tests/book-export.test.ts, tests/browser/book-export.mjs, test-results/book-export/, 합성 PDF 쪽 래스터. 실제 기기 터치·인쇄기·Kindle/Apple Books/Calibre 등 외부 독서기는 미검증이다.

## 2026-10-26 — 웹 링크 편집

- 기준 main `a313a37`. 도구 모음·슬래시·우클릭 삽입과 기존 웹 링크의 수정/해제/새 탭 메뉴를 추가한다. 기존 본문 link 서식을 사용하며 DB 변경은 없다.
- 로컬: 타입·린트(241파일·19규칙·0건)·전체 240개 검사·최적화 빌드·문서 검사 통과. 전용 5개 검사는 URL 정규화/실행 주소·인증 정보 거절, 서식/각주/비공개 참조 보존·한 번의 undo, 문자 그대로 삽입/다음 입력의 링크 방지, 기존 링크 전체/부분 범위·오래된 문서 거절, 백업/판본/HTML 교환을 확인한다.
- 브라우저(최적화, Chromium/WebKit): 1280/360px·27계열×라이트/다크에서 삽입/수정 창·웹 링크 메뉴의 경계·테마 바탕·13px·가로 넘침·링크 해제 아이콘/글자 같은 줄을 확인했다. 실제 드래그→도구 모음 추가/기존 선택 메뉴 유지, 위험 주소 입력 거절, 주소 수정/해제/한 번의 undo, HTML 모양 라벨의 문자 삽입/후속 일반 입력, 슬래시·우클릭 삽입, 노트·분할 대상 분리, 합성 저장/새로고침이 통과했다. 수정 창의 새 탭 버튼·우클릭 새 탭의 URL/opener 분리, Ctrl+클릭도 확인했다.
- UI 발견/수정: 링크 드래그를 클릭 편집과 구분하고 실제 클릭에서는 커서를 동기화했다. raw 버튼의 SVG가 글자 위로 올라가던 것을 기존 button ghost로 고치고 실제 같은 줄 단언을 추가했다. 잘못된 주소 입력 후 취소하면 안내가 도구 줄에 남는 현상은 이전 최적화 빌드에서 1≠0 실패를 확인했고, 닫기에서 오류를 지운 뒤 최종 두 브라우저·두 폭·첫 색 계열의 추가 기능 검사로 통과했다(54조합 표시 검사와 구분).
- 기존 우클릭 검사(Chromium 두 폭·첫 색 계열)와 studio-inline-commands(7회 합성 AI·12개 배치)/note-inline-commands(4회·12개 배치)의 슬래시/AI 회귀도 통과했다. 합성 인증·저장·외부 링크 목적지만 사용했고 실제 계정/원고/외부 링크 접속은 없다. 읽기 전용은 버튼과 적용 직전 둘 다 막는다.
- 증거: tests/browser/editor-web-links.mjs, test-results/editor-web-links/{chromium,webkit}/ 및 최종 닫기 재검사 test-results/web-links-final/. [PR #93](https://github.com/inf1si/Kosmos/pull/93)의 `e6ee67e7acf094df3f383b800383400d389d46e2`을 main `379aec2b3f84c3d631630a8a9b2c1974f35fdb03`에 반영했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/40319777095)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/40320009711)가 첫 실행에 240개 검사·빌드·age 왕복·241파일/19규칙/0건을 통과했다.
- 운영: 정확한 main SHA의 `dpl_3i4B1mE6bcnyZsCFee7ttnZGsTfN` READY와 www/root/기존 Vercel 별칭을 확인했다. 실제 www의 Chromium/WebKit 모두 1280/360px·첫 색 계열×라이트/다크에서 같은 기능 흐름(드래그/취소/주소 수정/해제/새 탭/opener/실행 취소/노트·분할/저장·새로고침)을 통과했다. 페이지 오류 0, 실제 계정 쓰기 없음이다. 이번 운영 검사는 quick 모드이므로 54조합으로 기록하지 않는다. test-results/web-links-production/{chromium,webkit}/에 합성 증거를 남겼고 로컬 서버는 종료했다. 이전 우클릭 작업의 운영 WebKit 프록시 실패 기록과 이번 통과를 구분한다. 실제 기기 터치·macOS Cmd+클릭·OS별 외부 브라우저/클립보드는 별도다.

## 2026-10-26 — 문단·요소 우클릭 편집

- 기준 main `aae8598`(검색·참조·공용 Select 개선 포함). 노트·원고·설정·메모·분할 창의 선택 없는 본문/표/각주/참조 메뉴를 추가한다. 기존 선택 글 메뉴 내용/순서를 유지한다. DB 변경은 없다.
- 로컬: 타입·린트·전체 235개 검사·최적화 빌드·문서 검사를 통과했다. 세로 병합 후 Tiptap이 content를 생략한 행을 저장 검증이 거절하는 문제를 실제 병합 명령으로 재현(수정 전 실패)하고, 수정 후 전체 백업 왕복·잘못된 빈 행/부분만 덮인 빈 행 거절을 확인했다. DB/저장 형식 변경은 없다.
- 로컬 최적화 브라우저: Chromium·WebKit 각각 1280/360px·27계열×라이트/다크에서 네 메뉴의 실제 화면/경계·13px/테마 바탕/테두리를 확인했다. 다른 문단에 있던 커서→우클릭한 문단 서식, 실제 글 드래그→기존 7개 메뉴/AI 대상 유지, 일반 텍스트 붙여넣기·취소 후 지연된 붙여넣기 차단, 링크/각주 입력 창 전환을 통과했다.
- 표의 앞뒤 행·좌우 열 추가, 행/열/표 삭제, 첫 제목 행 전환, 비활성 병합/분할과 실제 셀 드래그 병합→합성 저장→분할/실행 취소를 확인했다. 각주 수정/삭제·취소, 참조 미리보기/칩 제거와 원문 보존, 위키·메모·분할·노트의 문단 변경, 노트 체크리스트/파일 선택 창, 원고 제목 서식·노트 각주의 저장/새로고침도 통과했다.
- 기존 studio-inline-commands(7회 합성 AI·12개 배치)·note-inline-commands(4회·12개 배치)의 슬래시·AI/선택 메뉴 회귀도 통과했다. 입력 시간에 따라 네이티브 undo 묶음 수가 달라지는 합성 정리 단계는 정해진 세 번 대신 표 삽입까지 최대 여덟 번 UI로 되돌리게 했다. 실제 내용 보존 단언은 유지한다.
- 발견/수정: 우클릭 mouseup이 각주를 다시 선택해 메뉴 초점을 빼앗던 처리, React 참조 노드가 PM contextmenu 전달을 막는 경로, 네이티브 선택 관찰 지연을 처리했다. 각주/참조 호버 카드는 메뉴 동안 잠그며 이미지 선택기는 기존 도구 모음처럼 클릭 이벤트 안에서 input.click을 호출한다(WebKit 확인).
- 증거: test-results/editor-position-menu/{chromium,webkit}/의 합성 화면/결과와 브라우저 스크립트. 인증·REST·API·실시간 연결은 모두 가로챘고 실제 작가 계정/원고는 사용하지 않았다. OS별 클립보드 권한·실제 터치/IME·실제 다중 기기 동기화는 미확인이다. [PR #92](https://github.com/inf1si/Kosmos/pull/92)의 `b6ee4579fb3e278d4ddfa30b974b29e3d5eedb7d`을 main `75914cf3409a24360820c44ef66cdda0385e8c04`에 반영했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/40308473705)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/40308803762)가 첫 실행에 235개 검사·빌드·age 왕복·237파일/19규칙/0건을 통과했다.
- 운영: 정확한 main SHA의 `dpl_CZZv2vNGdEup6r3fM9rHjsXBFqB2` READY와 www/root/기존 Vercel 별칭을 확인했다. 실제 www의 Chromium은 1280/360px·54개 테마 및 같은 편집·합성 저장/새로고침 흐름 전체를 통과했다(페이지 오류 0, 실제 계정 쓰기 없음).
- 운영 WebKit 한계: 1280px에서 네 메뉴 조작·테마 검사까지 진행했지만 새로고침 후 로딩에서 중단됐다. 재시도는 초기 로딩도 실패했다. 진단에서 JS/CSS 요청이 Envoy 503을 받았고, 명시적으로 같은 허용 프록시를 쓴 익명 요청의 본문은 `upstream connect error ... Invalid argument ... envoy://cloudflare_https_tunnel/`였다. 같은 파일의 curl 요청은 200이다. 실행 환경 프록시 연결 실패를 확인했으며 운영 WebKit 전체 통과로 기록하지 않는다. 로컬 최적화 WebKit 두 폭·54개 테마 통과와 구분한다. 운영 Chromium 결과는 test-results/editor-position-menu-production/chromium/, 관련 실패·네트워크 진단은 비공개 실행 로그에 남긴다. 로컬 서버는 종료했다.

## 2026-10-26 — 드롭다운 모양 통일

- 기준 main `3df2d09`. 사용자 보고("특정 구역에서 드롭다운이 기본")로 `src`의 기본 `<select>` 52개를 찾았다. 편집 도구 글자 크기만 앱 Popover였고 나머지는 운영체제 목록으로 열렸다. 모두 공용 `Select`(Radix Select, `.menu` 모양)로 바꿨다. 저장값·데이터 형식 변경은 없다.
- 로컬: 타입 검사와 단위 검사 230개가 통과했다. 새 파일은 Anti Slop 지적이 없다.
- 로컬 브라우저(dev, Chromium, 합성 Supabase): 드롭다운을 쓰는 검사 `work-actions`·`settings-navigation`·`count-and-footnote`·`work-shelves`·`workspace-search`·`manuscript-fonts`·`ai-skills`·`note-quick-capture`·`note-ideation`·`studio-inline-commands`·`note-inline-commands`·`app-settings`가 통과했다. Supabase 없는 dev에서 `reader-library-return`·`reader-preferences`가 통과했다(키보드 Enter·End·Enter 고르기 포함). 검사는 새 `tests/browser/select.mjs` 도우미로 바꿨다. `manuscript-paper`(`.studio-home` 대기)·`library-order-drag`(테마 버튼 이름)는 main에서도 같은 자리에서 실패해 이번 변경과 무관하다.
- 화면: 쉰네 조합 × 1280·360px에서 편집 도구 글꼴·상태 칩·설정 원고 표시 글꼴, 공개 서재 정렬·읽기 설정 글꼴 목록을 열어 테마 색을 따르고 화면 밖으로 나가지 않음을 확인했다. 여덟 조합 × 두 폭에서 AI 제공자(연결 전 항목 흐림), 그래프 필터 팝오버 안 분류(Esc는 목록만 닫음), 주변 연결 단계, 작품 정보 책장을 확인했다. 대화상자 위 목록이 가려지던 문제(z-index 80 < 91)를 찾아 95로 고쳤다. 문단 스타일을 고르면 Radix가 초점을 칸으로 되돌려 원고에 바로 이어 쓸 수 없던 것을 찾아, 바뀜 처리가 옮긴 초점은 유지하게 했다(제목 2 → 바로 입력 → 실행 취소 두 번으로 원래대로, 상태 칩은 칸에 초점 유지·화살표·Enter 고르기·새로고침 뒤 유지 확인). 이 수정 뒤 `work-actions`·`count-and-footnote`·`studio-inline-commands`·`note-inline-commands`를 다시 돌려 통과했다. 나사펑크 메뉴 모서리 0은 계산된 스타일로 확인했다. 스크린샷 `/mnt/project-files/dropdown-2026-10-26/`(프로젝트 파일).
- 미확인: WebKit·Safari·실제 모바일 터치, 운영 빌드·배포 화면, 기본 select가 쓰던 모바일 운영체제 선택기 대신 앱 목록이 뜨는 점에 대한 사용 감.

## 2026-10-26 — 전체 검색·@ 참조 사용성 개선

- 사용자 요청: 리뷰에서 찾은 개선점 1~5 반영([정리](https://github.com/inf1si/Kosmos/pull/90)). 기준 main `3df2d09`, 같은 PR #90에 추가.
- 재현(수정 전): 작품명 "먼 별의 항구"에서 `@항구` → 제목이 "항구"인 노트가 "항구 메모 모음" 뒤, 설정 "제7항구"가 경로만 맞는 원고들 뒤. 요약·시점 인물·작중 시간 검색 0건. 칩이 있는 문장 복사 시 일반 텍스트 "앞 문장  뒤 문장". 검색 창 재열기 시 빈 검색어, 이동 후 Ctrl+F 빈칸. 게시 창에 참조 제거 안내 없음.
- 로컬 단위: `@` 제목 우선 정렬·빈 검색어 트리 순서, 요약/시점/시간/속성 검색과 발췌·순위, 체크박스 값 제외, 본문 일치 개수 검사 추가. 전체 단위 검사·타입·oxlint 통과.
- 로컬 브라우저(Chromium dev): `workspace-search.mjs`에 일치 개수, 재열기 시 검색어·범위 유지와 전체 선택, 이동 후 Ctrl+F 채움 단언을, `internal-references.mjs`에 복사 이벤트의 일반 텍스트 `@도시 설정` 단언을 추가했다. 두 검사 모두 27계열 × 라이트/다크 × 1280/360px로 통과했다(브라우저 오류 없음). 게시 창 안내는 보라·사이버·히치하이커·노스트로모 1280/360px 캡처와 27계열 × 두 밝기의 글자 대비(모두 4.5 이상)로 확인했다.
- 성능(단위 실행, 합성 원고 900편·본문 약 340만 자 + 노트 1000개): 넓은 검색어 한 번 27~63ms(개수는 표시 50개만 계산, 전부 세면 약 두 배라 제외), `@` 검색 2ms.
- 미확인: WebKit·Safari, CI·운영, 실제 기기·한글 IME, 실제 클립보드를 다른 앱에 붙여넣기.

## 2026-10-26 — main 리뷰: 전체 검색·참조 표시 정리

- 기준 main `3df2d09`. #78~#89 중 사용자 계정 PR(#78·#79·#81·#85~#89)의 코드와 화면을 검토했다. 기능 동작·저장·발행 SQL에서는 결함을 찾지 못했고 표시 결함 셋을 고쳤다.
- 재현(로컬 dev, Chromium): 전체 검색 창의 검색칸 32px·범위 선택 43px(1280), 620px 이하 세로 배치에서 검색칸 26px. `@` 참조 미리보기 제목이 `.reference-content h3` 소제목 규격. 하위 폴더 노트의 경로 줄 **노트 · 노트 / 자료 폴더 / 하위 자료**.
- 로컬: 타입·oxlint·전체 231개 단위 검사(경로 줄 검사 추가) 통과. `workspace-search.mjs`에 두 조작의 같은 높이 단언, `internal-references.mjs`에 미리보기 제목 15px 600 단언을 넣고 둘 다 27계열 × 라이트/다크 × 1280/360px로 통과했다. 직접 캡처로 보라·사이버·카세트·히치하이커·매트릭스·노스트로모·그리드·고대 회로의 검색 창과 네 테마의 참조 미리보기를 확인했다. 표로 끝나는 노트에서 표 아래 클릭 후 입력이 새 문단으로 들어가는 것도 확인했다(#89의 후행 문단 변경).
- 첫 `internal-references.mjs` 실행은 dev 첫 컴파일 중 실패 후 실패 화면 캡처에서 시간 초과로 끝났고, 같은 코드의 재실행은 통과했다. WebKit·CI·운영은 이 PR에서 아직 확인하지 않았다.

## 2026-10-26 — 전체 작품·노트 검색

- 기준 main `76da5e6`. 기존 현재 작품 트리 검색/별도 노트 결과 대신 계정 전체 검색을 구현한다. 범위·제목 우선·본문 발췌·해당 구절 선택/강조/스크롤·키보드·50개 더 보기를 같은 창에서 제공한다. 노트의 목록 검색과 Ctrl F/H는 유지한다. DB/API/원고 스키마는 바꾸지 않는다.
- 로컬 6개 전용 단위 검사가 범위·순위·NFC 위치·실제 편집기 스키마 좌표·표/체크리스트/원자 경계·늦은 구절 발췌·이력 보존을 통과했다. 브라우저에서 긴 글의 선택 위치는 맞지만 스크롤이 상단에 남는 현상을 재현했고, 초점 복귀 뒤 편집기 스크롤 영역을 기준으로 이동하도록 수정했다. 선택/검색 트랜잭션만으로 체크리스트 문서에 빈 문단을 덧붙이던 StarterKit 동작은 문서 수정 때만 실행하는 플러그인으로 대체했다. 선택/검색 시 원본 보존과 편집 시 후행 문단을 별도 회귀 검사로 확인했다. 모바일 Ctrl F의 도구 버튼이 가려져 창이 화면 밖에 뜨는 경우는 단축키에서 해당 버튼을 먼저 보이게 해 수정했다.
- 로컬: 타입·린트·230개 검사·최적화 빌드가 통과했다. WebKit 개발 실행과 Chromium 최적화 실행에서 각각 1280/360px·54개 테마, 전체/현재/특정 작품/노트·제목 우선·일치 발췌·실제 선택/스크롤·Esc 초점·키보드 더 보기·Ctrl F·분할 이동을 확인했다. 초기 검색과 이동은 저장된 원고 JSON을 바꾸지 않으며 명시적 입력 후 실행 취소는 편집기 스키마로 정규화한 모든 문서/노트 본문·서식과 일치했다. 최적화 실행은 가짜 공개 키와 모의 인증/REST로 클라우드 클라이언트 경로도 확인했다. 기존 노트와 집필실의 슬래시/AI/표/체크리스트/분할 검사도 각각 통과했다. CI·운영 결과는 아래와 같다.
- CI·배포: [PR #89](https://github.com/inf1si/Kosmos/pull/89)의 `93d6fa55fd34a04fb636fff579f0a04ea9523dac`을 main `9ba809f38330ddc9d35f0ad041207709efbff0ac`에 반영했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/40282346751)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/40282589608)가 첫 실행에 230개 검사·빌드·age 암호화 왕복·233개 파일/19개 린트 규칙(0건)을 통과했다. 정확한 main SHA의 운영 배포 `dpl_52VPzC1dKMQKQwYTdTpz233BEdcp`가 READY이며 www/root/기존 Vercel 별칭을 확인했다.
- 운영 합성 검사: 실제 www에서 Chromium·WebKit 각각 1280/360px·54개 테마의 전체 검색 흐름이 통과했고 브라우저 오류는 없었다. 범위/순위/발췌, 긴 본문의 실제 선택·스크롤, 작품↔노트/분할 이동, 체크리스트 본문, 지우기·더 보기·Esc 초점과 Ctrl F를 확인했다. 검색·이동의 원고 JSON 보존과 명시적 편집 후 실행 취소의 본문/서식 보존도 통과했다. 인증·REST·API·실시간 요청은 합성 응답으로 가로채 실제 계정/원고를 쓰지 않았다. 실제 DB 저장·실제 기기·OS IME·실제 다중 기기 동기화는 이번에 시험하지 않았다. 로컬 서버는 종료했다.

## 2026-10-26 — 폴더·작품·책장 멘션

- 기준 main `1d1c32b`. 기존 `@` 공용 편집기에 묶음 대상과 그룹별 더 보기, 연결 패널 목록 탐색·뒤로가기를 추가한다. 기존 SQL은 모든 internalReference 노드를 제거/거부하므로 추가 DB 변경은 없다.
- 로컬: 타입·린트·전체 224개 검사·최적화 빌드가 통과했다. 참조 관련 9개 검사는 새 kind/작품 범위 검증, 폴더 위계·정렬·기본/빈 이름 책장·백링크·이름/대상 변경·실제 휴지통 복원·템플릿 폴더 ID 매핑·전체 백업과 PostgreSQL 호환 PGlite의 발행 제거/권한/공개 제약을 포함한다. DB는 변경하지 않았다.
- 로컬 브라우저: Chromium·WebKit 각각 노트·집필실·분할에서 그룹/더 보기 키보드 선택, 삽입·실행 취소·기기 저장/새로고침, 폴더→글·책장→작품→폴더→글 미리보기/이전 목록/원문 이동, 빈 책장을 확인했다. 메뉴·문서 미리보기·폴더 목록은 27계열 × 라이트/다크 × 1280/360px를 캡처했고 경계·32~42px 행 높이·왼쪽 정렬·전체 너비를 검사했다. 원고를 전환하지 않고 목록을 탐색하며 원문 열기에서만 이동했다. 개발 실행의 클라우드 설정은 없어 IndexedDB 합성 자료로 검사했으며 운영 주소의 클라우드 클라이언트 경로는 아래 합성 검사로 별도 확인했다. 실제 원고·계정은 쓰지 않는다.
- CI·배포: [PR #88](https://github.com/inf1si/Kosmos/pull/88)의 `c19528265dd654794dbb621913f66ed637b306b1`을 main `d1cbd1d7a2df885e2eae2774db14f231f76dbfb8`에 반영했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/40273947739)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/40274140794)가 첫 실행에 224개 검사·빌드·age 암호화 왕복·229개 파일/19개 린트 규칙(0건)을 통과했다. 정확한 main SHA의 운영 배포 `dpl_CU6vgJrXj6jKFitEa1DGrNCdZ3XH`가 READY이며 www/root/기존 Vercel 별칭을 확인했다.
- 운영 합성 검사: 실제 www에서 Chromium·WebKit 각각 1280/360px와 54개 테마의 같은 전체 참조 흐름이 통과했다. 새 kind를 포함한 클라우드 저장 요청과 반환 버전을 모의 Supabase RPC로 검증하고 IndexedDB/새로고침 뒤 참조를 확인했다. 합성 저장은 Chromium 14/10회, WebKit 12/10회(1280/360px)이며 브라우저 오류는 없었다. 인증·REST·API·실시간 요청을 가로채 실제 계정/원고 쓰기는 없다. 실제 DB 저장·다중 기기 동기화·실제 모바일 기기·OS IME는 이번에 시험하지 않았다. 로컬 서버는 종료했다.

## 2026-10-26 — 글 참조 목록 여백

- 사용자 보고: `@` 검색 결과의 항목 사이 여백이 크다. 기준 main `9412af7a756d5ac91073126102626c3626b29e86`.
- 운영 합성 재현: PC/360px에서 항목 높이 51.98px, 행 너비가 제목·경로 길이에 따라 96~239px로 달랐고 가운데 정렬이었다. 일반 popover의 14px/16px 패딩·12px gap을 쓰면서 기존 명령 메뉴의 정렬·전체 너비 규칙을 적용하지 않은 상태였다. 실제 계정과 원고는 사용하지 않았다.
- 수정: 기존 menu/note-command-menu 클래스, 두 줄의 간격·패딩 축소, 긴 경로 말줄임·전체 경로 title, 중복 분류 제거. CSS 배치와 표시만 바꾸며 저장·공개·DB는 변경하지 않는다.
- 로컬: 타입·린트·문서 검사·최적화 빌드 통과. Chromium·WebKit 각각 1280/360px의 기존 참조 흐름과 54개 테마를 확인했다. 10개 이상 결과·긴 경로에서 32~42px 행 높이·전체 너비·왼쪽 정렬을 검사했고, 실제 캡처는 약 39px 행으로 축소됐다. 같은 브라우저 검사로 이전 운영 버전의 행 높이 제한 실패도 확인해 재현/수정 전후를 구분했다. 키보드 선택·삽입·미리보기·백링크·분할 저장은 기존대로 통과했다. [PR #87](https://github.com/inf1si/Kosmos/pull/87)로 main `cd7f4f32aa12355c7935faed109d7edfa6ca7176`에 반영했다.
- CI·운영: [PR CI](https://github.com/inf1si/Kosmos/actions/runs/40206457565)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/40206636819)가 첫 실행에 220개 검사·빌드·암호화 왕복·228개 파일/19개 린트 규칙(0건)을 통과했다. Vercel `dpl_21fSZWVwoE2JxnAaQ3izUpcpVk9k`의 정확한 SHA·production READY·www/root/기존 Vercel 별칭을 확인했다. 실제 www에서도 Chromium·WebKit 두 폭의 행 높이·전체 너비·왼쪽 정렬·54개 테마와 전체 참조 흐름이 통과했다. Chromium 첫 실행의 코드 단축키 미적용은 검사에서 전역 키 입력 대신 대상 편집기에 키를 보내도록 보강한 뒤 통과했다. 앱과 DB는 추가로 변경하지 않았다. 모든 인증·저장은 합성 응답으로 실제 원고 쓰기는 없으며 로컬 서버를 종료했다. 실제 모바일 기기는 별도다.

## 2026-10-25 — 비공개 글 참조

- 기준 main `8bea59db8215522e7f7405559562e5c77e0c9623`. 노트·모든 작품 문서·분할 편집의 `@` 검색/칩/미리보기/백링크, 원본 보존과 공개 JSON에서 참조 전체 제거가 목표다. [계약·후속 조사](docs/internal-references.md).
- 로컬 중간 확인: 새 단위 검사 5개 통과(백업·본문 통계·ID 해석·템플릿·PGlite 실제 발행 및 권한). Chromium dev의 초기 PC/360px 참조 흐름과 27계열 × 두 밝기 검사 통과. 추가 경계·최적화 빌드·기존 슬래시/AI 회귀는 진행 중이다.
- 재현한 결함: 모바일 서랍 닫기 버튼의 정보 툴팁 포털이 원문 열기 클릭을 가로막아 wrapper와 툴팁을 pointer-events:none으로 바꿨다. 본문 미리보기 같은 조작 가능한 팝오버는 유지한다. 합성 fixture가 IndexedDB 주입 뒤 hash 이동만 하여 이전 상태를 보여주던 문제는 명시적 reload로 수정했다.
- 운영 DB 사전 확인: 공개본의 비공개 참조 노드 0건, 새 함수·제약 없음. 보안 advisor는 기존 INFO(내부 테이블 RLS 무정책 2개), 의도된 인증 RPC definer 경고 7개, 유출 비밀번호 보호 비활성 경고 1개가 있다. 이번 기능에서 해당 정책을 변경하지 않는다. [RLS 안내](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy)·[RPC 권한](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable)·[Auth 설정](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).
- 운영 DB: `internal_references` 마이그레이션 적용 성공. 합성 중첩 JSON에서 본문만 남는 제거 결과, anon/authenticated 제거 함수 실행 불가, invoker 속성, 인증 작가 발행 허용/익명 불가, 발행 함수의 제거 호출, 공개 제약 validated와 비공개 노드 0건을 확인했다. 기존 원고·판본 행을 수정하지 않았다. 적용 후 보안 advisor 세 종류·개수는 전과 같다. 적용 후 성능 advisor의 FK/정책/index 안내는 이번 DDL의 대상이 아니다.
- 로컬: 타입·린트·전체 220개 자동 검사·최적화 빌드 통과. HTML/MD/ENEX 실제 파일과 ZIP 매니페스트에서도 참조 제목·ID·노드가 제외됨을 확인했다. 새 템플릿 ID 매핑과 실제 PGlite publish RPC/익명 읽기/권한·공개 제약 거부를 포함한다. 최적화 UI 검사는 합성 Supabase URL/키를 빌드에 주고 모든 인증·DB·API를 가로채 클라우드 저장 경로를 검사한다.
- 최적화 브라우저: Chromium과 WebKit 각각 1280/360px에서 이메일·인라인 코드 제외, 한글 검색, 중복 제목과 경로, 키보드 삽입/미리보기, 한 번의 undo/redo, 원문 이동·백링크, 제목 변경, 노트→작품 설정·다른 작품 이동, 원고·설정·분할 창의 저장 대상, 합성 composition/229 Enter, 완전 reload 뒤 3개 참조 보존, Esc 재열림 방지를 확인했다. 모든 인증·저장은 합성 계정과 가로챈 응답이며 실제 작가 계정은 사용하지 않았다. 각 브라우저에서 검색 메뉴와 참고 패널을 27계열 × 라이트/다크 × 두 폭(각 화면 108조합)으로 캡처하고 경계·가로 넘침을 확인했다. 대표 모바일/PC 캡처를 기존 chip/menu/참고 패널과 비교했다.
- 기존 동작 회귀: `studio-inline-commands.mjs`(합성 AI 요청 7·저장 9·화면 12)와 `note-inline-commands.mjs`(요청 4·저장 6·화면 12) 통과. 기존 `/`, 선택 영역/문단 AI, 적용·되돌리기·원문 서식·각주·설정/노트 링크와 분할 대상 흐름을 포함한다. 실제 AI 제공자 호출은 하지 않았다.
- React·디자인 확인: 추가 훅은 조건부 반환 전에 실행하고 이벤트 플러그인/ARIA 소유권은 정리한다. 키보드·명명·원자 노드·목록의 안정적인 ID를 확인했으며 새 색 토큰·고정 막대·공개 UI·원시 HTML 삽입은 없다. 디자인 가이드 32절에서 해당하는 기존 부품·한글 문구·패널 위치·54조합/360px·연속 조작을 확인했다.
- 최초 배포: [PR #85](https://github.com/inf1si/Kosmos/pull/85)로 main `abb46a7bf8a7e9851f06067e3694c4f9c0d5a2d0`에 반영했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/40196877447)와 [main CI](https://github.com/inf1si/Kosmos/actions/runs/40197091593)가 각각 첫 실행에 타입·220개 검사·빌드·암호화 왕복·228개 파일/19개 Anti Slop 규칙(0건)을 통과했다. Vercel `dpl_FaSTpnEZS3vn5da62Prb5QuT2Jqb`의 정확한 SHA·production READY·www/root/기존 Vercel 별칭을 확인했다. 실제 www의 Chromium·WebKit/두 폭에서도 같은 합성 흐름·54개 테마 메뉴와 패널이 통과했다. 실제 계정 쓰기는 없다.
- 후속 조합 검사: 별도 합성 운영 검사에서 `@/` 입력 시 listbox가 참조 1개·슬래시 1개 함께 생기는 것을 재현했다. 참조 검색은 `/`에서 종료해 슬래시 메뉴로 넘기도록 수정했다. 최적화 빌드·린트·문서 검사와 Chromium/WebKit 두 폭의 전체 참조 흐름·54개 테마가 다시 통과했다. `/`에서 슬래시만 표시, 제거 시 참조만 복귀, aria-controls 소유권까지 확인했다. [PR #86](https://github.com/inf1si/Kosmos/pull/86)으로 main `b640be1cc1632cd713979092ffffc3741bb95299`에 반영했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/40197757289)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/40197901319)가 첫 실행에 220개 검사·빌드·암호화 왕복·19개 린트 규칙/228개 파일(0건)을 통과했다. Vercel `dpl_EgeMDtnErR6FAnZR5oVfsWkAucaF`의 정확한 SHA·production READY·www/root/기존 Vercel 별칭을 확인했다.
- 최종 운영: b640be1 배포의 실제 www에서 Chromium·WebKit 각각 1280/360px의 전체 참조 흐름·54개 테마 메뉴/패널과 새 `@/` 전환·ARIA 소유권 검사가 통과했다. 운영 Chromium 첫 실행은 전환 전 문서의 편집기를 대상으로 단축키를 누르는 fixture 대기 누락으로 실패했다. 특정 문서의 aria-label과 실제 code 요소를 기다리도록 검사만 보강한 뒤 통과했다. 앱과 DB는 다시 변경하지 않았다. 모든 저장·인증은 합성 응답으로, 실제 작가 원고·계정 쓰기는 없다. 로컬 서버를 종료했다.
- 실제 기기/실제 OS 한글 IME는 미확인이다. composition/229 이벤트 검사는 실제 OS IME를 대신하지 않는다.

## 2026-10-23 — 테마 표시 이름 바꾸기

- 기준: main `ce4b101`. 목표: 사용자가 고른 여섯 이름(두 태양·황금함대·마더·에아렌델·그리드·117)이 헤더 테마 버튼·테마 팝오버·설정 색 계열에 보이고, `data-palette` 값과 저장된 선택은 그대로.
- 로컬 자동: `pnpm typecheck`, `pnpm test`, `pnpm docs:check`.
- 로컬 브라우저(Supabase 없는 `pnpm dev --webpack` Chromium, 기기 내 미리보기 예시 작품): 이름을 바꾼 [`palette-picker-shapes.mjs`](tests/browser/palette-picker-shapes.mjs)·[`fiction-palettes.mjs`](tests/browser/fiction-palettes.mjs)·[`tron-matrix-palettes.mjs`](tests/browser/tron-matrix-palettes.mjs)·[`protoss-palette.mjs`](tests/browser/protoss-palette.mjs)·[`starwars-palettes.mjs`](tests/browser/starwars-palettes.mjs)·[`nostromo-palette.mjs`](tests/browser/nostromo-palette.mjs)·[`odyssey-palette.mjs`](tests/browser/odyssey-palette.mjs)·[`new-palettes.mjs`](tests/browser/new-palettes.mjs)·[`frontier-palettes.mjs`](tests/browser/frontier-palettes.mjs)가 통과. 팝오버 순서·`aria-label`(예: `테마 · 117`)·새로고침 뒤 선택 유지·설정 `segmented` 선택을 새 이름으로 확인했다.
- 로컬 수동: 117 다크 팝오버와 그리드 라이트 설정 스크린샷에서 새 이름이 두 줄 격자·한 줄 버튼 안에 들어가는 것을 봤다.
- 미확인: CI, 운영 배포, Safari, 실제 기기.

## 2026-10-23 — 우주 개척 테마 다섯 (엔드리스 스페이스)

- 기준: main `9670da1`. 목표: 사용자가 고른 시안 넷(탐구·특이점·정수·유적)과 추가로 고른 궤도를 스물세~스물일곱 번째 색 계열로. 유적은 선조 유적과 이름이 겹쳐 고대 회로로 바꿨다.
- 대비(WCAG 2), 라이트·다크 순. 탐구: `muted` 6.4·7.8(집필실 바닥 위 5.9), `link` 6.4·10.0, 분류 글자 5.9·8.5, 주요 버튼 글자 14.0·12.9, 선택 글자 11.7·12.6, 표지 제목 7.6. 특이점: `muted` 6.1·7.3(5.3), `link` 5.6·8.3, 분류 5.1·6.8, 버튼 16.7·15.4, 선택 15.3·13.7, 표지 보조 글자 5.3. 정수: `muted` 6.3·7.2(5.6), `link` 5.2·11.6, 분류 5.2·10.9, 버튼 10.6·9.5, 선택 11.4·12.9, 라이트 검은 머리줄 글자 16.2·흐린 글자 7.4. 고대 회로: `muted` 6.3·7.4(5.7), `link` 5.9·12.3, 분류 5.9·10.7, 버튼 6.9·10.2, 선택 9.1·11.1, 표지 보조 10.4. 궤도: `muted` 6.3·7.7(5.9), `link` 6.3·12.4, 분류 6.0·12.0, 버튼 6.7·10.2, 선택 8.1·12.6, 표지 보조 12.8.
- 로컬 자동: `pnpm typecheck`, `pnpm test`(215 통과, `tests/theme.test.ts`에 다섯 값과 비슷한 잘못된 값 갱신), `pnpm docs:check`.
- 로컬 브라우저(Supabase 없는 `pnpm dev --webpack` Chromium, 기기 내 미리보기 예시 작품): 새 [`frontier-palettes.mjs`](tests/browser/frontier-palettes.mjs)가 통과. 다섯 계열 각각 고르기 순서(노스트로모 다음), 고른 값 저장·새로고침 유지·설정 › 색 계열 선택 표시, 라이트·다크 × 1280·360px의 홈·서재·테마 팝오버·독서·집필실 홈·편집 화면에서 바탕색, 헤더 아래 장식, 표지 그림과 기본 표지 숨김, 표지 제목이 표지 안, 360px 헤더 한 줄, 주요 버튼·팝오버 선택 색, 장면 번호, 구분선, 집필실 분류 기호, 가로 스크롤 없음을 단언. `palette-picker-shapes.mjs`·`new-palettes.mjs`·`nostromo-palette.mjs`도 통과.
- 로컬 수동: 다섯 계열 × 라이트·다크 × 1280·360px 스크린샷을 시안과 나란히 봤다. 첫 적용에서 표지 SVG 색이 이중으로 인코딩돼 검게 나오던 것, 특이점·정수·고대 회로 표지 제목이 조각·제단·회로선과 겹치던 것, 정수 라이트 머리줄이 시안(검정)과 다르던 것, 궤도 360px 헤더가 두 줄로 내려가던 것을 고쳤다.
- 글꼴 고지: 다섯 글꼴 OFL.txt는 google/fonts `45e3d52`에서, 배포 파일 저작권은 Google Fonts CSS의 latin woff2 이름 테이블에서 읽어 `public/licenses/fonts.txt`에 더했다.
- 미확인: CI, 운영 배포, 웹폰트 실제 표시(로컬 dev는 Google Fonts 프록시를 거침), Safari, 실제 기기.

## 2026-10-23 — 화면 변경 없이 글꼴 라이선스 동봉

- 기준 main `bf881a961be4331e7f8f273ebd6acd493b444343`. 사용자 승인 범위는 화면 메뉴·링크·문구를 추가하지 않고 실제 앱 배포물에 글꼴 고지를 포함하는 것이다. 새 정적 파일 [`public/licenses/fonts.txt`](public/licenses/fonts.txt)만 앱에 제공하며 폰트·메타데이터·글리프·CSS·라우트·설정·개인정보 흐름은 변경하지 않는다.
- 33종(32종 OFL 1.1·Syncopate Apache 2.0)의 개별 원문과 저작권을 보존했다. 고정 Google Fonts 원문 29개와 고정 npm 원문 2개의 해시를 기존 조사 증거에 대조하고 줄바꿈과 줄끝 공백만 정리해 전체가 고지 파일에 포함됨을 확인했다. 마루부리·나눔바른고딕은 네이버 공식 저작권/RFN 안내와 OFL 전문을 사용한다. SIL 텍스트의 직접 HTTP 요청은 403이었으며 이미 원문과 해시를 확인한 Google Fonts 나눔고딕의 동일한 OFL 1.1 전문을 사용했다. 네이버 권리자 안내는 공식 사이트의 실제 응답에서 추출했다.
- 로컬: 최적화 빌드 통과. 최적화 서버의 `/licenses/fonts.txt`를 익명 GET해 HTTP 200·`text/plain; charset=UTF-8`·173,116바이트·파일 전체 일치를 확인했다. SHA-256은 `1cec6a8b866efc3ca87f864a23a61587fb2bfb1575d7c3b7ef6bc62a1d414d1e`. 33개 글꼴 구분·32개 OFL/1개 Apache 구분·원문 전문 31개와 네이버 고지/OFL 2개·운영 파일 저작권 보존을 확인했다. 별도 단위 검사는 추가하지 않았다. 화면·폰트 파일 변경이 없어 테마별 화면 검사는 다시 하지 않았다.
- main·CI: [PR #81](https://github.com/inf1si/Kosmos/pull/81)로 `8bae034b96eb4bd2353dab9154b8afa5aa670ae6`에 반영했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/39830495253)와 [main CI](https://github.com/inf1si/Kosmos/actions/runs/39830863330)가 각각 첫 실행에서 타입·215개 검사·빌드·암호화 왕복·19개 Anti Slop 규칙(219개 파일, 0건)을 통과했다.
- 운영: Vercel `dpl_7tpHNwqkiYot9DL9BatSG568x4x5`의 정확한 소스 SHA·production READY·www/root/기존 Vercel 별칭을 확인했다. 실제 `https://www.orbiter.ink/licenses/fonts.txt`, root의 같은 경로(www로 이동), 기존 `kosmos-ashy.vercel.app`의 같은 경로를 익명 GET해 모두 HTTP 200·`text/plain; charset=utf-8`·173,116바이트·전체 해시 일치·33종 구분을 확인했다. 원고나 계정은 사용하지 않았으며 폰트·UI 코드 변경은 없다. 로컬 검증 서버를 종료했다. [조사/제공 안내](docs/font-license-audit-2026-10-23.md)·[파일 해시·출처·운영 응답](docs/font-license-audit-2026-10-23.json).

## 2026-10-23 — 글꼴 라이선스 전수조사

- 기준 main `bf881a961be4331e7f8f273ebd6acd493b444343`. Google Fonts 공용 요청 20종·Next Font 12종·npm 4종에서 중복 3종을 제외한 33종과 기기 글꼴 이름 6종을 조사했다. Google Fonts 원문은 `45e3d5269e4a17d823f6d84470bc084dc5ae46f6`으로 고정했다. 라이선스는 32종 OFL 1.1·Syncopate Apache 2.0이다.
- 실제 www 공개 독서의 CSS 14개·font-face 선언 3,210개에서 33종의 전달 경로/굵기별 대표 파일 64개를 내려받아 이름 테이블의 저작권·버전·라이선스·URL과 SHA-256을 보존했다. npm에서 import한 CSS가 참조하는 202개 파일도 확인했다. 프리텐다드·원티드 산스 184개는 OFL 메타데이터가 있으며 마루부리·나눔바른고딕 18개에는 없다.
- 운영 대표 검사에서 고지가 부족했던 나눔고딕·나눔명조·나눔손글씨 붓·나눔바른고딕·마루부리는 CSS가 참조하는 운영 파일 470개 전체를 추가 확인했다. 470개 모두 저작권은 있지만 OFL 설명/URL은 없었다. 공식 네이버 안내·OFL 원문과 대조해 배포 고지 보완 대상으로 기록했다. 다른 28종의 모든 글리프 범위까지 바이너리 전수 검사를 했다는 뜻은 아니다.
- [보고서](docs/font-license-audit-2026-10-23.md)·[원문/패키지/운영 대표 파일 증거](docs/font-license-audit-2026-10-23.json)에 조건·한계를 구분했다. 로그인·원고·게시 쓰기 없이 공개 파일을 읽었다. 조사 문서만 작성했으며 고지 파일의 실제 배포는 미수행이다. 기능 코드를 바꾸지 않아 기능 테스트·빌드·배포는 수행하지 않았다.

## 2026-10-22 — 공개 화면 저작권 고지

- 기준: main `bf881a9`. 목표: 서재·독서 화면·설정집 바닥에 공개 자기소개 이름으로 `© 연도 이름. All rights reserved.` 한 줄. 이름이 없으면 감춤. RSS·이용 허락 표시는 범위 밖.
- 로컬 자동: `pnpm typecheck`, `pnpm test`(215 통과, 새 단위 검사 없음), 바꾼 소스·검사 파일 oxlint 0건, `pnpm docs:check`.
- 로컬 브라우저: 새 [`public-copyright.mjs`](tests/browser/public-copyright.mjs)가 Supabase 없는 `pnpm dev` Chromium에서 통과. 기기 내 미리보기에 합성 작품 둘(2024·2026 공개)과 작가 이름을 넣어 이름 없음 → 줄 없음, 앞뒤 공백 제거, 서재 `2024–2026`, 독서·설정집은 그 작품 연도, 독서 끝의 마지막 줄 위치를 단언. 스물두 계열 × 라이트·다크 × 360·1280px의 서재·독서·설정집에서 고지가 보이고 화면 안에 있으며 12px, 가로 넘침 없음. 기존 `library-mobile.mjs`도 통과.
- 로컬 SSR: 가짜 Supabase REST 서버(`publications`·`author_profile` 응답)를 `NEXT_PUBLIC_SUPABASE_URL`로 지정한 dev에서 `/library`·`/read/…`·`/wiki/…` 서버 HTML에 `© 2025 서버 작가. All rights reserved.`가 들어 있음을 확인.
- 로컬 수동: 마흔네 조합 서재 바닥글(1280·360)과 독서 끝·설정집 바닥글 스크린샷을 봤다. 360px에서는 고지가 사이트 이름 아래 줄로 내려간다. dev 표시 아이콘이 왼쪽 아래를 일부 가리는 것은 개발 화면에만 있다.
- 미확인: CI, 운영 배포, 운영 자기소개 이름 표시, 실제 기기·Safari.

## 2026-10-22 — 노스트로모 테마 (에일리언)

- 기준: main `25aea06`. 목표: 시안에서 사용자가 고른 A 노스트로모 단말기를 스물두 번째 색 계열로.
- 대비(WCAG 2), 라이트·다크 순: `muted` 5.5·6.8(집필실 바닥 위 5.1·7.1, 집필실 hover 위 5.2·5.7), `link` 5.5·10.2, 분류 글자 5.6·8.6(집필실 패널 위 6.7·7.9), 주요 버튼 글자 11.7·12.5, 선택 글자 13.2·13.2, 장면 번호·표지 제목 12.2·12.8, 표지 보조 글자 7.2·7.2.
- 로컬 자동: `pnpm test`(215 통과), `pnpm typecheck`, 바꾼 소스·검사 파일 oxlint 0건, `pnpm docs:check`. `tests/theme.test.ts`는 `nostromo`를 인정하고 `Nostromo`·`alien`·`mother`는 보라로 돌아가는지 단언.
- 로컬 브라우저: 새 [`nostromo-palette.mjs`](tests/browser/nostromo-palette.mjs)가 Supabase 없는 `pnpm dev` Chromium에서 통과. 팝오버 20~22번째(제국·오디세이·노스트로모), 고르기·저장·새로고침 유지, 집필실 설정의 같은 값과 선택 색·모서리, 헤더 테마 버튼 모양·팝오버 선택 색, 라이트·다크 × 1280·360px에서 홈·서재·독서·집필실 홈·편집의 계열 장식(자판 띠·탐지기 기호·브라운관 표지·주사선 주요 버튼·호박색 키 분류 글자·탐지기 구분선과 장면 번호), 표지 제목이 화면 안·지평선 위에 있는지, 가로 스크롤 없음. 기존 `palette-picker-shapes.mjs`·`new-palettes.mjs`·`odyssey-palette.mjs`·`starwars-palettes.mjs`도 다시 통과.
- 로컬 수동: 라이트·다크 × 1280·360px의 홈·서재·독서·집필실 홈·편집 스크린샷과 팝오버·설정 창을 봤다. 고친 것: 다크 구분선에서 탐지기 반원이 바탕에 묻힘(퍼티색 테 추가). 이 환경은 Google Fonts가 막혀 Jost·VT323·IBM Plex Mono는 대체 글꼴로만 봤다.
- 미확인: 운영 Google Fonts 응답(Jost·VT323 실제 폭), WebKit·Safari의 `repeating-conic-gradient` 표지 격자, CI, 운영 배포, 실제 기기. 제목이 이미 "01."로 시작하는 장면은 다른 번호 테마처럼 번호가 겹쳐 보인다. 바이오쇼크 테마 PR과 병합 순서가 겹치면 늦게 병합하는 쪽이 계열 번호·절 번호·조합 수를 맞춘다.

## 2026-10-22 — 고정된 서재 복귀와 독서 메뉴 정리

- 기준: main `14525c5e5b1ffa0a49e0fbd70ad7adaa57b7bd50`. 조사 때 실제 www의 360·1280px 화면을 900px 스크롤하면 헤더의 서재 메뉴는 화면 밖으로 나가고 52px 고정 줄에는 목차·읽기 설정만 남는 것을 확인했다. 사용자 승인에 따라 **← 서재**를 고정 줄에 넣고 독서 헤더의 서재·집필실만 숨겼다. 로고·작품 설정집·테마·다른 화면의 메뉴와 독서 하단 작품 목록은 유지한다.
- 적용 범위: 복귀는 항상 `/library`이며 이력 뒤로가기를 호출하지 않는다. 서재 제목·표지·작품 읽기로 같은 탭에서 열면 작품 ID·정렬·카드의 화면 안 위치만 `sessionStorage`에 기록한다. 해당 작품의 복귀 링크로 돌아왔을 때 정렬·카드 위치·작품 읽기 초점을 복원하고 기록을 소비한다. 글꼴 로딩과 목록 정렬 뒤 카드 기준으로 복원해 화면 폭 변경에도 대응한다. 직접 진입·다른 작품의 오래된 기록·손상된 기록·저장소 차단은 목록 처음으로 간다. 원고·공개 순서·판본·계정·백업 데이터는 바꾸지 않는다.
- 브라우저: [`reader-library-return.mjs`](tests/browser/reader-library-return.mjs)가 최적화 빌드 Chromium·WebKit에서 통과했다. 합성 작품 8개에서 세 입구 → 스크롤 → 목차 이동 → 읽기 설정 열기 → Esc/설정 열린 채 복귀, 고정 링크의 클릭·Enter와 하단 복귀, 정렬·카드 위치(2px 이내)·초점 복원, 360↔1280px 변경, 직접 진입/손상/다른 작품 기록/저장소 차단을 확인했다. 42개 테마 × 360·1280px의 52px 한 줄·화면 중앙 작품명·조작 겹침/가로 넘침 없음을 확인했고 42개 모바일 도구줄을 모아 눈으로 봤다. 증거: `test-results/reader-library-return/optimized-chromium/`, `optimized-webkit/`. 실제 작가 자료를 쓰거나 서버에 게시하지 않았다.
- 회귀: 기존 `reader-title-align.mjs`의 제목 중앙·긴 제목 말줄임·목차/설정 검사와 `reader-preferences.mjs`의 글꼴 20종·크기/폭 선택·저장 및 웹폰트 16종 실제 렌더링 검사도 통과했다.
- 로컬 검사: 타입·전체 Anti Slop 린트·215개 Node 검사·최적화 빌드·문서 검사 통과. React 검토에서 저장소 읽기는 브라우저 효과/이벤트에서만 수행하며 임시 복귀 정보는 ref로 보관하고, 비동기 글꼴 대기 뒤에는 언마운트 여부를 확인한다.
- main·CI: [PR #79](https://github.com/inf1si/Kosmos/pull/79), 소스 `19d99c40b89f1c3b60cc781c5a1c178751c58067`. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/39730044847)는 첫 실행에서 이전 작업과 같은 Next.js 글꼴 빌드의 `next/font/google queries have exactly one entry` 오류로 실패했고 같은 SHA 재실행에서 통과했다. 소스 변경은 없으며 원인은 확정하지 않았다. [main CI](https://github.com/inf1si/Kosmos/actions/runs/39730450384)는 첫 실행에서 타입·215개 검사·빌드·암호화 왕복·19개 Anti Slop 규칙(218개 파일, 0건)이 통과했다.
- 운영: Vercel `dpl_BcNCR1hrBy5pxHjEoXzDrKR1WAuL`의 정확한 소스 SHA·production READY·www/root/기존 Vercel 도메인 별칭을 확인했다. 실제 www에서 익명 Chromium·WebKit 각각 360·1280px의 서재 정렬 → 작품 열기 → 스크롤 → 목차 선택 → 읽기 설정 → 클릭/Enter 복귀를 확인했다. 카드 위치 2px 이내·정렬·초점 복원과 임시 기록 소비, 설정 창이 열린 채 복귀, 직접 진입 시 서재 맨 위, 서재·설정집 기존 메뉴도 통과했다. 두 브라우저에서 각각 42개 테마 × 두 폭의 고정 52px 막대·가운데 제목·조작 요소 배치와 가로 넘침 없음을 확인했다. 운영 모바일·데스크톱 스크린샷을 눈으로 확인했고 페이지 오류·API 쓰기 요청은 없었다. 증거: `test-results/reader-library-return/live-chromium/`, `live-webkit/`(운영 검사 스크립트는 로컬 전용).
- 미확인: 실제 모바일 기기. 실제 로그인 계정·원고 편집·게시 쓰기는 이번 검증에 사용하지 않았다.

## 2026-10-22 — 로고를 메인으로 통일

- 기준: 최신 main `808f80035910a4fc340d88b253f0a787374cb4a6`. 서재·독서·설정집 공용 로고만 `/library`로 향하던 것을 `/`로 통일하고, 공용 헤더에 **서재**(`/library`) 링크를 더했다. 집필실·노트·메인·소개·개인정보의 기존 홈 로고, 작품별 독서/설정집 링크와 독서 하단 **작품 목록**은 유지한다. 저장·권한·게시·테마 CSS 변경은 없다.
- 로컬: 타입 검사·Anti Slop 전체 린트·215개 Node 검사·최적화 빌드 통과. 새로 추가한 단위 테스트는 없으며 실제 탐색 동작을 별도 브라우저 스크립트로 검사했다.
- 최적화 브라우저: Chromium·WebKit 각각 서재/독서/설정집 × 42개 테마 × 360·1280px(252개 헤더 구성)에서 화면 가로 넘침과 헤더 밖 조작 요소가 없었다. 모바일 설정집 헤더 42개를 모아 기존 테마 모양·메뉴 표시를 눈으로 확인했다. 로고 클릭·키보드 Enter → 실제 메인 h1, 브라우저 뒤로, 서재 메뉴 → 실제 작품 목록, 독서 하단 작품 목록, 집필실 메뉴, 집필실·노트의 사이드바 로고(모바일 서랍 포함), 소개·개인정보 로고를 실제로 눌러 확인했다. 합성 예시 자료만 사용했으며 페이지 오류·API 쓰기 요청은 없었다. 증거: `test-results/logo-navigation/local-chromium/`, `local-webkit/`(실행 스크립트는 로컬 전용).
- WebKit 스크립트의 첫 시도는 현재 서재로 다시 이동한 직후 다음 페이지로 넘어가며 탐색이 충돌했다. 같은 페이지 자기 링크를 반복 클릭하는 검사를 제외하고 독서·설정집에서 서재로 돌아오는 실제 경로를 기다리도록 고친 뒤 통과했다. 앱 코드는 바꾸지 않았다.
- main·CI: [PR #78](https://github.com/inf1si/Kosmos/pull/78), 소스 `bd47f902fccdfd6fb8c7d0b68aabd1ccf1661d83`. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/39723036120) 성공. [main CI](https://github.com/inf1si/Kosmos/actions/runs/39723197509)는 첫 실행에서 Next.js 글꼴 빌드의 `next/font/google queries have exactly one entry` 오류로 실패했으나 같은 SHA의 두 번째 실행에서 타입·215개 검사·빌드·암호화·19개 Anti Slop 규칙 0건이 모두 통과했다. 재실행 외 소스 변경은 없으며 빌드 오류 원인은 확정하지 않았다.
- 운영: Vercel `dpl_J2qz8eM7ucSXsKZm5SVLCvfdGe7A`의 정확한 SHA·production READY·www/root 별칭을 확인했다. 실제 www에서 익명 Chromium·WebKit 각각의 같은 252개 헤더 구성과 로고 클릭/Enter·뒤로·서재 메뉴·독서 하단 복귀·집필실 로그인 화면·소개/개인정보 로고 검사가 통과했고 페이지 오류·API 쓰기 요청이 없었다. 증거: `test-results/logo-navigation/production-chromium/`, `production-final-webkit/`. WebKit의 첫 두 실행은 메인에서 소개 페이지 RSC 사전 요청이 `Load request cancelled`로 끝나 오류 단언에 걸렸다(실제 이동 단언은 통과). 종료 단계와 사용 중 오류를 따로 기록한 세 번째 실행은 두 종류 오류가 모두 0건으로 통과했다. 창 종료에 따른 취소 가능성을 조사했으나 정확한 발생 시점·원인은 확정하지 않았으며 앱 코드는 바꾸지 않았다.
- 미확인: 실제 모바일 기기와 실제 로그인 계정의 운영 집필실/노트 로고 클릭. 해당 사이드바는 로컬 미리보기에서 확인했으며 실제 계정 자료를 사용하지 않았다.

## 2026-10-22 — 오디세이 테마

- 기준: main `73ec845`(PR #74 병합 뒤)에서 만들고, PR #77(프로토스)·#76(타투인·제국) 병합 뒤 `417479f`를 합쳐 제국 다음 순서로 맞췄다. 목표: 시안에서 사용자가 고른 A 오디세이를 스물한 번째 색 계열로.
- 대비(WCAG 2), 라이트·다크 순: `muted` 6.0·7.5(집필실 바닥 위 5.7·7.7, 집필실 hover 위 5.6·6.5), `link` 7.6·9.7, 분류 글자 7.7·10.1, 주요 버튼 글자 18.1·16.2, 선택 글자 15.0·13.8, 장면 번호 글자 16.9·18.4, 표지 제목 16.7·17.1, 표지 보조 글자 6.0·7.9.
- 로컬 자동: `pnpm test`, `pnpm typecheck`, 바꾼 소스·검사 파일 oxlint 0건, `pnpm docs:check`. `tests/theme.test.ts`는 `odyssey`를 인정하고 `Odyssey`·`hal`·`2001`은 보라로 돌아가는지 단언.
- 로컬 브라우저: 새 [`odyssey-palette.mjs`](tests/browser/odyssey-palette.mjs)가 Supabase 없는 `pnpm dev` Chromium에서 통과. 팝오버 19~21번째(타투인·제국·오디세이), 고르기·저장·새로고침 유지, 집필실 설정의 같은 값과 선택 색·모서리, 헤더 테마 버튼 모양·팝오버 선택 색, 라이트·다크 × 1280·360px에서 홈·서재·독서·집필실 홈·편집의 계열 장식(조명판 띠·모노리스 기호와 표지·분류 글자 판·구분선·모니터 장면 번호·HAL 눈), 표지 제목이 표지 안·모노리스 위에 있는지, HAL 눈이 집필실 분류 글자·제목, 서재 제목 줄 글자(제목·편수·마지막 공개)와 겹치지 않는지, 가로 스크롤 없음. 기존 `palette-picker-shapes.mjs`·`new-palettes.mjs`·`hitchhiker-palette.mjs`·`tron-matrix-palettes.mjs`·`protoss-palette.mjs`·`starwars-palettes.mjs`도 합친 뒤 다시 통과.
- 로컬 수동: 라이트·다크 × 1280·360px의 홈·서재·독서·집필실 홈·편집 스크린샷과 서른여섯 조합 팝오버(합치기 전)를 봤다. 이 환경은 Google Fonts가 막혀 있어 검사 브라우저에서 Michroma·IBM Plex Sans KR·고운바탕을 @fontsource 파일로 대신 내려 실제 글꼴 폭으로 확인했다. 고친 것: 다크 집필실 표지 미니 카드에서 모노리스가 안 보임(왼쪽 1px 테 추가).
- 미확인: 운영 Google Fonts 응답, WebKit·Safari의 `aspect-ratio` 가상 요소·`skewX` 그림자, CI, 운영 배포, 실제 기기. 360px 헤더는 다른 계열처럼 메뉴가 둘째 줄로 내려간다. 제목이 이미 "01."로 시작하는 장면은 다른 번호 테마처럼 번호가 겹쳐 보인다.

## 2026-10-22 — 타투인·제국 테마 (스타워즈)

- 기준: main `73ec845`(PR #74 병합 뒤)에서 만들고, PR #77(프로토스) 병합 뒤 `fef5d48`을 합쳐 프로토스 다음 순서로 맞췄다. 목표: 시안에서 사용자가 고른 A2 타투인·B 제국을 각각 색 계열로.
- 대비(WCAG 2), 라이트·다크 순: 타투인 `muted` 5.5·7.5(집필실 바닥 위 5.1), `link` 5.5·10.2, 분류 글자 6.4·10.2, 주요 버튼 글자 7.6·8.2, 선택 글자 7.8·9.5, 표지 제목 13.9. 제국 `muted` 6.1·7.1(집필실 바닥 위 5.5), `link` 6.4·9.7, 분류 글자 7.2·10.5, 주요 버튼 글자 13.5·14.6, 콘솔 장면 번호 6.6, 표지 분류 줄 13.
- 로컬 자동: `pnpm test`(215개), `pnpm typecheck`, 바꾼 소스·검사 파일 oxlint 0건, `pnpm docs:check`. `tests/theme.test.ts`는 `tatooine`·`empire`를 인정하고 `Tatooine`·`tatoine`·`Empire`·`sith`는 보라로 돌아가는지 단언.
- 로컬 브라우저: 새 [`starwars-palettes.mjs`](tests/browser/starwars-palettes.mjs)가 Supabase 없는 `pnpm dev` Chromium에서 통과. 팝오버 18~20번째(프로토스·타투인·제국), 고르기·저장·새로고침 유지, 집필실 설정의 같은 값과 선택 색, 헤더 테마 버튼 모양·팝오버 선택 색, 라이트·다크 × 1280·360px에서 홈·서재·독서·집필실 홈·편집의 계열 장식(사구·벽 패널 띠, 해 둘·전투 요새 표지, 줄무늬·계급 명판 분류 글자, 광선검 구분선, 장면 번호), 표지 제목이 표지 안에 있는지, 가로 스크롤 없음. `palette-picker-shapes.mjs`(목록에 둘 추가, 마흔 조합 팝오버)·`new-palettes.mjs`·`tron-matrix-palettes.mjs`·`hitchhiker-palette.mjs`도 다시 통과.
- 로컬 수동: 두 계열 × 라이트·다크 × 1280·360px의 홈·서재·독서·집필실 홈·편집 스크린샷과 서른여덟 조합 팝오버(프로토스 합치기 전)를 봤다. 고친 것: 제국 표지 분류 줄이 전투 요새와 겹침(요새를 아래로), 360px 표지 제목이 위로 붙음(아래 정렬), 타투인 다크 사구 띠가 잘 안 보임(밝게).
- 미확인: 실제 웹폰트(이 환경은 Google Fonts가 막혀 Saira Stencil One·Chakra Petch를 대체 글꼴로 봄), WebKit·Safari의 SVG 데이터 URI 흐림 필터, CI, 운영 배포, 실제 기기. 제목이 이미 "01."로 시작하는 장면은 다른 번호 테마처럼 번호가 겹쳐 보인다.

## 2026-10-22 — 프로토스 테마

- 기준: main `73ec845`(PR #74 병합 뒤). 목표: 시안에서 사용자가 고른 프로토스 다듬은 안(A2)을 색 계열로.
- 대비(WCAG 2), 라이트·다크 순: `muted` 6.0·7.5(집필실 바닥 위 5.5·7.7), `link` 5.6·11.7, 분류 글자 5.7·11.6, 주요 버튼 글자 6.4(그러데이션 윗부분 5.0)·7.4, 선택 글자 8.5·10.9, 장면 번호 글자 5.6·11.7, 표지 분류 글자 5.8·8.9. 금빛 `--pub-gold`는 선 전용(라이트 2.7:1이라 글자에 쓰지 않음).
- 로컬 자동: `pnpm test`, `pnpm typecheck`, 바꾼 소스·검사 파일 oxlint, `pnpm docs:check`. `tests/theme.test.ts`는 `protoss`를 인정하고 `Protoss`·`aiur`는 보라로 돌아가는지 단언.
- 로컬 브라우저: 새 [`protoss-palette.mjs`](tests/browser/protoss-palette.mjs)가 Supabase 없는 `pnpm dev` Chromium에서 통과. 팝오버 16~18번째(트론·매트릭스·프로토스), 고르기·저장·새로고침 유지, 집필실 설정의 같은 값과 선택 색·금빛 테, 헤더 테마 버튼 모양·팝오버 선택 색, 라이트·다크 × 1280·360px에서 홈·서재·독서·집필실 홈·편집의 계열 장식(금빛 선·파랑 빛·수정 기호·표지 수정과 받침 호·이중 테·구분선·장면 번호 호·분류 수정·원고 머리 선), 표지 제목이 표지 안·수정 아래에 있는지, 가로 스크롤 없음. `palette-picker-shapes.mjs`(목록에 추가)·`new-palettes.mjs`·`tron-matrix-palettes.mjs`·`fiction-palettes.mjs`·`infinite-palettes.mjs`·`hitchhiker-palette.mjs`도 다시 통과.
- 로컬 수동: 라이트·다크 × 1280·360px의 홈·서재·독서·집필실 홈·편집, 팝오버, 설정 창 스크린샷을 봤다. 고친 것: 360px 표지에서 분류 줄을 숨기면 제목이 위로 붙어 수정과 겹침(아래 정렬), 라이트 표지 분류 글자 대비 4.5:1 → 5.8:1.
- 미확인: 실제 웹폰트 Syncopate(이 환경은 Google Fonts가 막혀 대체 글꼴로 봄), WebKit·Safari의 `clip-path` 수정·원뿔 그러데이션 호, CI, 운영 배포, 실제 기기. 제목이 이미 "01."로 시작하는 장면은 다른 번호 테마처럼 번호가 겹쳐 보인다.

## 2026-10-21 — 트론·매트릭스 테마

- 기준: main `9bb3273`(PR #73 병합 뒤). 목표: 시안에서 사용자가 고른 A 트론·B 매트릭스를 각각 색 계열로.
- 대비(WCAG 2), 라이트·다크 순: 트론 `muted` 5.8·7.9(집필실 바닥 위 5.5), `link` 5.5·14.5, 명판 분류 글자 5.3·12.1, 주요 버튼 글자 5.4·12.1, 선택 글자 7.8·12.8. 매트릭스 `muted` 6.3·7.2(집필실 바닥 위 5.8), `link` 5.9·16.3, 주요 버튼 글자 5.5·11.6, 선택 글자 8.0·13.3.
- 로컬 자동: `pnpm test`(215개), `pnpm typecheck`, 바꾼 소스·검사 파일 oxlint 0건, `pnpm docs:check`. `tests/theme.test.ts`는 `tron`·`matrix`를 인정하고 `Tron`·`grid`·`Matrix`·`neo`는 보라로 돌아가는지 단언.
- 로컬 브라우저: 새 [`tron-matrix-palettes.mjs`](tests/browser/tron-matrix-palettes.mjs)가 Supabase 없는 `pnpm dev` Chromium에서 통과. 팝오버 14~16번째(히치하이커·트론·매트릭스), 고르기·저장·새로고침 유지, 집필실 설정의 같은 값과 선택 색, 헤더 테마 버튼 모양·팝오버 선택 색, 라이트·다크 × 1280·360px에서 홈·서재·독서·집필실 홈·편집의 계열 장식(격자·궤적 띠·원반·코드비·커서·`[ ]`·구분선·장면 번호·분류 글자), 표지 제목이 표지 안에 있는지, 가로 스크롤 없음. `palette-picker-shapes.mjs`(목록에 둘 추가)·`new-palettes.mjs`·`fiction-palettes.mjs`·`infinite-palettes.mjs`·`hitchhiker-palette.mjs`도 다시 통과.
- 로컬 수동: 두 계열 × 라이트·다크 × 1280·360px의 홈·서재·독서·집필실 홈·편집 스크린샷과 서른네 조합 팝오버를 봤다. 고친 것: 매트릭스 360px 표지 제목이 위로 붙음(아래 정렬), 작품 읽기 커서가 안 보임(`font-size:0`에서 em 크기가 0이 되어 px로), 고르기 아이콘 Pill이 링크 아이콘처럼 보여 Binary로.
- 미확인: 실제 웹폰트(이 환경은 Google Fonts가 막혀 대체 글꼴로 봄), WebKit·Safari의 `background-clip:text`·세로쓰기·`perspective`·`content` 대체 글, CI, 운영 배포, 실제 기기. 깜박이는 커서는 스크린샷에 꺼진 순간이 찍히기도 한다. 제목이 이미 "01."로 시작하는 장면은 다른 번호 테마처럼 번호가 겹쳐 보인다.

## 2026-10-21 — 테마 고르기 버튼 모양

- 기준: main `4e7bb60`(PR #72 병합 뒤). 목표: 잉크부터 히치하이커까지 열두 계열의 헤더 테마·밝기 버튼, 테마 팝오버 버튼, 집필실 `segmented`(설정 › 색 계열)가 각 계열 주요 버튼 모양·색을 따르게 한다. 원인 확인: `git log -S`로 보면 고르기 버튼 계열 규칙은 카세트·사이버(처음부터)와 컬럼비아 선택 금박 선(#61)뿐이고 가이드에 기본 상자로 두라는 근거는 없었다.
- 로컬 브라우저: 새 [`palette-picker-shapes.mjs`](tests/browser/palette-picker-shapes.mjs)가 Supabase 없는 `pnpm dev` Chromium에서 통과. 열다섯 계열 × 라이트·다크에서 선택된 팝오버 버튼과 설정 색 계열 선택이 보라와 다르고, 컬럼비아 밖 열두 계열은 팝오버 버튼·헤더 테마 버튼 모서리(반경·`clip-path`·테두리 두께)도 다르며, 이름이 한 줄에 들어가고, 선조 유적·스파르탄·바벨은 키보드 초점에서 `clip-path`가 풀린다. 같은 검사를 CSS만 main으로 되돌린 상태에서 돌리면 실패했다. 기존 `new-palettes.mjs`·`fiction-palettes.mjs`·`infinite-palettes.mjs`·`hitchhiker-palette.mjs`도 통과.
- 로컬 수동: 서른 조합 × 1280·360px 헤더 팝오버와 1280px 설정 › 색 계열 줄을 스크린샷으로 봤다(/mnt/project-files/picker-shapes-2026-10-21/). 고친 것: 바벨·무한·히치하이커 팝오버에서 "실마릴리온"·"히치하이커"가 두 줄로 꺾임(안쪽 여백을 늘리지 않고 한 줄 고정), 나사펑크 팝오버의 보라 고르기 원이 네모로 그려짐.
- 로컬 자동: `pnpm test`(215개), `pnpm typecheck`, 새 검사 파일 oxlint 0건, `pnpm docs:check`. `app-settings.mjs`는 집필실 첫 화면에서 원고 편집기를 기다리다 시간 초과로 실패하는데 CSS를 main으로 되돌려도 같아 이 변경과 무관하다(집필실 첫 화면이 홈으로 바뀐 뒤 검사가 갱신되지 않은 것으로 보임, 고치지 않음).
- 미확인: WebKit·Safari의 `clip-path`·`color-mix`·`conic-gradient` 테두리, 실제 웹폰트, CI, 운영 배포, 실제 기기.

## 2026-10-21 — 스파르탄 코타나

- 기준: main `69aa5e9`(PR #71 히치하이커 병합 뒤). 목표: 코타나 시안의 추천 안·안 3·서재 칩을 스파르탄에 구현하고, 병합된 라이트 홀로그램 장면 번호 대비(2.8:1)를 4.5:1 이상으로.
- 대비(WCAG 2), 라이트·다크 순: 장면 번호 글자 5.2·9.9. 칩 상태 색(글자 아님, 3:1 기준) 검토·완료 집필실 바닥 위 4.1·5.1, 판 위 5.1·6.3, 다크 7.6 이상.
- 로컬 브라우저: [`fiction-palettes.mjs`](tests/browser/fiction-palettes.mjs)에 스파르탄 단언을 더해 Supabase 없는 `pnpm dev` Chromium에서 통과. 서재 분류 글자 "01 · 소설" 유지, 회로 작품 번호, 표지 칩, 칩 회로선과 표지 제목 간격, 회로 장면 번호, 데이터 흐름 막대와 머리, 장면 번호 대비 4.5:1 이상(라이트·다크 × 1280·360px), 집필실 칩 상태 점과 분류 글자 칩. 분류 줄 마크업을 바꿔 `new-palettes.mjs`·`infinite-palettes.mjs`·`hitchhiker-palette.mjs`·`library-mobile.mjs`도 다시 돌려 통과.
- 로컬 수동: 스파르탄 라이트·다크 × 1280·360px의 서재 표지, 독서 진행 막대(스크롤 뒤), 장면 제목, 집필실 편집 화면을 2배 스크린샷으로 봤다. 고친 것: 진행 막대 머리가 0%일 때 왼쪽 위에 점으로 남음(막대 안으로 잘라 8px 끝 칸으로).
- 관찰: 오래 켜 둔 `pnpm dev`에서 `/studio`가 가끔 hydration 실패로 다시 그려지며 `<html>`의 `data-palette`가 빠져 보라로 보였다. 이 변경을 빼 둔 main에서도 10번 중 1번 재현했고, dev 서버를 다시 켜면 사라졌다. 운영 빌드에서 일어나는지는 확인하지 않았다.
- 미확인: 실제 웹폰트(Google Fonts가 막혀 Saira Semi Condensed를 대체 글꼴로 봄), WebKit·Safari의 `mask`·`clip-path`, CI, 운영 배포, 실제 기기. 제목이 이미 "01."로 시작하는 장면은 다른 번호 테마처럼 번호가 겹쳐 보인다.

## 2026-10-20 — 히치하이커 테마

- 기준: main `a4ddb9c`(PR #67 무한 테마 병합 뒤). 목표: 시안(Design 캔버스)에서 사용자가 고른 A 안내서 단말기를 새 색 계열로.
- 대비(WCAG 2), 라이트·다크 순: 바탕 위 `muted` 6.5·7.7(집필실 바닥 위 5.9·7.9), `link` 5.8·9.7, 분류 글자 5.6·7.6, 주요 버튼 글자 4.9·5.5, 선택 글자 8.5·10.3, 스티커 글자 12.6, 검은 헤더 위 글자 15.5·흐린 글자 9.7, 표지 제목 아래 분류 12.1. 검토 상태 점은 처음 2.9라 라이트 `--review`를 #a87300으로 바꿨다.
- 로컬 자동: `pnpm test`(215개), `pnpm typecheck`, 바꾼 소스·검사 파일 oxlint 0건, `pnpm docs:check`. `tests/theme.test.ts`는 `hitchhiker`를 인정하고 `Hitchhiker`·`guide`는 보라로 돌아가는지 단언.
- 로컬 브라우저: 새 [`hitchhiker-palette.mjs`](tests/browser/hitchhiker-palette.mjs)를 Supabase 없는 `pnpm dev` Chromium에서 통과. 헤더 팝오버 마지막 항목, 고르기·저장·새로고침 유지, 집필실 설정의 같은 값. 라이트·다크 × 1280·360px에서 홈 수건 띠, 서재 종이색·검은 헤더·수건 띠, 표지 그림 숨김과 DON'T PANIC 내용, DON'T PANIC과 표지 제목 사이 2px 이상, 스티커·주요 버튼 색, 독서 구분선과 두 자리 장면 번호, 집필실 구분선·스티커, 가로 스크롤 없음. `new-palettes.mjs`·`fiction-palettes.mjs`·`infinite-palettes.mjs`도 다시 통과.
- 로컬 수동: 검사가 찍은 20장(홈·서재·독서·집필실 홈·편집 × 라이트·다크 × 1280·360) 중 아홉 장과 설정집 네 장을 눈으로 봤다. 고친 것: 360px 표지에서 DON'T PANIC이 제목과 겹침(분류 줄을 숨기면 제목이 위로 붙어 아래 정렬로), 1280px 표지 행성이 제목과 겹침(위로 올림).
- 미확인: 실제 웹폰트(이 환경은 Google Fonts가 막혀 Fredoka·Jua·Shrikhand를 대체 글꼴로 봄), WebKit·Safari의 `mask`·`color-mix`, CI, 운영 배포, 실제 기기. 제목이 이미 "01."로 시작하는 장면은 다른 번호 테마처럼 번호가 겹쳐 보인다.

## 2026-10-20 — 무한 테마: 바벨·무한

- 기준: main `5efe38e`에서 만들고, 병합 직전 main `c1a4755`(PR #70 헤일로·가운데땅 네 테마)를 받아 충돌을 풀었다(색 계열 목록은 열두 개 뒤에 바벨·무한, 가이드 18절·체크리스트 19절, 스물여덟 조합). 목표: 무한 시안 중 바벨과, 사용자가 알레프+∞를 합쳐 고른 "진정한 무한"(한 점으로 모이는 눈금·성냥 나선·무지갯빛 ∞)을 색 계열로 추가. 처음 PR에 있던 알레프·거울은 빼고 무한 하나로 합쳤다.
- 대비(WCAG 2), 라이트·다크 순. 바벨: 바탕 위 `muted` 5.3·6.7, `link`·분류 글자 5.5·9.6, 주요 버튼 글자 5.5·9.6, 명판 글자 11.5·9.6, 집필실 바닥 위 `muted` 4.8·7.0. 무한(알레프 색 그대로): `muted` 5.9·7.0, `link` 5.5·12.8, 주요 버튼 글자 16.3·17.1, 집필실 바닥 위 `muted` 5.3·7.2. 눈금·나선·∞는 장식이라 대비 기준 밖.
- 로컬 자동: `pnpm test`, typecheck, oxlint, `docs:check`. `tests/theme.test.ts`는 `infinity`를 인정하고 `aleph`·`mirror`는 보라로 돌아가는지 단언.
- 로컬 브라우저: [`infinite-palettes.mjs`](tests/browser/infinite-palettes.mjs)를 Supabase 없는 `pnpm dev`에서 통과. 헤더 팝오버 목록 끝 두 개(바벨·무한), 무한 선택·저장·새로고침 유지, 집필실 설정에서 같은 값과 바벨로 바꾸기. 두 테마 × 라이트·다크 × 1280·360px에서 홈·서재·독서·집필실 홈·원고 가로 넘침 0, 바탕색, 표지 그림, 헤더 띠와 고리, 사이트 이름 ∞, 분류 글자 고리, 알약 버튼, 독서 제목 아래와 집필실 구분선 마스크를 단언. [`new-palettes.mjs`](tests/browser/new-palettes.mjs)(목록 열네 개)와 [`fiction-palettes.mjs`](tests/browser/fiction-palettes.mjs)(목록 9~12번째가 네 테마인지로 바꿈)도 병합 뒤 다시 통과. 병합 뒤 360px 헤더 테마 팝오버(열네 개, 일곱 줄)와 설정 → 화면 색 계열(네 줄, 가로 넘침 0)을 스크린샷으로 확인.
- 로컬 수동: 스크린샷을 눈으로 봤다. 고친 것: 360px 서재 표지에서 나선이 두 줄 제목과 겹쳐 작고 높게, 구분선 ∞가 무지갯빛 가운데(분홍)만 받아 ∞ 자리에만 원뿔 그라디언트를 깔았다.
- 미확인: 웹폰트(Google Fonts가 막혀 대체 글꼴로 봄), 실제 기기·Safari의 `mask`·`clip-path`·`conic-gradient`·`color-mix` 표시, 운영 배포.

## 2026-10-19 — 선조 유적·스파르탄·붉은 책·실마릴리온 테마

- 기준: main `e1bf2b5`(PR #69 병합 뒤). 목표: 시안(아티팩트)에서 사용자가 고른 A 선조 유적·B2 스파르탄×인피니티·C 붉은 책·E 실마릴리온을 새 색 계열로.
- 대비(WCAG 2), 라이트·다크 순. 선조 유적: 바탕 위 `muted` 5.3·7.3(집필실 바닥 위 4.8), `link` 5.4·11.5, 주요 버튼 글자 4.9·10.2(라이트 버튼 위쪽 밝은 띠를 25%까지로 줄여 글자 윗부분 4.0 → 4.9 이상), 명판 10.7·9.9. 스파르탄: `muted` 5.4·7.3(바닥 위 4.9), `link` 6.9·11.4, 주요 버튼 6.3·8.3, 명판 8.3·8.1. 붉은 책: `muted` 5.5·7.0(바닥 위 4.8), `link` 5.9·10.7, 분류 글자 6.6·7.3, 주요 버튼 8.7·5.2, 표지 분류 6.1·6.2. 실마릴리온: `muted` 5.6·7.6(바닥 위 5.0), `link` 6.5·10.6, 분류 글자 7.9·13.1, 주요 버튼 11.6·10.0 이상.
- 로컬 브라우저: 새 [`fiction-palettes.mjs`](tests/browser/fiction-palettes.mjs)와 갱신한 [`new-palettes.mjs`](tests/browser/new-palettes.mjs)(팝오버 목록 열두 개)가 Supabase 없는 `pnpm dev` Chromium에서 통과. 고르기 → 버튼 이름·저장·새로고침 유지·집필실 설정 같은 값, 네 테마 × 라이트·다크 × 1280·360px의 홈·서재·독서·집필실 홈·원고에서 가로 넘침 0, 바탕색, 헤더 띠, 표지 SVG 숨김과 표지 장식, 스파르탄 함선 그림의 INFINITY·사선 버튼, 붉은 책 봉인, 실마릴리온 보석, 독서 구분선 SVG 마스크, 장면 번호 카운터 종류, 집필실 구분선을 단언.
- 스크린샷 80장을 눈으로 봤다. 고친 것: 붉은 책 반지 구분선과 실마릴리온 물결 띠가 안 보임(SVG 선 색 `%23`이 두 번 인코딩됨), 360px 스파르탄 표지 바이저가 두 줄 제목과 겹침, 360px 실마릴리온 표지 보석이 제목과 겹침, 실마릴리온 라이트 헤더 보석이 바탕에 묻힘. 바이저 겹침은 회귀 단언을 더했고 수정을 빼면 `visor clears the cover title (-6.98px)`로 실패, 넣으면 통과함을 확인했다.
- 로컬: `pnpm test`(215개), `pnpm typecheck`, 바꾼 소스·검사 파일 oxlint 0건(Anti Slop 포함), `pnpm docs:check`.
- 미확인: 실제 웹폰트(이 환경은 Google Fonts가 막혀 대체 글꼴로 봄), WebKit·Safari의 `mask`·`clip-path`, CI, 운영 배포, 실제 기기. 무한 테마 PR #67과 같은 줄(색 계열 목록·조합 수·가이드 절 번호)을 고쳐 둘 중 나중에 병합하는 쪽은 충돌을 풀어야 한다.

## 2026-10-19 — main 리뷰: 표지 마름모·창 제목·템플릿 개수

- 기준: main `f9fb4df`. 범위: 2026-10-10 리뷰 뒤 main에 들어온 PR #59(설정 하위 창 돌아가기)와 #68(모바일 서재 미리보기·표지 제목), 운영 기록 커밋. 두 PR의 브라우저 검사는 main에서 그대로 통과했다(로컬 dev Chromium).
- 재현: `library-mobile.mjs`에 디젤·누아르 마름모 아래 끝(`::after` top + 폭×√2/2)보다 제목 위 끝이 아래인지 단언을 더하자 수정 전 `diesel light 360: title 1 top 40.75px overlaps the emblem ending at 54.9px`로 실패했다. `settings-navigation.mjs`에 창 제목 낱말이 두 줄에 걸치지 않는지 단언을 더하자 수정 전 `interchange title words stay whole`로 실패했다.
- 수정 후: 두 검사 모두 통과(로컬 dev Chromium, 16개 테마 × 360·390·700·1280px 서재, 세 테마 × 라이트·다크 × 1280·360px 설정 하위 창). 디젤·누아르 표지 16장과 360px 창 제목·템플릿 개수 줄을 스크린샷으로 확인했다. WebKit은 이 환경에 없어 미확인. CI·운영·실제 기기는 미확인.

## 2026-10-19 — 모바일 서재 미리보기·표지 제목

- 기준: main `5efe38e11294f0d8f1b2efa3c85d570755cce187`. 사용자 보고: 모바일에서 미리보기 하단이 잘리고 표지 제목이 밖으로 나옴. 운영 `/library`를 별도 익명 브라우저로 읽어 긴 제목의 가로 넘침을 확인했다. 실제 원고·게시·계정은 변경하지 않았다.
- 재현: 모바일 Chromium에서 `text-size-adjust:150%`를 적용하면 미리보기 글자는 24px·줄 높이 45.6px가 되지만 `max-height:7.6em`은 121.6px에 머물러 세 번째 줄 중간이 잘리고 말줄임표가 사라진다. 기본 100% Chromium·WebKit에서는 말줄임표가 보였다. 단어를 나누지 않는 표지 설정은 긴 제목을 폭 밖으로 밀어냈다.
- 회귀 검사: [`library-mobile.mjs`](tests/browser/library-mobile.mjs). 수정 전 미리보기 높이 단언이 `121.59375px / 45.6px`로 실패하고, 표지 수정만 되돌리면 360px에서 제목 가로 넘침 `677px`로 실패했다. 수정 후 dev와 최적화 빌드의 Chromium·WebKit에서 16개 테마 × 360·390·700·1280px, 공백 없는 한글/영문 제목·본문, 짧은 문단, 전체 본문으로 열기·목록 복귀·IndexedDB 공개 판본 무변경 검사가 통과했다. Chromium의 150%·200% 글자 확대에서도 네 줄 높이를 확인했다(WebKit의 이 CSS 확대 값은 글자를 키우지 않으므로 기본 배율만 확인). 스크린샷과 두 엔진의 16개 표지 모음에서 네 번째 줄 말줄임표와 표지 제목의 줄바꿈·말줄임을 확인했다.
- 로컬: `pnpm typecheck`, `pnpm lint`, `pnpm test`(215개), `pnpm docs:check`, 최적화 빌드 성공. 브라우저·합성 자료에서만 검증했으며 실제 기기 Safari·Android 설정에서의 직접 조작은 미확인.
- main·운영: [PR #68](https://github.com/inf1si/Kosmos/pull/68), 소스 `995d427dcf3af3e60e8d2e5476fac7c16995f966`. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/39249157573)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/39249439535)가 모두 성공했고 19개 Anti Slop 규칙 0건을 확인했다. Vercel `dpl_2D2PpuqgiHofgm2Ps3SaJjW5arqC`의 정확한 소스 SHA·production READY·www/root 별칭을 확인했다. 실제 www 서재의 네 작품을 익명 Chromium·WebKit에서 16개 테마 × 360·390·1280px(96개 구성)로 읽어 표지 제목 넘침 0·완전한 네 줄·전체 본문 읽기·페이지 오류/쓰기 요청 없음이 통과했다. Chromium 150%·200%에서 미리보기 높이는 182.375px·243.1875px로 늘고 네 번째 줄 말줄임표가 보였다. 증거: `test-results/library-mobile/production/`(운영 스크립트는 로컬 전용).

## 2026-10-15 — 컬럼비아 테마 개성 강화

- 기준: main `d57e7e8`. 목표: 사용자 의견("스팀펑크의 개성과 바이오쇼크 인피니트의 개성 둘다 적게 나와서 살짝 아쉬운데")에 시안 셋(아티팩트)을 보이고, 답을 기다리는 동안 추천안 C(포스터 구조 + 황동 재료)를 구현.
- 대비(WCAG 2): 리본 분류 글자(적색 바탕에 바탕색 글자) 라이트 6.5·다크 6.6, 집필실 원고 분류 리본 7.0·6.1. 포스터 제목 그림자는 글자 뒤 45% 적색이라 글자 대비는 그대로.
- 로컬 브라우저: [`new-palettes.mjs`](tests/browser/new-palettes.mjs)에 컬럼비아 검사를 더해 Supabase 없는 `pnpm dev`에서 통과. 홈·서재 헤더 깃발(`::after` conic 마스크), 표지 뒤 후광, 표지 톱니, 리본(`clip-path` polygon), 제목 700, `작품 읽기` 리벳 네 개, 독서 제목 아래 톱니 구분선, 장면 계기판 번호(CSS counter), 집필실 원고 분류 리본·톱니 구분선·`게시 준비` 리벳 네 개와 마우스 올림 뒤에도 리벳 유지. 세 테마 × 라이트·다크 × 1280·360px 가로 넘침 0.
- 로컬 수동: 컬럼비아 라이트·다크 × 1280·360px의 홈·서재·독서·설정집·집필실을 스크린샷으로 봤다. 고친 것: 깃발 줄무늬와 마스크 위치가 어긋나 깃발 하나에 두 색이 들어감(둘 다 0 0 기준), 크림색 깃발이 바탕에 묻힘(황동으로), 리벳이 `background-image`에 shorthand 문법을 넣어 무효(longhand로), 집필실 `게시 준비`는 `.button` 없는 `.primary`라 리벳이 안 붙음, `.primary:hover`가 배경 이미지를 지움(`:is()`로 우선순위). 다른 색 계열은 `[data-palette=columbia]` 밖 선택자를 바꾸지 않았음을 diff로 확인.
- main `01e2599`(디젤·누아르, 헤더 고르기 팝오버) 병합 뒤: `pnpm test`, typecheck, oxlint 0건, `docs:check`, `new-palettes.mjs` 다시 통과. 컬럼비아 360px 서재 스크린샷에서 헤더 테마 버튼 하나·깃발 줄·후광을 봤다.
- 미확인: 웹폰트(Google Fonts가 막혀 대체 글꼴로 봄. 고운바탕 700 실제 굵기), 실제 기기·Safari의 `mask`·`clip-path` 표시, 운영 배포, 사용자의 시안 선택(C로 진행 중).

## 2026-10-15 — 디젤·누아르 테마

- 기준: main `e3a0bb2`(PR #65 병합 뒤). 목표: 사용자가 디젤펑크 시안 A(기름과 강철)·C(아르데코 누아르)를 고르고 "따로" 두 테마로 하자고 한 것을 기본안(헤더 고르기는 팝오버, 설정 창 목록은 그대로)으로.
- 대비(WCAG 2), 라이트·다크 순. 디젤: 바탕 위 `muted` 5.5·6.9, `link` 5.3·9.0, 분류 글자 4.8·10.0, 주요 버튼 글자 7.5·9.8, 명판 글자 8.9·7.2, 집필실 바닥 위 `muted` 4.9. 누아르: `muted` 6.2·7.1, `link` 6.6·7.3, 주요 버튼 글자 7.1·4.7, 명판 글자 15.6·15.5, 집필실 바닥 위 `muted` 5.5.
- 로컬 브라우저: [`new-palettes.mjs`](tests/browser/new-palettes.mjs)를 Supabase 없는 `pnpm dev`에서 통과. 헤더 버튼 이름 "테마 · 보라", 팝오버 목록 여덟 개 순서, 잉크를 고르면 버튼 이름이 "테마 · 잉크"로 바뀜·저장·새로고침 유지·집필실 설정과 같은 값. 잉크·컬럼비아·나사펑크·디젤·누아르 × 라이트·다크 × 1280·360px에서 홈·서재·독서·설정집·집필실 홈·원고 가로 넘침 0, 디젤·누아르는 헤더 띠·계단 표지·명판·주요 버튼 색·장면 번호 카운터를 단언. 스크린샷을 눈으로 봤다(360px 표지 마름모가 제목과 겹쳐 작게 줄임). 360px 설정 → 화면의 색 계열 여덟 개가 두 줄로 넘침 없이 들어감(디젤 라이트·누아르 다크).
- 같은 검사가 처음 세 번은 잉크 360px 원고 구분선 단언에서 실패했다. 같은 상태를 따로 재면 맞았고 dev 서버가 다시 컴파일한 뒤 두 번 연속 통과해 오래된 dev 컴파일로 봤다(근거는 재실행뿐).
- 관련 검사: `reader-title-align.mjs`·`sidebar-resize.mjs`·`app-settings.mjs`(tsx) 통과. `reader-preferences.mjs`는 고운바탕 웹폰트 단언에서 실패하는데 main에서도 같아 이 환경의 Google Fonts 차단 때문이다.
- 로컬: `pnpm test`, `pnpm typecheck`, oxlint 0건, `pnpm docs:check`.
- 미확인: 실제 웹폰트(Michroma 포함, 이 환경은 대체 글꼴), 운영 배포, 실제 기기·Safari.

## 2026-10-15 — 사이드바 끌어서 닫기

- 기준: main `09f594c`(PR #63 병합 뒤). 목표: 사용자 제안("일정이상 작게 하면 자동으로 닫는기능")을 기본안(120px 아래에서 놓으면 닫힘, 다시 열면 직전 폭)으로.
- 로컬 브라우저: [`sidebar-resize.mjs`](tests/browser/sidebar-resize.mjs)에 더한 단계가 Supabase 없는 `pnpm dev`에서 통과. 200px에서 100px 더 끌면 `data-collapsing`·불투명도 0.45·폭 200 유지, 60px 지점으로 되돌리면 흐림 해제, 다시 넘겨 놓으면 사이드바가 사라지고 열기 버튼 `aria-pressed=false`, 저장 폭 200 유지, 다시 열면 200px·흐림 없음. 노트 공간에서 300px → 200px 끌어 닫힘·저장 300 유지·다시 열면 300px. 기존 단계(최소 200 단언은 이제 닫히지 않을 만큼만 끌도록 −300px)와 열두 조합 단언도 통과. 보라 라이트·사이버 다크의 흐린 상태를 스크린샷으로 봤다.
- 로컬: `pnpm test`, `pnpm typecheck`, 변경 파일 oxlint 통과.
- 미확인: 터치 기기, Safari, 운영 배포.

## 2026-10-15 — 사이드바 폭 끌기

- 기준: main `d57e7e8`. 목표: 사용자 제안("집필실에서 왼쪽 메뉴 크기 드래그로 바꿀 수 있게")을 기본안(가장자리 끌기, 기기 저장, 두 번 누르면 기본 폭, 좁은 화면 제외)으로.
- 로컬: `pnpm test` 215개 통과(새 검사: 기본값 `null`이면 CSS 변수 없음, 320 → `--sidebar-width: 320px`, 범위 밖·소수·문자열은 그 항목만 기본값), `pnpm typecheck` 통과.
- 로컬 브라우저: 새 [`sidebar-resize.mjs`](tests/browser/sidebar-resize.mjs)를 Supabase 없는 `pnpm dev`에서 통과. 1280px에서 손잡이 클릭만으로는 저장 안 됨, 100px 끌기 → 364px·저장·패널과 8px 틈 유지, 호버 선 색이 `--link`, 새로고침 뒤 유지, 노트 공간에서 같은 폭이고 노트에서 줄인 폭이 집필실에 반영, 최대 480·최소 200, ←·→·Home·End, 두 번 누르기 → 264px·저장값 `null`, 1000px 창에서 480px 저장값이 400px(40%)로 줄고 가로 넘침 없음, 사이드바를 닫으면 손잡이도 없어짐. 1700px 기본 280px. 900px·360px에서 저장값 480이 있어도 손잡이 없음·서랍 폭 264px·252px, 가로 넘침 없음. 열두 조합(6 색 계열 × 라이트·다크) 1280px에서 저장 폭 340px과 호버 선이 각 테마 `--link`인지 단언하고 스크린샷을 눈으로 봤다.
- 영향 받는 기존 검사: 설정 저장값에 `sidebarWidth`가 늘어 [`app-settings.mjs`](tests/browser/app-settings.mjs)의 저장값 단언에 `sidebarWidth:null`을 더했고 통과(84개 화면). `new-palettes.mjs` 통과. `studio-home.mjs`는 Supabase 없는 dev에서 main `d57e7e8`에서도 같은 단언(작품 수 3 기대, 예시 작품 2)으로 실패해 이번 변경과 무관.
- 미확인: 터치 기기에서 끌기(`touch-action:none`과 포인터 이벤트로 처리, 실제 기기 미확인), Safari, 운영 배포.

## 2026-10-15 — 독서 화면 제목 가운데 맞춤

- 기준: main `d57e7e8`. 사용자 보고: "서재 작품 열람 화면에서 작은 제목과 큰 제목 가운데 얼라인이 안맞는거 같아".
- 재현: Supabase 없는 `pnpm dev`의 예시 작품 독서 화면에서 글자가 그려진 범위의 가운데를 쟀다. 고치기 전 막대 작품명은 큰 제목보다 1280px에서 14.8px, 360px에서 13.7px 왼쪽, 분류 글자 **소설**은 1.1px 왼쪽(글자 간격 .18em이 마지막 글자 뒤에도 붙음), 부제는 0px. 열두 조합 모두 같았다.
- 로컬 브라우저: 새 검사 [`reader-title-align.mjs`](tests/browser/reader-title-align.mjs)가 열두 조합 × 1280·360px에서 막대 작품명·분류 글자·부제가 큰 제목과 1px 안으로 맞는지, 막대 높이 52px·가로 넘침 0을 보고, 긴 작품명(360px에서 말줄임)도 가운데인지, **읽기 설정** 버튼이 역할로 하나만 잡히고 열리는지, **목차**가 열리는지 확인한다. 고치기 전 코드에서는 첫 조합에서 "-14.8px"로 실패하고 고친 뒤 통과했다. 스크린샷(가운데 선을 그은 열두 조합)을 눈으로도 봤다. 기존 [`reader-preferences.mjs`](tests/browser/reader-preferences.mjs)는 이 환경에서 Google Fonts가 막혀 고운바탕 웹폰트 단언에서 멈춘다(읽기 설정 열기까지는 통과, 이번 변경과 무관).
- 로컬: `pnpm test` 214개, `pnpm typecheck`, 바꾼 파일의 Anti Slop 린트 0건, `pnpm docs:check` 통과.
- 미확인: 실제 웹폰트(대체 글꼴로 봄), 실제 기기·Safari, CI·운영 배포.

## 2026-10-14 — 원고지 보기

- A4 매수(사용자 요청 "a4용지로 몇장인지도 표기되면 좋겠다"): `tests/text-statistics.test.ts`에 한 줄 42자(한글)·84자(영문 반 자)·43자 두 줄, 41줄 1.0매·42줄 1.1매, 빈 문서 0, 각주 글이 줄에 안 들어감, 작품 합계는 줄을 더해 나눔(30줄+30줄=1.5매)을 넣어 통과. 브라우저 검사 `manuscript-paper.mjs`에 1280·360px 문서 통계 표의 A4 줄(소수 한 자리, 0보다 큼, 팝오버 가로 넘침 0), 도구 모음 기준을 A4로 바꾸면 버튼이 같은 값 `N매 · A4`, 새로고침 뒤 유지를 더해 통과. 예시 원고 545자 = 0.5매. 미확인: 실제 한글 프로그램에서 같은 원고를 넣었을 때의 매수 차이(어절 단위 줄 나눔·글꼴 폭을 반영하지 않는 어림값).
- 목표: 사용자 요청("artcraft 페이지 참조해보면 이런건 어떤가?", 시안의 한 글자 한 칸 원고지)을 읽기 전용 보기로. 쓰는 화면은 같은 날 원고지 줄로 바꿈(아래 테마 항목).
- 로컬: [`tests/manuscript-paper.test.ts`](tests/manuscript-paper.test.ts)(문단 첫 칸, 띄어쓰기 칸·줄 첫 칸 생략·마침표 뒤 생략, 마침표·쉼표 아래 표시, 닫는 부호 줄 끝 합침, `?”` 한 칸, 소문자·숫자 두 자, 줄 바꿈·각주·구분선·인용, 10줄마다 한 매) 통과, `pnpm test` 213개, `pnpm typecheck`, 저장소 전체 Anti Slop 린트 0건, `pnpm docs:check` 통과.
- 로컬 브라우저: [`manuscript-paper.mjs`](tests/browser/manuscript-paper.mjs)를 Supabase 없는 `pnpm dev`에서 통과. 원고 첫머리에 글자를 입력한 뒤 문서 통계 → **원고지로 보기**: 창 열림·초점이 창 안, 모든 매 10줄 × 20칸, 칸 폭 하나, 칸을 넘는 글자 없음, 첫 줄이 빈 칸·입력한 글자·원고 순, 창 위 매수가 매 수와 같음, Esc로 닫은 뒤 원고 그대로. 360px 보라·나사펑크에서 **더 보기 › 원고지 보기**로 열고 창·페이지 가로 넘침 0. [`new-palettes.mjs`](tests/browser/new-palettes.mjs)도 다시 통과.
- 로컬 수동: 열두 조합(1280px 여덟·360px 여섯 장으로 나눠)을 스크린샷으로 봤다. 360px에서 처음엔 글자가 7.6px로 작아 창 안쪽 여백을 줄이고 칸을 키웠다(14.5px 칸).
- 미확인: 실제 웹폰트(고운바탕 등, Google Fonts가 막혀 대체 글꼴로 봄. 칸 가운데 정렬이라 폭 차이는 칸 안에서만 생김), 긴 원고(수십 매)의 여는 속도, 실제 기기·Safari, 운영 배포.

## 2026-10-14 — 잉크·컬럼비아·나사펑크 테마

- 기준: main `b3ebfbb`.
- 대비(WCAG 2) 계산, 라이트·다크 순. 잉크: 바탕 위 `muted` 5.1·6.1, `link` 6.2·9.6, 독서 본문 13.3·12.0, 주색 분류 글자 5.8·7.4, 주요 버튼 글자 10.5·8.8, 집필실 진한 바닥 위 `muted` 4.8. 컬럼비아: `muted` 5.3·6.4, `link` 5.2·9.1, 분류 글자 6.5·6.6, 주요 버튼 글자 12.4·8.8, 표지 부제 4.3(장식용 11px). 나사펑크: `muted` 6.1·6.1, `link` 6.1·9.6, 분류 글자 4.9·7.0, 주요 버튼 글자 5.4·5.9.
- 로컬: `tests/theme.test.ts`(세 값 허용, 대소문자 다른 값 거절) 통과, `pnpm test`, `pnpm typecheck`, `pnpm docs:check` 통과. 새 브라우저 검사 [`new-palettes.mjs`](tests/browser/new-palettes.mjs)를 Supabase 설정 없는 `pnpm dev`(기기 내 미리보기·예시 작품)에서 실행해 통과: 헤더 고르기 버튼 여섯 개, **잉크 테마** 클릭 시 `data-palette`·`aria-pressed`·저장·헤더 겹줄, 새로고침 유지, 설정 → 화면 연동, 세 테마 × 라이트·다크 × 1280·360px의 홈·서재·독서·설정집·집필실 홈·원고 화면에서 바탕색과 가로 넘침 없음, 잉크 원고의 ⁂ 구분선, 원고지 줄 배경(세로 칸 없음, 문단 바깥 여백 0, 아래 여백이 줄 높이의 배수), 페이지 오류 없음.
- 로컬 수동: 스크린샷을 눈으로 보고 고친 것: 다크 잉크 고르기 묶음 바탕과 선택 버튼이 같은 색, 360px 표지 테두리가 글자에 닿음, 360px 독서 화면 헤더가 고르기 버튼 여섯 개로 6px 넘침(버튼 폭 축소), 한 줄짜리 첫 문단에서 큰 첫 글자가 다음 문단을 밀어냄(`flow-root`), ❦가 컬러 이모지로 그려짐(⁂로 교체). 사용자 지적("원고지 화면은 바로 깨져 보이네")으로 원고지 세로 칸을 뺐다: npm 글꼴 파일로 원고 글꼴 16종의 글자 폭을 재 보니 한글 0.86~0.97em(고운바탕은 글자마다 다름), 띄어쓰기 0.2~0.3em이고 `font-variant-east-asian: full-width`도 듣지 않아 글자를 칸에 맞출 수 없었다. 설정 창 360px에서 색 계열 여섯 개는 두 줄로 줄바꿈되고 넘치지 않는다. 보라·카세트·사이버 공개 홈·서재 360px 헤더도 넘침 없음.
- 미확인: 웹폰트(Google Fonts가 이 환경에서 막혀 대체 글꼴로 봄. 원고지는 세로 칸이 없어 글꼴 영향 없음), 실제 기기·Safari, 운영 배포.

## 2026-10-14 — 백업 내려받기 100MB 제한

- 기준: main `f8d4762`. 사용자 보고: 백업 내려받기 시 100MB를 넘어 안 된다는 메시지.
- 원인 확인: 메시지는 `createBackup`의 압축 전 합계 검사에서 나온다. 약 128만 자 원고와 복구 이력 50개로 main의 `createBackup`이 "백업 용량이 100MB를 넘습니다."로 실패하는 것을 재현했다. 같은 입력으로 새 코드는 이력 32개를 담은 ZIP을 만든다.
- 로컬: `pnpm test` 207개 통과(새 검사: 이력 초과 시 최근 이력만 담고 복원, 현재 원고만으로 초과 시 거절), 타입 검사 통과. 새 브라우저 검사 [`backup-size.mjs`](tests/browser/backup-size.mjs)가 합성 로그인·약 128만 자 작업 공간·브라우저 이력 50개로 1280/360px에서 실제 **백업 내려받기** → 안내 한 줄("최근 33개만") → **파일 저장**으로 받은 ZIP을 `readBackup`해 이력 33개(최신 먼저)·현재 원고 복원·가로 넘침 없음을 확인했다. 기존 `server-revisions.mjs`도 통과했다. 로컬 dev는 `http://localhost:3210`으로 열어야 한다(`127.0.0.1`은 HMR 연결이 막혀 집필실이 로딩에서 멈춤).
- 미확인: 사용자의 실제 원고로 내려받기, Drive 자동 백업의 운영 실행, CI·운영 배포.

## 2026-10-11 — 설정 하위 창에서 돌아가기

- 기준: 최신 main `1ee54ab`의 복구 이력 합치기와 판단용 가져오기/복원 안내를 유지했다. 사용자 보고: 설정 → 저장 · 백업 → 백업과 복구에서 돌아가기 없음.
- 재현: 합성 로그인·작업 공간을 쓰는 Chromium에서 실제 설정/저장 · 백업/백업과 복구 버튼을 누른 뒤 복귀 버튼 수 단언이 `0 !== 1`로 실패했다. 구현 뒤 같은 경로의 버튼·저장 · 백업 복귀 단언이 통과했다.
- 변경: 설정에서 연 다섯 관리 창에 돌아가기와 호출 버튼 초점 복귀를 넣고 집필실/노트 전환에서도 공용 창의 상태를 유지한다. 기존 직접 진입·닫기/Esc·처리 중 잠금을 유지하며 DB·원고·권한 변경은 없다.
- 로컬: `pnpm typecheck`, `pnpm lint`, `pnpm docs:check`, `pnpm test`(205개 통과), 최적화 빌드 성공. 최적화 빌드의 `settings-navigation.mjs`에서 집필실/노트의 다섯 창 연속 복귀·구역/설정값/문서 선택/초점 유지·직접 진입의 화살표 없음·X/Esc·영구 삭제 확인 취소·파일 읽기 지연 중 잠금·실제 합성 가져오기와 `save_workspace` 응답을 확인했다. 여섯 테마 × 1280/360px 60개 화면에서 제목/버튼 겹침·제목 줄의 가로 넘침·페이지 오류가 없었다. 증거: `test-results/settings-navigation/optimized/`.
- 회귀: 기존 `app-settings.mjs`의 84개 화면·설정 즉시 적용/유지/초점 복귀와 `server-revisions.mjs`의 브라우저/서버 통합 목록·선택 복원/저장(2개 폭, 여섯 테마)이 통과했다. 초점이 자동으로 잡히는 입력칸에서는 Radix의 열기 초점 이벤트가 생략될 수 있어 복귀 플래그는 닫기 이벤트에서 소모한다. 제목 왼쪽 화살표는 닫기(X)와 같은 native title로 초기 초점의 툴팁이 Esc를 가로채지 않게 한다.
- 배포: [PR #59](https://github.com/inf1si/Kosmos/pull/59)의 `de7c055` 미리보기 `dpl_7MMLaNHVjgH4SFkKgFR2k1yTKq6i`가 READY였고 [PR CI](https://github.com/inf1si/Kosmos/actions/runs/38109837354)가 성공했다. main `dfccad90eea80a900371c545f6268bc0b34e52db`로 병합했고 [main CI](https://github.com/inf1si/Kosmos/actions/runs/38109952055)의 205개 검사·빌드·문서 변경 범위·실제 age 왕복·Anti Slop 199개 파일/19개 규칙/0건이 통과했다.
- 운영: 같은 main SHA의 `dpl_BXMV4xfyXXka4BzwYmB6feoymXRw`가 production READY이며 프로젝트 ID와 www/루트/기존 vercel.app 별칭을 확인했다. www `/studio` HTTP 200·루트 `/studio`의 www 308 이동을 확인했고, 실제 www 앱에서 같은 합성 `settings-navigation.mjs`의 양쪽 공간 연속 이동·초점·닫기·확인 취소·처리 중 잠금·가져오기와 저장 응답·여섯 테마 × 1280/360px 60개 화면이 통과했다(합성 저장 1회·페이지 오류 0). 증거: `test-results/settings-navigation/production/`.
- 실제 계정 자료·유료 AI 호출은 사용하지 않았고 실제 다중 기기·터치·Safari는 재검사하지 않았다. 기존 열린 집필실은 새로고침한다.

## 2026-10-10 — 복구 창에서 계정(서버) 이력으로도 복원

- 로컬: 새 브라우저 검사 [`server-revisions.mjs`](tests/browser/server-revisions.mjs)가 합성 Supabase의 `workspace_revisions` 응답으로 1280/360px에서 한 목록에 **서버 자동 저장** 2개와 브라우저 **처음 시작**이 함께 보이고 탭·설명 문단이 없으며 가로 넘침이 없는지 보고, 1280px에서 서버 항목을 복원해 `save_workspace`에 그 작업 공간이 저장되고 같은 목록에 **복원 전 원고**가 생기는지 확인한다. 목록 요청은 `id,created_at`만 읽고 `workspace_id`로 거른다. 여섯 테마 × 1280/360px 스크린샷도 확인했다.
- 미확인: 운영 Supabase에서 실제 RLS로 목록·내용을 읽는지, 큰 작업 공간 이력의 내려받기 시간, 실제 다른 기기에서의 복원. 001 마이그레이션의 `revision_owner_read` 정책과 `grant select`에 기대며 DB 변경은 없다.

## 2026-10-10 — 빈 노트 목록·공개 서재 빈 화면 정리

- 기준: main `ff6f72d`(PR #57 화면 문구 정리 포함) 위에서 리뷰·수정했다.
- 로컬: 새 브라우저 검사 [`empty-states.mjs`](tests/browser/empty-states.mjs)는 1280/360px에서 노트 사이드바 **폴더**·**최근 수정순** 각각 빈 노트 문구 1줄, 서재 불러오기 실패 시 빈 서재 문구·"0편" 없음을 확인한다. 수정 전 코드에서는 "2 !== 1"로 실패했고 수정 후 통과했다.
- 로컬 수동: 로컬 가짜 Supabase(빈 판본 목록)로 띄운 `/library`를 여섯 테마 × 1280/360px 스크린샷으로 확인했다. 빈 서재는 "공개한 작품이 없습니다." 한 줄이다.
- 백업·가져오기 안내 복원: 복원 문구가 실제 동작과 맞는지 `studio-provider.tsx`의 `restore`·`importBackup`이 먼저 `checkpoint`(복원 전 원고·백업 복원 전 원고)를 남기는 것으로 확인했다. 화면은 여섯 테마 × 1280/360px 스크린샷으로 확인했다.
- 미확인: CI·운영 배포, 실제 계정의 빈 노트·빈 서재 화면.

## 2026-10-10 — 화면 안내 문구 정리

- 기준: 최신 main `7d5aece`를 fetch·fast-forward했다. Claude의 자기소개 마크다운·공개 취소 확인·설정 초점 여백·책장 메뉴 수정은 보존한다. 집필실/노트·공용 창·공개 빈 화면의 문구만 정리하며 저장·전송·SQL·권한은 바꾸지 않는다.
- 로컬: 타입 검사·Anti Slop·문서 검사와 최적화 빌드 통과. 합성 Chromium의 문서 생성·AI 시작 버튼(호출 없이 질문 채움)·질문 전송/답변·새 대화 취소/비우기·노트 작품 연결과 여섯 테마 × 1280/360px의 AI/휴지통/템플릿/백업/노트 AI 60개 화면에서 삭제 문구 부재·가로 넘침/페이지 오류 0을 확인했다. `test-results/concise-copy/manual/evidence.json`은 합성 자료만 포함한다.
- 기존 조작 검사: `app-settings.mjs`(84개 화면: 값 변경/새로고침·기본값·집필실/노트 공유·초점), `author-profile.mjs`(72개 화면: 초안 저장/새로고침·공개 실패/재시도·갱신/취소·실제 로컬 SQL 권한·마크다운), `interchange-dialog.mjs`(12개 조합: 가져오기·내보내기 24개 화면), `ai-skills.mjs`(12개 조합: 저장·본문/노트 실행·선택 범위·복원) 통과. 문구에 의존하던 레이블/질문을 맞추고 Radix 닫기 초점 복귀·화면 폭 변경의 비동기 완료를 기다리도록 기존 검사만 조정했다. 첫 병렬 실행의 초기 로딩 제한 시간, 즉시 초점 단언, 폭 변경 중 사이드바 단언 실패는 수정한 검사에서 재확인했다.
- 추가 로컬 조작: 문서 생성 → 템플릿 저장/적용 → 새 문서 휴지통 이동 → 영구 삭제 확인 취소 → 복원, 수동 복구 지점 선택 → 전체 복원 범위 표시 → ZIP 생성/파일 저장 링크, 게시 준비의 공개 범위를 확인했다. 합성 저장 4회·템플릿 1개·페이지 오류 0.
- 반영: [PR #57](https://github.com/inf1si/Kosmos/pull/57) head `e4e3db8`을 main `55f42f51a4dd09f3bf047f40478fe58b0d320507`에 병합했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/38054303750)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/38054434197)는 문서 변경 규칙·타입·Node 205개/실패 0·최적화 빌드·실제 age 왕복·Anti Slop 196개 파일/19개 규칙/0건으로 성공했다. 미리보기 `dpl_3BqVcqZjgcDpDd1fNiLcymfMT4Pr` READY와 해당 head SHA를 확인했다.
- 운영: `kosmos42`/`prj_XjQBITHbOLfAATIZjwAgqSCju5S8`의 production `dpl_CZTmmhaEHRj8784pv1D8J8NwXFH6`이 정확한 main SHA로 READY이며 www/root/기존 vercel.app 별칭을 확인했다. `https://www.orbiter.ink/studio` HTTP 200, 실제 운영 앱 + 합성 Auth/작업 공간/AI 응답으로 같은 60개 테마/폭 화면과 질문 전송·새 대화 취소/비우기·노트 연결을 확인했다(페이지 오류/가로 넘침 0). 운영 앱에서도 문서 생성·템플릿 저장/적용·휴지통 이동/영구 삭제 취소/복원·복구 지점 선택/전체 복원 범위·ZIP 생성/파일 링크·게시 준비 범위가 통과했다. 화면 폭 변경 직후의 검사 클릭이 제거되는 서랍에 걸린 첫 시도는 resize 완료를 기다린 뒤 다시 확인했다. 증거는 `test-results/concise-copy/production/`과 `production-actions/`이다.
- 실제 개인 원고·소개·API 키와 유료 AI 호출은 사용하지 않았다. 실제 계정·다중 기기·터치·다른 브라우저의 동작은 이번 문구 작업에서 재검사하지 않았다. 개인정보 안내·저장·전송·백업 계약은 유지한다.


## 2026-10-09 — 책장 이름 변경 칸이 바로 닫히던 문제

- 기준: 최신 main `490ef65`를 fetch했다. 사용자 보고: 책장 `…` → **이름 변경**에서 이름 칸이 안 뜨거나 바로 닫힘.
- 재현: 개발 서버·최적화(webpack) 빌드 모두 Playwright의 마우스 클릭(1280/360)·터치(360), 기본·옛 자료(책장 없음)·접힌·빈 책장에서는 매번 정상이었다. Radix 메뉴가 닫히며 `…`로 초점을 돌리는 타이머(FocusScope 해제)를 60ms 늦추자 매번 재현됐다: 이름 칸이 사라지고 초점이 `…`에 있었다. 카드 우클릭 → **책장 이동**도 같은 방식으로 닫혔다. 사용자 기기·브라우저에서 실제로 이 순서였는지는 확인하지 못했고, 증상과 일치하는 원인으로 추정한다.
- 로컬 합성 Chromium(개발 서버): `tests/browser/work-shelves.mjs`에 초점 복귀를 늦춘 검사를 넣었다. 고치기 전 이름 칸 단언에서 실패, 우클릭 쪽 수정만 빼면 책장 이동 칸 단언에서 실패, 둘 다 고친 뒤 통과(Esc 뒤 `…`로 초점 복귀 포함). 같은 파일의 드래그·162개 화면, `KOSMOS_SHELF_VISIBILITY_ONLY=1`, `work-actions.mjs`, `work-favorites.mjs`, `studio-home.mjs`도 통과했다.
- 미실행: CI·Vercel 미리보기·운영, 사용자 기기·Safari 등 다른 브라우저.

## 2026-10-09 — 설정 입력칸 초점 테두리

- 기준: 최신 main `b014a6a`를 fetch했다. 사용자 보고(자기소개 작성 칸 하이라이트 깨짐)를 로컬에서 재현했다: `.settings-body`가 `overflow-y:auto`이고 왼쪽 여백이 0이라 `outline 2px + offset 1px`의 왼쪽 3px가 잘렸다(1280·360 모두).
- 로컬: `tests/browser/author-profile.mjs`에 초점 테두리가 설정 내용 칸 안에 들어가는지 재는 검사를 넣었다. 고치기 전 `left:-3`으로 실패, `.settings-body` 안쪽 여백 `3px 4px 8px 3px` 뒤 통과. 같은 검사로 설정의 모든 구역 입력칸·select·textarea를 1280/360에서 확인했다. 여섯 테마 × 두 폭 초점 화면 12개를 직접 봤고 전체 84개 화면 가로 넘침·페이지 오류 0. 공용 칸을 바꿨으므로 `tests/browser/app-settings.mjs`(84개 화면)도 다시 통과했다. 운영 확인은 하지 않았다.

## 2026-10-09 — 자기소개 마크다운

- 기준: 최신 main `57b3e01`(PR #53 포함)을 fetch했다. 공개 표시만 바꾸고 저장·SQL·스키마는 그대로다.
- 로컬 Node: `tests/author-profile.test.ts` 4개 통과. 새 1개는 굵게·기울임·취소선·한 줄 바꿈·목록·인용·링크/자동 링크의 rel, HTML 태그 이스케이프, `javascript:` 링크·이미지·제목·표 차단을 확인한다.
- 로컬 브라우저: `pnpm dev` + 합성 Supabase + PGlite로 `tests/browser/author-profile.mjs` 통과(72개 화면, 가로 넘침·페이지 오류 0). 공개 페이지의 strong·br·목록 항목·링크 rel·인용, 스크립트/`javascript:` 링크 0, 목록 기호 표시를 확인한다. 목록 기호 검사는 CSS 없이 돌리면 실패함을 확인했다(전역 초기화로 기호가 사라지던 결함을 실제로 잡음). 여섯 테마 × 1280/360px 공개 페이지를 직접 봤다. 운영·실제 소개 글로는 확인하지 않았다.

## 2026-10-09 — 사이드바 관리 항목을 설정으로

- 범위: 사용자가 결정 카드에서 고른 "추천안 전부". 휴지통·검색·보드·그래프·홈·설정과 라이트·다크 버튼은 사이드바에 남는다.
- 로컬 합성 Chromium `app-settings.mjs`: 집필실·노트 도구 줄에 옮긴 항목이 없고 휴지통은 남음, 바닥에 색 계열·작품 정보 없음·밝기 버튼 1개, 설정 → 템플릿이 설정을 닫고 템플릿 창을 엶, 설정 → 노트 가져오기가 집필실에서 노트 공간으로 바꾸고 가져오기 창을 엶, 노트 공간의 템플릿은 노트 템플릿. 기존 여섯 테마 × 두 폭 84개 배치 검사도 통과.
- 옮긴 입구를 쓰던 검사(`note-import-formats`, `note-ideation`, `interchange-dialog`, `work-actions`)는 설정 경로로 바꿔 다시 돌려 모두 통과했고 `studio-home`도 통과했다.
- 화면: 여섯 테마의 1280px 집필실·노트 사이드바(도구 6줄, 바닥 한 줄)와 360px 사이드바 서랍, 360px 설정 → 저장 · 백업(버튼 다섯 개 줄바꿈, 가로 넘침 0)을 직접 확인했다.
- 미실행: 로컬 최적화 빌드, CI·운영, 실제 계정.

## 2026-10-09 — 집필실 홈 작품 카드 폭

- 기준: 최신 main `40f9428`(PR #49 즐겨찾기, #50 자기소개 포함)을 fetch해 그 위에서 고쳤다.
- 문제(로컬 개발 서버 측정): 1280px에서 책장 작품 카드 버튼 영역이 309px 칸 중 207px, 즐겨찾기 카드 275px로 줄고 둘째 줄이 두세 줄로 꺾였다. 책장 제목·카드는 다른 홈 구역보다 34px 들어가 있었다.
- 수정 후 측정: 이어 쓰기·즐겨찾기·책장·최근 수정 문서 카드가 모두 309px·같은 왼쪽 선(x=305)이고 짧은 둘째 줄은 한 줄이다. 손잡이(30px)는 책 아이콘(16px)과 같은 중심에, 책장 손잡이(24px)는 책장 아이콘과 같은 중심에 겹친다.
- 로컬 합성 Chromium(개발 서버 + 합성 Supabase): `work-shelves.mjs` 전체(드래그·162개 화면)와 `KOSMOS_SHELF_VISIBILITY_ONLY=1`(12개 포인터 레이아웃·여섯 터치 테마, 표시 전후 배치 불변), `work-favorites.mjs`, `studio-home.mjs`, `work-actions.mjs` 통과. 여섯 테마 × 1280/360px 홈 화면을 직접 보고 확인했다.
- 검사 수정: `work-favorites.mjs`는 별표가 책장 이동 다음 순서가 된 것에 맞춰 Tab 방향을 바꿨다. `work-actions.mjs`는 책장 기능(PR #44) 뒤로 없는 `작품` 영역과 예전 메뉴 항목을 찾아 main에서도 실패하고 있었다. 책장 카드와 현재 메뉴(즐겨찾기·책장 이동 포함)로 고쳐 통과를 확인했다.
- 미실행: 로컬 최적화 빌드(Google Fonts 차단), CI·미리보기·운영, 실제 계정·실제 터치 기기.

## 2026-10-09 — 자기소개 공개 날짜·취소 확인

- 기준: 최신 main `0d61142`를 fetch했다. 설정 → 자기소개 화면만 바꾸고 저장·SQL·공개 페이지는 그대로다.
- 로컬: `pnpm dev` + 합성 Supabase Auth/작업 공간 + PGlite 실제 SQL로 `tests/browser/author-profile.mjs`가 통과했다. 새로 확인한 것: 상태 줄의 공개 날짜, **공개 취소** → 확인 상자(기본 초점 **그대로 두기**) → **그대로 두기**로 닫으면 공개 유지, 초안을 고치면 "되살릴 수 없습니다" 안내로 바뀜, 상자의 **공개 취소**로 실제 취소. 1280·360px 각각에서 상자를 열었을 때 설정 내용 칸 안에 다 보이는지 검사한다(스크롤 처리 없이 돌리면 1280에서 실패하는 것을 확인함). 여섯 테마 × 두 폭 72개 화면 가로 넘침·페이지 오류 0, 확인 상자 12개 화면을 직접 봤다. Node `tests/author-profile.test.ts` 3개 통과. 최적화 빌드는 이 환경에서 Google Fonts 차단으로 돌리지 못했다(CI·Vercel 미리보기로 확인). 운영 확인은 하지 않았다.

## 2026-10-09 — About Me / Who I Am

- 기준: 최신 main `40f9428`을 fetch했다. 메인 링크·공개 페이지 h1·탭 제목의 표시 이름만 바꾸고 기존 브라우저 검사 선택자를 맞췄다. 사용자가 지정한 영문 이름을 디자인 가이드에 기록했다.
- 로컬: 타입 포함 최적화 빌드·문서 검사·Anti Slop 195개 파일/19개 규칙/진단 0을 확인했다. 최적화 Chromium의 홈 하단 **About Me** 클릭 → `/about` → **Who I Am** h1·탭 제목과 여섯 테마 × 1280/360px 두 화면 24개 배치를 확인했다. 페이지 오류/가로 넘침/쓰기 0이며 보라 360px 홈·사이버 다크 360px 소개 화면을 직접 읽었다. 보고서는 Git 제외 `test-results/about-naming-local/`에 둔다. 글자/문구 변경으로 저장·공개 조작과 전체 Node는 로컬에서 반복하지 않았다. CI·운영은 후속 증거로 구분한다.


- 배포: [PR #51](https://github.com/inf1si/Kosmos/pull/51) head `7aeccd6`의 [PR CI](https://github.com/inf1si/Kosmos/actions/runs/37932396548)와 preview `dpl_GUjMzmwfBjJPfpK9odHoqzrLRT37` READY를 확인했다. main `da67ffe926f0a347071a829674f43f202a667e03`에 병합했고 소스/브라우저 검사 파일이 PR head와 같다. [main CI](https://github.com/inf1si/Kosmos/actions/runs/37932653317)도 문서·타입·전체 Node 204개/실패 0·최적화 빌드·age 왕복·Anti Slop 195개 파일/19개 규칙/진단 0으로 통과했다.
- 운영: 팀 `kosmos42`·프로젝트 `prj_XjQBITHbOLfAATIZjwAgqSCju5S8`의 production `dpl_8np6hLYZ7jfGhSKL2sVWkWtaPv6z` READY·정확한 main SHA·www/루트/기존 Vercel 별칭을 확인했다. www 실제 익명 HTTP의 **About Me** 링크·**Who I Am** h1/탭 제목과 운영 Chromium의 같은 링크 이동/24개 화면을 확인했다. 페이지 오류/가로 넘침/쓰기 0, Git 제외 `test-results/about-naming-production/`에 증거를 둔다. 카세트 다크 360px 홈·보라 라이트 1280px 소개 화면을 직접 읽었다. 브라우저 검사는 공개 소개 GET만 합성 빈 응답으로 대체해 개인 내용을 캡처하지 않는다. Preview UI·저장/공개 조작·실물 모바일/다른 브라우저는 이번에 반복하지 않았다. 이 후속 기록은 소스와 시험을 바꾸지 않는다.

## 2026-10-09 — 개인 자기소개

- 기준: 최신 main `1430730`을 fetch하고 기존 즐겨찾기·Claude 책장 수정을 보존했다. 범위는 내부 개인 소개 페이지, 메인 링크, 설정 작성/초안 저장, 명시적 공개/갱신/취소다. 계정 개인정보를 자동 복사하지 않는다.
- 로컬 데이터 검사: 전체 Node 204개/실패 0. 새 3개는 초안/공개 스키마·ZIP 왕복과 PGlite 실제 SQL의 익명 공개 필드 읽기·소유자 열 보호·익명/비작가 쓰기 금지·작성자 갱신/삭제·다른 작가 소유권 변경 금지를 확인했다.
- 운영 DB: Supabase 프로젝트 `krakjollsufgnwealroh`에 `author_profile` 마이그레이션을 적용했다. 실제 authenticated/anon 역할의 합성 삽입·갱신·읽기·삭제는 트랜잭션 롤백했고 행 수 0을 확인했다. 익명 HTTP 공개 필드 조회 200/빈 결과, owner_id 조회 401을 확인했다. 새 테이블의 보안 advisor 지적 0이며 기존 프로젝트 지적은 별도다. 실제 소개/원고/사용자 정보는 변경하지 않았다.
- 내용이 채워진 textarea도 같은 이름으로 찾도록 명시적 label/ID를 연결했다. 실제 운영 `to_jsonb(now())`의 `+00:00` 시각 형식을 확인하고 공개 스키마가 오프셋을 받도록 보완했다. 새 Node 3개는 보완 뒤 다시 통과했고 브라우저 SQL 응답도 같은 시각 형식을 사용한다. 타입 포함 최적화 빌드와 Anti Slop 195개 파일/19개 규칙/진단 0, 문서 검사가 통과했다. 기존 설정 창 검사도 84개 화면/연속 조작/노트 소비 화면/초점 복귀를 통과했다. 자기소개 최적화 Chromium도 초안 저장/새로고침·503 공개 실패/재시도·공개/갱신/취소·익명 읽기·HTML 이스케이프·메인 링크·노트 설정 공유/초점 복귀를 통과했다. 여섯 테마 × 1280/360px의 초안·공개 설정·공개 페이지·노트 설정·홈 링크 60개 화면, 페이지 오류/예상 밖 쓰기/가로 넘침 0이며 원래 작품은 그대로다. 스크린샷/보고서는 Git 제외 `test-results/author-profile-local/`에 있다. 보라 데스크톱 홈·사이버 다크 360px 공개 페이지·카세트 라이트 360px 설정을 직접 읽고 기존 부품과 비교했다. React 점검은 컴포넌트 밖 정의·함수형 최신 상태 편집·Effect 해제·명시적 라벨/ID·공개 권한·처리 중 잠금·기존 토큰 재사용을 확인했다. CI/배포는 후속 증거로 기록한다. 실제 사용자 소개 작성/인증·여러 기기 동기화·실물 모바일은 확인하지 않았다.


- 배포: [PR #50](https://github.com/inf1si/Kosmos/pull/50) head `7215012`의 [PR CI](https://github.com/inf1si/Kosmos/actions/runs/37931126712)와 preview `dpl_3meUJEty114GmvW8iTchtrGrLgG1` READY를 확인했다. main `f3b9fd323bbdfb0c095ee6623133f47d766b2e8a`에 병합했고 PR head와 소스/시험/SQL이 동일하다. [main CI](https://github.com/inf1si/Kosmos/actions/runs/37931409486)도 문서·타입·전체 Node 204개/실패 0·최적화 빌드·age 왕복·Anti Slop 195개 파일/19개 규칙/진단 0으로 통과했다.
- 운영: 팀 `kosmos42`·프로젝트 `prj_XjQBITHbOLfAATIZjwAgqSCju5S8`의 production `dpl_97xs7YprSQ9B9Y9no8fUmBRGKkJ2` READY, 정확한 main SHA와 www/루트/기존 Vercel 별칭을 확인했다. 실제 익명 HTTP `/about` 200/등록 전 안내/서버 오류 없음과 홈 `/about` 링크를 확인했다. 운영 앱 `https://www.orbiter.ink`에서도 합성 Auth/작업 공간 + 실제 로컬 SQL로 같은 초안 저장/새로고침·503 공개 실패/재시도·공개/갱신/취소·익명 읽기·이스케이프·노트 설정/초점 복귀·홈 링크 및 여섯 테마/두 폭 60개 화면을 통과했다. 페이지 오류·예상 밖 쓰기·가로 넘침 0, 원래 작품 보존을 확인했으며 실제 운영 소개/원고는 변경하지 않았다. 보라 데스크톱 공개 화면·사이버 다크 360px 노트 설정을 직접 읽었다. 보고서/화면은 Git 제외 `test-results/author-profile-production/`에 있다. Preview UI·실제 사용자 인증/소개 작성·다중 기기·실물 모바일은 미확인이다. 이 후속 기록은 기능 배포와 구분하며 소스/시험/SQL을 바꾸지 않는다.

## 2026-10-09 — 작품 즐겨찾기

- 기준: 최신 main `b56caab`(Claude PR #48)을 fetch해 책장 놓기 선/높이/삭제 문구/빈 전환 메뉴 수정을 보존했다.
- 범위: 카드 별표·우클릭·작품 정보, 홈 즐겨찾기 열기, 선택 상태, 호버/초점/터치와 저장/새로고침/재전송. JSON 버전·RPC·DB 스키마는 유지한다.
- 로컬: 전체 Node 201개/실패 0, 타입 포함 최적화 빌드, Anti Slop 189개 파일/19개 규칙/진단 0, 문서 검사가 통과했다. 새 Node 4개는 공개 판본 제외·원본 보존·boolean 입력·ZIP/복구 지점·휴지통·이전 백업 누락/명시 false를 확인한다.
- 로컬 최적화 Chromium(`tests/browser/work-favorites.mjs`): 별표/우클릭/작품 정보의 연속 추가·해제, 즐겨찾기에서 작품 열기, 목록 제거 후 초점, 책장 이동 팝오버의 앵커, 계정 저장/새로고침, 503 저장 실패의 기기 사본·pendingRequest 유지/새로고침/online 재전송이 통과했다. 여섯 테마 × 1280/360px 기본/호버 24개 화면 + hover:none 실제 터치 이벤트의 여섯 테마 6개 화면을 확인했다. 가로 넘침·페이지 오류·예상 밖 쓰기 0이며 원고·판본·작품 순서는 보존됐다. 합성 Supabase Auth/저장 응답만 사용하며 실제 계정 자료를 변경하지 않는다.
- 기존 `work-shelves.mjs` 전체 책장/마우스·터치/키보드/빈·접힌 대상/취소/스크롤/빈 이름/저장·새로고침/162개 화면도 통과했다. `KOSMOS_SHELF_VISIBILITY_ONLY=1`의 12개 포인터 레이아웃 + 여섯 터치 테마/30개 화면도 통과해 기본 숨김·해당 행 표시·키보드·드래그·배치 유지/저장 없음 회귀를 확인했다.
- 직접 보라 라이트 1280px·사이버 다크 360px 화면을 읽고 기존 카드/소제목/버튼과 비교했다. React 체크: 공유 카드는 컴포넌트 밖 정의, 최신 상태 함수 업데이트, 파생 목록을 Effect 없이 계산, 안정 ID·aria-pressed·disabled·초점 복귀와 기존 토큰/컴포넌트를 사용한다.
- 배포: [PR #49](https://github.com/inf1si/Kosmos/pull/49) head `1ada5de`의 [PR CI](https://github.com/inf1si/Kosmos/actions/runs/37927058130)·preview `dpl_9MHYCbhRNEQ71LhmrecgjzZRw6PJ` READY를 확인했다. main `06b5be0`에 squash 병합했고 소스/시험 파일이 PR head와 동일하다. [main CI](https://github.com/inf1si/Kosmos/actions/runs/37927295362)도 Node 201개/실패 0·타입·빌드·문서·Anti Slop 189개 파일/19개 규칙/진단 0으로 통과했다.
- 운영: 팀 `kosmos42`·프로젝트 `prj_XjQBITHbOLfAATIZjwAgqSCju5S8`의 정확한 main SHA `06b5be03b453d990916a04e95bf2514e1e416249`·production `dpl_GCMsTDkxmMZC6osU1rqBSwBbxL4R` READY와 www/루트/기존 Vercel 별칭을 확인했다. `https://www.orbiter.ink`에서도 같은 합성 Auth/저장 응답으로 즐겨찾기 연속 조작·열기·제거 후 초점·이동 팝오버·저장/새로고침/503 재전송과 여섯 테마/두 폭/터치 30개 화면을 통과했다. 실제 카세트 라이트 360px·보라 다크 1280px 화면도 직접 읽었다. 페이지 오류·예상 밖 쓰기·가로 넘침 0이다. Preview UI는 시험하지 않았다.
- 실제 작가 인증·여러 기기 동기화·실물 터치/다른 브라우저·구버전 클라이언트의 필드 누락 보호는 확인하지 않았다. 자기소개는 후속 내부 개인 소개 기능으로 진행한다.

## 2026-10-09 — 책장 리뷰 보완 (Claude 리뷰)

- 기준: main `e7c9de9`(PR #44~#47 책장 병합 후)를 fetch해 PR #42 이후 변경 전체를 읽고, 합성 Supabase 응답을 쓰는 로컬 개발 서버 Chromium에서 직접 화면을 봤다(포인터·터치 환경, 1280/768/360px, 여섯 테마 중 보라 라이트·다크, 카세트 라이트·다크, 사이버 라이트·다크 각각 1개 이상).
- 수정 전 코드에서 직접 확인한 결함: 1280px에서 같은 줄 카드 사이로 작품을 끌면 왼쪽/오른쪽에 놓이는데 놓기 선이 카드 아래 가로선(너비 308px, 높이 2px)으로 보였다. 같은 줄 작품 카드 높이가 달랐다(셀과 카드 높이가 다른 카드 1개). 책장 삭제 확인이 **작품은 ‘기본 책장’ 책장에 옮깁니다.**였다. 사이드바 전환 메뉴에 작품 없는 책장 제목만 남았다(갱신한 브라우저 검사가 `['기본 책장','보관','구상']`로 실패).
- 수정 후: 기존 `tests/browser/work-shelves.mjs`에 세로선(1280px axis x·너비 2px, 360px axis y·높이 2px), 카드 높이 일치, 삭제 안내 문구, 빈 책장을 뺀 전환 메뉴 검사를 넣었고 여섯 테마 × 1280/768/360px **162개 화면**을 포함한 전체 검사가 통과했다. 로컬 Node **197개 검사/실패 0**, 타입 검사, Anti Slop **186개 파일/19개 규칙/진단 0**, 문서 검사가 통과했다. 보라 라이트 1280px 드래그·카세트 다크 360px 드래그·카세트 라이트 768px 드래그 화면과 삭제 확인, 전환 메뉴를 직접 봤다.
- 미실행: 로컬 `pnpm build`(Google Fonts 차단), PR CI·미리보기·운영 확인, 실제 계정·실제 터치 기기.

## 2026-10-09 — 책장·작품 손잡이의 호버 표시

- 사용자 지적을 받아 main `cbe87dc8de30580262c79a6d0ce75e81572ed37b`를 fetch하고 디자인 가이드 8절의 **손잡이와 …는 평소 숨기고 행에 마우스를 올리거나 키보드 초점이 들어오거나 메뉴·폼이 열렸을 때 보인다**, **hover: none에서는 항상 보인다**를 다시 확인했다. 책장 제목·작품 카드 단위 hover/focus-within과 이동 중 상태에만 드래그 손잡이를 표시하고 터치는 트리의 .7 투명도를 따른다. 저장·데이터·드래그 처리·기존 메뉴는 바꾸지 않는다.
- 기존 책장 검사는 hasTouch:true(hover:none) 환경이므로 별도 hasTouch:false 포인터 환경을 추가해 기본 숨김을 검사한다. 변경 전 운영의 포인터 Chromium에서 새 회귀 검사를 실행하면 쉬는 상태 손잡이 5개가 모두 opacity 1이라 예상 0에서 실패했다(합성 저장 요청 0). 여섯 테마/1280·360px의 쉬는 상태·호버 대상만 표시·Tab 초점·이동 중 표시/취소·배치 유지와 hover 없는 터치 상태를 실제 브라우저로 확인한다. 최적화 Chromium의 실제 마우스·Shift+Tab·드래그/Esc에서 여섯 테마 × 1280/360px **12개 배치**의 기본 opacity 0·해당 행 호버/초점/이동 중 1·다른 행 0·좌표/크기 불변이 통과했다. CDP 터치 입력을 활성화해 hover:none인 여섯 테마에서도 손잡이가 보이는 것을 확인했다. 합성 저장 요청·페이지 오류·예상 밖 쓰기 0, idle/hover/touch **30개 화면**과 보고서는 Git 제외 `test-results/work-shelf-grip-local/`에 있다. 보라 데스크톱의 기본/호버 화면을 직접 비교했다. 타입을 포함한 최적화 빌드·Anti Slop **186개 파일/19개 규칙/진단 0**·문서 검사가 통과했다. 데이터/Node 소스는 바꾸지 않아 로컬 전체 Node는 반복하지 않았다. CI·배포는 후속 기록으로 구분하며 실제 터치 기기·다른 브라우저는 미확인이다.

- 후속 배포: [PR #47](https://github.com/inf1si/Kosmos/pull/47)을 main `b76f0f4999ed886453df75bb1fe6fcb1d2b8726f`로 병합했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/37812100927)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/37812477502)가 전체 **197개 검사/실패 0**·타입·빌드·문서·age 왕복·Anti Slop **186개 파일/19개 규칙/진단 0**을 통과했다. 미리보기 READY `dpl_FcCNEmchAfCx41iG9V9gutNy1WsG`와 운영 READY `dpl_FzFpTiaK219rszmrExTs16H79hHH`의 정확한 SHA/프로젝트/production과 새·이전 도메인 별칭을 확인했다.
- 운영 `https://www.orbiter.ink`에서도 같은 포인터 환경의 여섯 테마/두 폭 기본 숨김·해당 행 호버/Shift+Tab/드래그 중 표시·다른 행 숨김·Esc·배치 유지와 hover:none 터치 여섯 테마가 통과했다. 합성 저장 요청·페이지 오류·예상 밖 쓰기 0이며 실제 계정/원고는 사용하지 않았다. 30개 화면/보고서는 Git 제외 `test-results/work-shelf-grip-production/`에 보관한다. 이 기록 커밋은 기능 배포와 구분한다. 열린 집필실은 새로고침한다.

## 2026-10-09 — 책장·작품 드래그와 이름 없는 책장

- main `0e2593f928ed712a703d89f7719f89951794e4f1`를 fetch해 현재 책장/트리/서재 순서·저장/백업 계약을 확인했다. 손잡이로 책장 앞뒤 순서·작품 앞뒤/책장 간 이동, 책장 사이 여백·빈/접힌 책장, 마우스/터치·키보드·취소/가장자리 스크롤을 구현한다. 빈 제목은 생성/변경/저장/백업에서 빈 문자열이고 모든 책장 표시에서만 대체 이름을 쓴다. 모델·기존 버튼/선택 메뉴를 유지하고 공개 API/SQL/의존성을 추가하지 않는다.
- 변경 전 새 Node 회귀의 빈 이름과 재배치가 실패했다. 변경 후 책장 Node **11개**와 전체 **197개 검사/실패 0**, 타입 검사·Anti Slop **186개 파일/19개 규칙/진단 0**을 확인했다. 순서/소속·무변경 경계·중복 빈 이름·ZIP 왕복·휴지통 참조/복원 위치·원고/판본/배열 원본 불변을 확인한다.
- 브라우저 검사에서 비동기 Promise를 `waitForFunction`의 참 조건으로 사용한 대기 오류를 발견해 기기 dirty/현재 배치와 합성 저장 응답을 직접 재확인하도록 고쳤다. 최적화 빌드가 통과했다. 합성 Chromium은 마우스·CDP 터치 책장 앞뒤 이동, 작품 같은/다른 책장 순서, 빈/접힌 책장 자동 펼침, ↑↓/Alt+↑↓, 초점 복귀, Esc/실제 touchCancel/대상 밖 취소의 무저장, 지속 스크롤, 여러 빈 이름의 생성/비우기/ID 지정 선택·새 작품/작품 정보/사이드바 표시·새로고침을 확인했다. 기존 연속 팝오버·책장 삭제/기본 보호·503 저장 실패/같은 요청 재전송·원본 작품/판본/순서 보존도 통과했다. 여섯 테마 × 1280/768/360px **162개 화면**에서 소제목 12px/600, 손잡이 touch-action:none, 2px 놓기 선, ghost/툴팁/Popover 화면 안 배치와 가로 넘침 없음을 확인했다. 기존 홈 위치/전환 회귀 **12개 화면**도 통과했다. 페이지 오류·예상 밖 쓰기는 0이며 Git 제외 `test-results/work-shelf-drag-local/`·`test-results/work-shelf-drag-home/`에 증거를 둔다. 보라/카세트 데스크톱과 카세트/사이버 360px을 직접 시각 확인했다. 책장 사이 28px 여백에 실제 마우스를 놓아 삽입 선·최종 순서가 바뀌는 회귀도 통과했다. 해당 보완 뒤 타입을 포함한 최적화 빌드·Anti Slop 0건과 같은 전체 브라우저 162개 화면을 다시 확인했으며 최신 증거는 Git 제외 `test-results/work-shelf-drag-gap/`에 둔다. 데이터/Node 소스는 바뀌지 않아 로컬 전체 Node는 반복하지 않았다. 배포 결과는 아래 후속 기록과 구분한다. 실제 계정·다른 기기·실제 모바일·다른 브라우저는 미확인이다.

- 후속 배포: [PR #46](https://github.com/inf1si/Kosmos/pull/46)을 main `f39e086f0d8d51096801dc19458a52cd9f9ca028`로 병합했다. 최종 [PR CI](https://github.com/inf1si/Kosmos/actions/runs/37807907431)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/37808247919)가 전체 **197개 검사/실패 0**·타입·빌드·문서·age 왕복·Anti Slop **186개 파일/19개 규칙/진단 0**을 통과했다. 미리보기 READY `dpl_FPxHZaKFXRsjUnG53Csc4amDqzb2`와 운영 READY `dpl_DrWvCAsLqCmyVz8qHE6Lvv1xxdwX`의 정확한 SHA/프로젝트/production을 확인했고 www·root·이전 Vercel 도메인이 운영 배포에 연결됐다. www/이전 도메인의 `/studio` HTTP 200과 root의 www 308 전환을 확인했다.
- `https://www.orbiter.ink`에서도 마우스·CDP 터치·키보드 정리, 책장 사이 여백·빈/접힌 책장 놓기, 취소의 무저장·자동 스크롤·초점, 빈 이름 생성/변경·모든 선택 목록/전환·저장 후 새로고침과 기존 503 재전송/삭제·원본/판본/순서 보존, 여섯 테마/세 폭 **162개 화면**이 통과했다. 페이지 오류·예상 밖 쓰기 0. 모든 인증·저장 응답은 합성 자료로 대체해 실제 계정/원고를 사용하지 않았다. Git 제외 `test-results/work-shelf-drag-production/`에 증거를 보관하며 운영 사이버 360px 드래그를 직접 시각 확인했다. 이 기록 커밋은 기능 배포와 구분한다. 열린 집필실은 새로고침한다.

## 2026-10-08 — 긴 책장·작품 이름의 툴팁

- 책장 운영 화면 최종 확인에서 긴 이름을 그대로 쓰는 도구 툴팁이 홈을 크게 덮는 것을 확인했다. 기준 main `a7caecb8ba3ff22fdc2463837daa4db1eb317893`의 운영 앱에 새 회귀 검사를 실행하면 짧은 **책장 이동** 툴팁을 찾지 못해 실패했다. 세 IconButton의 보이는 툴팁만 **새 작품/책장 메뉴/책장 이동**으로 줄이고, 대상까지 구분하는 명시적 aria-label은 유지했다. 다른 공용 도구·저장 데이터는 바꾸지 않았다.
- 최종 타입·최적화 빌드·Anti Slop **185개 파일/19개 규칙/0건**을 확인했다. 데이터/SQL 코드와 Node 검사는 바꾸지 않아 로컬 전체 Node를 반복하지 않았으며 기준 main의 **194개 검사/실패 0**은 위 책장 기능 기록과 구분한다.
- 최적화 합성 Chromium의 기존 생성/이동/삭제·연속 메뉴/초점·저장 503/재전송·새로고침과 여섯 테마 × 1280/768/360px **144개 화면**이 다시 통과했다. 긴 작품의 이동 버튼을 실제 hover하면 짧은 툴팁이 뜨고 모든 폭에서 화면 안에 있다. 원본 작품/판본/순서 보존·예상 밖 쓰기/페이지 오류 0. 증거는 Git 제외 `test-results/work-shelf-tooltips-final/`이다. 실제 계정/다중 기기/실제 모바일은 미확인이고 PR/main CI·운영은 후속 기록으로 구분한다.

- 후속 배포: [PR #45](https://github.com/inf1si/Kosmos/pull/45)를 main `d46862c560323c607e4407aee50fa2393e5b53cc`로 병합했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/37800636251)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/37801099062)가 전체 **194개 검사/실패 0**·타입·빌드·문서·age 왕복·Anti Slop **185개 파일/19개 규칙/0건**을 통과했다. 미리보기 READY(`dpl_27csFfkCvfmBXS8rHDrUeeF7F1hj`)·운영 READY(`dpl_Ck7PcKMEgNaou3jeXihN2S8vHdR1`), 정확한 SHA/프로젝트/production과 새·이전 도메인 별칭을 확인했다.
- 운영 `https://www.orbiter.ink`에서도 툴팁 hover/화면 안 배치와 기존 책장 조작·저장 재시도/새로고침·원본/판본/순서 보존의 합성 **144개 화면**이 통과했다. 페이지 오류·예상 밖 쓰기 0이며 실제 작가 인증·원고는 사용하지 않았다. 운영 데스크톱의 짧은 툴팁을 직접 봤다. Git 제외 `test-results/work-shelf-tooltips-production/`에 증거를 보관한다. 이 후속 기록 커밋은 기능 배포와 구분한다. 열린 집필실은 새로고침한다.

## 2026-10-08 — 작품을 묶는 집필실 책장

- 시작 기준 main `0a55c6f1330c781a902193e23f36e1f25dd3ef45`를 fetch하고 작품 홈·전환·휴지통·저장/백업 계약을 확인했다. 사용자 답변에 따라 작품별 문서 아이스박스 대신 **작품 책장**을 구현했다. 게시 직전 main `4992e26918685392e1aa984c6eb913dda5b12938`의 Claude PR #42를 통합해 **원고 N** 표시·분할 도구 높이·빈 원고의 게시 기본 선택·보조 줄 줄바꿈을 보존했다. 변경 전 운영 앱에 새 브라우저 검사를 실행하면 **새 책장** 버튼에서 실패했다(합성 쓰기 0).
- 새 Node **8개**는 이전 자료의 기본 책장·원본 불변, 생성/이름/순서/이동, 기본 책장 보호·차 있는 책장 삭제, 빈/중복 이름·40개 한도·잘못된/중복 작품 배치, 작품 휴지통/복원/영구 삭제·삭제한 책장 대체 위치, 이전 백업의 누락과 명시적 배열, 새/가져온 작품의 기본 위치, 실제 ZIP/복구 이력 왕복을 확인한다. 최신 main 기준 전체 Node **194개·실패 0**, 최종 타입·최적화 빌드와 Anti Slop **185개 파일/19개 규칙/진단 0**을 확인했다. 새 테이블·RPC·SQL·의존성·JSON 버전 변경은 없다.
- 최종 최적화 Chromium·합성 Auth/저장 응답(`tests/browser/work-shelves.mjs`)으로 생성/중복 이름 오류, 이름/위치 변경, 눈에 보이는 이동 버튼과 우클릭 이동, 목적 책장 펼치기/이동 카드 초점, 책장별 새 작품의 기본 선택, 작품 정보 select, 접힘과 저장 완료 후 새로고침, 삭제 취소/기본 책장 이동·기본 책장 삭제 비활성을 확인했다. 저장 503 때 IndexedDB의 dirty·책장 위치·pendingRequest를 보존하고 초점 재전송의 같은 요청 ID·저장 완료·새로고침 유지도 확인했다. 원본 작품 객체·문서·활성 판본·작품 배열 순서는 같은 사본이며 공개/서재 순위 쓰기 0·페이지 오류 0이다.
- 연속 조작 검사에서 **새 책장 창 → 작품 이동 한 번 클릭**이 새 창을 닫는 실패를 재현했다. 이전 Popover의 바깥 클릭 해제를 마친 다음 새 폼을 여는 방식으로 수정했고 같은 흐름·Esc·바깥 클릭을 다시 통과했다. 초기에 암시적 select label의 옵션 문구가 이름에 포함되어 짧은 명시적 접근성 이름을 더했다. Modal 열린 동안 배경 영역을 조회하던 검사와, 기존 탐색 구조 자동 명시화를 원본 변경으로 오인하던 합성 기준을 수정했다. 새로고침은 기기 dirty 해제와 동기화 표시를 확인한 뒤 수행하며 전송 도중 강제 새로고침의 자동 충돌 해결을 보장하지 않는다.
- 여섯 테마 × 1280/768/360px에서 홈·만들기 Popover·이동 Popover·새 작품·작품 정보·책장 메뉴·삭제 확인·작품 전환의 **144개 화면**을 확인했다. 긴 작품/책장 이름도 화면 안에 있고, 소제목 계산값은 **12px/600**, 홈/카드 가로 넘침 0이며 홈 조작 버튼이 bar 안에 있다. 데스크톱 작품 정보·모바일 홈/삭제 창을 직접 봤다. 기존 홈의 이어 쓰기/마지막 위치/뒤로/설정/작품 전환 **12개 화면** 회귀와 최신 main 분할 편집 여섯 테마·빈 원고 게시 기본 선택도 최적화 앱에서 통과했다. 증거는 Git 제외 `test-results/work-shelves-final/`, `work-shelves-home-optimized/`, `work-shelves-split-publish/`다.
- 실제 사용자 계정·운영 원고 쓰기·다중 기기/동시 편집·실제 모바일/다른 브라우저는 미확인이다. 새 필드를 제거하는 이전 클라이언트의 서버 거절 보호는 추가하지 않았으므로 기존 탭은 새로고침한다. PR/main CI·운영 앱 확인은 후속 기록으로 구분한다. [사용법](docs/work-shelves.md)·[저장](docs/synchronization.md#집필실-책장-저장)·[백업](docs/backup-restore.md#집필실-책장-백업).

- 후속 배포: [PR #44](https://github.com/inf1si/Kosmos/pull/44)를 main `a7caecb8ba3ff22fdc2463837daa4db1eb317893`로 병합했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/37798614447)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/37799009531)가 문서·타입·전체 **194개 검사/실패 0**·빌드·age 왕복·Anti Slop **185개 파일/19개 규칙/0건**을 통과했다. 미리보기 READY(`dpl_6SvUXQXSR2qZvSi5LUJ4fq61pb3z`)·운영 READY(`dpl_6LMPkGtt9nt3Rz8ZWsVDYVjb4Eve`), 정확한 SHA/프로젝트/production과 `www.orbiter.ink`·`orbiter.ink`·`kosmos-ashy.vercel.app` 별칭을 확인했다.
- 운영 `https://www.orbiter.ink`에서도 같은 합성 검사 **144개 화면**·생성/이동/정보/삭제·저장 503 재전송·동기화 후 새로고침이 통과했다. 작품 원본/판본/순서 보존·페이지 오류/가로 넘침/예상 밖 쓰기 0이며 실제 사용자 인증·원고·AI는 사용하지 않았다. 운영 데스크톱 홈·모바일 작품 정보를 직접 봤다. Git 제외 `test-results/work-shelves-production/`에 증거를 보관한다. www/이전 도메인 `/studio` HTTP 200, 루트 도메인은 www로 308이다. 실제 계정 동기화·다중 기기·실제 모바일은 별도 확인 대상이다.

## 2026-10-08 — 전체 기능 리뷰 보완

- 원고 N 표기: [집필실 홈 검사](tests/browser/studio-home.mjs)의 상단 줄 기대값을 **원고 N**으로 바꿔 여섯 테마 × 1280/360px 통과, [작품 동작 검사](tests/browser/work-actions.mjs) 통과. 로컬 모의 공개 자료로 공개 서재 1280/360px의 분류 줄이 “01 · 소설”이고 가로 넘침 0임을 확인했다.
- 기준 main `acbb2771d7f7b8a6d2b52a3ffae51e1334ff48e0`을 fetch했다. 개발 서버 + 합성 Supabase 응답의 Chromium으로 홈·원고·분할·참고 패널·플롯보드·문서 그래프·노트·AI 대화 창·휴지통·템플릿·백업 ZIP 생성/선택·문서 내보내기·게시 준비·작품 정보·서재 순서와 공개 서재/독서/설정집을 직접 조작했다.
- 수정 전 카세트·사이버 분할 편집의 서식 도구가 높이 46px·내용 96~100px로 원고를 덮는 것을 재현했고, [분할 도구·게시 기본 선택 회귀 검사](tests/browser/split-toolbar-publish.mjs)가 수정 전 카세트에서 실패, 수정 후 여섯 테마 × 1280px 분할과 게시 기본 선택이 통과했다.
- 기존 [집필실 홈](tests/browser/studio-home.mjs)·[작품 동작](tests/browser/work-actions.mjs)·[폴더 복원](tests/browser/folder-restore.mjs)·[서재 순서 드래그](tests/browser/library-order-drag.mjs)·[빈 제목 휴지통 저장](tests/browser/untitled-trash-sync.mjs) 브라우저 검사가 통과했다. 이 환경(Node 22.22.0)에서 실패하던 폴더 복원 Node 검사는 수정 후 통과했다(Node 186개·실패 0). 빈 제목 휴지통 브라우저 검사는 수정 전 main에서도 3번 중 2번 복원 직후 확인에서 실패했고, 서버 사본을 기다리게 고친 뒤 4번 연속 통과했다.
- 운영 사이트·실제 계정·실제 AI 응답·모바일 기기는 확인하지 않았다.

## 2026-10-08 — 집필실·노트 로그아웃 버튼

- 기준 main `acbb2771d7f7b8a6d2b52a3ffae51e1334ff48e0`를 fetch했다. 내부 logout은 있었지만 공용 계정 Popover에 버튼이 없었다. 변경 전 [브라우저 검사](tests/browser/account-logout.mjs)는 **로그아웃** 버튼을 찾지 못해 실패했다. 기존 계정 UI와 저장 큐를 재사용하며 SQL·저장 형식·인증 제공자 설정은 변경하지 않았다.
- 로컬 전체 Node **186개·실패 0**, 타입 검사·최종 최적화 빌드와 Anti Slop **181개 파일·19개 규칙·진단 0**을 확인했다. Supabase 공식 로그아웃 문서와 설치된 Auth SDK 2.117.2의 구현을 대조했다. 현재 SDK는 서버가 500을 반환해도 기기 세션을 제거하므로 서버 종료 미확인 메시지를 로그인 화면에 표시한다.
- 최적화 프로덕션 Chromium·합성 Supabase 응답으로 계정 메뉴 열기/Esc/호출 버튼 초점 복귀, 집필실·노트 × 여섯 테마 × 1280/360px의 **24개 화면**을 확인했다. 기존 연결 버튼과 동일한 계산된 글꼴 크기, 버튼·메뉴 화면 안 배치, 가로 넘침 0·페이지 오류 0이다. 데스크톱·모바일 화면을 직접 확인했다.
- 실제 원고 입력 직후 로그아웃 요청, 처리 중 연결/종료 버튼 잠금, 인증 서버 500의 기기 종료·로그인 화면 안내, 재로그인 후 정상 종료, 새로고침 후 로그인 유지 해제를 확인했다. Auth 저장값만 없어지고 계정 IndexedDB의 원고가 남았다. 모든 종료 요청은 `scope=local`이었다.
- Google 연결 상태의 노트에서도 입력 직후 서버 저장 503 → 로그아웃 → 새로고침 → 같은 계정 로그인 → 기존 pendingRequest ID 재전송/저장/dirty 해제를 확인했다. 기기 저장을 QuotaExceededError로 실패시키면 종료 요청 없이 로그인·현재 입력·메뉴 재시도가 유지됐다. AI 전송 0, 실제 작가 계정·운영 원고는 사용하지 않았다. 증거는 Git 제외 `test-results/account-logout-optimized/`에 보관한다.
- 실제 Supabase의 사용자 로그아웃·Google 로그인 승인·다른 기기 세션 유지·실제 모바일/다른 브라우저는 미확인이다. PR/main CI·운영 앱 확인은 후속 기록으로 구분한다. [계정 안내](docs/google-login.md#로그아웃)·[저장 계약](docs/synchronization.md#게시복원로그아웃).

- 후속 배포: [PR #43](https://github.com/inf1si/Kosmos/pull/43)을 main `7b832f30b811850738cca46c4762741d6678f6b2`로 병합했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/37765196916)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/37765444183)가 문서·타입·전체 **186개 검사·실패 0**·빌드·실제 age 왕복·Anti Slop **181개 파일/19개 규칙/0건**을 통과했다. Vercel 미리보기 READY(`dpl_HWDZomatxzi2gfjXBFSen8C98pME`)·운영 READY(`dpl_B2RmBqY7PssrMDk8uLXcsDHMA4aY`), 정확한 main SHA와 `www.orbiter.ink`/`orbiter.ink`/`kosmos-ashy.vercel.app` 별칭을 확인했다.
- `https://www.orbiter.ink`의 실제 배포 앱에서도 같은 Chromium 검사를 통과했다. 계정 메뉴의 두 소비 화면·여섯 테마·두 폭 **24개 화면**, 정상 종료/새로고침/재로그인, 서버 인증 500·저장 503·기기 저장 실패와 기존 대기 요청 재전송에서 페이지 오류·가로 넘침 0이다. 인증·원고 저장·종료 요청은 전부 합성 응답으로 격리했고 실제 사용자 세션·원고·AI는 사용하지 않았다. 운영 데스크톱·모바일 화면을 직접 확인했다. Git 제외 `test-results/account-logout-production/`에 증거를 보관한다. 열린 집필실·노트는 새로고침한다. 이 운영 기록의 문서 커밋은 기능 배포와 구분한다.

## 2026-10-08 — 제목 없는 휴지통 문서의 서버 저장 거절

- 기준 main `7d39160c8106c709b49ab00a1529352d71940b32`를 fetch했다. 실제 운영 `guard_workspace_trash`가 저장 스키마와 달리 문서의 빈 제목을 거절하는 조건을 확인했다. 운영 원고/휴지통 본문을 읽거나 수정하지 않고 함수 정의와 집계만 조회했다. 사용자의 브라우저 대기열은 직접 조회하지 않았다.
- 수정 전 PGlite의 기존 운영 보호 함수에 제목 없는 문서를 저장해 정확한 **P0001 / 휴지통 문서를 확인하세요.** 실패를 재현했다. CLI 2.119.0으로 생성한 새 마이그레이션은 마지막 운영 함수에서 `length(body->>'title')=0` 거절만 제거한다. 새 테이블·권한·트리거·기존 payload·클라이언트 저장 절차는 바꾸지 않는다.
- 로컬 휴지통 **17개 검사·실패 0**: 빈 제목 원고/설정/메모의 실제 SQL 이동·복원, 빈 제목 포함 폴더 전체 삭제/복원과 본문/속성 유지. 누락/null/숫자/301자 제목·잘못된 문서 종류·빈 작품 제목·기존 누락/중복/충돌/손상 첨부 보호는 계속 거절한다. 전체 Node **186개·실패 0**, 타입 검사·Anti Slop **180개 파일/19개 규칙/0건**과 문서/공백 검사를 확인했다.
- 로컬 Chromium의 실제 문서 메뉴 → 휴지통 이동 요청을 PGlite의 이전 운영 트리거로 거절했다. 기기 원본/휴지통/dirty/대기 요청이 보존된 것을 확인한 뒤 새 SQL을 적용하고, 새로고침/대기열 초기화 없이 기존 12초 타이머의 **같은 요청 ID·동일 payload** 재전송·오류 해제·저장 완료를 확인했다. 이후 새로고침 → 휴지통 **복원** → 저장 → 다시 새로고침 → 원고 열기의 빈 제목·본문·사용자 속성이 그대로다. 저장 요청 3회, 페이지 오류 0이며 화면도 직접 봤다. 모든 Auth/백업/저장은 합성 응답과 로컬 PostgreSQL만 사용했고 실제 계정 쓰기·AI 전송은 없다. [회귀 검사](tests/browser/untitled-trash-sync.mjs), 증거는 Git 제외 `test-results/untitled-trash-sync/`다. 이 검사는 새 UI/스타일을 바꾸지 않으므로 여섯 테마 화면을 반복하지 않았다.
- 운영 Supabase에 `untitled_trash_documents`(서버 버전 `20261008055831`)를 적용했다. 적용 뒤 함수 본문이 새 SQL과 같고 트리거 1개, SECURITY INVOKER, anon/authenticated 직접 실행 거절을 확인했다. Security Advisors 결과는 적용 전과 같았다. 사용자 원고·휴지통·IndexedDB·대기 요청을 지우거나 재작성하지 않았다. 실제 사용자 계정에서 오류 해제/저장 완료 여부는 아직 사용자 확인 전이다.
- 운영 앱 `kosmos-ashy.vercel.app`에서도 같은 Chromium 흐름이 통과했다. 운영 UI를 사용하되 모든 작가 Auth/저장/백업 응답은 합성 자료와 로컬 PostgreSQL로 가로챘다. 이전 SQL 오류 → 같은 요청 자동 재전송/오류 해제 → 저장/새로고침 → 복원/새로고침의 빈 제목·본문·속성 보존, 저장 요청 3회·페이지 오류 0을 확인했다. 이는 실제 사용자 원고 저장 성공을 대신하지 않는다. 증거는 Git 제외 `test-results/untitled-trash-sync-production/`다.
- 후속 반영: [PR #41](https://github.com/inf1si/Kosmos/pull/41)을 main `f00ed88ec721e166d67edaa4a3f1d30bd24ac0c5`로 병합했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/37735668243)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/37735969798)가 타입·전체 **186개 검사·실패 0**·빌드·문서·실제 age 왕복·Anti Slop **180개 파일/19개 규칙/0건**을 통과했다. 미리보기 READY(`dpl_EKgbfv7NsdA7yBmcBf5NEGVhnjkC`)·운영 READY(`dpl_AeoKCxJAp7oEqsmNWT9kVCyPPTpD`), 정확한 main SHA/프로젝트/production 대상과 `kosmos-ashy.vercel.app` 별칭을 확인했다. 기존 앱 코드는 변경하지 않았으며 SQL 수정은 앱 재배포 전 이미 적용됐다. 열린 집필실을 유지하면 기존 자동 재전송으로 저장되고 성공 시 오류가 해제된다. 실제 사용자의 저장 완료 화면은 직접 확인하지 않았다.

## 2026-10-08 — 기본 집필 단위 이름을 문서로 통일

- 기준 main `ebdc65e9db224527c5c94bea51acee5f9028d8bc`를 fetch했다. 홈·사이드바·플롯보드의 원고 개수, 문서 추가/요약, AI 요약 시작 질문·기존 검토 UI/길이 오류, 게시 선택과 서재 개수를 **문서**로 맞췄다. 자동 이름은 **새 문서**·**첫 문서**다. 기존 제목·빈 제목·`kind: 'scene'`·공개판 `scenes`·개수 집계 범위·SQL·백업 형식은 그대로다. 서사적 **장면 구상**·**장면 구분선**은 유지한다.
- 로컬 관련 Node **42개·실패 0**(문서 생성/정리·폴더 삭제·휴지통·AI 문맥·원고 순서)을 통과했다. 새 단위 검사는 추가하지 않고 기존 대체 원고의 제목 기대값과 홈 브라우저 검사의 표시 기대값을 갱신했다. 타입·최적화 빌드 통과, Anti Slop **179개 파일·19개 규칙·0건**이며 diff 공백 검사도 통과했다.
- 로컬 최적화 Chromium: 모든 작가 Supabase/백업 응답을 합성 사본으로 가로채 홈/사이드바 개수 → 기존 ‘장면’ 제목 보존 → 새 작품 **첫 문서** → 사이드바의 빈 제목 추가 → 플롯보드 **문서 추가**의 **새 문서** → 속성 **문서 요약** → AI 시작 질문 채우기 → **선택한 문서 게시** → 저장/새로고침을 실제 클릭으로 확인했다. 원고 종류·기존 제목을 보존하고 합성 저장 4회, 페이지 오류 0이다. 실제 계정 원고·공개판은 변경하지 않았고 AI 전송은 0이다.
- 여섯 테마 × 1280/360px에서 홈·게시 준비·서재 **36개 화면**의 용어·가로 넘침 0을 확인했다. 서재는 서버의 실제 공개 자료를 익명으로 읽었다. 데스크톱 홈·모바일 게시 화면을 직접 봤다. 증거는 Git 제외 `test-results/document-terms/`에 보관한다. 브라우저 검사 초기에는 빈 제목 동작·시작 버튼의 설명 포함 접근성 이름·클릭 후 이동 대기와 맞지 않은 기대를 고쳤다. 로컬 SSR의 외부 요청은 실행 프록시를 적용해 정상 응답을 받은 뒤 재검사했다.
- 실제 모바일 기기·다른 브라우저·실제 AI 응답·사용 중이지 않은 별도 AIReview 컴포넌트의 브라우저 동작은 미확인이다. PR/main CI·운영은 후속 기록으로 구분한다. [문서 안내](docs/document-navigation.md)·[용어 결정](docs/decisions.md#d03-집필-단위는-문서).

- 후속 배포: [PR #40](https://github.com/inf1si/Kosmos/pull/40)을 main `9815718b9d25a582d96acc5009ad968e10a9c1ee`로 병합했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/37730220004)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/37730426726)가 타입·전체 **186개 검사·실패 0**·빌드·문서·실제 age 왕복·Anti Slop **179개 파일/19개 규칙/0건**을 통과했다. Vercel 미리보기 READY(`dpl_9jj5xcogpdeYFVWtxEbrYviVDvgr`)·운영 READY(`dpl_2Rh9YZHhuHSb3V8L8pUpXTb1tgWx`), 정확한 main SHA와 `kosmos-ashy.vercel.app` 별칭을 확인했다.
- 운영 앱에서도 같은 Chromium 검사를 실행해 새 작품/빈 제목/플롯보드 추가·속성/AI 요약 질문·게시/저장/새로고침·기존 제목 보존과 여섯 테마 × 두 폭의 **36개 화면**을 통과했다. 실제 운영 서재는 익명으로 읽고 모든 작가 저장/게시는 합성 응답에만 수행했다. 페이지 오류·가로 넘침 0, AI 전송 0이다. 운영 데스크톱 홈·모바일 게시 화면을 직접 봤다. 증거는 Git 제외 `test-results/document-terms-production/`에 보관한다. 열린 집필실·서재는 새로고침한다.

## 2026-10-08 — 서재 순서 드래그 이동

- 기준 main `c1afe065739723303115e81a38a11aff9aaa368b`를 fetch하고 기존 순서 편집·저장 RPC·문서 트리의 포인터 이동을 확인했다. 변경 전 최적화 브라우저에서 이동 손잡이가 없어 새 조작 검사가 실패했다. 손잡이·앞/뒤 표시·트리 ghost를 재사용하며 추가 의존성·SQL·JSON 변경은 없다.
- 로컬 전체 Node **186개·실패 0**. 새 검사는 처음/마지막·앞/뒤 이동·동일/없는 대상·빈 목록과 판본 객체/게시일/저장 순위 불변을 확인한다. 기존 PGlite 작가 순위 RPC·권한·재게시 보존 검사도 통과했다. 타입·최적화 빌드·Anti Slop **179개 파일·19개 규칙·진단 0**을 확인했다.
- 로컬 최적화 프로덕션 Chromium·합성 Supabase 응답(`tests/browser/library-order-drag.mjs`): 실제 마우스 앞/뒤 이동, 클릭만/목록 밖/Esc 취소, 놓은 뒤 손잡이 초점, ↑↓ 및 기존 화살표, 네 자동 정렬, 지속 가장자리 스크롤을 확인했다. Chromium의 실제 입력 프로토콜로 터치를 에뮬레이션해 360px 드래그와 pointercancel도 확인했다. 실제 모바일 기기·다른 브라우저·다중 터치는 미확인이다.
- 여섯 테마 × 1280/360px **12개 드래그 화면**에서 2px 놓을 위치 선·떠 있는 제목의 화면 안 배치·긴 제목 말줄임·가로/대화상자 내부 넘침 0을 확인했다. 첫 화면 검토에서 긴 IconButton 툴팁이 드래그 중 목록을 가리는 것을 발견해 손잡이의 짧은 native title과 앞 24자 ghost로 고쳤다. 재검사에서 드래그 중 툴팁 0을 확인했고 데스크톱·모바일 화면을 직접 봤다.
- 모의 저장 RPC의 실패 시 편집 목록 보존·재시도, 저장 대기 중 이동/정렬 잠금, ID 배열과 게시일/판본 보존, 저장 후 새로고침/창 재열기, 저장 없이 닫기의 폐기, 저장된 순서로 복귀, 한 작품/빈 목록 경계를 확인했다. 창 닫기의 초점 복귀는 Radix의 비동기 복귀를 기다린 뒤 확인하도록 검사기를 보완했다. 페이지 오류 0.
- 별도 로컬 개발 서버의 기기 미리보기(공개 환경 값을 비워 계정 연결 없이 실행)에서는 실제 IndexedDB에 합성 작품 세 개를 넣고 **드래그 → 서재 순서 저장 → 서재 기본 작가 지정순 → 새로고침 유지**를 확인했다. 원고·활성 판본 ID는 그대로이고 브라우저 오류 0, `/studio`·`/library` HTTP 200이다. 실행 도구 연결이 한 번 끊겼으나 복구 후 검사를 끝냈다.
- 실제 계정의 공개 순서는 변경하지 않았고 유료 AI 호출은 0이다. 화면 증거는 Git 제외 `test-results/library-order-drag/`에 보관한다. PR/main CI·운영은 후속 기록으로 구분한다. [사용법](docs/library-order.md)·[브라우저 검사](tests/browser/library-order-drag.mjs).

- 후속 배포: [PR #39](https://github.com/inf1si/Kosmos/pull/39)를 main `22434f979787fc1a2a8dba2603afb2543b780e16`로 병합했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/37724007199)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/37724146055)가 타입·186개 검사·빌드·문서·실제 age 왕복·Anti Slop 179개 파일/19개 규칙/0건을 통과했다. Vercel 미리보기 READY(`dpl_8E2Emwf7w7uXpySPfEtLJU9jHL52`)·운영 READY(`dpl_5FJPPRZoi28y7qT7NMcccEh3fR9c`), 정확한 main SHA와 `kosmos-ashy.vercel.app` 별칭을 확인했다.
- 운영 앱의 모든 Supabase/백업 응답을 합성 사본으로 가로챈 같은 Chromium 검사도 마우스·방향키·터치 에뮬레이션·취소·가장자리 스크롤·자동 정렬·저장 실패/재시도/잠금·새로고침/닫기 폐기·빈/한 작품 경계와 여섯 테마 × 1280/360px **12개 드래그 화면**을 통과했다. 페이지 오류·넘침 0, 드래그 중 툴팁 0이며 데스크톱/모바일 화면을 직접 봤다. 별도 실제 익명 브라우저는 서재 읽기 링크 9개·집필실 비밀번호/Google 로그인 진입을 두 폭에서 HTTP 200·넘침/페이지 오류 0으로 확인했다. 운영 순서 쓰기는 합성 응답에만 수행했고 실제 계정은 변경하지 않았다. 증거는 Git 제외 `test-results/library-order-drag-production/`에 보관한다. 열린 집필실은 새로고침한다.

## 2026-10-08 — 폴더 복원 검증·휴지통 개수

- 기준 main `6ad1eb0bfc88db3c32ac7bf3c940667411afa722`(Claude PR #37)을 fetch했다. 손상된 `folder.nodes`의 빠진 문서 부모가 서로 순환하면 스키마를 통과하고 복원 호출이 끝나지 않았다. 수정 전 새 검사 두 개가 실패했고, 격리한 복원 프로세스는 4초 제한으로 종료됐다. 수정 후 스키마와 실제 복원이 오류로 거절하고 원본/휴지통을 보존한다.
- 루트 누락/문서형 루트·중복 ID·없는 부모·별도 루트·자기/하위 순환·25단계 구조를 거절한다. 실제 외부 부모 아래의 폴더 삭제/복원, 영구 삭제한 문서의 하위 이동, 구조 필드가 없는 이전 항목도 확인했다. ZIP의 정상 계층 왕복과 무결성 해시를 다시 만든 손상 구조의 가져오기 거절을 확인했다.
- 로컬 전체 Node 검사 **185개·실패 0**, 타입·최적화 프로덕션 빌드 통과. Anti Slop **178개 파일·19개 규칙·진단 0**. JSON 버전·SQL·RLS·Auth·첨부 삭제 방식은 바꾸지 않았다.
- 합성 Supabase 전체 응답을 가로챈 로컬 최적화 프로덕션 Chromium(`tests/browser/folder-restore.mjs`): 문서 3개인 폴더 삭제 후 집필실·노트 사이드바와 창이 모두 **1개**, 노트 2개인 폴더 삭제 후 노트 사이드바·창도 **1개**다. 두 공간 각각 여섯 테마 × 1280/360px **24개 화면**, 가로 넘침·페이지 오류 0. 첫 시도는 모바일 노트 전환으로 닫힌 탐색창을 열지 않아 검사기가 멈췄고, 실제 탐색창 열기 동작을 추가해 재검사했다.
- 문서/노트 폴더 복원 후 서버 모의 사본의 계층·형제 순서가 원본과 같고 개수는 0이다. 문서 복원 후 검색 입력 초점, 삭제/복원/영구 삭제의 서버 사본 반영·새로고침 보존을 확인했다. 데스크톱 보라 라이트·모바일 사이버 다크 화면을 직접 봤다. 증거는 Git 제외 `test-results/trash-restore-guards/`에 보관한다. 실제 계정 원고 변경·유료 AI 호출은 0이다. 실제 작가 계정·다중 기기·터치는 미확인이며 PR/main CI와 운영 확인은 후속 기록으로 구분한다.
- `pnpm docs:check`는 문서 **42개·내부 링크 738개**를 확인했고 diff 공백 검사도 통과했다. 기능 커밋 뒤 기준 main 대비 문서 갱신 규칙도 통과했다. [휴지통](docs/workspace-trash.md)·[모델/복원 검사](tests/workspace-trash.test.ts)·[화면 검사](tests/browser/folder-restore.mjs).

- 후속 운영 확인: [PR #38](https://github.com/inf1si/Kosmos/pull/38)을 main `7c7f0f4d653778a9af915af936a472da41b4d117`로 병합했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/37721344639)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/37721512638)가 타입·185개 검사·빌드·문서·실제 age 왕복·Anti Slop 178개 파일/19개 규칙/0건을 통과했다. Vercel 미리보기 READY(`dpl_5TD83inC6ZwifVAnkppL9fWCpgiD`)·운영 READY(`dpl_8EdawE58L3UJmnow9YUnHELLztUJ`), 정확한 main SHA와 `kosmos-ashy.vercel.app` 별칭을 확인했다.
- 운영 URL의 배포된 앱에서도 Supabase/백업 응답을 합성 자료로 가로채 같은 집필실·노트 24개 화면과 삭제/복원/영구 삭제/새로고침·계층/순서·양쪽 사이드바와 창의 개수를 재확인했다. 가로 넘침·페이지 오류 0이며 운영 모바일 화면도 직접 봤다. 별도 익명 Chromium은 실제 공개 서재의 읽기 링크·1280/360px 로그인 화면의 비밀번호/Google 진입점·HTTP 200·가로 넘침/페이지 오류 0을 확인했다. 실제 작가 데이터 저장/삭제는 하지 않았으며 운영 계정의 기존 휴지통은 미확인이다. 증거는 Git 제외 `test-results/trash-restore-guards-production/`에 보관한다. 소유한 로컬 서버는 종료했다. 열린 집필실/노트는 새로고침한다.

## 2026-10-08 — main 검토 보완(PR #30~#36)

- 기준 main `2b66719`(작업 시작과 커밋 전 fetch, 이후 변경 없음). PR #29(`4413f6c`) 이후 들어온 PR #30~#36의 코드·SQL·문서를 검토했다.
- 빈 시점 인물: 새 문서 검사(`tests/document-graph.test.ts`)가 수정 전에는 제목 없는 인물 문서로 점선을 만들어 실패했고, 수정 후 통과했다. 같은 검사가 AI 대화·서버 검토가 쓰는 `povSettings`의 빈 값·공백·정확한 제목 일치를 확인한다. 로컬 개발 서버(미리보기 모드)·Chromium에서 제목 없는 설정을 만든 뒤 시점 인물이 빈 메모의 **AI 대화 → 보낼 자료**가 수정 전 **참고 1개**, 수정 후 **참고 0개**인 것을 확인했다.
- 화면: 공개 서재 **정렬** 라벨이 수정 전 선택 상자 위에 있었고 수정 후 같은 줄에 놓였다(보라 라이트·사이버 다크·카세트 다크 × 1280/360px, 가로 넘침 0). 사용자 속성 네 형식의 삭제 버튼 중심이 수정 전 입력칸·체크박스보다 12~14px 위, 수정 후 0px 차이였다(1280/360px, 세 테마). 측정용 임시 스크립트는 커밋하지 않았다.
- 같은 환경에서 집필실 홈(여섯 테마 × 1280/360px), 서재 순서 편집 창, 템플릿 저장 창, 폴더 전체 삭제 확인 창, 독서 설정의 새 글꼴/크기 입력을 직접 보고 가로 넘침·페이지 오류 0을 확인했다.
- 기능 조작(로컬 개발 서버·미리보기 모드·Chromium): 폴더 템플릿 저장(하위 항목 자동 포함·이름 없으면 저장 비활성) → 메모 섹션에 적용 → 사본이 열림, 폴더 전체 삭제 → 휴지통 1개 → 복원 시 문서만 원래 폴더의 상위 위치로 돌아옴(폴더 구조는 복원되지 않음, 문서화된 동작), 두 번째 작품 게시 → 서재 순서 자동 정렬·저장 → 공개 서재 작가 지정순 반영·독자 정렬 선택의 새로고침 유지, 빈 제목 문서의 탭·트리 **제목 없음** 표시를 확인했다.
- 디자인 보완 후 여섯 테마 × 1280/360px 24개 화면(서재 순서 편집·템플릿 저장)을 보고 대화상자 안 가로 넘침·페이지 오류 0을 확인했다.
- 로컬 타입 검사, 전체 Node 검사 177개·실패 0, 변경 파일 oxlint 0건, `pnpm docs:check`를 통과했다. `pnpm build`는 이 환경에서 Google Fonts 차단으로 실행하지 않았다. 실제 계정·운영 배포·서버 검토 API 호출은 확인하지 않았다.
- 폴더째 복원(사용자 요청): 새 단위 검사 세 개가 작품 폴더(하위 폴더·빈 폴더·문서의 하위 문서·AI 대화)와 노트 폴더의 삭제→한 번 복원 후 트리 구조·순서·본문이 삭제 전과 같음을, 영구 삭제로 빠진 문서의 하위가 위로 올라감을, `folder.nodes`가 빠진 항목이 폴더 하나로 모임을 확인한다. 운영 보호 SQL 검사(PGlite)에 현재 함수(20261007081500)와 템플릿 보호(20261007124540)를 더해 폴더 삭제·복원 저장이 통과함을 확인했다. 전체 Node 검사 180개·실패 0. 합성 Supabase 응답·로컬 개발 서버·Chromium(`tests/browser/folder-restore.mjs`): 집필실 폴더 메뉴 **폴더 전체 삭제** → 문구 확인 → 휴지통 한 줄(여섯 테마 × 1280/360px, 가로 넘침 0) → **복원** → 서버 사본의 트리가 삭제 전과 같고 트리에 세 폴더가 보임, 페이지 오류 0. 노트 폴더의 브라우저 조작과 실제 계정·운영은 확인하지 않았다.

## 2026-10-08 — 서재 순서 편집·자동 정렬

- 기준 main `c80b7a229b22be257dbd6c0ee6af96dd644401d5`를 fetch하고 별도 브랜치에서 작업했다. 작가 지정순 저장·편집창 자동 네 기준·수동 조정·독자 다섯 기준·첫 게시/재게시 자리를 구현했다. [사용법](docs/library-order.md)·[데이터 경계](docs/data-model.md#서재-순서-메타데이터).
- 전체 Node 검사 176개·실패 0을 확인했다. 추가 세 항목은 자연 숫자 제목·동률·손상 보기 설정, 미리보기의 불변성/철회 자리, 실제 SQL·기존 publish_work·RLS/역할로 작가 조회/저장·타인/중복/구판본/직접 UPDATE/익명 호출 거절·본문 미반환·원문/게시일 보존·첫 게시 추가·재게시 유지를 검사한다.
- 운영 Supabase의 임시 테이블/함수에서 같은 잠금·검증·재게시/첫 게시 동작을 확인하고 롤백했다. 운영 SQL은 앱보다 먼저 적용했다. 트리거 설치·기존 순위 유효성·빈 search_path·트리거 SECURITY INVOKER/직접 실행 없음·두 RPC SECURITY DEFINER/anon 실행 없음/authenticated 실행 허용을 확인했다. 보안 진단에서 의도된 인증 RPC 두 개의 경고만 추가됐고 내부 허용 작가/owner 검사와 명시적 권한을 검토했다. 기존 RLS 정보 2개·비밀번호 보호 경고 1개는 그대로다. 기존 본문·게시일·판본 ID를 바꾸지 않고 기존 공개 순서로 메타데이터를 채웠다.
- 로컬 최적화 프로덕션 Chromium·합성 IndexedDB에서 네 자동 정렬→수동 이동→되돌리기→저장, 기본 작가순, 독자 정렬/새로고침 기억/작업 공간 불변, 실제 재게시 후 자리 유지를 확인했다. 첫 검사에서 Esc 후 홈 호출 버튼으로 초점이 돌아오지 않아 명시적 초점 복귀를 추가하고 같은 조작을 다시 확인했다. 공개 정렬·홈·편집창의 여섯 테마 × 1280/360px 36개 화면은 가로/내부 넘침·페이지 오류 0이며 데스크톱·모바일 화면을 직접 봤다. 게시 작품 0/1개·새 첫 게시의 끝 추가도 확인했다. 공백 없는 제목 300자는 최초 360px 행 폭 280px/스크롤 폭 2,670px로 넘쳐 말줄임을 추가했다. 말줄임 후 같은 360px 행은 폭/스크롤 폭 모두 280px이며 긴 제목의 여섯 테마 × 1280/360px 12개 화면도 넘침/페이지 오류 0이었다. 최종 타입·관련 SQL/정렬 3개 검사·프로덕션 빌드·Anti Slop(177개 파일/19개 규칙/진단 0)·문서(42개/722개 내부 링크)·diff 공백 검사를 확인했다. 마지막 브라우저 재검사에서는 로컬 환경 변수를 포함해 빌드한 기기 미리보기를 사용했다. 증거는 Git 제외 `test-results/library-order/`에 보관한다.
- 실제 작가 계정으로 운영 순서 저장, 동시 트랜잭션/다중 기기, 다른 브라우저·실제 터치는 미확인이다. 실제 원고·작가 지정 순서 변경과 유료 AI 호출은 0이다. 운영 SQL의 초기 순위 메타데이터 생성과 사용자 지정 순서 편집은 구분한다. PR/main CI·앱 운영 배포는 후속 기록으로 구분한다.


- 후속 운영 확인: [PR #36](https://github.com/inf1si/Kosmos/pull/36)을 main `ffaf721dcaf2bf575ab6c5f83ae99d65bd124a2c`로 병합했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/37645364782)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/37645709186)가 176개 검사·타입·빌드·문서·실제 age 왕복·Anti Slop 0건을 통과했다. 기능 커밋 후 문서 42개·722개 내부 링크와 변경 경로 갱신 규칙도 통과했다. Vercel 미리보기 READY(`dpl_6Qw86Qe6BPcLJq5FwRerPd9udi1W`)·운영 READY(`dpl_4faQfEj5BxsHPoHyErQSvoyvjVpJ`), 정확한 기능 main SHA와 `kosmos-ashy.vercel.app` 별칭을 확인했다.
- 운영 익명 API는 활성 작품 순위 3개 SELECT를 허용하고 두 작가 RPC는 모두 `42501`로 거절했다. 첫 직접 Node 요청은 실행 환경의 네트워크 프록시를 사용하지 않아 연결 실패했으며 프록시를 사용한 재검사에서 위 결과를 얻었다. 실제 순서 변경은 하지 않았다. 운영 Chromium은 공개 작품 3개의 다섯 기준 정렬·브라우저 선택 새로고침 보존·작가 지정순 복귀·여섯 테마 × 1280/360px 12개 화면·읽기 링크·익명 집필실 로그인 진입을 확인했다. 가로/내부 넘침·페이지 오류 0, 데스크톱·모바일 화면을 직접 봤다. 운영 측정은 공개 판본의 정확한 게시 시각을 기준으로 하고 선택 변경의 실제 렌더 결과를 기다려 비교했다. 실제 작가 계정의 순서 저장은 위 SQL/로컬 합성 검증과 구분해 미확인으로 둔다. 열린 집필실/서재는 새로고침한다.

## 2026-10-07 — 서재 미리보기 글자 크기·표시량

- 기준 main `2fb86eee5a418f833c2195d00b673b03f51dc84b`를 fetch하고 별도 브랜치에서 작업했다. 변경 전 최적화 프로덕션 Chromium의 여섯 테마 × 1280/360px 12개 화면에서 데스크톱 20px/3줄/120px·모바일 18px/3줄/108px를 확인했다.
- 미리보기만 공통 16px·줄간격 1.9·최대 4줄로 바꿨다. 본문 추출·짧은 글·말줄임·공백 없는 글 줄바꿈 계약을 유지한다. 데이터·게시 판본·작품 순서를 바꾸지 않는다. 실제 서재 쿼리의 published_at 내림차순과 수동 정렬 기능 부재도 확인해 사용 안내에 적었다.
- 로컬 타입·프로덕션 빌드·문서·diff 공백 검사, Anti Slop 174개 파일·19개 규칙 진단 0을 확인했다. CSS 표시 변경이므로 새 Node 테스트는 추가하지 않았다.
- 변경 후 합성 IndexedDB 최적화 프로덕션 Chromium의 여섯 테마 × 1280/360px 12개 화면에서 16px·line-clamp 4·긴 문단 높이 121.56px·가로 넘침/페이지 오류 0을 확인했다. 같은 합성 문단의 브라우저 문자 범위 측정은 보라 라이트에서 데스크톱 46→79, 모바일 64→97로 늘었다. 빈 문단 뒤 짧은 문단은 한 줄/30.39px, 공백 없는 긴 글은 네 줄로 제한되며 첫 문단 추출·문단 내 줄바꿈·다음 문단 제외와 실제 작품 읽기 링크가 유지됐다. 데스크톱 전/후와 모바일 사이버 다크 화면을 직접 봤다. Git 제외 `test-results/library-density/`에 증거를 보관한다. 실제 원고 변경·유료 AI 호출은 0이다. 다른 브라우저·터치는 미확인이고 PR/main CI·운영 검증은 후속 기록으로 구분한다. [독서 안내](docs/user-guide.md#8-독서와-공개-설정집)·[디자인](docs/design-guide.md#5-글꼴과-글자-크기).

- 후속 운영 확인: [PR #35](https://github.com/inf1si/Kosmos/pull/35)을 main `1f0104933cdd1fcf96d76c5bc6bd8d3828409eba`로 병합했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/37638901987)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/37639170223)가 통과했다(173개 기존 검사·빌드·타입·문서·실제 age 왕복·Anti Slop 0건). 기능 커밋 뒤 문서 41개·696개 내부 링크와 변경 경로 갱신 규칙도 확인했다. 미리보기 READY(`dpl_9LCQC8V2ihtH4opBNmgakNpuNwv1`)·운영 READY(`dpl_BsnnzJT3dsXHyAHwDdCfX1x9UQcK`), 정확한 main SHA와 `kosmos-ashy.vercel.app` 별칭을 확인했다. 운영 서재 작품 3개의 여섯 테마 × 1280/360px에서 16px·4줄 제한·약 122px 이하·가로 넘침/페이지 오류 0, 실제 작품 읽기 링크를 확인했다. 운영 원고·게시 순서는 변경하지 않았다. 새 크기는 열린 서재를 새로고침하면 적용된다.

## 2026-10-07 — 섹션·사용자 속성·문서 템플릿·빈 제목

- 기준 main `053e3ecec8de7aec71fa3bbe2dd712c8a5da5c09`를 fetch하고 새 브랜치에서 작업했다. 기존 집필실·노트 구조와 원고/설정/메모 종류를 유지하며 표시 명칭을 섹션으로 바꿨다. 새 필드는 버전 1 작업 공간의 선택 항목이고 속성·템플릿은 공개 판본에 포함하지 않는다.
- 타입·프로덕션 빌드와 173개 Node 검사(신규 템플릿 검사 5개 포함)가 통과했다. 신규 검사는 폴더/하위 항목의 겹친 선택·단일/복수 문서·다른 작품에 적용·ID/첨부/내부 링크 복제·원본 삭제 후 템플릿 독립성·제목/속성 MD/HTML 왕복·노트 이미지/체크리스트·사본/폴더 작품화의 속성·백업 실제 첨부 바이트·이전 필드 누락/명시적 삭제·PGlite SQL을 확인한다. Anti Slop 174개 파일 진단 0, diff 공백 검사 통과. 문서 검사는 기능 커밋 뒤 변경 경로까지 다시 확인한다.
- 로컬 최적화 프로덕션 빌드·합성 IndexedDB Chromium에서 실제 조작 12개를 검증했다. 제목 비우기/탭 표시·숫자 0을 포함한 네 속성 형식 추가/편집/삭제·중복 이름 차단·Popover Esc 초점 복귀·폴더 템플릿 저장/적용·겹친 선택 제외·복수/단일 문서 템플릿·템플릿 삭제 후 생성 문서 유지·섹션 만들기/빈 제목 생성·노트 이미지의 새 첨부와 실제 표시·내부 연결·새로고침 유지가 통과했다. 집필실/노트 속성·속성 추가·템플릿 사용·템플릿 저장의 여섯 테마 × 1280/360px 96개 화면에서 가로 넘침과 내부 넘침 0, 페이지 오류 0이다. 데스크톱/모바일 화면을 직접 확인했고 증거는 Git 제외 `test-results/templates/`에 보관했다.
- 추가 프로덕션 브라우저 검사에서는 다른 작품의 메뉴에서 템플릿을 선택해 생성하고 메모의 속성·내부 연결·원본 유지·빈 제목 통계·Enter의 본문 초점·새로고침 보존을 확인했다. 200자 공백 없는 템플릿 이름의 삭제 확인은 360px에서 폭 332px·가로/내부 넘침 0이었다. 추가 네 흐름도 페이지 오류 0이다.
- 운영 Supabase에 보호 SQL을 먼저 적용했다. 사용자 원고 행을 읽거나 바꾸지 않고 임시 테이블의 실제 트리거로 templates 누락·같은 ID의 속성 누락 거절/명시적 빈 배열 허용을 확인한 뒤 롤백했다. SECURITY INVOKER·빈 search_path·anon/authenticated 실행 권한 없음·트리거 설치를 확인했다. 적용 전/후 보안 진단 수는 같았다(기존 RLS 정책 없는 테이블 정보 2개·기존 인증 RPC 경고 5개·유출 비밀번호 보호 경고 1개). 스키마 데이터·RLS·Auth·Storage 정책 변경은 없다.
- 실제 작가 로그인 저장·다중 기기/다른 브라우저·실제 터치는 미확인이다. 실제 원고 변경·유료 AI 호출은 0이다. PR/main CI·운영 배포 확인은 아래 후속 기록으로 구분한다. [사용법](docs/workspace-templates.md)·[저장](docs/synchronization.md#사용자-속성템플릿-동기화)·[백업](docs/backup-restore.md#사용자-속성템플릿-백업).

- 후속 운영 확인: [PR #34](https://github.com/inf1si/Kosmos/pull/34)을 main `f1bda47dd1b8f0c9038228a45f8bd978ad4a6a15`로 병합했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/37626826234)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/37627075091)가 타입·173개 검사·빌드·문서·실제 age 왕복·Anti Slop 0건을 통과했다. 기능 커밋 뒤 로컬 문서 검사도 41개·690개 내부 링크와 변경 경로 갱신 규칙을 통과했다. Vercel 미리보기 READY(`dpl_8Zcvmnm8Y6Thh9521wnFkiJ8Buoq`)·운영 READY(`dpl_ciVpA38NjwFPv5EA7my1t8PQXmq3`), 정확한 main SHA·`kosmos-ashy.vercel.app` 별칭을 확인했다. 운영 URL 익명 Chromium의 1280/360px 로그인 화면은 HTTP 200·비밀번호/Google 로그인 진입점 표시·가로 넘침/페이지 오류 0이다. 실제 계정의 새 기능 저장은 로컬 합성 검증과 구분해 미확인으로 둔다. 배포 전에 열린 집필실 탭은 새로고침한다.

## 2026-10-07 — 마지막 문서 개별 휴지통 이동

- 기준 main `27e45975577c86b7f11ff2242d33a0c22e22fb2a`. fetch 후 새 브랜치를 만들었다. 폴더 전체 삭제와 달리 개별 문서 이동은 UI와 삭제 함수가 작품의 마지막 문서를 막고 있었다. 로컬 프로덕션·합성 IndexedDB에서 작품/폴더에 원고 1개인 메뉴의 `aria-disabled=true`·**마지막 문서는 유지해야 합니다**를 확인했다.
- 기존 문서 삭제·휴지통 검사 두 항목의 마지막 문서 기대값을 **빈 원고 생성·원본 보관·복원 시 새 원고 유지**로 바꿨다. 수정 전에는 두 항목이 최소 1개 제한 오류로 실패했고 수정 뒤 관련 14개 검사(PGlite 기존 보호 SQL 포함)가 통과했다. 소스는 원래 폴더/하위 항목을 유지하며 새 원고를 대분류 최상위에 둔다. 저장 후 선택할 문서 ID도 실제 변경 결과에서 받아 기존 화면의 빈 배열 참조를 제거했다. 스키마·SQL·공개 판본·백업 형식은 바꾸지 않았다.
- 로컬 타입·프로덕션 빌드·문서(40개·664개 내부 링크)·diff 공백 검사와 Anti Slop(169개 파일·19개 규칙·진단 0) 통과. 합성 Chromium 151에서 **마지막 문서 이동 → 빈 원고 속성/본문 입력 → 원본 복원 → 다시 개별 삭제 → 새로고침**을 조작했다. 메뉴 활성, 폴더 유지/문서 0개, 폴더 밖 빈 원고 1개·빈 발행 구분·새 ID/열린 탭 전환, 원본의 본문·기존 부·AI 질문/답변 2개·첨부 ID 복원과 그 사이 새 원고에 쓴 내용 보존을 확인했다. 폴더에 문서 1개·작품에는 2개인 경우는 나머지 문서를 유지하고 추가 빈 원고를 만들지 않았다. 공유 메뉴의 마지막 개인 노트도 이동 후 노트 0개·휴지통 노트 1개였다.
- 실제 테마/밝기 버튼의 여섯 조합 × 1280/360px 12개 메뉴에서 활성 동작·화면 경계·가로 넘침 0을 확인하고 데스크톱 보라/모바일 사이버 화면을 직접 봤다. 페이지 오류 0. 화면·측정은 Git 제외 `test-results/last-document/`에 보관한다. 실제 계정 원고의 삭제·클라우드 저장·첨부 다운로드·실제 터치·다른 브라우저는 미확인이다. PR/main CI·운영 확인은 로컬 결과와 구분한다.

- 후속 운영 확인: [PR #33](https://github.com/inf1si/Kosmos/pull/33)을 main `18e3b23f741d2ccac5b630151d97761602852d78`로 병합했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/37620683229)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/37620999524) 성공(main 기존 검사 168개·실패 0). Vercel `dpl_52heJ8bPhgWVb7xMcYDtFSK5Pccm`의 production READY·정확한 SHA·`kosmos-ashy.vercel.app` 별칭을 확인했다. 별도 익명 Chromium의 운영 집필실은 HTTP 200·Google/이메일 로그인 화면·페이지 오류 0이었다. 실제 계정 원고 삭제·클라우드 저장은 실행하지 않았으며 삭제·복원 조작은 위 합성 로컬 프로덕션 범위다.

## 2026-10-07 — 새 작품 기본값과 폴더 전체 삭제

- 기준 main `e45256aeef927ab88a7ec98762419fb8504d5c0b`. 시작 전과 공개 준비 중 fetch해 같은 SHA임을 확인했다. 새 빈 작품은 명시적인 **본문** 폴더를 저장하고 새 문서의 `chapter`는 빈 값이다. 부모의 부를 자동 상속하지 않으며 플롯보드의 일반 추가도 같은 기본값으로 바꿨다. 특정 부에 추가하는 명시적 동작은 유지한다. 기존 원고/가져오기/공개 판본·SQL·데이터 형식은 변경하지 않는다.
- 로컬 프로덕션 빌드·타입·문서 검사(40개 문서·659개 내부 링크)·diff 공백 검사 통과. Anti Slop 169개 파일·19개 규칙·진단 0. 단위 테스트를 새로 만들거나 로컬에서 실행하지 않았다. CI·main·운영 확인은 로컬 결과와 구분한다.
- Supabase 클라이언트 설정을 비운 로컬 프로덕션 서버·합성 IndexedDB·Chromium 151에서 실제 **새 작품 → 첫 장면 속성 → 부모의 부 변경 → 하위 문서 추가 → 플롯보드 일반 장면 추가 → 특정 부에 추가 → 새로고침**을 조작했다. 기본 폴더 **본문**, 새 원고의 빈 발행 구분, 부모/현재 폴더 위치 유지, 명시적 부 지정과 저장 유지를 확인했다. 점검 도구의 실제 레이블 선택자를 바로잡은 뒤 전체 흐름을 다시 확인했다.
- 문서 3개(부모/자식·설정 문서)와 중첩/빈 폴더가 있는 합성 폴더에서 **취소 → 삭제 → 휴지통 개별 복원 → 새로고침**을 조작했다. 모든 하위 노드 제거·나머지 문서 유지, 열린 탭/분할 창 정리, 뒤로는 홈·앞으로는 남은 원고, 원문/기존 부/첨부 ID/AI 질문·답변 2개 보존과 복원을 확인했다. 필터로 1개만 보이는 노트 폴더도 전체 2개를 휴지통에 보관하며 태그·작품 연결·AI·첨부 ID를 유지하고 마지막 노트 삭제·복원을 확인했다. 작품의 마지막 문서까지 삭제하면 빈 **새 장면** 1개를 남기고 새로고침 후 유지했다.
- 필수 복구 지점 저장 실패를 합성 IndexedDB로 재현했다. 오류가 확인창 안에 표시되고 폴더·문서 2개·휴지통 0개가 그대로였다. 실패를 해제한 재시도 후 **백업과 복구 → 폴더 전체 삭제 전 → 선택한 원고 복원**으로 원래 문서 2개·폴더/부모 구조 5개 노드·휴지통 0개를 복원했다. 하위 폴더만 있는 폴더의 전체 삭제·Esc 취소/원래 메뉴 초점 복귀·새로고침 유지도 확인했다.
- 실제 테마/밝기 버튼으로 여섯 조합 × 1280/360px 삭제 확인창 12개 화면을 확인했다. 창·버튼은 화면 안에 있고 가로 넘침·페이지 오류 0. 데스크톱 보라·모바일 카세트/사이버 화면을 직접 봤다. 측정과 화면은 Git 제외 `test-results/work-folders/`에 보관한다. 실제 계정의 클라우드 저장·실제 첨부 파일 다운로드·다른 브라우저·터치 기기는 미확인이며 실제 원고 삭제·유료 AI 호출은 실행하지 않았다.
- 공개 준비 중 추가로 공백 없는 영문 폴더명 300자를 360px에서 확인해, 창 내부 폭 330px에 스크롤 폭 3,791px로 넘치는 문제를 발견했다. 질문의 이름을 앞 40자로 줄이고 공백 없는 글의 줄바꿈을 적용했다. 새 프로덕션 빌드·Anti Slop 진단 0을 확인하고 같은 긴 이름으로 여섯 테마 × 1280/360px 12개 화면을 다시 확인했다: 창 내부 폭과 스크롤 폭이 각각 518/330px로 같고 가로 넘침 0. 모바일 사이버 화면을 직접 봤다. 실제 폴더명은 300자로 유지된다.

- 후속 운영 확인: [PR #32](https://github.com/inf1si/Kosmos/pull/32)을 main `683e03480e6e458185c2ecaded47d5715bcd1119`로 병합했다. 최종 [PR CI](https://github.com/inf1si/Kosmos/actions/runs/37616841953)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/37617033165) 성공(main 기존 테스트 168개·실패 0). Vercel `dpl_4qZreHozBxsJg7TV3EbwehEyNkSC`의 production READY·정확한 SHA·`kosmos-ashy.vercel.app` 별칭을 확인했다. 별도 익명 Chromium에서 운영 `/studio` HTTP 200·로그인 화면·Google/이메일 로그인 입력·페이지 오류 0을 확인했다. 운영 실제 계정의 생성/삭제/클라우드 저장은 실행하지 않았으며 기능 조작의 증거는 위 로컬 프로덕션·합성 자료 범위다.

## 2026-10-07 — 서재 본문 미리보기 길이 제한

- 기준 main `5a3f860ebf760b1ad05a8b617c86b26ed9b640a3`. 작업 전 main을 fetch해 같은 SHA임을 확인했다. 서재 카드의 첫 문단이 너무 길다는 사용자 보고에 따라 표시 이름을 **본문 미리보기**, 범위를 첫 번째 비어 있지 않은 문단·최대 3줄로 정했다. 문단 안 줄바꿈은 공백으로 이어 표시하며 대사·말줄임표의 문장 경계를 추측하지 않는다. 원고·판본·저장 스키마·공개 권한은 변경하지 않았다.
- 수정 전 로컬 프로덕션 미리보기의 합성 725자 문단은 1280px에서 높이 1840px·46줄이었다. 이름은 **첫 문장**, 계산된 clamp는 none·overflow는 visible이고 문단 안 줄바꿈 뒤 내용은 누락됐다. 합성 IndexedDB만 사용했고 실제 계정·원고·게시를 바꾸지 않았다.
- 수정 후 로컬 프로덕션 빌드의 Chromium 151에서 실제 헤더의 테마/밝기 버튼을 눌러 여섯 조합 × 1280/360px 화면을 확인했다. 문단 안 줄바꿈 뒤 내용까지 741자를 유지하며 첫 문단 뒤 문단은 포함하지 않았다. 화면은 데스크톱 120px·모바일 108px로 모두 정확히 3줄이고 말줄임표를 직접 봤다. 가로 넘침·페이지 오류 0. 빈 문단 뒤 짧은 문단은 36px·1줄, 공백 없는 1080자는 108px·3줄·가로 넘침 없음, **작품 읽기** 링크로 본문이 열렸다. 원문 데이터는 잘라 저장하지 않는다. 화면과 측정은 Git 제외 `test-results/library-preview/`에 보관한다.
- 타입·프로덕션 빌드·문서 검사 통과. Anti Slop 169개 파일·19개 규칙·진단 0. 로컬 단위 테스트를 추가하거나 실행하지 않았다. CI·main·운영 배포는 이 로컬 결과와 구분한다. 다른 브라우저·실제 터치 기기는 확인하지 않았다.

- 후속 운영 확인: [PR #31](https://github.com/inf1si/Kosmos/pull/31)을 main `2f62d044fce07879802e917dfd64ba33d9507129`로 병합했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/37610510621)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/37610736295) 성공. Vercel `dpl_5rbYyyz2TCBfnvLFmsm4Xze6iWJ1`의 production READY·정확한 SHA·`kosmos-ashy.vercel.app` 별칭을 확인했다. 운영 서재의 공개 작품 2개에서 실제 헤더를 조작해 여섯 테마 × 1280/360px를 확인했다: 모두 **본문 미리보기**, 계산된 clamp 3·높이 최대 3줄, 가로 넘침·페이지 오류 0, **작품 읽기**로 본문 열림. 별도 익명 브라우저의 표시 설정만 바꾸고 로그인·원고 수정·게시·유료 AI는 실행하지 않았다. 측정에는 실제 본문을 기록하지 않는다.

## 2026-10-07 — 서재 읽기 글꼴·크기 확장

- 처음 기준 main `215f4d2`. 공개 준비 중 다시 fetch해 새 main `4413f6c`의 작품 게시 철회·휴지통·홈 메뉴 변경을 합쳤고, CHANGELOG의 두 변경 기록을 모두 유지했다. 읽기 화면은 집필실의 `manuscriptFonts`·`fontSizes`·크기 검증을 공유하며, 웹폰트 CSS/Next Font는 독서 경로에서 불러온다. 저장 모델·API·운영 원고는 변경하지 않았다.
- 새 [합성 독서 검사](tests/browser/reader-preferences.mjs)는 수정 전 글꼴 개수 2 ≠ 20으로 실패했다. 구현 중 개발 StrictMode의 설정 복원 전에 기본값을 저장하던 문제와 Esc 취소 후 미적용 입력이 다시 보이던 문제를 발견해, 복원 완료 뒤 저장하고 설정 창을 닫을 때 입력을 마지막 적용값으로 돌리도록 고쳤다.
- 기존 공개 헤더의 Google Fonts CSS와 앱 폰트가 같은 family로 등록돼 `document.fonts.check()`가 실제 표시와 다른 결과를 냈다. 본문의 평문 한·영·숫자 표본을 대상으로 Chromium `CSS.getPlatformFontsForNode`를 사용해 실제 표시한 글꼴을 검사한다. 기기 글꼴 4종은 CSS family를 검사하며 설치 여부는 기기에 따라 다르다.
- 최신 main 통합 후 타입·168개 Node 테스트·프로덕션 빌드·문서 검사 통과. Anti Slop 169개 파일·19개 규칙·진단 0. 합성 독서 검사에서 글꼴 20개·크기 목록 16개, 실제 웹폰트 family 16개·앱 폰트 응답 772회·폰트 실패 0, 기존 sans/serif·23/17px 복원, 22.5px 적용·잘못된 입력 복구·Esc 취소/초점 복귀·목차 연속 전환·새로고침 유지·집필실 설정 독립을 확인했다. 여섯 팔레트/밝기 × 1280/360px 12개 조합에서 본문 72px·설정 창 경계·입력칸 폭·가로 넘침을 검사하고 데스크톱·모바일 화면을 직접 봤다. 페이지 오류 0. [검증 요약](docs/evidence/reader-preferences-2026-10-07.json)에 보관한다.
- 아래 결과는 합성 IndexedDB와 클라우드 설정을 비운 로컬 프로덕션 빌드에 대한 검사다. 실제 계정·원고 수정, 게시, 유료 AI는 실행하지 않았다. 브랜치 CI·main 병합·운영 배포는 로컬 결과와 별도로 확인한다.

- 후속 운영 확인: [PR #30](https://github.com/inf1si/Kosmos/pull/30)을 main `5a3f860ebf760b1ad05a8b617c86b26ed9b640a3`로 병합했다. [PR CI](https://github.com/inf1si/Kosmos/actions/runs/37603021136)·[main CI](https://github.com/inf1si/Kosmos/actions/runs/37603205608) 성공. Vercel `dpl_HB5PAe1ySQV4pB92uUp3tgZtzQpE`의 production READY·정확한 SHA·운영 별칭을 확인했다. 운영 공개 독서 화면에서 글꼴 20종·프리텐다드 선택, 22.5px 입력·새로고침 유지, 360px에서 72px 적용·설정 창 경계·가로 넘침 없음·페이지 오류 0을 확인했다. 별도 브라우저의 독자 설정만 바꿨으며 실제 계정·원고·게시·유료 AI는 실행하지 않았다.

## 2026-10-07 — 작품 게시 철회·휴지통 이동·작품 카드 우클릭 메뉴

- 기준 main `215f4d2`(작업 시작 때 fetch). 작품 휴지통 항목(`trash[].type='work'`), `withdrawPublication`, `unpublish_work` RPC 호출, 작품 카드 우클릭 메뉴·작품 정보 창·확인창을 추가했다. 새 [마이그레이션](supabase/migrations/20261007081500_work_trash_unpublish.sql)은 PR에만 넣었고 **운영 DB에는 적용하지 않았다**. 운영 계정·실제 원고는 건드리지 않았다.
- 타입·`pnpm lint`(오류 0)·168개 Node 테스트 통과. 새 [단위 검사](tests/work-actions.test.ts) 6개: 작품 이동이 원본을 바꾸지 않고 노트 연결을 떼었다가 복원 시 같은 자리·연결로 되돌림, 휴지통 사본의 게시 연결 null·판본 기록 유지, 마지막 작품·없는 작품 거절, 휴지통 작품의 문서는 작품 복원 후에만 복원, 영구 삭제의 작품 소속 첨부 정리, 이전 백업에서 휴지통 작품·첨부 보존, ZIP 왕복과 문서별 읽기 사본. PGlite에서 기존 보호 SQL은 작품 항목을 거절하고 새 마이그레이션 후 저장·복원·영구 삭제가 통과하며 첨부 누락·ID 불일치·빈 문서·노트 ID 손상·활성 작품과 중복을 거절함을 확인했다. `unpublish_work`는 작가가 아니면 거절하고 본인 판본만 1개 비활성화한 뒤 두 번째는 0을 반환하며 다른 작가 판본은 그대로였다.
- 로컬 개발 서버의 [합성 Chromium 검사](tests/browser/work-actions.mjs) 통과(seed 작품 2개, 첫 작품 게시 중): 게시 중 카드 표시, 우클릭 메뉴 항목(게시 중일 때만 게시 철회), Esc 닫기, 키보드 Shift+F10 → Home → Enter로 열기. 다른 작품의 작품 정보 편집(형식·부제 저장, 열린 작품은 그대로). 게시 철회 취소는 요청 0, 실행은 `unpublish_work` 1회·`activePublicationId` null·판본 기록 유지·작품 정보 안 결과 문구. 서버에 함수가 없으면(PGRST202) 확인창에 데이터베이스 업데이트 안내, 저장 0·작품 수 그대로. 열린 작품을 홈에서 휴지통으로 옮기면 철회 호출 후 카드 1개·남은 작품 선택, 마지막 작품 메뉴 비활성·이유 표시, 새로고침 후 유지, 휴지통 행 **작품 · 문서 7개** → 복원 시 원래 순서·게시 안 됨. 편집 화면에서 사이드바 작품 정보 → 휴지통으로 이동 시 남은 작품 편집 화면 유지 → 복원. 저장 6회·철회 호출 3회·페이지 오류 0.
- 여섯 팔레트/밝기 × 1280/360px에서 메뉴·작품 정보·겹친 확인창이 화면 안에 있고 가로 넘침이 없음을 검사하고 스크린샷을 직접 봤다. 처음 실행에서 360px 가운데를 우클릭한 메뉴가 오른쪽으로 12px 넘쳐(Radix 우클릭 메뉴는 좌우로만 뒤집힘, 최소 폭 190px) 700px 이하 내용 폭으로 고쳤다. 다른 대화상자 위의 확인창이 아래 대화상자를 흐리게 덮지 않던 기존 겹침(휴지통 비우기 확인 포함)을 공용 CSS로 고쳤고 [휴지통 창 검사](tests/browser/trash-dialog-layout.mjs) 24개 화면에서 확인했다.
- 기존 브라우저 검사 재실행 통과: 휴지통 창, [집필실 홈](tests/browser/studio-home.mjs), [저장 복구](tests/browser/sync-recovery.mjs) 6개 시나리오, [내 스킬](tests/browser/ai-skills.mjs), [가져오기·내보내기 창](tests/browser/interchange-dialog.mjs), [설정](tests/browser/app-settings.mjs) 84개 화면(설정 검사는 첫 실행이 출력 없이 실패한 뒤 두 번 연속 통과). 휴지통 창 검사는 개발 표시 아이콘이 클릭을 가로채 `devIndicators:false`를 임시로 넣고 실행했다(커밋 안 함).
- PR #29 CI(verify)와 Vercel 미리보기 운영 빌드가 성공했다. 사용자 보고(2026-10-07 08:32 UTC): 운영 Supabase SQL Editor에서 마이그레이션을 실행했고, 확인 쿼리 결과가 `unpublish_work` 있음 true·작품 항목 보호 함수 true·anon 실행 권한 false였다. 이 작업 환경은 네트워크 정책으로 Supabase에 접속하지 못해 직접 확인하지 않았다.
- 미확인: 운영 배포 후 실제 계정의 `unpublish_work` 호출과 공개 서재 반영, 실제 작품 휴지통 이동 저장, 실제 터치 길게 누르기. 이 마이그레이션 전 앱이 열린 탭은 작품 항목이 있는 작업 공간을 읽지 못하므로 새로고침한다.

## 2026-10-07 — 가져오기 회귀와 Anti Slop 정리

- 기준 main `87fca9e64975c4ef55418ee6c1fdc95d26373c50`. 작업 전과 공개 준비 중 origin/main을 fetch해 같은 SHA임을 확인했다. Karpathy Guidelines·Verification Before Completion·Supabase·React 검토·전체 흐름 검증 지침을 적용했다. SQL·운영 계정·실제 원고·제공자 키는 변경하지 않았다.
- 새 [가져오기 회귀 검사](tests/import-regressions.test.ts) 세 개는 수정 전 모두 실패했다. 수정 후 기존 형식 검사와 함께 14개가 통과했다. DOCX 세로 병합으로 덮인 행을 유지하고 실제 Tiptap TableMap의 3행·1열·문제 없음과 마지막 셀 위치를 확인한다. 저장 모델은 병합으로 덮이지 않은 빈 행을 거절한다. 유일한 `Characters` 하위 폴더 유지, ZIP 루트 스크리브너와 별도 Markdown을 함께 가져오기·내부 메타 파일과 휴지통 제외도 확인한다.
- Anti Slop 기준 3,820건(간격 3,596건·나머지 224건)을 정리했다. 전체 165개 파일·19개 규칙·진단 0, 종료 코드 0이다. 기존 파일 중 92개는 AST 비교로 간격만 바뀌었고, 65개는 타입·입력 경계·DOM 확인 등 코드가 바뀌었다. 플러그인·Oxlint/SDK 1.86.0·규칙·제외 범위는 그대로다. CI의 advisory를 제거했으며 JSON 결과물과 실제 규칙 로딩 확인은 유지한다.
- JSON 응답은 유효한 JSON 값으로, ZIP 내부 메타데이터·백업 manifest·Supabase 저장 응답·Google 인증 복귀는 해당 스키마로 확인한다. `1e400` 같은 비유한 JSON 숫자도 SyntaxError로 거절하는 검사를 추가했다. Markdown-it 15 자체 타입과 로컬 각주 플러그인 선언을 사용하며 런타임 패키지는 바꾸지 않았다.
- 로컬 타입 검사·162개 Node 테스트·프로덕션 빌드가 통과했다. Google Fonts는 환경의 공식 프록시를 사용해 실제로 받았다. 로컬 브라우저는 이 프로덕션 빌드를 대상으로 시스템 Chromium 151과 Playwright를 사용했다. 최초 실행은 Playwright 기본 브라우저 경로가 없어 시작 전에 실패했고, 설치된 `/usr/bin/chromium`을 지정해 실행했다.
- [노트 가져오기](tests/browser/note-import-formats.mjs): 실제 폴더·파일 선택, 합성 Obsidian 폴더의 경로·링크·이미지, 세 가지 회귀의 저장·새로고침과 병합 표의 실제 셀 좌표·너비가 통과했다. 노트 9개·저장 4회·페이지 오류 0이다. [설정](tests/browser/app-settings.mjs) 84개 화면, [집필실 홈](tests/browser/studio-home.mjs) 12개 화면, [글자 수·각주](tests/browser/count-and-footnote.mjs) 12개 화면, [문서 교환 창](tests/browser/interchange-dialog.mjs) 12개 조합, [저장 복구](tests/browser/sync-recovery.mjs) 여섯 시나리오도 통과했다. 합성 Supabase 응답과 합성 AI 응답만 사용했다.
- AI 스킬 검사는 타입 단언을 없애던 변경에서 기본 기능 → 사용자 스킬로 되돌릴 때 요청문이 비워지는 회귀를 발견했다. 사용자 스킬 목록도 확인하도록 고쳤다. 재빌드 후 [집필실 입력 명령](tests/browser/studio-inline-commands.mjs)(합성 AI 7회·저장 9회), [노트 입력 명령](tests/browser/note-inline-commands.mjs)(합성 AI 4회·저장 7회), [내 스킬](tests/browser/ai-skills.mjs)(합성 AI 3회·저장 10회)가 모두 통과했다. 양쪽 편집기의 대상 범위·답변 적용·실행 취소·초점·연속 기능·새로고침을 확인하며, 각각 12개 테마/폭 조합과 스킬 메뉴·우클릭·질문·관리 화면을 검사했다. 수정 후 162개 Node 테스트도 다시 통과했다.
- 여섯 팔레트/밝기 × 1280/360px에서 화면 경계·가로 넘침을 검사하고 가져오기·설정·홈의 모바일 화면을 직접 확인했다. [검증 요약](docs/evidence/import-anti-slop-2026-10-07.json)에 명령과 합성 브라우저 결과를 보관한다. 화면·실행 로그는 `test-results/import-anti-slop/`에 저장하며 Git에는 넣지 않는다.
- 후속 운영 확인: PR #28을 main `215f4d2705a656f5bb899c2a8f17fc8602e8eec8`로 병합했다. [main CI](https://github.com/inf1si/Kosmos/actions/runs/37587439700) 성공, Vercel `dpl_8itR3VGqAFipSKUGWuPhJjiHr11p`의 READY·production·정확한 SHA·`kosmos-ashy.vercel.app` 별칭을 확인했다. 실제 Google OAuth·실제 클라우드 저장/외부 백업·유료 AI·외부 앱이 저장한 전체 문서 호환성은 이 검사에 포함하지 않는다. 기존 [형식 시험 파일](tests/fixtures/note-import/README.md)의 제한도 유지한다.


## 2026-10-06 — 집필실 홈

- 기준 main `40e424e`. 집필실 첫 화면(집필실 홈), 작품별 마지막 문서 기억(`kosmos-studio-position`), 설정 **집필실 첫 화면**을 추가했다. 서버 API·SQL·작업 공간 스키마는 바꾸지 않았다.
- 타입·158개 Node 테스트 통과. 새 [단위 검사](tests/studio-position.test.ts)는 깨진 위치 값의 항목별 복구, 기억한 문서 → 첫 장면 → 첫 문서 순서, 모든 작품의 최근 수정 정렬을 확인한다. [설정 저장값 검사](tests/app-preferences.test.ts)에 `studioStart`(기본 home, 잘못된 값은 home)를 더했다.
- 로컬 개발 서버의 [합성 Chromium 검사](tests/browser/studio-home.mjs) 통과(작품 3개): 처음 들어가면 편집기 없이 홈 탭·사이드바 **집필실 홈** 선택, 전체 개수 줄, 작품 카드 3개와 열린 작품 표시, 이어 쓰기 = 첫 장면, 최근 수정 첫 카드 = 가장 최근에 고친 문서. 다른 작품 카드 → 그 작품 첫 장면·사이드바 작품 전환·홈 탭 유지, **뒤로** → 홈. 최근 수정의 다른 작품 설정 문서 → 그 작품으로 전환해 열림·위치 저장값 확인, 새로고침 후 이어 쓰기가 그 문서. 작품 메뉴로 작품을 오가면 각 작품의 마지막 문서가 열림. 설정에서 **마지막 문서** → 새로고침 시 홈 없이 그 문서, 사이드바로 홈 복귀, 다시 **집필실 홈**. 공개 홈의 **집필실** 링크로 홈 도착. 여섯 테마 × 1280/360px 12개 화면 가로 넘침 없음, 화면을 직접 봤다. 페이지 오류 0·저장 요청 0.
- 기존 브라우저 검사 13개는 새 기본값 대신 편집기에서 시작하도록 `studioStart:'last'`를 미리 넣고 모두 다시 통과했다: 내 스킬, 설정(도구 구역 저장값에 `studioStart` 포함), 글자 수·각주, 가져오기·내보내기 창, 원고 글꼴, 노트 아이디어, 노트 가져오기, 노트·집필실 입력 명령, 노트 메타 초점, 빠른 메모, 저장 복구, 휴지통 배치. 원고 글꼴 검사는 첫 실행 때 작업 중 코드를 잠시 바꾼 사이 편집기 대기 시간이 넘어 실패했고, 그대로 다시 실행해 통과했다.
- 360px에서 탭 줄 오른쪽 버튼이 많아 홈 탭 이름이 아이콘과 첫 글자만 보인다. 문서 탭도 같은 기존 배치다. 플롯보드와 같이 360px에서는 `board-bar` 개수 줄을 숨긴다.
- `pnpm lint`(advisory)는 새 파일에서도 주변 형식을 따른 `require-readable-spacing` 위반을 보고한다. 운영 빌드(로컬은 Google Fonts 차단)·CI·배포·실제 계정은 미확인이다.

## 2026-10-05 — 문서 가져오기 · 내보내기 창

- 기준 main `0ffe293`. 사용자 보고(창의 지원 범위 미갱신, 내보내기 체크박스 깨짐)를 개발 서버 합성 Chromium에서 재현했다. 내보내기 행의 체크박스가 772px로 늘어나 제목 폭 0·행 높이 84~181px였고, 공용 `label{flex-direction:column}`과 대화상자 입력 폭 규칙이 원인이었다.
- 새 [창 회귀 검사](tests/browser/interchange-dialog.mjs)는 수정 전 같은 단언으로 실패하고 수정 후 통과했다: 여섯 테마 × 1280/360px 12조합에서 체크박스·제목·종류 한 줄, 제목 80px 이상·행 60px 이하, 안내문 간격 8px 이상, 폴더 선택으로 Markdown·docx 2개·첨부 1개 미리보기와 기본 작품 제목, 선택 칸 배치, 가로 넘침 없음, 페이지 오류 0.
- [노트 폴더 가져오기 검사](tests/browser/note-import-formats.mjs)(공용 클래스 이름 변경)·타입·155개 Node 테스트 통과. 운영 빌드·CI·배포는 아래 PR 기록을 따른다.

## 2026-10-05 — 통합 설정 창

- 기준 main `f5495c3`. 설정 창, 기기 설정 저장(`kosmos-app-preferences`), 원고 표시 CSS 변수, 플롯보드·문서 그래프·AI 대화·자동 복구 지점의 기본값 연결, 밝기 기기 설정 복귀를 추가했다. 서버 API·SQL·작업 공간 스키마는 바꾸지 않았다.
- 타입·144개 Node 테스트 통과. 새 단위 검사는 저장값 없음/깨진 JSON이 이전 고정값과 같은 기본값이 되는지, 허용 값만 받고 잘못된 항목은 그 항목만 되돌리는지, CSS 변수 변환을 확인한다.
- 로컬 개발 서버의 [합성 Chromium 검사](tests/browser/app-settings.mjs) 통과: 기본 상태의 원고 계산 스타일이 이전과 같음(줄 높이 36px·18px·폭 680px·들여쓰기 18px·문단 아래 21.6px). 밝기 다크 → 기기 설정 시 `orbis-theme` 삭제와 기기 다크/라이트 전환 추종, 색 계열 전환. 원고 표시 변경 즉시 미리보기·열린 원고 계산 스타일(48px·20px·800px·0px·12px)·글꼴 반영과 서식 도구 글꼴 select 일치, 새로고침 후 유지, **기본값으로** 복귀(다른 구역 값 유지). 글자 수 기준 어절 → 도구 모음 표시, 플롯보드 첫 보기 진행 상태·그래프 주변 연결/2단계/시점 인물 끔으로 열림. AI 구역의 기존 연결·내 스킬 표시, 보낼 자료 두 항목 끔 → 새 대화 `원고 제외 · 참고 0개`. 자동 복구 지점 5분 저장, 백업과 복구 버튼으로 창 전환, 단축키 8개. 설정 창과 노트 화면의 보기 값 양방향 일치, 노트에서 열면 노트 구역, 닫으면 여는 버튼으로 초점 복귀. 여섯 테마 × 1280/360px × 일곱 구역 84개 화면에서 창이 화면 안에 있고 가로 넘침이 없다. 페이지 오류·작업 공간 저장 요청 0.
- 기존 브라우저 검사 재실행 통과: [내 스킬](tests/browser/ai-skills.mjs)(AI 설정 창 분리 후), [노트 아이디어](tests/browser/note-ideation.mjs)(노트 홈 보기), [빠른 메모](tests/browser/note-quick-capture.mjs)(원고 들여쓰기 18px 유지), [집필실 입력 명령](tests/browser/studio-inline-commands.mjs), [원고 글꼴](tests/browser/manuscript-fonts.mjs), [글자 수·각주](tests/browser/count-and-footnote.mjs), [휴지통 배치](tests/browser/trash-dialog-layout.mjs).
- main `381bbd3`(노트 가져오기 확장)을 합친 뒤 타입·155개 Node 테스트·문서 검사와 설정·노트 아이디어·빠른 메모 브라우저 검사를 다시 통과했다.
- 자동 복구 지점의 실제 5분 간격 생성은 시간을 기다려 확인하지 않았다(설정값 저장과 타이머 재시작 코드만 확인). `pnpm lint`(advisory)는 3,166건에서 3,275건으로 늘었고 새 파일의 빈 줄 규칙(`require-readable-spacing`)이 대부분이다. 운영 빌드(로컬은 Google Fonts 차단)·CI·배포·실제 계정은 미확인이다.

## 2026-10-05 — 노트 가져오기 형식·폴더 확장

- 기준 main `39b9591`. 로컬 개발 서버와 합성 Supabase 응답만 사용했다. 실제 계정·원고·AI 호출은 없다.
- 타입·151개 Node 테스트 통과. 새 [형식별 테스트](tests/note-import-formats.test.ts) 11개: python-docx docx(제목·서식·스타일 목록·정렬·표·그림), 합성 docx(각주·외부 링크·삭제 글 제외·세로 병합·☒ 체크), RTF(EUC-KR `\'hh`·`\u`·정렬·각주·그림 경고), SheetJS cfb로 만든 hwp(압축 본문, 4KB 넘는 일반 FAT 구역, 암호·이전 형식 거절), 합성 hwpx(줄바꿈·표 병합·그림), EbookLib EPUB(목차 이름·장 링크·그림), 합성 스크리브너(바인더 계층·시놉시스·그림·휴지통 제외), Notion ZIP 속 ZIP(하위 페이지·링크), Obsidian(`[[링크]]`·별칭·없는 링크 경고·`![[그림]]`·코드 괄호 보존), ENEX 여러 개의 폴더 분리, EUC-KR TXT.
- 개발 서버 Chromium [폴더 가져오기 검사](tests/browser/note-import-formats.mjs) 통과: `.obsidian` 숨김 폴더가 있는 폴더(Markdown 2·PNG·docx·hwp)를 폴더 선택으로 골라 노트 4개·첨부 2개, 기본 폴더 이름, 여섯 테마 × 1280/360px 12개 화면의 파일·폴더 선택 배치(1280 가로, 360 세로)·가로 넘침 없음, 가져온 폴더 구조·노트 링크 2개·본문 이미지·Word 목록, 저장 1회·페이지 오류 0. 기존 [노트 홈·ENEX 검사](tests/browser/note-ideation.mjs)도 다시 통과했다.
- Playwright의 폴더 업로드는 이름이 한글인 파일·폴더를 읽지 못해(NotReadableError) 브라우저 검사의 이름은 영문이다. 한글 파일·폴더 이름은 Node 테스트의 ZIP 경로로만 확인했다.
- 미확인: 운영 빌드(로컬 Google Fonts 차단), CI·배포, 실제 한글 프로그램·Microsoft Word·스크리브너·Notion·Loop 변환 확장이 저장한 파일, 맥 Safari·Firefox의 폴더 선택, 큰 파일의 처리 시간.

## 2026-10-05 — 원고 글꼴 추가

- 기준 main `3d73141`. 원고 표시 글꼴에 마루부리·나눔바른고딕·프리텐다드·원티드 산스를 추가했다. 저장 형식·서버는 바꾸지 않았고 글꼴 선택은 기존 기기 보기 설정을 그대로 쓴다.
- 타입·141개 Node 테스트 통과(글꼴 개수 검사 16→20).
- 로컬 개발 서버의 [합성 Chromium 검사](tests/browser/manuscript-fonts.mjs) 통과: 선택 전 새 글꼴 파일 요청 0, 목록 20개, 네 글꼴 각각 선택 시 본문 computed `font-family` 반영·`document.fonts` 로드·앱 주소의 woff2만 200으로 요청(프리텐다드·원티드 산스 범위 파일 5개, 마루부리·나눔바른고딕 보통·굵게 2개)·대체 글꼴과 다른 폭으로 렌더링, 새로고침 후 선택 유지. 여섯 테마 × 1280/360px 가로 넘침 없음, 화면을 직접 봤다. 페이지 오류 0.
- 운영 빌드(로컬은 Google Fonts 차단)·CI·배포·실제 기기의 글꼴 표시는 미확인이다.

## 2026-10-05 — 내 스킬

- 기준 main `39b9591`. 내 스킬 저장·수정·삭제, `/`·우클릭·AI 질문 창의 스킬 선택, AI 설정의 관리 구역, 우클릭 AI 항목 아이콘을 추가했다. 서버 API·SQL은 바꾸지 않았다.
- 타입·141개 Node 테스트 통과. 새 단위 검사는 스킬 저장/오래된 편집·삭제 거절/30개 초과/중복 ID 거절/스킬 없는 이전 설정 읽기/프리셋 변경 시 스킬 보존과 전체 ZIP 왕복·공개 판본 제외를 확인한다.
- 로컬 개발 서버의 [합성 Chromium 검사](tests/browser/ai-skills.mjs) 통과: `/스킬 관리` → 내 스킬 구역 초점·입력한 `/스킬` 제거, 저장 후 합성 클라우드 저장, 집필실 원고 `/존댓` → 현재 문단 범위로 저장한 요청 그대로 전송·문단 바꾸기·실행 취소, 설명 검색, 우클릭(선택 범위)·스킬 select로 기본 동작 전환, 노트에서 같은 스킬 실행(noteRange), 새로고침 후 유지, 이름 수정·삭제 후 `/` 메뉴 반영. 여섯 테마 × 1280/360px에서 `/` 메뉴·우클릭 메뉴·AI 질문 창·AI 설정 내 스킬 구역 48개 화면의 경계·가로 넘침을 확인하고 화면을 직접 봤다. 합성 AI 요청 3회·저장 9회·페이지 오류 0.
- `pnpm lint`(advisory)는 기존 3,023건에서 3,120건으로 97건 늘었다. 새 파일이 주변 코드의 빈 줄 없는 형식을 따른 `require-readable-spacing` 위반이 대부분이다. 기존 [집필실](tests/browser/studio-inline-commands.mjs)·[노트](tests/browser/note-inline-commands.mjs) 입력 명령 브라우저 검사도 각각 12개 배치·오류 0으로 통과했다. 운영 빌드(로컬은 Google Fonts 차단)·CI·배포·실제 계정·실제 AI 답변 품질은 미확인이다.

## 2026-10-05 — 저장소 에이전트 도구와 Anti Slop

- 기준 main `4f71cdbbf4d1ac95856d78d3c71780abebf000e4`. Attention Span·Karpathy Guidelines·Verification Before Completion과 사용자 지정 dmmulroy/anti-slop을 원본 커밋으로 고정했다. 스킬·라이선스·파일 해시·Codex/Claude 진입점과 Oxlint 설정을 추가한다. 앱 소스·로그인·개인 설정은 변경하지 않는다.
- 초기 `pnpm lint --format json`: 141개 파일·19개 규칙, 137개 파일에서 기존 error 3,023건으로 종료 코드 1. 빈 줄 2,826건·SAFETY 설명 90건·unknown 매개변수와 typeof 각 24건·타입 확장 19건·빈 객체 조건 spread 17건·unknown 사전 11건·연속 단언 6건·배열 연속 처리 5건·unknown 반환 1건. `pnpm typecheck` 통과. lint 규칙을 낮추지 않고 CI의 lint 단계만 advisory로 도입한다.
- 고정 원본 56개 파일의 SHA-256, 설치된 플러그인 자산 38개와 원본의 바이트 일치, 파생 출력 스타일·Claude 진입점 7개·출력 설정을 확인했다. Codex app-server의 `skills/list` 읽기 전용 조회에서 저장소 스킬 7개가 enabled/repo로 발견되었고 오류는 0이었다. 에이전트 실행·LLM 호출 없이 발견 메타데이터만 조회했다.
- 실제 Oxlint 플러그인 검사: 이름 있는 도메인 타입의 정상 파일은 19개 규칙·진단 0·종료 코드 0. unknown 입력/반환·연속 단언·SAFETY 누락·누적 spread가 있는 합성 파일은 해당 custom/native 진단·종료 코드 1을 반환했다. 모든 플러그인 등록 규칙 18개와 native 1개의 error 설정을 대조했다. 무관한 기본 Oxlint 규칙은 추가하지 않았다. 최종 전체 검사도 같은 3,023건·종료 코드 1을 반환했고 로딩 경고 없는 유효 JSON이었다. CI는 규칙 수·검사 파일·진단 배열을 별도 필수 단계에서 확인한다.
- 타입·140개 Node 테스트·운영 빌드·문서 검사 통과. Claude CLI는 이 환경에 설치되어 있지 않아 실제 Claude 세션의 스킬 호출·출력 스타일 선택은 미확인이다. 이번 개발 도구 설치에는 UI 변경이 없어 브라우저·여섯 테마 검사를 새로 실행하지 않았다.
- [PR #21](https://github.com/inf1si/Kosmos/pull/21)의 `83fe8ff7b886262a7352307ae64fc2d37be79469`를 [PR CI](https://github.com/inf1si/Kosmos/actions/runs/37298543080) 통과 후 main `57b5b1457dda6e6ccc28fb6ffd5f36595c62899f`로 병합했다. [main CI](https://github.com/inf1si/Kosmos/actions/runs/37298860025)도 통과했다. CI Node 22.23.3에서도 플러그인 로딩·유효 JSON 검증·진단 결과물 업로드가 통과했고 두 CI 로그에 각각 141개 파일·19개 규칙·3,023건이 기록되었다. CI 성공을 lint 무결함으로 취급하지 않는다.

## 2026-10-05 — 홈 바닥글 링크 제거·저장소 비공개 검토

- 기준 main `6cc6015`. 홈 `/` 바닥글의 GitHub·데이터 이용 안내 링크를 제거했다. `/privacy` 문서와 서재·집필실 이동은 같은 경로를 사용한다.
- 타입 검사를 포함한 운영 빌드·문서 검사 통과. 로컬 운영 빌드 Chromium에서 실제 테마 버튼으로 여섯 조합 × 1280/360px 12개 화면의 링크 제거·사이트 이름·주요 이동 링크·바닥글 경계·가로 넘침을 확인했다. 서재 클릭 → 수록 작품 화면, 집필실 클릭 → 이메일/비밀번호 로그인 화면, `/privacy` 직접 접근 HTTP 200도 확인했다. 페이지 오류 0. 새 회귀 테스트는 추가하지 않았다.
- GitHub API로 저장소 공개 상태·개인 계정 소유를 확인했다. Vercel 프로젝트의 운영 READY를 읽기 전용으로 확인하고 공식 비공개 Git 배포·GitHub Actions 한도를 검토했다. 비공개 전환은 실행하지 않았으며 전환 후 배포·예약 백업은 이번 검증의 범위가 아니다.
- [PR #20](https://github.com/inf1si/Kosmos/pull/20)의 `a936e42af3dbae486119c19f3deda06cf69c5b46`를 [PR CI](https://github.com/inf1si/Kosmos/actions/runs/37294297187) 통과 후 main `3e51ffe56ebc6d97f0a4df7c936426f4cbd98630`로 병합했다. [main CI](https://github.com/inf1si/Kosmos/actions/runs/37294512438) 성공, [운영 배포](https://kosmos-k9ubnsnbk-kosmos42.vercel.app) READY·해당 SHA·`kosmos-ashy.vercel.app` 별칭을 확인했다.
- 운영 URL Chromium에서도 같은 여섯 테마 × 1280/360px 12개 화면·실제 테마 선택·바닥글/가로 넘침·서재/집필실 클릭 이동·`/privacy` HTTP 200이 통과했다. 페이지 오류 0. 실제 로그인·원고 변경·AI 호출은 하지 않았다. 기존 홈 탭은 새로고침한다.

## 2026-10-05 — 공백 포함 기본값·각주 미리보기 편집

- 기준 main `d7413be`. 글자 수 기본값·이전 브라우저 설정 전환, 노트·작품/플롯보드·게시 준비의 고정 집계를 공백 포함으로 맞췄다. 각주 미리보기에서 ID로 원래 각주만 수정하고 번호·주변 글·서식·실행 취소를 보존한다.
- 타입·140개 Node 테스트·운영 빌드·문서 검사 통과. 각주 검사 2개는 위치 이동 뒤 ID 선택·같은 내용의 다른 각주/서식 보존·한 번 실행 취소·삭제/중복/오래된 수정 거절을 확인한다. 이전 기본값 전환과 변경 후 직접 선택 유지도 검사했다.
- 로컬 운영 빌드의 [합성 Chromium 검사](tests/browser/count-and-footnote.mjs) 통과: 실제 13자/공백 제외 9자 원문으로 기본값 전환·글꼴 보존·직접 선택/새로고침·작품 합계/플롯 카드/게시 준비/노트 집계를 확인했다. 노트·집필실·분할 창의 각주 수정/취소/Esc/바깥 클릭/빈 내용 차단·다른 각주와 주변 JSON 보존·실행 취소/다시 실행·저장/새로고침·동시 변경 차단, 키보드 Tab 접근·입력 초점·포인터가 벗어나도 편집 유지·다른 도구로 연속 전환이 통과했다. 여섯 테마 × 1280/360px 12개 배치와 360×450px 경계/버튼/초점 테두리/가로 넘침을 확인했다. 합성 저장 3회·AI 호출 0·페이지 오류 0.
- 키보드로 각주에 접근하면 가상 앵커를 바깥 초점으로 처리해 카드가 바로 닫히는 결함을 재현하고 해당 각주의 초점을 유지하도록 고쳤다. 새로고침 직후 hover 검사가 한 번 시간 초과되어 글꼴 로딩 완료를 기다리도록 보완했고 최종 검사는 통과했다. 기존 노트·집필실 입력 명령 브라우저 검사도 각각 12개 배치·오류 0으로 통과했다. 실제 계정 저장·다른 브라우저·맥/터치는 미검증이다.
- [PR #19](https://github.com/inf1si/Kosmos/pull/19)의 `ac986cd506a0732d98d3c3cbf99d6ba09db4d8e1`를 [PR CI](https://github.com/inf1si/Kosmos/actions/runs/37287088072) 성공 후 main `15dfd37dce8d644a37f6650bdee05e1b0f217587`로 병합했다. [main CI](https://github.com/inf1si/Kosmos/actions/runs/37287269201) 성공, [운영 배포](https://kosmos-oxyzps831-kosmos42.vercel.app) READY·해당 SHA·`kosmos-ashy.vercel.app` 별칭을 확인했다.
- 운영 URL에서 같은 합성 Chromium 검사를 재실행해 통과했다. 기본값 전환·직접 선택/새로고침, 노트/작품/플롯보드/게시 준비 집계, 노트·집필실·분할의 각주 수정/취소/바깥 클릭·키보드/초점·실행 취소/다시 실행·저장/새로고침·동시 변경 차단, 여섯 테마 × 1280/360px 12개 배치와 360×450px 화면 경계를 확인했다. 합성 저장 3회·AI 호출/페이지 오류 0이며 실제 원고 변경·계정 저장·유료 AI 호출은 하지 않았다. 기존 열린 탭은 새로고침한다.

## 2026-10-05 — 분수·날짜 슬래시 보존

- 기준 main `4385dab`. 운영 URL의 합성 Chromium에서 `1/2` → `제목 2` 메뉴 → ↓ 커서 30→30 → Enter 뒤 `마지막 문장. 1` 제목으로 바뀌는 결함을 재현했다. 실제 원고·제공자 호출은 사용하지 않았다.
- 숫자 양쪽의 `/`를 명령에서 제외한다. 숫자 표기 중간으로 커서를 옮겨 검색어가 비어도 뒤 숫자를 읽어 메뉴를 열지 않는다. 공백·전각 숫자와 기존 명령·URL/경로 예외를 함께 처리한다.
- 로컬 운영 빌드 Chromium 합성 노트·집필실 검사 통과: `1/2`·`2/3`·`2026/10/05`·`1 / 2`·`１/２`를 키 입력으로 작성 → 메뉴 없음 → 기존 `/` 바로 뒤로 커서 이동 → 메뉴 없음 → ↑ 이동·Enter 문단 추가·원문 유지. 숫자 사이가 아닌 `/2`, 문장 중간 제목/목록/표/AI·취소/되돌리기·저장/새로고침과 각 여섯 테마 × 1280/360px 12개 배치도 통과했다. 페이지 오류 0, 실제 원고 변경·유료 AI 호출 0.
- 새 집필실 검사의 첫 실행은 ArrowUp 직후 편집기 위치 비교에서 실패했다. 브라우저의 비동기 selectionchange 반영을 기다리도록 검사를 보완하고 노트·집필실을 다시 실행해 모두 통과했다.
- 타입·137개 Node 테스트·운영 빌드·문서 검사 통과.
- [PR #18](https://github.com/inf1si/Kosmos/pull/18)의 `515f2f9ce3070a4ccfd95c0feb0777dc2a4a9ba6`를 [PR CI 통과](https://github.com/inf1si/Kosmos/actions/runs/37282187609) 후 main `26c3e855d5a06ffea986180877ee37bd43145904`로 병합했다. [main CI](https://github.com/inf1si/Kosmos/actions/runs/37282434515) 성공, [운영 배포](https://kosmos-8akv5btt3-kosmos42.vercel.app) READY·해당 SHA·`kosmos-ashy.vercel.app` 별칭 연결을 확인했다.
- 운영 URL의 합성 Chromium에서 같은 노트·집필실 회귀 스크립트를 재실행해 모두 통과했다. 다섯 숫자 표기의 메뉴 없음·내부 커서 이동·방향키·Enter 원문 보존, 정상 `/2`·문장 중간 명령·AI/되돌리기·저장/새로고침과 양쪽 각각 12개 테마/폭 조합을 확인했다. 실제 원고 변경·유료 AI 호출·페이지 오류 0. 기존 열린 탭은 새로고침한다. 다른 브라우저·터치·실제 계정 저장은 이번 수정의 미검증 범위다.

## 2026-10-05 — 커서 명령 리뷰 보완

- 사용자 요청으로 창 이름을 **AI 질문**으로 바꿨다. 브라우저 검사는 새 접근성 이름(`AI에게 질문`·`AI 질문 보내기`·`AI 질문 제공자`)으로 실행했다.
- 기준 main `015f8ad`. PR #14~#16 리뷰 중 개발 서버 합성 Chromium에서 세 결함을 재현했다: 노트 문단 끝에 ` 그/그녀는 말했다`를 입력하면 "일치하는 명령이 없습니다" 메뉴가 남고 ↓ 뒤 커서 위치가 그대로(19→19)였다. 우클릭 붙여넣기로 `마지` 위에 `붙임`을 넣으면 문단이 5→6개로 늘고 `붙임` / `막 문장.`으로 갈라졌다. 360px 답변 화면에서 적용/취소 버튼이 창 스크롤 밖에 있었고, 여섯 테마 모두 대상 요약 칸이 다른 칸보다 양옆 16px 좁았다.
- 수정 후 같은 조작에서 메뉴 없음·↓로 커서 이동(19→27), 문단 수 유지·`붙임막 문장.`, 360px violet 라이트·cassette 다크·cyber 다크의 답변 화면에서 버튼이 보이고 대상 칸 폭이 맞는 것을 스크린샷으로 확인했다.
- 회귀 검사 추가: [공유 슬래시 시나리오](tests/browser/inline-slash-scenarios.mjs)에 일반 글 `/` 뒤 메뉴 없음·↑ 이동(노트·집필실 둘 다 실행), [노트 회귀 검사](tests/browser/note-inline-commands.mjs)에 한 줄 붙여넣기·실행 취소. 개발 서버에서 노트·집필실·저장 복구 브라우저 검사 통과(집필실 검사는 CSS 변경 직후 첫 실행에서 한 번 시간 초과, 이후 3회 연속 통과). 타입 검사·Node 테스트 통과. 운영 빌드(로컬 Google Fonts 차단)·CI·배포·실제 계정 확인은 아직 하지 않았다.

## 2026-10-05 — 저장 복구·문장 중간 명령 main·운영 확인

- [PR #16](https://github.com/inf1si/Kosmos/pull/16)의 `1fb3b24ef6ece6fb62b14dbc534b86adbc4af12d`를 [PR CI 통과](https://github.com/inf1si/Kosmos/actions/runs/37268623623) 후 main `9c344dee173a7303a86c651e525766c519727ea9`로 병합했다. [main CI](https://github.com/inf1si/Kosmos/actions/runs/37268739049)도 성공했다.
- Vercel `dpl_4SrtZtJ2owRi8siPUAM1Vc8kxVDo`의 READY·정확한 main 소스·`kosmos-ashy.vercel.app` 별칭을 확인했다. [배포](https://kosmos-rhyrul54x-kosmos42.vercel.app)·[운영 집필실](https://kosmos-ashy.vercel.app/studio).
- 실제 운영 URL에서 격리된 합성 로그인·Supabase/AI 응답을 사용해 저장 복구 회귀 검사 6개와 집필실/분할/노트 공유 조작 검사를 모두 통과했다(합성 AI 7회·저장 10회·여섯 테마 × 1280/360px 12조합·페이지 오류 0). 오래된 대기 요청/전송 중 새 입력/응답 유실·같은 ID 재전송/서버 휴지통·서버 버전·다른 창 변경을 각각 확인했다. 문장 중간·제목·목록 전환·표 셀·구분선·AI 대상·실행 취소/다시 실행·저장/새로고침도 배포된 클라이언트로 검증했다. 합성 요청은 브라우저 경로에서 가로채므로 실제 계정 저장·AI 제공자 호출은 하지 않았다.
- 별도로 실제 허용 작가 로그인 Chromium에서 HTTP 200, 1280px 원고/분할 창·360px 원고의 선택/현재 문단 AI·우클릭·질문 초점·Esc 복귀·화면 경계를 읽기 전용으로 확인했다. 제공자 GET 200 세 번·원고 변경 시도 0·AI 호출 0·페이지 오류 0. 사용자 브라우저의 기존 기기 대기열은 직접 조회하지 않았으며, 같은 조건을 위 합성 운영 검사로 재현했다. 기존 열린 탭은 새 클라이언트를 받도록 한 번 새로고침해야 한다.

## 2026-10-05 — 휴지통 저장 재시도·문장 중간 슬래시

- 기준 main `14d5b3289ccc98683c8f11d45a65958a4edf1319`를 fetch했고 중간 변경은 없었다. 사용자가 반복 휴지통 보호 오류와 빈 문단에만 뜨는 입력 메뉴를 보고했다. 최신 편집은 휴지통 배열을 명시하지만 IndexedDB의 기존 pendingRequest는 오래된 payload를 그대로 재전송하는 것을 확인했다. 운영 DB는 읽기 전용으로 휴지통 배열 존재·빈 목록만 확인했고 원고 내용은 조회/기록하지 않았다.
- 확정 `P0001` 누락 거절만 복구하며 서버 버전/휴지통·최신 기기 버전/작업 큐를 확인한다. 응답 유실은 같은 ID/내용으로 재전송하고 성공한 동기화 오류 표시를 지운다. 서버 보호 SQL·자료 형식은 바꾸지 않는다. [단위 검사](tests/sync-recovery.test.ts) 3개와 전체 Node 테스트 137개·TypeScript·운영 빌드 통과.
- 개발 서버의 합성 Chromium에서 새로고침한 오래된 큐·거절 중 새 입력·응답 유실/같은 ID 재전송·다른 서버 휴지통·서버 버전 변경 5개 흐름이 통과했다. [저장 회귀 검사](tests/browser/sync-recovery.mjs)는 다른 창의 기기 버전 변경도 포함한다. 실제 운영 사용자 브라우저의 기존 큐는 직접 조회하지 않았다.
- 슬래시 회귀 검사에는 문장 중간의 이모지 앞뒤 글 보존·제목/일반 문단·목록/표 셀·AI 대상·Esc/삭제·실행 취소/다시 실행·저장/새로고침·URL 일반 입력을 추가했다. 명령은 저장한 커서 범위로 선택을 고정해 실행한다. 연속 목록 해제에서 Tiptap의 삭제 후 위치 매핑이 기존 목록을 해제하지 못하는 것을 재현해, 문단 서식을 바꾼 뒤 매핑한 `/검색어` 범위를 지우는 단일 트랜잭션으로 고쳤다. 개발 중 소스 변경의 Fast Refresh가 진행 중 검사를 새로고침해 끊은 경우는 운영 빌드에서 재검증한다. 초기 시험 코드의 UTF-16 위치 계산·추가된 뒤 문단·접힌 AI 대상 표시·IndexedDB 버전 지정도 바로잡았다.
- 최종 로컬 운영 빌드의 [저장 회귀 검사](tests/browser/sync-recovery.mjs) 6개 흐름 통과(확정 거절 복구 2회·응답 유실 재전송·서버 휴지통/서버 버전/다른 창 충돌, 오류 0). [노트 회귀 검사](tests/browser/note-inline-commands.mjs)는 기존 이미지/링크/각주·선택 AI/답변 적용/대화와 새 문장 중간·제목·목록 전환·표 셀/AI·구분선·Esc/삭제·실행 취소/다시 실행·저장/새로고침·URL 입력을 확인했다(합성 AI 4회·저장 5회·여섯 테마 × 1280/360px 12조합·오류 0). [데스크톱 슬래시](docs/evidence/inline-slash/note-violet-light-1280.png)·[모바일 슬래시](docs/evidence/inline-slash/note-cyber-dark-360.png)는 합성 화면이며 실제 메뉴 경계·색·초점·가로 넘침과 화면을 확인했다. [집필실 회귀 검사](tests/browser/studio-inline-commands.mjs)도 기존 원고/설정/메모·분할 AI/서식·노트 공유 기능과 새 문장 중간/분할 제목·목록 전환·표 셀·구분선·AI/실행 취소/저장/새로고침을 확인했다(합성 AI 7회·저장 8회·12조합·오류 0). [모바일 집필실 메뉴](docs/evidence/inline-slash/studio-cassette-dark-360.png). Esc 뒤 초점 검사는 창 닫힘과 실제 편집기 초점 완료를 기다리도록 보완했다. CI·배포 결과는 완료 후 기록한다. 실제 원고 변경/유료 AI·맥/터치·실제 다중 기기는 이 검사 범위에 포함하지 않는다.

## 2026-10-05 — 집필실 커서 기능 main·운영 확인

- [PR #15](https://github.com/inf1si/Kosmos/pull/15)의 `79df51024938285625942c2377046f2020427358`을 [PR CI 통과](https://github.com/inf1si/Kosmos/actions/runs/37263945187) 후 main `854a2a26d674b9858fbfe243df1cf583daa8085b`로 병합했다. [main CI](https://github.com/inf1si/Kosmos/actions/runs/37264153221)도 성공했다.
- Vercel `dpl_AcFfzELKd5zyQCJrvfz5xAGEUKyS`의 READY·정확한 main SHA·`kosmos-ashy.vercel.app` 별칭을 확인했다. [배포](https://kosmos-gs0quer24-kosmos42.vercel.app)·[운영 집필실](https://kosmos-ashy.vercel.app/studio).
- 실제 허용 작가 로그인 Chromium에서 1280px 주 편집기·분할 설정 창과 360px 주 편집기의 Alt+Enter 선택/현재 문단·우클릭 질문하기·질문 초점·Esc 후 해당 편집기 복귀·화면 경계/가로 넘침을 읽기 전용으로 확인했다. 사이트 HTTP 200·제공자 상태 GET 200 세 번·페이지 오류 0·작업 공간 변경 시도 0·AI 호출 0.
- 운영 `/`의 본문 변경·답변 적용·저장/되돌리기는 실제 원고를 변경하지 않기 위해 아래 합성 운영 빌드로 검증했다. 제공자 응답을 기다리지 않고 창을 닫던 첫 점검에서는 상태 GET이 취소돼 제공자 확인 단언이 실패했다. 상태 응답 200을 기다린 최종 점검에서 위 조작이 모두 통과했다. 실제 제공자 품질/비용·맥/터치는 미검증이다.

## 2026-10-05 — 집필실 `/` 명령·커서 AI·선택 글 메뉴

- 기준 main `d10ff79`를 fetch했고 중간 변경은 없었다. 노트 개선·기존 원고 서식/설정 링크/각주·분할 창과 AI 저장/제공자/프리셋 구조를 보존했다. 편집 도구·AI·디자인·조작 검증 안내와 현재 Next.js 가이드를 읽었다.
- TypeScript·전체 Node 테스트 134개·`NODE_USE_ENV_PROXY=1 pnpm build` 통과. [작품 범위/대화 검사](tests/studio-inline-ai.test.ts)는 원고/설정/메모의 긴 본문에서 짧은 범위만 전송, 작품 정보 보존, 다른 작품/범위 위조/시점 불일치 거절, 원래 문서 대화 저장·본문/시점 보존·동시 변경/삭제/20회 한도 거절을 확인한다. 노트 범위 회귀 검사도 통과했다.
- 개발 서버의 합성 로그인·Supabase 저장·AI 응답 Chromium으로 [집필실 조작](tests/browser/studio-inline-commands.mjs)을 확인했다. 슬래시 입력/검색/Enter/Esc·표/제목3/목록/인용/구분선·설정 링크/각주·실행 취소, 반복 문장의 두 번째만 교체·다른 서식/링크/각주 보존·실행 취소/다시 실행·저장/새로고침, 우클릭 4개 기능의 질문 준비, 현재 문단·문자 그대로 삽입·전송 실패 질문 보존, 분할 창 표/AI/별도 실행 취소·원래 문서 대화로 계속, 전환 후 원래 메모에 응답 보관·응답 중 본문 변경 적용 차단을 검증했다. 합성 AI 요청 7회·저장 RPC 14회·오류 0.
- 같은 검사에서 여섯 테마 × 1280/360px 12개 조합의 실제 슬래시/AI/우클릭 메뉴 경계·초점·활성 색·가로 넘침을 확인했다. [기존 노트 조작](tests/browser/note-inline-commands.mjs)도 통과(합성 요청 4회·저장 6회·12개 조합·오류 0). UI 검사 초기 실패는 비동기 적용 완료 전의 단언과 원고 상태 아이콘이 포함된 접근성 이름을 잘못 찾은 시험 코드였다. 결과 창 닫힘/정확한 문서 행을 기다리도록 보완했다.
- 로컬 운영 빌드에서도 집필실의 같은 브라우저 흐름 통과(합성 요청 7회·저장 7회·12개 조합·오류 0). 노트 회귀 검사도 통과(합성 요청 4회·저장 3회·12개 조합·오류 0). 선택 글 우클릭 시험은 실제 DOM 선택을 확인하고 선택 글자의 좌표로 누르도록 보완했다. 공개 가능한 합성 증거: [집필실 슬래시](docs/evidence/studio-cursor/slash-violet-light-1280.png)·[모바일 커서 AI](docs/evidence/studio-cursor/cyber-dark-360.png)·[모바일 선택 메뉴](docs/evidence/studio-cursor/context-cassette-light-360.png).
- 실제 유료 제공자 호출·한국어 답변 품질·비용, 맥 Option+Enter·터치/가상 키보드·다른 브라우저·실제 다중 기기는 미검증이다. 운영 원고는 시험 글로 변경하지 않는다. CI·배포·운영 확인은 완료 후 후속 기록으로 구분한다.

## 2026-10-05 — 커서 명령 main·운영 확인

- [PR #14](https://github.com/inf1si/Kosmos/pull/14)의 `e9efc04ae09830e829535b6820d436fe74b52e83`을 [CI 통과](https://github.com/inf1si/Kosmos/actions/runs/37220780443) 후 main `dfaa170bc2eef50b1d7fb4a8720a742515b22e4c`로 병합했다. [main CI](https://github.com/inf1si/Kosmos/actions/runs/37221058092)도 성공했다.
- Vercel 운영 배포 `dpl_7PnULsqoqUGWpT3xcKv2cwANJb6V`의 READY, 정확한 main SHA와 `kosmos-ashy.vercel.app` 별칭을 확인했다. [배포](https://kosmos-qfwkc2wlk-kosmos42.vercel.app)·[운영 노트](https://kosmos-ashy.vercel.app/studio#notes).
- 허용 작가 로그인으로 운영 Chromium의 1280/360px에서 Alt+Enter → 현재 문단 커서 AI → 질문 초점 → Esc 후 본문 복귀와 화면 경계를 확인했다. 사이트 HTTP 200, 제공자 상태 GET 200 두 번, 페이지 오류 0, 작업 공간 저장/게시 0, AI 호출 0.
- 운영 노트 본문이 비어 있어 선택 글/우클릭은 이 운영 점검에서 확인하지 않았다. 해당 흐름과 `/`의 본문 변경·AI 적용·저장/되돌리기는 아래 합성 로컬 운영 빌드에서 검증했다. 실제 원고에 시험 글을 추가하지 않았다. 실제 제공자 품질·비용과 맥/터치는 미검증이다.

## 2026-10-05 — 노트 `/` 명령·커서 AI·선택 글 메뉴

- 기준 main `c671a7762b6901b77a3dfd5e2c62a818b39a5b6e`를 fetch하고 Claude의 노트 홈·보드·링크·체크리스트·이미지·가져오기와 현재 안내를 읽어 보존했다.
- 로컬 개발 서버의 합성 로그인·Supabase 저장·AI 응답을 사용한 Chromium에서 [명령 회귀 검사](tests/browser/note-inline-commands.mjs)를 실행했다. `/` 입력/검색·↑↓·Enter·Esc, 표/체크리스트/제목과 실행 취소, Alt+Enter의 선택/문단 대상·질문 초점, 반복 문장 중 두 번째만 교체, 다른 문단·서식/링크/각주 보존, 답변 직접 수정·빈 적용 차단, 삽입 시 HTML을 글자로 보존, 실행 취소·다시 실행·저장/새로고침, 우클릭 다듬기, 이미지·노트 링크 및 목록/인용/구분선 명령, URL의 일반 입력, 전송 실패 시 질문 유지, 기다리는 동안 본문 편집 시 적용 차단, 기존 대화로 이어 읽기/제공자 공유를 확인했다.
- 같은 환경에서 보라·카세트·사이버 × 라이트/다크 × 1280/360px 12개 조합으로 커서 AI·슬래시·우클릭 메뉴의 화면 경계·활성 색·초점을 점검하고 합성 화면을 저장했다. 페이지 오류 0. [슬래시 메뉴](docs/evidence/note-cursor/slash-violet-light-1280.png)·[모바일 커서 AI](docs/evidence/note-cursor/cyber-dark-360.png)·[모바일 선택 메뉴](docs/evidence/note-cursor/context-cassette-light-360.png)는 합성 화면이다. AI 설정 창을 열고 닫은 뒤 Esc가 커서 창도 닫는지, 초점 복귀 직후 빠른 커서 이동·다음 명령이 간섭받지 않는지 확인했다. 운영 빌드에서 발견한 비동기 초점 복귀 간섭을 즉시 복귀로 고쳤다.
- [범위 검사](tests/note-inline-ai.test.ts) 4개 통과: 반복 문장·서식·UTF-16 이모지·각주·중첩 표 위치, 긴 노트의 짧은 선택, 범위/원문/버전 불일치 거절, 작품 문서·빈/역전 선택 거절. 전체 Node 테스트 131개·TypeScript·`NODE_USE_ENV_PROXY=1 pnpm build` 통과. 로컬 운영 빌드에서도 같은 브라우저 흐름 통과(합성 AI 요청 4회, 저장 RPC 3회, 12개 테마/폭 조합, 페이지 오류 0). CI·배포·운영 확인은 완료 후 후속 기록으로 구분한다.
- 실제 제공자 호출·비용·답변 품질, 맥 Option+Enter·모바일 터치/가상 키보드, 다른 브라우저·실제 다중 기기는 미검증이다. 운영 원고나 유료 AI를 시험 자료로 쓰지 않는다.

## 2026-10-04 — 노트 홈·보드·링크·가져오기·폴더로 작품 만들기

- 기준 main `521b307`을 fetch했고 이 브랜치 이후 main 변경은 없었다. 단계 1(빠른 메모) 위에 같은 PR로 이어서 구현했다.
- TypeScript와 127개 Node 테스트 통과. 새 [단위 테스트](tests/note-ideation.test.ts)는 보드 열 구성, 백링크(자기 자신 제외), 고정 시 수정 시각 유지·템플릿, 작품 복사 시 체크리스트·본문 이미지·노트 링크 변환, 작품 문서의 노트 전용 노드 거절, 폴더 → 새 작품(메모 문서·하위 폴더·원본 연결·빈 제목 거절), ENEX 노트 가져오기(태그 정리·날짜·체크 상태·본문 이미지·마지막 문단·새 폴더), 블록 ID 갱신을 확인한다. ENEX 기존 시험에 체크박스 뒤 글자(`☑ 관측 완료`) 보존을 추가했다.
- 로컬 개발 서버(합성 로그인·Supabase·Storage 응답)의 Chromium에서 [노트 아이디어 회귀 스크립트](tests/browser/note-ideation.mjs)가 통과했다: 보드 3열 카드·다른 열로 끌어 폴더 이동 저장, 체크리스트 입력·체크 저장, 본문 이미지 삽입·첨부 1개·새로고침 후 이미지 실제 크기(120px) 표시, 노트 링크 연결 후 대상 노트 패널의 백링크, 합성 ENEX 2개 노트 가져오기(태그·수정 시각·체크·이미지, 열어도 수정 시각 유지), 폴더 메뉴의 새 작품 만들기(메모 4개, 노트 전용 블록 없음, 원본 연결), 1280/360px 가로 넘침 없음, 페이지 오류 0.
- 기존 `note-quick-capture`, `note-metadata-focus`(12개 조합), `trash-dialog-layout`(12개 조합) 스크립트도 다시 통과했다.
- 노트 본문(체크리스트·이미지)과 보드·새 작품 팝오버를 보라·카세트·사이버 × 라이트/다크, 360px의 노트·가져오기 대화상자·트리 폴더 메뉴 팝오버를 찍어 눈으로 확인했다. 노트 홈·보드·참고 패널 노트 탭·집필실 노트 검색은 같은 환경에서 1280/360px로 확인했다.
- 화면 확인 중 실제로 발견해 고친 결함: ENEX `<en-todo/>` 뒤 글자가 사라짐(파서), 가져온 노트를 열기만 해도 편집기가 끝 문단을 붙여 수정 시각이 바뀜, 노트 홈 격자의 360px 넘침, 가져오기 대화상자의 안내 문구가 목록에 붙음. 앞의 둘은 회귀 검사에 넣었다.
- 이 환경은 Google Fonts에 접근할 수 없어 운영 빌드를 만들지 못했다. 개발 서버 표시 아이콘은 로컬 실행 중에만 껐고 커밋하지 않았다. 실제 Evernote에서 내보낸 큰 ENEX, 실제 Supabase Storage 이미지 업로드·다른 기기 표시, 터치 끌기, 운영 배포 화면은 확인하지 않았다.

## 2026-10-04 — 노트 빠른 메모·사이드바·본문 정리

- 기준 main `521b307`을 fetch해 개인 노트 코드·문서를 검토했다. 리뷰 중 로컬 개발 서버(합성 로그인·Supabase 응답)에서 노트를 여섯 테마·360px로 찍어 원고식 들여쓰기, 트리를 밀어내는 사이드바, 중복 칩, AI 창 제목 중복을 확인했다. Ctrl/Cmd+Shift+N이 브라우저 예약 단축키라는 점은 브라우저 동작에 근거한 판단이며 헤드리스에서는 재현할 수 없다.
- TypeScript와 119개 Node 테스트 통과(빠른 메모의 줄→문단 변환·수집함 맨 앞 배치 시험 추가).
- 같은 로컬 환경의 Chromium에서 [빠른 메모 회귀 스크립트](tests/browser/note-quick-capture.mjs)가 통과했다: 원고에서 Alt+N → 입력칸 초점 → 두 줄 입력 → Ctrl+Enter 저장(두 문단·수집함, 입력칸 비움, 상태 문구) → 집필실 유지 → Esc 후 원고 초점, **노트에서 열기**로 노트 공간 이동과 탭 제목, 노트 공간 Alt+N 새 노트와 본문 초점, 원고 둘째 문단 `text-indent` 18px·노트 0px, 태그 필터 적용·버튼 이름/점·트리 거름·초기화, `…` → 아이스박스 이동 저장과 보기 버튼 `aria-pressed`, 1280/360px 가로 넘침 없음, 페이지 오류 0.
- 기존 [메타 초점 스크립트](tests/browser/note-metadata-focus.mjs)를 `…` 메뉴 경로로 고쳐 보라·카세트·사이버 × 라이트/다크 × 1280/360px 12개 조합에서 다시 통과했다(태그 입력 선택·작품 체크박스·가져오기 select·첨부 입력의 초점 테두리, 저장 후 새로고침, 긴 작품 목록 스크롤).
- 사이드바·문서 머리(여섯 테마 × 1280/360px), 빠른 메모 팝오버(보라 라이트/다크, 카세트 다크, 사이버 라이트/다크, 360px), 노트·집필실 AI 창 머리를 눈으로 확인했다.
- 이 환경은 Google Fonts에 접근할 수 없어 운영 빌드를 만들지 못했다. 개발 서버 표시 아이콘은 로컬 실행 중에만 껐고 커밋하지 않았다. 실제 Option+N(맥)·터치·운영 배포 화면은 확인하지 않았다.

## 2026-10-04 — 휴지통 검색칸·영구 삭제 버튼

- 기준 main `b8f29537641d5ea14f31c3bd09ce03fee426e4dc`를 fetch해 PR #4 이후 변경(편집기 도구, Google 로그인, 개인 노트·계층·AI, 문서/노트 삭제, 공유 휴지통, 노트 메타 초점)을 검토했다. 로직은 코드 읽기와 기존 118개 Node 테스트·TypeScript로 확인했고 새 로직 결함은 찾지 못했다.
- 로컬 개발 서버(합성 로그인·Supabase 응답, Google Fonts 차단 환경)의 Chromium에서 문서 휴지통 이동·복원, 하위 노트가 있는 노트의 이동·복원(자식이 다시 부모 아래로 돌아감), 영구 삭제를 실제 클릭으로 확인했다.
- 같은 환경에서 휴지통 검색칸이 세로로 쌓이는 문제를 발견했다. 수정 전 회귀 스크립트는 `flex-direction: column`으로 실패했고, 수정 후 보라·카세트·사이버 × 라이트/다크 × 1280/360px 12개 조합이 모두 통과했다(검색칸 한 줄, 삭제 버튼 색 = `--danger`, 가로 넘침 없음, 페이지 오류 없음).
- 이 환경에서는 Google Fonts에 접근할 수 없어 운영 빌드를 만들지 못했다. 개발 서버 표시 아이콘은 로컬 실행 중에만 끄고 커밋하지 않았다. 운영 배포 후 화면 확인은 수행하지 않았다.

## 2026-10-04 — 노트 메타 항목 강조 테두리

- 기준 main `c0309b4dfecdef390e5081dacb61b6e3b9326994`를 fetch하고 개인 노트·디자인·실제 조작 지침을 확인했다. 합성 Chromium에서 태그 입력란과 작품 체크박스의 바깥 초점 테두리가 `.notes-popover`의 여백 없는 내부 스크롤에 잘리는 것을 재현했다. 바깥 Popover의 기존 여백·높이 제한·스크롤을 쓰도록 중첩 스크롤만 제거했다.
- 긴 작품 제목이 체크박스를 압축하는 별도 문제도 실제 화면에서 발견해 체크박스의 flex 축소를 막았다. 축소 방지 회귀 검사가 수정 전 운영 빌드에서 실패하는 것을 확인했다.
- TypeScript·118개 Node 테스트·NODE_USE_ENV_PROXY=1 운영 빌드 통과. 로컬 운영 빌드의 격리된 합성 Chromium에서 보라·카세트·사이버 × 라이트/다크 × 1280/360px의 12개 조합을 검사했다. 태그의 실제 텍스트 선택·Tab 초점, 작품 연결의 선택 전후/Space 초점, 가져오기 대상 select·첨부 file 입력의 강조 테두리를 모든 스크롤 조상 경계와 비교했다. 가로 넘침 없음·런타임 오류 0, 태그/작품 저장 후 새로고침·합성 본문 보존, 긴 작품 20개 목록 끝의 Tab/Shift+Tab과 70dvh 이하 스크롤을 확인했다. [측정 증거](docs/evidence/note-metadata-focus-browser-2026-10-04.json).
- 데스크톱에서는 태그 → 가져오기 → 첨부 팝오버를 열어 둔 상태에서 다음 버튼 한 번으로 전환했다. 360px에서는 열린 팝오버가 다음 줄 버튼을 덮으므로 Esc로 닫고 다음 창을 열었다. 각 창의 Esc는 노트 본문으로 초점을 돌린다. 25개 합성 화면을 별도 실행 출력에 저장하고 표본을 직접 확인했다. [회귀 스크립트와 실행 안내](docs/personal-notes.md#검증)는 CI Node 테스트와 별도로 실행한다.
- 최종 긴 목록의 체크박스는 13×13px를 유지했다. [PR #11](https://github.com/inf1si/Kosmos/pull/11)의 타입·테스트·빌드·암호화 왕복·Vercel 미리보기 검사가 통과했고 소스 `a96b70d9e22bf04c544ea9729f09a4e9594d1fb9`의 [main CI](https://github.com/inf1si/Kosmos/actions/runs/37199087178)도 성공했다. [운영 배포](https://vercel.com/kosmos42/kosmos/7Dn9Q3fUPYBBvzBqxy3KL1Hz7X9t)는 READY로 kosmos-ashy.vercel.app에 연결됐다.
- 운영 Chromium 별도 context에서 실제 작가 로그인 후 1280/360px의 태그 입력 선택·작품 체크박스·가져오기 대상·첨부 입력 초점 테두리, 팝오버 전환/Esc 본문 복귀·새로고침·가로 넘침 없음을 확인했다. 노트/원고 저장 요청 0·AI 호출 0·런타임 오류 0. 태그는 입력 초안만 선택했고 작품 연결을 바꾸거나 사본/첨부를 추가하지 않았다. [운영 증거](docs/evidence/note-metadata-focus-production-2026-10-04.json).
- 실제 운영 내용 변경·외부 브라우저·터치 기기는 이번 검사에서 수행하지 않았다. 문서 전용 후속 커밋의 배포는 위 기능 소스 배포와 구분한다.

## 2026-10-04 — 노트·문서 공유 휴지통

- 기준 main `7ea55e5771c82c2a8ccd75ebe88bc24457eeb8eb`를 fetch하고 노트·트리·디자인·실제 조작·저장/백업 계약을 확인했다. 긴 삭제 확인을 일회 이동으로 바꾸고 계정 휴지통과 단독 복원을 구현했다.
- TypeScript·118개 자동 테스트·NODE_USE_ENV_PROXY=1 운영 빌드 통과. 추가 9개 시험은 노트/문서/AI/첨부 사본, 자식/형제/대분류 복원·후속 수정 보존·없는 작품 거절·마지막 문서 보호, 선택 영구 삭제·공유 첨부 보존·ZIP 실제 바이트 왕복·이전 백업 보존·운영과 같은 보호 SQL을 확인한다.
- 로컬 운영 빌드 합성 Chromium에서 한 번 이동·하위 보존·새로고침·검색/단독 복원과 다른 후속 편집 보존·필터/우클릭 대상·영구 삭제 취소/Esc 초점·이력 실패 차단/재시도·문서 탭/분할/공개 판본·공유 휴지통/비우기·모바일 마지막 노트/복원·마지막 문서 비활성의 9개 흐름을 확인했다. 별도 흐름에서 복원한 본문·AI 답변의 화면과 실제 첨부 다운로드 바이트, 영구 삭제 이력 저장 중 새 노트 생성 시 변경 감지 차단·양쪽 자료 보존을 확인했다. 유료 AI 호출은 없고 합성 응답/Storage만 사용했다. [브라우저 증거](docs/evidence/workspace-trash-browser-2026-10-04.json).
- 운영 Supabase에 휴지통 보호 SQL을 적용했다. 활성 트리거 O·security invoker·anon/authenticated 실행 권한 없음, security/performance advisor의 기존 지적 외 새 지적 없음을 확인했다. 실제 save_workspace RPC에서 합성 휴지통 이동·필드 누락 차단·활성 노트 복원·재이동/영구 삭제를 검사한 뒤 롤백했다. 작업 공간 해시/버전/시각·이력/요청 개수 불변, 합성 항목 없음. [DB 증거](docs/evidence/workspace-trash-db-2026-10-04.json).
- 보라·카세트·사이버 × 라이트/다크, 1280·360px의 12개 조합에서 양쪽 휴지통/영구 삭제 창 24개 화면과 취소 초점·가로 넘침·버튼 대비 최소 8.82:1을 확인했다. 300자 제목도 질문에서 앞 40자로 줄이고 화면 안에 표시했다. 런타임 오류 0·AI 요청 0. [배치·복원·변경 감지 증거](docs/evidence/workspace-trash-layout-2026-10-04.json). [PR #10](https://github.com/inf1si/Kosmos/pull/10)의 타입·테스트·빌드·암호화 왕복 검사와 Vercel 미리보기 배포가 통과했다. 소스 `e46cdae22cb5d6ed52d4fddc23adf22a091b1483`의 [main CI](https://github.com/inf1si/Kosmos/actions/runs/37197624798)도 성공했고 [운영 배포](https://vercel.com/kosmos42/kosmos/6rpUkSPGnoUmiUVKV3ZPq6eCtfH5)는 READY로 kosmos-ashy.vercel.app에 연결됐다.
- 운영 Chromium 별도 context에서 실제 작가 로그인·노트/집필실 휴지통 메뉴·기존 삭제 메뉴 제거·공유 휴지통 열기/검색·닫기 후 초점·새로고침·360px 양쪽 메뉴/화면 배치를 읽기 전용으로 확인했다. 원고/노트 저장 요청 0·AI 호출 0·런타임 오류 0. 운영 휴지통이 비어 있어 실제 항목 복원·영구 삭제/비우기는 합성 환경에서 검증했다. [운영 증거](docs/evidence/workspace-trash-production-2026-10-04.json).
- 운영 원고/노트 이동·영구 삭제와 실제 다중 기기/터치는 수행하지 않았다. 실제 Google 재로그인·AI 호출은 이번 범위에 없다. 이 문서 전용 후속 커밋의 배포는 위 기능 소스 배포와 구분한다.

## 2026-10-04 — 노트·집필실 문서 삭제

- 기준 main `ae59823c6de3b36009d87c9b3148c04897f60af3`를 fetch하고 사용법·데이터/동기화·백업·디자인·실제 조작 지침을 읽었다. 노트·문서에 삭제 메뉴가 없음을 코드에서 확인하고 구현했다.
- TypeScript·109개 자동 테스트·NODE_USE_ENV_PROXY=1 운영 빌드·문서 링크 검사가 통과했다. 추가 5개 시험은 하위/형제 순서·원본 불변·공유 첨부·공개 판본·선택 AI 대화·마지막 문서 보호, 삭제 전 이력/첨부 ZIP 왕복과 운영과 같은 보호 SQL의 삭제/복원을 확인한다.
- 로컬 운영 빌드의 합성 Chromium에서 실제 취소·Esc/우클릭·초점 복귀·복구 이력 저장 실패 차단·활성/필터 노트 삭제·하위 경로/형제 순서·새로고침·UI 이력 복원·마지막 노트 삭제 후 빠른 작성·분할 문서/원고/메모 삭제·공개 판본/AI/공유 첨부 보존·최종 문서 보호까지 10개 흐름을 확인했다. 별도 합성 흐름에서 이력 저장 중 새 노트 단축키를 입력하자 오래된 상태의 삭제가 차단되고 두 노트가 유지됐다.
- 보라·카세트·사이버 × 라이트/다크, 1280·360px의 12개 조합에서 양쪽 삭제 메뉴·확인창 24개 화면·화면 내 위치·취소 후 초점·가로 넘침과 삭제 버튼 대비 4.5:1 이상을 확인했다. 런타임 오류 0·AI 요청 0. [합성 증거](docs/evidence/document-note-deletion-2026-10-04.json).
- [PR #9](https://github.com/inf1si/Kosmos/pull/9) 검사와 소스 `6645f46267c068a4372541c67560387d828a6ac7`의 [main CI](https://github.com/inf1si/Kosmos/actions/runs/37190152898)가 성공했다. [운영 배포](https://vercel.com/kosmos42/kosmos/J9DdP3gtexxWdqS7XMpSmRTfk5va)는 READY이며 kosmos-ashy.vercel.app에 연결됐다.
- 운영 Chromium 별도 context에서 실제 작가 로그인·문서와 노트의 삭제 메뉴/확인창 열기·취소 후 초점·새로고침·360px 양쪽 확인창 배치를 읽기 전용으로 확인했다. 원고/노트 저장 요청 0·AI 호출 0·런타임 오류 0. [운영 증거](docs/evidence/document-note-deletion-production-2026-10-04.json).
- 새 SQL·데이터 형식 변경과 운영 원고/노트 삭제는 수행하지 않았다. 실제 삭제/복원 결과는 합성 계정 및 기존 보호 SQL로 검증했다. 실제 터치·다중 기기 충돌·운영 삭제와 단일 항목 복원은 미검증이다. 이 문서 전용 후속 커밋 배포는 위 기능 소스 배포와 구분한다.

## 2026-10-04 — 노트 계층·AI 대화

- main `8bc11fed7caf27d782f5e25050dc016df7e2279c`를 fetch하고 기존 문서 트리·노트·AI·저장/백업/디자인·실제 조작 계약을 읽고 구현했다.
- TypeScript·104개 자동 테스트·운영 빌드가 통과했다. 노트 이동/형제 순서·레거시 고정·정리 실행 취소 보존·잘못된 트리/깊이·AI 자료 권한/시점/길이/소속 위조·답변 적용/보존·ZIP/이력·실제 PGlite 보호 SQL을 확인했다. 합성 fetch의 실제 POST 대화 라우트에서 작가 인증→서버 노트/선택 자료→공유 예산 예약→OpenAI 응답 파싱과 제외 시 수정안 제거를 검증했다. 외부 호출·실제 키는 사용하지 않았다.
- 로컬 Chromium 합성 계정의 실제 버튼·키보드·포인터로 최상위 폴더·하위 노트/폴더 생성, 빈 본문 초점, 부모 이동·이름 변경 후 초점, 접힘/경로 및 폴더 검색, 실제 드래그·이동 뒤 본문 편집 보존 실행 취소, 아이스박스의 상위 경로, AI 시작 질문/프리셋/선택 자료/답변·수정 적용/변경 후 적용 차단, 실패 질문 유지·새로고침, 대화 하위 노트 보관·새 대화, 전체 ZIP 다운로드/복원, 기존 집필실 트리·AI 진입, 360px 이동/AI 창 Esc 초점까지 13개 흐름을 완료했다. AI 응답은 합성이다.
- 로컬 운영 빌드의 여섯 테마 × 1280/360px에서 노트 사이드바·기존 집필실 트리·노트 AI 36개 화면을 찍고 비교했다. 검색과 보기 사이 실제 간격 최소 12px, 트리/팝오버/AI 설정 창과 패널의 화면 내 배치·가로 넘침 없음을 확인했다. 페이지 런타임 오류 0. [합성·DB 증거](docs/evidence/note-hierarchy-ai-2026-10-04.json).
- 운영 Supabase에 계층·대화 보호 SQL을 설치하고 활성 트리거·security invoker·클라이언트 실행 권한 없음·새 security advisor 지적 없음을 확인했다. 실제 저장 RPC의 합성 폴더/노트/대화 저장과 계층·AI 필드 누락 차단을 검사한 뒤 전체 트랜잭션을 롤백했다. 합성 노트가 남지 않았음을 확인했고 기존 원고·저장 버전·이력·요청을 보존했다.
- [PR #8](https://github.com/inf1si/Kosmos/pull/8) 검사와 [main CI](https://github.com/inf1si/Kosmos/actions/runs/37188074899)가 성공했다. 소스 `1f1f04cab90037f41dd2a216389363ba8d403705`의 [운영 배포](https://vercel.com/kosmos42/kosmos/9oS3d64rcTKA47MUmScUebxfWANG)가 READY이며 kosmos-ashy.vercel.app에 연결됐다.
- 운영 Chromium 별도 context에서 실제 작가 로그인·노트 작업 공간, 트리와 최상위 폴더 버튼, 검색/보기 사이 실제 13px 여백, 노트 AI 대화·아이디어 확장 시작 버튼·AI 설정 창, 새로고침, 360px 사이드바/폴더 버튼/새 노트 접근을 읽기 전용으로 확인했다. 기존 원고·노트를 수정하거나 AI를 호출하지 않았다. [운영 증거](docs/evidence/note-hierarchy-ai-production-2026-10-04.json). 이 문서 전용 후속 커밋의 배포와 기능 소스 배포를 구분한다. 실제 제공자 비용·답변 품질, 실제 터치·다중 기기 오프라인 수정은 미검증이다.

## 2026-10-04 — 독립 개인 노트 구현

- main `4ec61779db51e5510185eaf5c228e14fa82e462b`를 fetch하고 이후 변경이 없음을 확인했다. 데이터·저장·백업·디자인·실제 조작 지침을 읽고 구현했다.
- TypeScript·96개 자동 테스트·NODE_USE_ENV_PROXY=1 운영 빌드가 통과했다. 추가 6개 시험은 작품 없이 노트 생성·검색·보관, 여러 작품 관계와 소속 검증, 사본·첨부 ID 분리, ZIP·이력·첨부 바이트와 공개판 제외, 이전 백업 보존, PGlite의 실제 SQL 트리거 정상/누락/없는 작품 저장을 확인했다.
- 로컬 Chromium 합성 작가에서 실제 키보드·버튼으로 빠른 작성 초점, 서식·실행 취소, 태그에서 작품 연결로 연속 팝오버 전환, 검색·수집함/아이스박스·필터, 첨부, 새로고침, 작품 사본과 참고 패널에서 원본 열기를 확인했다. 발견한 연속 팝오버 초점 문제를 수정했다. 전체 ZIP 파일 다운로드·동일 첨부 바이트 검사·UI 복원, Ctrl/Cmd+Shift+N의 빈 본문 초점까지 11개 흐름을 완료했다.
- 로컬 운영 빌드의 여섯 테마 × 1280/360px에서 편집 화면 12개와 노트 목록·플롯보드 비교 24개, 태그·작품 연결·가져오기·첨부 팝오버 48개 화면 내 위치를 확인했다. 런타임 페이지 오류 0. [합성 증거](docs/evidence/personal-notes-2026-10-04.json).
- 운영 Supabase에 보호 SQL을 설치했고 security invoker·트리거 활성화를 확인했다. 실제 저장 RPC에서 합성 노트를 추가하고 누락 저장 차단을 확인한 뒤 전체 트랜잭션을 롤백했다. 기존 작업본·이력·요청 기록은 변경하지 않았다. 보안 advisor의 기존 결과와 비교해 새 지적이 없었다.
- [PR #7](https://github.com/inf1si/Kosmos/pull/7) 검사와 소스 `659214b38b285e6b831d5290d4473b032e231243`의 [main CI](https://github.com/inf1si/Kosmos/actions/runs/37184719189)가 성공했다. [운영 배포](https://vercel.com/kosmos42/kosmos/46mcsMrtBeikafxEW591FDGrohzs)는 READY이며 kosmos-ashy.vercel.app에 연결됐다.
- 운영 Chromium 별도 context에서 실제 작가 로그인·작업 공간 동기화, 노트 공간 진입·새로고침 후 공간 유지·360px 목록 서랍·새 노트 버튼 위치를 읽기 전용으로 확인했다. 기존 원고나 노트를 생성·수정하지 않았다. [운영 증거](docs/evidence/personal-notes-production-2026-10-04.json). 실제 브라우저에서 새 노트를 서버에 남기는 시험은 수행하지 않았으며 실제 RPC는 롤백 시험으로 확인했다. 이 문서 전용 후속 커밋 배포는 위 기능 소스 배포와 구분한다. 실제 원고·계정 자료를 합성 시험에 사용하지 않았다. 외부 앱·실제 터치·여러 기기의 오프라인 동시 수정은 미검증이다.

## 2026-10-04 — Google 설정 활성화·운영 배포와 최초 연결 준비

- 사용자가 Google OAuth·수동 연결·Site URL·복귀 주소를 저장했다고 보고했다. 실제 Google 제공자 활성화·공개 회원가입 비활성을 확인했고, 기존 작가의 연결 시작 API가 정상적으로 Google 인증 URL을 반환해 수동 연결 활성화를 확인했다. 복귀 주소 등록 완료 자체는 사용자 보고 기준이다.
- [PR #6](https://github.com/inf1si/Kosmos/pull/6)의 `bb74bb2` CI·Vercel 미리보기 검사가 성공했다. main 변경이 없음을 확인하고 병합했으며, 소스 `56c65d7076f07e28f8fe3e52237150e022073df7`의 [운영 배포](https://vercel.com/kosmos42/kosmos/TJeX4KowTexidCnSaJBndhfbYvpP)가 `READY`이고 운영 도메인에 연결됨을 확인했다.
- 운영 Chromium 별도 context에서 Google 로그인 버튼 표시, 실제 기존 이메일·비밀번호 로그인, 기존 작가 작업 공간 불러오기와 클라우드 동기화 표시, 로그인 계정 팝오버·연결 버튼을 확인했다. 연결 버튼 클릭 후 `accounts.google.com` 인증 화면으로 이동했고 `redirect_uri_mismatch`가 없었다. 실제 원고·계정 identity를 변경하지 않았다. [운영 확인 결과](docs/evidence/google-login-production-2026-10-04.json).
- 작가 허용 목록 1명·Google identity 연결 0명을 읽기 전용으로 확인했다. 실제 Google 계정 선택·동의는 계정 소유자가 최초 한 번 수행해야 한다. 승인 후 같은 작가 UUID·원고·Google 로그인·새로고침을 추가 확인한다.
- 이 문서 갱신 이후의 문서 전용 커밋 배포는 위 소스 배포 확인과 구분한다. [최초 연결 순서](docs/google-login.md).

## 2026-10-04 — Google 집필실 로그인·기존 작가 연결

- 후속 설정 확인: 사용자의 OAuth 설정 저장 보고 후 실제 `/auth/v1/settings`에서 Google 활성화·공개 회원가입 비활성을 확인했다. 기존 작가 세션을 갱신하고 연결 시작 요청을 보냈으며 `manual_linking_disabled`가 반환돼 수동 연결 비활성을 확인했다. Google 연결·동의는 수행하지 않았다. 최초 제공자 비활성 확인과 이후 활성화를 구분한다. 허용 복귀 주소 저장·실제 Google 승인·운영 배포는 남아 있다.

- 기준 main `a9865fe`의 최신 변경·계정 연결 공식 문서·디자인·조작 검증 지침을 읽고 Google 로그인, 계정 연결 팝오버, PKCE 복귀를 구현했다.
- TypeScript와 **90개 자동 테스트**를 통과했다. 추가 시험은 작가 권한 없이 연결 시작 거절, 비활성/연결 오류 재시도, 다른 UUID·만료·Google 미연결 복귀 거절을 확인한다.
- `NODE_USE_ENV_PROXY=1 pnpm build`로 운영 빌드가 성공했고 `/auth/callback`을 생성했다. 이 프록시 설정은 클라우드 빌드의 외부 폰트 요청에만 적용했다.
- 실제 운영 Supabase 설정 조회에서 Google 비활성·공개 회원가입 비활성을 확인했다. 작가·원고·DB 권한·Drive 설정을 바꾸지 않았다.
- Chromium 별도 context의 합성 작가·mock Supabase 응답으로 Google 비활성 안내·기존 비밀번호 폼 유지, 연결 시작 오류 재시도, PKCE 코드 교환·같은 UUID 연결·원고 불러오기·새로고침, 승인 취소 후 기존 세션 복귀와 Google 로그인 왕복을 실제 버튼으로 확인했다. 런타임 페이지 오류 0. 로그인·계정 팝오버의 여섯 테마 × 1280/360px **24개 화면**에서 버튼·팝오버의 화면 내 배치와 계산된 넘침을 확인했다. [합성 검증 결과](docs/evidence/google-login-2026-10-04.json).
- localhost 별도 브라우저 context에서 실제 작가의 이메일·비밀번호 입력 → 집필실 열기 → 기존 작가 작업 공간·클라우드 동기화 표시를 확인했다. 원고를 수정하지 않았고 자격 증명을 증거에 기록하지 않았다.
- 360px의 실제 로그인 세션에서 상단 계정 버튼이 화면 안에 있고, 클릭으로 팝오버가 열리며 Esc로 닫히는 것을 추가 확인했다. 이 확인에서도 원고·계정 연결을 변경하지 않았다.
- 실제 Google 동의, 다른 이메일 identity의 운영 연결, 실제 Google 로그인, 다른 기기·터치와 운영 배포는 아직 확인하지 않았다. [설정·최초 연결](docs/google-login.md).

## 2026-10-04 — Claude 편집 보완 검토·실제 조작 완료 기준

- 기준 main [dd8e1fb](https://github.com/inf1si/Kosmos/commit/dd8e1fb9694f1bbf7519d00c174efbaadb817197)의 19개 변경 파일을 이전 64ef73e와 비교했다. 크기 입력/목록과 선택 서식, 전역 CSS에 의해 숨겨진 목록 기호, 각주 카드, 팝오버 닫힘/초점 전환과 스키마·판본·교환 경계를 검토했다. 기존 기능 소스를 변경하지 않았다.
- [해당 main CI](https://github.com/inf1si/Kosmos/actions/runs/37143639271)의 로그에서 문서 34개·내부 링크 329개, 87개 테스트·실패 0, 타입 검사·운영 빌드와 age 왕복 성공을 확인했다. [Vercel 배포](https://vercel.com/kosmos42/kosmos/7aCrJZwDLrPvAngqvLuAZ24yUHGc)도 성공했다. 이번 문서 변경에서 로컬 기능 테스트를 다시 실행했다는 뜻은 아니다.
- 로그인된 운영 집필실의 임시 탭, 카세트 라이트에서 크기 목록 16개·현재 18px 표시, 목록 모양 9종 메뉴, 각주 카드의 번호 1과 기본 title 제거를 확인했다. 크기→문단→찾기→표→문자→특수문자→목록→크기를 한 번씩 눌러 전환할 때 팝오버 하나만 열렸고, Esc 후 원고에 초점이 돌아왔다. 문서 가로 넘침·콘솔 오류 없음. 원고·보기 설정·게시·AI 호출은 변경하지 않았고 임시 탭을 닫았다.
- 선택 크기 변경·목록 실제 삽입·되돌리기·새로고침·공개 독서 페이지의 새 서식은 이번 운영 점검에서 조작하지 않았다. 기존 Claude 로컬 36개 조작 × 여섯 테마 기록과 이번 CI·운영 점검은 별개다. 실제 외부 앱 업로드·기기 간 동시 편집도 미검증이다.
- [실제 조작 검증](docs/interaction-verification.md)을 만들고 AGENTS·유지 규칙·디자인 체크리스트·문서 목차를 연결했다. 문서 규칙은 자동 브라우저 테스트가 아니며 이후 작업에서 수행한 결과만 기록한다.
- 이번 문서 변경의 링크·변경 범위 검사에서 문서 35개·내부 링크 341개, 오류 0을 확인했다. 기능 소스·의존성을 바꾸지 않았으므로 로컬 기능 테스트 전체를 반복 실행하지 않았다.

## 2026-10-04 — 원고 편집 도구 확장

- 최신 main 33e8bb2의 팝오버·그래프 디자인을 바탕으로 구현했다. TypeScript·전체 **86개 자동 테스트**·Next.js 운영 빌드(Turbopack, 실제 Google Fonts 다운로드) 통과. 새 테스트 9개는 서식/표의 스키마·공개판·전체 ZIP·HTML/Markdown/ENEX 왕복, 독서 HTML·CSS 제한, 서식 경계/한글 어절/각주/정규식 기호 검색, 문자 그대로 모두 치환·한 번 실행 취소, 표 행열·병합분할과 통계를 확인했다.
- 합성 localhost Auth/PostgREST 계정에서 함렛·22.5px, 줄간격 1.5, H₂O·c²·강조, 특수문자 ∞, 2×3 표 입력·행 추가(2→3)·실행 취소(3→2), alpha/Alpha 두 곳을 HTML 태그가 있는 문자열 그대로 치환·한 번 실행 취소를 확인했다. 새로고침 후 글꼴·크기·첨자·강조·줄간격·표가 유지됐다.
- 실제 작가 원고·운영 DB·AI 호출을 변경하지 않았다. 실서비스 기기 간 동시 편집, 실제 외부 앱 업로드, 터치 셀 선택은 미검증이다. 여섯 테마 검증은 아래에 기록했고, 최종 문서 검사·배포 결과는 완료 후 추가한다.

- 보라·카세트·사이버 × 라이트·다크 각각 1280px·360px에서 본문·표·문단 팝오버를 확인했다. 전체 문서 가로 넘침 없음, 모바일 팝오버 48~348px, 선택한 22.5px 유지. [측정 기록](docs/evidence/editor-tools-2026-10-04.json). 문자·문단 창은 처음 열 때 창 자체에 초점을 두어 첫 아이콘 툴팁이 제목을 가리지 않게 했다. Tab으로 도구 이동·Esc 복귀를 제공한다.
- 셀 경계를 실제 드래그해 첫 열 271px 저장을 확인했다. 문서 메뉴의 위로 옮기기 후 순서 변경·문서 정리 되돌리기로 원래 순서 복구, 조작 도움말·위치 저장 성공 문구 0개를 확인했다.


- 최종 TypeScript 검사·전체 86개 자동 테스트·실제 Google Fonts를 사용한 Next.js 운영 빌드 통과. 문서 34개·내부 링크 329개와 기능 변경 범위의 필수 갱신 규칙이 통과했다.

- 기능 소스 [`3487c5f`](https://github.com/inf1si/Kosmos/commit/3487c5ff3a3910e969618dec44a2756d89fd365f)를 main에 커밋·푸시했다. [GitHub CI](https://github.com/inf1si/Kosmos/actions/runs/37140505161)(문서 갱신·타입·86개 테스트·운영 빌드·age 왕복)와 [Vercel 운영 배포](https://vercel.com/kosmos42/kosmos/Cjm4DqPA8fAjD6f7vPUd7Q8Gk3rH)가 성공했다.
- 로그인된 운영 집필실의 임시 탭에서 글꼴 16종, 크기 10~72px/0.5px, 문자·문단·표·특수문자·검색 도구, 조작 도움말 제거를 확인했다. 문단·표 삽입 팝오버를 열고 닫았으며 본문 검색 2개와 강조 2개가 일치했다. 가로 넘침·콘솔 오류가 없었다. 실제 원고·표·보기 설정·게시·AI 키를 변경하지 않았고 확인 탭은 닫았다. 이 완료 기록의 문서 커밋은 위 기능 배포와 구분한다.

## 2026-10-04 — 문서 그래프 디자인 정리

- 로컬 클라우드 컨테이너(`next dev`, 기기 저장 미리보기 예시 작품)에서 TypeScript 검사와 **77개 자동 테스트**(칩 간격 기준으로 갱신한 그래프 배치 시험 포함)가 통과했다. 운영 빌드는 이 환경에서 Google Fonts 접속이 막혀 PR의 CI·Vercel 미리보기로 확인한다.
- Playwright Chromium에서 칩 선택, 칩 드래그(120px 이동), 빈 곳 드래그로 화면 이동, 필터 팝오버의 메모 해제(문서 7→6), Ctrl+Enter와 두 번 누르기로 문서 열기를 확인했다.
- 보라·카세트·사이버 × 라이트·다크 1280px에서 전체 보기, 필터 팝오버, 주변 연결 화면을, 보라 라이트·사이버 다크 360px에서 전체 보기를 플롯보드와 나란히 대조했다. 360px에서 칩이 겹치지 않고 가로 넘침이 없었다.
- 실제 작가 원고·운영 배포는 사용하지 않았다. 문서 200개 규모의 실제 화면은 자동 배치 시험으로만 확인했다.

## 2026-10-04 — 모달을 팝오버·메뉴로 정리

- 로컬 환경(클라우드 컨테이너, Supabase 변수 없는 기기 저장 미리보기, `next dev`)에서 TypeScript 검사와 **77개 자동 테스트**가 통과했다. 운영 빌드는 이 환경에서 Google Fonts 접속이 막혀 실행하지 못했고(변경 전 main도 같은 오류) CI 결과로 확인한다.
- Playwright Chromium으로 기본 예시 작품에서 확인했다. 대분류 `+` 팝오버로 문서 생성, 우클릭 메뉴 → 이름 변경 → 행 안 입력·Enter 저장, `…` → 하위 폴더 추가 팝오버의 입력칸 초점과 Esc 후 원래 행 `…` 초점 복귀, 키보드 Enter로 `…` 메뉴 열기(항목 6개)를 확인했다. 독자 화면 설정 카드는 Esc 후 원래 링크로 초점이 돌아왔다.
- 보라·카세트·사이버 × 라이트·다크를 1280px에서 트리 메뉴·이동 팝오버·각주·설정집 연결 화면으로, 독자 읽기 설정·설정 카드를 여섯 조합 1280px과 보라 라이트·사이버 다크 360px에서 대조했다. 360px 집필실 사이드바에서 트리 메뉴·만들기·이동 팝오버가 화면 안에 들어왔다. 호버 전 손잡이·`…` 숨김과 호버 시 표시를 확인했다.
- 실제 작가 계정·원고·AI 호출·운영 배포는 사용하지 않았다. 실제 터치 기기의 길게 누르기 메뉴와 `hover: none` 표시는 확인하지 않았다.

## 2026-10-03 — 문서 통계·표시 기준

- 공백·탭·NBSP·줄바꿈, Unicode 이모지·결합 문자, 목록·인용·hardBreak의 단어 경계, 각주 본문·빈 문단·제목 서식, 원고만 합하는 범위와 합계 원고지 환산, 이전/손상된 표시 설정을 자동 검사했다. 선택 문단 일부·문단 간 범위·빈 선택도 검사했다.
- 합성 Auth/PostgREST 계정에서 다섯 기준 전환, 새로고침 유지, 글꼴·크기 보존, 분할 창의 기준 공유와 각 문서 집계, Escape 후 원래 버튼 초점 복귀를 확인했다. 일부 선택은 3자/공백 포함 4자/1어절/1문단으로 계산했다. 본문 3글자 추가로 418→421자, 실행 취소로 418자 복귀를 확인했다. 실제 작가 원고·계정·AI 호출은 사용하지 않았다.
- 보라·카세트·사이버 × 라이트·다크를 각각 1280px과 360px에서 화면과 실제 palette/mode 속성으로 대조했다. 360px의 선택 영역 포함 4열 표와 내부 스크롤은 가로 폭을 넘지 않았다. 임시 iframe·개발 헤더는 제거하고 운영 `X-Frame-Options: DENY`를 복원했다. [측정 결과](docs/evidence/document-statistics-2026-10-03.json).
- 의존성·lockfile·SQL·작가 권한·원고 저장 형식은 변경하지 않았다. [집계 기준](docs/document-statistics.md). 최종 자동 검사와 운영 배포 확인은 아래에 이어 기록한다.
- 선택 시 도구 모음의 다섯 기준이 3자/공백 포함 4자/1어절/1문단/1매로 전환하고 해제 시 418자로 돌아오는 것을 확인했다. 360px 여섯 테마의 ‘선택’ 표시는 문서 밖 가로 넘침 없이 제공한다. 좁은 도구 모음은 기존 이동 버튼으로 탐색한다.
- 2026-10-04 최종 TypeScript 검사·**77개 자동 테스트**·Next.js 운영 빌드(`--webpack`) 통과. 문서 **33개·내부 링크 308개**와 기능 변경 범위의 필수 문서 갱신 검사 통과.
- 기능 소스 [`4793ad9`](https://github.com/inf1si/Kosmos/commit/4793ad96958fc52cedee31f904b185f0bc7e67f3)를 main에 반영·푸시했다. [GitHub CI](https://github.com/inf1si/Kosmos/actions/runs/37131977637)와 [Vercel 운영 배포](https://vercel.com/kosmos42/kosmos/CCZ8QaRt2mPXybqDHMPedZYdoCA9)가 성공했다.
- 로그인한 운영 집필실의 임시 탭에서 통계 창·다섯 기준 메뉴·각주 개수와 작품 합계를 확인했다. 실제 마우스 드래그로 3자/공백 포함 4자/1어절/1문단을 선택해 도구 모음과 상세 표가 일치하고, 해제하면 418자로 복귀함을 확인했다. 1280px 가로 넘침·콘솔 오류 없음. 실제 본문·보기 설정·게시·AI 키는 수정하지 않았고 사용자의 기존 탭을 유지했다.

## 2026-10-03 — SF 프롬프트 고도화·프리셋 동기화·문서 감사

- 기본 한국어 SF 출판소설 지침에 중단편/장편의 호흡, 시점·인물 지식, 의도한 공백·불신 가능한 서술, 시간·통신 지연·기술 비용, 설정 충돌의 조건부 판정과 서로 다른 구상 대안의 서사 비용을 추가했다. OpenAI·Claude·Gemini 일반 프롬프트 가이드와 Google Cloud 창작 프롬프트 원칙을 참고했으며 실제 제공자 품질 비교는 하지 않았다.
- 기본 프리셋 6종과 사용자 프리셋 최대 20개, 생성·수정·사본·선택 적용·기본값 재설정·삭제 전 복구 지점을 구현했다. 프리셋은 작업 공간·클라우드·전체 ZIP에 포함하고 공개 판본·문서 교환·API 키에서는 제외한다. 이전 백업의 프리셋 필드가 없으면 현재 라이브러리를 유지하며, 이전 브라우저 지침은 명시적으로 불러와 저장한다.
- 003 보호 마이그레이션을 추가하고 PGlite에서 이전 클라이언트가 aiPreferences를 제거하는 저장을 거절하는 계약을 확인했다. 운영 Supabase에 003을 적용하고 `preserve_ai_preferences`의 활성 상태 `O`를 확인했다. 기존 원고·작가 권한은 변경하지 않았다.
- TypeScript 검사, 자동 테스트 **71개**, Next.js 운영 빌드(`--webpack`)가 통과했다. 로컬 의존성 junction 때문에 webpack을 사용하며 의존성·lockfile은 변경하지 않았다. Node `uv_os_get_passwd ENOMEM`이 발생한 샌드박스 재시도 이후 권한을 확장한 동일 테스트 실행에서 71개 모두 통과했다. 문서 검사기는 내부 링크·앵커·대소문자와 기능 변경 시 필수 갱신 파일을 검사한다.
- 합성 Auth/PostgREST 서버에서 다른 origin의 별도 브라우저 저장 영역으로 프리셋을 다시 읽고 새로고침 유지, 동시 편집의 오래된 저장 차단·사본 저장을 확인했다. 실제 작가 계정·원고·AI 키·제공자 호출은 사용하지 않았다.
- 실제 360px iframe에서 보라·카세트·사이버 × 라이트·다크의 AI 설정을 확인했다. 프리셋 선택·이름·4,000자 입력·저장/사본/재설정 버튼과 내부 스크롤이 폭을 넘기지 않았다. 임시 iframe 페이지·개발용 SAMEORIGIN 헤더는 제거했고 운영 X-Frame-Options: DENY를 복원했다.
- 같은 합성 계정으로 1280px 데스크톱의 여섯 테마를 확인했다. 프리셋 본문·선택/저장/사본/재설정과 키보드 초점이 유지되며 가로 넘침이 없었다. 모바일·데스크톱에서 실제 palette/mode 속성과 화면을 함께 대조했다. [비밀값 없는 측정 결과](docs/evidence/ai-presets-2026-10-03.json).
- 문서 검사에서 문서 32개·내부 링크 300개가 통과했다. 기능 변경 목록의 필수 문서 갱신도 배포 CI에서 검사한다.

[프롬프트 설계·평가](docs/ai-prompts.md) · [문서 감사](docs/documentation-audit-2026-10-03.md) · [유지 규칙](docs/maintenance.md)

기능 소스 [`eb009f6`](https://github.com/inf1si/Kosmos/commit/eb009f6f0ebb4ea8343505cbe3e0ec54a7da4a35)를 main에 커밋·푸시했다. [GitHub CI](https://github.com/inf1si/Kosmos/actions/runs/37128746043)(문서 갱신·타입·71개 테스트·운영 빌드·age 왕복)와 [Vercel 배포](https://vercel.com/kosmos42/kosmos/3E5MRe1q6anewM6Sc2gE5xBGCYtx)가 성공했다.

로그인한 운영 집필실의 새 임시 탭에서 AI 대화의 기본 6종 메뉴, AI 설정의 새 프리셋·선택 적용·이름·1,534자 기본 지침·4,000자 제한·사본·재설정과 계정 동기화 안내를 확인했다. 1280px 가로 넘침과 콘솔 오류가 없었다. 실제 원고·프리셋·키 저장·게시·AI 호출은 하지 않았고 사용자의 기존 탭을 유지했다. 이 완료 기록의 문서 커밋은 위 기능 소스 배포와 구분한다.

## 2026-10-03 — 문서 트리·폴더·사용자 대분류

- 새 단위 테스트: 이전 자료의 결정적 초기 폴더·문서 순서, 하위 묶음 이동·UUID/본문/부·장 유지, 순환/깊이/잘못된 부모 거절, 정리 되돌리기 후 본문 유지, ZIP/복구 이력, MD/HTML 전체·부분·기존 작품 추가의 계층·새 ID 왕복.
- PGlite의 실제 SQL: `002` 두 번 적용 시 트리거 하나, 기존 RPC/RLS/기준 버전 검사 유지, 이전 클라이언트의 트리 제거 거절과 서버 payload·version 보존, 변환한 이전 백업 수용.
- localhost의 합성 계정으로 사용자 대분류·문서/폴더 생성, 하위·다른 대분류·앞/뒤 드래그, 자기 자식 이동 거절, 이동 폼·순서·정리 되돌리기, 검색의 상위 경로·저장 후 새로고침을 확인했다. 운영 원고는 이 시험에서 변경하지 않았다.
- 1280×720에서 세 색 계열 × 라이트·다크 트리를 확인했다. 360×680의 같은 localhost iframe에서 실제 모바일 media query·사이드바·이동 폼을 여섯 조합으로 확인했다. 트리 가로 넘침 없음, 폼 폭 332px/좌우 여백 14px. 모바일 폴더 이름 변경·이동·되돌리기, 폼 Escape 후 사이드바 유지·원래 버튼 초점 복귀도 확인했다. 물리 터치 기기·대규모 자료 성능은 포함하지 않는다.
- iframe 검증은 합성 localhost 개발 서버에서만 임시 SAMEORIGIN 헤더를 사용했다. 임시 페이지를 제거하고 기존 `X-Frame-Options: DENY` 설정을 복원했다. 의존성·lockfile·운영 보안 헤더는 변경하지 않는다.
- 운영 Supabase에 `002`를 적용했고 `preserve_document_navigation`의 활성 상태 `O`를 확인했다. 기존 payload와 작가 권한은 변경하지 않았다.

[문서 트리 사용법](docs/document-navigation.md), [측정 결과](docs/evidence/document-navigation-2026-10-03.json). 최종 TypeScript 검사·63개 테스트·Next.js 운영 빌드가 통과했다. 로컬 의존성 junction 때문에 `--webpack`으로 빌드했으며 의존성·lockfile은 변경하지 않았다. 기능 소스 [`c3f26c7`](https://github.com/inf1si/Kosmos/commit/c3f26c7680cfb21eaf3377c75962279e08fad54d)를 main에 커밋·푸시했다. [GitHub CI](https://github.com/inf1si/Kosmos/actions/runs/37117975763)(타입·63개 테스트·운영 빌드·age 왕복)와 [Vercel 배포](https://vercel.com/kosmos42/kosmos/EddbH1jvHApgEDynyvoPpc4smkSU)가 성공했다.

로그인한 운영 집필실의 새 임시 탭에서 기존 12개 문서와 초기 폴더 2개·기본 대분류 3개, 하위 문서/폴더 메뉴·이동 폼의 전체 경로/형제 위치·대분류 이름/기본 종류 폼을 확인했다. 이동 폼에 자기 자신은 부모 후보로 나오지 않고, 취소 후 대분류 버튼으로 초점이 돌아왔다. 1280px 가로 넘침·콘솔 오류가 없었다. 실제 운영 문서 생성·이동·편집·게시·AI 호출은 하지 않았다. 사용자가 열어둔 기존 탭은 그대로 유지했다. 이 완료 기록의 문서 커밋은 위 기능 소스 배포와 구분한다.

## 2026-10-03 — 문서 그래프

- TypeScript·53개 자동 테스트 통과. 새 그래프 테스트 6개로 작품 범위·삭제/자기 참조·중복 링크, 정확하고 유일한 시점 인물, 방향을 함께 탐색하는 1~3단계 이웃과 필터, 큰 지도 표시 제한·중심 유지·끝점 무결성, 문서 순서와 무관한 유한 좌표와 분리된 배치, 연결된 인물 주변의 한글 제목 간격을 확인했다.
- localhost 합성 계정의 7개 문서·4개 관계로 선택·문서 열기·뒤로 이동·두 번 누르기, 전체/주변 보기·범위·시점 제외·검색 빈 결과·초기화, 노드 드래그와 배경 이동(50px/20px), 키보드 이동·확대를 확인했다. 실제 운영 원고나 AI 호출은 이 시험에 사용하지 않았다.
- 보라·카세트·사이버 × 라이트·다크를 1280×900, 360×780에서 시각 확인했다. 페이지 폭은 각각 1280/360px로 가로 넘침이 없다. 모바일 정보 패널은 지도 아래에서 스크롤하고, 확장한 주변 보기·필터의 한글 문구가 가로로 읽힌다. 화면을 좁히면 활성 그래프 탭이 보이는 위치로 이동한다.
- 새로고침 후 화면에서 새 런타임 오류가 없음을 확인했다. 개발 중 CSS HMR과 effect 의존성 배열 변경으로 발생한 개발 도구 오류는 새로고침 후 재현되지 않았다.
- 원고 본문의 기존 링크·시점 값을 읽어 계산하며 DB·공개 데이터·백업 형식·의존성은 변경하지 않았다. 배치·필터는 임시다. 전체 지도 표시 한도(200개 문서/800개 연결)는 자동 검사했고 230개 문서·다수 연결로 제한 안내의 조건과 중심 유지도 검증했다.

[비밀값 없는 측정 결과](docs/evidence/document-graph-2026-10-03.json), [사용법과 경계](docs/document-graph.md). Next.js 운영 빌드가 통과했다. 로컬 의존성 junction 때문에 `--webpack`으로 확인했다.

기능 소스 [`955a197`](https://github.com/inf1si/Kosmos/commit/955a197d0622798817065c6b30b1b01c910c8240)와 제목 간격 보강 [`7ffb0be`](https://github.com/inf1si/Kosmos/commit/7ffb0be820363bceccf77242db1f8385ca3c3525)를 main에 커밋·푸시했다. 최종 소스의 [GitHub CI](https://github.com/inf1si/Kosmos/actions/runs/37113198502)(타입·53개 테스트·운영 빌드·age 왕복)와 [Vercel 배포](https://vercel.com/kosmos24/kosmos/3LbQkJ29XTVGkk3tMv7SfLkhpS8o)가 성공했다. 로그인한 운영 집필실에서 그래프 메뉴·12개 노드·6개 관계·제목 배치·문서 정보·원본 열기·뒤로 이동을 확인했다. 마지막 측정 시 페이지 폭은 939px로 가로 넘침이 없다. 운영 원고·키·설정을 수정하거나 AI를 호출하지 않았다. 이 완료 기록을 반영하는 문서 커밋은 기능 소스 배포와 구분한다.

## 2026-10-03 — 집필실 AI 연결·시스템 프롬프트

- TypeScript와 자동 테스트 47개가 통과했다. 기존 저장·백업·공개·문서 교환·AI 테스트를 유지하며 개인 키 보관과 시스템 프롬프트 테스트 5개를 추가했다.
- AES-256-GCM의 무작위 암호문, 작가·제공자 구분, 30일 만료, 변조, 서버 암호화 비밀 교체를 검사했다. 상태·오류·저장 응답은 키를 반환하지 않는다.
- 저장·모델만 변경·해제 응답의 HttpOnly·Secure·SameSite=Strict·호스트 전용·30일·no-store, 8KiB 입력 한도, 비로그인·다른 Origin·JSON 아닌 요청·처음 연결의 빈 키·암호화 미설정 차단을 확인했다.
- 브라우저 연결 우선과 손상된 쿠키의 서버 키 자동 전환 차단, Next.js 프록시 내부 주소 대신 요청 Host와 프로토콜을 비교하는 동일 출처 검사를 확인했다. X-Forwarded-Host만 바꿔 교차 출처를 허용할 수 없다.
- 세 제공자의 공식 요청 지침에 사용자 프롬프트를 전달하며 빈 값은 기본값, 4,000자 초과는 거절하고 자료·응답 규칙은 유지하는지 모의 요청으로 검사했다.
- localhost의 합성 Auth·PostgREST 계정으로 OpenAI·Claude·Gemini 연결 저장·해제, 키 칸 초기화, 키를 비운 모델 변경, 새로고침 후 모델·프롬프트 유지, 빈 프롬프트·기본값 불러오기·저장을 확인했다. 실제 Supabase 계정이나 제공자 키로 이 시험을 수행하지 않았다.
- 보라·카세트·사이버 × 라이트·다크의 설정 창을 1280×900과 360×780에서 시각 확인했다. 360px 대화상자 폭은 332px이고 페이지 폭은 360px로 가로 넘침이 없다. 내부 스크롤로 프롬프트·저장 버튼에 도달한다. 주요 버튼은 하나다. 모바일 Escape로 설정만 닫고 AI 설정 진입 버튼으로 초점이 돌아온다.

[비밀값 없는 측정 결과](docs/evidence/ai-settings-2026-10-03.json). Next.js 운영 빌드가 통과했다. 로컬 node_modules junction 때문에 `--webpack`으로 확인했으며 의존성·lockfile은 변경하지 않았다. 실제 제공자 키가 없으므로 키 유효성·AI 답변·지연·과금은 이 검증에 포함되지 않는다.

소스 [`a670dc3`](https://github.com/inf1si/Kosmos/commit/a670dc3e2f095c171bc365e75409203468a432ee)를 main에 반영했고 [GitHub CI](https://github.com/inf1si/Kosmos/actions/runs/37098166393)의 타입·47개 테스트·운영 빌드·age 왕복과 [Vercel 배포](https://vercel.com/kosmos24/kosmos/3eL8pjyVY8fZAmUAfuCriajwR6iW)가 성공했다. 로그인한 [운영 집필실](https://kosmos-ashy.vercel.app/studio)의 AI 설정에서 제공자 3종·모델·마스킹 키 입력·4,000자 기본 시스템 프롬프트·저장 버튼, 키 입력 활성화를 확인했다. 운영 원고·키·프롬프트를 변경하거나 AI를 호출하지 않았다. 이 완료 기록을 남기는 문서 커밋과 기능 소스 배포를 구분한다.

## 2026-10-03 — 분류 선택·원고 글꼴·AI 대화

TypeScript 검사, **42개 자동 테스트**, Next.js 운영 빌드가 통과했다. Windows의 로컬 의존성 junction이 Turbopack 루트 밖에 있어 로컬 개발·빌드는 `--webpack`으로 확인했다. 설치 의존성과 lockfile은 변경하지 않았다.

- 분류·시점 선택은 직접 입력과 목록을 함께 제공한다. 기존 값이 있는 분류에서도 삼각형으로 전체 목록이 열리고, 검색·방향키·Enter·Escape를 확인했다. 기존 native datalist를 대체했다.
- 고운바탕·본명조·나눔명조·IBM Plex 고딕·본고딕·나눔고딕·시스템 글꼴의 선택과 계산된 family, 크기·새로고침 유지·글꼴 화면을 확인했다. 빌드 시 Google의 공식 글꼴을 내려받아 Next.js가 자체 제공한다. 원고 전용 CSS 변수이며 공개 독서 설정은 변경하지 않았다.
- 로컬 합성 작업 공간과 합성 AI 응답을 ZIP으로 가져와 문서별 대화 표시, 수정안의 즉시 편집기 반영·오래된 버전 적용 차단·새로고침 유지, 대화 메모 보관·복구 지점 후 새 대화를 확인했다. 실제 작가 원고나 유료 AI 호출을 이 시험에 사용하지 않았다.
- 제공자 세 곳의 이전 질문·답변 역할, 선택 자료의 작품 범위·버전·길이, 인증 없는 채팅의 401, ZIP 대화 왕복·이전 데이터 호환·공개 판본 제외를 자동 검사했다.
- 1280×900 및 360×780에서 보라·카세트·사이버 × 라이트·다크의 화면과 DOM을 확인했다. 가로 넘침이 없고 AI 입력창이 보이며, 데스크톱 참고 패널은 원고 옆에 배치된다. 모바일 도구 이동(0→240px), 사이드바 Tab 순환·Escape 닫기·버튼으로 초점 복귀, 참고 패널 Escape·확장 자료 목록도 확인했다.

[비밀값 없는 측정 결과](docs/evidence/ux-2026-10-03.json). 실제 AI 키·모델·응답 품질·과금, 한국어 IME 실제 조합, 다른 기기의 대화 동기화는 추가 검증이다.

소스 [`a804e4b`](https://github.com/inf1si/Kosmos/commit/a804e4bbd8a369e992a4d8c5a74a4d105232c8b2)를 main에 반영했고 [GitHub CI](https://github.com/inf1si/Kosmos/actions/runs/37094310660)의 타입·42개 테스트·기본 운영 빌드·age 왕복이 성공했다. [Vercel 배포](https://vercel.com/kosmos24/kosmos/EBDc5Y9iSEoyBSXMPMGjfnAJMse9)도 완료됐다. 로그인한 [운영 집필실](https://kosmos-ashy.vercel.app/studio)에서 클라우드 동기화 상태, 기존 분류의 목록 열림, 글꼴 7종과 나눔명조→고운바탕 전환, 원고 옆 AI 대화·추천 6종·자료 개수·API 키 미설정과 전송 차단을 확인했다. 운영 원고를 수정하거나 실제 AI 요청을 보내지 않았다. 이번 이후의 문서만 변경한 커밋은 이 소스 배포 확인과 구분한다.

2026-10-01. 원고는 예시 데이터로 검증했습니다. 이후 사용자 Supabase 대시보드에서 초기 스키마를 설치하고 익명 API 접근을 확인했습니다. 실제 운영 원고는 사용하지 않았습니다. 이후 첫 배포에서 작가 로그인 세션과 샘플 원고의 서버 저장·게시를 확인했습니다. [문서 목차](docs/README.md) · [현재 구현 상태](docs/status.md) · [검증 재현 안내](docs/operations.md).

TypeScript 검사와 최종 운영 빌드가 통과했습니다. 클라우드 미설정 운영 빌드는 집필실과 기기 저장 모드를 열지 않으며, AI 미설정 요청은 503으로 응답함을 실제 브라우저에서 확인했습니다.

## 코드·백업·데이터베이스

6개 테스트 통과:

- ZIP에서 주석·설정 관계·판본·현재 및 과거 첨부의 실제 바이트 복원.
- 파일 변조, 누락된 첨부, 알 수 없는 백업 거절.
- 초안 수정 및 비공개 설정과 공개 판본의 분리.
- AI 수정에서 각주·설정 링크 보존, 중복 인용 적용 거절.
- PostgreSQL의 작가 권한, 다른 계정과 익명의 접근 차단.
- 저장 기준 버전 비교, 요청 재전송의 중복 방지, 공개 판본 고정, AI 호출 한도.

DB 검증은 PGlite PostgreSQL 엔진에서 Supabase의 auth.uid 및 storage 테이블을 시험용으로 구성해 실행했습니다. 실제 Supabase Auth·Storage·Realtime 서비스 연결을 검증한 결과는 아닙니다.

## 실제 브라우저

Edge의 별도 테스트 브라우저에서 10개 흐름 통과, 실행 오류 없음. 당시 [흐름 결과 요약 JSON](docs/evidence/local-browser-2026-10-01.json)을 보관했습니다. JSON은 수행 결과 요약이며 전체 콘솔 로그나 자동화 스크립트는 아닙니다.

1. 새로고침 후 원고 복구.
2. 각주와 실제 이미지 첨부 저장.
3. 분할 편집과 키보드 폭 조절.
4. 공개 판본의 각주 미리보기·이동·복귀.
5. 작품별 공개 설정 연결과 비공개 본문 제외.
6. 초안 수정 후 공개 판본 유지.
7. ZIP 내려받기·무결성 확인·현재 원고 보관·전체 복원.
8. 작품 생성과 작품 간 원고 범위 분리.
9. 1512px 및 360px에서 집필실·서재·독서·설정집 표시, 문서 전체의 가로 넘침 없음.
10. 변경 알림이 누락된 상황에서도 오래된 창의 덮어쓰기 차단, 양쪽 작업 보존과 선택 복원.

## 남은 운영 검증

작가 계정·허용 목록, Vercel GitHub 연결·배포, 기본 로그인·저장·샘플 독서는 확인했습니다. 다른 기기의 첨부 다운로드·오프라인 충돌, 운영 ZIP 파일의 내려받기·복원, 실제 AI 응답과 비용 한도는 후속 검증 범위입니다.

초기 구현에는 자동 외부 백업이 없었습니다. 이후 추가한 코드와 미연결 경계는 아래 0.2.0 검증을 따릅니다. 완전한 오프라인 앱은 미구현입니다. 현재 자동 복구 지점은 열린 집필실에서 생성하며, ZIP은 작가가 내려받습니다.

## 문서 정리의 확인 범위

같은 날짜의 문서 정리에서는 앱 소스·SQL을 변경하지 않았습니다. 기존 검사 결과를 새로 실행한 결과처럼 기록하지 않습니다. [문서 검사 결과](docs/evidence/documentation-2026-10-01.json)에 내부 파일 링크·코드 펜스·SQL 객체·환경 변수 포함 여부를 기록했습니다. 참조 자료와 소스 ZIP 포함 여부도 확인했습니다. 문서만 변경한 작업에서 앱 테스트·운영 빌드를 반복하지 않았습니다.

한글 IME 전체 흐름, 대형 장편 성능, 실제 운영 비용·접근성·다양한 모바일 기기, 서버 이력 UI와 자동 외부 백업은 별도 검증 범위입니다.

## Kosmos 교체 커밋 전 재확인

사용자의 main 교체 요청 후 2026-10-01에 같은 앱 소스의 TypeScript 검사, 6개 자동 테스트, Next.js 운영 빌드를 다시 실행해 통과했습니다. 테스트 실행은 격리 환경의 Node 사용자 정보 조회 제한으로 첫 실행이 시작되지 않아, 동일한 명령을 승인된 격리 밖 실행으로 재시도했습니다. 앱 코드와 SQL은 변경하지 않았으며 계정·실서비스·AI 검증 범위가 추가된 것은 아닙니다.

## 실제 Supabase 초기 설치와 익명 API

2026-10-01에 기존 빈 서울 프로젝트의 public 테이블 조회가 0행인 것을 확인한 뒤 `001_studio.sql`을 한 번 적용했습니다. SQL Editor의 성공 결과와 조회로 테이블 6개, RLS 적용 테이블 6개, 앱 함수 4개, `private-assets`의 `public=false`, `supabase_realtime`의 `workspaces` 포함을 확인했습니다. 공개 회원가입은 비활성화했고 이메일 확인은 유지했습니다.

실제 HTTPS REST API에서 publishable key만 사용한 검사 7개가 통과했습니다. [결과 JSON](docs/evidence/supabase-anonymous-2026-10-01.json):

- 공개 판본의 허용된 열 조회는 HTTP 200, 아직 게시된 판본은 0개.
- 원고·작가 허용 목록·이력·재전송 요청·AI 사용량 조회는 HTTP 401 / PostgreSQL `42501`로 거절.
- 공개 판본의 `owner_id` 열 조회도 HTTP 401 / `42501`로 거절.

대시보드 설치 확인은 Storage 객체 송수신이나 Realtime 세션 검증을 대신하지 않습니다. 이 초기 설치 당시에는 작가 계정 생성·허용 목록·로그인·원격 저장을 아직 완료하지 않았습니다. 이후 결과는 아래 첫 배포 기록에 있습니다. 이 단계에서는 앱 소스·SQL을 변경하지 않았으며 기존 타입 검사·빌드·단위 테스트를 반복하지 않았습니다.

## Vercel 첫 운영 배포와 실제 작가 세션

2026-10-01. [운영 사이트](https://kosmos-ashy.vercel.app)는 소스 `ef19083d5784c09d1bb4dc5e7f9d075f3bfa978a`로 첫 배포됐고 46초에 Ready가 됐습니다. pnpm 11.19.0 설치와 Next.js 빌드·TypeScript 완료를 Vercel 로그에서 확인했습니다. Supabase 주소·공개 키는 Production에만 설정했으며 Preview에는 운영 연결 값을 넣지 않았습니다. 키와 계정 UUID는 공개 기록에서 제외했습니다. [결과 요약](docs/evidence/deployment-2026-10-01.json).

- 사용자가 만든 작가 계정 1명을 승인 후 허용 목록에 추가하고 사용자가 직접 사이트에 로그인했습니다.
- 샘플 작품에 시험 메모를 저장하고 새로고침 후 보존을 확인했습니다. SQL로 서버 버전 3과 시험 메모 존재, Storage의 시험 PNG 137바이트를 확인했습니다.
- 수동 복구 지점을 만든 뒤 서버에서 시험 메모 제목만 변경했습니다. 서버 버전 5의 변경이 열린 집필실에 새로고침 없이 반영됐고, 제목을 UI에서 원래대로 돌린 뒤 클라우드 저장을 확인했습니다. 이 시험은 서로 다른 기기의 오프라인 충돌 시험을 대신하지 않습니다.
- 첫 샘플 장면 1개를 실제 게시했습니다. 독서 화면의 각주 이동·본문 복귀, 설정 미리보기·작품별 위키 이동을 확인했습니다. 호버는 이전 로컬 검증 범위이며 이번에는 클릭 흐름을 확인했습니다.
- 익명 API에서 장면 1개·설정 설명 2개, 비공개 메모·첨부 정보 제외와 비공개 PNG 다운로드 거절(HTTP 400)을 확인했습니다. [API 결과](docs/evidence/public-edition-2026-10-01.json).
- 시험 판본은 삭제하지 않고 `active=false`로 비활성화했습니다. 공개 서재가 비어 있는 것을 확인했습니다. 시험 메모·첨부·복구 지점과 비활성 판본은 작가 작업 공간에 보존했습니다.
- ZIP 생성 성공 메시지는 확인했지만 Codex 브라우저 도구의 다운로드 이벤트가 시간 초과됐고 실제 파일을 확보하지 못했습니다. 운영 ZIP의 실제 첨부 바이트·복원은 검증 완료로 기록하지 않습니다. 초기 별도 Edge의 로컬 ZIP 검증과 구분합니다.

다른 기기의 첨부 다운로드·오프라인 동시 수정·충돌, 운영 ZIP 복원, 장편 규모·한국어 IME·실제 모바일 사용, AI와 독립 자동 백업은 남아 있습니다. 앱 소스와 SQL은 변경하지 않았습니다.

## 0.2.0 — 외부 문서·AI 3종·Drive 백업 코드

2026-10-01. 최종 TypeScript 검사와 **24개 자동 테스트** 통과. 기본 운영 빌드에서 로컬 미리보기 플래그를 제거하고 검사했다. 기존 SQL 마이그레이션은 변경하지 않았다.

- Notion 구조 합성 ZIP, ENEX CDATA·자원 MD5·체크박스·태그·미지원 첨부, UTF-8·CSV·HTML 안전 변환을 검사했다.
- MD/HTML 재가져오기에서 각주·선택된 설정 연결·중복 제목·실제 이미지 바이트를 확인했다. ENEX는 XML 구조·선택 문서·첨부를 검사했다. 외부 Notion/Evernote 앱에 실제 업로드한 결과는 아니다.
- 별도 로컬 origin `127.0.0.1:3211`에서 2개 문서·이미지 가져오기 미리보기 → 새 작품 추가 → 설정 링크·각주·참고 이미지 → 내보내기 생성과 파일 저장 링크 표시를 확인했다.
- 이전 실제 브라우저 시험에서 확보한 ZIP을 이 origin의 복원 화면에서 검증·복원하고 원고·각주·참고 이미지 항목을 확인했다. 이번에 새로 생성한 ZIP과 교환 ZIP의 브라우저 다운로드 파일은 도구가 전달하지 못했다. **새 파일 내려받기와 운영 ZIP 복원은 미검증**이다.
- OpenAI·Claude·Gemini 공식 요청 형식과 완료·거부·중단·잘못된 응답, 헤더 없는 스트림 바이트 한도를 모의 HTTP 응답으로 검사했다. 실제 키·모델·유료 호출은 사용하지 않았다.
- 외부 백업은 메모리 저장소로 실제 ZIP 저장·재읽기·해시·복원, 실패 시 성공 표시 유지, cron 인증·설정을 검사했다. Drive OAuth 갱신·폴더·재개 가능한 업로드·다운로드·잘못된 URL·용량 초과는 모의 fetch 계약으로 검사했다.
- Drive 무료 공간 사용은 사용자 승인 선택이다. OAuth·Vercel 서버 비밀·AI 키는 없으며 **실제 Drive 파일·자동 일정·AI 응답은 검증하지 않았다**.

초기 실제 클라우드 검증 기록은 그대로 보존한다. 두 기기 오프라인 충돌·장편 성능·한국어 IME·다양한 모바일 기기는 남은 범위다. [문서 교환](docs/import-export.md) · [백업 연결](docs/service-connection.md).

소스 `0d2489a587ccc4419ebc8133f1c4613eece0c8cb`의 Vercel 운영 배포가 40초에 Ready가 됐다. 로그인한 운영 집필실에서 문서 교환의 가져오기·내보내기 3개 형식, AI 3개 제공자의 연결 전 표시와 실행 차단, 별도 백업 미연결 표시와 클라우드 동기화 상태를 확인했다. 360px 내보내기 대화상자의 DOM 폭은 332px, 페이지 폭은 360px로 가로 넘침이 없었다. 모바일 화면 캡처는 도구에서 정상 확보하지 못했으므로 시각 전체 검증으로 기록하지 않는다. 새 API 5개의 로그인 없는 요청이 모두 401로 거절됐다. [기능·배포 결과](docs/evidence/features-2026-10-01.json) · [익명 API 결과](docs/evidence/new-endpoints-2026-10-01.json).

검증 문서 반영 커밋 `89d4034cedd0d76930dd82eaf515c1a5428185dc`도 운영 배포 25초에 Ready가 됐다. 이후 Google Cloud의 별도 Kosmos Backup 프로젝트를 생성하고 Drive API가 사용 설정됨인 것을 확인했다. OAuth 앱·클라이언트·토큰은 생성하지 않았으며 Google 접근 승인은 사용자 작업으로 남았다. 결제 계정 연결·유료 구매는 수행하지 않았다. 이는 백업 API를 사용할 프로젝트 준비이며 실제 Drive 백업 성공 검증이 아니다.

## 공개 홈페이지·데이터 이용 안내와 Google OAuth 클라이언트 준비

2026-10-01. 위 프로젝트 준비 기록 이후 공개 `/` 홈페이지와 `/privacy` 데이터 이용 안내를 추가했다. 이전 단계에서 OAuth 앱·클라이언트를 생성하지 않았다는 기록은 당시의 사실이며, 이후 진행 상태는 아래와 같다.

- 이번 페이지 변경의 TypeScript 검사와 Next.js 운영 빌드를 통과했다. 문서 변경만을 위해 앱 검사를 별도로 반복한 기록은 아니다.
- 로컬 브라우저에서 홈페이지의 집필·읽기·작품별 설정 소개, 집필실·서재·데이터 이용 안내 링크와 `/privacy`의 원고 저장·Google Drive 백업·선택적 AI 내용이 표시되는 것을 확인했다.
- 사용자가 Google OAuth 앱·웹 클라이언트를 만들고 클라이언트 ID·비밀키를 복사해 보관했다. JSON 다운로드는 완료하지 않았다. 실제 값·클라이언트 ID·프로젝트 ID·개인 이메일은 이 기록에 포함하지 않는다.
- 원래 클라이언트 비밀키가 비공개 도구 결과에 포함되어 연결 전에 교체할 예정이다. 공개 유출이 확인됐다는 의미는 아니며, 새 비밀키로 연결한 뒤 기존 키를 비활성화하는 절차는 아직 수행하지 않았다.
- OAuth 앱은 External Testing 상태다. Production 게시, Google 접근 승인과 refresh token 발급, Vercel 서버 변수 입력, 실제 Drive ZIP 업로드·재읽기·복원·자동 일정은 미완료다.
- 새 홈페이지와 데이터 이용 안내의 최신 운영 배포는 아직 확인하지 않았다. 이전 배포의 Ready·실제 작가 세션 검증은 그대로 보존하며, 이 페이지 변경의 운영 검증으로 간주하지 않는다.

## 2026-10-02 — 공개 안내 운영 배포와 OAuth 프로덕션 준비

위 2026-10-01 기록의 미완료 항목 중 다음 진행을 확인했다. [비밀값 없는 결과 요약](docs/evidence/oauth-preparation-2026-10-02.json).

- 공개 안내 소스 `41114a172d22217d844a8b623b689c99a9a108e6`의 Vercel Production 배포가 32초에 Ready가 됐다. 운영 `https://kosmos-ashy.vercel.app/`에서 소개와 데이터 이용 안내 링크, `/privacy`에서 실제 내용과 연결을 확인했다.
- 사용자가 새 클라이언트 비밀키를 보관하고 기존 비밀키를 비활성화했다. 클라이언트 화면에서 기존 키 Disabled·새 키 Enabled 상태를 확인했다. 비밀값·끝자리·클라이언트 ID·프로젝트 ID·개인 연락처는 기록하지 않는다.
- 사용자 승인 후 Google Branding에 실제 홈페이지·데이터 이용 안내 URL과 서비스 도메인을 저장했다. Data Access는 `https://www.googleapis.com/auth/drive.file` 하나만 선언하고 저장했다.
- Google Audience에 **프로덕션 단계**와 **테스트로 돌아가기**가 표시됨을 확인했다. 이는 앱 게시 상태이며 Google 브랜드 검증 완료나 실제 계정 접근 승인을 대신하지 않는다.
- 사용자가 Google 동의 완료와 공식 OAuth Playground 복귀를 보고했다. 첫 토큰 교환 전 DOM에서 값 자체를 출력하지 않고 존재 여부만 검사해 `authorizationCodePresent=true`, `refreshTokenPresent=false`, `accessTokenPresent=false`를 확인했다. 코드나 토큰의 실제 값은 기록하지 않는다.
- 이후 사용자가 토큰 교환 오류 이름 `invalid_grant`를 보고했다. 오류 본문·토큰값은 읽지 않았고 원인을 단정하지 않는다. 새 승인 후 즉시 교환·보관을 요청했고 사용자가 재승인·Refresh token 보관 완료를 보고했다. 이 완료는 사용자 보고이며 토큰 값·필드는 읽거나 재확인하지 않았다.
- Vercel에서 안전한 필드 이름·버튼만 확인해 `BACKUP_GOOGLE_CLIENT_ID`·`BACKUP_GOOGLE_CLIENT_SECRET`·`BACKUP_GOOGLE_REFRESH_TOKEN`의 Production 입력 폼을 준비했다. Secret·Production 선택을 확인하고 사용자에게 직접 Value 입력·Save를 요청했다. 사용자는 세 변수 저장 완료를 보고했으며, 저장 확인은 사용자 보고 기준이다.
- 서버용 서비스 키·작가 지정·저장소 제공자·cron 비밀 설정, 실제 Drive ZIP 저장·재읽기·복원·자동 일정은 아직 미완료다. AI 키·모델·실제 AI 호출도 미연결이다.

이번 문서 갱신은 기존 소스 배포·화면 확인을 기록한 작업이며 앱 코드·SQL·서버 비밀을 변경하지 않았다. TypeScript·빌드·자동 테스트를 문서 변경만을 위해 다시 실행하지 않았다. 위 소스 배포와 이후 문서만 변경한 커밋의 배포는 구분하며, 후자의 배포는 아직 확인하지 않았다. 기존 초기·클라우드·모의 계약·로컬 검증 이력은 보존한다.


## 2026-10-02 — 0.2.1 검증

TypeScript 검사·28개 자동 테스트·Next.js 운영 빌드 통과. Windows sandbox의 tsx 사용자 정보 조회 오류로 테스트·빌드는 승인된 로컬 실행에서 검증했다. 외부 백업 경로 소유권·해시 불일치 거절, 감시 URL 제한과 원고 미전송, R2 손상·용량 초과 시 성공 기록 유지, 첨부 변경 감지를 추가 검증했다. 운영 Drive 백업은 04:58:49 KST 기록과 21:47:36 KST 수동 성공을 확인했으며 9개 문서·1개 첨부·약 0.02MB다. 새 배포·기기 복원 시험·실제 DB 덤프·age·R2·DB 복원·알림 수신은 이 로컬 검증에 포함하지 않는다.


## 2026-10-02 — 0.2.1 운영 배포와 Drive 복원 시험

- 소스 `88f40105cd9c7257c4a8ba9914d17245033d0923`의 [Vercel 배포 성공](https://vercel.com/kosmos24/kosmos/Fb5eHFaECbiBgxpfJqxYdWcPvCKR)과 운영 첫 화면·집필실의 Orbis Tertius 표시, 소개 문구 제거를 확인했다.
- [GitHub CI](https://github.com/inf1si/Kosmos/actions/runs/37012194305)에서 타입 검사·28개 테스트·운영 빌드와 실제 age 합성 파일 암호화/복호화 후 바이트 비교가 통과했다. 이는 실제 DB 덤프나 복원 결과가 아니다.
- 22:24:33 KST에 Drive 백업을 새로 만들고, 저장된 ZIP을 서버에서 내려받아 별도 IndexedDB namespace에 복원했다. 작품 2개·문서 9개·이력 2개·첨부 1개를 다시 읽고 내용·첨부 해시 비교를 통과했다. 현재 workspace나 Supabase에는 시험 복원을 쓰지 않았다.
- 브라우저에서 별도 파일 저장 경로는 확보하지 못했다. 앱의 서버 다운로드·임시 복원 시험 결과와 사용자가 파일을 별도 보관했다는 확인은 구분한다.
- 사용자가 R2 활성화 완료를 보고했고 실제 활성화 화면과 비공개 Standard/APAC 버킷 생성을 확인했다. 버킷 인증·잠금·만료, 실제 DB·첨부 암호화 업로드, DB 복원 훈련과 누락 알림 수신은 아직 미완료다. 개인 계정 ID·비밀값·원고 본문은 기록하지 않는다.


## 2026-10-02 — R2 자동 삭제 취소와 보호 잠금

사용자의 영구 삭제 금지 요청에 따라 준비한 daily/ 35일·monthly/ 365일 만료 양식을 Save 없이 Cancel했다. 실제 lifecycle 표에는 정상 완료 객체를 만료시키는 규칙이 없고, 기본 미완료 multipart 업로드 7일 정리 규칙만 남아 있음을 확인했다. Bucket Lock Rules 표에서 daily/·monthly/ 각각 30 day(s), Enabled를 확인했다. 30일 뒤 파일을 삭제하는 설정은 아니다.

기존 업로더는 고유 경로 쓰기·재읽기·성공 기록 갱신만 사용하며 원격 삭제 호출이 없다. 저장량 상한 초과 시 쓰기·성공 기록 갱신을 하지 않는 기존 테스트 결과를 따른다. 이번 변경은 Cloudflare 보호 설정과 문서이며 앱 코드·SQL을 변경하거나 앱 테스트를 반복하지 않았다. 실제 R2 인증·업로드·DB 복원과 누락 알림 수신은 아직 미완료다.


## 2026-10-02 — R2 연결 설정 등록과 로컬 키 검증

- 사용자가 R2 Access Key ID·Secret Access Key 보관과 GitHub 직접 저장 완료를 보고했다. GitHub 등록 목록에서 두 이름과 R2_ACCOUNT_ID·R2_BUCKET·BACKUP_AGE_RECIPIENT·SUPABASE_URL을 확인했다. 인증 비밀값은 읽거나 공개하지 않았다. 목록의 존재는 실제 R2 인증 성공을 대신하지 않는다.
- 공식 age v1.3.2 Windows ZIP의 GitHub release digest와 다운로드 SHA-256 일치를 확인한 뒤 실행했다. 소스 밖에서 개인키를 만들고 합성 파일 암호화·복호화 뒤 바이트 비교를 통과했다. 개인키의 별도 장소 사본과 실제 백업 복호화는 아직 미확인이다.
- 실제 Supabase 설정에서 서울과 Postgres 17.11.0.002, Session pooler 5432를 확인했다. 사용자 DB 비밀번호 보관은 값 없이 보고만 받았다.
- Direct URI 호스트가 db.<project>.supabase.co이므로 기존 .supabase.com 전용 검사로 잘못 거절하는 문제를 수정했다. Supabase Direct와 session pooler 형식을 허용하고 다른 호스트는 거절한다. 변경 후 TypeScript와 백업 테스트 3개 통과. 전체 28개 테스트·빌드의 이전 결과와 이번 범위 검사를 구분한다.
- DB URI 복사 도우미의 PowerShell 구문만 검사했다. 도우미를 실행하거나 DB 비밀번호를 입력·접속·클립보드 저장한 시험은 하지 않았다.
- 사용자가 `.ps1` 실행 시 `PSSecurityException`을 보고했다. 실행 정책 변경 없이 PowerShell 창에 개별 명령을 직접 붙여 넣는 안내로 교체했다. 실제 DB URI·service role의 GitHub 저장 완료는 아직 확인하지 않았다.

그 뒤 사용자가 DB 인증 항목 저장 완료를 보고했고, GitHub 목록에서 SUPABASE_DB_URL·SUPABASE_SERVICE_ROLE_KEY를 포함한 백업 항목 8개 이름을 확인했다. 값 자체와 DB 접속 성공은 확인하지 않았다. 수정 소스 `e3a22fee08a77e5d8b4211112cfd462dc7b888c9`의 [CI](https://github.com/inf1si/Kosmos/actions/runs/37018953413)에서 타입 검사·전체 테스트·운영 빌드와 age 합성 파일 왕복 검증이 통과했고 [Vercel 배포](https://vercel.com/kosmos24/kosmos/8e2qdRFqNQQUMt1wqXdsFMGPZcVY) 성공도 확인했다. 외부 알림 연결은 사용자의 요청에 따라 계속 진행한다.

사용자가 Healthchecks 로그인 완료를 보고했고 실제 계정의 감시 목록을 확인했다. Drive 항목은 1일 주기·12시간 허용 지연, DB 항목은 UTC `23 18 * * *`·12시간 허용 지연으로 저장했다. DB 상세에서 UTC와 실제 값을 확인했고 두 항목 모두 이메일 ON, 통합 목록에서 2 of 2·Ready to deliver를 확인했다. 감시 URL 값은 출력하거나 문서에 넣지 않고 GitHub·Vercel 입력 폼을 준비해 사용자에게 직접 저장을 요청했다. 실제 신호 전송과 이메일 수신은 미확인이다.

사용자가 두 감시 주소 저장 완료를 보고했고 GitHub의 DB_BACKUP_HEALTHCHECK_URL 이름과 Vercel의 BACKUP_HEALTHCHECK_URL 이름 존재를 확인했다. [첫 DB 백업 실행](https://github.com/inf1si/Kosmos/actions/runs/37021489729)은 57초에 실패했다. Healthchecks의 DB 상태가 Down과 마지막 신호 수신을 표시했다. 실패 원인이 출력되지 않아 고정된 단계 이름과 비밀값 없는 도구 오류 분류를 추가했다. 변경 후 타입 검사·관련 테스트 4개가 통과했다. 이 검사에는 DB 실제 연결·R2 업로드 성공·전체 DB 복원 결과를 포함하지 않는다. 실제 이메일 수신은 사용자 확인을 기다린다.

이후 사용자가 Healthchecks 실패 알림 메일 수신을 보고했다. 실패 신호 도착과 사용자 이메일 수신을 확인한 결과이며, 실행 자체가 누락된 상황의 알림 시험과 DB 백업 성공을 대신하지 않는다.

진단 소스 b9342ff의 [Vercel 배포](https://vercel.com/kosmos24/kosmos/9E5FKVJ2aKJb8caKubggHXjNzotQ) 성공을 확인했다. [두 번째 DB 백업](https://github.com/inf1si/Kosmos/actions/runs/37022765623) 로그에서 첨부 목록 확인 뒤 roles.sql 단계의 DB 인증 실패를 확인했다. R2 업로드 단계에는 도달하지 않았다. 사용자에게 DB 비밀번호로 접속 주소를 다시 만들고 GitHub SUPABASE_DB_URL을 직접 수정하도록 요청했다. 비밀번호·주소 값은 읽지 않았다.

운영 Drive 수동 백업은 23:52:23 KST에 성공했다. 9개 문서·이력 2개·첨부 1개·약 0.02MB의 저장 후 무결성 표시를 확인했다. 수동 경로는 Healthchecks 신호를 보내지 않고 예약 실행 경로만 보낸다. 따라서 이 실행 직후 Drive check의 Never 상태는 감시 실패의 증거가 아니며, 실제 예약 실행 신호 확인은 남아 있다.


## 2026-10-03 — DB 인증 통과와 데이터 덤프 옵션 수정

사용자가 접속 주소를 다시 저장했고 GitHub 수정 시각 2026-10-02 23:58 KST를 확인했다. 두 번째 백업의 재시도에서 roles.sql·schema.sql 수집이 성공해 DB 인증 통과를 확인했다. data.sql 단계는 도구 오류로 중단됐으며 R2 업로드에는 아직 도달하지 않았다.

고정된 Supabase CLI 2.119.0의 [공식 구현](https://github.com/supabase/cli/blob/v2.119.0/apps/cli/src/commands/db/dump/dump.handler.ts)은 keep-comments와 data-only를 상호 배타 옵션으로 검사한다. 공통 옵션으로 두 값을 함께 전달한 명령을 수정했다. 역할·스키마에만 keep-comments를 적용하며 데이터는 CLI 자체가 주석을 보존한다. public·auth·storage 범위, COPY 형식, Vector Storage 제외는 유지한다. 상호 배타 옵션과 계정·첨부 데이터 범위를 검사하는 테스트를 추가했고 관련 5개 테스트·타입 검사를 통과했다. 이 로컬 검사는 실제 새 덤프·R2 업로드·복원 성공을 의미하지 않는다.

사용자가 백업 복호화 키 폴더를 다른 장소에도 복사해 보관했다고 확인했다. 이는 사용자 보고 기준이며 사본 바이트를 읽거나 개인키 내용을 검증·업로드하지 않았다. 실제 암호화 DB·첨부 백업, DB 복원 훈련, Drive 예약 신호와 누락 알림 시험은 남아 있다. DB 정기 실행은 복원 훈련 전까지 비활성이다.

## 2026-10-02 — 공개 페이지 디자인과 라이트·다크 테마

TypeScript 검사, 31개 테스트, 운영 빌드가 통과했다. 새 테스트는 저장된 테마·기기 설정·저장소 차단 상황에서 `<head>` 스크립트와 `preferredTheme`이 같은 결과를 내는지 확인한다.

로컬 운영 서버(`ALLOW_LOCAL_PREVIEW=true`, 예시 작품)를 Chromium으로 열어 `/`·`/library`·`/read`·`/wiki`·`/privacy`를 1440px 라이트·다크 기기 설정에서 확인했다. 모든 페이지가 기기 설정대로 `data-theme`을 적용했고 페이지 오류·hydration 오류가 없었다. 다크에서 테마 버튼을 누르면 라이트로 바뀌고 새로고침 후에도 유지됐다. 독서 화면의 각주 미리보기와 읽기 설정 대화상자가 다크 색을 따랐다. 390px 다크에서 서재·독서 화면의 가로 스크롤이 없었다.

검증 환경의 네트워크가 Google Fonts를 차단해 대체 글꼴로 확인했다. 실제 웹폰트 표시와 운영 배포는 확인하지 않았다.

## 2026-10-02 — 카세트 퓨처리즘 테마

TypeScript 검사, 32개 테스트, 운영 빌드가 통과했다. 새 테스트는 저장된 색 계열 값 중 `cassette`만 인정하고 나머지는 보라로 시작하는지, `<head>` 스크립트와 `preferredPalette`가 같은 결과를 내는지 확인한다.

로컬 운영 서버(`ALLOW_LOCAL_PREVIEW=true`, 예시 작품)를 Chromium으로 열어 홈·서재·독서·설정집·데이터 이용 안내 다섯 화면을 보라·카세트 × 라이트·다크 네 조합, 1440px·360px에서 확인했다. 모든 조합에서 저장한 값대로 `data-palette`·`data-theme`가 적용되고 헤더의 고르기 버튼이 눌린 상태로 표시됐으며, 페이지 오류·hydration 오류와 가로 스크롤이 없었다. 서재에서 카세트를 누른 뒤 새로고침과 독서 화면 이동 후에도 카세트가 유지됐다. 독서 설정의 배경·테마 선택이 현재 값과 일치했다. 360px에서는 헤더가 두 줄(보라 96px, 카세트 90px)로 접혔다.

대비는 토큰 값으로 계산했다([디자인 가이드 9절](docs/design-guide.md#9-카세트-퓨처리즘-테마)). 검증 환경의 네트워크가 Google Fonts를 차단해 Michroma·IBM Plex Mono를 포함한 웹폰트는 대체 글꼴로만 확인했다. 운영 배포는 확인하지 않았다.

## 2026-10-02 — 집필실 개편

TypeScript 검사, 35개 테스트, 운영 빌드가 통과했다. 새 테스트는 부·장 이름 나누기, 사이드바(이웃한 장면만)와 플롯보드(같은 부를 모두) 묶기, 새 장면이 들어갈 위치, 다음 부 번호를 확인한다.

로컬 운영 서버(`ALLOW_LOCAL_PREVIEW=true`로 빌드·실행, 예시 작품, 기기 저장 모드)를 Chromium으로 열어 1440px에서 다음 흐름을 확인했다: 사이드바로 문서 열기, 탭 추가, 뒤로·앞으로, 상태 칩 변경이 사이드바 상태 점에 반영, 제목 수정이 사이드바 이름에 반영, 제목을 비우고 나가면 이전 제목 복구, 속성 폼의 작중 시간이 칩에 반영, 플롯보드 탭 열기와 부·진행 상태·작중 시간 열, 부에 장면 추가와 부 추가가 사이드바 폴더에 반영, 카드로 장면 열기, 설정 링크 미리보기(분류·설명·등장 1곳)와 옆에 열기, Ctrl K 검색과 Esc 닫기, 참고 패널, 집중 모드와 사이드바 버튼으로 복귀, Esc로 메뉴 닫기, 작품 전환과 복귀, 라이트·다크 전환, 새로고침 후 변경·밝기 유지. 페이지 오류 없음까지 34개 확인이 모두 통과했다. 백업과 복구·가져오기 · 내보내기·공개 판본 만들기 대화상자를 다크에서 열어 색을 확인했다.

1440·1024·390·360px와 라이트·다크에서 편집 화면, 사이드바(900px 이하 겹침), 플롯보드, 속성 폼, 참고 패널(1200px 이하 겹침), 분할 편집을 화면으로 확인했고 가로 스크롤이 없었다. 공개 페이지 다섯 화면의 네 색 조합 검사와 카세트 다크의 읽기 설정 대화상자도 다시 통과했다.

검증 환경의 네트워크가 Google Fonts를 차단해 대체 글꼴로만 확인했다. 클라우드 모드(작가 로그인·동기화·충돌 화면)의 새 배치, 한국어 입력기 조합 입력, 운영 배포는 확인하지 않았다.

## 2026-10-02 — 집필실 카세트 테마와 백업 파일 이름

TypeScript 검사, 35개 테스트, 운영 빌드가 통과했다.

로컬 운영 서버(`ALLOW_LOCAL_PREVIEW=true`)에서 집필실 흐름 검사에 색 계열 버튼 전환·복귀를 더해 35개로 만들고, 보라와 카세트 저장값에서 각각 실행해 모두 통과했다. 카세트 라이트·다크의 편집 화면, 속성 폼과 설정 링크 미리보기, 플롯보드, 공개 판본 대화상자(다크), 390px 편집 화면을 화면으로 확인했고 가로 스크롤과 페이지 오류가 없었다. 카세트 토큰의 글자 대비는 계산으로 확인했다(라이트 `--muted` 4.7:1 이상, 주황 키 글자 4.6:1, 테이프 카운터 7.6:1).

백업과 복구에서 만든 파일 저장 링크의 이름이 `Orbis-Tertius-전체백업-2026-10-02.zip`인 것을 확인했다. 같은 파일을 `궤도서재-전체백업-2026-09-30.zip` 이름으로 올려 무결성 확인과 복원 완료 메시지까지 진행했다.

검증 환경은 Google Fonts를 차단해 Michroma·IBM Plex Mono를 대체 글꼴로 확인했다. 운영 배포는 확인하지 않았다.

## 2026-10-02 — 사이버 테마

TypeScript 검사, 35개 테스트, 운영 빌드가 통과했다. 색 계열 테스트는 저장값 `cyber`를 인정하고 대소문자가 다른 값(`Cyber`)은 보라로 돌리는지, `<head>` 스크립트와 `preferredPalette`가 같은 결과를 내는지 확인한다.

로컬 운영 서버(`ALLOW_LOCAL_PREVIEW=true`)에서 집필실 흐름 검사의 색 계열 확인을 사이드바 아래 세 버튼(보라 → 카세트 → 사이버 → 원래 값)으로 바꿔 35개로 만들고, 보라·카세트·사이버 저장값에서 각각 실행해 모두 통과했다. 공개 페이지 다섯 화면을 세 색 계열 × 라이트·다크 × 1440·360px로 열어 저장값대로 적용되고 가로 스크롤·페이지 오류가 없음을 확인했다. 서재에서 사이버를 누른 뒤 새로고침과 독서 화면 이동 후에도 유지됐다. 사이버 라이트·다크의 집필실, 플롯보드, 공개 판본 대화상자, 390px 사이드바, 서재·독서·홈 화면을 화면으로 확인했다. 대비는 토큰 값으로 계산했다([디자인 가이드 10절](docs/design-guide.md#10-사이버-테마)).

검증 환경은 Google Fonts를 차단해 Chakra Petch를 대체 글꼴로 확인했다. 운영 배포는 확인하지 않았다.

## 2026-10-04 — 글자 크기·목록 모양·각주 미리보기·팝오버 전환

TypeScript 검사와 87개 자동 테스트가 통과했다. 새 테스트는 `fontSize` mark와 `listStyle`이 스키마·판본에 남는지, 범위 밖 크기(9.5·72.5·20.2·문자열·null)와 종류에 맞지 않는 목록 모양을 거절하는지, 독서 화면이 크기를 18px 기준 em(27px → 1.5em)과 목록 모양으로 렌더링하는지, HTML·Markdown 내보내기 후 다시 가져와도 크기 27과 목록 모양(네모·가나다·기본)이 유지되는지, ENEX에는 data 속성이 남지 않는지 확인한다.

로컬 dev 서버(`pnpm dev`)의 집필실에서 Playwright로 보라·카세트·사이버 × 라이트·다크 여섯 조합을 각각 열어 36개 조작을 확인했고 모두 통과했다. 확인 내용은 다음과 같다. 도구 팝오버 일곱 쌍(문단 서식→찾기, 찾기→표, 표→문자 서식, 문자 서식→특수문자, 특수문자→목록, 목록→글자 크기 목록, 글자 크기 목록→문단 서식)을 연달아 눌러 다음 팝오버 하나만 열려 있는지, Esc로 닫으면 원고에 초점이 돌아오는지. 선택 없이 크기 목록이 16개 항목으로 열리고 24px를 고르면 원고 전체 표시 크기만 바뀌는지. 첫 문단 앞 여섯 글자를 마우스로 드래그해 32px를 고르면 그 부분만 32px span이 되고 나머지 문단은 18px인지, 입력칸에 14.5를 넣으면 바뀌고 99는 되돌아가는지, 기본 크기로와 실행 취소. 목록 메뉴에서 네모·점·가나다·숫자를 고를 때 계산된 `list-style-type`과 저장 속성, 목록 해제, 문단 서식에서 번호 목록 버튼이 빠졌는지. 각주 표시에 마우스를 올리면 "각주 1" 카드가 뜨고 벗어나면 닫히는지, 설정 링크 카드가 그대로 동작하는지, 페이지 오류가 없는지. 크기 목록·목록 메뉴·각주 카드를 화면으로도 확인했다.

운영 빌드와 운영 배포에서의 확인, 실제 독서 화면에서 게시한 장면의 목록·크기 표시는 이 기록 시점에 하지 않았다(독서 렌더링은 자동 테스트로만 확인).
