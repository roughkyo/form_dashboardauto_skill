# TRD (Technical Requirements Document)
## Google Forms · Sheets · Apps Script 실시간 설문 분석 대시보드 기술 명세서 (v2.0)

- **저장소**: https://github.com/roughkyo/form_dashboardauto
- **런타임 스택**: Google Forms (`FormApp`), Native Google Sheets (`SpreadsheetApp`), Google Apps Script (V8), HTML5/CSS3, Vanilla JS, Chart.js 4.4.3, GSAP 3.12.5

---

## 1. 전체 시스템 아키텍처

```mermaid
flowchart TB
    Creator["운영자 / 교사"] -->|"과목·연수명 + 학년/반 여부 + 문항"| Builder["createCourseFormAndSync()\n(Apps Script)"]
    Builder -->|"학년/반 미포함 시"| Confirm{"사용자 재확인\nCONFIRM_NO_GRADE_CLASS"}
    Confirm -->|승인| FormCreate["FormApp.create()\n과목/연수별 새 구글 폼 생성"]
    Builder -->|"학년/반 포함"| FormCreate
    FormCreate -->|"setDestination(SPREADSHEET)"| MasterSheet["마스터 응답 시트\n(설문지 응답 시트N)"]
    FormCreate -->|"레지스트리 기록"| Registry["_과목연수_폼목록 시트"]
    FormCreate -->|"학년/반 탭 자동 생성"| ClassTabs["학년/반별 시트 탭\n(QUERY 실시간 분리)"]
    Respondents["참여자 (모바일/PC)"] -->|"구글 폼 제출\n(이메일수집 OFF · 닉네임)"| MasterSheet
    MasterSheet -->|"onFormSubmit 트리거"| ClassTabs
    MasterSheet -->|"resolveColumnMap_() + NLP"| Engine["내장 한국어 텍스트 마이닝\n(+ 선택적 Gemini 3.8 Flash)"]
    Engine <-->|"행별 MD5 v2 캐시"| Cache["분석캐시 시트 &\nCacheService"]
    Engine -->|"5초 경량 폴링\ngetLiveVersion / getDashboardData"| WebApp["리퀴드 글래스 웹 대시보드\n(학년/반·과목 필터 + 구름 WC + 엣지케이스)"]
```

---

## 2. 핵심 기술 규칙 및 플랫폼 제약 해결

### 2.1 개인정보 보호 및 명단 무의존 설계
- **`.gitignore` 강제 규칙**: `primary_data/`, `*명단*`, `*명렬*`, `*roster*`, `*student*`, `*learner*`, `*.xlsx`, `.env` 등 모든 학습자·연수생 명단 및 민감 파일을 Git 추적에서 영구 제외한다.
- **명단 시트 무의존 (`Code.gs`)**: `연수대상자` 또는 `학생명단` 시트의 존재를 전제하지 않는다. 응답 시트의 실제 입력 행만을 기준으로 모든 KPI·차트·요약을 계산한다.

### 2.2 과목/연수별 새 Google Form 생성 및 레지스트리 (`_과목연수_폼목록`)
- **시트 스키마**: `courseName | formId | responderUrl | editUrl | sheetName | useGradeClass | createdAt`
- **분기 규칙**:
  - `courseName`이 레지스트리에 없으면 `FormApp.create('[과목/연수명] 설문제목')`으로 **항상 새로운 Google Form을 생성**한다.
  - **폴더 배치 규칙**: `FormApp.create()` 기본 생성 위치는 `내 드라이브` 루트이므로, 생성 직후 `DriveApp.getFileById(form.getId()).moveTo(targetFolder)`를 호출해 **현재 스프레드시트가 속한 동일한 Google Drive 폴더로 자동 이동**한다. (사용자가 폴더를 지정하지 않았으면 `내 드라이브` 루트에 시트·폼이 함께 위치한다.)
  - `form.setCollectEmail(false)` 및 `form.setRequireLogin(false)`를 기본 설정하여 이메일 열 삽입으로 인한 컬럼 밀림과 로그인 장벽을 원천 방지한다.
  - `form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId())` 호출 직후 새로 생긴 시트명을 레지스트리에 기록한다.

### 2.3 학년/반 자동 시트 탭 분리 및 미포함 시 재확인
- **미포함 시 재확인 프로토콜**:
  - `useGradeClass === false && confirmedNoGradeClass !== true`이면 폼을 생성하지 않고 `{ status: 'CONFIRM_NO_GRADE_CLASS', message: '...' }`를 반환한다.
  - 메뉴 프롬프트(`openFormCreatorPrompt`)와 웹 모달(`handleCreateCourseForm`) 모두 2차 확인 다이얼로그를 거친다.
- **구글 시트 내 학년/반별 새 탭 생성**:
  - 폼 생성 시 `grades × classes` 조합에 대해 `{과목}_{학년}_{반}` 이름의 시트 탭을 자동 생성하고, `A1` 셀에 `=IFERROR(QUERY('<마스터시트>'!A:Z, "SELECT * WHERE B = '1학년' AND C = '1반'", 1), ...)` 수식을 삽입해 응답 즉시 실시간 분리 표시한다.
  - 기존 수동 생성 폼에 대해서는 `syncGradeClassTabs()` 및 `onFormSubmit(e)` 설치형 트리거가 응답 행의 학년/반 값을 읽어 탭을 자동 생성·동기화한다.

### 2.4 동적 헤더 컬럼 매핑 (`resolveColumnMap_`)
- 1행 헤더 텍스트를 정규표현식으로 분석해 `timestamp`, `grade`, `classNum`, `gradeClass`, `respondent`, `tools`, `situation`, `details`, `status`, `link` 열 인덱스를 동적으로 결정한다.
- 학년/반 열 유무나 문항 순서 변경, Google Forms 재연동 시에도 컬럼 밀림 버그가 발생하지 않는다.

---

## 3. 텍스트 마이닝 · 엣지케이스 · 캐시 알고리즘

### 3.1 Zero-API 내장 한국어 NLP 엔진 (`extractKoreanKeywords_`)
1. **복합어 띄어쓰기 정규화 (`COMPOUND_PATTERNS`)**: `수행 평가 → 수행평가`, `형성 평가 → 형성평가`, `동료 평가 → 동료평가`, `바이브 코딩 → 바이브코딩` 등 선처리.
2. **2단계 안전 조사·어미 제거**:
   - 1단계: 2음절 이상 명확한 조사·어미(`에서|에게|으로|부터|까지|하고|하며|해서|하는|한다|했다|들을|들이|들의` 등) 제거.
   - 2단계: **보호 명사 어근 패턴(`PROTECTED_NOUN_END_RE`: `평가|교과|결과|효과|참가|추가|자료|지도|활동|기록|코딩|어플|해커톤|워크숍|갤러리|학습지|포트폴리오` 등)**으로 끝나지 않을 때만 1음절 조사를 제거. 특히 `가`는 `~평` 앞에서는 절대 자르지 않아 `수행평`/`형성평` 짤림 버그를 영구 차단.
3. **도구 정규화 (`TOOL_ALIASES`)**: 24종 에듀테크 도구 동의어 통합.
4. **불용어 제거 (`STOPWORDS`)**: 서술어·관형어·일반 수식어(`간단한`, `모든`, `자연스러운`, `다듬`, `바탕`, `제공`, `평상시` 등) 제외.

### 3.2 엣지케이스 키워드 추출 (`edgeCaseKeywords`)
- 전체 워드클라우드 최상위 대중 키워드(상위 20%, 최소 3~6개)를 제외한 뒤, 출현 문서 수가 `1 ~ max(2, floor(total * 0.15))`인 희소 키워드를 선별한다.
- 구체성 점수(`단독 출현 +3`, `4자 이상 복합명사 +2`, `영문/기술 용어 +1.5`, `자료 링크 보유 +1`)로 정렬해 상위 12개와 대표 사례 메타데이터를 반환한다.

### 3.3 2단계 증분 폴링 및 MD5 캐시
- 클라이언트 5초 폴링: `getLiveVersion()`(마지막 행 수 + `CacheService` 버전 + 최근 3행 MD5 해시) 비교 → 변경 시에만 `getDashboardData({ sheetName, grade, classNum })` 호출.
- 행 해시 키(`['v2', respondent, rawTools, situation, details, usageStatus]`) 기반 `분석캐시` 시트 재사용으로 중복 연산 방지.
- 선택적 Gemini API(`GEMINI_API_KEY` 설정 시 `gemini-3.8-flash` JSON 모드 호출, 오류 시 즉시 내장 NLP 폴백).
- 보안 보호: 웹앱에서의 폼 생성 보호를 위해 `ADMIN_PIN` (Script Properties) 검증 지원.

---

## 4. 구름형 워드 클라우드 배치 알고리즘 (`Scripts.html`)
- SVG `viewBox="0 0 700 350"` 내 6개 타원 로브 합집합으로 구름 실루엣 마스크(`isInsideCloudMask`)를 정의.
- 한글(`fontSize * 0.96`)·영문(`fontSize * 0.62`) 기반 텍스트 폭 추정 후, 빈도 내림차순으로 구름 정중앙부터 아르키메데스 나선(`r = 4.2 * θ`)을 탐색해 **구름 내부 + 기존 배치 박스와 충돌 0건**인 좌표에 배치한다.

---

## 5. 배포 및 검증 규격
1. **네이티브 Google Sheets 필수**: `.xlsx` 불가, 반드시 Google 스프레드시트(`.gsheet`)에서 `[확장 프로그램] → [Apps Script]`에 4개 파일(`Code.gs`, `Index.html`, `Styles.html`, `Scripts.html`) + `appsscript.json` 저장.
2. **웹 앱 배포**: `실행 권한: 나(소유자)`, `액세스 권한: 모든 사용자` → 최초 1회 OAuth `[액세스 승인]`. 코드 수정 시 반드시 **`[배포 관리] → 새 버전`** 배포.
3. **자동화 검증**:
   - `node scripts/03_test_korean_nlp.js` (한국어 키워드 짤림 방지 유닛 테스트)
   - `python scripts/02_build_survey_xlsx_and_preview.py` (로컬 단독 실행 프리뷰 빌드 및 브라우저 QA)
