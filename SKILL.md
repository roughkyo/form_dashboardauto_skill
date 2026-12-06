---
name: form_dashboardauto
description: >-
  구글 설문지(Google Forms)를 자동 생성하고 네이티브 구글 스프레드시트(Google Sheets)와 연동한 뒤,
  리퀴드 글래스(Liquid Glass) 디자인의 Apps Script 실시간 분석 대시보드(구름형 워드클라우드·의미 군집·엣지케이스·핵심 요약·화이트/다크모드·드래그 앤 드롭)까지
  원스톱으로 구축·배포하는 전역 스킬. 학교 일반용(학년/반 구분 포함 + 시트 내 학년/반 탭 분리 + 대시보드 학년/반 필터링)과
  창체·교사 연수·동아리 등 다목적(학년/반 구분 없음 + 대시보드 필터 비활성화) 두 가지 모드를 모두 지원하며,
  외부 API 없이 내장 한국어 NLP로 동작하고 선택적으로 gemini-3.8-flash API를 연동한다.
  트리거: 'form_dashboardauto', '구글 설문 대시보드', '구글폼 대시보드 자동화', '설문 실시간 대시보드 만들어줘',
  '학교 일반용 설문 대시보드', '창체 연수 동아리 설문 대시보드', '구글 설문 시트 연동 대시보드',
  '워드클라우드 설문 대시보드', 'google form dashboard', 'form dashboard automation'.
---

# form_dashboardauto — 구글 설문·시트·실시간 대시보드 자동화 스킬

## 0. 스킬 번들 리소스 (자체 완결형 · 크로스 에이전트 지원)
이 스킬 폴더는 **Antigravity, Claude Code, OpenAI Codex** 모두에서 동작하는 표준 Agent Skill 번들이며, 별도 외부 다운로드 없이 즉시 사용할 수 있는 모든 프로덕션 템플릿과 명세서를 포함한다.
- `agents/openai.yaml`: OpenAI Codex UI 표시명·기본 프롬프트·자동 호출 정책 메타데이터
- `templates/Code.gs`: 백엔드 (과목/프로그램별 새 구글 폼 생성, 학년/반 시트 탭 `QUERY` 자동 분리, 동적 헤더 매핑, 한국어 짤림 방지 NLP, 엣지케이스 추출, `gemini-3.8-flash` 선택 연동, `ADMIN_PIN` 보안 보호)
- `templates/Index.html`, `templates/Styles.html`, `templates/Scripts.html`, `templates/appsscript.json`: 리퀴드 글래스 대시보드 UI (화이트/다크모드, 구름형 워드클라우드, 엣지케이스, GSAP 탄성 탭 바, 3D 틸트, 드래그 앤 드롭 카드 재배치, 5초 증분 폴링)
- `docs/PRD_실시간_설문_분석_대시보드.md`, `docs/TRD_실시간_설문_분석_대시보드.md`, `docs/DESIGN_SPEC_대시보드_설계명세서.md`
- `scripts/03_test_korean_nlp.js`: 한국어 키워드 짤림 방지 및 동적 컬럼 매핑 검증 테스트
- 공식 GitHub 저장소: `https://github.com/roughkyo/form_dashboardauto` (스킬 전용: `https://github.com/roughkyo/form_dashboardauto_skill`)

### 크로스 에이전트 실행 원칙 (Antigravity · Claude Code · Codex 공통)
- 특정 에이전트 전용 도구명에 의존하지 않고, 현재 활성 에이전트가 제공하는 셸(`node`, `clasp`) 및 파일/브라우저 도구를 사용한다.
- `clasp` 또는 Google Workspace MCP/CLI를 사용할 수 있으면 우선 활용하고, 없는 경우 브라우저 자동화 또는 Apps Script 편집기 안내로 이어간다.
- Google 계정 로그인·최초 OAuth `[액세스 승인]` 화면(`accounts.google.com`)이 나타나면 어떤 에이전트 환경에서도 우회하지 않고 사용자에게 직접 클릭을 요청한다.

---

## 1. 설문 유형 분기 규칙 (핵심 동작 명세)

사용자의 요청을 받으면 아래 2가지 유형 중 하나로 정확히 분기한다.

### 유형 A: 학교 일반용 (학년/반 구분 포함)
- **구글 설문**: 1~2번 문항으로 `학년` (드롭다운), `반` (드롭다운)을 자동 포함하고, 이어서 `닉네임` 및 사용자가 제시한 설문 문항을 구성한다.
- **구글 시트**: 마스터 응답 시트(`설문지 응답 시트N`) 외에 Google Sheets 내부에 **`{과목명}_{학년}_{반}` 새 탭을 자동 생성**(`QUERY` 수식 실시간 분리)하고 `onFormSubmit` 트리거로 동기화한다.
- **실시간 대시보드**: `hasGradeClass: true`를 자동 감지해 상단에 **학년 필터 / 반 필터**를 활성화하며, 선택 시 KPI·핵심요약·구름 워드클라우드·엣지케이스·군집·피드 전체를 해당 학년/반 기준으로 실시간 재집계한다.

### 유형 B: 창체·교사 연수, 동아리 등 다목적 (학년/반 구분 없음)
- **필수 재확인 게이트**: 사용자가 학년/반 구분이 없는 설문을 요청하거나 학년/반 언급이 없으면, 생성 전에 **반드시 1회 재확인**한다:
  > "현재 설문에 학년/반 구분이 포함되어 있지 않습니다. 학년/반 구분 없이 전체 통합 설문으로 생성할까요?"
- **구글 설문**: 학년/반 문항 없이 `닉네임` + 사용자 제시 문항으로 통합 구글 폼을 생성한다.
- **실시간 대시보드**: `hasGradeClass: false`가 되어 상단의 **학년/반 필터 UI가 표시되지 않는다(자동 비활성화/숨김)**.

---

## 2. 실행 절차 (Step-by-Step Workflow)

### Step 1. 필수 파라미터 확인
요청에 누락된 항목만 한 번에 간결히 질문한다:
1. **과목명 또는 프로그램/연수명** (이름이 달라지면 기존 폼을 덮어쓰지 않고 **새로운 Google Form + 새로운 시트**로 독립 생성)
2. **설문 유형**: 학교 일반용(학년/반 범위 포함) vs 다목적(학년/반 없음 — 미포함 시 재확인)
3. **설문 문항 내용**
4. **생성할 Google Drive 폴더 URL** (선택 — 미지정 시 내 드라이브)

### Step 2. 도메인 커스터마이징 (`templates/Code.gs` 복사 후 조정)
- `SURVEY_PROFILE`: 새 설문 주제에 맞는 브랜드명·페이지 타이틀 반영
- `TOOL_ALIASES`, `CLUSTERS`, `PROTECTED_NOUN_END_RE`, `COMPOUND_PATTERNS`, `STOPWORDS`: 새 주제에 맞는 핵심 용어·군집·보호 복합명사(예: `수행평가`, `형성평가`, `바이브코딩` 등 짤림 방지) 조정
- Gemini API 연동 모델은 반드시 **`gemini-3.8-flash`** (`DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash'`)를 유지한다.
- 수정 후 `node scripts/03_test_korean_nlp.js`로 문법 및 한국어 키워드 짤림 방지·동적 컬럼 매핑 테스트를 통과시킨다.

### Step 3. 네이티브 Google Sheets + Google Forms 생성 및 연동
- **절대 규칙**: `.xlsx` 파일에 Apps Script나 폼을 붙이지 않는다. 반드시 **네이티브 Google Spreadsheet(`.gsheet`)** 를 새로 생성한다.
- **명단 무의존**: 학생 명단·연수생 명단 시트 없이 100% 독립 작동한다.
- **고속 생성 권장 경로**:
  1. 가능하면 `FormApp.create()` (`createCourseFormAndSync`)를 통해 **`form.setCollectEmail(false)` → 문항 추가 → `form.setDestination(SPREADSHEET)`** 순으로 실행해 이메일 열 삽입으로 인한 컬럼 밀림을 원천 차단한다.
  2. 브라우저 UI로 폼을 생성할 경우에도 반드시 `설정 > 응답 > 이메일 주소 수집: 수집하지 않음`으로 설정하고, `설문지 응답 시트`에 불필요한 이메일 열이 생겼다면 재연동해 깨끗한 컬럼 정합성을 확보한다.
  3. 응답자 공개 설정: `링크가 있는 모든 사용자에게 공개`, 식별자는 자유로운 **닉네임** 기본값.

### Step 4. Apps Script 4개 파일 저장 및 웹 앱 배포
1. 새 스프레드시트의 `[확장 프로그램] > [Apps Script]`에 `Code.gs`, `Index.html`, `Styles.html`, `Scripts.html` 4개 파일을 저장한다(`clasp push` 가능 시 우선 사용, 불가 시 브라우저 편집기 사용).
2. `[배포] > [새 배포] > 유형: 웹 앱`으로 배포한다.
   - 보안 경계: Google 로그인 또는 최초 OAuth `[액세스 승인]` 팝업(`accounts.google.com`)이 나타나면 절대 우회하지 말고 사용자에게 직접 클릭을 안내한다.
   - 기존 배포 수정 시에는 반드시 `[배포 관리] > 수정 > 버전: 새 버전`으로 게시한다.

---

## 3. 보안 및 개인정보 보호 필수 체크리스트

1. **개인정보(PII) 차단**: 연수생 명단·학습자 명단·명렬표·`.xlsx`는 `.gitignore`로 영구 제외하며, 설문에서도 이메일 자동 수집을 끈다.
2. **웹 앱 폼 생성 권한 보호**: 공개 대시보드에서 외부인이 임의로 새 폼을 만들지 못하도록 스프레드시트 메뉴 `관리자 PIN 설정 (ADMIN_PIN)` 사용을 권장한다.
3. **열람 범위 최소화**: 프로젝터 전용이면 웹 앱 액세스를 `나만`, 교내 공유면 `<학교 도메인> 내 모든 사용자`로 제한하는 옵션을 안내한다.
4. **XSS·API 키 보호**: 모든 응답 텍스트는 `escapeHtml`/`escapeAttr` 처리, 외부 링크는 `http/https` 스킴만 허용, `GEMINI_API_KEY`는 `PropertiesService.getScriptProperties()`에만 보관한다.

---

## 4. 최종 완료 보고 형식
작업 완료 시 사용자에게 아래 3개 링크를 명확히 전달한다:
1. **참여자 공유용 구글 설문 응답 링크** (`viewform`)
2. **연동된 네이티브 구글 스프레드시트 링크** (학교 일반용일 경우 학년/반 탭 포함)
3. **실시간 대시보드 웹 앱 링크** (`/exec`)
