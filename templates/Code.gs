/**
 * AI·디지털 수업 긍정적 사례 설문 및 실시간 분석 대시보드
 * Google Apps Script Backend (Code.gs)
 */

const SHEET_NAMES = {
  RESPONSES: '설문응답',
  CACHE: '분석캐시',
  FORM_REGISTRY: '_과목연수_폼목록',
  META: '_대시보드메타'
};

// Gemini AI 기본 모델 설정 (Script Properties의 GEMINI_MODEL로 변경 가능)
const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';

// 설문 도메인 프로필 (새 설문 주제에 맞게 이 블록만 수정하면 대시보드 문구 자동 반영)
const SURVEY_PROFILE = {
  brandName: 'AI 수업 Insights',
  pageTitle: 'AI·디지털 수업 사례 Insights',
  itemUnit: '건'
};
// 설문 헤더 (첨부된 설문 양식과 동일)
const SURVEY_HEADERS = [
  '타임스탬프',
  '닉네임',
  '1️⃣ 자주 사용하는 AI / 디지털 도구 이름',
  '2️⃣ 어떤 상황에서?',
  '3️⃣ 구체적으로 어떻게 활용하였는지 적어주세요',
  '4️⃣ 지금은 잘 활용하고 있나요?',
  '5️⃣ 자료 링크를 올려주실 수 있을까요?'
];

// 대표 예시 행 (익명 샘플 사례)
const EXAMPLE_ROW = [
  new Date(),
  'AI탐구자',
  '패들렛 & 구글 스프레드시트',
  '수업: 프로젝트 수업에서 학생작품 갤러리 생성',
  '학생들의 수행 과정을 업로드하고, 피드백 할 때 활용함.',
  '항상 사용하고 있음',
  ''
];

// 도구 정규화 매핑 사전
const TOOL_ALIASES = [
  { canonical: '패들렛', patterns: ['패들렛', 'padlet', '패들릿'] },
  { canonical: '구글 스프레드시트', patterns: ['구글스프레드', '구글 스프레드', '스프레드시트', '스프레드 시트', '구글시트', 'google sheet', 'sheets'] },
  { canonical: '구글 설문/폼', patterns: ['구글폼', '구글 폼', '구글설문', 'google form'] },
  { canonical: '구글 클래스룸', patterns: ['클래스룸', 'classroom'] },
  { canonical: 'ChatGPT', patterns: ['chatgpt', '챗gpt', '챗지피티', 'gpt', '지피티', '오픈ai', 'openai'] },
  { canonical: 'Gemini', patterns: ['gemini', '제미나이', '제미니', '바드'] },
  { canonical: 'Claude', patterns: ['claude', '클로드'] },
  { canonical: 'NotebookLM', patterns: ['notebooklm', '노트북lm', '노트북엘엠'] },
  { canonical: '캔바', patterns: ['캔바', 'canva'] },
  { canonical: '미리캔버스', patterns: ['미리캔버스', 'miricanvas'] },
  { canonical: '카훗', patterns: ['카훗', 'kahoot'] },
  { canonical: '퀴지즈', patterns: ['퀴지즈', 'quizizz', '퀴즈앤', 'quizn'] },
  { canonical: '멘티미터', patterns: ['멘티미터', 'mentimeter'] },
  { canonical: '띵커벨', patterns: ['띵커벨', 'thinkerbell'] },
  { canonical: '노션', patterns: ['노션', 'notion'] },
  { canonical: '자작자작', patterns: ['자작자작'] },
  { canonical: '알지오매스', patterns: ['알지오매스', 'algeomath'] },
  { canonical: '지오지브라', patterns: ['지오지브라', 'geogebra'] },
  { canonical: '투닝/웹툰AI', patterns: ['투닝', 'tooning'] },
  { canonical: 'Suno/음악AI', patterns: ['suno', '수노'] },
  { canonical: '클래스카드', patterns: ['클래스카드', 'classcard'] },
  { canonical: '엔트리/스크래치', patterns: ['엔트리', '스크래치', 'scratch'] },
  { canonical: '파이썬/코랩', patterns: ['코랩', 'colab', '파이썬', 'python'] },
  { canonical: '에듀테크/기타', patterns: ['에듀테크', 'ai디지털교과서', 'aidt', '디지털교과서'] }
];

// 수업 활용 군집(Cluster) 정의
const CLUSTERS = [
  {
    id: 'collaboration',
    name: '프로젝트·협업 갤러리',
    shortName: '협업·갤러리',
    color: '#6366F1',
    bg: '#EEF2FF',
    description: '학생 산출물 공유, 모둠 활동, 실시간 보드 협업 중심 활용',
    keywords: ['패들렛', '갤러리', '프로젝트', '모둠', '협업', '공유', '작품', '게시판', '토론', '공동', '발표', '보드', '댓글', '상호']
  },
  {
    id: 'feedback',
    name: '형성평가·실시간 피드백',
    shortName: '평가·피드백',
    color: '#10B981',
    bg: '#ECFDF5',
    description: '수행 과정 점검, 퀴즈·설문 기반 즉각적 피드백 및 성찰',
    keywords: ['피드백', '평가', '형성평가', '퀴즈', '수행', '과정', '점검', '첨삭', '채점', '설문', '진단', '오답', '카훗', '퀴지즈', '띵커벨', '멘티미터', '확인']
  },
  {
    id: 'genai',
    name: '생성형 AI·개별화 학습',
    shortName: '생성형 AI·맞춤',
    color: '#8B5CF6',
    bg: '#F5F3FF',
    description: 'ChatGPT·Gemini 등을 활용한 질문 생성, 맞춤형 튜터링·글쓰기 지원',
    keywords: ['gpt', 'chatgpt', '챗지피티', 'gemini', '제미나이', 'claude', '클로드', '프롬프트', '질문', '대화', '맞춤', '개별', '글쓰기', '요약', '번역', '아이디어', 'ai', '인공지능', '튜터', '탐색']
  },
  {
    id: 'creative',
    name: '시각·멀티미디어 창작',
    shortName: '창작·시각화',
    color: '#F59E0B',
    bg: '#FFFBEB',
    description: '포스터, 카드뉴스, 인포그래픽, 영상·웹툰·음악 등 디지털 창작',
    keywords: ['캔바', '미리캔버스', '디자인', '포스터', '카드뉴스', '영상', '이미지', '웹툰', '투닝', '창작', '제작', '시각', '슬라이드', '인포그래픽', '발표자료', 'suno', '음악']
  },
  {
    id: 'data',
    name: '데이터·탐구·시뮬레이션',
    shortName: '데이터·탐구',
    color: '#0EA5E9',
    bg: '#F0F9FF',
    description: '스프레드시트·코딩·시뮬레이션 도구를 활용한 데이터 수집과 분석',
    keywords: ['스프레드시트', '엑셀', '시트', '데이터', '그래프', '통계', '실험', '탐구', '관찰', '시뮬레이션', '코랩', '파이썬', '코딩', '알지오매스', '지오지브라', '계산', '분석']
  },
  {
    id: 'workflow',
    name: '수업 설계·학급경영 자동화',
    shortName: '설계·자동화',
    color: '#EC4899',
    bg: '#FDF2F8',
    description: '수업 자료 구조화, 루브릭·생활기록부 지원, 학급 운영 효율화',
    keywords: ['수업설계', '지도안', '루브릭', '자동화', '노션', '정리', '관리', '아카이브', '누적', '학급', '출결', '업무', '기록', '세특', '문서', '템플릿']
  }
];

// 한국어 불용어 목록 (일반 서술어·관형어·부사 필터링)
const STOPWORDS = new Set([
  '있는', '있음', '있습니다', '있고', '있어', '하는', '하고', '합니다', '함', '함께', '했음', '하였다', '했습니다',
  '활용', '활용함', '활용하고', '활용하여', '활용해서', '활용한', '사용', '사용함', '사용하고', '사용하여', '사용해서',
  '수업', '수업에서', '수업에', '학생', '학생들', '학생들이', '학생들의', '학생들을', '선생님', '교사',
  '통해', '위해', '대한', '대해', '관련', '매우', '정말', '아주', '자주', '항상', '계속', '지금', '현재',
  '경우', '때문', '정도', '내용', '부분', '가지', '것을', '것이', '것은', '것', '등', '및', '또는', '그리고',
  '할', '때', '수', '중', '더', '잘', '많이', '모두', '모든', '직접', '이후', '이전', '결과', '상황', '구체적으로',
  '도구', '이름', '자료', '링크', '없음', '해당', '가능', '도움', '효과', '진행', '진행함', '만들기', '생성',
  '업로드', '업로드하고', '적어주세요', '올려주실', '있나요', '어떤', '어떻게',
  '간단한', '간단히', '자연스러운', '다듬', '바탕', '제공', '평상시', '준비', '쉽게', '빠르게', '다양한', '여러'
]);

// 1음절 조사 제거 시 절대 자르면 안 되는 명사 어근 보호 패턴 (예: 수행평가 → '가' 보존)
const PROTECTED_NOUN_END_RE = /(평가|교과|결과|효과|참가|추가|전문가|작가|국가|자료|지도|활동|기록|도구|문제|과제|주제|사례|방식|이해|적용|연계|체계|매체|기계|설계|통계|관계|단계|환경|성찰|발표|토론|협업|피드백|포트폴리오|코딩|어플|해커톤|워크숍|갤러리|학습지|글쓰기|말하기|읽기|쓰기|이야기|자동화|시각화|개별화|교과서|루브릭)$/;

// 띄어쓰기 복합어 정규화 사전
const COMPOUND_PATTERNS = [
  [/수행\s+평가/g, '수행평가'],
  [/형성\s+평가/g, '형성평가'],
  [/동료\s+평가/g, '동료평가'],
  [/자기\s+평가/g, '자기평가'],
  [/과정\s*중심\s*평가/g, '과정중심평가'],
  [/바이브\s+코딩/g, '바이브코딩'],
  [/학생\s+활동\s*기록/g, '학생활동기록'],
  [/AI\s*디지털\s*교과서/gi, 'AI디지털교과서'],
  [/구글\s*스프레드\s*시트/g, '구글스프레드시트']
];

/**
 * 스프레드시트 열릴 때 커스텀 메뉴 생성
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('📊 AI 수업사례 대시보드')
    .addItem('🚀 실시간 대시보드 열기 (사이드/모달)', 'openDashboardModal')
    .addItem('🌐 웹앱 배포 안내 및 URL 확인', 'showWebAppGuide')
    .addSeparator()
    .addItem('📝 새 과목·연수 구글 폼 자동 생성', 'openFormCreatorPrompt')
    .addItem('📑 학년/반별 시트 탭 자동 생성·동기화', 'syncGradeClassTabs')
    .addItem('⚡ 폼 제출 시 학년/반 자동 분배 트리거 설치', 'installFormSubmitTrigger')
    .addSeparator()
    .addItem('📋 설문 시트 초기 세팅 (양식 생성)', 'setupSurveySpreadsheet')
    .addItem('🧪 테스트용 샘플 사례 8건 추가', 'seedSampleResponses')
    .addItem('🔄 분석 캐시 전체 재계산', 'rebuildAnalysisCache')
    .addSeparator()
    .addItem('🤖 Gemini API 키 설정 (3.8-flash, 선택사항)', 'promptGeminiApiKey')
    .addItem('🔐 관리자 PIN 설정 (웹앱 폼 생성 보호)', 'promptAdminPin')
    .addToUi();
}

/**
 * 등록된 과목/연수 응답 시트 목록 조회 (명단 없이 독립 동작)
 */
function listResponseSheets_(ss) {
  const registry = loadFormRegistry_(ss);
  const regBySheet = {};
  registry.forEach(r => { if (r.sheetName) regBySheet[r.sheetName] = r; });

  const sheets = ss.getSheets();
  const result = [];
  sheets.forEach(s => {
    const name = s.getName();
    if (name === SHEET_NAMES.CACHE || name === SHEET_NAMES.FORM_REGISTRY || name === SHEET_NAMES.META) return;
    if (name.indexOf('설문지 응답') === 0 || name.indexOf('Form Responses') === 0 || name === SHEET_NAMES.RESPONSES || regBySheet[name]) {
      const reg = regBySheet[name];
      result.push({
        sheetName: name,
        courseName: reg ? reg.courseName : name,
        formUrl: reg ? reg.responderUrl : '',
        useGradeClass: reg ? reg.useGradeClass : false
      });
    }
  });
  return result;
}

/**
 * Google Forms 연동 응답 시트 자동 탐색 (특정 시트명 우선 → 폼 연동 시트 → 설문응답 시트)
 */
function getResponseSheet_(ss, preferredSheetName) {
  if (preferredSheetName) {
    const exact = ss.getSheetByName(preferredSheetName);
    if (exact) return exact;
  }
  const sheets = ss.getSheets();
  // 1순위: 가장 최근 생성된 Google Form 연동 시트
  for (let i = sheets.length - 1; i >= 0; i--) {
    const name = sheets[i].getName();
    if (name.indexOf('설문지 응답') === 0 || name.indexOf('Form Responses') === 0) {
      return sheets[i];
    }
  }
  // 2순위: 기본 설문응답 시트
  return ss.getSheetByName(SHEET_NAMES.RESPONSES);
}

/**
 * 1행 헤더 기반 동적 컬럼 매핑 (학년/반 추가·문항 순서 변경에도 컬럼 밀림 방지)
 */
function resolveColumnMap_(headerRow) {
  const map = {
    timestamp: 0,
    grade: -1,
    classNum: -1,
    gradeClass: -1,
    respondent: -1,
    tools: -1,
    situation: -1,
    details: -1,
    status: -1,
    link: -1
  };
  const headers = (headerRow || []).map(h => String(h || '').trim());
  headers.forEach((h, i) => {
    const lower = h.toLowerCase();
    if (i === 0 && /타임스탬프|timestamp|일시/.test(lower)) { map.timestamp = i; return; }
    if (map.gradeClass < 0 && /학년\s*[/·-]\s*반|학급|분반/.test(lower)) { map.gradeClass = i; return; }
    if (map.grade < 0 && /^학년|학년\s*\(/.test(lower)) { map.grade = i; return; }
    if (map.classNum < 0 && /^반$|반\s*\(|학급명|몇\s*반/.test(lower)) { map.classNum = i; return; }
    if (map.respondent < 0 && /닉네임|성명|이름|학교|작성자|응답자/.test(lower) && !/도구/.test(lower)) { map.respondent = i; return; }
    if (map.tools < 0 && /도구|툴|tool|1️⃣/.test(lower)) { map.tools = i; return; }
    if (map.situation < 0 && /상황|맥락|언제|2️⃣/.test(lower)) { map.situation = i; return; }
    if (map.details < 0 && /구체적|어떻게|활용|내용|사례|3️⃣/.test(lower) && !/지금|잘/.test(lower)) { map.details = i; return; }
    if (map.status < 0 && /지금|지속|활용하고|빈도|4️⃣/.test(lower)) { map.status = i; return; }
    if (map.link < 0 && /링크|url|자료|첨부|5️⃣/.test(lower)) { map.link = i; return; }
  });

  // 폴백: 학년/반 열이 없을 때 기존 7컬럼 표준 인덱스 유지
  const offset = (map.grade >= 0 ? 1 : 0) + (map.classNum >= 0 ? 1 : 0) + (map.gradeClass >= 0 ? 1 : 0);
  if (map.respondent < 0) map.respondent = 1 + offset;
  if (map.tools < 0) map.tools = 2 + offset;
  if (map.situation < 0) map.situation = 3 + offset;
  if (map.details < 0) map.details = 4 + offset;
  if (map.status < 0) map.status = 5 + offset;
  if (map.link < 0) map.link = 6 + offset;
  return map;
}

/**
 * 과목/연수별 폼 레지스트리 읽기·저장
 */
function loadFormRegistry_(ss) {
  const s = ss.getSheetByName(SHEET_NAMES.FORM_REGISTRY);
  if (!s || s.getLastRow() < 2) return [];
  const rows = s.getRange(2, 1, s.getLastRow() - 1, 7).getValues();
  return rows.filter(r => r[0]).map(r => ({
    courseName: String(r[0]).trim(),
    formId: String(r[1]).trim(),
    responderUrl: String(r[2]).trim(),
    editUrl: String(r[3]).trim(),
    sheetName: String(r[4]).trim(),
    useGradeClass: String(r[5]).trim() === 'Y',
    createdAt: String(r[6]).trim()
  }));
}

function appendFormRegistry_(ss, entry) {
  const s = ensureHelperSheet_(ss, SHEET_NAMES.FORM_REGISTRY, [
    'courseName', 'formId', 'responderUrl', 'editUrl', 'sheetName', 'useGradeClass', 'createdAt'
  ]);
  s.appendRow([
    entry.courseName,
    entry.formId,
    entry.responderUrl,
    entry.editUrl,
    entry.sheetName,
    entry.useGradeClass ? 'Y' : 'N',
    new Date().toISOString()
  ]);
}

/**
 * 과목 또는 연수명 기준 새 Google Form 생성 — 웹앱 진입점 (클라이언트 bypass 불가, 관리자 인증 필수)
 */
function createCourseFormAndSync(config) {
  const cfg = config || {};
  if (!isAdminAuthorized_(cfg)) {
    return {
      status: 'PIN_REQUIRED',
      message: '관리자 인증(PIN)이 필요합니다. 스프레드시트 메뉴에서 설정한 관리자 PIN으로 먼저 잠금을 해제해 주세요.'
    };
  }
  return createCourseFormInternal_(cfg);
}

/**
 * 내부 전용 폼 생성 엔진 (언더스코어 접미사로 클라이언트 google.script.run 직접 호출 원천 차단)
 */
function createCourseFormInternal_(config) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const courseName = String(config.courseName || '').trim();
  const surveyTitle = String(config.surveyTitle || 'AI·디지털 수업 긍정 사례 설문').trim();
  const surveyDesc = String(config.surveyDesc || '닉네임으로 자유롭게 참여해 주세요! 응답 내용은 실시간 대시보드에 바로 반영됩니다.').trim();
  const useGradeClass = Boolean(config.useGradeClass);
  const confirmedNoGradeClass = Boolean(config.confirmedNoGradeClass);
  const grades = Array.isArray(config.grades) && config.grades.length ? config.grades : ['1학년', '2학년', '3학년'];
  const classes = Array.isArray(config.classes) && config.classes.length ? config.classes : ['1반', '2반', '3반'];

  if (!courseName) {
    throw new Error('과목명 또는 연수명을 입력해 주세요.');
  }

  // 요구사항 3: 학년/반 구분이 없는 설문은 반드시 사용자에게 한 번 더 확인
  if (!useGradeClass && !confirmedNoGradeClass) {
    return {
      status: 'CONFIRM_NO_GRADE_CLASS',
      message: '현재 설문에 학년/반 구분이 포함되어 있지 않습니다. 학년/반 구분 없이 전체 통합 설문으로 생성하시겠습니까?'
    };
  }

  // 요구사항 5: 과목/연수명이 기존과 다르면 새로운 Google Form 생성 (중복 확인)
  const existing = loadFormRegistry_(ss).find(r => r.courseName === courseName);
  if (existing && !config.forceCreateNew) {
    return {
      status: 'EXISTS',
      message: `'${courseName}' 과목/연수의 구글 폼이 이미 존재합니다.`,
      form: existing
    };
  }

  const beforeSheets = new Set(ss.getSheets().map(s => s.getName()));
  const fullTitle = `[${courseName}] ${surveyTitle}`;
  const form = FormApp.create(fullTitle);
  form.setDescription(surveyDesc);
  form.setCollectEmail(false);
  try { form.setRequireLogin(false); } catch (e) {}

  // 생성된 구글 폼을 현재 스프레드시트가 위치한 동일한 Google Drive 폴더로 자동 이동
  try {
    const ssFile = DriveApp.getFileById(ss.getId());
    const parents = ssFile.getParents();
    if (parents.hasNext()) {
      const targetFolder = parents.next();
      DriveApp.getFileById(form.getId()).moveTo(targetFolder);
    }
  } catch (e) {
    // DriveApp 권한 미승인 시 기본 위치(내 드라이브 루트)에 유지
  }

  // 학년/반 문항 자동 추가
  if (useGradeClass) {
    form.addListItem().setTitle('학년').setChoiceValues(grades).setRequired(true);
    form.addListItem().setTitle('반').setChoiceValues(classes).setRequired(true);
  }

  // 설문 핵심 문항 추가 (커스텀 문항 또는 기본 6문항)
  const customQuestions = Array.isArray(config.questions) && config.questions.length ? config.questions : [
    { title: '닉네임 (자유롭고 재치 있는 별명 환영! 😎)', type: 'text', required: true },
    { title: '1️⃣ 자주 사용하는 AI / 디지털 도구 이름', type: 'text', required: true },
    { title: '2️⃣ 어떤 상황에서?', type: 'text', required: true },
    { title: '3️⃣ 구체적으로 어떻게 활용하였는지 적어주세요', type: 'paragraph', required: true },
    { title: '4️⃣ 지금은 잘 활용하고 있나요?', type: 'text', required: true },
    { title: '5️⃣ 자료 링크를 올려주실 수 있을까요?', type: 'text', required: false }
  ];

  customQuestions.forEach(q => {
    const item = q.type === 'paragraph' ? form.addParagraphTextItem() : form.addTextItem();
    item.setTitle(q.title).setRequired(Boolean(q.required));
  });

  // 스프레드시트에 자동 연동
  form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());
  SpreadsheetApp.flush();

  // 새로 생성된 응답 시트 탐색 후 과목/연수명 접두사로 알아보기 쉽게 유지/기록
  const afterSheets = ss.getSheets();
  let linkedSheet = afterSheets.find(s => !beforeSheets.has(s.getName()));
  if (!linkedSheet) {
    linkedSheet = getResponseSheet_(ss);
  }
  const linkedSheetName = linkedSheet ? linkedSheet.getName() : SHEET_NAMES.RESPONSES;

  const entry = {
    courseName: courseName,
    formId: form.getId(),
    responderUrl: form.getPublishedUrl(),
    editUrl: form.getEditUrl(),
    sheetName: linkedSheetName,
    useGradeClass: useGradeClass
  };
  appendFormRegistry_(ss, entry);

  // 요구사항 4: 학년/반을 구글 시트 안의 새로운 탭으로 자동 구분 생성
  const createdTabs = [];
  if (useGradeClass && linkedSheet) {
    const colMap = resolveColumnMap_(linkedSheet.getRange(1, 1, 1, linkedSheet.getLastColumn()).getValues()[0]);
    const gradeColLetter = columnToLetter_(colMap.grade + 1);
    const classColLetter = columnToLetter_(colMap.classNum + 1);
    grades.forEach(g => {
      classes.forEach(c => {
        const tabName = sanitizeSheetName_(`${courseName}_${g}_${c}`);
        let tab = ss.getSheetByName(tabName);
        if (!tab) {
          tab = ss.insertSheet(tabName);
          // QUERY 수식으로 마스터 응답 시트에서 해당 학년/반 행만 실시간 자동 분리 표시
          const escapedSource = linkedSheetName.replace(/'/g, "''");
          tab.getRange('A1').setFormula(
            `=IFERROR(QUERY('${escapedSource}'!A:Z, "SELECT * WHERE ${gradeColLetter} = '${g}' AND ${classColLetter} = '${c}'", 1), "아직 ${g} ${c} 응답이 없습니다.")`
          );
          tab.setFrozenRows(1);
          createdTabs.push(tabName);
        }
      });
    });
  }

  bumpDataVersion_();
  return {
    status: 'CREATED',
    form: entry,
    createdTabs: createdTabs
  };
}

/**
 * 스프레드시트 메뉴용 대화형 새 과목/연수 폼 생성 프롬프트
 */
function openFormCreatorPrompt() {
  requireAdminSession_();
  const ui = SpreadsheetApp.getUi();
  const cRes = ui.prompt('1/3. 과목명 또는 연수명 입력', '과목이나 연수명이 달라지면 새로운 구글 폼으로 구분 생성됩니다.\n예: 정보과, 기술가정, 심화과정 3기', ui.ButtonSet.OK_CANCEL);
  if (cRes.getSelectedButton() !== ui.Button.OK) return;
  const courseName = cRes.getResponseText().trim();
  if (!courseName) return;

  const gRes = ui.alert('2/3. 학년/반 구분 사용 여부', '설문에 [학년]과 [반] 문항을 넣고 구글 시트 안에 학년/반별 새 탭을 자동 생성할까요?', ui.ButtonSet.YES_NO_CANCEL);
  if (gRes === ui.Button.CANCEL) return;
  const useGradeClass = (gRes === ui.Button.YES);

  if (!useGradeClass) {
    const confirmRes = ui.alert('학년/반 미포함 재확인', '학년/반 구분이 없는 설문입니다. 학년/반 구분 없이 전체 통합 설문으로 생성하시겠습니까?', ui.ButtonSet.YES_NO);
    if (confirmRes !== ui.Button.YES) return;
  }

  let grades = ['1학년', '2학년', '3학년'];
  let classes = ['1반', '2반', '3반'];
  if (useGradeClass) {
    const grInput = ui.prompt('3/3. 학년·반 범위 입력', '쉼표로 구분해 입력하세요.\n형식: 1학년,2학년,3학년 / 1반,2반,3반,4반', ui.ButtonSet.OK_CANCEL);
    if (grInput.getSelectedButton() === ui.Button.OK && grInput.getResponseText().includes('/')) {
      const parts = grInput.getResponseText().split('/');
      grades = parts[0].split(',').map(s => s.trim()).filter(Boolean);
      classes = parts[1].split(',').map(s => s.trim()).filter(Boolean);
    }
  }

  const res = createCourseFormInternal_({
    courseName: courseName,
    useGradeClass: useGradeClass,
    confirmedNoGradeClass: !useGradeClass,
    grades: grades,
    classes: classes
  });

  if (res.status === 'CREATED') {
    ui.alert('구글 폼 생성 및 시트 연동 완료', `과목/연수: ${courseName}\n응답 링크: ${res.form.responderUrl}\n생성된 학년/반 탭: ${res.createdTabs.length}개`, ui.ButtonSet.OK);
  } else {
    ui.alert('안내', res.message || JSON.stringify(res), ui.ButtonSet.OK);
  }
}

/**
 * 실제 응답 데이터에 존재하는 학년/반 조합으로 시트 탭을 자동 생성·동기화
 */
function syncGradeClassTabs() {
  requireAdminSession_();
  return syncGradeClassTabsInternal_();
}

function syncGradeClassTabsInternal_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = getResponseSheet_(ss);
  if (!sheet || sheet.getLastRow() < 2) return 0;

  const lastCol = Math.max(sheet.getLastColumn(), 7);
  const header = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  const colMap = resolveColumnMap_(header);
  if (colMap.grade < 0 && colMap.classNum < 0 && colMap.gradeClass < 0) return 0;

  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, lastCol).getValues();
  const groups = {};
  rows.forEach(r => {
    const g = colMap.grade >= 0 ? String(r[colMap.grade] || '').trim() : '';
    const c = colMap.classNum >= 0 ? String(r[colMap.classNum] || '').trim() : '';
    const gc = colMap.gradeClass >= 0 ? String(r[colMap.gradeClass] || '').trim() : [g, c].filter(Boolean).join('_');
    if (!gc) return;
    if (!groups[gc]) groups[gc] = [];
    groups[gc].push(r);
  });

  let synced = 0;
  Object.entries(groups).forEach(([gcKey, groupRows]) => {
    const tabName = sanitizeSheetName_(gcKey);
    let tab = ss.getSheetByName(tabName);
    if (!tab) {
      tab = ss.insertSheet(tabName);
    }
    // QUERY 수식이 이미 걸려있으면 건드리지 않고, 정적 탭이면 동기화
    const a1Formula = tab.getRange('A1').getFormula();
    if (!a1Formula) {
      tab.clearContents();
      tab.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold');
      tab.getRange(2, 1, groupRows.length, header.length).setValues(groupRows);
      tab.setFrozenRows(1);
      synced++;
    }
  });
  return synced;
}

/**
 * 폼 제출 시 자동 학년/반 탭 분배 및 실시간 버전 갱신 트리거 설치
 */
function installFormSubmitTrigger() {
  requireAdminSession_();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ScriptApp.getProjectTriggers().forEach(t => {
    if (t.getHandlerFunction() === 'onFormSubmit') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('onFormSubmit').forSpreadsheet(ss).onFormSubmit().create();
  try {
    SpreadsheetApp.getUi().alert('실시간 폼 제출 트리거가 설치되었습니다. 응답 시 학년/반 탭과 대시보드가 자동 동기화됩니다.');
  } catch (e) {}
}

function columnToLetter_(colNum) {
  let letter = '';
  let n = colNum;
  while (n > 0) {
    const rem = (n - 1) % 26;
    letter = String.fromCharCode(65 + rem) + letter;
    n = Math.floor((n - 1) / 26);
  }
  return letter || 'A';
}

function sanitizeSheetName_(name) {
  return String(name || '학급').replace(/[\\\/\?\*\[\]:]/g, '_').slice(0, 95);
}

/**
 * Google Forms 제출 시 실시간 버전 갱신 + 학년/반 탭 자동 동기화
 */
function onFormSubmit(e) {
  try {
    syncGradeClassTabsInternal_();
    bumpDataVersion_();
  } catch (err) {}
}

/**
 * 시트 편집 시 실시간 버전 해시 갱신
 */
function onEdit(e) {
  try {
    if (!e || !e.range) return;
    const sheet = e.range.getSheet();
    const target = getResponseSheet_(e.source);
    if (!target || sheet.getName() !== target.getName()) return;

    const row = e.range.getRow();
    const col = e.range.getColumn();
    if (row >= 2 && col >= 2) {
      const tsCell = sheet.getRange(row, 1);
      if (!tsCell.getValue()) {
        tsCell.setValue(new Date());
      }
      bumpDataVersion_();
    }
  } catch (err) {
    // onEdit 권한 제한 시 무시
  }
}

/**
 * 관리자 세션 판정 (배포 소유자 계정 일치 여부)
 */
/**
 * [보안] 소유자(관리자) 세션 강제 검증 헬퍼
 * - Apps Script 공개 웹앱에서 F12 콘솔(google.script.run)로 관리 함수가 무단 호출되는 것을 차단한다.
 */
function requireAdminSession_() {
  if (!isAdminSession_()) {
    throw new Error('관리자(소유자) 세션에서만 실행할 수 있습니다.');
  }
}

/**
 * [보안] 스프레드시트 수식 인젝션(Formula Injection) 및 과대 입력 방어
 * - 선행 '=', '+', '-', '@', 탭/CR 문자가 오면 작은따옴표(')를 붙여 일반 텍스트로 고정한다.
 */
function sanitizeSheetCell_(val, maxLen) {
  const limit = maxLen || 2000;
  let s = String(val === undefined || val === null ? '' : val).trim();
  if (s.length > limit) s = s.slice(0, limit);
  if (/^[=+\-@\t\r]/.test(s)) {
    s = "'" + s;
  }
  return s;
}

/**
 * [보안] submitSurveyResponse 버스트 스팸 방어 (10초 윈도우당 최대 10건)
 */
function checkSubmitRateLimit_() {
  try {
    const cache = CacheService.getScriptCache();
    const bucket = Math.floor(Date.now() / 10000);
    const key = 'submit_rl_' + bucket;
    const count = parseInt(cache.get(key) || '0', 10) || 0;
    if (count >= 10) {
      throw new Error('요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.');
    }
    cache.put(key, String(count + 1), 15);
  } catch (e) {
    if (String(e.message || '').includes('요청이 너무 많습니다')) throw e;
  }
}

function isAdminSession_() {
  try {
    const active = Session.getActiveUser().getEmail();
    const effective = Session.getEffectiveUser().getEmail();
    return Boolean(active && effective && active.toLowerCase() === effective.toLowerCase());
  } catch (e) {
    return false;
  }
}

/**
 * 서버 발급 모달 토큰 검증 (F12 콘솔에서 임의 불리언 위조 불가)
 */
function verifyModalToken_(token) {
  const t = String(token || '').trim();
  if (!t || t.length < 16) return false;
  try {
    return CacheService.getScriptCache().get('modal_adm_' + t) === '1';
  } catch (e) {
    return false;
  }
}

/**
 * 관리자 권한 검증 (서버 발급 모달 토큰 / 소유자 세션 / ADMIN_PIN 일치)
 */
function isAdminAuthorized_(opts) {
  const o = opts || {};
  if (verifyModalToken_(o.modalToken)) return true;
  if (isAdminSession_()) return true;
  try {
    const savedPin = PropertiesService.getScriptProperties().getProperty('ADMIN_PIN');
    if (savedPin && String(o.adminPin || '').trim() === savedPin) return true;
  } catch (e) {}
  return false;
}

/**
 * 공개 웹앱에서 관리자 PIN 검증 후 시트 URL 반환 (5회 실패 시 10분 잠금)
 */
function verifyAdminPin(pin) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (isAdminSession_()) {
    return { ok: true, spreadsheetUrl: ss.getUrl(), message: '소유자 계정으로 관리자 모드가 활성화되었습니다.' };
  }
  const cache = CacheService.getScriptCache();
  const lockKey = 'admin_pin_locked';
  const failKey = 'admin_pin_fails';
  if (cache.get(lockKey) === '1') {
    return { ok: false, message: '인증 실패가 5회 누적되어 10분간 잠겼습니다. 잠시 후 다시 시도해 주세요.' };
  }
  const savedPin = PropertiesService.getScriptProperties().getProperty('ADMIN_PIN');
  if (!savedPin) {
    return { ok: false, message: '관리자 PIN이 설정되어 있지 않습니다. 스프레드시트 메뉴에서 [관리자 PIN 설정]을 먼저 등록해 주세요.' };
  }
  if (String(pin || '').trim() === savedPin) {
    cache.remove(failKey);
    return { ok: true, spreadsheetUrl: ss.getUrl(), message: '관리자 인증이 완료되었습니다.' };
  }
  const fails = Number(cache.get(failKey) || 0) + 1;
  cache.put(failKey, String(fails), 600);
  if (fails >= 5) {
    cache.put(lockKey, '1', 600);
    return { ok: false, message: '관리자 PIN 5회 오류로 10분간 잠겼습니다.' };
  }
  return { ok: false, message: `관리자 PIN이 일치하지 않습니다. (${fails}/5)` };
}

/**
 * 웹앱 엔트리포인트
 */
function doGet(e) {
  const template = HtmlService.createTemplateFromFile('Index');
  template.modalAdminToken = '';
  return template
    .evaluate()
    .setTitle('AI·디지털 수업 긍정적 사례 실시간 대시보드')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * HTML 파셜 인클루드 헬퍼
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * 스프레드시트 내부 모달로 대시보드 실행
 */
function openDashboardModal() {
  requireAdminSession_();
  const token = Utilities.getUuid();
  CacheService.getScriptCache().put('modal_adm_' + token, '1', 3600);
  const template = HtmlService.createTemplateFromFile('Index');
  template.modalAdminToken = token;
  const html = template
    .evaluate()
    .setWidth(1280)
    .setHeight(820);
  SpreadsheetApp.getUi().showModalDialog(html, 'AI·디지털 수업 긍정적 사례 실시간 대시보드');
}

/**
 * 웹앱 배포 안내 팝업
 */
function showWebAppGuide() {
  requireAdminSession_();
  let url = '';
  try {
    url = ScriptApp.getService().getUrl() || '';
  } catch (e) {}
  const msg = url
    ? '현재 배포된 웹앱 URL:\n' + url + '\n\n새 창에서 열어 실시간 프로젝터 대시보드로 활용하세요.'
    : '아직 웹앱으로 배포되지 않았습니다.\n\n[확장 프로그램] > [Apps Script] > 우측 상단 [배포] > [새 배포] > 유형: 웹 앱(액세스 권한: 모든 사용자)으로 배포하시면 전용 대시보드 URL이 생성됩니다.';
  SpreadsheetApp.getUi().alert('웹앱 대시보드 안내', msg, SpreadsheetApp.getUi().ButtonSet.OK);
}

/**
 * Gemini API 키 설정 다이얼로그 (기본 모델: gemini-3.8-flash)
 */
function promptGeminiApiKey() {
  requireAdminSession_();
  const ui = SpreadsheetApp.getUi();
  const res = ui.prompt(
    'Gemini API 키 설정 (기본 모델: ' + DEFAULT_GEMINI_MODEL + ')',
    '키를 입력하면 새 응답이 들어올 때마다 ' + DEFAULT_GEMINI_MODEL + ' 모델이 키워드·군집·핵심 요약을 자동 생성합니다.\n(비워두면 내장 한국어 정규표현식 NLP 엔진이 자동으로 동작합니다.)',
    ui.ButtonSet.OK_CANCEL
  );
  if (res.getSelectedButton() === ui.Button.OK) {
    const key = res.getResponseText().trim();
    const props = PropertiesService.getScriptProperties();
    if (key) {
      props.setProperty('GEMINI_API_KEY', key);
      props.setProperty('GEMINI_MODEL', DEFAULT_GEMINI_MODEL);
      ui.alert('Gemini API 키가 저장되었습니다. (모델: ' + DEFAULT_GEMINI_MODEL + ')');
    } else {
      props.deleteProperty('GEMINI_API_KEY');
      ui.alert('Gemini API 키가 제거되었습니다. 내장 분석 엔진 모드로 동작합니다.');
    }
    bumpDataVersion_();
  }
}

/**
 * 웹앱 폼 생성 보호용 관리자 PIN 설정 다이얼로그
 */
function promptAdminPin() {
  requireAdminSession_();
  const ui = SpreadsheetApp.getUi();
  const res = ui.prompt(
    '관리자 PIN 설정 (보안 보호)',
    '웹 앱에서 새 구글 폼을 생성할 때 요구할 숫자/문자 PIN을 입력하세요.\n(비워두면 PIN 잠금이 해제됩니다.)',
    ui.ButtonSet.OK_CANCEL
  );
  if (res.getSelectedButton() === ui.Button.OK) {
    const pin = res.getResponseText().trim();
    const props = PropertiesService.getScriptProperties();
    if (pin) {
      props.setProperty('ADMIN_PIN', pin);
      ui.alert('관리자 PIN이 설정되었습니다.');
    } else {
      props.deleteProperty('ADMIN_PIN');
      ui.alert('관리자 PIN이 해제되었습니다.');
    }
  }
}

/**
 * 설문 스프레드시트 초기 양식 세팅
 */
function setupSurveySpreadsheet() {
  requireAdminSession_();
  return setupSurveySpreadsheetInternal_();
}

function setupSurveySpreadsheetInternal_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAMES.RESPONSES);
  if (!sheet) {
    const firstSheet = ss.getSheets()[0];
    if (firstSheet && firstSheet.getLastRow() === 0 && firstSheet.getName() === '시트1') {
      firstSheet.setName(SHEET_NAMES.RESPONSES);
      sheet = firstSheet;
    } else {
      sheet = ss.insertSheet(SHEET_NAMES.RESPONSES, 0);
    }
  }

  // 헤더가 비어있거나 다르면 헤더 세팅
  const currentHeader = sheet.getRange(1, 1, 1, SURVEY_HEADERS.length).getValues()[0];
  const isEmpty = currentHeader.every(v => !String(v).trim());
  if (isEmpty) {
    sheet.getRange(1, 1, 1, SURVEY_HEADERS.length).setValues([SURVEY_HEADERS]);
    sheet.getRange(2, 1, 1, SURVEY_HEADERS.length).setValues([EXAMPLE_ROW]);
  }

  // 스타일링 (모던 인디고/슬레이트 디자인)
  sheet.setFrozenRows(1);
  const headerRange = sheet.getRange(1, 1, 1, SURVEY_HEADERS.length);
  headerRange
    .setBackground('#1E1B4B')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold')
    .setFontSize(10)
    .setVerticalAlignment('middle')
    .setHorizontalAlignment('center')
    .setWrap(true);
  sheet.setRowHeight(1, 44);

  // 열 너비 최적화
  const widths = [145, 160, 230, 270, 360, 210, 280];
  widths.forEach((w, idx) => sheet.setColumnWidth(idx + 1, w));

  // 본문 기본 서식 (2~200행)
  const bodyRange = sheet.getRange(2, 1, 199, SURVEY_HEADERS.length);
  bodyRange
    .setVerticalAlignment('top')
    .setWrap(true)
    .setFontSize(10)
    .setFontFamily('Pretendard, Noto Sans KR, Arial');
  sheet.getRange(2, 1, 199, 1).setNumberFormat('yyyy-MM-dd HH:mm');

  // 예시 행 연보라 강조
  sheet.getRange(2, 1, 1, SURVEY_HEADERS.length).setBackground('#F5F3FF');

  // 교차 행 배경색(Banding) 적용 (기존 밴딩 제거 후)
  sheet.getBandings().forEach(b => b.remove());
  sheet.getRange(1, 1, 200, SURVEY_HEADERS.length).applyRowBanding(SpreadsheetApp.BandingTheme.INDIGO, true, false);

  // 보조 시트 생성 (숨김 처리 가능)
  ensureHelperSheet_(ss, SHEET_NAMES.CACHE, ['rowHash', 'keywords', 'clusterId', 'clusterName', 'summary', 'tools', 'updatedAt']);
  ensureHelperSheet_(ss, SHEET_NAMES.META, ['key', 'value']);

  bumpDataVersion_();
}

function ensureHelperSheet_(ss, name, headers) {
  let s = ss.getSheetByName(name);
  if (!s) {
    s = ss.insertSheet(name);
    s.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    s.hideSheet();
  }
  return s;
}

/**
 * 실시간 폴링용 경량 버전 확인 API
 */
function getLiveVersion() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = getResponseSheet_(ss);
  const lastRow = sheet ? sheet.getLastRow() : 0;
  const cache = CacheService.getDocumentCache();
  let ver = cache.get('dashboard_ver');
  if (!ver) {
    ver = String(Date.now());
    cache.put('dashboard_ver', ver, 21600);
  }
  // 행 수와 내용 일부를 결합해 시트 직접 수정도 즉시 감지
  let sig = `${lastRow}:${ver}`;
  if (sheet && lastRow >= 2) {
    const tail = sheet.getRange(Math.max(2, lastRow - 2), 1, Math.min(3, lastRow - 1), 7).getValues();
    sig += ':' + Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(tail))).slice(0, 10);
  }
  return { version: sig, rowCount: Math.max(0, lastRow - 1), timestamp: new Date().toISOString() };
}

function bumpDataVersion_() {
  const cache = CacheService.getDocumentCache();
  cache.put('dashboard_ver', String(Date.now()), 21600);
}

/**
 * 대시보드에서 직접 설문 응답 등록
 */
function submitSurveyResponse(payload) {
  checkSubmitRateLimit_();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = getResponseSheet_(ss, payload.sheetName);
  if (!sheet) {
    setupSurveySpreadsheetInternal_();
    sheet = getResponseSheet_(ss, payload.sheetName);
  }

  const respondent = sanitizeSheetCell_(payload.respondent || '', 2000);
  const tools = sanitizeSheetCell_(payload.tools || '', 2000);
  const situation = sanitizeSheetCell_(payload.situation || '', 2000);
  const details = sanitizeSheetCell_(payload.details || '', 2000);
  const status = sanitizeSheetCell_(payload.status || '', 2000);
  const rawLink = String(payload.link || '').trim();
  const link = /^https?:\/\//i.test(rawLink) ? sanitizeSheetCell_(rawLink, 500) : '';
  const grade = sanitizeSheetCell_(payload.grade || '', 2000);
  const classNum = sanitizeSheetCell_(payload.classNum || '', 2000);

  if (!respondent || !tools) {
    throw new Error('닉네임과 사용 도구는 필수 입력 항목입니다.');
  }

  const lastCol = Math.max(sheet.getLastColumn(), SURVEY_HEADERS.length);
  const headerRow = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  const colMap = resolveColumnMap_(headerRow);
  const newRow = new Array(lastCol).fill('');
  newRow[colMap.timestamp] = new Date();
  if (colMap.grade >= 0) newRow[colMap.grade] = grade;
  if (colMap.classNum >= 0) newRow[colMap.classNum] = classNum;
  if (colMap.gradeClass >= 0) newRow[colMap.gradeClass] = [grade, classNum].filter(Boolean).join(' ');
  newRow[colMap.respondent] = respondent;
  newRow[colMap.tools] = tools;
  newRow[colMap.situation] = situation;
  newRow[colMap.details] = details;
  newRow[colMap.status] = status;
  if (colMap.link >= 0 && colMap.link < lastCol) newRow[colMap.link] = link;

  sheet.appendRow(newRow);

  const lastRow = sheet.getLastRow();
  sheet.getRange(lastRow, 1, 1, lastCol).setWrap(true).setVerticalAlignment('top');
  sheet.getRange(lastRow, 1).setNumberFormat('yyyy-MM-dd HH:mm');

  syncGradeClassTabsInternal_();
  bumpDataVersion_();
  return getDashboardData({ sheetName: sheet.getName() });
}

/**
 * 전체 대시보드 데이터 계산 및 반환 (명단 시트 없이 100% 독립 동작, 과목/연수 및 학년/반 필터 지원)
 */
function getDashboardData(options) {
  const opts = options || {};
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = getResponseSheet_(ss, opts.sheetName);
  if (!sheet) {
    setupSurveySpreadsheetInternal_();
    sheet = getResponseSheet_(ss, opts.sheetName);
  }

  const lastRow = sheet.getLastRow();
  const lastCol = Math.max(sheet.getLastColumn(), SURVEY_HEADERS.length);
  const headerRow = lastRow >= 1 ? sheet.getRange(1, 1, 1, lastCol).getValues()[0] : SURVEY_HEADERS;
  const colMap = resolveColumnMap_(headerRow);
  const rawValues = lastRow >= 2 ? sheet.getRange(2, 1, lastRow - 1, lastCol).getValues() : [];

  // 분석 캐시 로드
  const cacheMap = loadAnalysisCache_(ss);
  const geminiKey = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');

  const allCases = [];
  const cacheUpdates = [];
  const gradeSet = new Set();
  const classSet = new Set();

  rawValues.forEach((row, idx) => {
    const respondent = String(row[colMap.respondent] || '').trim();
    const rawTools = String(row[colMap.tools] || '').trim();
    const situation = String(row[colMap.situation] || '').trim();
    const details = String(row[colMap.details] || '').trim();
    const usageStatus = String(row[colMap.status] || '').trim();
    const resourceLink = colMap.link >= 0 ? String(row[colMap.link] || '').trim() : '';

    let grade = colMap.grade >= 0 ? String(row[colMap.grade] || '').trim() : '';
    let classNum = colMap.classNum >= 0 ? String(row[colMap.classNum] || '').trim() : '';
    if (!grade && !classNum && colMap.gradeClass >= 0) {
      const gcRaw = String(row[colMap.gradeClass] || '').trim();
      const m = gcRaw.match(/(\d+학년?)\s*[-/·\s]?\s*(\d+반?)/);
      if (m) { grade = m[1]; classNum = m[2]; } else { grade = gcRaw; }
    }
    const gradeClass = [grade, classNum].filter(Boolean).join(' ');
    if (grade) gradeSet.add(grade);
    if (classNum) classSet.add(classNum);

    if (!respondent && !rawTools && !situation && !details) return;

    const ts = row[colMap.timestamp] instanceof Date ? row[colMap.timestamp] : (row[colMap.timestamp] ? new Date(row[colMap.timestamp]) : new Date());
    const tsIso = isNaN(ts.getTime()) ? new Date().toISOString() : ts.toISOString();
    const tsLabel = Utilities.formatDate(isNaN(ts.getTime()) ? new Date() : ts, Session.getScriptTimeZone() || 'Asia/Seoul', 'MM/dd HH:mm');

    const { school, teacher } = parseRespondent_(respondent);
    const normalizedTools = extractTools_(rawTools + ' ' + situation + ' ' + details);
    const usageTier = classifyUsageTier_(usageStatus);

    const contentForHash = ['v2', respondent, rawTools, situation, details, usageStatus].join('|');
    const rowHash = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, contentForHash)).slice(0, 16);

    let analysis = cacheMap[rowHash];
    if (!analysis) {
      if (geminiKey && allCases.length < 40) {
        analysis = analyzeWithGeminiSafe_(geminiKey, { respondent, rawTools, situation, details, usageStatus }, normalizedTools);
      }
      if (!analysis) {
        analysis = analyzeLocally_({ respondent, rawTools, situation, details, usageStatus }, normalizedTools);
      }
      analysis.rowHash = rowHash;
      cacheUpdates.push(analysis);
    }

    allCases.push({
      id: idx + 1,
      rowNumber: idx + 2,
      timestamp: tsIso,
      timeLabel: tsLabel,
      grade: grade,
      classNum: classNum,
      gradeClass: gradeClass,
      respondent: respondent || '익명 참여자',
      school: school,
      teacher: teacher,
      rawTools: rawTools,
      tools: normalizedTools.length ? normalizedTools : (rawTools ? [rawTools] : ['기타']),
      situation: situation,
      details: details,
      usageStatus: usageStatus,
      usageTier: usageTier,
      resourceLink: normalizeUrl_(resourceLink),
      hasLink: /^https?:\/\//i.test(normalizeUrl_(resourceLink)),
      keywords: analysis.keywords || [],
      clusterId: analysis.clusterId || 'collaboration',
      clusterName: analysis.clusterName || getClusterById_(analysis.clusterId).name,
      summary: analysis.summary || buildLocalSummary_(rawTools, situation, details)
    });
  });

  if (cacheUpdates.length > 0) {
    saveAnalysisCache_(ss, cacheUpdates);
  }

  // 학년/반 서버 측 필터 적용 시 해당 범위로 KPI·워드클라우드·군집 전체 재계산
  const filterGrade = String(opts.grade || 'all');
  const filterClass = String(opts.classNum || 'all');
  const scopedCases = allCases.filter(c => {
    if (filterGrade !== 'all' && c.grade !== filterGrade) return false;
    if (filterClass !== 'all' && c.classNum !== filterClass) return false;
    return true;
  });

  const stats = computeAggregations_(scopedCases);
  const liveVer = getLiveVersion();
  const availableCourses = listResponseSheets_(ss);
  const activeCourse = availableCourses.find(c => c.sheetName === sheet.getName());

  let formUrl = activeCourse && activeCourse.formUrl ? activeCourse.formUrl : '';
  if (!formUrl) {
    try { formUrl = ss.getFormUrl() || ''; } catch (e) {}
  }

  const hasGradeClass = (colMap.grade >= 0 || colMap.classNum >= 0 || colMap.gradeClass >= 0 || gradeSet.size > 0);
  const isAdmin = isAdminAuthorized_(opts);

  return {
    spreadsheetTitle: ss.getName(),
    spreadsheetUrl: isAdmin ? ss.getUrl() : '',
    isAdmin: isAdmin,
    formUrl: formUrl,
    activeSheetName: sheet.getName(),
    availableCourses: availableCourses,
    hasGradeClass: hasGradeClass,
    availableGrades: Array.from(gradeSet).sort(),
    availableClasses: Array.from(classSet).sort(),
    selectedGrade: filterGrade,
    selectedClass: filterClass,
    liveVersion: liveVer.version,
    geminiEnabled: Boolean(geminiKey),
    updatedAt: Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'),
    stats: stats,
    clustersMeta: CLUSTERS,
    cases: scopedCases.slice().reverse()
  };
}

/**
 * 학교명 / 성명 분리
 */
function parseRespondent_(text) {
  const clean = String(text || '').trim().replace(/\s+/g, ' ');
  if (!clean) return { school: '미기재', teacher: '선생님' };
  const parts = clean.split(' ');
  if (parts.length >= 2) {
    return { school: parts[0], teacher: parts.slice(1).join(' ') };
  }
  return { school: '소속 미구분', teacher: clean };
}

/**
 * 도구명 정규화 추출
 */
function extractTools_(text) {
  const lower = String(text || '').toLowerCase();
  const found = [];
  TOOL_ALIASES.forEach(item => {
    if (item.patterns.some(p => lower.includes(p.toLowerCase()))) {
      found.push(item.canonical);
    }
  });
  return Array.from(new Set(found));
}

/**
 * 지속 활용 여부 등급 분류
 */
function classifyUsageTier_(statusText) {
  const s = String(statusText || '').toLowerCase();
  if (!s) return 'unknown';
  if (/항상|매일|유료|구독|꾸준|계속|매시간|자주|잘 활용|적극/.test(s)) return 'high';
  if (/가끔|종종|필요시|보통|시도|테스트|가볍게/.test(s)) return 'medium';
  if (/안함|중단|어려|불편|적음|거의/.test(s)) return 'low';
  return 'high';
}

function normalizeUrl_(url) {
  const s = String(url || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(s)) return 'https://' + s;
  return s;
}

function getClusterById_(id) {
  return CLUSTERS.find(c => c.id === id) || CLUSTERS[0];
}

/**
 * 자체 한국어 NLP 키워드 추출 + 군집 매칭 엔진
 */
function analyzeLocally_(item, normalizedTools) {
  const combined = [item.rawTools, item.situation, item.details].join(' ');
  const lower = combined.toLowerCase();

  // 1. 군집 점수 계산
  let bestCluster = CLUSTERS[0];
  let bestScore = -1;
  CLUSTERS.forEach(c => {
    let score = 0;
    c.keywords.forEach(kw => {
      if (lower.includes(kw.toLowerCase())) score += 2;
    });
    normalizedTools.forEach(t => {
      if (c.keywords.some(kw => t.toLowerCase().includes(kw.toLowerCase()))) score += 1.5;
    });
    if (score > bestScore) {
      bestScore = score;
      bestCluster = c;
    }
  });

  // 2. 키워드 추출 (정규화 도구 + 핵심 명사 토큰)
  const keywords = [...normalizedTools];
  const tokens = extractKoreanKeywords_(item.situation + ' ' + item.details);
  tokens.forEach(tk => {
    if (keywords.length < 7 && !keywords.includes(tk)) {
      keywords.push(tk);
    }
  });

  // 3. 핵심 요약 1줄 생성
  const summary = buildLocalSummary_(item.rawTools, item.situation, item.details);

  return {
    keywords: keywords.slice(0, 6),
    clusterId: bestCluster.id,
    clusterName: bestCluster.name,
    summary: summary,
    tools: normalizedTools.join(', ')
  };
}

function extractKoreanKeywords_(text) {
  let normalized = String(text || '')
    .replace(/https?:\/\/\S+/g, ' ');
  COMPOUND_PATTERNS.forEach(([re, rep]) => {
    normalized = normalized.replace(re, rep);
  });
  const cleaned = normalized
    .replace(/[^\w가-힣\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return [];
  const rawTokens = cleaned.split(' ');
  const freq = {};

  rawTokens.forEach(tok => {
    // 1단계: 2음절 이상 명확한 조사·어미 제거
    let w = tok.replace(/(에서부터|에서는|에서도|에서|에게서|에게|으로는|으로도|으로|부터|까지|처럼|보다|하고|하며|해서|하는|한다|했다|했음|이다|입니다|들을|들이|들의|으로서|로써)$/, '');
    // 2단계: 보호 명사 어근(수행평가·형성평가 등)으로 끝나지 않을 때만 1음절 조사 제거
    if (!PROTECTED_NOUN_END_RE.test(w)) {
      const stripped = w.replace(/(을|를|은|는|이|에|의|와|과|도|로|만|고|며|함)$/, '');
      if (stripped.length >= 2) {
        w = stripped;
      } else {
        // '가'는 명사 끝글자(평가·참가·추가 등)인 경우가 많아 3음절 이상이고 보호 어근이 아닐 때만 조심스럽게 제거
        const strippedGa = w.replace(/가$/, '');
        if (w.length >= 3 && strippedGa.length >= 2 && !/평$/.test(strippedGa)) {
          w = strippedGa;
        }
      }
    }
    if (w.length < 2 || w.length > 12) return;
    if (/^\d+$/.test(w)) return;
    if (STOPWORDS.has(w) || STOPWORDS.has(tok)) return;
    freq[w] = (freq[w] || 0) + 1;
  });

  return Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .map(entry => entry[0]);
}

function buildLocalSummary_(tools, situation, details) {
  const t = String(tools || '').trim();
  const s = String(situation || '').replace(/^수업:\s*/i, '').trim();
  const d = String(details || '').trim();
  if (s && d) {
    const shortD = d.length > 48 ? d.slice(0, 48) + '…' : d;
    return `${t ? t + ' 활용 · ' : ''}${s} (${shortD})`;
  }
  return [t, s, d].filter(Boolean).join(' · ').slice(0, 75) || 'AI·디지털 수업 활용 사례';
}

/**
 * 선택적 Gemini API 호출 (실패 시 null 반환해 로컬 엔진 폴백)
 */
function analyzeWithGeminiSafe_(apiKey, item, normalizedTools) {
  try {
    const clusterList = CLUSTERS.map(c => `${c.id}: ${c.name}`).join(', ');
    const prompt = [
      '다음은 교사의 AI·디지털 수업 긍정 사례 설문 응답입니다. JSON만 출력하세요.',
      `도구: ${item.rawTools}`,
      `상황: ${item.situation}`,
      `활용법: ${item.details}`,
      `지속여부: ${item.usageStatus}`,
      `군집 후보: [${clusterList}]`,
      '출력 형식: {"keywords":["키워드1","키워드2","키워드3","키워드4"],"clusterId":"후보id중하나","summary":"핵심 요약 1문장(45자 이내)"}'
    ].join('\n');

    const modelName = PropertiesService.getScriptProperties().getProperty('GEMINI_MODEL') || DEFAULT_GEMINI_MODEL;
    const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(modelName) + ':generateContent?key=' + encodeURIComponent(apiKey);
    const resp = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      muteHttpExceptions: true,
      payload: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 }
      })
    });
    if (resp.getResponseCode() !== 200) return null;
    const body = JSON.parse(resp.getContentText());
    const text = body.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;
    const parsed = JSON.parse(text);
    const cluster = getClusterById_(parsed.clusterId);
    return {
      keywords: Array.isArray(parsed.keywords) ? parsed.keywords.slice(0, 6) : normalizedTools,
      clusterId: cluster.id,
      clusterName: cluster.name,
      summary: String(parsed.summary || '').slice(0, 80),
      tools: normalizedTools.join(', ')
    };
  } catch (e) {
    return null;
  }
}

/**
 * 대시보드 집계(KPI, 스파크라인, 군집, 워드클라우드, 핵심요약) 계산
 */
function computeAggregations_(cases) {
  const total = cases.length;
  const schoolSet = new Set(cases.map(c => c.school).filter(s => s && s !== '미기재'));
  const toolCounts = {};
  const keywordCounts = {};
  const keywordCasesMap = {};
  const clusterCounts = {};
  const tierCounts = { high: 0, medium: 0, low: 0, unknown: 0 };
  let linkCount = 0;

  CLUSTERS.forEach(c => { clusterCounts[c.id] = 0; });

  cases.forEach(c => {
    tierCounts[c.usageTier] = (tierCounts[c.usageTier] || 0) + 1;
    if (c.hasLink) linkCount++;

    c.tools.forEach(t => {
      toolCounts[t] = (toolCounts[t] || 0) + 1;
    });

    clusterCounts[c.clusterId] = (clusterCounts[c.clusterId] || 0) + 1;

    const seenInCase = new Set();
    const recordKw = (rawK, weight) => {
      const k = String(rawK || '').trim();
      if (!k || STOPWORDS.has(k)) return;
      keywordCounts[k] = (keywordCounts[k] || 0) + weight;
      if (!seenInCase.has(k)) {
        seenInCase.add(k);
        if (!keywordCasesMap[k]) keywordCasesMap[k] = [];
        keywordCasesMap[k].push(c);
      }
    };

    c.keywords.forEach(kw => recordKw(kw, 1));
    extractKoreanKeywords_(c.situation + ' ' + c.details).slice(0, 6).forEach(kw => recordKw(kw, 1));
  });

  const sortedTools = Object.entries(toolCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, count, share: total ? Math.round((count / total) * 100) : 0 }));

  const wordCloud = Object.entries(keywordCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 48)
    .map(([word, count]) => ({ word, count }));

  // 엣지케이스(희소·독창) 키워드 추출: 소수(1~2건) 교사만 시도한 참신한 키워드·도구
  const mainstreamSet = new Set(wordCloud.slice(0, Math.min(6, Math.max(3, Math.floor(wordCloud.length * 0.2)))).map(w => w.word));
  const maxEdgeDocCount = total <= 10 ? 1 : Math.max(2, Math.floor(total * 0.15));
  const edgeCaseKeywords = Object.entries(keywordCasesMap)
    .filter(([word, linkedCases]) => {
      if (mainstreamSet.has(word)) return false;
      if (word.length < 2) return false;
      return linkedCases.length >= 1 && linkedCases.length <= maxEdgeDocCount;
    })
    .map(([word, linkedCases]) => {
      const sample = linkedCases[linkedCases.length - 1];
      // 구체성·독창성 우선순위 (긴 복합명사·영문/기술 키워드·링크 보유 사례 우대)
      const score = (linkedCases.length === 1 ? 3 : 1.5)
        + (word.length >= 4 ? 2 : 0)
        + (/[a-zA-Z]/.test(word) ? 1.5 : 0)
        + (sample.hasLink ? 1 : 0);
      return {
        word: word,
        count: linkedCases.length,
        rarityPct: total ? Math.max(1, Math.round((linkedCases.length / total) * 100)) : 0,
        score: score,
        sampleRespondent: sample.respondent,
        sampleTools: sample.rawTools,
        sampleCluster: sample.clusterName,
        sampleSummary: sample.summary,
        sampleLink: sample.resourceLink
      };
    })
    .sort((a, b) => b.score - a.score || a.count - b.count)
    .slice(0, 12);

  const clusterStats = CLUSTERS.map(c => {
    const count = clusterCounts[c.id] || 0;
    const clusterCases = cases.filter(item => item.clusterId === c.id);
    const topKwMap = {};
    clusterCases.forEach(item => {
      item.keywords.forEach(k => { topKwMap[k] = (topKwMap[k] || 0) + 1; });
    });
    const topKeywords = Object.entries(topKwMap).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]);
    return {
      id: c.id,
      name: c.name,
      shortName: c.shortName,
      color: c.color,
      bg: c.bg,
      description: c.description,
      count: count,
      share: total ? Math.round((count / total) * 100) : 0,
      topKeywords: topKeywords
    };
  }).sort((a, b) => b.count - a.count);

  const highUsageRate = total ? Math.round((tierCounts.high / total) * 100) : 0;
  const linkShareRate = total ? Math.round((linkCount / total) * 100) : 0;

  // 시간순 누적 추이 시리즈 (스파크라인 및 Area 차트용)
  const timeline = buildTimelineSeries_(cases);

  // 자동 핵심 요약 생성
  const executiveSummary = buildExecutiveSummary_(total, schoolSet.size, sortedTools, clusterStats, wordCloud, highUsageRate, linkShareRate, cases);

  return {
    totalResponses: total,
    uniqueSchools: schoolSet.size,
    uniqueTools: sortedTools.length,
    highUsageCount: tierCounts.high,
    highUsageRate: highUsageRate,
    linkCount: linkCount,
    linkShareRate: linkShareRate,
    tierCounts: tierCounts,
    topTools: sortedTools.slice(0, 10),
    allTools: sortedTools,
    wordCloud: wordCloud,
    edgeCaseKeywords: edgeCaseKeywords,
    clusterStats: clusterStats,
    timeline: timeline,
    executiveSummary: executiveSummary
  };
}

function buildTimelineSeries_(cases) {
  if (!cases.length) {
    return [{ label: '대기 중', count: 0, cumulative: 0 }];
  }
  // 시간 버킷(최근 응답들을 최대 12개 구간으로 집계)
  const buckets = {};
  cases.forEach(c => {
    const d = new Date(c.timestamp);
    const label = isNaN(d.getTime())
      ? c.timeLabel
      : Utilities.formatDate(d, 'Asia/Seoul', 'MM/dd HH:mm').slice(0, 10) + '0';
    buckets[label] = (buckets[label] || 0) + 1;
  });
  let cum = 0;
  const series = Object.entries(buckets).map(([label, count]) => {
    cum += count;
    return { label, count, cumulative: cum };
  });
  // 스파크라인 시각화용 최소 포인트 보정
  if (series.length === 1) {
    return [
      { label: '시작', count: 0, cumulative: 0 },
      series[0]
    ];
  }
  return series.slice(-16);
}

function buildExecutiveSummary_(total, schoolCount, sortedTools, clusterStats, wordCloud, highUsageRate, linkShareRate, cases) {
  if (total === 0) {
    return {
      headline: '아직 등록된 AI·디지털 수업 사례가 없습니다.',
      bullets: ['선생님들이 구글 스프레드시트에 응답을 입력하면 실시간으로 키워드·군집·핵심 요약이 생성됩니다.'],
      highlights: []
    };
  }
  const topTool = sortedTools[0]?.name || '디지털 도구';
  const secondTool = sortedTools[1]?.name;
  const topCluster = clusterStats[0];
  const topKeywords = wordCloud.slice(0, 5).map(w => w.word);

  const headline = `현재 총 ${total}건의 긍정적 수업 사례가 공유되었으며, '${topCluster.name}'(${topCluster.share}%) 중심의 활용이 가장 두드러집니다.`;
  const bullets = [
    `가장 활발히 활용되는 도구는 ${topTool}${secondTool ? ' · ' + secondTool : ''}이며, 전체 사례의 ${highUsageRate}%가 현재도 꾸준히 지속 활용 중입니다.`,
    `핵심 반복 키워드는 [${topKeywords.join(', ')}] 순으로 나타나며, 수업 중 학생 참여·피드백·산출물 공유에 집중되어 있습니다.`,
    `실제 수업 자료 링크가 함께 공유된 사례는 ${linkShareRate}%로, 현장 교사 간 즉시 수업 적용(Benchmarking)이 가능합니다.`
  ];

  // 대표 사례 3건 선정 (링크가 있거나 상세 내용이 긴 사례 우선)
  const highlights = cases
    .slice()
    .sort((a, b) => (b.hasLink ? 50 : 0) + b.details.length - ((a.hasLink ? 50 : 0) + a.details.length))
    .slice(0, 3)
    .map(c => ({
      respondent: c.respondent,
      tools: c.tools.slice(0, 2).join(', '),
      clusterName: c.clusterName,
      summary: c.summary,
      resourceLink: c.resourceLink
    }));

  return { headline, bullets, highlights };
}

/**
 * 분석 캐시 읽기 / 저장 / 재계산
 */
function loadAnalysisCache_(ss) {
  const s = ss.getSheetByName(SHEET_NAMES.CACHE);
  if (!s || s.getLastRow() < 2) return {};
  const rows = s.getRange(2, 1, s.getLastRow() - 1, 7).getValues();
  const map = {};
  rows.forEach(r => {
    const hash = String(r[0] || '').trim();
    if (!hash) return;
    map[hash] = {
      rowHash: hash,
      keywords: String(r[1] || '').split(',').map(x => x.trim()).filter(Boolean),
      clusterId: String(r[2] || '').trim() || 'collaboration',
      clusterName: String(r[3] || '').trim(),
      summary: String(r[4] || '').trim(),
      tools: String(r[5] || '').trim()
    };
  });
  return map;
}

function saveAnalysisCache_(ss, updates) {
  const s = ensureHelperSheet_(ss, SHEET_NAMES.CACHE, ['rowHash', 'keywords', 'clusterId', 'clusterName', 'summary', 'tools', 'updatedAt']);
  const now = new Date().toISOString();
  const rows = updates.map(u => [
    u.rowHash,
    (u.keywords || []).join(', '),
    u.clusterId,
    u.clusterName,
    u.summary,
    u.tools || '',
    now
  ]);
  if (rows.length) {
    s.getRange(s.getLastRow() + 1, 1, rows.length, 7).setValues(rows);
  }
}

function rebuildAnalysisCache() {
  requireAdminSession_();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const s = ss.getSheetByName(SHEET_NAMES.CACHE);
  if (s && s.getLastRow() >= 2) {
    s.getRange(2, 1, s.getLastRow() - 1, 7).clearContent();
  }
  bumpDataVersion_();
  SpreadsheetApp.getUi().alert('분석 캐시가 초기화되었습니다. 대시보드에서 최신 기준으로 재분석됩니다.');
}

/**
 * 현장 시연 및 테스트용 샘플 데이터 8건 추가
 */
function seedSampleResponses() {
  requireAdminSession_();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = getResponseSheet_(ss);
  if (!sheet) {
    setupSurveySpreadsheetInternal_();
    sheet = getResponseSheet_(ss);
  }
  const now = Date.now();
  const samples = [
    [new Date(now - 3600000 * 5), '순천매산고 김지훈', 'ChatGPT & 구글 설문/폼', '수업: 비문학 독해 질문 생성 및 자기평가 루브릭 안내', '학생들이 지문을 읽고 AI에게 핵심 질문을 던지며 오개념을 스스로 점검하고 구글 폼으로 성찰 일지를 제출함.', '매주 2~3회 꾸준히 활용 중', ''],
    [new Date(now - 3600000 * 4), '여수고 박서연', '캔바 & 패들렛', '수업: 사회 탐구 카드뉴스 제작 및 동료 평가 전시회', '모둠별로 지역 사회 문제 해결 카드뉴스를 캔바로 제작해 패들렛에 올리고 서로 좋아요와 피드백 댓글을 남김.', '항상 사용하고 있음. 교사 인증 무료계정 활용', 'https://www.canva.com'],
    [new Date(now - 3600000 * 3), '나주고 최순화', '구글 스프레드시트 & 알지오매스', '수업: 과학·수학 실험 데이터 실시간 공동 수집 및 그래프 해석', '모둠별 실험 측정값을 하나의 구글 스프레드시트에 동시에 입력하고, 자동 생성된 추세선과 그래프를 비교 토론함.', '항상 사용하고 있음', ''],
    [new Date(now - 3600000 * 2.5), '목포홍일고 이도현', '카훗 & 퀴지즈', '수업: 단원 마무리 형성평가 및 오개념 즉시 교정', '수업 마지막 10분간 퀴지즈 실시간 게임으로 핵심 개념 성취도를 확인하고 오답률이 높은 문항을 바로 재설명함.', '매 단원마다 활용 중', ''],
    [new Date(now - 3600000 * 2), '광양백운고 정은주', 'Gemini & NotebookLM', '수업: 영어 에세이 초안 피드백 및 어휘 수준별 학습지 제작', '학생 수준별 읽기 자료를 Gemini로 재구성하고, 에세이 작성 후 문법·논리 구조 피드백 프롬프트를 제공해 자기주도 퇴고를 유도함.', '유료구독 중이며 매일 활용함', ''],
    [new Date(now - 3600000 * 1.5), '강진고 선인영', '패들렛 & 멘티미터', '수업: 과학 탐구 가설 설정 워드클라우드 브레인스토밍', '수업 도입 단계에서 멘티미터로 학생들의 사전 개념 키워드를 실시간 시각화한 뒤 패들렛에 가설을 공유함.', '자주 활용하고 있음', ''],
    [new Date(now - 3600000 * 1), '해남고 오민석', '노션 & 구글 클래스룸', '수업: 한 학기 프로젝트 포트폴리오 아카이빙 및 세특 기초자료 관리', '학생별 수행 과정을 노션 템플릿에 누적 기록하게 하고 교사가 주간 코멘트를 달아 과정중심평가 근거로 활용함.', '항상 사용하고 있음', ''],
    [new Date(now - 3600000 * 0.5), '영암고 한수진', '미리캔버스 & Suno', '수업: 역사 인물 스토리텔링 포스터 및 주제곡 제작 프로젝트', '역사 인물의 핵심 업적을 조사해 미리캔버스 포스터를 만들고, Suno로 인물 테마곡을 제작해 발표회를 진행함.', '종종 프로젝트 수업에서 활용 중', '']
  ];

  const startRow = sheet.getLastRow() + 1;
  sheet.getRange(startRow, 1, samples.length, SURVEY_HEADERS.length).setValues(samples);
  sheet.getRange(startRow, 1, samples.length, SURVEY_HEADERS.length).setWrap(true).setVerticalAlignment('top');
  sheet.getRange(startRow, 1, samples.length, 1).setNumberFormat('yyyy-MM-dd HH:mm');

  bumpDataVersion_();
}
