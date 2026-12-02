# Native Lab

미국 발음 기준 원어민 발음 트레이닝 사이트. 하루 1~2시간, 주 5일 × 24주(120일), 목표 OPIc AL.

- 화면: 이 저장소 그대로 GitHub Pages로 배포 (설정 > Pages > main / root)
- 기록: Google Apps Script + 구글 시트 (`Code.gs`)
- 채점·원어민 음성: Azure Speech 무료 등급(F0, Korea Central) — ④ 단계에서 연결

## 파일

| 파일 | 내용 |
|---|---|
| `index.html`, `app.css` | 화면 |
| `app.js` | 화면 흐름 (홈, 학습, 피드백, 일정, 연습, 기록, 관리자) |
| `store.js` | 저장 (이 기기 + Apps Script) |
| `speech.js` | 녹음, 원어민 음성, 채점, 판정 |
| `sagittal.js` | 옆모습 단면 그림 |
| `config.js` | 설정 — `apiUrl`에 Apps Script 웹 앱 주소 |
| `day01-10.json` | Day 1~10 콘텐츠 |
| `Code.gs` | Apps Script 서버 코드 (구글 시트에 붙여넣기) |

## Apps Script 연결

1. 새 구글 시트 → 확장 프로그램 → Apps Script → `Code.gs` 내용 붙여넣기 → 저장
2. 함수 `setup` 실행 → 권한 허용 (시트에 learners, attempts, usage 탭 생성)
3. 프로젝트 설정 → 스크립트 속성: `ADMIN_PASSWORD` (Azure 키는 ④ 단계에서 `AZURE_KEY`, `AZURE_REGION`)
4. 배포 → 새 배포 → 웹 앱, 실행: 나, 액세스: 모든 사용자 → 웹 앱 주소(…/exec) 복사
5. `config.js`의 `apiUrl`에 주소 넣기

키와 비밀번호는 스크립트 속성에만 두고 이 저장소나 채팅에 올리지 않아요.
