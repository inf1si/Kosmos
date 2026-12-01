import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicHeader } from '@/components/public-site';
import { pageMetadata } from '@/lib/site-metadata';
import { requestTranslator } from '@/lib/i18n/server';
import { PrivacyNoticeEn } from './notice-en';
import styles from '../public-info.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await requestTranslator();

  return pageMetadata({ title: t('privacy.title'), description: t('privacy.description'), path: '/privacy', locale });
}

export default async function PrivacyPage() {
  const { locale, t } = await requestTranslator();

  return (
    <div className={`public-site ${styles.page}`}>
      <PublicHeader />

      <main className={styles.document}>
        {locale === 'en' ? <PrivacyNoticeEn /> : <PrivacyNoticeKo />}

        <Link className={styles.quietLink} href="/">{t('privacy.back')} <span aria-hidden="true">→</span></Link>
      </main>

      <footer className={styles.footer}>
        <span>Orbis Tertius</span>
        <div><Link href="/library">{t('header.library')}</Link><Link href="/studio">{t('header.studio')}</Link></div>
      </footer>
    </div>
  );
}

/** The authoritative notice, in Korean. */
function PrivacyNoticeKo() {
  return (
    <>
        <h1>개인정보 및<br className={styles.mobileBreak} /> 데이터 이용 안내</h1>
        <p className={styles.updated}>최종 수정: 2026년 10월 9일</p>
        <p className={styles.documentLead}>
          Orbis Tertius는 개인 소설 집필과 작품 공개를 위한 사이트입니다.
          이 페이지는 현재 구현된 저장, 백업, AI 기능이 어떤 데이터를 처리하는지 설명합니다.
          Google Drive 백업과 AI 대화는 연결 설정을 완료한 경우에만 실행됩니다.
        </p>

        <section aria-labelledby="storage-title">
          <h2 id="storage-title">원고와 계정</h2>
          <p>
            집필실은 로그인한 허용 작가의 작업 공간입니다. 로그인과 계정 인증은 Supabase를 사용합니다.
            원고, 작품 설정, 메모, 작품에 소속되지 않는 개인 노트와 폴더, 태그, 작품 연결, 노트 AI 대화, 각주, 첨부 이미지와 복구 이력은 집필 기능에 사용됩니다.
            작업 내용은 브라우저의 기기 저장소에 보관되고, 로그인한 작가의 Supabase 작업 공간과 동기화됩니다.
            첨부 원본은 비공개 저장소에 보관합니다.
          </p>
          <p>
            Google 로그인은 인증 설정을 활성화한 경우 사용할 수 있습니다. Google의 기본 계정 정보
            (이메일과 프로필)를 Supabase에서 인증하며, 기존 작가 계정에 연결하면 같은 원고와 권한을 사용합니다.
            이메일 주소가 다르면 기존 계정에 로그인한 뒤 Google 계정 연결을 직접 승인해야 합니다.
            이 로그인은 Google Drive 접근 권한을 요청하거나 Drive 백업을 연결하지 않습니다.
          </p>
          <p>
            서재에 공개한 판본과 공개 설정은 로그인하지 않은 방문자도 읽을 수 있습니다.
            개인 노트와 원본 첨부는 비공개이며 작품 연결만으로 공개되거나 AI로 전송되지 않습니다. 노트 가져오기에서 PDF를 고르면 그 PDF를 몇 쪽씩 나눠 Vertex AI의 Gemini에 보내 글자를 읽고, 서버에는 PDF를 저장하지 않습니다. 노트의 AI 대화에서는 에이전트가 요청에 필요한 노트, 작품 문서를 찾아 읽어 아래 AI 대화 안내와 같이 선택 제공자에게 전송합니다.
            집필실, 노트의 AI 질문은 전체 문서 대신 선택한 글이나 현재 문단, 최근 대화, 질문, 선택 프리셋을 전송하며 다른 자료를 자동으로 추가하지 않습니다.
            공개는 작가가 선택한 판본을 기준으로 하며, 집필실의 수정 내용이 자동으로 공개되지는 않습니다.
            책 내보내기에서 다운로드를 허용하면 선택 문서로 만든 PDF, EPUB, HTML 파일과 이름, 형식, 용량, 등록 시각을 Supabase에 저장하고 익명 방문자에게 제공합니다.
            파일은 작가가 교체할 때 갱신되며 형식별 공개 해제나 작품 게시 철회로 다운로드를 중단합니다. 등록 파일은 원고 백업 ZIP에 포함되지 않습니다.
          </p>
          <p>
            자기소개의 이름, 필명과 소개 초안은 작업 공간과 전체 백업에 저장합니다.
            공개 버튼을 누른 내용만 별도 공개 데이터로 저장해 방문자에게 표시합니다.
            초안 수정이나 백업 복원만으로 공개 내용을 바꾸지 않으며 공개 취소는 초안을 남깁니다.
            로그인 계정의 실명, 이메일, 사진을 자기소개에 자동으로 표시하지 않습니다.
          </p>
        </section>

        <section aria-labelledby="drive-title">
          <h2 id="drive-title">Google Drive 백업</h2>
          <p>
            Google 계정 연결은 선택 사항이며, 클라우드에 저장된 원고를 별도로 보관하기 위해 사용합니다.
            연결 시 요청하는 권한은 <code>drive.file</code> 하나입니다.
            Orbis Tertius는 자신이 만든 백업 폴더와 파일을 조회, 생성, 읽기, 갱신하며,
            Google Drive의 일반 문서나 사진을 전체 검색하지 않습니다.
          </p>
          <p>
            백업 ZIP에는 설정된 작가 한 명의 서버 작업 공간, 최근 서버 복구 이력 최대 50개,
            해당 내용에서 참조하는 첨부 이미지가 포함됩니다. 기기에만 남아 있는 미동기화 수정은 포함되지 않습니다.
            서버는 업로드한 ZIP을 다시 읽어 검증하고, 성공한 경우 마지막 백업 시각과 버전 등을 담은 기록 파일을 갱신합니다.
          </p>
          <p>
            Google 연결 토큰과 클라이언트 비밀키는 서버 환경 변수에 보관합니다.
            백업 코드는 파일의 공유 권한을 추가하지 않으며, ZIP 내용에 별도의 앱 암호화를 적용하지 않습니다.
            백업은 연결한 Google 계정의 저장 공간을 사용합니다.
          </p>
          <p>
            Google 계정의 앱 연결 관리에서 Orbis Tertius의 접근 권한을 취소할 수 있습니다.
            취소 후에는 새로운 Drive 백업을 계속할 수 없지만, 이미 만들어진 파일이 자동으로 삭제되지는 않습니다.
            자동 삭제나 보관 기간에 따른 정리는 구현되어 있지 않으므로, 기존 백업은 Google Drive에서 직접 관리해야 합니다.
          </p>
          <p className={styles.reference}>
            관련 안내: <a href="https://developers.google.com/workspace/drive/api/guides/api-specific-auth">Google Drive 권한</a>,{' '}
            <a href="https://myaccount.google.com/connections">Google 계정 연결 관리</a>,{' '}
            <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API 서비스 사용자 데이터 정책</a>
          </p>
        </section>

        <section aria-labelledby="ai-title">
          <h2 id="ai-title">선택적 AI 대화</h2>
          <p>
            문서, 노트 오른쪽의 AI 대화는 연 문서의 작품 또는 노트 작업공간에서 에이전트가 자료를 찾아 읽고 작업하는 기능입니다. 다른 작품과 노트 작업공간은 읽기만 합니다.
            질문, 시스템 프롬프트와 스킬, 범위 안 문서 목록(제목과 요약, 시점, 작중 시각, 태그), 다른 작품과 노트 작업공간의 이름 목록, 열어 둔 문서의 제목과 본문, @로 가리킨 자료, 그 문서에서 이어 온 AI 질문 기록, 읽은 원고(에이전트가 찾아 읽은 다른 작품, 노트 포함), 과거 대화, 작업 기억, 위키 목차와 자료 역할, 읽은 위키 페이지를 Vertex AI에서 선택한 모델에 보내며, 에이전트가 웹 조사를 쓰면 조사 질문과 결과를 Gemini에 보냅니다. 의미 검색을 쓰면 범위 문서를 나눈 대목과 검색어를 Vertex 임베딩 모델에 보내고, 대목의 위치와 벡터(글은 아님)를 비공개 테이블에 저장합니다. 에이전트가 첨부 이미지의 글자를 읽으면 그 이미지를 Gemini에 보냅니다.
            맡겨 실행을 선택하면 허용 범위의 문서 변경을 자동 반영하고, 검토하며 실행에서는 적용 전에 비교합니다.
            세션, 입력 스냅샷, 도구 결과, 작업본, 기억, 위키 페이지, 자료 역할은 비공개 Supabase 테이블과 Vercel Workflow 실행 데이터에 저장됩니다.
            별도 AI 자료 JSON으로 내보내고 다시 가져올 수 있으며 기존 원고 ZIP, Drive ZIP에는 포함되지 않습니다.
            AI 대화를 삭제하면 그 대화의 기록, 입력 스냅샷, 작업본, 기억이 앱 DB에서 지워집니다. 위키 페이지는 대화와 따로 남으며 AI 대화의 위키 보기에서 지웁니다. 원본 삭제, 기억의 잊기, 대화 삭제가 Vercel Workflow 실행 데이터와 백업의 사본까지 지우지는 않습니다.
            인증은 서버에서 Vertex AI 단기 토큰으로 처리하며 토큰을 실행 인자나 AI 자료 내보내기에 포함하지 않습니다.
          </p>
          <p>
            AI는 작가가 질문을 보낼 때만 호출됩니다. 커서의 AI 질문은 Vertex AI에서 선택한 모델(Gemini 또는 Claude)에
            질문, 시스템 프롬프트, 현재 문서의 제목과 종류, 선택한 글이나 현재 문단, 이전 대화를 전송합니다.
            이전 질문, 답변도 함께 보내므로 이전 대화에서 다룬 내용은 전송될 수 있습니다.
          </p>
          <p>
            Google Drive의 백업 파일이나 Google 연결 정보를 AI 제공자에게 보내지 않습니다.
            선택 자료는 서버에 저장된 작업 공간에서 가져옵니다.
            제공자의 데이터 보관, 사용 정책은 각 서비스의 정책을 따르므로, 질문 전에 확인해야 합니다.
          </p>
          <p>
            AI 질문의 완료된 질문, 답변(2026년 11월 16일 전의 문서별 AI 대화 포함)은 문서별로 기기에 저장되고 작가의 Supabase 작업 공간과 동기화되며 전체 백업에 포함됩니다.
            공개 판본에는 포함되지 않습니다. 이전 기록은 복구 이력과 기존 백업에 남을 수 있습니다.
          </p>
          <p>
            AI 질문의 답은 작가가 선택하여 적용합니다. AI가 작품을 공개하지는 않습니다.
            서버는 Google Cloud 프로젝트의 Vertex AI 인증을 사용합니다.
            AI 설정의 모델 목록, 기본 모델 ID를 암호화해 이 브라우저, 도메인의 HttpOnly 쿠키에 최대 30일 보관합니다.
            대화창의 빠른 모델 선택은 계정별 기기 설정에 ID만 저장합니다. 목록, 선택 설정은 원고, 대화 기록, 백업에 포함하지 않으며 기본 모델 사용으로 초기화할 수 있습니다.
            API 키를 브라우저에서 입력받지 않습니다.
          </p>
          <p>
            시스템 프롬프트와 프리셋은 작업 공간에 저장하고 기기, 클라우드에 동기화하며 전체 백업에 포함합니다.
            같은 계정의 모든 작품에서 사용하며 다음 질문부터 선택한 AI 제공자에게 전송합니다.
            공개 판본에는 포함하지 않습니다. 이전 브라우저 지침은 직접 불러와 저장할 수 있습니다.
            모델 선택은 프리셋과 별도로 현재 브라우저, 도메인에만 보관합니다.
          </p>
        </section>

        <section aria-labelledby="visits-title">
          <h2 id="visits-title">방문 통계</h2>
          <p>
            홈, 서재, 독서 화면, 설정집, 소개 화면의 방문은 Vercel Web Analytics로 집계합니다.
            쿠키를 쓰지 않으며 열어 본 주소, 들어온 경로, 지역, 기기, 브라우저 종류와 시각을 모읍니다.
            방문자는 요청에서 만든 해시로 구분하고 이 구분은 24시간 뒤 버려집니다.
            집필실과 로그인 화면, 집필실에 로그인한 브라우저의 방문은 보내지 않습니다.
          </p>
          <p>
            독서 화면을 열면 그 작품의 그날 조회수를 하나 올립니다. 서버에는 작품과 날짜별 횟수만 남고 방문자를 구분하는 값은 저장하지 않습니다.
            같은 날 다시 세지 않도록 이 브라우저에 작품별 날짜만 적어 둡니다. 집필실에 로그인한 브라우저는 세지 않으며 조회수는 작가만 봅니다.
          </p>
        </section>

        <section aria-labelledby="manage-title">
          <h2 id="manage-title">보관과 직접 관리</h2>
          <p>
            노트, 문서는 계정 휴지통으로 옮겨 복원할 수 있으며 자동으로 삭제하지 않습니다.
            영구 삭제하면 휴지통 항목과 미사용 첨부 목록을 제거하고 삭제 전 상태를 이 브라우저의 복구 이력에 남깁니다.
            첨부 파일의 실제 바이트와 이미 공개한 판본은 영구 삭제로도 지워지지 않습니다.
            복구 이력과 이미 내보낸 파일 또는 Drive 백업에는
            이전 내용이 남아 있을 수 있습니다. 브라우저의 사이트 데이터를 지우는 작업은 해당 기기의 저장소에만 영향을 줍니다.
            클라우드 원고, 복구 이력과 외부 백업은 각각 따로 관리해야 합니다.
          </p>
          <p>
            기능 문의와 오류 제보는 <a href="https://github.com/inf1si/Kosmos/issues">Orbis Tertius GitHub 저장소</a>에서 받습니다.
            공개 게시물에 비밀번호, 인증 키, 백업 파일이나 비공개 원고를 첨부하지 마세요.
          </p>
        </section>
    </>
  );
}
