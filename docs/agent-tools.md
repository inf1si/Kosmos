# 저장소 에이전트 스킬과 Anti Slop

설치 기준: 2026-10-05. 설정은 Kosmos 저장소에만 적용한다. Codex·Claude의 개인 설정이나 계정, 앱의 AI 제공자 설정은 바꾸지 않는다.

## 설치된 도구

| 도구 | 원본과 설치 범위 |
|---|---|
| Attention Span | [alexgreensh/attention-span](https://github.com/alexgreensh/attention-span)의 Attention-kind·Rundown·Spartan 출력 스타일과 attention-kind·rundown·spartan·tldr 스킬. 기본은 Attention-kind. |
| Karpathy Skills | [multica-ai/andrej-karpathy-skills](https://github.com/multica-ai/andrej-karpathy-skills)의 karpathy-guidelines. 가정 명시·최소 구현·필요한 부분만 수정·검증 가능한 목표를 따른다. |
| Verification Before Completion | [obra/superpowers](https://github.com/obra/superpowers)의 해당 스킬만 설치했다. 완료·커밋·PR 전 실제 검사 결과가 필요하다. |
| Impeccable·Hallmark | 2026-12-01 사용자 요청. [pbakaus/impeccable](https://github.com/pbakaus/impeccable)(Apache-2.0)의 impeccable 스킬과 [nutlope/hallmark](https://github.com/nutlope/hallmark)(MIT)의 hallmark 스킬. Markdown만 넣었고 실행기·스크립트·훅·이미지는 넣지 않았다. 디자인 가이드가 우선하며 [사용 규칙](design-skills.md)을 따른다. |
| Anti Slop | 사용자 지정 [dmmulroy/anti-slop](https://github.com/dmmulroy/anti-slop)의 공식 설치 스킬과 Oxlint 플러그인. 일반 규칙 18개와 Oxlint의 누적 spread 검사 1개를 error로 켠다. |

원본 커밋·설치 파일의 SHA-256은 [.agents/upstream.json](../.agents/upstream.json)에 있다. 스킬 원본은 `.agents/skills/`, 라이선스·원본 안내는 `.agents/third-party/`에 보존한다. Attention Span은 AGPL-3.0, Superpowers·Anti Slop·Hallmark는 MIT, Impeccable은 Apache-2.0(NOTICE 포함)이며 Karpathy 원본은 MIT로 선언되어 있지만 별도 LICENSE 파일은 제공하지 않는다. 서로 다른 패키지의 라이선스를 Kosmos 전체 라이선스로 바꾸지 않는다.

## Codex와 Claude에서 사용

- **Codex:** 저장소에서 새 대화를 시작한다. `.agents/skills/`에 스킬이 있으며 [AGENTS.md](../AGENTS.md)가 코딩·완료 검증 스킬과 기본 응답 스타일을 읽도록 연결한다.
- **Claude Code:** 저장소에서 새 세션을 시작한다. [CLAUDE.md](../CLAUDE.md)가 AGENTS.md를 가져오며 `.claude/skills/`의 진입점에서 원본 스킬을 읽는다. 진입점은 일반 파일이므로 Windows에서도 심볼릭 링크 권한이 필요 없다.
- 기본 출력 스타일은 [.claude/settings.json](../.claude/settings.json)의 `Attention-kind`다. Claude의 `/output-style`에서 `Rundown`·`Spartan`으로 바꿀 수 있다. `/attention-kind`, `/rundown`, `/spartan`, `/tldr`은 직접 요청할 때 사용하는 스킬이다.
- 한국어 요청에는 한국어로 답한다. 원본의 ADHD 문구로 사용자의 진단을 가정하지 않는다. 상위 지침·사용자의 구체적 요청을 우선하며, 간결함은 답변 길이에 적용하고 조사·구현·검증을 줄이는 이유로 쓰지 않는다.

현재 실행 중인 대화에 스킬 목록이 즉시 새로 실리는 것은 보장하지 않는다. 파일 설치·진입점·실제 스킬 발견 결과와 Claude 런타임 확인 범위는 [검증 기록](../VERIFICATION.md)을 따른다.

## Anti Slop 실행

Node.js 22 또는 24와 저장소의 pnpm을 사용한다.

```powershell
pnpm install --frozen-lockfile
pnpm lint
```

`oxlint .`이 애플리케이션·테스트·스크립트·루트 설정 파일을 검사한다. [.oxlintrc.json](../.oxlintrc.json)에 규칙과 생성물·설치 스킬·벤더 코드의 제외 범위가 있다. 요청한 Anti Slop만 활성화하며 별도의 Oxlint 기본 correctness 규칙은 켜지 않는다. 직접 Effect 의존성이 없어 선택적인 Effect 규칙은 등록하지 않았다.

플러그인은 [tools/oxlint/anti-slop/index.ts](../tools/oxlint/anti-slop/index.ts)에 있다. `oxlint`와 `@oxlint/plugins`는 현재 조회한 동일 버전 **1.86.0**으로 고정했다. 벤더 TypeScript는 앱의 타입 검사 대상에서 제외하며 Oxlint가 직접 읽는다. 생성된 Next 타입·앱 타입 검사는 기존대로 실행한다.

초기 설치 검사(2026-10-05): **141개 파일·19개 규칙, 137개 파일에서 error 3,023건**. 앱 기능이 추가된 뒤 이번 정리의 기준 main `87fca9e`에서는 **3,820건**(간격 3,596건, 나머지 224건)이었다. 이 수는 정적 규칙 진단이며 실행 버그 수가 아니다.

2026-10-07 정리 후 전체 검사: **165개 파일·19개 규칙, error 0건**. 간격은 공식 자동 수정으로 정리하고 JSON·ZIP·클라우드 응답의 입력 경계는 스키마와 구체적인 타입으로 확인한다. 동적 도구 줄은 값과 렌더 함수를 별도 props로 받으며, DOM·선택 값은 실제 타입과 허용 목록으로 확인한다. React의 CSS 사용자 속성처럼 라이브러리 타입이 지원하지 않는 부분의 단언에는 구체적인 SAFETY 근거를 남긴다. Markdown-it 15가 제공하는 타입을 사용하고 각주 플러그인의 공개 시그니처만 [로컬 선언](../src/types/markdown-it-footnote.d.ts)으로 보완한다.

[CI](../.github/workflows/verify.yml)는 같은 전체 검사를 **필수 단계**로 실행한다. `continue-on-error`를 제거했으므로 lint 위반이 있으면 CI가 실패한다. `anti-slop-lint` JSON 결과물은 계속 보관하고, 19개 규칙의 실제 로딩·검사 파일·진단 배열도 확인한다. 문서·타입·테스트·빌드·암호화 검사도 필수다.

이번 정리는 규칙·플러그인·Oxlint/SDK 버전·제외 범위를 바꾸지 않는다. 검사를 통과시키려고 규칙을 끄거나 unsafe cast를 추가하지 않는다. Anti Slop은 정적 규칙 검사이므로 타입 검사·실제 기능 검증을 대체하지 않는다. 실행 결과와 확인하지 않은 범위는 [검증 기록](../VERIFICATION.md)을 따른다.

## 업데이트

[공식 업데이트 절차](../.agents/skills/install-anti-slop/references/update.md)를 따른다. 스킬 원본과 설치된 플러그인을 대조하고 변경을 보존한다. `--force`로 덮어쓰지 않는다. 정확한 원본 커밋·해시·라이선스·[플러그인 출처](../tools/oxlint/anti-slop/UPSTREAM.md)를 함께 갱신하고 Oxlint와 SDK를 같은 버전으로 올린다. 규칙 수가 바뀌면 CI의 필수 로딩 검사 기준도 함께 갱신한다. Claude 진입점의 원본 경로와 출력 스타일도 확인한다.

업데이트 후 `pnpm lint`, `pnpm typecheck`, 변경에 맞는 테스트·빌드·`pnpm docs:check`를 실행하고 실제 실패와 확인 범위를 기록한다.
