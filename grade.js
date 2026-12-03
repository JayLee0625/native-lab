// OPIc 예상 등급: 자유 답변(받아쓰기 + 발음 점수)을 보고 문항별 점수·오류·추가 학습을 만들어요.
// 공식 채점이 아니라 ACTFL/OPIc 등급 설명(문단 길이, 시제 조절, 연결, 과제 수행, 발음·유창성)을 따라 만든 추정이에요.
(function () {
  const PAST_IRR = "was were went had did got saw made took came felt thought said told found left bought ate ran began knew became gave kept met paid put sat slept spent stood wore won wrote broke brought caught chose drove fell flew forgot heard lost meant sold sent taught understood woke could would tried stayed used".split(" ");
  const PRESENT = "am is are do does have has can will".split(" ");
  const CONNECT = ["because", "so", "although", "though", "which", "when", "while", "but", "then", "after that", "however", "actually", "also", "since", "if", "that's why", "in addition", "on the other hand", "for example", "for instance", "by the time", "especially", "anyway", "first", "finally", "besides", "as a result", "on top of that"];
  const COMPARE_PAST = ["used to", "back then", "in the past", "years ago", "when i was", "before", "ago", "previously"];
  const COMPARE_NOW = ["these days", "nowadays", "now", "today", "currently", "recently", "compared to"];
  const OPINION = ["i think", "i believe", "in my opinion", "personally", "i feel", "for example", "for instance", "that's why", "in the long run", "on the other hand"];
  const SOLVE = ["would it be possible", "how about", "instead", "could we", "could i", "if that doesn't", "maybe we can", "what if", "another option", "or we could", "or i could", "alternatively", "i'm afraid", "i'm sorry"];
  const QSTART = ["could you", "can you", "do you", "is there", "are there", "how much", "how long", "what time", "when is", "where is", "what kind", "would you", "is it", "does it", "can i", "i was wondering", "do you happen"];

  const LEVELS = [["AL", 85], ["IH", 76], ["IM3", 68], ["IM2", 60], ["IM1", 52], ["IL", 42], ["NH", 30], ["NM", 0]];
  const ORDER = LEVELS.map(x => x[0]);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const count = (t, list) => list.reduce((n, k) => n + (t.match(new RegExp("\\b" + k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "g")) || []).length, 0);
  const has = (t, list) => list.filter(k => new RegExp("\\b" + k + "\\b").test(t));

  // 한 문항 분석 → { score, parts, issues:[{key, text, skill}], words, stats }
  function answer(q, ev, seconds) {
    const sec = Math.round(seconds || 0);
    if (!sec) return { skipped: true, score: 0, parts: null, issues: [{ key: "skip", text: "답하지 않았어요. 실제 시험에서 빈 답은 등급을 크게 낮춰요.", skill: null }], stats: { sec: 0, wc: 0 } };
    if (!ev || ev.failed) return { failed: true, score: null, parts: null, issues: [], stats: { sec } };
    const text = ev.segs.map(s => s.text).join(" ").trim(), low = " " + text.toLowerCase().replace(/[“”]/g, '"').replace(/’/g, "'") + " ";
    const toks = low.replace(/[^a-z' ]/g, " ").split(/\s+/).filter(Boolean), wc = toks.length;
    const types = new Set(toks).size, ttr = wc ? types / Math.sqrt(wc) : 0, longW = toks.filter(w => w.length >= 7).length / Math.max(1, wc);
    const sents = Math.max(1, (text.match(/[.?!](\s|$)/g) || []).length);
    let accN = 0, accS = 0; const bad = [];
    ev.segs.forEach(s => s.words.forEach(w => { if (w.acc == null) return; accN++; accS += w.acc; if (w.acc < 60 && w.w && w.w.length > 2 && !bad.includes(w.w.toLowerCase())) bad.push(w.w.toLowerCase()); }));
    const avgPa = k => { const xs = ev.segs.map(s => [s.pa[k], s.words.length]).filter(x => x[0] != null); const n = xs.reduce((a, x) => a + x[1], 0); return n ? xs.reduce((a, x) => a + x[0] * x[1], 0) / n : null; };
    const pron = accN ? accS / accN : avgPa("AccuracyScore") || 0, flu = avgPa("FluencyScore"), pros = avgPa("ProsodyScore");
    const wpm = wc / Math.max(1, sec) * 60;
    const conn = has(low, CONNECT).length;
    const issues = [];
    // 과제 수행
    let task = 100;
    const past = toks.filter(w => /ed$/.test(w) && w.length > 3).length + toks.filter(w => PAST_IRR.includes(w)).length + count(low, ["didn't", "wasn't", "weren't", "couldn't"]);
    const pres = toks.filter(w => PRESENT.includes(w)).length + count(low, ["don't", "doesn't", "i'm", "it's", "there's"]);
    const pastRatio = past / Math.max(1, past + pres);
    if (["past", "memorable", "origin"].includes(q.type)) {
      task = clamp(Math.round(pastRatio * 140), 0, 100);
      if (pastRatio < 0.6) issues.push({ key: "past", text: `과거 질문인데 현재형이 많았어요(과거형 ${past}번, 현재형 ${pres}번). 끝까지 과거형으로 말해요.`, skill: "past" });
    } else if (q.type === "compare") {
      const a = has(low, COMPARE_PAST).length, b = has(low, COMPARE_NOW).length;
      task = a && b ? 100 : a || b ? 60 : 30;
      if (!(a && b)) issues.push({ key: "compare", text: `비교가 한쪽만 나왔어요. '예전엔(used to, back then) ~ / 요즘은(these days, now) ~'을 둘 다 말해요.`, skill: "compare" });
    } else if (q.type === "roleask") {
      const nq = Math.max((text.match(/\?/g) || []).length, has(low, QSTART).length);
      task = clamp(Math.round(nq / 3 * 100), 0, 100);
      if (nq < 3) issues.push({ key: "roleask", text: `질문을 ${nq}개 했어요. 롤플레이는 질문 3~4개가 기준이에요.`, skill: "roleask" });
    } else if (q.type === "rolesolve") {
      const ns = has(low, SOLVE).length;
      task = clamp(Math.round(ns / 3 * 100), 0, 100);
      if (ns < 2) issues.push({ key: "solve", text: `대안 제시가 부족해요. 상황 설명 → 사과 → 대안 2~3개(Would it be possible ~? / If that doesn't work, ~).`, skill: "solve" });
    } else if (q.type === "unexpected") {
      const no = has(low, OPINION).length;
      task = clamp(Math.round(no / 2 * 100), 0, 100);
      if (no < 2) issues.push({ key: "opinion", text: `의견과 근거가 약해요. 'I think ~ because ~ / For example, ~ / That's why ~'로 의견·이유·예시를 넣어요.`, skill: q.no >= 14 ? "issue" : "opinion" });
    }
    // 길이·구성·어휘
    const goalW = q.no === 1 ? 70 : 120;
    const length = clamp(Math.round(Math.min(wc / goalW, sec / (q.no === 1 ? 50 : 80)) * 100), 0, 100);
    if (sec < 60 || wc < goalW * 0.6) issues.push({ key: "length", text: `${sec}초, ${wc}단어로 짧았어요. AL은 문항마다 1분 30초~2분, 10문장 안팎이에요.`, skill: "describe" });
    const structure = clamp(Math.round(conn / 5 * 60 + Math.min(sents, 8) / 8 * 40), 0, 100);
    if (conn < 3) issues.push({ key: "connect", text: `연결어가 ${conn}종류뿐이에요. because, although, which, so로 문장을 이어 한 문단처럼 말해요.`, skill: "connect" });
    const vocab = clamp(Math.round((ttr - 4) / 3.5 * 80 + longW * 150), 0, 100);
    if (vocab < 50 && wc > 30) issues.push({ key: "vocab", text: `같은 단어가 자주 반복됐어요. good·nice 대신 구체적인 형용사와 표현을 써 봐요.`, skill: "describe" });
    const delivery = Math.round(pron * 0.5 + (flu != null ? flu : pron) * 0.25 + (pros != null ? pros : pron) * 0.25);
    if (pron < 75 && bad.length) issues.push({ key: "pron", text: `발음이 흐린 단어: ${bad.slice(0, 6).join(", ")}`, skill: null, words: bad.slice(0, 6) });
    if (flu != null && flu < 65) issues.push({ key: "fluency", text: `멈춤이 길거나 잦았어요(유창성 ${Math.round(flu)}점). 생각할 땐 'Well, let me think'처럼 채우는 말을 써요.`, skill: "connect" });
    const parts = { delivery, length, structure, task, vocab };
    const score = Math.round(delivery * 0.3 + length * 0.2 + structure * 0.2 + task * 0.2 + vocab * 0.1);
    return { score, parts, issues, text, stats: { sec, wc, wpm: Math.round(wpm), conn, pron: Math.round(pron), flu: flu != null ? Math.round(flu) : null, pros: pros != null ? Math.round(pros) : null, pastRatio } };
  }

  // 전체 → 예상 등급과 'AL까지 필요한 것'
  function overall(qs, results) {
    const scored = results.filter(r => r && !r.failed);
    if (!scored.length) return null;
    const all = results.map(r => (r && r.score != null ? r.score : null)), known = all.filter(x => x != null);
    let score = Math.round(known.reduce((a, b) => a + b, 0) / known.length);
    const skipped = results.filter(r => r && r.skipped).length, failed = results.filter(r => r && r.failed).length;
    let lv = LEVELS.find(([, m]) => score >= m)[0];
    const caps = [];
    const cap = (max, why) => { if (ORDER.indexOf(lv) < ORDER.indexOf(max)) { lv = max; caps.push(why); } };
    const pastQs = qs.map((q, i) => [q, results[i]]).filter(([q, r]) => ["past", "memorable", "origin"].includes(q.type) && r && r.parts);
    const pastBad = pastQs.filter(([, r]) => r.issues.some(x => x.key === "past")).length;
    if (pastQs.length && pastBad / pastQs.length > 0.34) cap("IH", "과거 질문에서 시제가 자주 흔들려서 AL은 어려워요.");
    const secs = results.map(r => (r && r.stats ? r.stats.sec : 0)), avgSec = secs.reduce((a, b) => a + b, 0) / Math.max(1, secs.length);
    if (avgSec < 60) cap("IM2", "평균 답변이 1분보다 짧아서 IM2보다 높게 받기 어려워요.");
    if (skipped >= 3) cap("IM1", `빈 답이 ${skipped}개라서 IM1보다 높게 받기 어려워요.`);
    const rp = qs.map((q, i) => [q, results[i]]).filter(([q, r]) => (q.type === "roleask" || q.type === "rolesolve") && r && r.parts);
    if (rp.some(([, r]) => r.parts.task < 50)) cap("IH", "롤플레이 과제(질문하기·대안 제시)를 다 하지 못했어요.");
    const parts = ["delivery", "length", "structure", "task", "vocab"].reduce((o, k) => { const xs = scored.filter(r => r.parts).map(r => r.parts[k]); o[k] = xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0; return o; }, {});
    const tally = {};
    results.forEach((r, i) => (r && r.issues || []).forEach(x => { const t = tally[x.key] || (tally[x.key] = { key: x.key, skill: x.skill, n: 0, qs: [], text: x.text, words: [] }); t.n++; t.qs.push(qs[i].no); if (x.words) x.words.forEach(w => { if (!t.words.includes(w)) t.words.push(w); }); }));
    const top = Object.values(tally).sort((a, b) => b.n - a.n);
    return { level: lv, score, parts, caps, skipped, failed, top, next: ORDER[Math.max(0, ORDER.indexOf(lv) - 1)] };
  }

  window.Grade = { answer, overall, LEVELS };
})();
