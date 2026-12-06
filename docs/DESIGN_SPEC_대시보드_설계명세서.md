# 상세 설계 명세서 (Design Specification)
## 리퀴드 글래스 실시간 설문 분석 대시보드 UI/UX · API · 일반화 재현 가이드 (v2.0)

- **저장소**: https://github.com/roughkyo/form_dashboardauto
- **핵심 파일**: `apps_script/Code.gs`, `apps_script/Index.html`, `apps_script/Styles.html`, `apps_script/Scripts.html`, `apps_script/appsscript.json`
- **선택적 AI 모델**: `gemini-3.8-flash` (API 키 미설정 시 내장 한국어 NLP 엔진 기본 동작)
- **파일 저장 위치**: 사용자가 지정한 Google Drive 폴더(미지정 시 `내 드라이브` 루트) 안에 네이티브 Google 스프레드시트와 연동된 Google Form이 함께 저장됨 (`DriveApp.moveTo` 자동 정렬)

---

## 1. 리퀴드 글래스 디자인 시스템 (`Styles.html`)

| 요소 | 화이트모드 (`[data-theme="light"]`) | 다크모드 (`[data-theme="dark"]`) |
|---|---|---|
| **배경 캔버스** | 라임스톤 그라데이션 (`#d9dad4` + `#ebece6` / `#c9cbc4`) | 딥 차콜 그라데이션 (`#272a29` + `#454943` / `#343a37`) |
| **유리 카드 (`.glass`)** | `rgba(255,255,253,0.56)` + `blur(20px) saturate(1.45)` | `rgba(37,42,40,0.58)` + `blur(20px) saturate(1.45)` |
| **주 텍스트 / 보조** | `#141b24` / `#647182` | `#f1f5f9` / `#94a3b8` |
| **카테고리 팔레트** | `#2563eb`, `#0ea5e9`, `#6366f1`, `#10b981`, `#f59e0b`, `#ec4899` | `#60a5fa`, `#38bdf8`, `#818cf8`, `#34d399`, `#fbbf24`, `#f472b6` |
| **구름 실루엣** | `rgba(255,255,255,0.72)` / 테두리 `rgba(37,99,235,0.20)` | `rgba(30,36,35,0.65)` / 테두리 `rgba(96,165,250,0.28)` |
| **타이포그래피** | `Manrope` + `Pretendard`, `tabular-nums` | 동일 |

---

## 2. 화면 구조 및 인터랙션 명세 (`Index.html` + `Scripts.html`)

### 2.1 상단 플로팅 리퀴드 글래스 헤더 (`.ixd-top`)
- **좌측**: 브랜드 마크 + 타이틀 (`AI 수업 Insights`)
- **중앙**: **GSAP 탄성 슬라이딩 알약 탭 바 (`#navTabs`)** — `통합 분석` | `워드 클라우드` | `엣지케이스` | `수업 군집` | `전체 사례`
- **우측**: 수동 새로고침, 5초 자동 동기화 알림 벨, **`☀️ 화이트 | 🌙 다크` 세그먼트 스위치**, 연동 시트 열기 버튼

### 2.2 툴바 및 멀티 스코프 필터 (`.toolbar`)
- **과목/연수 드롭다운 (`#courseSheetFilter`)**: 2개 이상 과목/연수 폼이 연동되면 자동 표시, 선택 시 해당 시트 데이터로 즉시 전환.
- **학년 필터 (`#gradeFilter`) & 반 필터 (`#classFilter`)**: 설문에 학년/반 컬럼이 존재하면 자동 활성화되며, 선택 시 `getDashboardData({ sheetName, grade, classNum })`를 호출해 **KPI·핵심요약·구름 워드클라우드·엣지케이스·군집·피드 전체를 해당 학년/반 기준으로 재집계**.
- **군집 필터 / 활용도 필터 / 전역 검색 / 필터 초기화 / 레이아웃 초기화**
- **액션 버튼**: `📝 새 과목·연수 폼 만들기` (`#formBuilderModal`), `구글 설문 응답하기 ↗`, `+ 사례 등록`

### 2.3 드래그 앤 드롭 카드 보드 (`#overviewBoard`)
- 모든 카드 상단 중앙에 6-dot 그립 핸들(`.drag-handle`, `⋮⋮`) 배치.
- HTML5 Drag & Drop으로 카드 순서 자유 변경 → `localStorage` 영구 저장 → 변경 시 상단 `레이아웃 초기화` 버튼 자동 표시.
- 포인터 이동 시 3D 원근 틸트(`rotationX`, `rotationY`) 및 유리 광택 스포트라이트(`--mx`, `--my`) 적용.

### 2.4 주요 분석 카드 명세
1. **KPI 스파크라인 카드 4열**: 총 긍정 사례 / 활용 AI·디지털 도구 / 현재 지속 활용률 / 엣지케이스 & 링크 공유율 (Chart.js 스파크라인 + 비교선).
2. **실시간 핵심 요약 카드**: 자동 헤드라인 + 3줄 핵심 인사이트 + 대표 사례 3건 하이라이트.
3. **구름 모양 워드 클라우드 (`7컬럼`)**: 구름 SVG 실루엣 내부 나선형 배치, 단어 클릭 시 캡슐 하이라이트 + 교차 필터링.
4. **수업 활용 군집 vs 상위 도구 (`5컬럼`)**: `군집 / 도구` 전환 토글 + 상위 2개 수치 요약 + 둥근 막대 차트.
5. **✨ 엣지케이스 키워드 섹션 (`12컬럼` + 전용 탭)**: 소수(1~2건) 희소 키워드, 희소도 배지, 작성자 닉네임·도구·1줄 요약, 클릭 시 즉시 필터링.
6. **실시간 응답 유입 추이 Area (`8컬럼`) + 군집별 점유율 도넛 (`4컬럼`)**.
7. **6대 의미 군집 카드 그리드 + 실시간 응답 사례 피드** (학년/반 배지 + 군집 배지 + 지속 활용 배지 + 1~5번 원문 + 자료 링크 버튼).

---

## 3. 서버-클라이언트 API 계약 (`Code.gs ↔ Scripts.html`)

| 함수명 | 입력 파라미터 | 반환 JSON 핵심 필드 |
|---|---|---|
| `getLiveVersion()` | 없음 | `{ version, rowCount, timestamp }` |
| `getDashboardData(opts)` | `{ sheetName, grade, classNum }` | `{ spreadsheetUrl, formUrl, activeSheetName, availableCourses[], hasGradeClass, availableGrades[], availableClasses[], stats: { totalResponses, uniqueTools, highUsageRate, linkShareRate, topTools[], wordCloud[], edgeCaseKeywords[], clusterStats[], timeline[], executiveSummary }, cases[] }` |
| `createCourseFormAndSync(cfg)` | `{ courseName, surveyTitle, useGradeClass, confirmedNoGradeClass, grades[], classes[], questions[] }` | `{ status: 'CREATED' \| 'CONFIRM_NO_GRADE_CLASS' \| 'EXISTS', form, createdTabs[] }` |
| `submitSurveyResponse(payload)` | `{ sheetName, grade, classNum, respondent, tools, situation, details, status, link }` | 최신 `getDashboardData` 결과 |
| `syncGradeClassTabs()` | 없음 | 생성/동기화된 학년/반 탭 개수 |

---

## 4. 다른 사용자가 동일 결과물을 재현하는 5단계 체크리스트

1. **저장소 다운로드**: `git clone https://github.com/roughkyo/form_dashboardauto.git`
2. **네이티브 Google 스프레드시트 생성**: Google Drive에서 `+ 새로 만들기 → Google 스프레드시트` 생성.
3. **Apps Script 4개 파일 복사**: `[확장 프로그램] → [Apps Script]`에 `apps_script/Code.gs`, `Index.html`, `Styles.html`, `Scripts.html`(+ `appsscript.json`) 붙여넣고 저장.
4. **과목/연수 구글 폼 자동 생성**: 스프레드시트 새로고침 후 상단 메뉴 **`📊 AI 수업사례 대시보드 → 📝 새 과목·연수 구글 폼 자동 생성`** 실행 (학년/반 사용 여부 선택, 학년/반 탭 자동 생성 + `⚡ 트리거 설치`).
5. **웹 앱 배포**: Apps Script `[배포] → [새 배포] → 웹 앱 (실행: 나, 액세스: 모든 사용자)` → `[액세스 승인]` → 생성된 `/exec` URL을 화면에 띄우고 폼 링크를 참여자에게 공유!

### 타 도메인(일반 설문) 커스터마이징 3포인트
- `Code.gs`의 `TOOL_ALIASES` / `PROTECTED_NOUN_END_RE` / `STOPWORDS` → 새 주제의 핵심 용어·보호 명사로 교체
- `Code.gs`의 `CLUSTERS` 배열 → 새 주제의 4~6개 의미 군집으로 교체
- `Index.html`의 타이틀 및 폼 기본 문항 → 새 주제 문항으로 수정
