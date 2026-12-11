// 녹음 · 원어민 음성 · 채점 · 판정
(function () {
  // ---------- IPA를 음소 단위로 나누기 ----------
  const MULTI = ["aɪ", "eɪ", "oʊ", "aʊ", "ɔɪ", "tʃ", "dʒ"];
  // 미국식 t(ɾ)와 어두운 l(ɫ)은 Azure가 t·l로 돌려줘요. 채점은 t·l로 하고, 판정은 아래 Judge에서 따로 해요.
  const NORM = { "ɾ": "t", "ɫ": "l" };
  function phonemes(ipa) { return rawPhonemes(ipa).map(p => NORM[p] || p); }
  function rawPhonemes(ipa) {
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
      // 한 번 받은 마이크가 끊겼으면(화면 잠금·블루투스 전환 등) 새로 받아요
      const live = s => s && s.getAudioTracks().some(t => t.readyState === "live" && t.enabled && !t.muted);
      if (this.stream && !live(this.stream)) { try { this.stream.getTracks().forEach(t => t.stop()); } catch (e) {} this.stream = null; }
      try {
        this.stream = this.stream || await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      } catch (e) { this.available = false; throw new Error("no-mic"); }
      this.available = true;
      // 앞 녹음이 화면 이동 등으로 안 끝났으면 먼저 멈춰요(마이크가 계속 켜져 있지 않게)
      this.unwatch();
      if (this.rec && this.rec.state !== "inactive") { try { this.rec.onstop = null; this.rec.stop(); } catch (e) {} }
      this.chunks = [];
      this.rec = new MediaRecorder(this.stream);
      const chunks = this.chunks, rec = this.rec;
      rec.ondataavailable = e => e.data.size && chunks.push(e.data);
      this.rec.start();
      this.startedAt = Date.now();
      this.heard = false; this.peak = 0;
      if (opts && opts.auto) this.watch(opts.auto);
    },
    // 말소리 감지: 주변 소음보다 확실히 큰 소리가 나오면 '말 시작', 그 뒤로 조용함이 이어지면 '말 끝'.
    // 감지가 안 돼도 녹음은 버리지 않아요(채점 서버가 최종 판단).
    watch(a) {
      this.unwatch();
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ac = new AC(), src = ac.createMediaStreamSource(this.stream), an = ac.createAnalyser();
      if (ac.state === "suspended" && ac.resume) ac.resume().catch(() => {});
      an.fftSize = 1024; src.connect(an);
      const buf = new Float32Array(an.fftSize);
      let floor = 0.004, spoke = false, quietSince = 0, loudMs = 0, last = Date.now(), alive = false;
      const t0 = Date.now();
      const id = setInterval(() => {
        an.getFloatTimeDomainData(buf);
        let sum = 0; for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        const rms = Math.sqrt(sum / buf.length), now = Date.now(), dt = now - last; last = now;
        if (rms > 0) alive = true;
        if (rms > this.peak) this.peak = rms;
        // 처음 0.4초는 주변 소음만 재요. 그다음엔 조용할 때만 천천히 따라가요.
        if (now - t0 < 400) floor = Math.max(0.002, Math.min(0.03, floor * 0.7 + rms * 0.3));
        else if (!loudMs) floor = Math.max(0.002, Math.min(0.03, floor * 0.98 + rms * 0.02));
        const loud = now - t0 >= 400 && rms > Math.max(0.006, floor * 2.5);
        if (loud) { loudMs += dt; quietSince = 0; if (loudMs > 150) { spoke = true; this.heard = true; } }
        else { loudMs = Math.max(0, loudMs - dt); if (spoke && !quietSince) quietSince = now; }
        const el = now - t0;
        let why = null;
        if (spoke && quietSince && now - quietSince >= a.silence) why = "silence";
        // 소리 측정이 아예 안 되면(오디오 장치가 멈춤) '말 없음'으로 끊지 않고 직접 멈출 때까지 기다려요
        else if (!spoke && alive && el >= (a.noSpeech || 7000)) why = "no-speech";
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
        if (!this.rec || this.rec.state === "inactive") { this.rec = null; return resolve(null); }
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
        return { Phoneme: p, Duration: rnd(350000, 1000000), PronunciationAssessment: { AccuracyScore: score, NBestPhonemes: nbest } };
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
  // 미국식 t: 혀를 한 번 튕기는 아주 짧은 소리. 어두운 l: 끝까지 끌어 주는 소리.
  // 말 빠르기에 따라 길이가 달라서, 같은 단어 안 다른 소리들의 가운데 길이와 견줘요.
  const SPECIAL = {
    "ɾ": { as: ["t", "d", "ɾ"], judge(ms, ratio) { return ms <= 45 || ratio <= 0.6 ? null : "ɾ>hard"; } },
    "ɫ": { as: ["l"], vocal: ["ʊ", "u", "oʊ", "ə", "∅", ""], judge(ms, ratio, prevScore) {
      if (prevScore != null && prevScore < UNSTABLE_BELOW) return "ɫ>short";
      return ms >= 55 || ratio >= 0.85 ? null : "ɫ>short"; } }
  };
  function median(a) { if (!a.length) return 0; const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; }
  function judgeSpecials(result, targets, feedback, refWords, items) {
    if (!refWords) return;
    const words = result.NBest[0].Words;
    refWords.forEach((rw, wi) => {
      const w = words[wi]; if (!w || !w.Phonemes || !w.Phonemes.length) return;
      rawPhonemes(rw.ipa || "").forEach((raw, j) => {
        const sp = SPECIAL[raw]; if (!sp || !targets.includes(raw)) return;
        // 같은 단어 안에서 t/d(또는 l) 중 가장 가까운 자리를 찾아요
        let best = -1;
        w.Phonemes.forEach((p, pi) => { if (sp.as.includes(p.Phoneme) && (best < 0 || Math.abs(pi - j) < Math.abs(best - j))) best = pi; });
        if (best < 0) return;
        const it = items.find(x => x.word === wi && x.index === best); if (!it) return;
        const p = w.Phonemes[best], durs = w.Phonemes.map(q => q.Duration || 0).filter(Boolean);
        const ms = p.Duration ? p.Duration / 10000 : null, ratio = p.Duration && durs.length > 1 ? p.Duration / median(durs) : 1;
        const prev = best > 0 ? w.Phonemes[best - 1].PronunciationAssessment.AccuracyScore : null;
        it.phoneme = raw; it.target = true; it.special = { ms: ms && Math.round(ms), ratio: Math.round(ratio * 100) / 100 };
        const topOk = sp.as.includes(it.heard) || it.score >= SURE_PASS;
        if (!topOk) {
          it.verdict = "substitution";
          const k = sp.vocal && sp.vocal.includes(it.heard) ? raw + ">ʊ" : raw + ">" + it.heard;
          it.errorKey = feedback[k] ? k : (feedback[raw + ">hard"] ? raw + ">hard" : raw + ">short");
          return;
        }
        if (ms == null) return; // 길이 정보가 없으면 점수로만 봐요
        const err = sp.judge(ms, ratio, prev);
        if (err) { it.verdict = "unstable"; it.errorKey = feedback[err] ? err : null; it.score = Math.min(it.score, 70); }
        else if (it.verdict === "substitution") { it.verdict = "pass"; it.errorKey = null; }
      });
    });
  }
  // ---------- 3단계 연음: 빠지거나 섞이는 소리는 소리 채점에서 빼요 ----------
  // tell‿him의 h, last‿night의 t, did‿you의 d·y, not‿bad의 t, 약하게 줄인 기능어 모음은
  // 원래 그렇게 소리 나지 않는 게 맞아서, 소리 오류가 아니라 연음 판정(links)으로 봐요.
  const FUNC = ["a", "an", "of", "and", "can", "for", "or", "to", "the", "some", "at", "from", "as", "but"];
  const VOWELS = ["i", "ɪ", "e", "ɛ", "æ", "ə", "ʌ", "ɑ", "ɔ", "o", "u", "ʊ", "ɚ", "eɪ", "aɪ", "oʊ", "aʊ", "ɔɪ"];
  const bare = t => String(t || "").toLowerCase().replace(/[.,?!]/g, "");
  function relaxedAt(refWords, wi, pi, ph, n) {
    const rw = refWords[wi], prev = wi > 0 ? refWords[wi - 1].linkNext : null, cur = rw.linkNext, last = pi === n - 1;
    if (prev === "hdrop" && pi === 0 && ph === "h") return "hdrop";
    if (cur === "elide" && last && (ph === "t" || ph === "d")) return "elide";
    if (cur === "assim" && last && (ph === "t" || ph === "d")) return "assim";
    if (prev === "assim" && pi === 0 && ph === "j") return "assim";
    if (cur === "stop" && last && ph === "t") return "stop";
    if ((cur === "weak" || prev === "weak") && FUNC.includes(bare(rw.text)) && VOWELS.includes(ph)) return "weak";
    return null;
  }
  function relaxLinked(result, refWords, items) {
    if (!refWords) return;
    const words = result.NBest[0].Words;
    items.forEach(it => {
      const w = words[it.word]; if (!w || !refWords[it.word]) return;
      const why = relaxedAt(refWords, it.word, it.index, it.phoneme, w.Phonemes.length);
      if (why) { it.target = false; it.relaxed = why; it.verdict = "pass"; it.errorKey = null; }
    });
  }
  // ---------- 연음 점수: 연음을 '했다는 증거'로 매겨요 ----------
  // 또박또박 읽었다고 깎는 게 아니라, 연음 지점마다 실제로 이어 붙였는지·규칙대로 줄였는지를 봐요.
  //   끊김(쉼 감지 또는 틈이 김) → 0점
  //   이어 붙임 + 규칙 증거 → 100점 (예: h가 거의 안 들림, t·d가 빠짐, 기능어가 짧음)
  //   이어 붙였지만 규칙 증거가 없음 → 60점 ("붙이긴 했어요. h까지 빼면 완성")
  const LINK_FB = { elide: "elide>full", hdrop: "hdrop>full", assim: "assim>separate", weak: "weak>full", stop: "stop>release" };
  const GAP_MS = { stop: 250 };
  const ms = x => (x || 0) / 10000;
  const acc = p => p && p.PronunciationAssessment ? p.PronunciationAssessment.AccuracyScore : 0;
  // true: 규칙대로 연음한 증거 있음 · false: 규칙이 안 보임 · null: 이어 붙인 것 자체가 증거
  function linkEvidence(type, w1, w2, t1, t2, gapMs) {
    const p1 = w1.Phonemes || [], p2 = w2.Phonemes || [], end = p1[p1.length - 1], first = p2[0];
    const td = p => p && (p.Phoneme === "t" || p.Phoneme === "d");
    if (type === "hdrop") return !(first && first.Phoneme === "h") || acc(first) < 60 || ms(first.Duration) < 40;
    if (type === "elide") return !td(end) || acc(end) < 60 || ms(end.Duration) < 40;
    if (type === "assim") {
      const j = first && first.Phoneme === "j" ? first : null;
      return gapMs <= 30 && (!td(end) || ms(end.Duration) < 70 || acc(end) < 70 || (j && (acc(j) < 70 || ms(j.Duration) < 40)));
    }
    if (type === "weak") {
      const fw = FUNC.includes(bare(t2.text)) ? w2 : FUNC.includes(bare(t1.text)) ? w1 : null;
      if (!fw) return null;
      const v = (fw.Phonemes || []).find(p => VOWELS.includes(p.Phoneme));
      return ms(fw.Duration) <= 200 || (v && acc(v) < 60);
    }
    if (type === "flap") {
      const durs = p1.map(p => p.Duration || 0).filter(Boolean);
      const t = p1.slice().reverse().find(p => p.Phoneme === "t" || p.Phoneme === "d");
      if (!t || !t.Duration) return null;
      return ms(t.Duration) <= 45 || (durs.length > 1 && t.Duration / median(durs) <= 0.6);
    }
    if (type === "stop") return !(end && end.Phoneme === "t") || ms(end.Duration) <= 90;
    return gapMs <= 40 ? true : null;   // C+V · C+C · V+V · reduce: 틈 없이 붙으면 완성
  }

  const Judge = {
    phonemes,
    rawPhonemes,
    sounds(result, targets, feedback, refWords) {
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
      judgeSpecials(result, targets, feedback, refWords, items);
      relaxLinked(result, refWords, items);
      return items;
    },
    links(result, tokens) {
      const words = result.NBest[0].Words, out = [];
      tokens.forEach((tk, i) => {
        if (!tk.linkNext || !words[i + 1]) return;
        const gap = words[i + 1].Offset - (words[i].Offset + words[i].Duration);
        const br = words[i + 1].PronunciationAssessment.Feedback;
        const conf = br && br.Prosody && br.Prosody.Break && br.Prosody.Break.UnexpectedBreak ? br.Prosody.Break.UnexpectedBreak.Confidence : 0;
        const type = tk.linkNext, gapMs = Math.max(0, Math.round(gap / 10000));
        const tooLong = gapMs > (GAP_MS[type] || BREAK_GAP_TICKS / 10000);
        const joined = !tooLong && (type === "stop" || conf < BREAK_CONF);   // 막힌 t는 잠깐 멈추는 게 맞아요
        const ev = joined ? linkEvidence(type, words[i], words[i + 1], tk, tokens[i + 1], gapMs) : false;
        const score = !joined ? 0 : ev === false ? 60 : ev === true ? 100 : 80;
        const state = !joined ? "broken" : score >= 80 ? "done" : "partial";
        out.push({ after: i, type, gapMs, score, state, broken: state === "broken",
                   errorKey: state === "done" ? null : state === "broken" ? "link>break" : (LINK_FB[type] || null) });
      });
      return out;
    },
    // 문장 점수
    //  1·2단계: 정확도 35, 연음 20, 억양 25, 유창성 20
    //  3단계(연음 중심): 연음 50, 억양 25, 유창성 15, 정확도 10. 정확도는 연음으로 빠지는 소리를 빼고 계산해요.
    // 억양 채점: 단어 시간(Azure) + 녹음의 음높이(Compare.track)로 초점 단어·끝 방향·음높이 폭을 봐요
    tone(result, track, tone, tokens) {
      if (!track || !tone || !result || !result.NBest) return null;
      const W = result.NBest[0].Words || [], hop = track.hopMs || 20;
      const voiced = track.f0.filter(Boolean).sort((a, b) => a - b);
      if (voiced.length < 5) return null;
      const med0 = voiced[voiced.length >> 1];
      const st = track.f0.map(f => { const v = f ? 12 * Math.log2(f / med0) : null; return v != null && Math.abs(v) <= 12 ? v : null; });
      const emax = Math.max(...track.env, 1e-6);
      const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
      const segs = tokens.map((tk, i) => {
        const w = W[i]; if (!w || !w.Duration) return null;
        const a = Math.max(0, Math.floor(w.Offset / 1e4 / hop)), b = Math.min(st.length - 1, Math.ceil((w.Offset + w.Duration) / 1e4 / hop));
        if (b < a) return null;
        const v = st.slice(a, b + 1).filter(x => x != null);
        return { a, b, v, e: Math.max(...track.env.slice(a, b + 1)) / emax, ms: w.Duration / 1e4 };
      });
      const syl = ipa => ((ipa || "").match(/[aeiouæɑɔəɚɝɛɪʊʌ]+/g) || []).length || 1;
      const feat = segs.map((g, i) => g && g.v.length ? { p: Math.max(...g.v), e: g.e, d: Math.log(g.ms / syl(tokens[i].ipa)) } : null);
      // 흩어짐이 아주 작을 때(평평하게 읽을 때) 작은 차이가 부풀지 않도록 최소 폭을 둬요
      const FLOOR = { p: 1, e: 0.1, d: 0.15 };
      const z = k => { const xs = feat.filter(Boolean).map(f => f[k]); const m = mean(xs), sd = Math.max(FLOOR[k], Math.sqrt(mean(xs.map(x => (x - m) ** 2)))); return f => (f[k] - m) / sd; };
      const ok = feat.filter(Boolean).length >= 2;
      const zp = ok && z("p"), ze = ok && z("e"), zd = ok && z("d");
      const prom = feat.map(f => f && ok ? zp(f) + 0.7 * ze(f) + 0.5 * zd(f) : null);
      const fset = new Set(tone.focus || []);
      const others = prom.filter((p, i) => p != null && !fset.has(i)).sort((a, b) => a - b);
      const all = prom.filter(p => p != null).sort((a, b) => a - b);
      const ref = others.length ? others[others.length >> 1] : all.length ? all[all.length >> 1] : null;
      const focus = (tone.focus || []).map(at => ({ at, hit: prom[at] == null || ref == null ? null : prom[at] > ref + 0.3 }));
      const ends = (tone.ends || []).map(x => {
        const g = segs[x.at]; let v = g ? g.v : [];
        if (v.length < 4 && segs[x.at - 1]) v = segs[x.at - 1].v.concat(v);
        if (v.length < 4) return { at: x.at, dir: x.dir, got: null, hit: null };
        const n = Math.max(1, Math.floor(v.length / 3)), first = mean(v.slice(0, n)), last = mean(v.slice(-n));
        const pv = segs[x.at - 1] && segs[x.at - 1].v.length ? mean(segs[x.at - 1].v) : first;
        const diff = last - first, step = last - pv;
        const got = diff >= 0.8 || (diff > 0.3 && step >= 2) ? "up" : diff <= -0.8 || (diff < -0.3 && step <= -2) ? "down" : "flat";
        return { at: x.at, dir: x.dir, got, hit: got === x.dir };
      });
      const span = segs.filter(Boolean), sv = span.length ? st.slice(span[0].a, span[span.length - 1].b + 1).filter(x => x != null).sort((a, b) => a - b) : [];
      const range = sv.length >= 5 ? +(sv[Math.floor(sv.length * 0.9)] - sv[Math.floor(sv.length * 0.1)]).toFixed(2) : null;
      return { focus, ends, range };
    },
    sentenceScore(result, links, opt) {
      opt = opt || {};
      const pa = result.NBest[0].PronunciationAssessment;
      const linkPct = links.length ? links.reduce((a, l) => a + (l.score != null ? l.score : l.broken ? 0 : 100), 0) / links.length : 100;
      let accuracy = pa.AccuracyScore;
      if ((opt.linkFocus || opt.toneFocus) && opt.items) {
        const kept = opt.items.filter(x => !x.relaxed);
        if (kept.length) accuracy = Math.round(kept.reduce((a, x) => a + x.score, 0) / kept.length);
      }
      const parts = { accuracy, linking: Math.round(linkPct), prosody: pa.ProsodyScore || 0, fluency: pa.FluencyScore || 0 };
      if (opt.toneFocus) {
        // 4단계: 억양(초점·끝 방향 70% + 음높이 폭 30%)이 중심, 억양 기록이 없으면 Azure 운율 점수로 대신해요
        const t = opt.tone, tp = t && t.tonePct != null ? t.tonePct : null;
        parts.intonation = tp != null ? Math.round(0.7 * tp + 0.3 * (t.rangePct != null ? t.rangePct : tp)) : Math.round(parts.prosody);
        parts.total = Math.round(parts.intonation * .45 + parts.prosody * .15 + parts.fluency * .15 + parts.accuracy * .15 + parts.linking * .10);
        parts.toneFocus = true; parts.linkFocus = false;
        return parts;
      }
      const w = opt.linkFocus ? { accuracy: .10, linking: .50, prosody: .25, fluency: .15 } : { accuracy: .35, linking: .20, prosody: .25, fluency: .20 };
      parts.total = Math.round(parts.accuracy * w.accuracy + parts.linking * w.linking + parts.prosody * w.prosody + parts.fluency * w.fluency);
      parts.linkFocus = !!opt.linkFocus;
      return parts;
    }
  };

  window.Recorder = Recorder; window.Tts = Tts; window.Assessor = Assessor; window.Judge = Judge;
})();
