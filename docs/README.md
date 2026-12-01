# Orbis Tertius 프로젝트 문서

- **AI 서버 연결:** [Vertex AI · orbiter-ai](vertex-ai.md). Gemini·Claude의 공통 인증·모델 설정과 Cloud Shell 스크립트.


문서 기준일: **2026-10-04** · 앱 버전: **0.2.1** · 단계: **운영 집필실 개선·문서 감사·AI 프리셋**

SF 중단편·장편을 쓰는 개인 작가를 위한 집필실, 공개 독서 화면, 작품별 설정집 프로젝트다. 사이트 이름은 Orbis Tertius이며 샘플 작품명은 임시 이름이다. 제품 의도, 현재 코드, 검증 결과와 운영 절차를 한곳에 기록한다.

## 먼저 읽을 문서

[전체 검색](workspace-search.md): 모든 작품·노트의 제목/본문·범위·일치 구절 이동.

[개인 집필 에이전트 설계](personal-knowledge-agent-design.md): 이어지는 작업 대화, 문서 생성·편집·정리, 창작 동료와 LLM Wiki 기억을 갖춘 개인용 에이전트. 설계 초안이며 아직 구현하지 않았다.

[글 참조와 백링크](internal-references.md): 노트·집필실의 `@` 검색, 비공개 연결·발행 제외·저장과 후속 작업.

[Google 집필실 로그인·기존 계정 연결](google-login.md): 서로 다른 이메일의 최초 연결, OAuth·수동 연결·복귀 주소 설정과 실제 검증 경계.

| 목적 | 문서 |
|---|---|
| 현재 무엇이 되는지 확인 | [구현 상태](status.md) |
| 개발 에이전트 스킬과 코드 검사 | [Attention Span·Karpathy·완료 검증·Anti Slop](agent-tools.md) |
| 직접 원고를 쓰고 게시·복원하기 | [사용 안내](user-guide.md) |
| 서재 기본 순서 편집·자동 정렬·독자 정렬 | [서재 순서](library-order.md) |
| 검색 결과·링크 미리보기에 보이는 내용과 방문 통계 | [검색 노출·방문 통계](search-and-visits.md) |
| 작품을 구상·집필·보관 책장으로 나누기 | [집필실 책장](work-shelves.md) |
| 이름·필명과 개인 소개를 작성·공개하기 | [자기소개](author-profile.md) |
| 작품 밖의 아이디어·자료·아이스박스 | [개인 노트](personal-notes.md) |
| 문서·폴더·사용자 섹션 정리 | [문서 트리](document-navigation.md) |
| 사용자 정의 속성·문서/폴더 템플릿 | [속성과 템플릿](workspace-templates.md) |
| 글꼴·표·문단 서식·특수문자·찾기/바꾸기 | [원고 편집 도구](editor-tools.md) |
| 웹폰트·기기 글꼴의 이용 조건과 배포 고지 | [2026-10-23 글꼴 라이선스 전수조사](font-license-audit-2026-10-23.md) |
| 화면·원고 표시·기본 보기·AI·자동 복구 지점 설정 | [설정](settings.md) |
| 공개 화면을 영어로 보기 | [화면 언어](language.md) |
| 글자·단어 수와 선택 영역·작품 합계 | [문서 통계](document-statistics.md) |
| 제품의 목적과 SF 집필 방향 이해 | [제품 요구사항](product.md) · [상세 목표 설계](product-spec.md) |
| UI 참고 자료와 선택한 방향 확인 | [디자인 레퍼런스](design-references.md) |
| 새 화면·기능을 기존 디자인에 맞추기 | [디자인 가이드](design-guide.md) |
| 다른 개발자가 프로젝트 인수 | [현재 아키텍처](architecture.md) → [데이터 모델](data-model.md) → [동기화](synchronization.md) |
| 계정 연결과 실제 배포 | [환경 설정·배포](setup-deployment.md) |
| 기존 Kosmos main을 새 프로젝트로 교체 | [저장소 교체 절차](repository-transition.md) |
| 백업과 복원 범위 확인 | [백업·복구](backup-restore.md) |
| 장애에 대응하고 운영하기 | [운영 안내](operations.md) |
| Notion·Evernote 파일 교환 | [가져오기·내보내기](import-export.md) |
| Google Drive 무료 공간 자동 백업 | [백업 구조](offsite-backup.md) · [연결 순서](service-connection.md) |
| DB·첨부 암호화 백업·누락 감시·실제 복원 | [재해 복구 절차](disaster-recovery.md) |
| AI 연결·제한·API 이해 | [AI 기능](ai.md) · [프롬프트 설계·평가](ai-prompts.md) |
| 문서 변경·감사·CI 규칙 | [유지 규칙](maintenance.md) · [2026-10-03 감사](documentation-audit-2026-10-03.md) |
| UI 결과·적용 범위·연속 조작의 완료 기준 | [실제 조작 검증](interaction-verification.md) |
| 다음 개발 순서 결정 | [로드맵](roadmap.md) · [설계 결정 기록](decisions.md) |
| 어떤 검증이 실제로 끝났는지 확인 | [검증 기록](../VERIFICATION.md) |
| 초기 기술 제안과 운영비 근거 확인 | [기술 제안 원문](technical-proposal.md) |

## 현재 상태 한눈에 보기

[문서 트리 사용법](document-navigation.md): 문서·폴더 하위 계층, 이동 손잡이·이동 폼, 사용자 섹션, 백업·교환 계약.

[문서 그래프 사용법](document-graph.md): 작품별 관계 지도, 본문 링크·시점 인물의 기준, 필터·키보드·표시 한도.

- **집필실:** 문서·폴더 하위 계층, 사용자 섹션, 이동·순서, 문서 그래프, 글꼴 20종, 문서별 AI 대화·자료 선택·키 연결을 구현했다. 기능별 검증은 [상태 표](status.md)와 [검증 기록](../VERIFICATION.md)을 따른다.
- **프롬프트:** 기본 6종·사용자 최대 20개, 생성·수정·사본·전환·기본값 재설정. 계정 작업 공간·전체 백업에 포함하며 공개 판본·API 키는 제외한다. 실제 AI 답변 품질·사용료는 미검증이다.
- **클라우드·공개:** Supabase 로그인·저장·변경 반영·첨부 업로드·샘플 게시·익명 제한과 Vercel 배포를 확인했다. 다른 실제 기기 첨부 다운로드와 오프라인 동시 수정은 추가 검증한다.
- **Drive:** OAuth 프로덕션·drive.file, 운영 백업 업로드·재다운로드·임시 IndexedDB 복원을 확인했다. 별도 파일 저장, 예약 신호와 누락 알림은 추가 시험한다.
- **R2:** 비공개 버킷·30일 보호 잠금·GitHub 인증 설정·9GB 업로드 중단 코드. 완료 파일 자동 삭제는 없다. DB 인증·역할·스키마 수집은 통과했지만 실제 R2 저장·전체 DB 복원은 미완료로 cron 비활성이다. 실패 메일·개인키 별도 보관은 사용자 보고다.
- **후속:** 문서별 서버 저장·자동 병합·Yjs/DO, AI 작업 큐, 완전한 오프라인 앱, DOCX/EPUB.


현재 기기 저장을 클라우드 동기화 완료로 해석하면 안 된다. SQL 테스트 통과는 Supabase 실서비스 연결 완료를 뜻하지 않는다. 자세한 경계는 [구현 상태](status.md)에 기록했다.

## 문서의 기준과 유지 규칙

1. **코드와 검증 기록**이 현재 동작의 근거다. 현재 상태를 설명하는 문서는 `status.md`, `architecture.md`, 각 운영 안내다.
2. `product-spec.md`, `technical-proposal.md`는 **목표 설계**다. 현재 구현과 다른 항목이 있을 수 있으며 상태 문서에서 차이를 확인한다.
3. 계정 연결·배포·복원·AI 검증을 수행한 뒤에는 결과와 날짜를 남긴다. 수행하지 않은 검증을 완료로 표시하지 않는다.
4. 기능을 변경하면 해당 안내, 상태 표, 검증 기록, [변경 기록](../CHANGELOG.md)을 같은 커밋에서 갱신한다. `pnpm docs:check`·CI로 내부 링크·갱신 파일을 검사하고 [유지 규칙](maintenance.md)에 따라 사실 관계도 검토한다.
5. 비밀번호, 실제 원고, 계정 토큰과 비밀 키는 문서·소스 ZIP에 넣지 않는다. 예제에는 자리표시자만 사용한다.
6. 의존성의 정확한 버전은 `pnpm-lock.yaml`을 기준으로 한다. 서비스 가격·플랜·대시보드 메뉴는 연결 시 공식 문서를 다시 확인한다.

## 인수인계 시작점

프로젝트 루트에서 `pnpm install --frozen-lockfile`, `pnpm dev`를 실행한다. 필요한 Node.js 버전, 환경 변수, 운영 배포의 닫힌 집필실 정책은 [환경 설정·배포](setup-deployment.md)를 따른다. 신규 개발자는 프로젝트의 [AGENTS.md](../AGENTS.md)도 먼저 읽는다.

공개 사이트의 기본 방향은 **문학 서재**이며, 색·글꼴·테마·문구 규칙은 [디자인 가이드](design-guide.md)를 따른다. 집필실은 사이드바와 편집 패널 구조이며 Muvel·Novela·Pensiv의 문서 탐색·분할·참조 패턴을 참고한다. 참고 서비스의 모든 기능을 구현했다는 뜻은 아니다.

- [공유 휴지통](workspace-trash.md): 노트·문서 이동, 단독 복원, 영구 삭제와 백업 계약.

- [노트 작업공간](note-spaces.md): 공간·섹션·이동·검색·저장과 이전 백업 호환.

- [집필 작업 대화](writing-agent.md) — 실행 방식·도구·변경 반영·서버 설정·기억·AI 자료 내보내기.
