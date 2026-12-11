// 문단 훈련: 자유 답변(받아쓰기)을 5칸 틀로 나눠 보고, 빠진 칸·연결어·시제·멈춤·반복을 찾아요.
// 주간 문단 녹음은 이 기기 안(IndexedDB)에만 저장해요. 숫자 기록은 Store로 시트에 가요.
(function () {
  const STOP = new Set("the a an and or but so to of in on at for with from by is are was were be been am i you he she it we they my your our their me him her them this that these those there here have has had do does did not no just very really also than then when what which who how about like into out up down over more most some any all one two can could will would should get got go went make made take took because if as its it's i'm don't didn't".split(" "));
  const CONNECT = ["because", "so", "although", "though", "which", "when", "while", "but", "then", "after that", "however", "actually", "also", "since", "if", "that's why", "on the other hand", "for example", "for instance", "by the time", "especially", "anyway", "first", "second", "finally", "besides", "as a result", "on top of that", "even though", "plus", "in the end", "back then", "these days"];
  const RESTATE = ["so basically", "so in the end", "long story short", "the point is", "basically,", "in short", "in other words", "what i mean is", "in a word", "so even though", "so instead of", "so for me", "so it's", "so it was", "so something", "so yeah, it"];
  const FEEL = ["i'll never forget", "since then, i", "my favorite is definitely", "i was relieved", "it was so", "i thought to myself", "i still get", "i worry", "i was so", "i felt", "i'm proud", "i'm thankful", "i'm really", "it was the best", "it felt", "honestly", "to be honest", "i feel", "i felt", "i realized", "i learned", "i was so", "i'm so", "proud", "i think that's", "personally", "looking back", "it made me", "i still remember", "i'm really happy", "i'm happy", "i love", "i miss", "i really like", "it worries me", "i was really", "in my opinion", "i believe"];
  const CLOSE = ["that's", "all in all", "overall", "in the end", "anyway", "so yeah", "that's why", "since then", "now i", "my goal", "i hope", "i can't imagine", "next time", "these days i", "from now on", "if you ever", "thank you", "thanks", "i'll", "i think that's"];
  const QSTART = ["could you", "can you", "do you", "is there", "are there", "how much", "how long", "what time", "when is", "where is", "where do", "what kind", "would you", "is it", "does it", "can i", "could i", "i was wondering", "do you happen", "which", "what's", "how about"];
  const SOLVE = ["would it be possible", "how about", "instead", "could we", "could i", "could you", "if that doesn't", "if not", "if you can't", "maybe", "what if", "another option", "or we could", "or i could", "alternatively", "or,", "if neither"];
  const CONFIRM = ["so ", "okay", "got it", "let me make sure", "just to", "so,", "alright", "i see", "great"];
  const PLEASE = ["appreciate", "please", "let me know", "could you let me", "i'd be grateful", "could you also"];
  const THANKS = ["thank", "thanks", "have a good", "see you", "bye"];
  const PAST_IRR = "was were went had did got saw made took came felt thought said told found left bought ate ran began knew became gave kept met paid put sat slept spent stood wore won wrote broke brought caught chose drove fell flew forgot heard lost meant sold sent taught understood woke could tried stayed used".split(" ");

  const norm = t => " " + String(t || "").toLowerCase().replace(/[“”]/g, '"').replace(/’/g, "'") + " ";
  const hasAny = (t, list) => list.some(k => t.includes(k));
  const hits = (t, list) => list.filter(k => new RegExp("(^|[^a-z'])" + k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").trim() + "($|[^a-z'])").test(t));
  const words = t => norm(t).replace(/[^a-z' ]/g, " ").split(/\s+/).filter(Boolean);
  const splitSents = t => String(t || "").trim().split(/(?<=[.?!]["”’]?)\s+/).map(s => s.trim()).filter(s => words(s).length);
  const qType = typ => ({ past: "past", memorable: "memorable", origin: "origin", compare: "compare", roleask: "roleask", rolesolve: "rolesolve", unexpected: "unexpected", opinion: "unexpected" })[typ] || "describe";

  // 문장 하나하나를 5칸 중 하나로 나눠요 (순서는 앞→뒤로만 가요)
  const startsAny = (l, list) => list.some(k => l.trim().startsWith(k.trim()));
  const META_Q = ["a few questions", "some questions", "ask you a", "ask you some", "ask a few"];
  function assign(sents, typ) {
    const n = sents.length, slot = new Array(n).fill(1);
    if (!n) return slot;
    const L = sents.map(norm);
    if (typ === "mini" || typ === "miniRole") { sents.forEach((_, i) => { slot[i] = i === 0 ? 0 : i === n - 1 && n >= 3 ? 2 : 1; }); return slot; }
    if (typ === "react") { sents.forEach((_, i) => { slot[i] = Math.min(4, Math.floor(i * 5 / n)); }); return slot; }
    if (typ === "roleask") {
      let q = 0;
      sents.forEach((s, i) => {
        const l = L[i], isQ = !hasAny(l, META_Q) && (/\?\s*$/.test(s) || startsAny(l, QSTART));
        const prev = i ? slot[i - 1] : 0;
        if (i === 0) slot[i] = 0;
        else if ((i === n - 1 && n >= 5) || (hasAny(l, THANKS) && i >= n - 2)) slot[i] = 4;
        else if (prev >= 3) slot[i] = 3;
        else if (isQ) { q++; slot[i] = q <= 2 ? 1 : 2; }
        else if (q >= 2 && startsAny(l, ["okay", "so,", "so ", "got it", "alright", "just to", "let me make sure"])) slot[i] = 3;
        else slot[i] = q === 0 ? 0 : q <= 2 ? 1 : 2;
      });
      return slot;
    }
    if (typ === "rolesolve") {
      const isP = L.map(l => hasAny(l, PLEASE)), isS = L.map((l, i) => i > 0 && !isP[i] && hits(l, SOLVE).length > 0);
      const firstS = isS.indexOf(true); let k = 0, after = false;
      sents.forEach((_, i) => {
        if (firstS < 0 || i < firstS) { slot[i] = 0; return; }
        if (isS[i] && !after) { k++; slot[i] = k === 1 ? 1 : 2; return; }
        if (hasAny(L[i], THANKS) && i >= n - 2) { slot[i] = 4; after = true; return; }
        if (isP[i] || after) { slot[i] = 3; after = true; return; }
        slot[i] = k <= 1 ? 1 : 2;
      });
      return slot;
    }
    // 점수표 + 단조 증가 DP
    const sc = (i, k) => {
      const l = L[i], p = n > 1 ? i / (n - 1) : 0, wl = words(sents[i]).length;
      if (k === 0) return i === 0 ? 3 : i === 1 && wl <= 16 && !hasAny(l, ["for example", "when i", "first,"]) && /^ ?(it's|it is|i |i'm|my |this |that |there)/.test(l.trim() + " ") && p < 0.3 ? 0.5 : -3;
      if (k === 1) return p > 0.6 ? 0.5 : 1;
      if (k === 2) return startsAny(l, RESTATE) || hasAny(l, ["in short", "in other words", "what i mean", "in a word"]) ? (p > 0.3 ? 3 : 0.5) : /^so[ ,]/.test(l.trim()) && p > 0.55 ? 2 : p > 0.5 ? -0.5 : -2;
      if (k === 3) return hasAny(l, FEEL) && p > 0.4 ? 2.5 : startsAny(l, ["but there's", "but ", "also,", "on the other hand", "the downside", "however"]) && p > 0.6 ? 1.5 : p > 0.5 ? 0 : -2;
      if (startsAny(l, ["to sum up", "all in all", "so overall", "overall", "in a nutshell", "so all in all"]) && p > 0.7) return 3;
      return i === n - 1 ? (n >= 4 ? 3.5 : -1) : hasAny(l, CLOSE) && p > 0.75 ? 1 : p > 0.8 ? 0 : -2;
    };
    const NEG = -1e9, best = Array.from({ length: n }, () => new Array(5).fill(NEG)), from = Array.from({ length: n }, () => new Array(5).fill(0));
    for (let k = 0; k < 5; k++) best[0][k] = sc(0, k);
    for (let i = 1; i < n; i++) for (let k = 0; k < 5; k++) {
      let b = NEG, bj = 0; for (let j = 0; j <= k; j++) if (best[i - 1][j] > b) { b = best[i - 1][j]; bj = j; }
      best[i][k] = b + sc(i, k); from[i][k] = bj;
    }
    let k = 0; for (let j = 1; j < 5; j++) if (best[n - 1][j] > best[n - 1][k]) k = j;
    for (let i = n - 1; i >= 0; i--) { slot[i] = k; k = from[i][k]; }
    return slot;
  }

  // ev: AzureFree 결과 {segs:[{text, words:[{w, acc, off, dur}]}]}, model: 문단 데이터 {type, labels, slots, keyWords, words, targetSeconds}
  function analyze(model, ev, seconds) {
    const sec = Math.round(seconds || 0), typ = model.type;
    const out = { sec, target: model.targetSeconds || 90, goalW: model.words || 110, labels: model.labels };
    if (!ev || ev.failed || !ev.segs) { out.noText = true; return out; }
    const text = ev.segs.map(s => s.text).join(" ").trim(), low = norm(text), toks = words(text);
    if (!toks.length) { out.noText = true; out.empty = true; return out; }
    out.text = text; out.wc = toks.length; out.wpm = Math.round(out.wc / Math.max(1, sec) * 60);
    const sents = splitSents(text), slot = assign(sents, typ);
    out.sents = sents.map((t, i) => ({ t, slot: slot[i] }));
    out.missing = model.labels.map((_, k) => k).filter(k => !slot.includes(k));
    // 이유·예시 칸이 한두 문장뿐이면 '얇음'
    out.thin = typ !== "roleask" && typ !== "rolesolve" && slot.filter(x => x === 1).length > 0 && slot.filter(x => x === 1).length < 3 ? 1 : null;
    out.conn = hits(low, CONNECT);
    const modelConn = hits(norm(model.slots.join(" ")), CONNECT);
    out.connMissed = modelConn.filter(k => !out.conn.includes(k)).slice(0, 6);
    out.keys = (model.keyWords || []).map(k => { const kk = norm(k.replace(/~/g, " ")).trim().split(/\s+/).filter(Boolean); return { k, used: kk.length ? low.replace(/[^a-z' ]/g, " ").includes(kk.join(" ")) : false }; });
    // 멈춤: 단어 사이 3초 이상
    const ws = []; ev.segs.forEach(s => (s.words || []).forEach(w => { if (w.off != null) ws.push(w); }));
    out.pauses = [];
    for (let i = 1; i < ws.length; i++) { const gap = (ws[i].off - (ws[i - 1].off + (ws[i - 1].dur || 0))) / 1e7; if (gap >= 3) out.pauses.push({ after: ws[i - 1].w, before: ws[i].w, s: Math.round(gap) }); }
    out.pauseKnown = ws.length > 0;
    if (ws.length) { const last = ws[ws.length - 1]; const sp = Math.round((last.off + (last.dur || 0)) / 1e7); if (sp > 5 && sp <= sec + 2) { out.sec = sp; out.wpm = Math.round(out.wc / Math.max(1, sp) * 60); } }
    // 같은 단어 반복
    const cnt = {}; toks.forEach(w => { if (w.length >= 4 && !STOP.has(w)) cnt[w] = (cnt[w] || 0) + 1; });
    out.repeats = Object.entries(cnt).filter(([, n]) => n >= 4).sort((a, b) => b[1] - a[1]).slice(0, 4);
    // 시제
    const past = toks.filter(w => /ed$/.test(w) && w.length > 3).length + toks.filter(w => PAST_IRR.includes(w)).length + (low.match(/\b(didn't|wasn't|weren't|couldn't)\b/g) || []).length;
    const pres = toks.filter(w => ["am", "is", "are", "do", "does", "have", "has"].includes(w)).length + (low.match(/\b(don't|doesn't|i'm|it's)\b/g) || []).length;
    out.tense = { past, pres, ratio: past / Math.max(1, past + pres) };
    const qt = qType(typ), issues = [];
    if (["past", "memorable", "origin"].includes(qt) && out.tense.ratio < 0.6) issues.push({ key: "past", text: `과거 이야기인데 현재형이 많았어요(과거형 ${past}번, 현재형 ${pres}번). 이야기 부분은 끝까지 과거형으로 말해요.` });
    if (qt === "compare" && !(hits(low, ["used to", "back then", "in the past", "years ago", "when i was", "before"]).length && hits(low, ["these days", "nowadays", "now", "today", "currently"]).length)) issues.push({ key: "compare", text: "비교가 한쪽만 나왔어요. 'used to / back then ~' 과 'these days / now ~'를 둘 다 말해요." });
    const first = sents[0] || "";
    if (typ !== "roleask" && typ !== "rolesolve" && words(first).length > 28) issues.push({ key: "first", text: "첫 문장이 길어요. 첫 5초에 질문에 대한 답을 한 줄로 먼저 말해요." });
    if (out.conn.length < 4) issues.push({ key: "connect", text: `연결어가 ${out.conn.length}종류예요. because, so, but, when, then으로 문장을 이어 한 문단처럼 말해요.` });
    if (out.repeats.length) issues.push({ key: "repeat", text: `같은 단어를 자주 썼어요: ${out.repeats.map(([w, n]) => `${w} ×${n}`).join(", ")}. 다른 말로 바꿔 봐요.` });
    if (out.pauses.length) issues.push({ key: "pause", text: `3초 넘게 멈춘 곳이 ${out.pauses.length}번 있었어요. 생각할 땐 'Well, let me think', 'you know'로 이어 가요.` });
    if (out.wc < out.goalW * 0.7) issues.push({ key: "length", text: `${out.wc}단어였어요. 목표는 ${out.goalW}단어 안팎이에요. 이유·예시 칸에 장면 하나를 더 넣어 봐요.` });
    out.issues = issues;
    if (window.Grade) { try { const g = Grade.answer({ type: qt, no: 2 }, ev, sec); out.pron = g.stats && g.stats.pron; out.flu = g.stats && g.stats.flu; } catch (e) {} }
    return out;
  }

  // ---------- 녹음 보관 (IndexedDB) ----------
  let dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error("no-idb"));
      const r = indexedDB.open("nativelab-rec", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("rec");
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  async function put(key, blob) { try { const d = await db(); await new Promise((res, rej) => { const tx = d.transaction("rec", "readwrite"); tx.objectStore("rec").put(blob, key); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); return true; } catch (e) { return false; } }
  async function get(key) { try { const d = await db(); return await new Promise((res) => { const r = d.transaction("rec").objectStore("rec").get(key); r.onsuccess = () => res(r.result || null); r.onerror = () => res(null); }); } catch (e) { return null; } }

  window.Para = { analyze, assign, splitSents, put, get };
})();
