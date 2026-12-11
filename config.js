// Native Lab 설정. ③ 단계에서 Apps Script 웹앱 주소를 넣으면 기록이 구글 시트로 갑니다.
// 비워 두면 이 기기 브라우저에만 저장하는 테스트 모드로 동작해요.
window.NL_CONFIG = {
  apiUrl: "https://script.google.com/macros/s/AKfycbzFEinvkDZlBtKEb2USA2WmbiiPO1ygJCVBlYGQY9GOdHVZC5kLdDoPufCjjiwg-aoK3Q/exec",
  contentUrl: "day01-120.json?v=21",
  totalDays: 120,
  daysPerWeek: 5,
  // ④ Azure 채점. 키가 없거나 무료 한도를 넘으면 자동으로 테스트 채점으로 바뀌어요.
  scoring: "azure",         // "mock" | "azure"
  azureVoice: "en-US-AvaMultilingualNeural",
  freeTier: { sttSeconds: 5 * 3600, ttsChars: 500000 },
  stages: [
    { no: 1, name: "자음·모음 기초", weeks: [1, 4] },
    { no: 2, name: "단어·강세", weeks: [5, 8] },
    { no: 3, name: "연음", weeks: [9, 12] },
    { no: 4, name: "리듬·억양", weeks: [13, 16] },
    { no: 5, name: "OPIc 실전", weeks: [17, 24], badge: "목표 AL" }
  ]
};
