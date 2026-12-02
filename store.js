// 저장소. 이 기기 localStorage에 먼저 쓰고, config.js의 apiUrl이 있으면 Apps Script(구글 시트)로도 보내요.
(function () {
  const KEY = "nativelab.v1";
  const API = () => (window.NL_CONFIG && window.NL_CONFIG.apiUrl) || "";
  let mem = null;

  function load() {
    if (mem) return mem;
    try { mem = JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { mem = null; }
    if (!mem) mem = { learners: {}, current: null, usage: { sttSeconds: 0, ttsChars: 0, month: monthKey() } };
    if (mem.usage.month !== monthKey()) mem.usage = { sttSeconds: 0, ttsChars: 0, month: monthKey() };
    return mem;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* 저장 불가: 메모리에만 */ } }
  function monthKey() { const d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1); }
  function today() { return isoDate(new Date()); }
  function isoDate(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function newLearner(name) { return { name, startDate: null, createdAt: today(), days: {}, attempts: [], errorLog: {}, weak: [] }; }

  // ---------- Apps Script 통신 ----------
  // text/plain 으로 보내면 브라우저가 사전 확인(CORS preflight)을 하지 않아 Apps Script와 바로 통해요.
  async function call(action, data) {
    const res = await fetch(API(), { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(Object.assign({ action }, data || {})) });
    const j = await res.json();
    if (!j.ok) throw new Error(j.error || "server-error");
    return j;
  }
  // 실패한 전송은 모아두었다가 다음에 다시 보내요.
  const QKEY = "nativelab.queue";
  let queue = []; try { queue = JSON.parse(localStorage.getItem(QKEY)) || []; } catch (e) {}
  let flushing = false, pushTimer = null, usageAcc = { sec: 0, chars: 0 }, usageTimer = null;
  function saveQueue() { try { localStorage.setItem(QKEY, JSON.stringify(queue)); } catch (e) {} }
  function enqueue(action, data, replaceKey) {
    if (!API()) return;
    if (replaceKey) queue = queue.filter(q => q.k !== replaceKey);
    queue.push({ action, data, k: replaceKey || null });
    saveQueue(); flush();
  }
  async function flush() {
    if (flushing || !queue.length || !API()) return;
    flushing = true;
    try {
      while (queue.length) { await call(queue[0].action, queue[0].data); queue.shift(); saveQueue(); }
      Store.online = true;
    } catch (e) { Store.online = false; setTimeout(flush, 15000); }
    flushing = false;
  }
  function pushState() {
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => {
      const l = Store.current(); if (!l) return;
      enqueue("save", { name: l.name, state: { startDate: l.startDate, days: l.days, errorLog: l.errorLog, weak: l.weak } }, "save:" + l.name);
    }, 600);
  }
  window.addEventListener("online", flush);

  const Store = {
    isoDate, today, online: null,
    remote() { return !!API(); },

    // 앱 시작 때: 시트의 이름 목록 받아오기
    async bootstrap() {
      if (!API()) return;
      try {
        const j = await call("learners");
        const s = load();
        j.learners.forEach(r => {
          const l = s.learners[r.name] || (s.learners[r.name] = newLearner(r.name));
          l.startDate = r.startDate || l.startDate; l.remoteCompleted = r.completed;
        });
        save(); Store.online = true; flush();
      } catch (e) { Store.online = false; }
    },
    // 이름을 고르면 시트에서 그 사람 기록을 불러와요. 안 되면 이 기기 기록으로 계속해요.
    async selectAsync(name) {
      const s = load();
      if (API()) {
        try {
          const j = await call("load", { name });
          const local = s.learners[name];
          const r = j.learner;
          // 이 기기에 아직 못 보낸 기록이 있으면 이 기기 것을 우선해요.
          const pending = queue.some(q => q.k === "save:" + name);
          s.learners[name] = pending && local ? local : Object.assign(newLearner(name), r);
          Store.online = true;
        } catch (e) { Store.online = false; if (!s.learners[name]) s.learners[name] = newLearner(name); }
      } else if (!s.learners[name]) s.learners[name] = newLearner(name);
      s.current = name; save();
      return s.learners[name];
    },

    learners() { return Object.values(load().learners); },
    current() { const s = load(); return s.current ? s.learners[s.current] : null; },
    select(name) { const s = load(); if (!s.learners[name]) s.learners[name] = newLearner(name); s.current = name; save(); return s.learners[name]; },
    logout() { load().current = null; save(); },
    removeLocal(name) { const s = load(); delete s.learners[name]; if (s.current === name) s.current = null; save(); },
    setStartDate(date) { const l = this.current(); l.startDate = date; save(); pushState(); },

    dayState(n) { const l = this.current(); return l.days[n] || (l.days[n] = { stages: {} }); },
    setDayInfo(n, key, val) { this.dayState(n)[key] = val; save(); pushState(); },
    completeStage(n, stage) { this.dayState(n).stages[stage] = true; save(); pushState(); },
    completeDay(n) { const d = this.dayState(n); d.completedAt = today(); save(); pushState(); },
    isDayDone(n) { const l = this.current(); return !!(l.days[n] && l.days[n].completedAt); },
    completedCount() { return Object.values(this.current().days).filter(d => d.completedAt).length; },
    nextDay(max) { for (let i = 1; i <= max; i++) if (!this.isDayDone(i)) return i; return null; },

    addAttempt(a) {
      const l = this.current();
      a.ts = Date.now(); a.date = today();
      l.attempts.push(a);
      if (l.attempts.length > 500) l.attempts.splice(0, l.attempts.length - 500);
      // 같은 오류가 다른 날 3번 나오면 약점 목록에
      let changed = false;
      (a.errors || []).forEach(k => {
        const dates = l.errorLog[k] || (l.errorLog[k] = []);
        if (!dates.includes(a.date)) { dates.push(a.date); changed = true; }
        if (dates.length >= 3 && !l.weak.includes(k)) l.weak.push(k);
      });
      save();
      enqueue("attempt", { name: l.name, attempt: a });
      if (changed) pushState();
    },
    addUsage(sec, chars) {
      const u = load().usage; u.sttSeconds += sec || 0; u.ttsChars += chars || 0; save();
      if (!API()) return;
      usageAcc.sec += sec || 0; usageAcc.chars += chars || 0;
      clearTimeout(usageTimer);
      usageTimer = setTimeout(() => { const d = { sec: Math.round(usageAcc.sec), chars: usageAcc.chars }; usageAcc = { sec: 0, chars: 0 }; if (d.sec || d.chars) enqueue("addUsage", d); }, 3000);
    },
    usage() { return load().usage; },

    // 관리자 (시트 연결 시 서버에서 비밀번호 확인)
    async adminData(password) {
      if (!API()) return { local: true, usage: load().usage, learners: this.learners().map(l => ({ name: l.name, startDate: l.startDate, completed: Object.values(l.days).filter(d => d.completedAt).length })) };
      return call("adminData", { password });
    },
    async adminDelete(password, name) {
      if (API()) await call("deleteLearner", { password, name });
      this.removeLocal(name);
    },
    async token() { if (!API()) return { enabled: false, reason: "no-server" }; return call("token"); },
    reset() { mem = null; try { localStorage.removeItem(KEY); } catch (e) {} }
  };
  window.Store = Store;
})();
