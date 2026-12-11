// Native Lab 화면
(function () {
  const CFG = window.NL_CONFIG;
  const app = document.getElementById("app");
  let C = null;            // 콘텐츠
  let flow = null;         // 학습 흐름 상태
  let fb = null;           // 마지막 피드백
  let ui = {};             // 화면별 임시 상태

  // ---------- 도우미 ----------
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const WD = ["일", "월", "화", "수", "목", "금", "토"];
  const parse = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const iso = d => Store.isoDate(d);
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const isWeekday = d => d.getDay() !== 0 && d.getDay() !== 6;
  const fmtMD = d => `${d.getMonth() + 1}월 ${d.getDate()}일`;
  const fmtLong = d => `${fmtMD(d)} ${WD[d.getDay()]}요일`;
  const todayD = () => parse(Store.today());
  const daysBetween = (a, b) => Math.round((b - a) / 86400000);

  const ICON = {
    play: '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg>',
    close: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    gear: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    mic: '<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
    stop: '<svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>',
    flame: '<svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 1.5.8 2.5 2 3 0-3 .2-5.5 1-8.5z" fill="#FF6B3D"/></svg>',
    ticket: (w, h, fill) => `<svg width="${w}" height="${h}" viewBox="0 0 38 30" aria-hidden="true"><path d="M4 2h30a2 2 0 0 1 2 2v7a4 4 0 0 0 0 8v7a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-7a4 4 0 0 0 0-8V4a2 2 0 0 1 2-2z" ${fill ? 'fill="#127A74" stroke="#0C5752" stroke-width="1.5"' : 'fill="none" stroke="#9CC9C5" stroke-width="1.4" stroke-dasharray="3 2"'}/>${fill ? '<path d="M12 15l4 4 9-9" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>' : ""}</svg>`
  };
  const TAB_ICON = {
    home: '<circle cx="12" cy="12" r="8"/><path d="M9 12l2 2 4-4"/>',
    practice: '<path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    schedule: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    records: '<path d="M5 20V11M12 20V5M19 20v-6"/>'
  };
  function tabs(on) {
    const items = [["home", "오늘"], ["practice", "연습"], ["schedule", "일정"], ["records", "기록"]];
    return `<nav class="tabs" aria-label="메뉴">${items.map(([k, t]) =>
      `<a href="#${k}" class="${on === k ? "on" : ""}"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TAB_ICON[k]}</svg>${t}</a>`).join("")}</nav>`;
  }
  // 오른쪽 위 이름 버튼: 누르면 '다른 이름으로 바꾸기 / 나가기' 메뉴가 열려요 (탭 화면에서만)
  function who() {
    const l = L(); if (!l) return "";
    return `<div class="who"><button class="who-btn" data-act="whoMenu" aria-haspopup="menu" aria-expanded="${ui.who ? "true" : "false"}"><span>${esc(l.name)}</span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>${ui.who ? `<div class="who-menu" role="menu"><div class="who-head">${esc(l.name)}님으로 들어와 있어요</div><button role="menuitem" data-act="switchUser">다른 이름으로 바꾸기</button><button role="menuitem" data-act="exitApp">나가기</button></div>` : ""}</div>`;
  }
  function toast(msg) {
    const t = document.createElement("div"); t.className = "toast"; t.textContent = msg; app.appendChild(t);
    setTimeout(() => t.remove(), 2600);
  }
  const mockBanner = () => CFG.scoring === "mock" ? `<div class="banner">테스트 채점 중이에요. 점수는 화면 확인용 가짜 결과이고, Azure 연결(④) 후 실제 채점으로 바뀌어요.</div>` : "";

  // ---------- 일정 계산 ----------
  function L() { return Store.current(); }
  function start() { const l = L(); return l && l.startDate ? parse(l.startDate) : todayD(); }
  function firstWeekday(d) { let x = new Date(d); while (!isWeekday(x)) x = addDays(x, 1); return x; }
  function plannedDate(n) { let d = firstWeekday(start()), k = 1; while (k < n) { d = addDays(d, 1); if (isWeekday(d)) k++; } return d; }
  function weekdaysBefore(date) { let d = firstWeekday(start()), k = 0; while (d < date) { if (isWeekday(d)) k++; d = addDays(d, 1); } return k; }
  function overdue() { return Math.max(0, Math.min(CFG.totalDays, weekdaysBefore(todayD())) - Store.completedCount()); }
  function weekNo() { return Math.max(1, Math.floor(daysBetween(start(), todayD()) / 7) + 1); }
  function endDate() { return plannedDate(CFG.totalDays); }
  function pct() { return Math.round(100 * Store.completedCount() / CFG.totalDays); }
  function doneDates() { return Object.entries(L().days).filter(([, d]) => d.completedAt).map(([n, d]) => ({ n: +n, date: d.completedAt })); }
  function streak() {
    const set = new Set(doneDates().map(x => x.date));
    let d = todayD(); if (!set.has(iso(d))) d = addDays(d, -1);
    let s = 0;
    for (let i = 0; i < 400; i++) { if (!isWeekday(d)) { d = addDays(d, -1); continue; } if (set.has(iso(d))) { s++; d = addDays(d, -1); } else break; }
    return s;
  }
  function dayData(n) { return C.days.find(d => d.day === n) || null; }
  function linkLabel(day) { return day.sentence.links.map(l => l.display).join(", "); }

  // ---------- 묶음 소리 (복습·대립·약점 자동·점검) ----------
  const STABLE_AT = 80; // 점검에서 '안정'으로 보는 점수 (통과 판정 + 80점 이상)
  let autoCache = null;
  function snd(sym) {
    const s = C.sounds[sym]; if (!s || s.mode !== "auto") return s;
    // 자음 약점·모음 약점을 따로 기억해요 (예전엔 하나만 기억해서 모음 약점에 자음이 나왔어요)
    const l = L(), key = (l ? l.name : "") + "|" + sym;
    if (!autoCache || autoCache.lk !== (l ? l.name : "")) autoCache = { lk: l ? l.name : "", m: {} };
    if (!autoCache.m[key]) autoCache.m[key] = buildAuto(s, l);
    return autoCache.m[key];
  }
  // 오류 기록에서 가장 자주 틀린 자음을 골라 '약점' 소리를 만들어요
  function buildAuto(base, l) {
    const isBase = k => C.sounds[k] && !C.sounds[k].group && C.sounds[k].kind === base.kind;
    const score = {};
    Object.entries((l && l.errorLog) || {}).forEach(([k, d]) => { const t = k.split(">")[0]; if (isBase(t)) score[t] = (score[t] || 0) + 2 * d.length; });
    ((l && l.attempts) || []).forEach(a => { if (a.type === "words" && isBase(a.sound) && a.score < RETRAIN_BELOW) score[a.sound] = (score[a.sound] || 0) + 1; });
    const found = Object.keys(score).sort((a, b) => score[b] - score[a]).slice(0, base.maxSounds || 3);
    const g = found.slice();
    (base.fallback || []).forEach(f => { if (g.length < 2 && !g.includes(f)) g.push(f); });
    const per = base.wordsPerSound || 3, words = [], pairs = [];
    g.forEach(m => {
      const ws = C.sounds[m].words, idx = [...new Set([0, Math.floor(ws.length / 2), ws.length - 1])].slice(0, per);
      idx.forEach(i => words.push(Object.assign({}, ws[i], { sym: m })));
      pairs.push(C.sounds[m].minimalPairs[0]);
    });
    for (let j = 1; pairs.length < 3; j++) pairs.push(C.sounds[g[j % g.length]].minimalPairs[Math.min(2, Math.ceil(j / g.length))]);
    return Object.assign({}, base, { group: g, words, minimalPairs: pairs.slice(0, 3), fromRecord: found.length > 0,
      hangulHint: (found.length ? "오류 기록에서 고른 소리: " : "기록이 아직 적어서 흔한 약점으로: ") + g.join(", ") });
  }
  function members(sym) { const s = snd(sym); return s && s.group ? s.group : [sym]; }
  function lab(sym) { const s = C.sounds[sym]; return s && s.group ? s.label : sym; }
  // "자음 θ"처럼 붙이되, 이름에 이미 한글이 있으면("자음 점검") 앞말을 빼요
  const nm = (kind, sym) => /[가-힣]/.test(lab(sym)) ? lab(sym) : `${kind} ${lab(sym)}`;
  function isCheck(sym) { return !!(C.sounds[sym] && C.sounds[sym].mode === "check"); }
  const modeTag = sym => { const m = C.sounds[sym] && C.sounds[sym].mode; return m ? C.meta.dayTypeLabels[m] + " · " : ""; };
  function checkResult(n) {
    const mr = mockRule(n);
    if (mr) {
      const info = Store.dayState(n).mock || {}, qs = mr.questions;
      const done = qs.filter(q => info[q.no]), long = done.filter(q => info[q.no].seconds >= mr.minSeconds);
      const total = done.reduce((a, q) => a + info[q.no].seconds, 0);
      return { mock: true, rule: mr, info, qs, done, long, total, avg: done.length ? Math.round(total / done.length) : 0, passed: done.length === qs.length && long.length === qs.length };
    }
    const tr = toneCheckRule(n);
    if (tr) {
      const info = Store.dayState(n).toneCheck || {}, all = tr.sentences.map(x => x.rule);
      const done = all.filter(r => info[r]), av = k => Math.round(all.reduce((a, r) => a + (info[r] && info[r][k] != null ? info[r][k] : 0), 0) / all.length);
      const tone = av("tone"), range = av("range");
      return { tone: true, all, info, done, avgTone: tone, avgRange: range, rule: tr, passed: done.length === all.length && tone >= tr.passTone && range >= tr.passRange };
    }
    const lr = linkCheckRule(n);
    if (lr) {
      const info = Store.dayState(n).linkCheck || {}, all = lr.sentences.map(x => x.rule);
      const done = all.filter(r => info[r]), avg = Math.round(all.reduce((a, r) => a + (info[r] ? info[r].score : 0), 0) / all.length);
      return { linking: true, all, info, done, avg, rule: lr, need: lr.passAvg, passed: done.length === all.length && avg >= lr.passAvg };
    }
    const day = dayData(n), info = Store.dayState(n).check || {};
    const all = [...members(day.consonant), ...members(day.vowel)];
    const stable = all.filter(m => info[m] && info[m].stable);
    const rule = day.stageCheck || C.meta.stageCheck;
    const need = (rule && rule.passCount) || Math.ceil(all.length * 0.8);
    return { all, info, stable, need, rule, passed: stable.length >= need };
  }

  // ---------- 하루 여러 문장: 새 문장 + 복습(1·3·7·14일 전) + 약점 ----------
  function planFor(n) { return (C.meta.sentencePlan || []).find(p => n >= p.from && n <= p.to) || { count: 1, new: 1, review: 0, weak: 0, label: "" }; }
  function sentPool() {
    const out = [];
    C.days.forEach(d => {
      out.push({ s: Object.assign({ translation: d.translation }, d.sentence), day: d.day, core: true });
      (d.sentences || []).forEach(x => out.push({ s: x, day: d.day }));
    });
    return out;
  }
  function sentSounds(s) { return s.sounds || [...new Set(s.tokens.flatMap(t => Judge.phonemes(t.ipa)))]; }
  function dayTargets(n) { const d = dayData(n); return d ? [...new Set([...members(d.consonant), ...members(d.vowel)])] : []; }
  function weakSounds(l) {
    const isBase = k => C.sounds[k] && !C.sounds[k].group, sc = {};
    Object.entries((l && l.errorLog) || {}).forEach(([k, d]) => { const t = k.split(">")[0]; if (isBase(t)) sc[t] = (sc[t] || 0) + 2 * d.length; });
    ((l && l.attempts) || []).forEach(a => { if (a.type === "words" && isBase(a.sound) && a.score != null && a.score < RETRAIN_BELOW) sc[a.sound] = (sc[a.sound] || 0) + 1; });
    return Object.keys(sc).sort((a, b) => sc[b] - sc[a]);
  }
  function daySentences(n) {
    const plan = planFor(n), pool = sentPool(), used = new Set(), list = [];
    const add = (e, role, targets, note) => { if (!e || used.has(e.s.text) || list.length >= plan.count) return false; used.add(e.s.text); list.push({ s: e.s, day: e.day, role, targets, note }); return true; };
    const ofDay = d => pool.filter(e => e.day === d);
    const tg = dayTargets(n);
    // 새 문장: 오늘 핵심 문장 + 오늘 추가 문장
    ofDay(n).slice(0, plan.new).forEach((e, i) => add(e, i ? "new" : "core", tg));
    // 복습: 1·3·7·14일 전 문장 (없으면 더 앞 날짜에서)
    let need = plan.review;
    for (const off of (C.meta.reviewOffsets || [1, 3, 7, 14])) {
      if (need <= 0) break;
      const d = n - off; if (d < 1) continue;
      const e = ofDay(d).find(x => !used.has(x.s.text));
      if (add(e, "review", dayTargets(d), off + "일 전")) need--;
    }
    for (let d = n - 1; d >= 1 && need > 0; d--) { const e = ofDay(d).find(x => !used.has(x.s.text)); if (add(e, "review", dayTargets(d), (n - d) + "일 전")) need--; }
    // 약점: 오류 기록에 많은 소리가 많이 들어간 지난 문장
    const ws = weakSounds(L()).slice(0, 4);
    for (let k = 0; k < plan.weak; k++) {
      const cand = pool.filter(e => e.day <= n && !used.has(e.s.text)).map(e => {
        const ss = sentSounds(e.s), hit = ws.filter(w => ss.includes(C.sounds[w] && C.sounds[w].scoreAs || w));
        return { e, hit, sc: hit.reduce((a, w) => a + (4 - ws.indexOf(w)), 0) };
      }).filter(x => x.hit.length).sort((a, b) => b.sc - a.sc || b.e.day - a.e.day)[0];
      if (cand) add(cand.e, "weak", cand.hit, cand.hit.join(", "));
    }
    // 모자라면: 오늘 남은 문장 → 지난 문장 → 다음 문장 순서로 채워요
    ofDay(n).forEach(e => add(e, "new", tg));
    for (let d = n - 1; d >= 1 && list.length < plan.count; d--) ofDay(d).forEach(e => add(e, "review", dayTargets(d), (n - d) + "일 전"));
    for (let d = n + 1; d <= C.days.length && list.length < plan.count; d++) ofDay(d).forEach(e => add(e, "new", tg.filter(t => sentSounds(e.s).includes(t))));
    return list;
  }
  function curSent() {
    if (flow && flow.sents && flow.sents[flow.k || 0]) return flow.sents[flow.k || 0];
    const d = dayData(flow.day); return { s: Object.assign({ translation: d.translation }, d.sentence), day: d.day, role: "core", targets: dayTargets(d.day) };
  }
  const ROLE = { core: "오늘의 핵심 문장", new: "새 문장", review: "복습 문장", weak: "약점 소리 문장", check: "점검 문장", al: "AL 문장", low: "약한 문장" };
  // 3단계(글자 가리고 말하기): 첫 글자만 보여 주고 나머지는 가려요
  function hiddenHTML(sent) {
    return sent.tokens.map((tk, i) => {
      const m = tk.text.match(/^([^A-Za-z]*)([A-Za-z'’]+)(.*)$/);
      const w = m ? `${esc(m[1])}${esc(m[2][0])}${m[2].length > 1 ? `<span class="hidw">${"_".repeat(m[2].length - 1)}</span>` : ""}${esc(m[3])}` : esc(tk.text);
      const sep = i < sent.tokens.length - 1 ? (tk.linkNext ? `<span class="lk" aria-label="연음"><svg viewBox="0 0 20 10" aria-hidden="true"><path d="M2 2 Q10 13 18 2" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></span>` : " ") : "";
      return w + sep;
    }).join("");
  }
  function linkCheckRule(n) { const d = dayData(n); return d && d.stageCheck && d.stageCheck.type === "linking" ? d.stageCheck : null; }
  function toneCheckRule(n) { const d = dayData(n); return d && d.stageCheck && d.stageCheck.type === "tone" ? d.stageCheck : null; }
  function stageCheckRule(n) { return linkCheckRule(n) || toneCheckRule(n); }
  function mockRule(n) { const d = dayData(n); return d && d.stageCheck && d.stageCheck.type === "mock" ? d.stageCheck : null; }
  const ansType = k => (C.answerTypes && C.answerTypes[k]) || null;
  function linkCheckSents(n) { const r = stageCheckRule(n); return r.sentences.map(x => ({ s: x, day: n, role: "check", targets: [], note: x.rule })); }
  const toneLab = k => (C.intonationTypes && C.intonationTypes[k] ? C.intonationTypes[k].label : k);

  // ---------- 문장 그리기 ----------
  function sentenceHTML(sent, linkResults, toneRes) {
    const tn = sent.tone, mk = (kind, at) => toneRes && toneRes.marks ? toneRes.marks.find(m => m.kind === kind && m.at === at) : null;
    const st = m => !m || m.skip || m.me == null ? "" : m.me ? " ok" : " bad";
    return sent.tokens.map((tk, i) => {
      let w = ""; let pos = 0;
      const marks = tk.marks.slice().sort((a, b) => a.start - b.start);
      marks.forEach(m => {
        w += esc(tk.text.slice(pos, m.start));
        w += `<span class="${m.type === "consonant" ? "mk-c" : "mk-v"}">${esc(tk.text.slice(m.start, m.start + m.length))}</span>`;
        pos = m.start + m.length;
      });
      w += esc(tk.text.slice(pos));
      if (tn) {
        if ((tn.focus || []).includes(i)) w = `<span class="fw${st(mk("focus", i))}">${w}</span>`;
        const e = (tn.ends || []).find(x => x.at === i);
        if (e) w += `<span class="arr ${e.dir}${st(mk("end", i))}" aria-label="${e.dir === "up" ? "끝 올림" : "끝 내림"}">${e.dir === "up" ? "↗" : "↘"}</span>`;
        if ((tn.breaks || []).includes(i)) w += `<span class="brk" aria-label="끊어 읽기">/</span>`;
      }
      let sep = i < sent.tokens.length - 1 ? " " : "";
      if (tk.linkNext) {
        const lr = linkResults && linkResults.find(l => l.after === i);
        sep = `<span class="lk ${lr ? (lr.state === "broken" || lr.broken ? "bad" : lr.state === "partial" ? "half" : "ok") : ""}" aria-label="${lr ? (lr.state === "broken" ? "연음 끊김" : lr.state === "partial" ? "연음 절반" : "연음 됨") : "연음"}"><svg viewBox="0 0 20 10" aria-hidden="true"><path d="M2 2 Q10 13 18 2" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></span>`;
      }
      return w + sep;
    }).join("");
  }

  // ---------- 화면: 이름 고르기 ----------
  function vLogin() {
    const ls = Store.learners();
    return `<div class="screen">
      <div style="padding-top:20px"><img src="og.jpg" alt="Native Lab · 입이 먼저 기억하는 발음" width="1200" height="630" style="display:block;width:100%;height:auto;border-radius:18px;margin-bottom:18px"><h1 style="font-size:28px">누구로 들어갈까요?</h1>
      <p class="note">기록은 이름별로 따로 저장돼요.</p></div>
      ${ls.length ? `<div class="names">${ls.map(l => `<button data-act="pick" data-name="${esc(l.name)}"><span>${esc(l.name)}</span><span class="mut" style="font-size:13px;font-weight:500">Day ${Math.max(l.remoteCompleted || 0, Object.values(l.days).filter(d => d.completedAt).length)}/${CFG.totalDays}</span></button>`).join("")}</div>` : ""}
      <div class="card">
        <label class="field" for="newName">${ls.length ? "새 이름 추가" : "이름"}<input id="newName" maxlength="20" placeholder="예: 승재" autocomplete="off"></label>
        <button class="btn" data-act="addName">들어가기</button>
      </div>
      <div class="grow"></div>
      <a href="#admin" class="note center" style="text-decoration:none">관리자</a>
    </div>`;
  }

  // ---------- 화면: 시작일 ----------
  function vSetup() {
    const l = L(); const cur = l.startDate || Store.today();
    return `<div class="screen">
      <div class="bar">${l.startDate ? `<a class="icon-btn" href="#settings" aria-label="닫기">${ICON.close}</a>` : ""}</div>
      <div><h1 style="font-size:26px">${esc(l.name)}님, 언제 시작할까요?</h1>
      <p class="note">평일 5일씩 24주, 120일 일정이 이 날짜부터 계산돼요. 하루 빠져도 다음 날 이어서 하면 되고, 설정에서 언제든 바꿀 수 있어요.</p></div>
      <div class="card"><label class="field" for="startDate">시작일<input type="date" id="startDate" value="${cur}"></label>
      <div class="kv"><span class="mut">끝나는 날 (OPIc 목표일)</span><b id="endPreview"></b></div></div>
      <div class="grow"></div>
      <button class="btn" data-act="saveStart">이 날짜로 시작</button>
    </div>`;
  }
  function bindSetup() {
    const inp = document.getElementById("startDate"), out = document.getElementById("endPreview");
    const upd = () => { if (!inp.value) return; const l = L(); const keep = l.startDate; l.startDate = inp.value; const e = endDate(); l.startDate = keep; out.textContent = `${e.getFullYear()}년 ${fmtMD(e)}`; };
    inp.addEventListener("input", upd); upd();
  }

  // ---------- 화면: 홈 ----------
  function stageOrder(day) { const st = sym => isCheck(sym) ? ["card", "words"] : ["card", "listen", "words"]; return [
    { key: "consonant", label: "자음", sym: day.consonant, cls: "c", steps: st(day.consonant) },
    { key: "vowel", label: "모음", sym: day.vowel, cls: "v", steps: st(day.vowel) },
    day.answerType ? { key: "linking", label: "답변", sym: "A", cls: "l", steps: ["sentence", "speaking"] } : day.tone ? { key: "linking", label: "억양", sym: "↗", cls: "l", steps: ["sentence", "speaking"] } : { key: "linking", label: "연음", sym: "‿", cls: "l", steps: ["sentence", "speaking"] }
  ]; }
  function vHome() {
    const l = L(), n = Store.nextDay(CFG.totalDays), day = n ? dayData(n) : null, t = todayD();
    const monday = addDays(t, -((t.getDay() + 6) % 7));
    const dd = new Set(doneDates().map(x => x.date));
    const week = [0, 1, 2, 3, 4, 5, 6].map(i => {
      const d = addDays(monday, i), lab = WD[d.getDay()];
      if (dd.has(iso(d))) return `<div class="d">${ICON.ticket(38, 30, true)}${lab}</div>`;
      if (iso(d) === iso(t)) return `<div class="d"><span class="n today">${d.getDate()}</span><b style="color:var(--main)">오늘</b></div>`;
      return `<div class="d"><span class="n ${isWeekday(d) ? "" : "off"}">${d.getDate()}</span>${lab}</div>`;
    }).join("");
    const st = streak(), od = overdue();
    let main;
    if (!day) {
      main = !n && C.days.length >= CFG.totalDays ? `<div class="card"><h2 style="font-size:20px">120일 과정을 모두 마쳤어요!</h2><p class="note">이제 OPIc AL 코너에서 주제별·핵심별 문장과 실전 모의 테스트로 마무리해요.</p></div>${alEntry()}` : `<div class="card"><h2 style="font-size:20px">Day ${n || CFG.totalDays} 콘텐츠 준비 중</h2><p class="note">지금은 Day 1~${C.days.length}까지 들어 있어요. 다음 콘텐츠가 추가되면 여기서 바로 이어져요.</p><a class="btn ghost" href="#practice">연습 탭에서 복습하기</a></div>`;
    } else {
      const ds = Store.dayState(n).stages, stages = stageOrder(day);
      const curIdx = stages.findIndex(s => !ds[s.key]);
      const dots = stages.map((s, i) => {
        const done = ds[s.key], now = i === curIdx;
        const style = done ? `background:var(--${s.cls}-bg);color:var(--${s.cls})` : now ? `border:3px solid var(--main);color:var(--ink)` : `border:2px dashed var(--line);color:var(--mut)`;
        return `<div class="st"><span class="dot" style="${style}${lab(s.sym).length > 2 ? ";font-size:12px;line-height:1.1;text-align:center;padding:2px" : ""}">${esc(lab(s.sym))}</span><span style="${done ? `color:var(--${s.cls});font-weight:800` : now ? "color:var(--main);font-weight:800" : "color:var(--mut)"}">${s.label}${done ? " ✓" : now ? " · 지금" : ""}</span></div><span class="ln ${done ? "on" : ""}"></span>`;
      }).join("") + `<div class="st"><span class="dot" style="background:none">${ICON.ticket(56, 44, false)}</span><span class="mut">오늘 도장</span></div>`;
      const cur = stages[Math.max(0, curIdx)];
      const label = curIdx <= 0 && !ds.consonant ? `시작하기 · ${nm("자음", day.consonant)}` : `이어서 · ${cur.key === "linking" ? cur.label + " " + (day.tone ? day.toneNote : linkLabel(day)) : nm(cur.label, cur.sym)}`;
      main = `<div class="card" style="border-radius:24px;padding:20px 18px 18px;gap:16px">
        <div style="display:flex;flex-direction:column;gap:6px">
          <div class="mut en" style="font-size:12px;font-weight:800">DAY ${n} · ${esc(day.topic)}${day.dayType && day.dayType !== "new" ? ` <span class="tag l" style="margin-left:4px">${esc(C.meta.dayTypeLabels[day.dayType])}</span>` : ""}</div>
          <div class="sent">${sentenceHTML(day.sentence)}</div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><span class="mut" style="font-size:14px">${esc(day.translation)}</span>
          <button class="chip" data-act="say" data-text="${esc(day.sentence.text)}"><span style="color:var(--c)">${ICON.play}</span>원어민 듣기</button></div>
        </div>
        <div class="steps" aria-label="오늘 단계">${dots}</div>
        <button class="btn" data-act="startFlow" data-day="${n}">${esc(label)}</button>
      </div>`;
    }
    return `<div class="screen">
      <div class="top"><div><span class="mut" style="font-size:13px">${fmtLong(t)} · ${weekNo()}주차</span><h1>오늘의 한 문장</h1></div>
      <div class="bar" style="gap:8px">${st ? `<span class="pill">${ICON.flame}${st}일 연속</span>` : ""}${who()}<a class="icon-btn" href="#settings" aria-label="설정">${ICON.gear}</a></div></div>
      <div class="week" aria-label="이번 주 도장">${week}</div>
      ${main}
      ${(() => { const w = weekDue(); return w ? weekCard(w, "home") : ""; })()}
      <a href="#schedule" class="card" style="text-decoration:none;color:inherit;gap:8px;padding:14px 16px">
        <div class="kv"><span style="font-size:14px;font-weight:700">전체 진도</span><span class="big-num">${pct()}%</span></div>
        <div class="prog"><i style="width:${pct()}%"></i></div>
        <div class="kv" style="font-size:12px"><span class="mut">120일 중 ${Store.completedCount()}일 · OPIc까지 D-${Math.max(0, daysBetween(t, endDate()))}${od ? ` · <b style="color:var(--c)">${od}일 밀림</b>` : ""}</span><span style="color:var(--main);font-weight:800">일정 보기 →</span></div>
      </a>
    </div>${tabs("home")}`;
  }

  // ---------- 학습 흐름 ----------
  function startFlow(n, opts) {
    const day = dayData(n), stages = stageOrder(day), ds = Store.dayState(n).stages;
    let si = stages.findIndex(s => !ds[s.key]); if (si < 0) si = 2;
    flow = { day: n, si, step: 0, i: 0, practice: false, sents: stageCheckRule(n) ? linkCheckSents(n) : daySentences(n), k: 0, scored: {}, ...(opts || {}) };
    ui = {}; go("learn");
  }
  function startPractice(sound) {
    flow = { practice: true, sound, step: 0, i: 0 }; ui = {}; go("learn");
  }
  function flowStage() {
    if (flow.week) return { key: "week", label: "주간", sym: "W", cls: "l", steps: ["week"] };
    if (flow.al) return { key: "al", label: "AL", sym: "AL", cls: "l", steps: ["sentence"] };
    if (flow.alp) return { key: "alp", label: "AL 문단", sym: "AL", cls: "l", steps: ["alp"] };
    if (flow.test) return { key: "test", label: "모의", sym: "T", cls: "l", steps: ["test"] };
    if (flow.practice) return { key: "practice", label: C.sounds[flow.sound].kind === "consonant" ? "자음" : "모음", sym: flow.sound, cls: C.sounds[flow.sound].kind === "consonant" ? "c" : "v", steps: ["words"] };
    return stageOrder(dayData(flow.day))[flow.si];
  }
  function flowProgress() {
    if (flow.week) return { done: flow.wi, total: weekParts(weeklyFor(flow.week)).length };
    if (flow.al) return { done: flow.k || 0, total: flow.sents.length };
    if (flow.alp) { const ps = alpList().filter(p => p.topic === (alpById(flow.alp) || {}).topic); return { done: Math.max(0, ps.findIndex(p => p.id === flow.alp)), total: ps.length || 1 }; }
    if (flow.test) return { done: Math.max(0, Math.min(flow.q || 0, 14)), total: 15 };
    if (flow.practice) return { done: flow.i, total: snd(flow.sound).words.length };
    const st = stageOrder(dayData(flow.day)); let done = 0, total = 0;
    st.forEach((s, i) => { total += s.steps.length; if (i < flow.si) done += s.steps.length; });
    return { done: done + flow.step, total };
  }
  function flowHeader() {
    const p = flowProgress();
    return `<div class="bar"><a class="icon-btn" href="#${flow.free ? flow.back : flow.week ? "home" : flow.al || flow.alp || flow.test ? "al" : flow.practice ? "practice" : "home"}" aria-label="그만하기">${ICON.close}</a>
      <div class="flowbar" aria-label="${p.total}단계 중 ${p.done + 1}번째">${Array.from({ length: p.total }, (_, i) => `<span class="${i <= p.done ? "on" : ""}"></span>`).join("")}</div></div>`;
  }
  function nextStep() {
    const s = flowStage();
    flow.i = 0; ui = {};
    if (flow.practice) { go("practice"); return; }
    if (flow.free) { ui = flow.peekN ? { dayPeek: flow.peekN } : {}; go(flow.back); return; }
    if (flow.al || flow.alp || flow.test) { go("al"); return; }
    if (flow.step < s.steps.length - 1) { flow.step++; render(); return; }
    Store.completeStage(flow.day, s.key);
    if (flow.si < 2) { flow.si++; flow.step = 0; render(); return; }
    Store.completeDay(flow.day); go("done");
  }

  function vLearn() {
    const s = flowStage(), step = s.steps[flow.step];
    const sound = flow.practice ? flow.sound : s.sym;
    return `<div class="screen">${flowHeader()}${({ card: vCard, listen: vListen, words: vWords, sentence: vSentence, speaking: vSpeaking, test: vTest, week: vWeek, alp: vAlp })[step](s, sound)}</div>`;
  }

  function vCard(s, sym) {
    const sd = snd(sym), cls = s.cls, g = sd.group, name = lab(sym);
    // 묶음 소리는 소리마다 첫 단어를 하나씩 예시로
    const exW = g ? g.map(m => sd.words.find(w => w.sym === m)).filter(Boolean) : sd.words;
    const ex = exW.slice(0, 3).map(w => w.word).join(", ");
    const big = name.length > 3 ? (/[가-힣]/.test(name) ? 34 : 44) : 64;
    let pic;
    if (!g) pic = `<div style="width:150px">${Sagittal.render(sd.sagittal, "native", sym + " 옆모습 단면")}</div>`;
    else if (g.length <= 4) pic = `<div style="width:${g.length > 1 ? 168 : 150}px;display:grid;grid-template-columns:repeat(${Math.min(2, g.length)},1fr);gap:2px">${g.map(m =>
      `<div class="center" style="font-size:13px">${Sagittal.render(C.sounds[m].sagittal, "native", m + " 옆모습 단면")}<b class="en" style="color:var(--${cls})">${esc(m)}</b></div>`).join("")}</div>`;
    else pic = "";
    return `
      <div style="display:flex;align-items:center;gap:14px">
        <div style="flex:1;min-width:0"><span class="tag ${cls}">${s.label} · ${modeTag(sym)}조음 카드</span><div class="sound-big" style="color:var(--${cls});margin-top:8px;font-size:${big}px">${esc(name)}</div><div class="mut" style="font-size:14px;margin-top:6px">${esc(sd.hangulHint)}</div></div>
        ${pic}
      </div>
      ${g && !pic ? `<div style="display:flex;gap:6px;flex-wrap:wrap">${g.map(m => `<span class="tag ${cls} en">${esc(m)}</span>`).join("")}</div>` : ""}
      <ol class="howlist">${sd.card.how.map(h => `<li>${esc(h)}</li>`).join("")}</ol>
      <div class="trap"><b>한국어 함정</b><br>${esc(sd.card.koreanTrap)}</div>
      <div class="tip"><b>팁</b> ${esc(sd.card.tip)}</div>
      <div class="grow"></div>
      <button class="btn ghost" data-act="say" data-text="${esc(ex)}" data-rate="0.75">${ICON.play} 예시 듣기 · <span class="en">${esc(ex)}</span></button>
      <button class="btn" data-act="next">${isCheck(sym) ? "점검 시작하기" : "알겠어요, 듣고 구별하기"}</button>`;
  }

  function vListen(s, sym) {
    const pairs = snd(sym).minimalPairs;
    if (!ui.order) ui.order = pairs.map(() => Math.random() < .5 ? "target" : "contrast");
    const i = flow.i, p = pairs[i], ans = ui.order[i];
    const opts = [["target", p.target, p.targetIpa], ["contrast", p.contrast, p.contrastIpa]];
    const picked = ui.picked;
    return `
      <div><span class="tag ${s.cls}">${esc(nm(s.label, sym))} · 듣고 구별</span><h2 style="font-size:22px;margin-top:10px">어느 단어가 들렸나요?</h2>
      <p class="note">${i + 1} / ${pairs.length}${snd(sym).minimalPairsNote ? " · " + esc(snd(sym).minimalPairsNote) : ""}</p></div>
      <button class="mic" style="background:var(--main)" data-act="say" data-text="${esc(ans === "target" ? p.target : p.contrast)}" aria-label="다시 듣기">${ICON.play.replace('width="14" height="14"', 'width="36" height="36"')}</button>
      <p class="center mut" style="margin:0;font-size:13px">눌러서 듣기 · 여러 번 들어도 돼요</p>
      <div class="row">${opts.map(([k, w, ipa]) => {
        const cl = picked ? (k === ans ? "right" : picked === k ? "wrong" : "") : "";
        return `<button class="choice ${cl}" data-act="pickPair" data-k="${k}" ${picked ? "disabled" : ""}>${esc(w)}<div class="ipa">/${esc(ipa)}/</div></button>`;
      }).join("")}</div>
      ${picked ? `<p class="fbline" style="color:${picked === ans ? "var(--main)" : "var(--c)"}">${picked === ans ? "맞아요!" : `정답은 ${esc(ans === "target" ? p.target : p.contrast)}예요.`}</p>
        <div class="row"><button class="chip" data-act="say" data-text="${esc(p.target)}">${esc(p.target)}</button><button class="chip" data-act="say" data-text="${esc(p.contrast)}">${esc(p.contrast)}</button></div>` : ""}
      <div class="grow"></div>
      <button class="btn" data-act="pairNext" ${picked ? "" : "disabled"}>${i < pairs.length - 1 ? "다음" : "따라 말하기"}</button>`;
  }

  function micBlock(hint) {
    const rec = ui.recording, busy = ui.busy;
    return `<button class="mic ${rec ? "rec" : ""}" data-act="mic" ${busy || ui.shadowing ? "disabled" : ""} aria-label="${rec ? "녹음 멈추기" : "녹음 시작"}">${rec ? ICON.stop : ICON.mic}</button>
      <p class="center mut" style="margin:0;font-size:13px">${busy ? "채점하는 중…" : rec ? "듣고 있어요. 말이 끝나면 알아서 채점해요" : esc(hint || "눌러서 말해보기")}</p>`;
  }

  function vWords(s, sym) {
    const sd = snd(sym), w = sd.words[flow.i], chk = isCheck(sym);
    return `
      <div style="display:flex;justify-content:space-between;align-items:center"><span class="tag ${s.cls}">${esc(nm(s.label, sym))} · ${chk ? "녹음" : "따라 말하기"}</span><span class="mut en" style="font-weight:800">${flow.redoList ? `재훈련 ${flow.ri + 1} / ${flow.redoList.length}` : `${flow.i + 1} / ${sd.words.length}`}</span></div>
      ${chk && flow.i === 0 ? `<div class="tip"><b>점검</b> 한 단어씩 한 번에 녹음해요. 통과 판정에 ${STABLE_AT}점 이상이면 '안정'으로 기록돼요.</div>` : ""}
      ${flow.redoList ? `<div class="tip"><b>재훈련</b> 60점이 안 됐던 단어를 한 번 더 연습해요.</div>` : ""}
      <div class="center" style="padding-top:24px"><div class="pos">${w.sym ? `<b class="en" style="color:var(--${s.cls})">${esc(w.sym)}</b> · ` : ""}${C.meta.positionLabels[w.pos]}</div><div class="word-big" style="margin-top:6px">${esc(w.word)}</div><div class="ipa" style="margin-top:6px">/${esc(w.ipa)}/</div></div>
      <div class="row" style="justify-content:center"><button class="chip" style="flex:none" data-act="say" data-text="${esc(w.word)}"><span style="color:var(--c)">${ICON.play}</span>원어민</button><button class="chip" style="flex:none" data-act="say" data-text="${esc(w.word)}" data-rate="0.6">천천히</button></div>
      <div class="grow"></div>
      ${micBlock()}
      ${mockBanner()}
      <button class="btn ghost" data-act="skipWord">건너뛰기</button>`;
  }

  function vSentence() {
    if (flow.free) flow.day = curSent().day;
    const day = dayData(flow.day), e = curSent(), s = e.s, N = flow.sents ? flow.sents.length : 1, k = flow.k || 0, plan = planFor(day.day);
    const once = !flow.free && (e.role === "review" || e.role === "weak") && flow.scored && flow.scored[k];
    const lt = [...new Set(s.links.map(l => l.type))].map(t => C.linkingTypes[t]).filter(Boolean)[0];
    const ko = plan.mode === "korean" || plan.mode === "chunk" || plan.mode === "answer", chunk = plan.mode === "chunk" || plan.mode === "answer", hide = plan.mode === "hide" && !ui.peek, koHide = ko && !ui.peek;
    const ltypes = [...new Set(s.links.map(l => l.type))].map(t => C.linkingTypes[t] ? C.linkingTypes[t].label : t);
    const linkTag = s.links.length ? `<span class="tag l">연음 ${esc(hide || koHide ? ltypes.join(", ") : s.links.map(l => l.display).join(", "))}</span>` : "";
    const ttype = s.tone ? (e.role === "check" ? e.note : e.role === "core" || e.role === "new" ? day.tone : null) : null;
    const it = ttype && C.intonationTypes ? C.intonationTypes[ttype] : null;
    const at = (e.role === "core" || e.role === "new") && day.answerType ? ansType(day.answerType) : null;
    const toneTag = at ? `<span class="tag l">${esc(at.label)}</span>` : s.tone ? `<span class="tag l">억양 ${esc(it ? it.label : "힘·끝 방향")}</span>` : "";
    const ask = e.role === "al" ? alSkill(s.skill) : null;
    const tags = e.role === "al" ? `<span class="tag v">${esc(alTopic(s.topic).label)}</span><span class="tag l">${esc(ask.label)}</span>`
      : e.role === "core"
      ? (day.tone ? `${toneTag}${linkTag}` : `<span class="tag c">${esc(nm("자음", day.consonant))}</span><span class="tag v">${esc(nm("모음", day.vowel))}</span>${linkTag}`)
      : e.role === "check" ? (s.tone ? `<span class="tag c">규칙 ${esc(toneLab(e.note))}</span>` : `<span class="tag c">규칙 ${esc((C.linkingTypes[e.note] || { label: e.note === "V+V" ? "모음+모음" : e.note }).label)}</span>`)
      : `${e.role === "review" ? `<span class="tag v">Day ${e.day} · ${esc(e.note || "")}</span>` : ""}${e.role === "weak" ? `<span class="tag c">약점 ${esc(e.note || "")}</span>` : ""}${e.role === "low" ? `<span class="tag c">Day ${e.day} · 지난 최고 ${esc(e.note || "")}</span>` : ""}${toneTag}${linkTag}`;
    const peekBtn = plan.mode === "hide" ? `<button class="chip" style="flex:none;margin-left:auto" data-act="peek">${ui.peek ? "글자 가리기" : "글자 잠깐 보기"}</button>`
      : ko ? `<button class="chip" style="flex:none;margin-left:auto" data-act="peek">${ui.peek ? "영어 가리기" : "영어 보기"}</button>` : "";
    const nWords = s.tokens.length, nFocus = s.tone ? (s.tone.focus || []).length : 0;
    const card = ko
      ? `<div class="card"><div class="ko-big">${esc(s.translation || "")}</div>
        ${koHide ? `<div class="mut" style="font-size:13px">영어 단어 ${nWords}개${nFocus ? ` · 힘줄 단어 ${nFocus}개` : ""}${s.tone && s.tone.ends.length ? ` · 끝 ${s.tone.ends.map(x => x.dir === "up" ? "↗" : "↘").join(" ")}` : ""}</div>`
          : `<div class="sent" style="font-size:22px">${sentenceHTML(s)}</div><div class="ipa">/${esc(s.ipa)}/</div>`}
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">${tags}${peekBtn}</div></div>`
      : `<div class="card"><div class="sent ${hide ? "hid" : ""}">${hide ? hiddenHTML(s) : sentenceHTML(s)}</div>${hide ? "" : `<div class="ipa">/${esc(s.ipa)}/</div>`}<div class="mut" style="font-size:14px">${esc(s.translation || "")}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">${tags}${peekBtn}</div></div>`;
    const tr = e.role === "check" ? stageCheckRule(day.day) : null;
    return `
      <div style="display:flex;justify-content:space-between;align-items:center"><span class="tag l">${e.role === "check" ? (tr && tr.type === "tone" ? "억양 점검 문장" : "연음 점검 문장") : ROLE[e.role] || "문장"}${e.role === "al" ? ` · ${esc(flow.free ? alTopic(s.topic).label : flow.alTitle)}` : ` · DAY ${day.day}`}</span><span class="mut en" style="font-weight:800">${k + 1} / ${N}</span></div>
      <div class="sentdots" aria-hidden="true">${Array.from({ length: N }, (_, i) => `<i class="${i < k ? "done" : i === k ? "on" : ""}"></i>`).join("")}</div>
      ${card}
      ${plan.mode === "hide" && k === 0 ? `<div class="tip"><b>글자 가리고 말하기</b> 원어민 소리를 듣고 첫 글자와 뜻만 보고 말해요. 막히면 '글자 잠깐 보기'.${N > 1 && e.role !== "check" ? ` 오늘 문장 ${N}개: 새 → 복습 → 약점.` : ""}</div>` : ""}
      ${ask ? `<div class="tip"><b>${esc(ask.label)}</b> ${esc(ask.how)}<span class="frames">${ask.frames.map(f => `<span class="en">${esc(f)}</span>`).join("")}</span></div>` : ""}
      ${flow.free && k === (flow.k0 || 0) ? `<div class="tip"><b>${esc(flow.alTitle)}</b> 🎙로 녹음하면 이 화면에 점수·틀린 곳·원어민 비교가 바로 나와요. ◀ ▶ 버튼이나 옆으로 밀어서 문장을 넘겨요. 점수는 진도에 영향을 주지 않고, 문장마다 가장 좋은 점수가 남아요.</div>` : ""}
      ${ask && k === 0 && !flow.free ? `<div class="tip"><b>AL 문장 연습</b> 한국어를 보고 영어로 통째로 말해요. 막히면 '영어 보기'. <b class="fw">굵은 단어</b>는 힘주고, ↗↘는 끝 방향, /는 잠깐 쉬는 곳이에요. 점수는 진도에 영향을 주지 않고, 문장마다 가장 좋은 점수가 남아요.</div>` : ""}
      ${chunk && k === 0 && !ask ? `<div class="tip"><b>${plan.mode === "answer" ? "통째로 말하기" : "OPIc 답변 조각"}</b> ${plan.mode === "answer" ? "답변 조각을 멈추지 않고 통째로 이어 말해요." : "3~4문장을 한 덩어리로 이어 말해요."} 한국어를 보고 영어로 말하고, 막히면 '영어 보기'. <b class="fw">굵은 단어</b>는 힘주고, ↗↘는 끝 방향, /는 잠깐 쉬는 곳이에요.${N > 1 ? ` 오늘 문장 ${N}개: 새 → 복습 → 약점.` : ""}</div>` : ""}
      ${ko && !chunk && k === 0 ? `<div class="tip"><b>한국어 보고 말하기</b> 한국어 뜻만 보고 영어로 말해요. 막히면 원어민 소리를 듣거나 '영어 보기'. 영어에서 <b class="fw">굵은 단어</b>는 힘주고, ↗↘는 끝 방향, /는 잠깐 쉬는 곳이에요.${N > 1 && e.role !== "check" ? ` 오늘 문장 ${N}개: 새 → 복습 → 약점.` : ""}</div>` : ""}
      ${e.role === "check" && k === 0 ? (tr && tr.type === "tone" ? `<div class="tip"><b>${tr.stage}단계 억양 점검</b> 억양 규칙 ${tr.sentences.length}가지를 한 문장씩 말해요. 힘줄 단어·끝 방향을 ${tr.passTone}% 이상 맞히고, 음높이 폭이 원어민의 ${tr.passRange}% 이상이면 통과예요. 다시 하면 더 좋은 기록으로 바뀌어요.</div>`
        : `<div class="tip"><b>3단계 연음 점검</b> 연음 규칙 10가지를 한 문장씩 말해요. 문장 점수 평균이 ${linkCheckRule(day.day).passAvg}점 이상이면 통과예요. 다시 하면 더 좋은 점수로 기록돼요.</div>`) : ""}
      ${at ? `<div class="tip"><b>${esc(at.label)}</b> ${esc(at.how)}<span class="frames">${at.frames.map(f => `<span class="en">${esc(f)}</span>`).join("")}</span></div>`
        : it && !day.answerType ? `<div class="tip"><b>${esc(it.label)}</b> ${esc(it.how)}${it.example ? ` <span class="en mut">예: ${esc(it.example)}</span>` : ""}</div>` : lt && k === 0 && !ko ? `<div class="tip"><b>${esc(lt.label)}</b> ${esc(lt.how)}</div>` : ""}
      ${k === 0 && N > 1 && e.role !== "check" && plan.mode !== "hide" && !ko ? `<div class="tip"><b>오늘 문장 ${N}개</b> 새 문장 → 복습 → 약점 순서예요.${plan.label ? ` 이번 단계 연습 방식: ${esc(plan.label)}.` : ""}</div>` : ""}
      <div class="row"><button class="chip" data-act="say" data-text="${esc(s.text)}"><span style="color:var(--c)">${ICON.play}</span>원어민</button><button class="chip" data-act="say" data-text="${esc(s.text)}" data-rate="0.6">천천히</button></div>
      ${flow.free && flow.res && flow.res[k] ? freeResult(flow.res[k]) : ""}
      <button class="btn ghost" data-act="shadow" ${ui.shadowing || ui.recording || ui.busy ? "disabled" : ""}>${ui.shadow ? "다시 쉐도잉하기" : "쉐도잉: 원어민과 동시에 말하기"}</button>
      ${ui.shadow || ui.shadowing ? "" : `<span class="note center" style="margin-top:-6px">이어폰을 끼면 더 정확하게 비교돼요</span>`}
      ${shadowBlock()}
      <div class="grow"></div>
      ${flow.free ? freeBottom(k, N, ko && koHide) : once ? `<p class="note center" style="margin:0">복습·약점 문장은 한 번만 채점해요. 쉐도잉으로 더 연습하고 넘어가요.</p><button class="btn" data-act="sentNext">${k < N - 1 ? "다음 문장" : "말하기로 넘어가기"}</button>`
        : micBlock(ui.shadow ? "이제 혼자 말해서 채점받기" : ko && koHide ? "한국어 보고 영어로 말하기" : "문장 전체를 말해보기") + mockBanner()}`;
  }

  function vMock(day, mr) {
    const qi = flow.q || 0, N = mr.questions.length;
    if (!flow.mockStart) flow.mockStart = Date.now();
    const min = Math.floor((Date.now() - flow.mockStart) / 60000), left = Math.max(0, mr.minutes - min);
    if (qi >= N) {
      const r = checkResult(day.day);
      lastExam = flow;
      const sec = q => (flow.mockSec || {})[q.no] || 0, gx = examResults(mr.questions, sec);
      const rows = mr.questions.map((q, i) => `<div class="it" style="gap:8px;flex-wrap:wrap"><span class="mut en" style="width:24px;flex:none;font-weight:800">${q.no}</span><span style="flex:1;font-size:13px">${esc(q.topic)}<br><span class="mut en" style="font-size:12px">${esc(q.prompt)}</span></span>
          <span class="tag ${sec(q) >= mr.minSeconds ? "v" : "c"}" style="flex:none">${sec(q) ? sec(q) + "초" : "건너뜀"}</span>${flow.recs && flow.recs[q.no] ? `<button class="chip" style="flex:none" data-act="testPlay" data-no="${q.no}" aria-label="${q.no}번 내 답변 듣기">${ICON.play}</button>` : ""}</div>${examQuestionExtra(q, gx.res ? gx.res[i] : null)}`).join("");
      return `<div><span class="tag l">모의고사 · ${esc(day.topic)}</span></div>
        <div class="card" style="gap:8px"><b style="font-size:18px">${N}문항을 다 봤어요!</b><span class="note">${r.done.length}문항 답함 · 평균 ${r.avg}초 · ${mr.minSeconds}초 이상 ${r.long.length}문항 · 걸린 시간 약 ${min}분</span></div>
        ${gradeCard(mr.questions, sec, ov => Store.setDayInfo(day.day, "mockGrade", { level: ov.level, score: ov.score }))}
        ${Object.keys(flow.mockSec || {}).length ? `<div class="card" style="gap:4px"><b>문항별 기록</b><div class="list">${rows}</div></div>` : ""}
        <p class="note center" style="margin:0">추가 학습 버튼을 누르면 오늘 도장은 자동으로 받아져요.</p><button class="btn" data-act="finishDay">오늘 도장 받기</button>`;
    }
    const q = mr.questions[qi], at = ansType(q.type);
    return `
      <div style="display:flex;justify-content:space-between;align-items:center"><span class="tag l">모의고사 ${qi + 1} / ${N} · ${esc(q.topic)}</span><span class="mut" style="font-size:13px;font-weight:800">${left}분 남음</span></div>
      <div class="sentdots" aria-hidden="true">${mr.questions.map((_, i) => `<i class="${i < qi ? "done" : i === qi ? "on" : ""}"></i>`).join("")}</div>
      <div class="card"><div class="en" style="font-size:19px;font-weight:800;line-height:1.4">${esc(q.prompt)}</div>
        ${ui.showKo ? `<div class="mut" style="font-size:14px">${esc(q.promptKo)}</div>` : ""}
        <div class="row" style="justify-content:flex-start"><button class="chip" style="flex:none" data-act="say" data-text="${esc(q.prompt)}"><span style="color:var(--c)">${ICON.play}</span>질문 듣기</button><button class="chip" style="flex:none" data-act="mockKo">${ui.showKo ? "뜻 가리기" : "뜻 보기"}</button></div></div>
      ${at ? `<div class="tip"><b>${esc(at.label)}</b> ${esc(at.how)}</div>` : ""}
      ${qi === 0 && !ui.mockLast ? `<div class="tip"><b>실전처럼</b> 질문을 듣고 바로 답해요. 문항마다 ${mr.minSeconds}초 이상, 길면 2분까지 말해요. 4초 넘게 조용하면 다음 문항으로 넘어가요.</div>` : ""}
      ${ui.mockLast ? `<p class="fbline" style="color:var(--main);margin:0">${esc(ui.mockLast)}</p>` : ""}
      <div class="grow"></div>
      ${micBlock("눌러서 답하기 (최대 2분 30초)")}
      <button class="btn ghost" data-act="mockSkip" ${ui.recording || ui.busy ? "disabled" : ""}>이 문항 건너뛰기</button>`;
  }
  function vSpeaking() {
    const day = dayData(flow.day), sp = day.speaking, mr = mockRule(day.day);
    if (mr && !flow.practice) return vMock(day, mr);
    if (day.paragraph && !flow.practice) return vPara(day);
    const at = day.answerType ? ansType(day.answerType) : null;
    return `
      <div><span class="tag l">말하기 적용 · ${esc(day.topic)}</span></div>
      <div class="card"><div class="en" style="font-size:20px;font-weight:800;line-height:1.35">${esc(sp.prompt)}</div><div class="mut" style="font-size:14px">${esc(sp.promptKo)}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">${sp.keyWords.map(k => `<span class="tag l en">${esc(k)}</span>`).join("")}</div>
      <button class="chip" style="align-self:flex-start" data-act="say" data-text="${esc(sp.prompt)}"><span style="color:var(--c)">${ICON.play}</span>질문 듣기</button></div>
      ${at ? `<div class="tip"><b>${esc(at.label)} 답변 순서</b> ${esc(at.how)}<span class="frames">${at.frames.map(f => `<span class="en">${esc(f)}</span>`).join("")}</span></div>` : ""}
      ${ui.showSample ? `<div class="card" style="gap:8px"><b style="font-size:13px">모범 답변</b><div class="en" style="font-size:16px;line-height:1.5">${esc(sp.sample)}</div><button class="chip" style="align-self:flex-start" data-act="say" data-text="${esc(sp.sample.replace(/___/g, "Jay"))}">${ICON.play} 듣기</button></div>` : `<button class="btn ghost" data-act="showSample">모범 답변 보기</button>`}
      <div class="grow"></div>
      ${ui.spoke ? `<p class="fbline" style="color:var(--main)">${ui.spoke}</p><button class="btn" data-act="finishDay">오늘 도장 받기</button>` : micBlock(sp.targetSeconds ? `${sp.targetSeconds}초 정도 이어서 말해보기` : "오늘 문장을 넣어서 30초 정도 답해보기")}`;
  }

  // ---------- 녹음 → 채점 ----------
  async function onMic() {
    const s = flowStage(), step = s.steps[flow.step];
    if (!ui.recording) {
      // 말이 끝나고 잠깐 조용하면 자동으로 멈추고 채점해요
      const AUTO = { test: { silence: 6000, max: 150000, noSpeech: 15000 }, words: { silence: 1200, max: 6000, noSpeech: 7000 }, sentence: { silence: 1800, max: 15000, noSpeech: 8000 }, speaking: { silence: 2500, max: 90000, noSpeech: 10000 } };
      const auto = Object.assign({}, AUTO[step] || AUTO.sentence, { onEnd: why => autoStop(why) });
      if (step === "sentence") { const nw = curSent().s.tokens.length; auto.max = Math.max(auto.max, nw * 700); if (nw > 14) auto.silence = 2200; }
      if (step === "test") { auto.max = 150000; auto.silence = 6000; auto.noSpeech = 15000; }
      else if (step === "speaking") { const d = dayData(flow.day), goal = d.speaking.targetSeconds || 60; auto.max = Math.max(auto.max, goal * 1000 + 30000); if (mockRule(flow.day)) { auto.max = 150000; auto.silence = 4000; } }
      try { await Recorder.start({ auto }); ui.recording = true; render(); }
      catch (e) { toast("마이크를 쓸 수 없어 녹음 없이 테스트 채점해요"); await finishRecording(null); }
      return;
    }
    ui.recording = false;
    const r = await Recorder.stop();
    await finishRecording(r);
  }
  async function autoStop(why) {
    if (!ui.recording) { await Recorder.stop(); return; }
    ui.recording = false;
    const r = await Recorder.stop();
    // 소리 감지가 작게 잡혔어도 소리가 조금이라도 있었으면 채점 서버에 맡겨요
    if (why === "no-speech" && !(Recorder.peak >= 0.004)) { toast("목소리가 안 들렸어요. 마이크 권한·입력 장치를 확인하고 다시 말해볼까요?"); render(); return; }
    await finishRecording(r);
  }

  // ---------- 원어민 음성 주소 (Azure가 안 되면 null) ----------
  async function nativeUrl(text) {
    if (CFG.scoring !== "azure" || !window.AzureTts) return null;
    try { return await AzureTts.audioUrl(text, 0.9); } catch (e) { return null; }
  }
  function speakAndWait(text) {
    return new Promise(res => {
      if (!("speechSynthesis" in window)) return res();
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text); u.lang = "en-US"; u.rate = 0.9;
      u.onend = res; u.onerror = res; speechSynthesis.speak(u);
      setTimeout(res, 3000 + text.length * 150); // 음성이 끝났다는 신호가 안 와도 멈추지 않게
    });
  }
  async function buildCompare(nUrl, mineBlob) {
    const [n, m] = await Promise.all([nUrl ? Compare.analyze(nUrl).catch(() => null) : null, Compare.analyze(mineBlob)]);
    return { svg: Compare.svg(n, m), summary: Compare.summary(n, m) };
  }
  function compareCard(c, title) {
    return `<div class="card" style="gap:8px;padding:12px 14px">
      <div class="kv"><b style="font-size:14px">${title}</b><span style="font-size:12px"><b style="color:var(--main)">━ 원어민</b> <b style="color:var(--c)">━ 나</b></span></div>
      ${c ? c.svg + `<div class="fbline" style="font-size:15px">${esc(c.summary)}</div><span class="note" style="font-size:12px">위의 선은 목소리 높낮이(억양), 아래 막대는 소리 크기예요. 둘 다 같은 길이로 맞춰서 겹쳐 봐요.</span>` : `<p class="note center" style="margin:8px 0">목소리를 비교하는 중…</p>`}
    </div>`;
  }

  // ---------- 쉐도잉: 원어민 소리와 동시에 따라 말하고 비교 ----------
  async function startShadow() {
    if (ui.recording || ui.shadowing) return;
    const text = curSent().s.text;
    ui.shadowing = "ready"; ui.shadow = null; render();
    const url = await nativeUrl(text);
    try { await Recorder.start(); }
    catch (e) { ui.shadowing = null; toast("마이크를 쓸 수 없어 쉐도잉을 할 수 없어요"); render(); return; }
    ui.shadowing = "on"; render();
    if (url) await Recorder.play(url); else await speakAndWait(text);
    await new Promise(r => setTimeout(r, 700));
    const mine = await Recorder.stop();
    ui.shadowing = null; ui.shadow = { url, mine, cmp: null }; render();
    const sh = ui.shadow;
    try { sh.cmp = await buildCompare(url, mine.blob); } catch (e) { sh.cmp = { svg: "", summary: "목소리를 분석하지 못했어요. 한 번 더 해볼까요?" }; }
    if (ui.shadow === sh) render();
  }
  function shadowBlock() {
    if (ui.shadowing === "ready") return `<div class="card center" style="padding:14px"><b>원어민 소리를 준비하고 있어요…</b></div>`;
    if (ui.shadowing === "on") return `<div class="card center" style="padding:14px;border-color:var(--c)"><b style="color:var(--c)">지금 원어민과 같이 말해요!</b><span class="note">소리가 끝나면 자동으로 멈춰요</span></div>`;
    if (ui.shadow) return compareCard(ui.shadow.cmp, "쉐도잉 결과") + `
      <div class="row"><button class="chip" data-act="shPlay" data-who="native">원어민</button><button class="chip" data-act="shPlay" data-who="mine">내 소리</button><button class="chip" data-act="shPlay" data-who="both">이어 듣기</button></div>`;
    return "";
  }
  async function finishRecording(rec) {
    const s = flowStage(), step = s.steps[flow.step];
    ui.busy = true; render();
    if (step === "test") { ui.busy = false; testAnswered(rec); return; }
    if (step === "speaking" && mockRule(flow.day) && !flow.practice) {
      ui.busy = false;
      const mr = mockRule(flow.day), q = mr.questions[flow.q || 0], sec = rec ? Math.round(rec.seconds) : 0;
      const info = Object.assign({}, Store.dayState(flow.day).mock || {}), prev = info[q.no];
      if (rec && (!prev || sec >= prev.seconds)) info[q.no] = { seconds: sec };
      Store.setDayInfo(flow.day, "mock", info);
      Store.addAttempt({ type: "speaking", day: flow.day, seconds: sec, mock: true, q: q.no });
      flow.mockSec = flow.mockSec || {}; flow.mockSec[q.no] = sec; if (rec) { flow.recs = flow.recs || {}; flow.recs[q.no] = rec.url; }
      evalAnswer(q.no, rec);
      ui.mockLast = !rec ? "녹음 없이 넘어갔어요." : sec < mr.minSeconds ? `${sec}초 답했어요. ${mr.minSeconds}초 이상이 목표예요.` : `${sec}초 답했어요. 좋아요!`;
      flow.q = (flow.q || 0) + 1; ui.showKo = false;
      render(); return;
    }
    if (step === "speaking") {
      ui.busy = false;
      const sec = rec ? Math.round(rec.seconds) : 0;
      const goal = dayData(flow.day).speaking.targetSeconds;
      ui.spoke = !rec ? "녹음 없이 넘어가요. 다음엔 꼭 소리 내어 말해봐요."
        : goal && sec < goal * 0.8 ? `${sec}초 동안 말했어요. 목표는 ${goal}초예요. 다음엔 조금 더 길게 해봐요!` : `${sec}초 동안 말했어요. 잘했어요!`;
      Store.addAttempt({ type: "speaking", day: flow.day, seconds: sec });
      render(); return;
    }
    let words, targets, ref;
    if (step === "words") {
      const sym = flow.practice ? flow.sound : s.sym, w = snd(sym).words[flow.i];
      words = [{ text: w.word, ipa: w.ipa }]; targets = [w.sym || sym]; ref = w;
    } else {
      const e = curSent();
      words = e.s.tokens.map(t => ({ text: t.text, ipa: t.ipa, linkNext: t.linkNext }));
      const ss = sentSounds(e.s);
      targets = [...new Set(e.targets || [])].filter(t => ss.includes(t) || ss.includes(C.sounds[t] && C.sounds[t].scoreAs) || words.some(w => Judge.rawPhonemes(w.ipa).includes(t)));
      if (!targets.length) targets = [...new Set(e.targets || [])];
      if (e.role === "review" || e.role === "weak") flow.scored[flow.k || 0] = true;
    }
    const result = await Assessor.assess(words, targets, C.feedback, rec);
    if (result.noSpeech) { ui.busy = false; toast("목소리가 잘 안 들렸어요. 조금 더 크게 다시 말해볼까요?"); render(); return; }
    if (result.fallback) toast("지금은 Azure 채점이 안 돼서 테스트 채점으로 보여줘요");
    const items = Judge.sounds(result, targets, C.feedback, words);
    fb = { step, words, targets, ref, result, items, rec };
    if (step === "sentence") {
      const cs = curSent(), dn = flow.day || 0, toneOn = !!cs.s.tone && dn >= 61;
      fb.links = Judge.links(result, cs.s.tokens);
      if (toneOn) fb.tone = await toneResult(cs.s, result, rec);
      fb.score = Judge.sentenceScore(result, fb.links, { items, toneFocus: toneOn, tone: fb.tone,
        linkFocus: !toneOn && (dn >= 41 || (cs.role === "check" && !!linkCheckRule(dn))) });
    }
    const errs = items.filter(x => x.target && x.errorKey).map(x => x.errorKey);
    if (fb.tone) toneErrors(fb.tone).forEach(k => errs.push(k));
    if (fb.links) fb.links.filter(l => l.errorKey).forEach(l => errs.push(C.feedback[l.errorKey] ? l.errorKey : "link>break"));
    fb.errors = [...new Set(errs)];
    const tItems = items.filter(x => x.target);
    fb.verdict = tItems.some(x => x.verdict === "substitution") ? "substitution" : tItems.some(x => x.verdict === "unstable") ? "unstable" : "pass";
    fb.mainScore = step === "sentence" ? fb.score.total : Math.round(tItems.reduce((a, x) => a + x.score, 0) / Math.max(1, tItems.length));
    if (step === "sentence" && curSent().role === "al") { const id = curSent().s.id, best = Object.assign({}, Store.dayState(120).alBest || {});
      if (!best[id] || fb.mainScore >= best[id]) { best[id] = fb.mainScore; Store.setDayInfo(120, "alBest", best); } }
    else if (step === "sentence" && curSent().role !== "check" && !result.mock) saveSentBest(curSent(), fb.mainScore);
    Store.addAttempt({ type: step, day: flow.al ? null : flow.day || null, free: flow.free ? curSent().day : undefined, al: flow.al && curSent().role === "al" ? curSent().s.id : undefined, sound: targets.join("+"), text: words.map(w => w.text).join(" "), score: fb.mainScore, verdict: fb.verdict, errors: fb.errors, mock: !!result.mock });
    // 3단계 연음 점검: 규칙별 문장 점수를 저장해요 (다시 하면 더 좋은 점수로)
    if (step === "sentence" && !flow.practice && curSent().role === "check" && toneCheckRule(flow.day)) {
      const rule = curSent().note, info = Object.assign({}, Store.dayState(flow.day).toneCheck || {}), prev = info[rule];
      const t = fb.tone || {}, cur = { score: fb.mainScore, tone: t.tonePct != null ? t.tonePct : 0, range: t.rangePct != null ? t.rangePct : 0, mock: !!result.mock };
      if (!prev || cur.tone + cur.range >= prev.tone + prev.range) info[rule] = cur;
      Store.setDayInfo(flow.day, "toneCheck", info);
    } else if (step === "sentence" && !flow.practice && curSent().role === "check") {
      const rule = curSent().note, info = Object.assign({}, Store.dayState(flow.day).linkCheck || {}), prev = info[rule];
      if (!prev || fb.mainScore >= prev.score) info[rule] = { score: fb.mainScore, mock: !!result.mock };
      Store.setDayInfo(flow.day, "linkCheck", info);
    }
    // 점검 단어는 소리별 결과를 저장해요 (다시 하면 더 좋은 점수로)
    if (step === "words" && !flow.practice && isCheck(s.sym)) {
      fb.check = true; fb.stable = fb.verdict === "pass" && fb.mainScore >= STABLE_AT;
      const info = Object.assign({}, Store.dayState(flow.day).check || {}), t = targets[0], prev = info[t];
      if (!prev || fb.mainScore >= prev.score) info[t] = { score: fb.mainScore, verdict: fb.verdict, stable: fb.stable, mock: !!result.mock };
      Store.setDayInfo(flow.day, "check", info);
    }
    // 4단계 억양 문장은 '목소리 비교'(억양 선)를 먼저 보여줘요
    if (flow.free && step === "sentence") {
      flow.res = flow.res || {}; flow.res[flow.k || 0] = fb; ui.busy = false; ui.shadow = null; render();
      loadFbCompare(); if (fb.score.linkFocus && fb.links.length && !result.mock) loadNativeLink();
      return;
    }
    const toneTab = step === "sentence" && fb.score.toneFocus && !!fb.rec;
    ui.busy = false; ui.tab = toneTab ? "cmp" : "sag"; go("feedback");
    if (toneTab) loadFbCompare();
    if (step === "sentence" && fb.score.linkFocus && fb.links.length && !result.mock) loadNativeLink();
  }

  // ---------- 피드백 ----------
  const SPEC = { high: [8, 8, 10, 10, 12, 16, 24, 40, 66, 92, 100, 84], mid: [10, 12, 16, 24, 40, 62, 80, 70, 50, 34, 24, 18], low: [70, 60, 40, 28, 22, 18, 16, 14, 12, 10, 10, 8], flat: [16, 18, 20, 22, 22, 24, 24, 22, 24, 22, 20, 18] };
  const RETRAIN_BELOW = 60; // 이 점수 미만이면 재훈련
  const VERDICT = { pass: "좋아요", unstable: "조금 불안정", substitution: "다른 소리로 들림" };
  function soundParams(sym) { return (C.sounds[sym] && C.sounds[sym].sagittal) || C.errorSounds[sym] || null; }
  function spectrumOf(sym) { const s = C.sounds[sym]; return s && s.spectrum ? s.spectrum.peak : ({ p: "flat", t: "high", d: "low", "dʒ": "mid", v: "low" })[sym] || null; }
  function bars(peak, color) { return `<div class="bars">${SPEC[peak].map(h => `<i style="height:${h}%;background:${color}"></i>`).join("")}</div>`; }

  // 연음 지점별 결과: 됐어요 / 절반 / 끊겼어요
  function linkSummary(links) {
    if (!links || !links.length) return "";
    const lab = t => (C.linkingTypes[t] || { label: t === "V+V" ? "모음+모음" : t }).label;
    const n = s => links.filter(l => (l.state || (l.broken ? "broken" : "done")) === s).length;
    const done = n("done"), half = n("partial"), bad = n("broken");
    const chips = links.map(l => { const st = l.state || (l.broken ? "broken" : "done");
      return `<span class="lkchip ${st}">${esc(lab(l.type))} ${st === "done" ? "됐어요" : st === "partial" ? "붙이긴 했어요" : "끊겼어요"}</span>`; }).join("");
    return `<div class="lksum"><div class="note" style="font-size:12px;margin:0">연음 ${links.length}곳 중 <b style="color:var(--main)">${done}곳 됐어요</b>${half ? ` · ${half}곳은 붙이기만` : ""}${bad ? ` · ${bad}곳 아직 끊겼어요` : ""}</div><div class="lkchips">${chips}</div></div>`;
  }
  // 억양 결과: 힘줄 단어 / 끝 방향 / 음높이 폭
  function toneSummary(f) {
    const t = f.tone, s = curSent().s;
    if (!t) return `<div class="note" style="font-size:12px;margin:0">억양 선을 충분히 못 잡아서 Azure 리듬 점수로 대신했어요. 조금 더 또렷하게 다시 말해 볼까요?</div>`;
    const w = at => (s.tokens[at] ? s.tokens[at].text.replace(/[.,?!]/g, "") : "");
    const arrow = d => (d === "up" ? "↗" : "↘");
    const chips = t.marks.filter(m => !m.skip && m.me != null).map(m => m.kind === "focus"
      ? `<span class="lkchip ${m.me ? "done" : "broken"}">${esc(w(m.at))} ${m.me ? "힘줬어요" : "힘이 약해요"}</span>`
      : `<span class="lkchip ${m.me ? "done" : "broken"}">${esc(w(m.at))} ${arrow(m.dir)} ${m.me ? "됐어요" : m.got === "flat" ? "평평했어요" : arrow(m.got) + "로 갔어요"}</span>`).join("");
    const parts = [t.focusN ? `힘줄 단어 <b>${t.focusOk}/${t.focusN}</b>` : "", t.endN ? `끝 방향 <b>${t.endOk}/${t.endN}</b>` : "",
      t.rangePct != null ? `음높이 폭 <b>${t.rangePct}%</b>${t.ref === "native" ? "(원어민 대비)" : ""}` : ""].filter(Boolean).join(" · ");
    const skipped = t.marks.filter(m => m.skip).length;
    return `<div class="lksum"><div class="note" style="font-size:12px;margin:0">${parts || "억양 표시를 충분히 못 잡았어요"}${skipped ? ` · 원어민도 약하게 한 ${skipped}곳은 뺐어요` : ""}</div><div class="lkchips">${chips}</div></div>`;
  }
  function fbText() { return fb.step === "sentence" ? curSent().s.text : fb.ref.word; }
  // ---------- 원어민 대비 연음 % ----------
  // 원어민 음성(TTS)도 같은 방법으로 채점해서 연음 지점별 점수를 견줘요.
  // 문장마다 한 번만 재고 이 기기에 저장해 둬서, Azure 사용량이 다시 들지 않아요.
  const NATIVE_KEY = "nativelab.native.v2";
  function nativeCache() { try { return JSON.parse(localStorage.getItem(NATIVE_KEY)) || {}; } catch (e) { return {}; } }
  function saveNative(text, v) { try { const c = nativeCache(); c[text] = v; localStorage.setItem(NATIVE_KEY, JSON.stringify(c)); } catch (e) {} }
  // 원어민 음성을 한 번 채점해서 연음 점수와 억양 기록을 함께 저장해 둬요
  async function nativeInfo(sent) {
    const hit = nativeCache()[sent.text]; if (hit && (!sent.tone || hit.tone)) return hit;
    const url = await nativeUrl(sent.text); if (!url) return null;
    const blob = await (await fetch(url)).blob();
    const words = sent.tokens.map(t => ({ text: t.text, ipa: t.ipa, linkNext: t.linkNext }));
    const res = await Assessor.assess(words, [], C.feedback, { blob, seconds: 3 });
    if (!res || res.mock || res.fallback || res.noSpeech) return null;
    const v = { links: Judge.links(res, sent.tokens).map(l => ({ after: l.after, score: l.score })) };
    if (sent.tone) { try { v.tone = Judge.tone(res, await Compare.track(blob), sent.tone, sent.tokens); } catch (e) {} }
    saveNative(sent.text, v);
    return v;
  }
  async function nativeLinks(sent) { const v = await nativeInfo(sent); return v ? v.links : null; }
  const withTimeout = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);
  // 내 억양 기록 → 원어민과 견준 결과 (원어민도 못 한 표시는 빼요)
  async function toneResult(sent, result, rec) {
    let mine = null;
    try { mine = rec && rec.blob ? Judge.tone(result, await Compare.track(rec.blob), sent.tone, sent.tokens) : null; } catch (e) { mine = null; }
    if (!mine) return null;
    let nat = null;
    if (!result.mock) { try { const v = await withTimeout(nativeInfo(sent), 9000); nat = v && v.tone ? v.tone : null; } catch (e) { nat = null; } }
    const marks = [
      ...mine.focus.map((f, i) => ({ kind: "focus", at: f.at, me: f.hit, nat: nat && nat.focus[i] ? nat.focus[i].hit : null })),
      ...mine.ends.map((x, i) => ({ kind: "end", at: x.at, dir: x.dir, got: x.got, me: x.hit, nat: nat && nat.ends[i] ? nat.ends[i].hit : null }))
    ].map(m => Object.assign(m, { skip: m.nat === false }));
    const base = marks.filter(m => !m.skip && m.me != null);
    const tonePct = base.length ? Math.round(100 * base.filter(m => m.me).length / base.length) : null;
    const natRange = nat && nat.range > 0.5 ? nat.range : null;
    const rangePct = mine.range == null ? null : Math.min(100, Math.round(100 * mine.range / (natRange || TONE_BASE_RANGE)));
    return { marks, tonePct, rangePct, range: mine.range, natRange, ref: natRange ? "native" : "base",
      focusN: base.filter(m => m.kind === "focus").length, focusOk: base.filter(m => m.kind === "focus" && m.me).length,
      endN: base.filter(m => m.kind === "end").length, endOk: base.filter(m => m.kind === "end" && m.me).length };
  }
  const TONE_BASE_RANGE = 6; // 원어민 기록이 없을 때 기준 음높이 폭(반음)
  const TONE_FB = {
    "focus>weak": { diagnosis: "힘줄 단어가 다른 단어와 비슷한 크기로 들렸어요.", fix: "굵은 단어는 더 높고 길게, 나머지 단어는 가볍게 빨리 말해 보세요." },
    "end>up": { diagnosis: "끝을 올려야 하는 곳에서 목소리가 평평하거나 내려갔어요.", fix: "↗ 표시 단어의 마지막 음절에서 목소리를 쭉 끌어올려 보세요." },
    "end>down": { diagnosis: "끝을 내려야 하는 곳에서 목소리가 평평하거나 올라갔어요.", fix: "↘ 표시 단어에서 목소리를 툭 떨어뜨려 문장을 닫아 보세요." },
    "range>flat": { diagnosis: "목소리 높낮이 폭이 원어민보다 좁아요.", fix: "높은 곳은 더 높게, 낮은 곳은 더 낮게, 조금 과장해서 따라 해 보세요." }
  };
  function toneErrors(t) {
    const out = [], bad = t.marks.filter(m => !m.skip && m.me === false);
    if (bad.some(m => m.kind === "end" && m.dir === "up")) out.push("end>up");
    if (bad.some(m => m.kind === "end" && m.dir === "down")) out.push("end>down");
    if (bad.some(m => m.kind === "focus")) out.push("focus>weak");
    if (t.rangePct != null && t.rangePct < 70) out.push("range>flat");
    return out;
  }
  function nativeRatio(mine, nat) {
    const per = mine.map(l => { const n = nat.find(x => x.after === l.after); return { after: l.after, type: l.type, me: l.score, native: n ? n.score : null }; });
    const base = per.filter(x => x.native != null && x.native > 0);  // 원어민도 끊은 곳은 빼고 견줘요
    if (!base.length) return null;
    const me = base.reduce((a, x) => a + Math.min(x.me, x.native), 0), nt = base.reduce((a, x) => a + x.native, 0);
    return { pct: Math.round(100 * me / nt), per };
  }
  async function loadNativeLink() {
    const f = fb; if (!f || f.native || f.nativeLoading) return;
    f.nativeLoading = true; if (fb === f) render();
    try { const nat = await nativeLinks(curSent().s); f.native = nat ? nativeRatio(f.links, nat) || { none: true } : { none: true }; }
    catch (e) { f.native = { none: true }; }
    f.nativeLoading = false;
    if (fb === f) render();
  }
  function nativeLinkHTML(f) {
    if (!f.score || !f.score.linkFocus || !f.links || !f.links.length) return "";
    if (f.nativeLoading) return `<div class="note" style="font-size:12px;margin:0">원어민 연음과 견주는 중…</div>`;
    if (!f.native || f.native.none) return "";
    const lab = t => (C.linkingTypes[t] || { label: t === "V+V" ? "모음+모음" : t }).label;
    const gaps = f.native.per.filter(x => x.native != null && x.me < x.native).map(x => lab(x.type));
    return `<div class="natlk"><span>원어민 대비 연음</span><b>${f.native.pct}%</b>${gaps.length ? `<small>원어민보다 덜 이어진 곳: ${esc([...new Set(gaps)].join(", "))}</small>` : `<small>원어민만큼 이어 말했어요!</small>`}</div>`;
  }
  async function loadFbCompare() {
    if (!fb || !fb.rec || fb.cmp || fb.cmpLoading) return;
    const f = fb; f.cmpLoading = true;
    try { f.cmp = await buildCompare(await nativeUrl(fbText()), f.rec.blob); }
    catch (e) { f.cmp = { svg: "", summary: "목소리를 분석하지 못했어요." }; }
    f.cmpLoading = false;
    if (fb === f && (ui.tab === "cmp" || (flow && flow.free && route === "learn"))) render();
  }

  function vFeedback() {
    if (!fb) return vHome();
    const isSent = fb.step === "sentence";
    const focus = fb.items.filter(x => x.target);
    const worst = focus.find(x => x.verdict === "substitution") || focus.find(x => x.verdict === "unstable") || focus[0];
    const tgt = worst ? worst.phoneme : fb.targets[0];
    const heard = worst && worst.verdict === "substitution" ? worst.heard : tgt;
    const tSnd = C.sounds[tgt];
    const fbs = fb.errors.slice(0, 2).map(k => C.feedback[k] || TONE_FB[k]).filter(Boolean);
    const low = !fb.check && fb.mainScore != null && fb.mainScore < RETRAIN_BELOW;
    const stamp = fb.check ? `<div class="stamp ${fb.stable ? "pass" : "unstable"}"><b>${fb.mainScore}</b><span>${fb.stable ? "안정" : "연습 더"}</span></div>`
      : `<div class="stamp ${low ? "substitution" : fb.verdict}"><b>${fb.mainScore}</b><span>${low ? "재훈련" : fb.verdict === "pass" ? "통과!" : "한 번 더!"}</span></div>`;
    let head;
    if (isSent) head = `<div style="display:flex;align-items:center;gap:12px"><div style="flex:1;min-width:0"><div class="sent" style="font-size:20px">${sentenceHTML(curSent().s, fb.links, fb.tone)}</div></div>${stamp}</div>
      ${fb.score.toneFocus ? `<div class="scorebox card" style="padding:10px;flex-direction:row;display:grid"><div>억양<b>${fb.score.intonation}</b></div><div>리듬<b>${Math.round(fb.score.prosody)}</b></div><div>유창성<b>${Math.round(fb.score.fluency)}</b></div><div>정확도<b>${fb.score.accuracy}</b></div></div>${toneSummary(fb)}${fb.links.length ? linkSummary(fb.links) : ""}` : fb.score.linkFocus ? `<div class="scorebox card" style="padding:10px;flex-direction:row;display:grid"><div>연음<b>${fb.score.linking}</b></div><div>억양<b>${fb.score.prosody}</b></div><div>유창성<b>${fb.score.fluency}</b></div><div>정확도<b>${fb.score.accuracy}</b></div></div>` : `<div class="scorebox card" style="padding:10px;flex-direction:row;display:grid"><div>정확도<b>${fb.score.accuracy}</b></div><div>연음<b>${fb.score.linking}</b></div><div>억양<b>${fb.score.prosody}</b></div><div>유창성<b>${fb.score.fluency}</b></div></div>`}${linkSummary(fb.links)}${nativeLinkHTML(fb)}`;
    else head = `<div style="display:flex;align-items:center;justify-content:space-between"><div><div class="word-big">${esc(fb.ref.word)}</div><div class="ipa">/${esc(fb.ref.ipa)}/</div></div>${stamp}</div>`;

    const hasSpec = !!(tSnd && tSnd.spectrum);
    const tab = ui.tab === "spec" && hasSpec ? "spec" : ui.tab === "cmp" && fb.rec ? "cmp" : "sag";
    let body;
    if (tab === "cmp") {
      body = compareCard(fb.cmp, "원어민과 내 목소리");
    } else if (tab === "sag") {
      body = `<div class="pics">
        <div class="pic"><span class="tag v">원어민 ${esc(tgt)}</span>${Sagittal.render(soundParams(tgt), "native", "원어민 " + tgt)}<span><b style="color:var(--main)">${esc(tSnd ? tSnd.sagittal.tongue || "" : "")}</b></span></div>
        <div class="pic"><span class="tag c">나 ${esc(heard)}</span>${Sagittal.render(soundParams(heard), "me", "내 발음 " + heard)}<span><b style="color:var(--c)">${worst ? VERDICT[worst.verdict] : ""}</b>${heard !== tgt && soundParams(heard) && soundParams(heard).tongue ? "<br>" + esc(soundParams(heard).tongue) : ""}</span></div>
      </div>`;
    } else {
      const myPeak = spectrumOf(heard) || spectrumOf(tgt);
      body = `<div class="card" style="gap:10px;padding:12px 14px"><span class="note" style="font-size:12px">막대가 높을수록 센 소리 · 오른쪽은 날카로운 '쓰' 소리</span>
        <div><div class="kv"><span class="tag v">원어민 ${esc(tgt)}</span><span style="font-size:12px;font-weight:700">${esc(tSnd.spectrum.note)}</span></div>${bars(tSnd.spectrum.peak, "var(--main)")}</div>
        <div><div class="kv"><span class="tag c">나 ${esc(heard)}</span><span style="font-size:12px;font-weight:700">${heard === tgt ? "원어민과 비슷해요" : esc((C.sounds[heard] && C.sounds[heard].spectrum && C.sounds[heard].spectrum.note) || "모양이 달라요")}</span></div>${bars(myPeak, "var(--c)")}</div>
        <div class="kv" style="font-size:12px"><span class="mut">← 낮은 소리</span><span class="mut">높은 '쓰' 소리 →</span></div></div>`;
    }
    const stickers = (isSent ? focus : fb.items).slice(0, 8).map(x => `<div class="stk ${x.verdict}">${esc(x.phoneme)}<span>${x.verdict === "substitution" ? esc(x.heard) + "로 들림" : VERDICT[x.verdict]}</span></div>`).join("");
    const sp = focus.find(x => x.special && x.special.ms);
    const spNote = sp ? `<div class="note center" style="font-size:12px">${sp.phoneme === "ɾ" ? "미국식 t" : "어두운 l"} 소리 길이 ${sp.special.ms}ms (같은 단어 다른 소리의 ${sp.special.ratio}배) · ${sp.phoneme === "ɾ" ? "45ms 이하로 짧게 튕기면 통과" : "55ms 이상 끌어 주면 통과"}</div>` : "";
    const lines = spNote + (fbs.length ? fbs.map(f => `<div><div class="fbline">${esc(f.diagnosis)}</div><div class="note center">${esc(f.fix)}</div></div>`).join("")
      : `<div class="fbline" style="color:var(--main)">${fb.verdict === "pass" ? "원어민 소리에 가까워요!" : "1위 후보는 맞아요. 조금 더 또렷하게 해볼까요?"}</div>`);
    const pair = tSnd ? tSnd.minimalPairs[0] : null;
    return `<div class="screen">
      <div class="bar"><button class="icon-btn" data-act="backLearn" aria-label="연습으로 돌아가기">${ICON.close}</button><span class="mut" style="font-size:13px">${isSent ? "문장 피드백" : "소리 피드백"}</span></div>
      ${head}
      <div class="seg" role="tablist"><button class="${tab === "sag" ? "on" : ""}" data-act="tab" data-tab="sag">단면 그림</button><button class="${tab === "cmp" ? "on" : ""}" data-act="tab" data-tab="cmp" ${fb.rec ? "" : "disabled"}>목소리 비교</button><button class="${tab === "spec" ? "on" : ""}" data-act="tab" data-tab="spec" ${hasSpec ? "" : "disabled"}>소리 모양</button></div>
      ${body}
      <div class="stickers">${stickers}</div>
      ${lines}
      <div class="grow"></div>
      <div class="row">${fb.rec ? `<button class="chip" data-act="playMine">내 소리</button><button class="chip" data-act="playBoth">이어 듣기</button>` : ""}<button class="chip" data-act="say" data-text="${esc(fbText())}">원어민</button>${pair ? `<button class="chip en" data-act="sayPair" data-a="${esc(pair.target)}" data-b="${esc(pair.contrast)}">${esc(pair.target)}·${esc(pair.contrast)}</button>` : ""}</div>
      ${low ? `<div class="card" style="gap:6px;padding:12px 14px;border-color:var(--c);background:var(--c-bg)"><b style="color:var(--c)">${fb.mainScore}점, 60점 미만이에요. 다시 훈련해요!</b><span class="note">원어민 소리를 한 번 더 듣고, 위 그림처럼 입 모양을 잡은 뒤 말해 보세요.${fb.step === "words" && !flow.redoList ? " 넘어가도 이 단어는 끝에 한 번 더 나와요." : ""}</span></div>
      <button class="btn" data-act="retrain">${ICON.play} 원어민 듣고 다시 훈련하기</button>
      <button class="btn ghost" data-act="fbNext">${fb.step === "words" && !flow.redoList ? "나중에 다시 하고 넘어가기" : "그래도 넘어가기"}</button>`
      : `<div class="row"><button class="btn ghost" data-act="retry">다시 해볼래요</button><button class="btn" data-act="fbNext">다음</button></div>`}
    </div>`;
  }

  // ---------- 오늘 완료 ----------
  function vDone() {
    const n = flow ? flow.day : Store.completedCount(), day = dayData(n), t = todayD();
    const p = pct(), prev = Math.round(100 * (Store.completedCount() - 1) / CFG.totalDays);
    const EN_WD = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
    const md = String(t.getMonth() + 1).padStart(2, "0") + "." + String(t.getDate()).padStart(2, "0");
    return `<div class="screen done">
      <div class="bar" style="justify-content:space-between"><a class="icon-btn" href="#home" aria-label="닫기">${ICON.close}</a><span class="mut" style="font-size:14px">${fmtLong(t)}</span><span style="width:44px"></span></div>
      <div style="height:220px;display:flex;align-items:center;justify-content:center"><div class="ticket" role="img" aria-label="하루 패스 티켓, DAY ${n}, PASSED 도장">
        <svg width="300" height="170" viewBox="0 0 300 170" aria-hidden="true"><path d="M14 4h272a10 10 0 0 1 10 10v50a18 18 0 0 0 0 36v56a10 10 0 0 1-10 10H14a10 10 0 0 1-10-10V100a18 18 0 0 0 0-36V14A10 10 0 0 1 14 4z" fill="#fff" stroke="#173F44" stroke-width="3"/><line x1="214" y1="12" x2="214" y2="158" stroke="#173F44" stroke-width="2" stroke-dasharray="5 5"/><rect x="22" y="22" width="86" height="22" rx="11" fill="#127A74"/><text x="65" y="38" text-anchor="middle" font-family="Nunito,sans-serif" font-size="12" font-weight="900" fill="#FFFFFF" letter-spacing="1">DAILY PASS</text><text x="24" y="86" font-family="Nunito,sans-serif" font-size="38" font-weight="900" fill="#173F44">${md}</text><text x="24" y="110" font-family="Nunito,sans-serif" font-size="14" font-weight="800" fill="#5A6B6D">${EN_WD[t.getDay()]} · DAY ${n}</text><text x="24" y="142" font-family="Nunito,sans-serif" font-size="${day.sentence.text.length <= 24 ? 12 : day.sentence.text.length <= 32 ? 10 : 8.5}" font-weight="700" fill="#173F44">${esc(day.sentence.text)}</text></svg>
        <div class="passed"><div>PASSED</div></div></div></div>
      <h1 style="font-size:30px;text-align:center">오늘의 패스 획득!</h1>
      <span class="mut center" style="font-size:15px">${streak() > 1 ? `${streak()}일 연속으로 패스를 모았어요` : "첫 패스를 모았어요"}</span>
      ${day.dayType === "check" ? checkCard(n) : ""}
      ${weeklyFor(n) && !dsRead(n).week ? weekCard(weeklyFor(n), "done") : ""}
      <div class="card" style="gap:10px">
        <div class="sent sm">${sentenceHTML(day.sentence)}</div>
        <div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap"><span class="tag c">${esc(nm("자음", day.consonant))}</span><span class="tag v">${esc(nm("모음", day.vowel))}</span><span class="tag l">${day.answerType ? "답변 " + esc(day.answerNote) : day.tone ? "억양 " + esc(day.toneNote) : "연음 " + esc(linkLabel(day))}</span></div>
        <div class="kv"><span>전체 진도</span><span class="en" style="font-weight:900">${Math.max(0, prev)}% → ${p}%</span></div>
        <div class="prog"><i style="width:${p}%"></i></div>
      </div>
      <div class="grow"></div>
      ${dayData(n + 1) ? `<button class="btn" data-act="say" data-text="${esc(dayData(n + 1).sentence.text)}">${ICON.play} 내일 문장 미리 듣기</button>` : ""}
      <a class="btn ghost" href="#home">홈으로</a>
    </div>`;
  }

  function checkCard(n) {
    const r = checkResult(n);
    if (r.mock) {
      const col = r.passed ? "var(--main)" : "var(--c)";
      const chip = q => { const x = r.info[q.no], ok = x && x.seconds >= r.rule.minSeconds;
        return `<span class="stk ${ok ? "pass" : x ? "unstable" : ""}" style="min-width:40px">${q.no}<span>${x ? x.seconds + "초" : "-"}</span></span>`; };
      return `<div class="card" style="gap:10px;border-color:${col}">
      <div class="kv"><b style="font-size:16px">${r.rule.final ? "최종 점검 결과" : "모의고사 결과"}</b><b class="en" style="font-size:18px;color:${col}">${r.done.length} / ${r.qs.length}</b></div>
      <div class="stickers">${r.qs.map(chip).join("")}</div>
      <div class="fbline" style="font-size:15px;color:${col}">${r.passed ? `${r.qs.length}문항을 모두 ${r.rule.minSeconds}초 이상 답했어요!` : r.done.length < r.qs.length ? `아직 ${r.qs.length - r.done.length}문항이 남았어요.` : `${r.rule.minSeconds}초가 안 된 문항이 ${r.qs.length - r.long.length}개예요.`}</div>
      <span class="note" style="font-size:12px">${esc(r.rule.rule)}. 평균 ${r.avg}초. 말하기 단계를 다시 하면 더 긴 답으로 바뀌어요.</span>
    </div>`;
    }
    if (r.tone) {
      const chip = k => { const x = r.info[k], ok = x && x.tone >= r.rule.passTone && x.range >= r.rule.passRange;
        return `<span class="stk ${ok ? "pass" : x ? "unstable" : ""}" style="min-width:64px">${esc(toneLab(k))}<span>${x ? x.tone + "%" : "-"}</span></span>`; };
      const low = r.all.filter(k => !(r.info[k] && r.info[k].tone >= r.rule.passTone));
      const col = r.passed ? "var(--main)" : "var(--c)";
      return `<div class="card" style="gap:10px;border-color:${col}">
      <div class="kv"><b style="font-size:16px">${r.rule.stage}단계 억양 점검 결과</b><b class="en" style="font-size:16px;color:${col}">억양 ${r.avgTone}% · 폭 ${r.avgRange}%</b></div>
      <div class="stickers">${r.all.map(chip).join("")}</div>
      <div class="fbline" style="font-size:15px;color:${col}">${r.passed ? `${r.rule.stage}단계 통과! ${r.rule.stage + 1}단계로 넘어갈 준비가 됐어요.` : r.done.length < r.all.length ? `아직 ${r.all.length - r.done.length}개 규칙 문장이 남았어요.`
        : [r.avgTone < r.rule.passTone ? `힘줄 단어·끝 방향이 ${r.rule.passTone - r.avgTone}%p 더 필요해요` : "", r.avgRange < r.rule.passRange ? `음높이 폭이 ${r.rule.passRange - r.avgRange}%p 더 필요해요` : ""].filter(Boolean).join(", ") + "."}</div>
      <span class="note" style="font-size:12px">${esc(r.rule.rule)}. ${low.length ? `${r.rule.passTone}% 아래 규칙: ${low.map(toneLab).join(", ")}. ` : ""}오늘의 문장 단계를 다시 하면 더 좋은 기록으로 바뀌어요${r.passed ? "" : ". 다음 날 진도는 그대로 이어가요"}.</span>
    </div>`;
    }
    if (r.linking) {
      const name = k => (C.linkingTypes[k] || { label: k === "V+V" ? "모음+모음" : k }).label;
      const chip = k => { const x = r.info[k], ok = x && x.score >= r.need;
        return `<span class="stk ${ok ? "pass" : x ? "unstable" : ""}" style="min-width:64px">${esc(name(k))}<span>${x ? x.score : "-"}</span></span>`; };
      const low = r.all.filter(k => !(r.info[k] && r.info[k].score >= r.need));
      return `<div class="card" style="gap:10px;border-color:${r.passed ? "var(--main)" : "var(--c)"}">
      <div class="kv"><b style="font-size:16px">${r.rule.stage}단계 연음 점검 결과</b><b class="en" style="font-size:20px;color:${r.passed ? "var(--main)" : "var(--c)"}">평균 ${r.avg}</b></div>
      <div class="stickers">${r.all.map(chip).join("")}</div>
      <div class="fbline" style="font-size:15px;color:${r.passed ? "var(--main)" : "var(--c)"}">${r.passed ? `${r.rule.stage}단계 통과! ${r.rule.stage + 1}단계로 넘어갈 준비가 됐어요.` : r.done.length < r.all.length ? `아직 ${r.all.length - r.done.length}개 규칙 문장이 남았어요.` : `평균이 ${r.need}점이 되려면 ${r.need - r.avg}점이 더 필요해요.`}</div>
      <span class="note" style="font-size:12px">${esc(r.rule.rule)}. ${low.length ? `${r.need}점 아래 규칙: ${low.map(name).join(", ")}. ` : ""}오늘의 문장 단계를 다시 하면 더 좋은 점수로 바뀌어요${r.passed ? "" : ". 다음 날 진도는 그대로 이어가요"}.</span>
    </div>`;
    }
    const chip = m => { const x = r.info[m]; const ok = x && x.stable;
      return `<button class="stk ${ok ? "pass" : x ? "unstable" : ""}" style="min-width:44px;border:0;font:inherit;cursor:pointer" data-act="practice" data-s="${esc(m)}" aria-label="${esc(m)} 연습하기">${esc(m)}<span>${x ? x.score : "-"}</span></button>`; };
    const weakOnes = r.all.filter(m => !(r.info[m] && r.info[m].stable));
    return `<div class="card" style="gap:10px;border-color:${r.passed ? "var(--main)" : "var(--c)"}">
      <div class="kv"><b style="font-size:16px">${r.rule ? r.rule.stage : 1}단계 점검 결과</b><b class="en" style="font-size:20px;color:${r.passed ? "var(--main)" : "var(--c)"}">${r.stable.length} / ${r.all.length}</b></div>
      <div class="stickers">${r.all.map(chip).join("")}</div>
      <div class="fbline" style="font-size:15px;color:${r.passed ? "var(--main)" : "var(--c)"}">${r.passed ? `${r.rule ? r.rule.stage : 1}단계 통과! ${(r.rule ? r.rule.stage : 1) + 1}단계로 넘어갈 준비가 됐어요.` : `통과까지 '안정' ${r.need - r.stable.length}개가 더 필요해요.`}</div>
      <span class="note" style="font-size:12px">${esc(r.rule ? r.rule.rule : "")} · '안정' = 통과 판정 + ${STABLE_AT}점 이상. 소리를 누르면 바로 그 소리 단어 연습을 할 수 있어요${r.passed ? "" : ". 다음 날 진도는 그대로 이어가요"}.</span>
      ${weakOnes.length ? `<button class="btn ghost" data-act="practice" data-s="${esc(weakOnes[0])}">${esc(weakOnes[0])}부터 연습하기 (안정 아닌 소리 ${weakOnes.length}개)</button>` : ""}
    </div>`;
  }

  // ---------- 일정 ----------
  function vSchedule() {
    const p = pct(), t = todayD(), cur = Math.min(24, Math.ceil((Store.completedCount() + 1) / 5));
    const stageDates = st => [plannedDate((st.weeks[0] - 1) * 5 + 1), plannedDate(st.weeks[1] * 5)];
    const road = CFG.stages.map((st, i) => {
      const on = cur >= st.weeks[0] && cur <= st.weeks[1], [a, b] = stageDates(st), last = i === CFG.stages.length - 1;
      const wkDone = Math.max(0, Math.min(st.weeks[1] - st.weeks[0] + 1, Math.floor(Store.completedCount() / 5) - st.weeks[0] + 1));
      const total = st.weeks[1] - st.weeks[0] + 1;
      return `<div class="r"><div class="rail"><span class="pt ${on ? "on" : st.badge ? "goal" : ""}"></span>${last ? "" : '<span class="ln"></span>'}</div>
        <div class="body ${on ? "on" : ""}"><div class="kv"><span style="font-size:15px;font-weight:${on ? 700 : 400}">${st.no} · ${st.name}</span>${on ? '<span style="font-size:12px;font-weight:800;color:var(--main)">진행 중</span>' : st.badge ? `<span class="pill dark" style="padding:2px 9px;font-size:12px">${st.badge}</span>` : `<span class="mut" style="font-size:12px">${st.weeks[0]}~${st.weeks[1]}주</span>`}</div>
        <span class="mut" style="font-size:12px">${a.getMonth() + 1}/${a.getDate()} ~ ${b.getMonth() + 1}/${b.getDate()} · ${st.weeks[0]}~${st.weeks[1]}주</span>
        ${on ? `<div style="display:flex;align-items:center;gap:8px;margin-top:4px"><div class="prog" style="flex:1;height:6px;background:#fff"><i style="width:${100 * wkDone / total}%"></i></div><span style="font-size:12px;font-weight:800">${wkDone}/${total}주</span></div>` : ""}</div></div>`;
    }).join("");
    const dash = (2 * Math.PI * 38) * p / 100;
    const od = overdue(), e = endDate();
    return `<div class="screen">
      <div class="top"><h1>전체 일정</h1><div class="bar" style="gap:8px"><span class="pill dark">OPIc까지 D-${Math.max(0, daysBetween(t, e))}</span>${who()}</div></div>
      <div class="seg"><button class="on">24주 로드맵</button><button data-act="goto" data-to="calendar">이번 달 달력</button></div>
      <div class="card"><div style="display:flex;align-items:center;gap:16px">
        <svg width="96" height="96" viewBox="0 0 96 96" role="img" aria-label="전체 진도율 ${p}%"><circle cx="48" cy="48" r="38" fill="none" stroke="#EEE7DA" stroke-width="12"/><circle cx="48" cy="48" r="38" fill="none" stroke="#127A74" stroke-width="12" stroke-linecap="round" stroke-dasharray="${Math.max(0.1, dash)} 239" transform="rotate(-90 48 48)"/><text x="48" y="55" text-anchor="middle" font-family="Nunito,sans-serif" font-size="24" font-weight="900" fill="#173F44">${p}%</text></svg>
        <div style="display:flex;flex-direction:column;gap:3px"><span class="mut" style="font-size:13px">전체 진도율</span><span style="font-size:19px;font-weight:700">120일 중 ${Store.completedCount()}일 완료</span>
        <span class="mut" style="font-size:13px">${od ? `계획보다 <b style="color:var(--c)">${od}일 밀림</b>` : "계획대로 가고 있어요"}</span><span class="mut" style="font-size:13px">끝나는 날 ${e.getFullYear()}년 ${fmtMD(e)}</span></div></div></div>
      <div class="card road" style="gap:2px;padding:14px 16px 10px"><div class="kv" style="margin-bottom:8px"><span style="font-size:15px;font-weight:700">24주 로드맵</span><span class="mut" style="font-size:12px">지금 ${cur}주차</span></div>${road}</div>
    </div>${tabs("schedule")}`;
  }

  function vCalendar() {
    const t = todayD(); if (!ui.month) ui.month = new Date(t.getFullYear(), t.getMonth(), 1);
    const m = ui.month, first = new Date(m.getFullYear(), m.getMonth(), 1), last = new Date(m.getFullYear(), m.getMonth() + 1, 0);
    const done = {}; doneDates().forEach(x => { done[x.date] = x.n; });
    // 예정: 남은 Day를 오늘부터 평일에 차례로 배치
    const plan = {}; let n = Store.nextDay(CFG.totalDays), d = new Date(t);
    while (n && n <= CFG.totalDays && d <= last) { if (isWeekday(d) && !done[iso(d)]) { plan[iso(d)] = n; n++; } d = addDays(d, 1); }
    const cells = [];
    for (let i = 0; i < first.getDay(); i++) cells.push('<div class="c out"></div>');
    for (let day = 1; day <= last.getDate(); day++) {
      const dt = new Date(m.getFullYear(), m.getMonth(), day), k = iso(dt);
      const cls = ["c", isWeekday(dt) ? "" : "wk", k === iso(t) ? "today" : "", done[k] ? "stamped" : ""].join(" ");
      let inner = `<span>${day}</span>`;
      if (done[k]) inner += ICON.ticket(22, 17, true);
      else if (plan[k]) { const dd = dayData(plan[k]); inner += `<small style="color:var(--c)">${dd ? esc(lab(dd.consonant).split("·")[0]) : "D" + plan[k]}</small>`; }
      const pn = done[k] || plan[k];
      cells.push(pn && dayData(pn) ? `<button type="button" class="${cls} tap" data-act="dayPeek" data-n="${pn}" aria-label="${dt.getMonth() + 1}월 ${day}일 Day ${pn} 미리보기">${inner}</button>` : `<div class="${cls}">${inner}</div>`);
    }
    const od = overdue();
    return `<div class="screen">
      <div class="top"><h1>전체 일정</h1><div class="bar" style="gap:8px">${od ? `<span class="pill warn">${od}일 밀림</span>` : ""}${who()}</div></div>
      <div class="seg"><button data-act="goto" data-to="schedule">24주 로드맵</button><button class="on">이번 달 달력</button></div>
      <div class="card" style="gap:10px">
        <div class="kv"><button class="icon-btn" data-act="month" data-d="-1" aria-label="이전 달">‹</button><b style="font-size:17px">${m.getFullYear()}년 ${m.getMonth() + 1}월</b><button class="icon-btn" data-act="month" data-d="1" aria-label="다음 달">›</button></div>
        <div class="cal">${WD.map(w => `<div class="h">${w}</div>`).join("")}${cells.join("")}</div>
        <div class="legend"><span>${ICON.ticket(16, 13, true)} 도장 받은 날</span><span><b style="color:var(--main)">□</b> 오늘</span><span><b style="color:var(--c)">s</b> 예정 소리</span></div>
      </div>
      <p class="note">날짜를 누르면 그날 공부할 내용을 미리 볼 수 있어요. 오늘 할 Day는 날짜가 아니라 다음 미완료 Day예요. 하루 빠지면 예정이 하루씩 뒤로 밀려요. 계획 날짜는 시작일 ${esc(L().startDate)} 기준이에요.</p>
    </div>${tabs("schedule")}${ui.dayPeek ? dayPeekHTML(ui.dayPeek) : ""}`;
  }

  // ---------- 날짜 미리보기 카드 ----------
  function dayPeekHTML(n) {
    const day = dayData(n); if (!day) return "";
    const st = L().days[n] || {}, done = !!st.completedAt, mr = mockRule(n), cr = !mr && stageCheckRule(n);
    const typeLab = day.dayType ? C.meta.dayTypeLabels[day.dayType] : "";
    const say = (t, label) => `<button class="chip" style="flex:none;min-height:36px;padding:0 10px" data-act="say" data-text="${esc(t)}" aria-label="${esc(label || "원어민 듣기")}"><span style="color:var(--c)">${ICON.play}</span></button>`;
    // 오늘의 포인트
    const pts = [];
    const cons = C.sounds[day.consonant];
    if (cons && cons.mode === "auto") { const g = members(day.consonant); pts.push(["약점 소리", `${g.map(esc).join(", ")} <span class="mut" style="font-size:12px">· 지금 기록 기준이라 그날 기록에 따라 바뀔 수 있어요</span>`]); }
    else if (day.consonant) pts.push(["자음", esc(lab(day.consonant))]);
    if (day.vowel) { const vs = C.sounds[day.vowel]; pts.push(["모음", vs && vs.mode === "auto" ? `${members(day.vowel).map(esc).join(", ")} <span class="mut" style="font-size:12px">· 기록에 따라 바뀔 수 있어요</span>` : esc(lab(day.vowel))]); }
    if (day.tone) pts.push(["억양", esc(toneLab(day.tone))]);
    else if (day.linking) pts.push(["연음", esc(linkLabel(day))]);
    const at = day.answerType && ansType(day.answerType);
    if (at) pts.push(["답변 유형", `${esc(at.label)}${at.how ? ` <span class="mut" style="font-size:12px">· ${esc(at.how)}</span>` : ""}`]);
    const ptHTML = pts.map(([k, v]) => `<div style="display:flex;gap:10px;font-size:14px;line-height:1.45"><b style="flex:none;min-width:64px;color:var(--mut);font-weight:700">${k}</b><span style="min-width:0">${v}</span></div>`).join("");
    // 연습 문장
    let body = "";
    if (mr) {
      const types = [...new Set(mr.questions.map(q => (ansType(q.type) || {}).label || q.type))];
      body = `<div class="card" style="gap:8px;padding:14px"><b>실전처럼 보는 모의고사</b>
        <span style="font-size:14px">${mr.total || mr.questions.length}문항 · 약 ${mr.minutes || 40}분 · 문항마다 ${mr.minSeconds || 60}초 이상</span>
        <div style="display:flex;gap:6px;flex-wrap:wrap">${types.map(t => `<span class="tag l">${esc(t)}</span>`).join("")}</div>
        <span class="mut" style="font-size:12px">실전 느낌을 위해 질문은 그날 처음 보게 했어요.</span></div>`;
    } else {
      const list = cr ? linkCheckSents(n) : daySentences(n);
      body = `<div style="display:flex;flex-direction:column;gap:8px"><b style="font-size:15px">연습 문장 ${list.length}개</b><span class="mut" style="font-size:12px;margin-top:-4px">카드를 누르면 상세 페이지에서 원어민 듣기·녹음·점수·원어민 비교를 할 수 있어요</span>${list.map((x, i) => {
        const tr = x.s.translation || "";
        const roleLab = x.role === "weak" ? "약점 소리 문장 · 지금 기록 기준" : x.role === "review" ? `복습 · ${esc(x.note || "")}` : ROLE[x.role] || "";
        const b = sentBest(x.s.text);
        return `<button type="button" class="card" style="gap:6px;padding:12px 14px;border-radius:16px;text-align:left;font:inherit;color:inherit;cursor:pointer;width:100%" data-act="peekRec" data-n="${n}" data-i="${i}" aria-label="${i + 1}번 문장 상세 보기"><div class="kv"><span class="tag ${x.role === "weak" ? "c" : x.role === "review" ? "v" : "l"}">${roleLab}</span><span style="display:flex;gap:6px;align-items:center">${b != null ? `<span class="tag ${b >= WEAK_SENT ? "v" : "c"}">최고 ${b}점</span>` : `<span class="mut" style="font-size:12px">안 함</span>`}<span style="color:var(--mut);font-size:18px;font-weight:800">›</span></span></div>
          <div class="en" style="font-size:16px;font-weight:700;line-height:1.4">${esc(x.s.text)}</div>${tr ? `<span class="mut" style="font-size:13px">${esc(tr)}</span>` : ""}</button>`;
      }).join("")}</div>`;
    }
    // 말하기 질문
    const sp = !mr && day.speaking;
    const spHTML = sp ? `<div class="card" style="gap:6px;padding:14px"><b style="font-size:15px">말하기 질문</b>
      <div class="kv"><span class="en" style="font-size:15px;font-weight:700">${esc(sp.prompt)}</span>${say(sp.prompt, "질문 듣기")}</div>
      <span class="mut" style="font-size:13px">${esc(sp.promptKo || "")}</span>
      ${sp.sample ? (ui.peekSample ? `<div style="background:var(--bg);border-radius:12px;padding:10px 12px;font-size:14px;line-height:1.5"><span class="en">${esc(sp.sample)}</span></div><button class="chip" data-act="peekSample">모범 답변 접기</button>` : `<button class="chip" data-act="peekSample">모범 답변 펼쳐 보기</button>`) : ""}</div>` : "";
    // 끝낸 날
    let doneHTML = "";
    if (done) {
      const att = (L().attempts || []).filter(a => a.day === n && a.score != null && a.type === "sentence");
      const best = att.length ? Math.max(...att.map(a => a.score)) : null;
      const avg = att.length ? Math.round(att.reduce((a, b) => a + b.score, 0) / att.length) : null;
      const mg = st.mockGrade;
      doneHTML = `<div class="card" style="gap:6px;padding:14px;background:var(--v-bg);border-color:transparent"><b>${esc(st.completedAt)}에 도장 받았어요</b>
        <span style="font-size:14px">${mg ? `예상 등급 ${esc(mg.level)} · 종합 ${mg.score}점` : best != null ? `문장 점수 최고 ${best}점 · 평균 ${avg}점` : "저장된 문장 점수가 없어요"}</span></div>
        <button class="btn ghost" data-act="peekRedo" data-n="${n}">이 Day 다시 연습하기</button>`;
    }
    return `<div class="sheet-bg" data-act="peekClose"></div>
      <div class="sheet" role="dialog" aria-modal="true" aria-label="Day ${n} 미리보기">
        <div class="kv"><div style="display:flex;flex-direction:column;gap:2px"><span class="mut en" style="font-size:12px;font-weight:800">DAY ${n}${typeLab ? ` · ${esc(typeLab)}` : ""}</span><b style="font-size:19px">${esc(day.topic)}</b></div>
          <button class="icon-btn" data-act="peekClose" aria-label="닫기">✕</button></div>
        ${pts.length ? `<div class="card" style="gap:8px;padding:14px"><b style="font-size:15px">오늘의 포인트</b>${ptHTML}</div>` : ""}
        ${body}${spHTML}${doneHTML}
        <p class="note" style="margin:0">미리보기에서 녹음한 점수는 진도에 영향을 주지 않아요. 도장은 순서대로 그날 공부할 때 받아요.</p>
      </div>`;
  }


  // ---------- 문장별 최고 점수 · 약한 문장 ----------
  const WEAK_SENT = 80;
  function sentKey(t) { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
  function sentBest(text) { const v = (Store.dayState(120).sentBest || {})[sentKey(text)]; return v ? v[0] : null; }
  function saveSentBest(e, score) {
    const all = Object.assign({}, Store.dayState(120).sentBest || {}), k = sentKey(e.s.text), prev = all[k];
    if (!prev || score >= prev[0]) { all[k] = [score, e.day || flow.day || 0]; Store.setDayInfo(120, "sentBest", all); }
  }
  // 80점 미만 문장(Day 문장 + AL 문장)을 낮은 점수부터 모아요
  function weakSents() {
    const out = [], sb = Store.dayState(120).sentBest || {}, ab = alBest();
    if (Object.keys(sb).length) {
      const idx = {}; sentPool().forEach(e => { const k = sentKey(e.s.text); if (!idx[k]) idx[k] = e; });
      Object.entries(sb).forEach(([k, v]) => { const e = idx[k]; if (e && v[0] < WEAK_SENT) out.push({ s: e.s, day: e.day, role: "low", targets: dayTargets(e.day), note: v[0] + "점", sc: v[0] }); });
    }
    if (ALP()) ALP().items.forEach(x => { const b = ab[x.id]; if (b != null && b < WEAK_SENT) out.push({ s: x, day: 120, role: "al", targets: [], note: x.skill, sc: b }); });
    return out.sort((a, b) => a.sc - b.sc).slice(0, 20);
  }
  function weakSentCard(inAl) {
    const list = weakSents();
    const body = list.length ? `<div class="row"><button class="btn" style="flex:1" data-act="weakGo" data-back="${inAl ? "al" : "practice"}">${list.length}문장 다시 연습</button><button class="chip" style="flex:none" data-act="weakOpen">${ui.weakOpen ? "목록 닫기" : "문장 목록"}</button></div>
      ${ui.weakOpen ? `<div class="list">${list.map(x => `<div class="it"><span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px"><span class="en" style="font-size:14px">${esc(x.s.text)}</span><span class="mut" style="font-size:12px">${x.role === "al" ? "AL · " + esc(alTopic(x.s.topic).label) : "Day " + x.day}</span></span><span class="tag c" style="flex:none">${x.sc}점</span></div>`).join("")}</div>` : ""}`
      : `<p class="note" style="margin:0">문장 점수가 ${WEAK_SENT}점보다 낮으면 여기에 모여요. 아직 없어요.</p>`;
    return `<div class="card" style="gap:8px"><div class="kv"><b>약한 문장 모아 연습</b><span class="mut" style="font-size:12px">${WEAK_SENT}점 미만 · 낮은 점수부터</span></div>${body}</div>`;
  }
  // 상세 페이지: 녹음 결과를 같은 화면에 보여줘요
  function freeResult(r) {
    const low = r.mainScore < RETRAIN_BELOW, sc = r.score;
    const grid = sc.toneFocus ? [["억양", sc.intonation], ["리듬", sc.prosody], ["유창성", sc.fluency], ["정확도", sc.accuracy]]
      : sc.linkFocus ? [["연음", sc.linking], ["억양", sc.prosody], ["유창성", sc.fluency], ["정확도", sc.accuracy]]
      : [["정확도", sc.accuracy], ["연음", sc.linking], ["억양", sc.prosody], ["유창성", sc.fluency]];
    const fbs = r.errors.slice(0, 2).map(k => C.feedback[k] || TONE_FB[k]).filter(Boolean);
    const bad = r.items.filter(x => x.target && x.verdict !== "pass").slice(0, 6);
    return `<div class="card" style="gap:10px;padding:14px;border-color:${low ? "var(--c)" : "var(--main)"}">
      <div style="display:flex;align-items:center;gap:12px"><div style="flex:1;min-width:0"><span class="mut" style="font-size:12px">내 녹음 결과 · 틀린 곳 표시</span><div class="sent" style="font-size:18px">${sentenceHTML(curSent().s, r.links, r.tone)}</div></div>
        <div class="stamp ${low ? "substitution" : r.verdict}"><b>${r.mainScore}</b><span>${low ? "재훈련" : r.verdict === "pass" ? "통과!" : "한 번 더!"}</span></div></div>
      <div class="scorebox card" style="padding:10px;flex-direction:row;display:grid">${grid.map(([l, v]) => `<div>${l}<b>${Math.round(v)}</b></div>`).join("")}</div>
      ${sc.toneFocus ? toneSummary(r) : ""}${r.links && r.links.length ? linkSummary(r.links) : ""}${nativeLinkHTML(r)}
      ${bad.length ? `<div class="stickers" style="margin:0">${bad.map(x => `<div class="stk ${x.verdict}">${esc(x.phoneme)}<span>${x.verdict === "substitution" ? esc(x.heard) + "로 들림" : VERDICT[x.verdict]}</span></div>`).join("")}</div>` : ""}
      ${fbs.map(f => `<div><div class="fbline" style="font-size:15px">${esc(f.diagnosis)}</div><div class="note center">${esc(f.fix)}</div></div>`).join("")}
      ${r.rec ? compareCard(r.cmp, "원어민과 내 목소리") : ""}
      <div class="row" style="flex-wrap:wrap">${r.rec ? `<button class="chip" style="white-space:nowrap" data-act="playMine">내 소리</button><button class="chip" style="white-space:nowrap" data-act="playBoth">이어 듣기</button>` : ""}<button class="chip" style="white-space:nowrap" data-act="say" data-text="${esc(curSent().s.text)}">원어민</button><button class="chip" style="white-space:nowrap" data-act="freeDetail">단면 그림</button></div>
    </div>`;
  }
  function freeBottom(k, N, koHide) {
    const r = flow.res && flow.res[k];
    return `<div style="flex:none;display:flex;flex-direction:column;align-items:center;gap:8px">${micBlock(r ? "다시 녹음하기" : koHide ? "한국어 보고 영어로 말하기" : "눌러서 문장 전체를 말해보기")}</div>
      <div class="row" style="align-items:center;flex:none">
        <button class="btn ghost" style="flex:1" data-act="freeNav" data-d="-1" ${k === 0 ? "disabled" : ""}>◀ 이전</button>
        <span class="en" style="flex:none;font-weight:800;min-width:64px;text-align:center">${k + 1} / ${N}</span>
        <button class="btn ${r ? "" : "ghost"}" style="flex:1" data-act="freeNav" data-d="1">${k < N - 1 ? "다음 ▶" : "끝내기"}</button></div>
      <p class="note center" style="margin:0;font-size:12px">옆으로 밀어도 넘어가요</p>`;
  }
  function freeNav(d) {
    if (!flow || !flow.free || ui.recording || ui.busy || ui.shadowing) return;
    const k = (flow.k || 0) + d;
    if (k < 0) return;
    if (k >= flow.sents.length) { fb = null; nextStep(); return; }
    flow.k = k; ui = {}; fb = flow.res && flow.res[k] || null; render(); window.scrollTo(0, 0);
  }
  function startFree(sents, from, title, back, peekN) {
    const k = Math.max(0, Math.min(from || 0, sents.length - 1));
    flow = { al: true, free: true, back, peekN, alTitle: title, day: sents[k].day || 120, si: 2, step: 0, i: 0, k, k0: k, scored: {}, sents };
    ui = {}; go("learn");
  }

  // ---------- OPIc AL 코너 ----------
  const ALP = () => C.alPractice || null;
  const alTopic = k => (ALP().topics.find(t => t.key === k) || { label: k });
  const alSkill = k => ALP().skills[k] || { label: k, how: "", frames: [] };
  let alTab = "topic";
  try { alTab = localStorage.getItem("nativelab.alTab") || "topic"; } catch (e) {}
  function alBest() { return Store.dayState(120).alBest || {}; }
  // AL 문단 훈련 (alPractice.paragraphs)
  const alpList = () => (ALP() && ALP().paragraphs) || [];
  const alpById = id => alpList().find(p => p.id === id);
  const ALP_TYPE = { describe: "묘사", routine: "루틴", past: "과거 경험", compare: "과거·현재 비교", opinion: "의견", issue: "사회 이슈", hypo: "가정", roleask: "롤플 질문", rolesolve: "롤플 해결" };
  function alpBest() { return Store.dayState(120).alpBest || {}; }
  function startAlp(id) { if (!alpById(id)) return; flow = { alp: id, day: 120, si: 2, step: 0, i: 0 }; ui = {}; go("learn"); }
  function vAlp() {
    const p = alpById(flow.alp), t = alTopic(p.topic);
    return vPara({ day: 120, topic: "AL · " + t.label, paragraph: p, speaking: { prompt: p.q, promptKo: p.ko } }, { alp: p });
  }
  function alpRow(p, best) {
    const b = (best[p.id] || {}).best;
    return `<button class="it" style="width:100%;text-align:left;background:none;border:0;font:inherit;cursor:pointer;padding:8px 0" data-act="alpGo" data-id="${esc(p.id)}">
      <span style="flex:1;display:flex;flex-direction:column;gap:2px"><span style="font-size:14px">${esc(p.ko)}</span><span class="mut" style="font-size:12px">${esc(ALP_TYPE[p.type] || p.type)} · ${p.words}단어 · ${p.targetSeconds}초</span></span>
      <span class="tag ${!b ? "" : b.wc != null && b.wc >= p.words * 0.85 ? "v" : "c"}" style="flex:none">${!b ? "안 함" : b.wc != null ? b.wc + "단어" : b.sec + "초"}</span></button>`;
  }
  function vAlpTab(A) {
    const best = alpBest(), all = alpList(), done = all.filter(p => best[p.id]).length;
    return `<div class="tip" style="display:block;line-height:1.5"><b>2분 문단 훈련</b> 주제마다 AL 모범 문단이 2~3개 있어요. ① 쉐도잉 → ② 틀 채우기(5칸 칸별 녹음) → ③ 한 번에 이어 말하기 순서로 연습하고, 단어 수·시간·연결어·빠진 칸을 확인해요. <span class="mut">${done}/${all.length}개 해 봤어요.</span></div>` +
      Object.entries(A.groups).map(([g, gl]) => {
        const ts = A.topics.filter(t => t.group === g && all.some(p => p.topic === t.key)); if (!ts.length) return "";
        return `<h2 style="font-size:16px;margin:8px 0 0">${esc(gl)}</h2>` + ts.map(t => { const ps = all.filter(p => p.topic === t.key), dn = ps.filter(p => best[p.id]).length;
          return `<div class="card" style="gap:4px${ui.alpOpen === t.key ? ";border-color:var(--l)" : ""}" id="alp-${esc(t.key)}"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b>${esc(t.label)}</b><span class="mut" style="font-size:12px;flex:none">${dn}/${ps.length}</span></div>
            <div class="list">${ps.map(p => alpRow(p, best)).join("")}</div></div>`; }).join("");
      }).join("");
  }
  function startAl(kind, key, from) {
    const A = ALP(), items = A.items.filter(x => kind === "topic" ? x.topic === key : x.skill === key);
    const title = kind === "topic" ? alTopic(key).label : alSkill(key).label;
    flow = { al: true, alKind: kind, alKey: key, alTitle: title, day: 120, si: 2, step: 0, i: 0, k: Math.max(0, from || 0), scored: {},
      sents: items.map(x => ({ s: x, day: 120, role: "al", targets: [], note: x.skill })) };
    ui = {}; go("learn");
  }
  function alRow(x, i, kind, key, best) {
    const b = best[x.id];
    return `<button class="it" style="width:100%;text-align:left;background:none;border:0;font:inherit;cursor:pointer;padding:8px 0" data-act="alGo" data-kind="${kind}" data-key="${esc(key)}" data-i="${i}">
      <span style="flex:1;display:flex;flex-direction:column;gap:2px"><span style="font-size:14px">${esc(x.translation)}</span><span class="mut" style="font-size:12px">${x.form && ALP().forms ? esc(ALP().forms[x.form]) + " · " : ""}${esc(kind === "topic" ? alSkill(x.skill).label : alTopic(x.topic).label)}</span></span>
      <span class="tag ${b == null ? "" : b >= 80 ? "v" : "c"}" style="flex:none">${b == null ? "안 함" : b + "점"}</span></button>`;
  }
  function alGroupCard(kind, key, title, sub, extra, items, best) {
    const done = items.filter(x => best[x.id] != null), avg = done.length ? Math.round(done.reduce((a, x) => a + best[x.id], 0) / done.length) : null;
    const open = ui.alOpen === kind + ":" + key;
    return `<div class="card" style="gap:8px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b>${esc(title)}</b><span class="mut" style="font-size:12px;flex:none">${done.length}/${items.length}${avg != null ? ` · 평균 ${avg}점` : ""}</span></div>
      ${sub}${extra || ""}
      <div class="row"><button class="btn" style="flex:1" data-act="alGo" data-kind="${kind}" data-key="${esc(key)}" data-i="0">${items.length}문장 연습</button><button class="chip" style="flex:none" data-act="alOpen" data-k="${kind}:${esc(key)}">${open ? "목록 닫기" : "문장 목록"}</button></div>
      ${open ? `<div class="list">${items.map((x, i) => alRow(x, i, kind, key, best)).join("")}</div>` : ""}
    </div>`;
  }
  const ytUrl = id => "https://www.youtube.com/watch?v=" + encodeURIComponent(id);
  function vLecture(A, best) {
    const L = A.lectures, vid = n => L.videos.find(v => v.no === n);
    const vlink = v => `<a href="${ytUrl(v.id)}" target="_blank" rel="noopener" style="font-size:13px;line-height:1.45">▶ ${esc(v.title)}${v.mins ? ` <span class="mut">(${esc(v.mins)})</span>` : ""}</a>`;
    const cards = L.strategies.map((s, i) => {
      const its = A.items.filter(x => x.skill === s.skill), done = its.filter(x => best[x.id] != null).length;
      const open = ui.lecOpen === s.key;
      return `<div class="card" style="gap:8px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b>${i + 1}. ${esc(s.title)}</b><button class="chip" style="flex:none" data-act="lecOpen" data-k="${esc(s.key)}">${open ? "접기" : "펼치기"}</button></div>
        <p class="note" style="margin:0">${esc(s.why)}</p>
        ${open ? `<ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.6">${s.steps.map(x => `<li${/^[①-⑳]/.test(x) ? ' style="list-style:none;margin-left:-18px"' : ""}>${esc(x)}</li>`).join("")}</ul>
          <div class="tip" style="margin:0"><b>팁</b> ${esc(s.tip)}</div>
          <div style="display:flex;flex-direction:column;gap:4px"><span class="mut" style="font-size:12px">관련 영상</span>${s.videos.map(n => vid(n)).filter(Boolean).map(vlink).join("")}</div>` : ""}
        <div class="row" style="justify-content:flex-start;align-items:center;gap:8px">${practiceBtn(s.skill, `${alSkill(s.skill).label} 문장 연습`)}<span class="mut" style="font-size:12px">${done}/${its.length}문장</span></div>
      </div>`; }).join("");
    const all = ui.lecAll ? `<div class="list">${L.videos.map(v => { const st = L.strategies.find(s => s.key === v.strat);
      return `<div class="it" style="flex-direction:column;align-items:stretch;gap:3px;padding:8px 0">${vlink(v)}<span style="font-size:13px">${esc(v.point)}</span>${st ? `<span class="mut" style="font-size:12px">${esc(st.title)}</span>` : ""}</div>`; }).join("")}</div>` : "";
    return `<div class="tip" style="display:block;line-height:1.5">${esc(L.note)}<div class="mut" style="font-size:12px;margin-top:4px">출처: <a href="${esc(L.source.url)}" target="_blank" rel="noopener">${esc(L.source.label)}</a></div></div>
      ${cards}
      <div class="card" style="gap:8px"><div style="display:flex;justify-content:space-between;align-items:center"><b>영상 목록 ${L.videos.length}개</b><button class="chip" style="flex:none" data-act="lecAll">${ui.lecAll ? "접기" : "모두 보기"}</button></div>${all}</div>`;
  }
  function vAl() {
    const A = ALP();
    if (!A) return `<div class="screen"><div class="top"><h1>OPIc AL</h1>${who()}</div><div class="card"><p class="note">AL 연습 콘텐츠가 아직 없어요.</p></div></div>${tabs("practice")}`;
    const best = alBest(), tr = A.trend;
    const weakCard = weakSentCard(true);
    const seg = `<div class="seg" role="tablist">${[["topic", "주제별"], ["skill", "핵심별"], ...(A.paragraphs ? [["para", "문단"]] : []), ...(A.lectures ? [["lecture", A.paragraphs ? "강의" : "강의 노트"]] : []), ["test", A.paragraphs ? "테스트" : "모의 테스트"]].map(([k, l]) => `<button style="white-space:nowrap" class="${alTab === k ? "on" : ""}" role="tab" aria-selected="${alTab === k}" data-act="alTab" data-tab="${k}">${l}</button>`).join("")}</div>`;
    const trend = `<div class="card" style="gap:8px"><div style="display:flex;justify-content:space-between;align-items:center"><b>${tr.year} OPIc 출제 흐름</b><button class="chip" style="flex:none" data-act="alTrend">${ui.alTrend ? "접기" : "자세히"}</button></div>
      <p class="note" style="margin:0">${esc(tr.summary)}</p>
      ${ui.alTrend ? `<ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.6">${tr.points.map(p => `<li>${esc(p)}</li>`).join("")}</ul>
        <p class="mut" style="margin:0;font-size:12px">참고: ${tr.sources.map(x => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.label)}</a>`).join(" · ")}</p>` : ""}</div>`;
    let body = "";
    if (alTab === "topic") {
      body = Object.entries(A.groups).map(([g, gl]) => {
        const ts = A.topics.filter(t => t.group === g); if (!ts.length) return "";
        return `<h2 style="font-size:16px;margin:8px 0 0">${esc(gl)}</h2>` + ts.map(t => alGroupCard("topic", t.key, t.label,
          `<div class="en" style="font-size:14px;line-height:1.45">${esc(t.q)}</div><div class="mut" style="font-size:12px">${esc(t.qKo)}</div>`,
          (n => n ? `<button class="chip" style="align-self:flex-start" data-act="alpTopic" data-key="${esc(t.key)}">2분 문단 훈련 ${n}개 ›</button>` : "")(alpList().filter(p => p.topic === t.key).length),
          A.items.filter(x => x.topic === t.key), best)).join("");
      }).join("");
    } else if (alTab === "skill") {
      body = A.skillOrder.map(k => { const sk = A.skills[k];
        return alGroupCard("skill", k, sk.label, `<p class="note" style="margin:0">${esc(sk.how)}</p>`,
          `<div class="tip" style="margin:0"><span class="frames" style="margin:0">${sk.frames.map(f => `<span class="en">${esc(f)}</span>`).join("")}</span></div>`,
          A.items.filter(x => x.skill === k), best); }).join("");
    } else if (alTab === "para" && A.paragraphs) {
      body = vAlpTab(A);
    } else if (alTab === "lecture" && A.lectures) {
      body = vLecture(A, best);
    } else {
      const rec = Store.dayState(120).tests || {};
      body = `<div class="tip"><b>실제 시험처럼</b> ${esc(A.testNote)} 끝나면 받아쓰기·발음 채점으로 예상 등급과 추가 학습이 나와요.</div>${lastExam ? `<button class="btn ghost" data-act="examBack">방금 본 시험 결과 다시 보기</button>` : ""}` + A.tests.map(t => { const r = rec[t.no];
        return `<div class="card" style="gap:8px"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b>실전 모의 테스트 ${t.no}회</b><span class="mut" style="font-size:12px;flex:none">${r ? `${r.date} · ${r.level ? `예상 ${r.level} · ` : ""}${r.answered}/15문항 · 평균 ${r.avg}초` : "아직 안 봤어요"}</span></div>
          <span class="note" style="margin:0">${esc(t.title)}</span>
          <button class="btn ${r ? "ghost" : ""}" data-act="testGo" data-no="${t.no}">${r ? "다시 보기" : "시험 시작"} · 15문항 ${t.minutes}분</button></div>`; }).join("");
    }
    return `<div class="screen">
      <div class="top"><h1>OPIc AL</h1>${who()}</div>
      ${seg}${alTab === "topic" || alTab === "skill" ? trend + weakCard : ""}${body}
      <a class="btn ghost" href="#practice">연습 탭으로</a>
    </div>${tabs("practice")}`;
  }


  // ---------- 문단 훈련 (매일 문단 · 주간 문단) ----------
  const CIRC = "①②③④⑤";
  const dsRead = n => (L().days[n] || {});
  const ptag = (i, lab) => `<span class="ptag p${i}">${CIRC[i]} ${esc(lab)}</span>`;
  function paraStat(r) {
    return { date: iso(todayD()), sec: r.sec || 0, wc: r.wc != null ? r.wc : null, conn: r.conn ? r.conn.length : null,
      pauses: r.pauseKnown ? r.pauses.length : null, missing: r.missing ? r.missing.length : null, wpm: r.wpm != null ? r.wpm : null };
  }
  function pMic(key, hint) {
    const rec = ui.prec === key, busy = ui.pbusy;
    return `<button class="mic ${rec ? "rec" : ""}" data-act="pRec" data-k="${key}" ${busy || (ui.prec && !rec) ? "disabled" : ""} aria-label="${rec ? "녹음 멈추기" : "녹음 시작"}">${rec ? ICON.stop : ICON.mic}</button>
      <p class="center mut" style="margin:0;font-size:13px">${busy ? "받아쓰고 분석하는 중… (10~20초)" : rec ? "듣고 있어요. 다 말하고 5초 조용하면 끝나요" : esc(hint)}</p>`;
  }
  async function paraAnalyze(model, r) {
    let ev = null;
    if (CFG.scoring === "azure" && window.AzureFree) { try { ev = await window.AzureFree(r); } catch (e) { ev = { failed: true }; } }
    return Para.analyze(model, ev, r.seconds);
  }
  async function pRecord(key) {
    if (ui.prec) {
      if (ui.prec !== key) return;
      ui.prec = null; const r = await Recorder.stop(); await pDone(key, r); return;
    }
    const full = key === "full" || key === "wk" || key === "alp";
    const model = paraModel(), maxS = full ? Math.max(150, (model ? model.targetSeconds : 90) + 60) : 45;
    const auto = { silence: full ? 5000 : 2500, max: maxS * 1000, noSpeech: 10000, onEnd: async why => {
      if (ui.prec !== key) { await Recorder.stop(); return; } ui.prec = null; const r = await Recorder.stop();
      if (why === "no-speech" && !(Recorder.peak >= 0.004)) { toast("목소리가 안 들렸어요. 마이크 권한·입력 장치를 확인하고 다시 말해볼까요?"); render(); return; }
      await pDone(key, r); } };
    try { await Recorder.start({ auto }); ui.prec = key; render(); }
    catch (e) { toast("마이크를 쓸 수 없어요. 브라우저에서 마이크를 허용해 주세요"); }
  }
  function paraModel() {
    if (!flow) return null;
    if (flow.alp) return alpById(flow.alp) || null;
    if (flow.week) { const pt = weekParts(weeklyFor(flow.week))[flow.wi]; return pt ? pt.m : null; }
    const d = dayData(flow.day); return d && d.paragraph;
  }
  async function pDone(key, r) {
    if (!r) { render(); return; }
    if (key[0] === "s") { ui.slotRec = Object.assign({}, ui.slotRec, { [key]: { url: r.url, sec: Math.round(r.seconds) } }); render(); return; }
    const f = flow, model = paraModel();
    ui.pbusy = true; render();
    const res = await paraAnalyze(model, r);
    if (flow !== f) return;
    ui.pbusy = false; ui.pres = { res, rec: r }; ui.pcmp = false;
    const st = paraStat(res);
    if (key === "alp") {
      const all = Object.assign({}, alpBest()), old = all[f.alp] || {}, best = old.best && (old.best.wc || 0) >= (st.wc || 0) && (old.best.sec || 0) >= st.sec * 0.8 ? old.best : st;
      all[f.alp] = { best, last: st, tries: (old.tries || 0) + 1 };
      Store.setDayInfo(120, "alpBest", all);
      Store.addAttempt({ type: "para", day: null, alp: f.alp, seconds: st.sec, words: st.wc, conn: st.conn, missing: st.missing });
    } else if (key === "full") {
      const old = dsRead(f.day).para || {}, best = old.best && (old.best.wc || 0) >= (st.wc || 0) && (old.best.sec || 0) >= st.sec * 0.8 ? old.best : st;
      Store.setDayInfo(f.day, "para", { best, last: st, tries: (old.tries || 0) + 1 });
      Store.addAttempt({ type: "para", day: f.day, seconds: st.sec, words: st.wc, conn: st.conn, missing: st.missing });
    } else {
      const w = weeklyFor(f.week), pt = weekParts(w)[f.wi];
      f.wres[pt.key] = st;
      Para.put(`${L().name}|w${w.day}|${pt.key}`, r.blob);
      Store.addAttempt({ type: "para", day: null, week: w.day, part: pt.key, seconds: st.sec, words: st.wc, conn: st.conn, missing: st.missing });
    }
    render();
  }
  function paraResult(P, R, opts) {
    const r = R.res, lab = P.labels;
    const btns = `<div class="row"><button class="chip" data-act="pPlay">${ICON.play} 내 녹음</button><button class="chip" data-act="pRetry">다시 하기</button></div>
      ${opts.alp ? alpNextBtn("") : opts.daily ? `<button class="btn" data-act="finishDay">오늘 도장 받기</button>` : `<button class="btn" data-act="wkNext">${opts.last ? "주간 문단 끝내기" : "다음 문항"}</button>`}`;
    const model = `<div class="card" style="gap:8px"><button class="kv" style="border:0;background:none;padding:0;text-align:left" data-act="pCmp"><b>모범 문단과 칸별 비교</b><span class="mut" style="font-size:13px">${ui.pcmp ? "접기" : "펼치기"}</span></button>
      ${ui.pcmp ? lab.map((l, i) => { const mine = r.sents ? r.sents.filter(x => x.slot === i).map(x => x.t).join(" ") : "";
        return `<div style="display:flex;flex-direction:column;gap:4px;border-top:1px solid var(--line);padding-top:8px">${ptag(i, l)}
          <div class="en" style="font-size:14px;line-height:1.5"><b class="mut" style="font-family:var(--ko);font-size:12px">모범</b> ${esc(P.slots[i])} <button class="chip" style="min-height:30px;padding:0 10px" data-act="say" data-text="${esc(P.slots[i])}" data-rate="0.9" aria-label="모범 듣기">${ICON.play}</button></div>
          ${r.noText ? "" : `<div class="en" style="font-size:14px;line-height:1.5;color:${mine ? "var(--ink)" : "var(--c)"}"><b class="mut" style="font-family:var(--ko);font-size:12px">나</b> ${mine ? esc(mine) : "(이 칸을 못 찾았어요)"}</div>`}</div>`; }).join("") : ""}</div>`;
    if (r.noText) return `<div class="card" style="gap:8px"><div class="kv"><b>${r.sec}초 말했어요</b><span class="mut" style="font-size:13px">목표 ${P.targetSeconds}초</span></div>
      <span class="note" style="margin:0">${CFG.scoring !== "azure" ? "지금은 테스트 채점 모드라서 받아쓰기를 못 해요." : r.empty ? "녹음에서 영어 말소리를 찾지 못했어요. 마이크 가까이에서 조금 더 크게 다시 해볼까요?" : "받아쓰기가 안 됐어요(연결 또는 이번 달 무료 한도)."} 내 녹음을 들으며 5칸을 스스로 점검해 봐요.</span>
      <div style="display:flex;gap:6px;flex-wrap:wrap">${lab.map((l, i) => ptag(i, l)).join("")}</div></div>${model}${btns}`;
    const stat = (v, l, ok) => `<div><span class="mut" style="font-size:12px">${l}</span><div class="big-num" style="font-size:22px;color:${ok ? "var(--main)" : "var(--c)"}">${v}</div></div>`;
    const grid = `<div class="card" style="display:grid;grid-template-columns:repeat(4,1fr);text-align:center;gap:4px;padding:12px">
      ${stat(r.wc, `단어 / ${r.goalW}`, r.wc >= r.goalW * 0.85)}${stat(r.sec + "초", `시간 / ${r.target}`, r.sec >= r.target * 0.85)}${stat(r.conn.length, "연결어", r.conn.length >= 5)}${stat(r.pauseKnown ? r.pauses.length : "-", "3초+ 멈춤", !r.pauses.length)}</div>`;
    const sents = `<div class="card" style="gap:8px"><b>5칸으로 나눠 본 내 답변</b>
      <div style="display:flex;flex-direction:column;gap:6px">${r.sents.map(x => `<div class="psent">${ptag(x.slot, lab[x.slot])}<span class="en">${esc(x.t)}</span></div>`).join("") || '<span class="mut">받아쓴 내용이 없어요</span>'}</div>
      ${r.missing.length ? `<div class="tip" style="background:var(--c-bg)"><b>못 찾은 칸</b> ${r.missing.map(i => `${CIRC[i]} ${esc(lab[i])} <span class="en">(예: ${esc(P.hints[i])} …)</span>`).join(" · ")}<br><span style="font-size:13px">말했는데 못 찾았다면 괜찮아요. 칸 첫머리에 So basically, Honestly 같은 신호어를 넣으면 듣는 사람도 구조를 바로 알아요.</span></div>` : `<div class="tip"><b>5칸을 다 채웠어요!</b> 문단 구조가 잡힌 답변이에요.</div>`}
      ${r.thin ? `<span class="note" style="margin:0;font-size:13px">이유·예시 칸이 ${r.sents.filter(x => x.slot === 1).length}문장이에요. 장면 하나(언제·누구·무슨 일)를 더 넣으면 AL 길이가 돼요.</span>` : ""}</div>`;
    const issues = r.issues.length ? `<div class="card" style="gap:6px"><b>더 좋아지려면</b><div class="list">${r.issues.map(i => `<div class="it"><span style="font-size:14px;line-height:1.45">${esc(i.text)}</span></div>`).join("")}</div>
      ${r.pauses.length ? `<span class="mut" style="font-size:12px">멈춘 곳: ${r.pauses.slice(0, 4).map(p => `<span class="en">${esc(p.after)} … ${esc(p.before)}</span> ${p.s}초`).join(" · ")}</span>` : ""}</div>` : "";
    const keys = `<div class="card" style="gap:8px">${r.keys.length ? `<b style="font-size:14px">오늘 핵심 표현</b><div style="display:flex;gap:6px;flex-wrap:wrap">${r.keys.map(k => `<span class="tag ${k.used ? "v" : "c"} en">${k.used ? "✓" : "✗"} ${esc(k.k)}</span>`).join("")}</div>` : ""}
      <b style="font-size:14px">쓴 연결어 ${r.conn.length}종류</b><div style="display:flex;gap:6px;flex-wrap:wrap">${r.conn.map(k => `<span class="tag l en">${esc(k)}</span>`).join("") || '<span class="mut" style="font-size:13px">없어요</span>'}</div>
      ${r.connMissed.length ? `<span class="mut" style="font-size:13px">모범 문단에 있는데 안 쓴 연결어: <span class="en">${r.connMissed.map(esc).join(", ")}</span></span>` : ""}
      ${r.pron != null ? `<span class="mut" style="font-size:12px">발음 ${r.pron}${r.flu != null ? ` · 유창성 ${r.flu}` : ""}${r.sec >= 10 ? ` · 분당 ${r.wpm}단어` : ""}</span>` : ""}</div>`;
    return grid + sents + issues + keys + model + btns;
  }
  function alpNextBtn(cls, dis) {
    const L = alpList(), i = L.findIndex(p => p.id === flow.alp), nx = L[i + 1];
    return `<button class="btn${cls ? " " + cls : ""}" data-act="alpNext" ${dis ? "disabled" : ""}>${nx ? `다음 문단 · ${esc(alTopic(nx.topic).label)} ›` : "AL 문단 목록으로"}</button>`;
  }
  function vPara(day, o) {
    const A = o && o.alp, P = day.paragraph, lad = P.ladder || [1, 2, 3], st = lad.includes(ui.pstep) ? ui.pstep : lad[0], lock = ui.prec || ui.pbusy;
    const best = A ? (alpBest()[A.id] || {}).best : (dsRead(day.day).para || {}).best;
    const seg = lad.length < 2 ? "" : `<div class="seg" role="tablist">${["① 쉐도잉", "② 틀 채우기", "③ 한 번에"].map((l, i) => lad.includes(i + 1) ? `<button class="${st === i + 1 ? "on" : ""}" role="tab" aria-selected="${st === i + 1}" data-act="pStep" data-s="${i + 1}" ${lock ? "disabled" : ""}>${l}</button>` : "").join("")}</div>`;
    const q = `<div class="card" style="gap:8px"><div class="en" style="font-size:18px;font-weight:800;line-height:1.35">${esc(day.speaking.prompt)}</div><div class="mut" style="font-size:13px">${esc(day.speaking.promptKo)}</div>
      <button class="chip" style="align-self:flex-start" data-act="say" data-text="${esc(day.speaking.prompt)}"><span style="color:var(--c)">${ICON.play}</span>질문 듣기</button></div>`;
    const head = `<div style="display:flex;gap:6px;flex-wrap:wrap"><span class="tag l">문단 말하기 · ${esc(day.topic)}</span>${A ? `<span class="tag">${esc(ALP_TYPE[A.type] || A.type)}</span>` : ""}<span class="tag v">목표 ${P.words}단어 · ${P.targetSeconds}초</span></div>`;
    let body = "";
    if (st === 1) body = `<div class="tip"><b>① 쉐도잉</b> 칸마다 원어민 소리를 듣고 바로 따라 말해요. 두 번씩 소리 내면 5칸 틀이 입에 붙어요.</div>
      ${P.slots.map((t, i) => `<div class="card" style="gap:6px;padding:12px 14px"><div class="kv">${ptag(i, P.labels[i])}<button class="chip" style="min-height:34px" data-act="say" data-text="${esc(t)}" data-rate="0.9">${ICON.play} 듣기</button></div><div class="en" style="font-size:15px;line-height:1.55">${esc(t)}</div></div>`).join("")}
      <button class="btn ghost" data-act="say" data-text="${esc(P.slots.join(" "))}" data-rate="0.9">${ICON.play} 문단 전체 듣기</button>
      <button class="btn" data-act="pStep" data-s="2">② 틀 채우기로</button>`;
    else if (st === 2) body = `<div class="tip"><b>② 틀 채우기</b> 첫 단어만 보고 칸마다 따로 녹음해요. 내 이야기로 바꿔 말해도 좋아요.</div>
      ${P.slots.map((t, i) => { const k = "s" + i, rec = ui.slotRec && ui.slotRec[k], on = ui.prec === k, open = ui.ppeek === i;
        return `<div class="card" style="gap:8px;padding:12px 14px${rec ? ";border-color:var(--main)" : ""}"><div class="kv">${ptag(i, P.labels[i])}${rec ? `<b style="color:var(--main);font-size:13px">✓ ${rec.sec}초</b>` : ""}</div>
          <div class="en" style="font-size:16px;font-weight:800">${esc(P.hints[i])} …</div>
          ${open ? `<div class="en mut" style="font-size:14px;line-height:1.5">${esc(t)}</div>` : ""}
          <div class="row" style="justify-content:flex-start;flex-wrap:wrap"><button class="chip ${on ? "rec" : ""}" style="flex:none;${on ? "background:var(--c);color:#fff;border-color:var(--c)" : ""}" data-act="pRec" data-k="${k}" ${ui.pbusy || (ui.prec && !on) ? "disabled" : ""}>${on ? "■ 멈추기" : "● 녹음"}</button>
          ${rec ? `<button class="chip" style="flex:none" data-act="pPlay" data-k="${k}">${ICON.play} 내 소리</button>` : ""}<button class="chip" style="flex:none" data-act="say" data-text="${esc(t)}" data-rate="0.9">${ICON.play} 듣기</button><button class="chip" style="flex:none" data-act="pPeek" data-i="${i}">${open ? "모범 가리기" : "모범 보기"}</button></div></div>`; }).join("")}
      ${lad.includes(3) ? `<button class="btn" data-act="pStep" data-s="3" ${lock ? "disabled" : ""}>③ 한 번에 잇기로</button>` : A ? alpNextBtn("", lock) : `<button class="btn" data-act="finishDay" ${lock ? "disabled" : ""}>오늘 도장 받기</button>`}`;
    else if (ui.pres) body = paraResult(P, ui.pres, A ? { alp: true } : { daily: true });
    else body = `<div class="tip"><b>③ 한 번에 잇기</b> 힌트 없이 칸 이름만 보고 ${P.targetSeconds}초 이상 한 번에 말해요. 다 말하고 5초 조용하면 끝나요.</div>
      <div class="card" style="gap:8px"><div style="display:flex;gap:6px;flex-wrap:wrap">${P.labels.map((l, i) => ptag(i, l)).join("")}</div>
      ${P.keyWords.length ? `<div style="display:flex;gap:6px;flex-wrap:wrap">${P.keyWords.map(k => `<span class="tag l en">${esc(k)}</span>`).join("")}</div>` : ""}</div>
      ${best && best.wc != null ? `<p class="note center" style="margin:0">지난 최고 ${best.wc}단어 · ${best.sec}초 · 연결어 ${best.conn}종류</p>` : ""}
      <div class="grow"></div>${pMic(A ? "alp" : "full", `${P.targetSeconds}초 이상 이어서 말하기`)}
      ${A ? alpNextBtn("ghost", lock) : `<button class="btn ghost" data-act="finishDay" ${lock ? "disabled" : ""}>녹음 없이 도장 받기</button>`}`;
    return head + q + seg + body;
  }
  // 주간 문단
  function weeklyFor(n) { return C.weekly ? C.weekly.weeks.find(w => w.day === n) || null : null; }
  function weekParts(w) {
    if (!w) return [];
    return [{ key: "fixed", title: "고정 질문", m: w.fixed || C.weekly.fixed }, ...(w.big ? [{ key: "big", title: "종합 문단", m: w.big }] : []),
      ...(w.combo || []).map((c, i) => ({ key: "c" + i, title: `콤보 ${i + 1}/3 · ${w.comboTopic}`, m: c }))];
  }
  function weekDue() {
    if (!C.weekly) return null;
    const due = C.weekly.weeks.filter(w => Store.isDayDone(w.day) && !dsRead(w.day).week);
    return due.length ? due[due.length - 1] : null;
  }
  function weekCard(w, where) {
    const n = weekParts(w).length, desc = ["고정 질문 1개", w.big ? `종합 문단(${esc(w.theme)})` : "", w.combo ? `콤보 3문항(${esc(w.comboTopic)})` : ""].filter(Boolean).join(" → ");
    return `<div class="card" style="gap:8px;border-color:var(--l)"><div class="kv"><b style="font-size:16px">이번 주 문단 · Day ${w.day}</b><span class="tag l">약 ${n === 1 ? 2 : n * 2}분</span></div>
      <span class="mut" style="font-size:13px">${desc}. 힌트 없이 실전처럼 말하고, 녹음은 이 기기에 남아 주마다 비교해요.</span>
      <button class="btn${where === "done" ? "" : " ghost"}" data-act="wkGo" data-day="${w.day}">이번 주 문단 시작</button></div>`;
  }
  function lastFixed(before) {
    let r = null; (C.weekly ? C.weekly.weeks : []).forEach(w => { const x = dsRead(w.day).week; if (w.day < before && x && x.parts && x.parts.fixed) r = { day: w.day, s: x.parts.fixed }; }); return r;
  }
  function startWeek(day) { flow = { week: day, wi: 0, wres: {}, day, si: 2, step: 0, i: 0 }; ui = {}; go("learn"); }
  function saveWeek() {
    const w = weeklyFor(flow.week), old = dsRead(w.day).week || {};
    Store.setDayInfo(w.day, "week", { date: iso(todayD()), parts: Object.assign({}, old.parts || {}, flow.wres) });
  }
  function vWeek() {
    const w = weeklyFor(flow.week), parts = weekParts(w);
    if (flow.wi >= parts.length) {
      const prev = lastFixed(w.day), cur = flow.wres.fixed;
      return `<div><span class="tag l">주간 문단 · Day ${w.day}</span></div><h2 style="font-size:24px">이번 주 문단 끝!</h2>
        <div class="card" style="gap:6px"><div class="list">${parts.map(pt => { const s = flow.wres[pt.key];
          return `<div class="it"><span style="font-size:14px;flex:1">${esc(pt.title)}</span><span class="s" style="font-size:13px">${s ? (s.wc != null ? `${s.wc}단어 · ` : "") + `${s.sec}초` : "건너뜀"}</span></div>`; }).join("")}</div></div>
        ${cur && prev && cur.wc != null && prev.s.wc != null ? `<div class="tip"><b>고정 질문 변화</b> Day ${prev.day} ${prev.s.wc}단어 → 이번 ${cur.wc}단어 (${cur.wc - prev.s.wc >= 0 ? "+" : ""}${cur.wc - prev.s.wc})</div>` : ""}
        <div class="grow"></div><button class="btn" data-act="goGrowth">문단 성장 기록 보기</button><a class="btn ghost" href="#home">홈으로</a>`;
    }
    const pt = parts[flow.wi], m = pt.m, prev = pt.key === "fixed" ? lastFixed(w.day) : null;
    const tip = pt.key === "fixed" ? `<b>매주 같은 질문</b> 목표 ${m.targetSeconds}초. 지난번보다 한 문장만 더 길게 말해 봐요.${prev && prev.s.wc != null ? ` 지난번(Day ${prev.day}): ${prev.s.wc}단어 · ${prev.s.sec}초` : ""}`
      : pt.key === "big" ? `<b>④ 비틀기</b> 힌트 없이 이번 주 주제를 묶어 말해요. 5칸 틀(핵심 → 이유·예시 → 다시 말하기 → 느낀 점 → 마무리)을 떠올리며 ${m.targetSeconds}초 이상.`
      : `<b>콤보</b> 실전처럼 3문항을 이어서 답해요. 앞 답에서 말한 장소·사람을 다시 쓰면 대화처럼 들려요.`;
    return `<div style="display:flex;gap:6px;flex-wrap:wrap"><span class="tag l">주간 문단 · Day ${w.day} · ${flow.wi + 1}/${parts.length}</span><span class="tag v">${esc(pt.title)}</span></div>
      <div class="card" style="gap:8px"><div class="en" style="font-size:18px;font-weight:800;line-height:1.35">${esc(m.q)}</div>${ui.showKo ? `<div class="mut" style="font-size:13px">${esc(m.ko)}</div>` : ""}
        <div class="row" style="justify-content:flex-start"><button class="chip" style="flex:none" data-act="say" data-text="${esc(m.q)}"><span style="color:var(--c)">${ICON.play}</span>질문 듣기</button><button class="chip" style="flex:none" data-act="mockKo">${ui.showKo ? "뜻 가리기" : "뜻 보기"}</button></div></div>
      ${ui.pres ? paraResult(m, ui.pres, { week: true, last: flow.wi === parts.length - 1 }) : `<div class="tip">${tip}</div><div class="grow"></div>${pMic("wk", `${m.targetSeconds}초 이상 이어서 말하기`)}
        <button class="btn ghost" data-act="wkNext" ${ui.prec || ui.pbusy ? "disabled" : ""}>이 문항 건너뛰기</button>`}`;
  }
  async function playStored(day, part) {
    const b = await Para.get(`${L().name}|w${day}|${part}`);
    if (!b) { toast("이 기기에는 녹음이 없어요(다른 기기에서 했거나 브라우저 기록이 지워졌어요)"); return false; }
    const u = URL.createObjectURL(b); await Recorder.play(u); URL.revokeObjectURL(u); return true;
  }
  // 기록 · 문단 성장
  function alpGrowthCard() {
    const L = alpList(); if (!L.length) return "";
    const B = alpBest(), done = L.filter(p => B[p.id] && B[p.id].best), wc = done.map(p => B[p.id].best).filter(b => b.wc != null);
    const avg = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null;
    const recent = done.slice().sort((a, b) => String(B[b.id].last.date).localeCompare(String(B[a.id].last.date))).slice(0, 5);
    return `<div class="card" style="gap:8px"><b>AL 문단 훈련</b>
      ${done.length ? `<span style="font-size:14px">${done.length}/${L.length}개 해 봤어요${wc.length ? ` · 평균 ${avg(wc.map(b => b.wc))}단어 · ${avg(wc.map(b => b.sec))}초 · 연결어 ${avg(wc.map(b => b.conn || 0))}종류` : ""}</span>
        <div class="list">${recent.map(p => { const b = B[p.id].best; return `<button class="it" style="width:100%;text-align:left;background:none;border:0;font:inherit;cursor:pointer;padding:6px 0" data-act="alpGo" data-id="${esc(p.id)}"><span style="flex:1;font-size:13px">${esc(alTopic(p.topic).label)} · ${esc(ALP_TYPE[p.type] || p.type)}</span><span class="s" style="font-size:12px">${b.wc != null ? b.wc + "/" + p.words + "단어 · " : ""}${b.sec}초</span></button>`; }).join("")}</div>`
        : '<p class="note" style="margin:0">OPIc AL → 문단 탭에서 ③ 한 번에 잇기를 하면 여기에 쌓여요.</p>'}</div>`;
  }
  function vParaGrowth(seg) {
    const W = C.weekly ? C.weekly.weeks : [], fx = W.filter(w => (dsRead(w.day).week || {}).parts && dsRead(w.day).week.parts.fixed);
    const maxW = Math.max(170, ...fx.map(w => dsRead(w.day).week.parts.fixed.wc || 0));
    const fixedCard = `<div class="card" style="gap:8px"><b>고정 질문 · 주마다 얼마나 늘었나</b><span class="mut" style="font-size:12px">"${esc(C.weekly ? C.weekly.fixed.q : "")}"</span>
      ${fx.length ? `<div class="list">${fx.map(w => { const s = dsRead(w.day).week.parts.fixed;
        return `<div class="it" style="gap:8px"><span class="en" style="width:58px;flex:none;font-weight:800;font-size:13px">Day ${w.day}</span><div class="prog" style="flex:1;height:10px"><i style="width:${Math.round(100 * (s.wc || 0) / maxW)}%"></i></div>
          <span style="font-size:12px;width:92px;flex:none;text-align:right">${s.wc != null ? s.wc + "단어 · " : ""}${s.sec}초</span><button class="chip" style="flex:none;min-height:32px;padding:0 10px" data-act="wkPlay" data-day="${w.day}" data-part="fixed" aria-label="Day ${w.day} 녹음 듣기">${ICON.play}</button></div>`; }).join("")}</div>
        ${fx.length >= 2 ? `<button class="btn ghost" data-act="wkBoth" data-a="${fx[0].day}" data-b="${fx[fx.length - 1].day}">${ICON.play} Day ${fx[0].day} → Day ${fx[fx.length - 1].day} 이어 듣기</button>` : ""}
        <span class="mut" style="font-size:12px">연결어·멈춤: ${fx.map(w => { const s = dsRead(w.day).week.parts.fixed; return `Day ${w.day} ${s.conn != null ? s.conn + "종류" : "-"}/${s.pauses != null ? s.pauses + "번" : "-"}`; }).join(" · ")}</span>`
        : '<p class="note" style="margin:0">Day 7부터 주간 문단을 하면 여기에 주마다 쌓여요.</p>'}</div>`;
    const dd = C.days.filter(d => d.paragraph), pts = dd.map(d => ({ d, b: (dsRead(d.day).para || {}).best })).filter(x => x.b && x.b.wc != null);
    const dailyCard = `<div class="card" style="gap:8px"><b>매일 문단 · 단어 수</b>
      ${pts.length ? `<div class="pbars" aria-label="Day별 문단 단어 수">${pts.map(x => `<div title="Day ${x.d.day}: ${x.b.wc}단어"><i style="height:${Math.min(100, Math.round(100 * x.b.wc / 200))}%;background:${x.b.wc >= x.d.paragraph.words * 0.85 ? "var(--main)" : "var(--c)"}"></i><span>${x.d.day}</span></div>`).join("")}</div>
        <span class="mut" style="font-size:12px">초록 = 그날 목표의 85% 이상(Day 61~80 약 65단어, 81~99 약 110단어, 101~ 150단어). 최근: Day ${pts[pts.length - 1].d.day} ${pts[pts.length - 1].b.wc}단어 · ${pts[pts.length - 1].b.sec}초</span>`
        : '<p class="note" style="margin:0">Day 81부터 ③ 한 번에 잇기를 하면 쌓여요.</p>'}</div>`;
    const wk = W.filter(w => dsRead(w.day).week);
    const weekCardList = `<div class="card" style="gap:8px"><b>주간 문단</b>${wk.length ? `<div class="list">${wk.map(w => { const ps = dsRead(w.day).week.parts || {};
      return `<div class="it" style="flex-direction:column;align-items:stretch;gap:6px"><div class="kv"><b style="font-size:14px">Day ${w.day} · ${esc(w.theme)}</b><button class="chip" style="flex:none;min-height:32px" data-act="wkGo" data-day="${w.day}">다시 하기</button></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">${weekParts(w).map(pt => { const s = ps[pt.key]; return `<button class="tag ${s ? "v" : "c"}" style="border:0;font:inherit;font-size:12px;font-weight:800;cursor:pointer" data-act="wkPlay" data-day="${w.day}" data-part="${pt.key}">${esc(pt.key === "fixed" ? "고정" : pt.key === "big" ? "종합" : "콤보" + (+pt.key[1] + 1))} ${s ? (s.wc != null ? s.wc + "단어" : s.sec + "초") : "-"}</button>`; }).join("")}</div></div>`; }).join("")}</div>
      <span class="mut" style="font-size:12px">칸을 누르면 그때 내 녹음을 들어요. 녹음은 이 기기에만 있고, 숫자 기록은 다른 기기에서도 보여요.</span>` : '<p class="note" style="margin:0">아직 없어요. Day 7을 끝내면 첫 주간 문단이 열려요.</p>'}</div>`;
    return `<div class="screen"><div class="top"><h1>기록</h1><div class="bar" style="gap:8px"><span class="pill dark">${Store.completedCount()}일 완료</span>${who()}</div></div>${seg}${fixedCard}${dailyCard}${alpGrowthCard()}${weekCardList}</div>${tabs("records")}`;
  }

  // ---------- 예상 등급 (모의고사·모의 테스트) ----------
  let lastExam = null;
  const ISSUE_LAB = { past: "과거 시제", compare: "과거·현재 비교", roleask: "롤플레이 질문", solve: "대안 제시", opinion: "의견·근거", length: "답변 길이", connect: "연결어", vocab: "어휘 다양성", pron: "발음", fluency: "유창성", skip: "빈 답" };
  const ISSUE_TIP = { past: "과거 질문엔 끝까지 과거형으로 말해요(went, was, had, didn't).", compare: "'예전엔(used to, back then) ~ / 요즘은(these days, now) ~'을 둘 다 말해요.", roleask: "롤플레이 질문은 3~4개를 이유와 함께 물어요.", solve: "상황 설명 → 사과 → 대안 2~3개(Would it be possible ~? / If that doesn't work, ~).", opinion: "의견 → 이유 → 예시 → 정리 순서로 말해요.", length: "문항마다 1분 30초~2분, 10문장 안팎으로 말해요.", connect: "because, although, which, so로 문장을 이어 한 문단처럼 말해요.", vocab: "good·nice 대신 구체적인 형용사와 표현을 써요.", pron: "흐린 단어를 눌러 원어민 소리를 듣고 따라 해요.", fluency: "멈출 땐 'Well, let me think'처럼 채우는 말을 써요.", skip: "빈 답은 등급을 크게 낮춰요. 모르는 주제도 아는 내용으로 1분은 채워요." };
  const PART_LAB = [["delivery", "발음·유창성"], ["length", "답변 길이"], ["structure", "구성·연결어"], ["task", "과제 수행"], ["vocab", "어휘"]];
  function evalAnswer(qno, rec) {
    flow.evals = flow.evals || {};
    if (!rec) return;
    const f = flow;
    if (CFG.scoring !== "azure" || !window.AzureFree) { f.evals[qno] = { failed: true, why: "off" }; return; }
    f.evals[qno] = { pending: true };
    window.AzureFree(rec).then(r => r, e => ({ failed: true, why: String(e && e.message || e) })).then(r => {
      f.evals[qno] = r;
      if (flow === f && route === "learn") { const N = f.test ? testRule().questions.length : (mockRule(f.day) || { questions: [] }).questions.length; if ((f.q || 0) >= N) render(); }
    });
  }
  function examResults(qs, secOf) {
    const ev = flow.evals || {};
    const pending = qs.filter(q => ev[q.no] && ev[q.no].pending).length;
    if (pending) return { pending, total: qs.filter(q => ev[q.no]).length };
    const res = qs.map(q => Grade.answer(q, ev[q.no], secOf(q)));
    return { res, ov: Grade.overall(qs, res) };
  }
  function practiceBtn(skill, label) { return skill ? `<button class="chip" style="flex:none" data-act="alGo" data-kind="skill" data-key="${esc(skill)}" data-i="0">${esc(label || "AL 문장으로 연습")}</button>` : ""; }
  function gradeCard(qs, secOf, saveTo) {
    const x = examResults(qs, secOf);
    if (x.pending) return `<div class="card" style="gap:6px"><b>답변 분석 중… (${x.total - x.pending}/${x.total})</b><span class="note" style="margin:0">받아쓰기와 발음 채점이 끝나면 예상 등급이 나와요. 잠깐만 기다려 주세요.</span></div>`;
    const ov = x.ov;
    if (!ov) return `<div class="card" style="gap:6px"><b>예상 등급을 낼 수 없어요</b><span class="note" style="margin:0">${CFG.scoring !== "azure" ? "지금은 테스트 채점 모드라서 답변을 받아쓰지 못해요." : "Azure 채점이 안 됐어요(연결 또는 이번 달 무료 한도). 답변 길이 기록만 남겨요."}</span></div>`;
    if (saveTo && !flow.gradeSaved) { flow.gradeSaved = true; saveTo(ov); }
    const bars = PART_LAB.map(([k, l]) => `<div class="kv" style="font-size:13px"><span style="width:84px;flex:none">${l}</span><div class="prog" style="flex:1"><i style="width:${ov.parts[k]}%"></i></div><b style="width:34px;text-align:right">${ov.parts[k]}</b></div>`).join("");
    const top = ov.top.slice(0, 6).map(t => `<div class="it" style="flex-direction:column;align-items:stretch;gap:6px">
        <div style="display:flex;justify-content:space-between;gap:8px"><b style="font-size:14px">${esc(ISSUE_LAB[t.key] || t.key)}</b><span class="mut" style="font-size:12px;flex:none">${t.n}문항 · ${t.qs.join(", ")}번</span></div>
        <span class="note" style="margin:0;font-size:13px">${esc(ISSUE_TIP[t.key] || t.text)}</span>
        ${t.words.length ? `<div class="row" style="justify-content:flex-start;flex-wrap:wrap">${t.words.slice(0, 10).map(w => `<button class="chip" style="flex:none" data-act="say" data-text="${esc(w)}" data-rate="0.8">${ICON.play}<span class="en">${esc(w)}</span></button>`).join("")}</div>` : ""}
        ${t.skill ? `<div class="row" style="justify-content:flex-start">${practiceBtn(t.skill, `${alSkill(t.skill).label} 문장 연습`)}</div>` : ""}</div>`).join("");
    return `<div class="card" style="gap:10px;border-color:var(--main)">
        <div style="display:flex;align-items:center;gap:14px"><div style="width:76px;height:76px;border-radius:50%;background:var(--main);color:#fff;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:900;flex:none" class="en">${ov.level}</div>
          <div style="display:flex;flex-direction:column;gap:2px"><b style="font-size:18px">예상 등급 ${ov.level}</b><span class="mut" style="font-size:13px">종합 ${ov.score}점${ov.level !== "AL" ? ` · 다음 목표 ${ov.next}` : ""}${ov.failed ? ` · 채점 못 한 문항 ${ov.failed}개 제외` : ""}</span></div></div>
        ${bars}
        ${ov.caps.length ? `<div class="note" style="margin:0;font-size:13px">${ov.caps.map(c => "• " + esc(c)).join("<br>")}</div>` : ""}
        <span class="mut" style="font-size:12px">OPIc 공식 채점이 아니에요. 받아쓰기·발음 점수와 등급 기준(길이·시제·연결·과제 수행)으로 낸 추정이에요.</span></div>
      ${top ? `<div class="card" style="gap:6px"><b>${ov.level === "AL" ? "AL 굳히기" : "AL까지 추가 학습"}</b><div class="list">${top}</div></div>` : ""}`;
  }
  function examQuestionExtra(q, r) {
    if (!r || r.skipped) return "";
    const open = ui.examOpen === q.no;
    return `<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:4px">${r.score != null ? `<span class="tag ${r.score >= 85 ? "v" : r.score >= 68 ? "l" : "c"}">${r.score}점</span>` : ""}${r.issues.slice(0, 3).map(i => `<span class="tag c">${esc(ISSUE_LAB[i.key] || i.key)}</span>`).join("")}${r.text != null ? `<button class="chip" style="flex:none;min-height:30px" data-act="examOpen" data-no="${q.no}">${open ? "닫기" : "내 답변"}</button>` : ""}</div>
      ${open ? `<div class="tip" style="margin-top:6px;flex-direction:column;align-items:stretch"><span class="en" style="font-size:13px;line-height:1.5">${esc(r.text || "(받아쓴 내용 없음)")}</span>
        <span class="mut" style="font-size:12px">${r.stats.sec}초 · ${r.stats.wc}단어 · 분당 ${r.stats.wpm}단어 · 연결어 ${r.stats.conn}종류 · 발음 ${r.stats.pron}${r.stats.flu != null ? ` · 유창성 ${r.stats.flu}` : ""}</span>
        ${r.issues.map(i => `<div style="display:flex;gap:6px;align-items:center;justify-content:space-between"><span style="font-size:13px">${esc(i.text)}</span>${practiceBtn(i.skill, "연습")}</div>`).join("")}</div>` : ""}`;
  }
  // ---------- 실전 모의 테스트 ----------
  function testRule() { return ALP().tests.find(t => t.no === flow.test); }
  function startTest(no) { flow = { test: no, day: 120, si: 2, step: 0, i: 0, q: -1, ans: {}, recs: {}, level: null }; ui = {}; go("learn"); }
  async function playQ(q) {
    if (ui.playing) return; ui.playing = true; render();
    try { const u = await nativeUrl(q.prompt); if (u) await Recorder.play(u); else await speakAndWait(q.prompt); } catch (e) {}
    ui.playing = false; ui.heard = (ui.heard || 0) + 1; render();
  }
  function testAnswered(rec) {
    const t = testRule(), q = t.questions[flow.q], sec = rec ? Math.round(rec.seconds) : 0;
    flow.ans[q.no] = sec; if (rec) flow.recs[q.no] = rec.url;
    evalAnswer(q.no, rec);
    Store.addAttempt({ type: "speaking", day: null, seconds: sec, test: t.no, q: q.no });
    flow.q++; ui = { heard: 0 };
    if (flow.q === t.reassessAfter && !flow.level) ui.reassess = true;
    if (flow.q >= t.questions.length) saveTest();
    render();
  }
  function testStats() {
    const t = testRule(), secs = t.questions.map(q => flow.ans[q.no] || 0), done = secs.filter(x => x > 0);
    return { secs, answered: done.length, avg: done.length ? Math.round(done.reduce((a, b) => a + b, 0) / done.length) : 0,
      long: secs.filter(x => x >= t.minSeconds).length, goal: secs.filter(x => x >= t.goalSeconds).length, minutes: Math.max(1, Math.round((Date.now() - flow.start) / 60000)) };
  }
  function saveTest() {
    const st = testStats(), all = Object.assign({}, Store.dayState(120).tests || {});
    all[flow.test] = { date: iso(todayD()), answered: st.answered, avg: st.avg, long: st.long, minutes: st.minutes, level: flow.level };
    Store.setDayInfo(120, "tests", all);
  }
  function vTest() {
    const t = testRule(), N = t.questions.length, qi = flow.q;
    if (qi < 0) return `<div><span class="tag l">실전 모의 테스트 ${t.no}회</span></div>
      <div class="card" style="gap:10px"><b style="font-size:20px">시험 안내</b>
        <ul style="margin:0;padding-left:18px;line-height:1.7;font-size:14px">
          <li>15문항, 전체 ${t.minutes}분이에요. 순서는 실제 시험과 같아요: 자기소개 → 서베이 → 돌발 → 롤플레이 → 고급 질문.</li>
          <li>질문은 원어민 음성으로 들어요. 다시 듣기는 ${t.replayLimit}번만 돼요. 글자 질문은 답을 시작한 뒤에 볼 수 있어요.</li>
          <li>한국어 뜻과 팁은 나오지 않아요. 문항마다 ${t.minSeconds}초 이상, 좋게는 ${t.goalSeconds}초~2분 말해요.</li>
          <li>6초 넘게 조용하면 그 문항은 끝나요. 7번 뒤에 난이도 재조정이 나와요.</li>
          <li>끝나면 문항별 답변 길이와 내 녹음을 다시 들을 수 있어요. 진도에는 영향이 없어요.</li></ul>
        <p class="mut" style="margin:0;font-size:12px">${esc(t.title)}</p></div>
      <div class="grow"></div><button class="btn" data-act="testStart">시험 시작</button>`;
    const min = Math.floor((Date.now() - flow.start) / 60000), left = Math.max(0, t.minutes - min);
    if (qi >= N) {
      const st = testStats();
      lastExam = flow;
      const gx = examResults(t.questions, q => flow.ans[q.no] || 0);
      const rows = t.questions.map((q, i) => { const sec = flow.ans[q.no] || 0, r = gx.res ? gx.res[i] : null;
        return `<div class="it" style="gap:8px"><span class="mut en" style="width:24px;flex:none;font-weight:800">${q.no}</span><span style="flex:1;font-size:13px">${esc(q.topic)}<br><span class="mut en" style="font-size:12px">${esc(q.prompt)}</span></span>
          <span class="tag ${sec >= t.goalSeconds ? "v" : sec >= t.minSeconds ? "l" : "c"}" style="flex:none">${sec ? sec + "초" : "건너뜀"}</span>
          ${flow.recs[q.no] ? `<button class="chip" style="flex:none" data-act="testPlay" data-no="${q.no}" aria-label="${q.no}번 내 답변 듣기">${ICON.play}</button>` : ""}</div>${examQuestionExtra(q, r)}`; }).join("");
      return `<div><span class="tag l">실전 모의 테스트 ${t.no}회 · 결과</span></div>
        <div class="card" style="gap:8px"><b style="font-size:18px">${st.answered}/15문항 답했어요</b>
          <span class="note" style="margin:0">평균 ${st.avg}초 · ${t.minSeconds}초 이상 ${st.long}문항 · ${t.goalSeconds}초 이상 ${st.goal}문항 · 걸린 시간 약 ${st.minutes}분${flow.level ? ` · 재조정: ${esc(flow.level)}` : ""}</span>
        </div>
        ${gradeCard(t.questions, q => flow.ans[q.no] || 0, ov => { const all = Object.assign({}, Store.dayState(120).tests || {}); if (all[flow.test]) { all[flow.test].level = ov.level; all[flow.test].score = ov.score; Store.setDayInfo(120, "tests", all); } })}
        <div class="card" style="gap:4px"><b>문항별 기록</b><div class="list">${rows}</div></div>
        <div class="card" style="gap:6px"><b>AL 체크 (녹음 들으며)</b><ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.6">${ALP().trend.points.map(p => `<li>${esc(p)}</li>`).join("")}</ul></div>
        <button class="btn" data-act="finishDay">AL 코너로</button>`;
    }
    if (ui.reassess) return `<div><span class="tag l">난이도 재조정</span></div>
      <div class="card" style="gap:10px"><b style="font-size:18px">남은 문항의 난이도를 골라요</b><p class="note" style="margin:0">실제 시험처럼 7번이 끝나면 고르는 단계예요. 이 연습에서는 질문은 그대로이고 선택만 기록돼요. AL이 목표라면 '더 어렵게'를 골라요.</p>
        ${["쉽게", "비슷하게", "더 어렵게"].map(l => `<button class="btn ${l === "더 어렵게" ? "" : "ghost"}" data-act="testLevel" data-l="${l}">${l}</button>`).join("")}</div>`;
    const q = t.questions[qi], used = Math.max(0, (ui.heard || 0) - 1), canReplay = used < t.replayLimit;
    return `
      <div style="display:flex;justify-content:space-between;align-items:center"><span class="tag l">${qi + 1} / ${N}</span><span class="mut" style="font-size:13px;font-weight:800">${left ? `${left}분 남음` : "시간이 다 됐어요"}</span></div>
      <div class="sentdots" aria-hidden="true">${t.questions.map((_, i) => `<i class="${i < qi ? "done" : i === qi ? "on" : ""}"></i>`).join("")}</div>
      <div class="card" style="align-items:center;gap:12px;padding:24px 16px">
        <div style="width:72px;height:72px;border-radius:50%;background:var(--main);display:flex;align-items:center;justify-content:center;color:#fff">${ICON.play}</div>
        ${!ui.heard ? `<button class="btn" data-act="testPlayQ" ${ui.playing ? "disabled" : ""}>${ui.playing ? "질문 나오는 중…" : "질문 듣기"}</button>`
          : `<button class="btn ghost" data-act="testPlayQ" ${ui.playing || !canReplay || ui.recording ? "disabled" : ""}>${ui.playing ? "질문 나오는 중…" : canReplay ? "다시 듣기 (1번)" : "다시 듣기를 썼어요"}</button>`}
        ${ui.recording || ui.showQ ? `<div class="en" style="font-size:16px;font-weight:700;line-height:1.45;text-align:center">${esc(q.prompt)}</div>` : ""}
      </div>
      <div class="grow"></div>
      ${micBlock(ui.heard ? "눌러서 답하기 (최대 2분 30초)" : "질문을 먼저 들어요")}
      <button class="btn ghost" data-act="testSkip" ${ui.recording || ui.busy ? "disabled" : ""}>이 문항 건너뛰기</button>`;
  }

  // ---------- 연습 ----------
  function vPractice() {
    const l = L(), unlocked = new Set();
    const upto = Math.min(Store.nextDay(CFG.totalDays) || C.days.length, C.days.length);
    // 묶음 소리(복습·대립·점검)는 안에 든 소리로 풀어서 보여줘요. 약점 자동은 기록에 따라 바뀌니 빼요.
    const base = d => [d.consonant, d.vowel].flatMap(s => C.sounds[s].mode === "auto" ? [] : C.sounds[s].group || [s]);
    C.days.filter(d => d.day <= upto).forEach(d => base(d).forEach(s => unlocked.add(s)));
    const order = []; C.days.forEach(d => base(d).forEach(s => { if (!order.includes(s)) order.push(s); }));
    const weak = l.weak.map(k => C.feedback[k]).filter(Boolean);
    return `<div class="screen">
      <div class="top"><h1>연습</h1>${who()}</div>
      ${alEntry()}
      ${weakSentCard()}
      ${checkPractice()}
      <div class="card"><b>약점 복습</b>${weak.length ? `<div class="list">${weak.map(f => `<div class="it"><span class="tag c en">${esc(f.target)} → ${esc(f.actual)}</span><span style="flex:1">${esc(f.diagnosis)}</span><button class="chip" style="flex:none" data-act="practice" data-s="${esc(f.target)}">연습</button></div>`).join("")}</div>`
        : `<p class="note" style="margin:0">같은 오류가 다른 날 3번 나오면 여기에 올라와요. 아직 없어요.</p>`}</div>
      <div class="card"><b>소리별 단어 연습</b><div class="grid-sounds">${order.map(s => { const k = C.sounds[s].kind === "consonant" ? "c" : "v";
        return `<button class="${k}" data-act="practice" data-s="${esc(s)}" ${unlocked.has(s) ? "" : "disabled"}>${esc(s)}<small>${k === "c" ? "자음" : "모음"}</small></button>`; }).join("")}</div>
      <p class="note" style="margin:0">배운 Day까지의 소리가 열려요. 연습 기록은 진도에 영향을 주지 않아요.</p></div>
    </div>${tabs("practice")}`;
  }

  function alEntry() {
    const A = ALP(); if (!A) return "";
    return `<a class="card" href="#al" style="gap:6px;text-decoration:none;color:inherit;border-color:var(--main)"><div style="display:flex;justify-content:space-between;align-items:center"><b>OPIc AL 문장 연습</b><span style="color:var(--main);font-weight:800;font-size:13px">열기 →</span></div>
      <span class="note" style="margin:0">주제별 ${A.topics.length}개 · 핵심별 ${A.skillOrder.length}개 · AL 문장 ${A.items.length}개 · 실전 모의 테스트 ${A.tests.length}회</span></a>`;
  }
  // 점검한 날이 있으면 '안정'이 아닌 소리를 맨 위에 모아 보여줘요
  function checkPractice() {
    const d = C.days.find(x => x.dayType === "check" && Store.dayState(x.day).check);
    if (!d) return "";
    const r = checkResult(d.day), weak = r.all.filter(m => !(r.info[m] && r.info[m].stable));
    if (!weak.length) return `<div class="card"><b>Day ${d.day} 점검</b><p class="note" style="margin:0">17개 소리가 모두 '안정'이에요!</p></div>`;
    return `<div class="card"><div class="kv"><b>점검에서 '안정' 아닌 소리</b><span class="mut" style="font-size:13px">${r.stable.length} / ${r.all.length} 안정</span></div>
      <div class="grid-sounds">${weak.map(m => { const k = C.sounds[m].kind === "consonant" ? "c" : "v", x = r.info[m];
        return `<button class="${k}" data-act="practice" data-s="${esc(m)}">${esc(m)}<small>${x ? x.score + "점" : "안 함"}</small></button>`; }).join("")}</div>
      <p class="note" style="margin:0">${STABLE_AT}점 이상이 '안정'이에요. 연습 점수는 점검 결과를 바꾸지 않아요.</p></div>`;
  }

  // ---------- 기록 ----------
  function vRecords() {
    const seg = C.weekly ? `<div class="seg" role="tablist">${[["all", "연습 기록"], ["para", "문단 성장"]].map(([k, t]) => `<button class="${(ui.recTab || "all") === k ? "on" : ""}" role="tab" aria-selected="${(ui.recTab || "all") === k}" data-act="recTab" data-tab="${k}">${t}</button>`).join("")}</div>` : "";
    if (ui.recTab === "para") return vParaGrowth(seg);
    const l = L(), at = l.attempts;
    const sent = at.filter(a => a.type === "sentence"), avg = arr => arr.length ? Math.round(arr.reduce((x, a) => x + a.score, 0) / arr.length) : "-";
    const bySound = {}; at.filter(a => a.type === "words").forEach(a => { (bySound[a.sound] = bySound[a.sound] || []).push(a); });
    const recent = at.slice(-8).reverse();
    const errs = Object.entries(l.errorLog).sort((a, b) => b[1].length - a[1].length).slice(0, 5);
    const TYPE = { words: "단어", sentence: "문장", speaking: "말하기", para: "문단" };
    return `<div class="screen">
      <div class="top"><h1>기록</h1><div class="bar" style="gap:8px"><span class="pill dark">${Store.completedCount()}일 완료</span>${who()}</div></div>
      ${seg}
      <div class="card" style="display:grid;grid-template-columns:repeat(3,1fr);text-align:center;gap:6px"><div><span class="mut" style="font-size:12px">시도</span><div class="big-num">${at.length}</div></div><div><span class="mut" style="font-size:12px">문장 평균</span><div class="big-num">${avg(sent)}</div></div><div><span class="mut" style="font-size:12px">연속</span><div class="big-num">${streak()}일</div></div></div>
      <div class="card"><b>소리별 평균</b>${Object.keys(bySound).length ? `<div class="list">${Object.entries(bySound).map(([s, a]) => `<div class="it"><span class="en" style="font-size:18px;font-weight:800;width:32px">${esc(s)}</span><div class="prog" style="flex:1;height:8px"><i style="width:${avg(a)}%"></i></div><span class="s">${avg(a)}</span></div>`).join("")}</div>` : '<p class="note" style="margin:0">단어를 따라 말하면 소리별 점수가 쌓여요.</p>'}</div>
      <div class="card"><b>자주 나온 오류</b>${errs.length ? `<div class="list">${errs.map(([k, d]) => `<div class="it"><span class="tag c en">${esc(k.replace(">", " → "))}</span><span>${esc((C.feedback[k] || {}).diagnosis || "")}</span><span class="s" style="font-size:13px">${d.length}일</span></div>`).join("")}</div>` : '<p class="note" style="margin:0">아직 없어요.</p>'}</div>
      <div class="card"><b>최근 연습</b>${recent.length ? `<div class="list">${recent.map(a => `<div class="it"><span class="tag ${a.type === "sentence" ? "l" : "v"}">${TYPE[a.type] || a.type}</span><span class="en" style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(a.text || (a.week ? `주간 문단 Day ${a.week}` : "Day " + a.day))}</span><span class="s">${a.score != null ? a.score : a.words != null ? a.words + "단어" : a.seconds + "초"}</span></div>`).join("")}</div>` : '<p class="note" style="margin:0">오늘 첫 연습을 시작해보세요.</p>'}</div>
    </div>${tabs("records")}`;
  }

  // ---------- 설정 ----------
  function vSettings() {
    const l = L();
    return `<div class="screen">
      <div class="bar"><a class="icon-btn" href="#home" aria-label="닫기">${ICON.close}</a><h1 style="font-size:22px">설정</h1></div>
      <div class="card"><div class="kv"><span class="mut">학습자</span><b style="font-size:16px">${esc(l.name)}</b></div><div class="kv"><span class="mut">시작일</span><b style="font-size:16px">${esc(l.startDate)}</b></div><div class="kv"><span class="mut">끝나는 날</span><b style="font-size:16px">${iso(endDate())}</b></div></div>
      <a class="btn ghost" href="#setup">시작일 바꾸기</a>
      <button class="btn ghost" data-act="logout">다른 이름으로 들어가기</button>
      <div class="grow"></div>
      <p class="note">저장 위치: ${CFG.apiUrl ? (Store.online === false ? "구글 시트 (지금 연결 안 됨, 이 기기에 모아뒀다가 보내요)" : "구글 시트") : "이 기기 브라우저 (테스트 모드)"} · 채점: ${CFG.scoring === "mock" ? "테스트 채점" : "Azure"}</p>
      <a class="note center" href="#admin">관리자 화면</a>
    </div>`;
  }

  // ---------- 관리자 ----------
  function vAdmin() {
    if (!ui.adminOk) return `<div class="screen">
      <div class="bar"><a class="icon-btn" href="#${L() ? "settings" : "login"}" aria-label="닫기">${ICON.close}</a><h1 style="font-size:22px">관리자</h1></div>
      <div class="card"><label class="field" for="adminPw">관리자 비밀번호<input id="adminPw" type="password" autocomplete="current-password"></label><button class="btn" data-act="adminIn">확인</button>
      <p class="note" style="margin:0">${CFG.apiUrl ? "Apps Script 스크립트 속성에 넣은 ADMIN_PASSWORD로 확인해요." : "아직 시트에 연결되지 않아 아무 값이나 들어가요."}</p></div></div>`;
    const u = ui.admin.usage, F = CFG.freeTier;
    const sttPct = Math.min(100, Math.round(100 * u.sttSeconds / F.sttSeconds)), ttsPct = Math.min(100, Math.round(100 * u.ttsChars / F.ttsChars));
    const ls = ui.admin.learners;
    return `<div class="screen">
      <div class="bar"><a class="icon-btn" href="#${L() ? "settings" : "login"}" aria-label="닫기">${ICON.close}</a><h1 style="font-size:22px">관리자</h1></div>
      <div class="card"><div class="kv"><b>이번 달 Azure 사용량</b><span class="mut" style="font-size:12px">무료 기준</span></div>
        <div><div class="kv"><span>발음 평가</span><span class="en" style="font-weight:800">${Math.round(u.sttSeconds / 60)}분 / ${F.sttSeconds / 60}분</span></div><div class="prog"><i style="width:${sttPct}%"></i></div></div>
        <div><div class="kv"><span>원어민 음성</span><span class="en" style="font-weight:800">${u.ttsChars.toLocaleString()} / ${F.ttsChars.toLocaleString()}자</span></div><div class="prog"><i style="width:${ttsPct}%"></i></div></div>
        <p class="note" style="margin:0">무료 등급(F0) 기준이에요. 넘으면 Azure가 거절해서 그달은 테스트 채점으로 바뀌고, 다음 달 1일에 다시 돼요. ${ui.admin.local ? "지금 숫자는 이 기기 기준이에요." : "숫자는 구글 시트 usage 탭 기준이에요."}</p></div>
      <div class="card"><b>학습자</b><div class="list">${ls.length ? ls.map(l => { const c = l.completed;
        return `<div class="it"><b>${esc(l.name)}</b><span class="mut" style="font-size:12px">시작 ${esc(l.startDate || "-")}</span><span class="s">${c}/${CFG.totalDays}</span>${ui.confirmDel === l.name ? `<button class="chip" style="flex:none;color:var(--c)" data-act="delYes" data-name="${esc(l.name)}">삭제 확인</button>` : `<button class="chip" style="flex:none" data-act="delAsk" data-name="${esc(l.name)}">삭제</button>`}</div>`; }).join("") : '<p class="note">아직 없어요.</p>'}</div></div>
    </div>`;
  }

  // ---------- 라우터 ----------
  const VIEWS = { login: vLogin, setup: vSetup, home: vHome, learn: vLearn, feedback: () => (fb && fb.result && fb.result.mock && CFG.scoring === "azure" ? `<div class="banner">이번 결과는 테스트 채점이에요. Azure 채점이 잠깐 안 됐어요(연결 문제이거나 이번 달 무료 사용량을 넘었을 때). 한 번 더 해볼까요?</div>` : "") + vFeedback(), done: vDone, schedule: vSchedule, calendar: vCalendar, practice: vPractice, al: vAl, records: vRecords, settings: vSettings, admin: vAdmin };
  let route = "home";
  function go(r) { if (location.hash !== "#" + r) location.hash = r; else { route = r; render(); } }
  function resolve() {
    let r = (location.hash || "").slice(1) || "home";
    if (!VIEWS[r]) r = "home";
    if (r !== "admin" && !L()) r = "login";
    else if (r !== "admin" && r !== "login" && !L().startDate) r = "setup";
    if ((r === "learn" || r === "feedback") && !flow) r = "home";
    if (r === "done" && !flow) r = "home";
    return r;
  }
  function render() {
    route = resolve();
    app.innerHTML = VIEWS[route]();
    if (route === "setup") bindSetup();
    const sc = app.querySelector(".screen"); if (sc) sc.scrollTop = 0;
  }
  window.addEventListener("hashchange", () => { if (route === "admin") ui.adminOk = ui.adminOk; render(); });

  // ---------- 동작 ----------
  const ACT = {
    pick: async el => { el.disabled = true; await Store.selectAsync(el.dataset.name); if (Store.online === false) toast("시트에 연결하지 못해 이 기기 기록으로 열었어요"); go("home"); },
    addName: async () => { const v = document.getElementById("newName").value.trim(); if (!v) { toast("이름을 적어 주세요"); return; } await Store.selectAsync(v); go(L().startDate ? "home" : "setup"); },
    saveStart: () => { const v = document.getElementById("startDate").value; if (!v) { toast("날짜를 골라 주세요"); return; } Store.setStartDate(v); go("home"); },
    say: el => { if (!Tts.speak(el.dataset.text, el.dataset.rate ? +el.dataset.rate : undefined)) toast("이 브라우저는 음성 재생을 지원하지 않아요"); },
    sayPair: el => { Tts.speak(el.dataset.a + ". " + el.dataset.b, 0.7); },
    startFlow: el => startFlow(+el.dataset.day),
    next: () => nextStep(),
    pickPair: el => { ui.picked = el.dataset.k; render(); },
    pairNext: () => { const pairs = snd(flowStage().sym).minimalPairs; ui.picked = null; if (flow.i < pairs.length - 1) { flow.i++; render(); } else { flow.i = 0; ui.order = null; flow.step++; render(); } },
    mic: () => onMic(),
    skipWord: () => advanceWord(),
    showSample: () => { ui.showSample = true; render(); },
    mockKo: () => { ui.showKo = !ui.showKo; render(); },
    mockSkip: () => { flow.q = (flow.q || 0) + 1; ui.mockLast = "건너뛰었어요."; ui.showKo = false; render(); },
    finishDay: () => { if (ui.prec) return; nextStep(); },
    pStep: el => { if (ui.prec || ui.pbusy) return; const s = +el.dataset.s; ui.pstep = s; if (s !== 3) ui.pres = null; render(); },
    pRec: el => pRecord(el.dataset.k),
    pPeek: el => { const i = +el.dataset.i; ui.ppeek = ui.ppeek === i ? null : i; render(); },
    pPlay: el => { const k = el.dataset.k; const u = k ? ui.slotRec && ui.slotRec[k] && ui.slotRec[k].url : ui.pres && ui.pres.rec && ui.pres.rec.url; if (u) Recorder.play(u); },
    pRetry: () => { ui.pres = null; render(); },
    pCmp: () => { ui.pcmp = !ui.pcmp; render(); },
    wkGo: el => startWeek(+el.dataset.day),
    wkNext: () => { if (ui.prec || ui.pbusy) return; flow.wi++; ui = {}; if (flow.wi >= weekParts(weeklyFor(flow.week)).length) saveWeek(); render(); },
    wkPlay: el => playStored(+el.dataset.day, el.dataset.part),
    wkBoth: async el => { if (await playStored(+el.dataset.a, "fixed")) { await new Promise(r => setTimeout(r, 600)); await playStored(+el.dataset.b, "fixed"); } },
    recTab: el => { ui.recTab = el.dataset.tab; render(); },
    goGrowth: () => { flow = null; ui = { recTab: "para" }; go("records"); },
    tab: el => { ui.tab = el.dataset.tab; render(); if (ui.tab === "cmp") loadFbCompare(); },
    playBoth: async () => { if (!fb || !fb.rec) return; const u = await nativeUrl(fbText()); if (u) await Recorder.play(u); else await speakAndWait(fbText()); await new Promise(r => setTimeout(r, 300)); await Recorder.play(fb.rec.url); },
    shadow: () => startShadow(),
    shPlay: async el => { const sh = ui.shadow; if (!sh) return; const w = el.dataset.who, text = curSent().s.text;
      if (w !== "mine") { if (sh.url) await Recorder.play(sh.url); else await speakAndWait(text); }
      if (w === "both") await new Promise(r => setTimeout(r, 300));
      if (w !== "native") await Recorder.play(sh.mine.url); },
    playMine: () => fb && fb.rec && Recorder.play(fb.rec.url),
    retry: () => { ui = { tab: "sag" }; go("learn"); },
    backLearn: () => { ui = {}; go("learn"); },
    fbNext: () => {
      if (flow && flow.free && ui.freeBack) { ui = {}; go("learn"); return; }
      if (fb.step === "words") {
        // 60점 미만이면 이 단어를 재훈련 목록에 넣어서 끝에 한 번 더 해요
        if (fb.mainScore < RETRAIN_BELOW && !flow.redoList && !fb.check) { flow.redo = flow.redo || []; if (!flow.redo.includes(flow.i)) flow.redo.push(flow.i); }
        advanceWord();
      } else if (fb.step === "sentence" && flow.sents && (flow.k || 0) < flow.sents.length - 1) { flow.k = (flow.k || 0) + 1; ui = {}; go("learn"); }
      else { ui = {}; go("learn"); setTimeout(nextStep, 0); }
    },
    peek: () => { ui.peek = !ui.peek; render(); },
    sentNext: () => { ui = {}; if (flow.sents && (flow.k || 0) < flow.sents.length - 1) { flow.k = (flow.k || 0) + 1; render(); } else nextStep(); },
    retrain: () => { const t = fbText(); ui = { tab: "sag" }; go("learn"); Tts.speak(t, 0.8); },
    goto: el => go(el.dataset.to),
    dayPeek: el => { ui.dayPeek = +el.dataset.n; ui.peekSample = false; render(); },
    peekClose: () => { ui.dayPeek = null; ui.peekSample = false; render(); },
    peekSample: () => { ui.peekSample = !ui.peekSample; render(); },
    freeNav: el => freeNav(+el.dataset.d),
    freeDetail: () => { const r = flow.res && flow.res[flow.k || 0]; if (!r) return; fb = r; ui = { tab: "sag", freeBack: true }; go("feedback"); },
    peekRec: el => { const n = +el.dataset.n, i = +el.dataset.i, list = stageCheckRule(n) ? linkCheckSents(n) : daySentences(n);
      ui.dayPeek = null; startFree(list.map(x => Object.assign({}, x, { day: x.day || n })), i, `Day ${n} 문장 녹음 연습`, "calendar", n); },
    weakGo: el => { const list = weakSents(); if (!list.length) return; startFree(list, 0, "약한 문장 모아 연습", el.dataset.back || "practice", null); },
    weakOpen: () => { ui.weakOpen = !ui.weakOpen; render(); },
    peekRedo: el => { const n = +el.dataset.n; ui.dayPeek = null; startFlow(n); },
    month: el => { ui.month = new Date(ui.month.getFullYear(), ui.month.getMonth() + (+el.dataset.d), 1); render(); },
    practice: el => startPractice(el.dataset.s),
    alTab: el => { alTab = el.dataset.tab; ui.alOpen = null; try { localStorage.setItem("nativelab.alTab", alTab); } catch (e) {} render(); },
    alTrend: () => { ui.alTrend = !ui.alTrend; render(); },
    lecOpen: el => { ui.lecOpen = ui.lecOpen === el.dataset.k ? null : el.dataset.k; render(); },
    lecAll: () => { ui.lecAll = !ui.lecAll; render(); },
    alpGo: el => startAlp(el.dataset.id),
    alpNext: () => { if (ui.prec || ui.pbusy) return; const L = alpList(), i = L.findIndex(p => p.id === flow.alp), nx = L[i + 1];
      if (nx) { flow = { alp: nx.id, day: 120, si: 2, step: 0, i: 0 }; ui = {}; render(); window.scrollTo(0, 0); } else { const k = (alpById(flow.alp) || {}).topic; flow = null; ui = { alpOpen: k }; alTab = "para"; go("al"); } },
    alpTopic: el => { alTab = "para"; ui.alOpen = null; ui.alpOpen = el.dataset.key; try { localStorage.setItem("nativelab.alTab", alTab); } catch (e) {} render();
      setTimeout(() => { const n = document.getElementById("alp-" + el.dataset.key); if (n) n.scrollIntoView({ block: "start" }); }, 30); },
    alOpen: el => { ui.alOpen = ui.alOpen === el.dataset.k ? null : el.dataset.k; render(); },
    alGo: el => { if (flow && !flow.al && !flow.test && !flow.practice && flow.day && mockRule(flow.day)) { const N = mockRule(flow.day).questions.length; if ((flow.q || 0) >= N && !Store.isDayDone(flow.day)) { Store.completeStage(flow.day, "linking"); Store.completeDay(flow.day); } }
      startAl(el.dataset.kind, el.dataset.key, +el.dataset.i); },
    examOpen: el => { ui.examOpen = ui.examOpen === +el.dataset.no ? null : +el.dataset.no; render(); },
    examBack: () => { if (!lastExam) return; flow = lastExam; ui = {}; go("learn"); },
    testGo: el => startTest(+el.dataset.no),
    testStart: () => { flow.q = 0; flow.start = Date.now(); ui = { heard: 0 }; render(); playQ(testRule().questions[0]); },
    testPlayQ: () => { if (flow.q >= 0) playQ(testRule().questions[flow.q]); },
    testSkip: () => testAnswered(null),
    testLevel: el => { flow.level = el.dataset.l; ui = { heard: 0 }; render(); },
    testPlay: el => { const u = (flow.recs || {})[el.dataset.no]; if (u) Recorder.play(u); },
    logout: () => { Store.logout(); go("login"); },
    whoMenu: () => { ui.who = !ui.who; render(); },
    switchUser: () => { ui = {}; Store.logout(); go("login"); },
    exitApp: () => { ui = {}; Store.logout(); go("login"); setTimeout(() => toast("나갔어요. 기록은 저장돼 있어서 다시 들어오면 이어서 할 수 있어요"), 60); },
    adminIn: async () => {
      const pw = document.getElementById("adminPw").value; if (!pw) { toast("비밀번호를 적어 주세요"); return; }
      try { ui.admin = await Store.adminData(pw); ui.adminPw = pw; ui.adminOk = true; render(); }
      catch (e) { toast(e.message === "wrong-password" ? "비밀번호가 맞지 않아요" : e.message === "admin-password-not-set" ? "Apps Script에 ADMIN_PASSWORD를 먼저 넣어 주세요" : "서버에 연결하지 못했어요"); }
    },
    delAsk: el => { ui.confirmDel = el.dataset.name; render(); },
    delYes: async el => {
      try { await Store.adminDelete(ui.adminPw, el.dataset.name); ui.admin = await Store.adminData(ui.adminPw); ui.confirmDel = null; toast("삭제했어요"); render(); }
      catch (e) { toast("삭제하지 못했어요"); }
    }
  };
  function advanceWord() {
    const sym = flow.practice ? flow.sound : flowStage().sym, n = snd(sym).words.length;
    ui = {};
    if (flow.redoList) {
      // 재훈련 차례
      if (flow.ri < flow.redoList.length - 1) { flow.ri++; flow.i = flow.redoList[flow.ri]; go("learn"); render(); return; }
      flow.redoList = null; flow.redo = [];
    } else if (flow.i < n - 1) { flow.i++; go("learn"); render(); return; }
    else if (flow.redo && flow.redo.length) {
      // 목록을 다 돌면 60점 미만이었던 단어만 한 번 더
      flow.redoList = flow.redo.slice(); flow.redo = []; flow.ri = 0; flow.i = flow.redoList[0];
      toast(`60점이 안 된 단어 ${flow.redoList.length}개를 다시 훈련해요`);
      go("learn"); render(); return;
    }
    flow.i = 0; if (route !== "learn") location.hash = "learn"; nextStep();
  }
  app.addEventListener("click", e => {
    const el = e.target.closest("[data-act]"); if (!el || el.disabled) return;
    const f = ACT[el.dataset.act]; if (f) { e.preventDefault(); f(el); }
  });
  // 상세 페이지에서 옆으로 밀면 이전·다음 문장으로 가요
  let swipe = null;
  app.addEventListener("touchstart", e => { swipe = route === "learn" && flow && flow.free && e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
  app.addEventListener("touchend", e => { if (!swipe) return; const t = e.changedTouches[0], dx = t.clientX - swipe.x, dy = t.clientY - swipe.y; swipe = null;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 50) freeNav(dx < 0 ? 1 : -1); }, { passive: true });
  // 메뉴 바깥을 누르거나 Esc를 누르면 메뉴를 닫아요
  document.addEventListener("click", e => { if (ui && ui.who && !e.target.closest(".who")) { ui.who = false; render(); } });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && ui && ui.who) { ui.who = false; render(); } else if (e.key === "Escape" && ui && ui.dayPeek) { ui.dayPeek = null; render(); } });
  app.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "newName") ACT.addName(); });

  // ---------- 시작 ----------
  Promise.all([fetch(CFG.contentUrl).then(r => r.json()), Store.bootstrap()]).then(([j]) => { C = j; render(); })
    .catch(() => { app.innerHTML = `<div class="screen"><h1>콘텐츠를 불러오지 못했어요</h1><p class="note">${esc(CFG.contentUrl)} 파일이 있는지 확인해 주세요.</p></div>`; });
})();
