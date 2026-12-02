// 녹음 · 원어민 음성 · 채점 · 판정
(function () {
  // ---------- IPA를 음소 단위로 나누기 ----------
  const MULTI = ["aɪ", "eɪ", "oʊ", "aʊ", "ɔɪ", "tʃ", "dʒ"];
  function phonemes(ipa) {
    const s = ipa.replace(/[ˈˌ‿()\s.]/g, "").replace(/ɝ/g, "ɚ"); // 강세 있는 ɝ도 ɚ로 같이 채점
    const out = [];
    for (let i = 0; i < s.length;) {
      const two = s.slice(i, i + 2);
      if (MULTI.includes(two)) { out.push(two); i += 2; }
      else if (s[i + 1] === "ː") { out.push(s.slice(i, i + 2)); i += 2; }
      else { out.push(s[i]); i += 1; }
    }
    return out;
  }

  // ---------- 녹음 ----------
  const Recorder = {
    stream: null, rec: null, chunks: [], startedAt: 0, available: null, vad: null,
    // opts.auto = { silence: 말 끝난 뒤 기다릴 ms, max: 최대 ms, noSpeech: 말이 없을 때 포기할 ms, onEnd(reason) }
    async start(opts) {
      if (!navigator.mediaDevices || !window.MediaRecorder) { this.available = false; throw new Error("no-mic"); }
      try {
        this.stream = this.stream || await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      } catch (e) { this.available = false; throw new Error("no-mic"); }
      this.available = true;
      this.chunks = [];
      this.rec = new MediaRecorder(this.stream);
      this.rec.ondataavailable = e => e.data.size && this.chunks.push(e.data);
      this.rec.start();
      this.startedAt = Date.now();
      if (opts && opts.auto) this.watch(opts.auto);
    },
    // 말소리 감지: 주변 소음보다 확실히 큰 소리가 나오면 '말 시작', 그 뒤로 조용함이 이어지면 '말 끝'
    watch(a) {
      this.unwatch();
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ac = new AC(), src = ac.createMediaStreamSource(this.stream), an = ac.createAnalyser();
      an.fftSize = 1024; src.connect(an);
      const buf = new Float32Array(an.fftSize);
      let floor = 0.01, spoke = false, quietSince = 0, loudMs = 0, last = Date.now();
      const t0 = Date.now();
      const id = setInterval(() => {
        an.getFloatTimeDomainData(buf);
        let sum = 0; for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        const rms = Math.sqrt(sum / buf.length), now = Date.now(), dt = now - last; last = now;
        if (!spoke) floor = Math.min(Math.max(floor * 0.95 + rms * 0.05, 0.002), 0.05);
        const loud = rms > Math.max(0.02, floor * 3);
        if (loud) { loudMs += dt; quietSince = 0; if (loudMs > 120) spoke = true; }
        else { loudMs = Math.max(0, loudMs - dt); if (spoke && !quietSince) quietSince = now; }
        const el = now - t0;
        let why = null;
        if (spoke && quietSince && now - quietSince >= a.silence) why = "silence";
        else if (!spoke && el >= (a.noSpeech || 7000)) why = "no-speech";
        else if (el >= (a.max || 15000)) why = "max";
        if (why) { this.unwatch(); a.onEnd && a.onEnd(why); }
      }, 50);
      this.vad = { id, ac };
    },
    unwatch() {
      if (!this.vad) return;
      clearInterval(this.vad.id); this.vad.ac.close && this.vad.ac.close().catch(() => {});
      this.vad = null;
    },
    stop() {
      this.unwatch();
      return new Promise(resolve => {
        if (!this.rec) return resolve(null);
        this.rec.onstop = () => {
          const blob = new Blob(this.chunks, { type: this.rec.mimeType || "audio/webm" });
          resolve({ blob, url: URL.createObjectURL(blob), seconds: (Date.now() - this.startedAt) / 1000 });
          this.rec = null;
        };
        this.rec.stop();
      });
    },
    // 끝날 때까지 기다릴 수 있게 Promise를 돌려줘요
    play(url) {
      if (!url) return Promise.resolve();
      const a = new Audio(url);
      return new Promise(res => { a.onended = res; a.onerror = res; a.play().catch(res); });
    }
  };

  // ---------- 원어민 음성 (④ 전까지는 브라우저 음성) ----------
  const Tts = {
    voice: null,
    pick() {
      if (!("speechSynthesis" in window)) return null;
      const vs = speechSynthesis.getVoices().filter(v => /en[-_]US/i.test(v.lang));
      this.voice = vs.find(v => /Samantha|Jenny|Aria|Google US/i.test(v.name)) || vs[0] || null;
      return this.voice;
    },
    // Azure 원어민 음성을 먼저 쓰고, 안 되면 브라우저 음성으로 대신해요.
    speak(text, rate) {
      if (NL_CONFIG.scoring === "azure" && window.AzureTts && !this.azureOff) {
        if ("speechSynthesis" in window) speechSynthesis.cancel();
        window.AzureTts.speak(text, rate).catch(e => { console.warn("Azure TTS", e); if (/no-key|disabled|tts-off|free-tier/.test(String(e && e.message))) this.azureOff = true; this.browserSpeak(text, rate); });
        return true;
      }
      return this.browserSpeak(text, rate);
    },
    browserSpeak(text, rate) {
      if (!("speechSynthesis" in window)) return false;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "en-US"; u.rate = rate || 0.9;
      if (this.voice || this.pick()) u.voice = this.voice;
      speechSynthesis.speak(u);
      return true;
    }
  };
  if ("speechSynthesis" in window) speechSynthesis.onvoiceschanged = () => Tts.pick();

  // ---------- 채점: Azure 발음 평가와 같은 모양의 결과 ----------
  function rnd(a, b) { return Math.round(a + Math.random() * (b - a)); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  // 테스트 채점: 목표 소리에 일부러 흔한 오류를 섞어서 피드백 화면을 확인할 수 있게 해요.
  function mockAssess(words, targets, feedback) {
    const errorsFor = t => Object.values(feedback).filter(f => f.target === t && f.type !== "linking" && f.type !== "reduction").map(f => f.actual);
    let t = 100;
    const Words = words.map((w, wi) => {
      const ph = phonemes(w.ipa).map(p => {
        let score = rnd(78, 98), top = p;
        if (targets.includes(p)) {
          const r = Math.random();
          if (r < 0.5) score = rnd(72, 96);
          else if (r < 0.75) score = rnd(38, 58);
          else { const errs = errorsFor(p); if (errs.length) { top = pick(errs); score = rnd(20, 45); } }
        }
        const nbest = [{ Phoneme: top === "∅" ? "" : top, Score: top === p ? score : rnd(60, 85) }];
        if (top !== p) nbest.push({ Phoneme: p, Score: score });
        return { Phoneme: p, PronunciationAssessment: { AccuracyScore: score, NBestPhonemes: nbest } };
      });
      const dur = 2500000 + ph.length * 700000;
      const gap = wi && words[wi - 1].linkNext ? (Math.random() < 0.7 ? rnd(0, 300000) : rnd(1500000, 2500000)) : rnd(300000, 1200000);
      const Offset = t + gap; t = Offset + dur;
      const acc = Math.round(ph.reduce((a, p) => a + p.PronunciationAssessment.AccuracyScore, 0) / ph.length);
      return {
        Word: w.text.replace(/[.,?!]/g, ""), Offset, Duration: dur,
        PronunciationAssessment: { AccuracyScore: acc, ErrorType: "None",
          Feedback: { Prosody: { Break: { UnexpectedBreak: { Confidence: gap > 1200000 ? 0.85 : 0.1 } } } } },
        Phonemes: ph
      };
    });
    const acc = Math.round(Words.reduce((a, w) => a + w.PronunciationAssessment.AccuracyScore, 0) / Words.length);
    return { mock: true, NBest: [{ PronunciationAssessment: { AccuracyScore: acc, FluencyScore: rnd(60, 95), ProsodyScore: rnd(55, 92), CompletenessScore: 100 }, Words }] };
  }

  const Assessor = {
    async assess(words, targets, feedback, recording) {
      if (NL_CONFIG.scoring === "azure" && window.AzureAssess && recording) {
        try { return await window.AzureAssess(words, recording); }
        catch (e) {
          console.warn("Azure 채점", e);
          const m = String(e && e.message || e);
          if (m === "no-speech") { const r = mockAssess(words, targets, feedback); r.noSpeech = true; return r; }
          const r = mockAssess(words, targets, feedback); r.fallback = m; return r;
        }
      }
      await new Promise(r => setTimeout(r, 700));
      Store.addUsage(recording ? recording.seconds : 2, 0);
      return mockAssess(words, targets, feedback);
    }
  };

  // ---------- 판정 (설계서 4번) ----------
  // 1위가 목표 소리면 통과, 1위는 목표인데 점수 낮으면 불안정, 1위가 다른 소리이고 점수도 80 미만이면 대치
  const UNSTABLE_BELOW = 60, SURE_PASS = 80, BREAK_CONF = 0.75, BREAK_GAP_TICKS = 1200000; // 120ms
  const Judge = {
    phonemes,
    sounds(result, targets, feedback) {
      const words = result.NBest[0].Words;
      const items = [];
      words.forEach((w, wi) => w.Phonemes.forEach((p, pi) => {
        const pa = p.PronunciationAssessment;
        const top = (pa.NBestPhonemes && pa.NBestPhonemes[0]) ? pa.NBestPhonemes[0].Phoneme : p.Phoneme;
        let verdict = "pass", errorKey = null;
        // Azure는 점수가 높아도 1위 후보를 다른 기호로 줄 때가 있어요. 점수가 충분히 높으면 대치로 보지 않아요.
        if (top !== p.Phoneme && pa.AccuracyScore < SURE_PASS) {
          verdict = "substitution";
          const k = p.Phoneme + ">" + (top || "∅");
          errorKey = feedback[k] ? k : null;
        } else if (pa.AccuracyScore < UNSTABLE_BELOW) verdict = "unstable";
        items.push({ word: wi, index: pi, phoneme: p.Phoneme, heard: top || "∅", score: pa.AccuracyScore, verdict, errorKey, target: targets.includes(p.Phoneme) });
      }));
      return items;
    },
    links(result, tokens) {
      const words = result.NBest[0].Words, out = [];
      tokens.forEach((tk, i) => {
        if (!tk.linkNext || !words[i + 1]) return;
        const gap = words[i + 1].Offset - (words[i].Offset + words[i].Duration);
        const br = words[i + 1].PronunciationAssessment.Feedback;
        const conf = br && br.Prosody && br.Prosody.Break && br.Prosody.Break.UnexpectedBreak ? br.Prosody.Break.UnexpectedBreak.Confidence : 0;
        out.push({ after: i, gapMs: Math.max(0, Math.round(gap / 10000)), broken: conf >= BREAK_CONF || gap > BREAK_GAP_TICKS });
      });
      return out;
    },
    // 문장 점수: 정확도 35, 연음 20, 억양 25, 유창성 20
    sentenceScore(result, links) {
      const pa = result.NBest[0].PronunciationAssessment;
      const linkPct = links.length ? 100 * links.filter(l => !l.broken).length / links.length : 100;
      const parts = { accuracy: pa.AccuracyScore, linking: Math.round(linkPct), prosody: pa.ProsodyScore || 0, fluency: pa.FluencyScore || 0 };
      parts.total = Math.round(parts.accuracy * .35 + parts.linking * .20 + parts.prosody * .25 + parts.fluency * .20);
      return parts;
    }
  };

  window.Recorder = Recorder; window.Tts = Tts; window.Assessor = Assessor; window.Judge = Judge;
})();
