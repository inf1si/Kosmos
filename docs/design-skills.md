# 디자인 스킬 사용 규칙 (Impeccable·Hallmark)

2026-12-01 사용자 요청으로 [Impeccable](https://github.com/pbakaus/impeccable)과 [Hallmark](https://github.com/nutlope/hallmark)의 문서를 `.agents/skills/impeccable/`, `.agents/skills/hallmark/`에 넣었다. 같은 날 이 두 스킬 기준으로 한 디자인 점검에서 터치 크기·빈 링크·좁은 화면 도구 모음 문제를 찾았다. 화면을 만들거나 고칠 때 일반 디자인 감각(위계·간격·대비·상태·좁은 화면·흔한 생성형 패턴 피하기)을 보태는 용도다. 이 문서는 두 스킬보다 앞선다.

## 우선순위

1. 사용자의 구체적 요청.
2. [디자인 가이드](design-guide.md)와 [AGENTS.md](../AGENTS.md)의 디자인·구현 수용 규칙. Impeccable이 찾는 `DESIGN.md`는 디자인 가이드, `PRODUCT.md`는 [구현 상태](status.md)와 기능 문서로 읽는다. 새 `DESIGN.md`·`PRODUCT.md`·`.impeccable/`·`.hallmark/`를 만들지 않는다.
3. 두 스킬의 규칙. 가이드와 부딪치면 가이드를 따른다.

## 실행하지 않는 것

- 스킬의 실행 파일·훅·내려받기는 설치하지 않았다. `scripts/impeccable`, `npx impeccable`, Hallmark `sloplint`·`theme.mjs`·`install-hook` 같은 명령을 실행하거나 설치하지 않는다. Impeccable의 "Launcher unavailable" 절차대로 문서를 직접 읽고 규칙을 손으로 적용한다. 화면 확인은 이 저장소의 Playwright 검사와 [상호작용 검증](interaction-verification.md)으로 한다.
- Hallmark의 방향 뽑기(테마·장르·macrostructure·Picks block)는 쓰지 않는다. 이 사이트의 모양은 27개 색 계열과 가이드의 기존 부품이 정한다. Hallmark는 **The Floor**와 craft·검토 참고 문서(`craft.md`, `review-finish.md`, `interaction-and-states.md`, `responsive.md`, `dark-mode.md`)만 기준으로 삼는다.
- Impeccable의 Persuade·Experience 모드처럼 새 시각 세계를 여는 작업은 하지 않는다. 집필실·설정은 Operate, 서재·독서·설정집은 Read로 보고 정밀함과 절제로 품질을 낸다. `craft-floor.md`와 `audit`·`critique`·`polish`·`harden`·`clarify`·`adapt` 참고 문서를 주로 쓴다.

## 스킬이 고치라고 해도 유지하는 것

2026-12-01 점검에서 스킬과 부딪쳤지만 기존 원칙을 따르기로 한 것들이다. 바꾸려면 사용자에게 먼저 묻는다.

- 서재의 분류 줄(`01 · 소설`)과 작품 번호, 가운뎃점(·) 구분.
- 계열별 대문자·자간 브랜드 표기(카세트 Michroma 등), 카세트·사이버의 Mono·테크 숫자 글꼴.
- 원고 상태 점(`.status-dot`), 계열별 그리드·줄무늬·띠 장식. 원작 컨셉 계열의 장식은 그 계열의 개성이다.
- 한국어 문구와 데이터 기반 표현, 슬로건·영문 장식 제목 금지, 화면의 긴 설명 금지(가이드 7절). 스킬 예시가 영문 eyebrow·홍보 문구를 권해도 따르지 않는다.

## 적용 순서

새 화면이나 고침을 시작할 때 디자인 가이드 0절 부품과 32절 체크리스트를 먼저 보고, 그다음 Impeccable `craft-floor.md`와 Hallmark **The Floor**로 빠진 상태·대비·간격·터치 크기를 점검한다. 결과는 기존처럼 쉰네 조합·360px 화면과 브라우저 검사로 확인한다.
