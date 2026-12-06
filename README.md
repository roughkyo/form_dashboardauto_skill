# form_dashboardauto (Cross-Agent Global Skill)

- **스킬 전용 저장소**: `https://github.com/roughkyo/form_dashboardauto_skill`
- **본 프로젝트 저장소**: `https://github.com/roughkyo/form_dashboardauto`
- **지원 에이전트**: **Antigravity · Claude Code · OpenAI Codex**

구글 설문지(Google Forms) 자동 생성, 네이티브 구글 스프레드시트(Google Sheets) 연동, 학년/반별 시트 탭 자동 분리, 그리고 리퀴드 글래스 디자인의 실시간 분석 웹 대시보드(Google Apps Script) 배포까지 원스톱으로 수행하는 전역 AI 에이전트 스킬입니다.

---

## 설치 방법 (에이전트별 1줄 명령어)

### Windows (PowerShell)
```powershell
# 1. Antigravity
git clone https://github.com/roughkyo/form_dashboardauto_skill.git "$env:USERPROFILE\.gemini\config\skills\form_dashboardauto"

# 2. Claude Code
git clone https://github.com/roughkyo/form_dashboardauto_skill.git "$env:USERPROFILE\.claude\skills\form_dashboardauto"

# 3. OpenAI Codex
git clone https://github.com/roughkyo/form_dashboardauto_skill.git "$env:USERPROFILE\.codex\skills\form_dashboardauto"
```

> **단일 원본 공유(권장, Windows)**: Antigravity 경로에 한 번만 클론한 뒤 아래 정션(Junction)으로 Claude Code·Codex를 연결하면 한 곳만 업데이트해도 3개 에이전트에 동시 반영됩니다.
> ```powershell
> New-Item -ItemType Junction -Path "$env:USERPROFILE\.claude\skills\form_dashboardauto" -Target "$env:USERPROFILE\.gemini\config\skills\form_dashboardauto"
> New-Item -ItemType Junction -Path "$env:USERPROFILE\.codex\skills\form_dashboardauto" -Target "$env:USERPROFILE\.gemini\config\skills\form_dashboardauto"
> ```

### macOS / Linux
```bash
# Antigravity
git clone https://github.com/roughkyo/form_dashboardauto_skill.git ~/.gemini/config/skills/form_dashboardauto
# Claude Code (심볼릭 링크 공유 예시)
mkdir -p ~/.claude/skills && ln -s ~/.gemini/config/skills/form_dashboardauto ~/.claude/skills/form_dashboardauto
# OpenAI Codex (심볼릭 링크 공유 예시)
mkdir -p ~/.codex/skills && ln -s ~/.gemini/config/skills/form_dashboardauto ~/.codex/skills/form_dashboardauto
```

---

## 사용 예시 (트리거 문장)

설치 후 **Antigravity / Claude Code (`/form_dashboardauto`) / Codex (`$form_dashboardauto`)** 어디서나 아래와 같이 입력하면 자동 발동합니다.

### 학교 일반용 (학년/반 구분 포함 + 시트 학년/반 탭 분리 + 대시보드 학년/반 필터링)
```text
form_dashboardauto 스킬로 학교 일반용 설문 대시보드 만들어줘. [과목명: 정보과], [학년/반: 1학년 1~3반], [설문 문항: ...], [구글 드라이브 폴더: <URL>]
```

### 창체·교사 연수, 동아리 등 다목적 (학년/반 구분 없음 + 대시보드 필터 숨김)
```text
form_dashboardauto 스킬로 창체·연수 다목적 설문 대시보드 만들어줘. [프로그램명: ___], [설문 문항: ...], [구글 드라이브 폴더: <URL>]
```

---

## 포함 구성
- `SKILL.md`: 크로스 에이전트 전역 스킬 실행 지침 및 트리거 정의
- `agents/openai.yaml`: OpenAI Codex 메타데이터 (표시명·기본 프롬프트·자동 호출 정책)
- `templates/`: `Code.gs` (내장 한국어 NLP + `gemini-3.8-flash` 선택 연동 + `DriveApp.moveTo` 폴더 자동 정렬 + `ADMIN_PIN` 보안 보호), `Index.html`, `Styles.html`, `Scripts.html`, `appsscript.json`, `설치_및_배포_가이드.md`
- `docs/`: `PRD`, `TRD`, `DESIGN_SPEC` 3종 표준 명세서
- `scripts/`: `03_test_korean_nlp.js` (한국어 키워드 짤림 방지 및 동적 헤더 매핑 단독 실행 유닛 테스트)
