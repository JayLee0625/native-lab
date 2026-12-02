/**
 * Native Lab 기록 서버 (Google Apps Script)
 *
 * 처음 한 번:
 *  1) 새 구글 시트를 만들고 [확장 프로그램 > Apps Script]에서 이 파일 내용을 붙여넣어요.
 *  2) 위쪽 함수 목록에서 setup 을 골라 실행하고 권한을 허용해요. 시트 탭 3개가 생겨요.
 *  3) [프로젝트 설정 > 스크립트 속성]에 아래를 직접 넣어요. (채팅으로 보내지 마세요)
 *       ADMIN_PASSWORD  관리자 비밀번호
 *       AZURE_KEY       Azure Speech 키 1        (④ 단계에서)
 *       AZURE_REGION    koreacentral              (④ 단계에서)
 *  4) [배포 > 새 배포 > 웹 앱] 실행 사용자: 나, 액세스 권한: 모든 사용자 → 배포.
 *     나온 웹 앱 주소(.../exec)를 사이트의 js/config.js apiUrl 에 넣어요.
 */

const SHEET = {
  learners: ['name', 'startDate', 'createdAt', 'updatedAt', 'completed', 'state'],
  attempts: ['ts', 'date', 'name', 'type', 'day', 'sound', 'text', 'score', 'verdict', 'errors', 'mock', 'seconds'],
  usage: ['month', 'sttSeconds', 'ttsChars', 'updatedAt']
};
const FREE = { sttSeconds: 5 * 3600, ttsChars: 500000 }; // Azure F0 월 한도

function setup() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(SHEET).forEach(function (n) {
    let sh = ss.getSheetByName(n);
    if (!sh) sh = ss.insertSheet(n);
    sh.getRange(1, 1, 1, SHEET[n].length).setValues([SHEET[n]]).setFontWeight('bold');
    sh.setFrozenRows(1);
  });
  const s1 = ss.getSheetByName('Sheet1') || ss.getSheetByName('시트1');
  if (s1 && ss.getSheets().length > 3) ss.deleteSheet(s1);
}

function doGet(e) { return handle(e.parameter || {}); }
function doPost(e) {
  let body = {};
  try { body = JSON.parse(e.postData.contents); } catch (err) { return out({ ok: false, error: 'bad-json' }); }
  return handle(body);
}

function handle(p) {
  try {
    const fn = ACTIONS[p.action];
    if (!fn) return out({ ok: false, error: 'unknown-action' });
    return out(Object.assign({ ok: true }, fn(p)));
  } catch (err) {
    return out({ ok: false, error: String(err && err.message || err) });
  }
}
function out(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }

// ---------- 시트 도우미 ----------
function sheet(n) { return SpreadsheetApp.getActive().getSheetByName(n); }
function rows(n) {
  const sh = sheet(n), v = sh.getDataRange().getValues(), head = v.shift();
  return v.map(function (r, i) { const o = { _row: i + 2 }; head.forEach(function (h, j) { o[h] = r[j]; }); return o; });
}
function findLearner(name) { return rows('learners').filter(function (r) { return r.name === name; })[0] || null; }
function dateStr(v) { if (!v) return null; return v instanceof Date ? Utilities.formatDate(v, 'Asia/Seoul', 'yyyy-MM-dd') : String(v); }
function cleanName(n) { n = String(n || '').trim(); if (!n || n.length > 20) throw new Error('bad-name'); return n; }
function monthKey() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-M'); }
function now() { return Utilities.formatDate(new Date(), 'Asia/Seoul', "yyyy-MM-dd'T'HH:mm:ss"); }
function withLock(f) { const l = LockService.getScriptLock(); l.waitLock(10000); try { return f(); } finally { l.releaseLock(); } }
function checkAdmin(pw) {
  const real = PropertiesService.getScriptProperties().getProperty('ADMIN_PASSWORD');
  if (!real) throw new Error('admin-password-not-set');
  if (String(pw || '') !== real) throw new Error('wrong-password');
}

function usageRow() {
  const m = monthKey(), r = rows('usage').filter(function (x) { return x.month === m; })[0];
  if (r) return r;
  sheet('usage').appendRow([m, 0, 0, now()]);
  return { month: m, sttSeconds: 0, ttsChars: 0, _row: sheet('usage').getLastRow() };
}
function usageInfo() {
  const u = usageRow();
  return { month: u.month, sttSeconds: Number(u.sttSeconds) || 0, ttsChars: Number(u.ttsChars) || 0, limit: FREE,
           scoringOn: (Number(u.sttSeconds) || 0) < FREE.sttSeconds, ttsOn: (Number(u.ttsChars) || 0) < FREE.ttsChars };
}

// ---------- 기능 ----------
const ACTIONS = {
  ping: function () { return { time: now() }; },

  // 첫 화면 이름 목록
  learners: function () {
    return { learners: rows('learners').map(function (r) {
      return { name: r.name, startDate: dateStr(r.startDate), completed: Number(r.completed) || 0 };
    }) };
  },

  // 학습자 상태 불러오기 (없으면 만들기)
  load: function (p) {
    const name = cleanName(p.name);
    return withLock(function () {
      let r = findLearner(name);
      if (!r) {
        sheet('learners').appendRow([name, '', "'" + now().slice(0, 10), now(), 0, '{}']);
        r = findLearner(name);
      }
      const state = r.state ? JSON.parse(r.state) : {};
      const at = rows('attempts').filter(function (a) { return a.name === name; }).slice(-200).map(function (a) {
        return { ts: Number(a.ts), date: dateStr(a.date), type: a.type, day: a.day || null, sound: a.sound, text: a.text,
                 score: a.score === '' ? null : Number(a.score), verdict: a.verdict, errors: a.errors ? String(a.errors).split(',') : [],
                 mock: a.mock === true || a.mock === 'TRUE', seconds: a.seconds === '' ? null : Number(a.seconds) };
      });
      return { learner: { name: name, startDate: dateStr(r.startDate), createdAt: dateStr(r.createdAt),
                          days: state.days || {}, errorLog: state.errorLog || {}, weak: state.weak || [], attempts: at } };
    });
  },

  // 진도 저장 (시작일, Day 완료, 약점 목록)
  save: function (p) {
    const name = cleanName(p.name), st = p.state || {};
    const state = JSON.stringify({ days: st.days || {}, errorLog: st.errorLog || {}, weak: st.weak || [] });
    if (state.length > 45000) throw new Error('state-too-large');
    const completed = Object.keys(st.days || {}).filter(function (k) { return st.days[k] && st.days[k].completedAt; }).length;
    return withLock(function () {
      let r = findLearner(name);
      if (!r) { sheet('learners').appendRow([name, '', "'" + now().slice(0, 10), now(), 0, '{}']); r = findLearner(name); }
      sheet('learners').getRange(r._row, 2, 1, 5).setValues([[st.startDate ? "'" + st.startDate : '', r.createdAt, now(), completed, state]]);
      return { completed: completed };
    });
  },

  // 시도 기록 한 줄
  attempt: function (p) {
    const name = cleanName(p.name), a = p.attempt || {};
    sheet('attempts').appendRow([a.ts || Date.now(), "'" + (a.date || now().slice(0, 10)), name, a.type || '', a.day || '', a.sound || '',
      String(a.text || '').slice(0, 200), a.score == null ? '' : a.score, a.verdict || '', (a.errors || []).join(','), !!a.mock, a.seconds == null ? '' : a.seconds]);
    return {};
  },

  // 사용량
  usage: function () { return { usage: usageInfo() }; },
  addUsage: function (p) {
    return withLock(function () {
      const u = usageRow();
      sheet('usage').getRange(u._row, 2, 1, 3).setValues([[ (Number(u.sttSeconds) || 0) + (Number(p.sec) || 0),
        (Number(u.ttsChars) || 0) + (Number(p.chars) || 0), now() ]]);
      return { usage: usageInfo() };
    });
  },

  // Azure 짧은 토큰 (④ 단계). 키는 스크립트 속성에만 있고, 화면에는 10분짜리 토큰만 넘겨요.
  token: function () {
    const props = PropertiesService.getScriptProperties();
    const key = props.getProperty('AZURE_KEY'), region = props.getProperty('AZURE_REGION') || 'koreacentral';
    const u = usageInfo();
    if (!key) return { enabled: false, reason: 'no-key', usage: u };
    if (!u.scoringOn && !u.ttsOn) return { enabled: false, reason: 'free-tier-used', usage: u };
    const res = UrlFetchApp.fetch('https://' + region + '.api.cognitive.microsoft.com/sts/v1.0/issueToken',
      { method: 'post', headers: { 'Ocp-Apim-Subscription-Key': key }, muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) return { enabled: false, reason: 'azure-' + res.getResponseCode(), usage: u };
    return { enabled: true, token: res.getContentText(), region: region, usage: u };
  },

  // 관리자
  adminCheck: function (p) { checkAdmin(p.password); return {}; },
  adminData: function (p) {
    checkAdmin(p.password);
    return { usage: usageInfo(), learners: rows('learners').map(function (r) {
      return { name: r.name, startDate: dateStr(r.startDate), completed: Number(r.completed) || 0, updatedAt: String(r.updatedAt) };
    }) };
  },
  deleteLearner: function (p) {
    checkAdmin(p.password);
    const name = cleanName(p.name);
    return withLock(function () { const r = findLearner(name); if (r) sheet('learners').deleteRow(r._row); return {}; });
  }
};
