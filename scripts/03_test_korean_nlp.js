// Code.gs 문법, 한국어 키워드 짤림 방지, 동적 헤더 매핑 및 학년/반 유틸리티 유닛 테스트
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const tplCodePath = path.join(__dirname, '..', 'templates', 'Code.gs');
const appCodePath = path.join(__dirname, '..', 'apps_script', 'Code.gs');
const codePath = fs.existsSync(tplCodePath) ? tplCodePath : appCodePath;
const code = fs.readFileSync(codePath, 'utf8');
const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(code, sandbox);

// 1. 한국어 키워드 짤림 방지 테스트
const k1 = sandbox.extractKoreanKeywords_('수행평가에서 패들렛 활용함');
assert(k1.includes('수행평가'), '수행평가 보존 실패');
assert(!k1.includes('수행평'), '수행평 짤림 잔존');

const k2 = sandbox.extractKoreanKeywords_('수행 평가를 진행하고 형성평가로 확인');
assert(k2.includes('수행평가') && k2.includes('형성평가'), '복합어 정규화 실패');

const k3 = sandbox.extractKoreanKeywords_('바이브 코딩으로 어플을 만들어 해커톤 진행');
assert(k3.includes('바이브코딩') && k3.includes('해커톤'), '바이브코딩/해커톤 추출 실패');

// 2. 학년/반 포함 헤더 동적 매핑 테스트
const colMapWithGrade = sandbox.resolveColumnMap_([
  '타임스탬프', '학년', '반', '닉네임',
  '1️⃣ 자주 사용하는 AI / 디지털 도구 이름',
  '2️⃣ 어떤 상황에서?',
  '3️⃣ 구체적으로 어떻게 활용하였는지 적어주세요',
  '4️⃣ 지금은 잘 활용하고 있나요?',
  '5️⃣ 자료 링크를 올려주실 수 있을까요?'
]);
assert.strictEqual(colMapWithGrade.grade, 1);
assert.strictEqual(colMapWithGrade.classNum, 2);
assert.strictEqual(colMapWithGrade.respondent, 3);
assert.strictEqual(colMapWithGrade.tools, 4);
assert.strictEqual(colMapWithGrade.link, 8);

// 3. 학년/반 미포함 헤더 동적 매핑 테스트
const colMapNoGrade = sandbox.resolveColumnMap_([
  '타임스탬프', '닉네임 (별명)',
  '1️⃣ 자주 사용하는 AI / 디지털 도구 이름',
  '2️⃣ 어떤 상황에서?',
  '3️⃣ 구체적으로 어떻게 활용하였는지 적어주세요',
  '4️⃣ 지금은 잘 활용하고 있나요?',
  '5️⃣ 자료 링크를 올려주실 수 있을까요?'
]);
assert.strictEqual(colMapNoGrade.grade, -1);
assert.strictEqual(colMapNoGrade.respondent, 1);
assert.strictEqual(colMapNoGrade.tools, 2);

// 4. 시트명 및 컬럼 레터 유틸 테스트
assert.strictEqual(sandbox.columnToLetter_(2), 'B');
assert.strictEqual(sandbox.columnToLetter_(27), 'AA');
assert.strictEqual(sandbox.sanitizeSheetName_('정보과/1학년:1반'), '정보과_1학년_1반');

console.log('ALL TESTS PASSED! (NLP + Header Mapping + Grade/Class Utils)');
