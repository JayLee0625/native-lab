// ④ Azure 연결: 발음 채점(Pronunciation Assessment)과 원어민 음성(Neural TTS)
// Azure 키는 Apps Script 스크립트 속성에만 있어요. 화면은 10분짜리 토큰만 받아서 써요.
(function () {
  const SDK_URL = "https://cdn.jsdelivr.net/npm/microsoft-cognitiveservices-speech-sdk@1.52.0/distrib/browser/microsoft.cognitiveservices.speech.sdk.bundle-min.js";
  const VOICE = (window.NL_CONFIG && NL_CONFIG.azureVoice) || "en-US-AvaMultilingualNeural";

  // ---------- SDK 불러오기 ----------
  let sdkP = null;
  function sdk() {
    if (window.SpeechSDK) return Promise.resolve(window.SpeechSDK);
    if (!sdkP) sdkP = new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = SDK_URL; s.async = true;
      s.onload = () => window.SpeechSDK ? res(window.SpeechSDK) : rej(new Error("sdk-missing"));
      s.onerror = () => { sdkP = null; rej(new Error("sdk-load")); };
      document.head.appendChild(s);
    });
    return sdkP;
  }

  // ---------- 토큰 (9분 동안 다시 씀) ----------
  let tok = null, tokAt = 0, tokP = null;
  async function token() {
    if (tok && tok.enabled && Date.now() - tokAt < 9 * 60 * 1000) return tok;
    if (!tokP) tokP = Store.token().then(t => { tok = t; tokAt = Date.now(); tokP = null; return t; }, e => { tokP = null; throw e; });
    return tokP;
  }
  function speechConfig(S, t) {
    const c = S.SpeechConfig.fromAuthorizationToken(t.token, t.region);
    c.speechRecognitionLanguage = "en-US";
    c.speechSynthesisVoiceName = VOICE;
    return c;
  }

  // ---------- 녹음(webm) → 16kHz 모노 WAV ----------
  async function toWav(blob) {
    const buf = await blob.arrayBuffer();
    const AC = window.AudioContext || window.webkitAudioContext;
    const ac = new AC();
    if (!buf.byteLength) { ac.close && ac.close(); throw new Error("no-speech"); }
    let audio;
    try { audio = await new Promise((res, rej) => ac.decodeAudioData(buf.slice(0), res, rej)); }
    catch (e) { throw new Error("decode"); }
    finally { ac.close && ac.close(); }
    const rate = 16000, PAD = 0.3, len = Math.ceil((audio.duration + PAD * 2) * rate);
    // 앞뒤에 0.3초 조용한 구간을 붙여요: 말이 녹음 시작과 바로 붙어 있으면 Azure가 못 알아듣는 일이 있어요
    const off = new OfflineAudioContext(1, len, rate);
    const src = off.createBufferSource(); src.buffer = audio; src.connect(off.destination); src.start(PAD);
    const pcm = (await off.startRendering()).getChannelData(0);
    const out = new DataView(new ArrayBuffer(44 + pcm.length * 2));
    const w = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
    w(0, "RIFF"); out.setUint32(4, 36 + pcm.length * 2, true); w(8, "WAVE"); w(12, "fmt ");
    out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
    out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true);
    w(36, "data"); out.setUint32(40, pcm.length * 2, true);
    for (let i = 0; i < pcm.length; i++) { const v = Math.max(-1, Math.min(1, pcm[i])); out.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true); }
    return { file: new File([out.buffer], "rec.wav", { type: "audio/wav" }), seconds: audio.duration };
  }

  // Azure IPA 기호를 콘텐츠 파일 기호로 맞춰요 (예: ɹ → r)
  const MAP = { "ɹ": "r", "g": "ɡ", "ɝ": "ɚ", "ɚ": "ɚ", "i": "i", "u": "u", "ɾ": "t", "ɫ": "l" };
  const fix = p => (p == null ? p : (MAP[p] || p));

  // ---------- 발음 채점 ----------
  async function assess(words, recording) {
    if (!recording || !recording.blob) throw new Error("no-recording");
    const t = await token();
    if (!t.enabled) throw new Error(t.reason || "disabled");
    if (t.usage && !t.usage.scoringOn) throw new Error("free-tier-used");
    const S = await sdk();
    const wav = await toWav(recording.blob);
    const ref = words.map(w => w.text).join(" ");
    const cfg = new S.PronunciationAssessmentConfig(ref, S.PronunciationAssessmentGradingSystem.HundredMark, S.PronunciationAssessmentGranularity.Phoneme, false);
    cfg.phonemeAlphabet = "IPA";
    cfg.nbestPhonemeCount = 5;
    cfg.enableProsodyAssessment = true;
    const rec = new S.SpeechRecognizer(speechConfig(S, t), S.AudioConfig.fromWavFileInput(wav.file));
    cfg.applyTo(rec);
    const r = await new Promise((res, rej) => rec.recognizeOnceAsync(res, rej));
    rec.close();
    Store.addUsage(wav.seconds, 0);
    if (r.reason !== S.ResultReason.RecognizedSpeech) throw new Error(r.reason === S.ResultReason.NoMatch ? "no-speech" : "azure-" + (r.errorDetails || r.reason));
    const j = JSON.parse(r.properties.getProperty(S.PropertyId.SpeechServiceResponse_JsonResult));
    const nb = j.NBest && j.NBest[0];
    if (!nb || !nb.Words || !nb.Words.length) throw new Error("no-speech");
    nb.Words.forEach(w => (w.Phonemes || []).forEach(p => {
      p.Phoneme = fix(p.Phoneme);
      const pa = p.PronunciationAssessment || (p.PronunciationAssessment = { AccuracyScore: 0 });
      (pa.NBestPhonemes || []).forEach(n => { n.Phoneme = fix(n.Phoneme); });
    }));
    // 단어 수가 문장 토큰보다 적으면(말하다 끊김) 빈 단어로 채워서 화면이 깨지지 않게 해요
    while (nb.Words.length < words.length) {
      const last = nb.Words[nb.Words.length - 1];
      nb.Words.push({ Word: words[nb.Words.length].text, Offset: last.Offset + last.Duration, Duration: 0, Phonemes: [],
        PronunciationAssessment: { AccuracyScore: 0, ErrorType: "Omission" } });
    }
    return { mock: false, NBest: [nb] };
  }


  // ---------- 자유 답변 채점 (모의고사용: 정답 문장 없이, 긴 녹음도 끝까지) ----------
  async function assessFree(recording) {
    if (!recording || !recording.blob) throw new Error("no-recording");
    const t = await token();
    if (!t.enabled) throw new Error(t.reason || "disabled");
    if (t.usage && !t.usage.scoringOn) throw new Error("free-tier-used");
    const S = await sdk();
    const wav = await toWav(recording.blob);
    const cfg = new S.PronunciationAssessmentConfig("", S.PronunciationAssessmentGradingSystem.HundredMark, S.PronunciationAssessmentGranularity.Word, false);
    cfg.enableProsodyAssessment = true;
    const rec = new S.SpeechRecognizer(speechConfig(S, t), S.AudioConfig.fromWavFileInput(wav.file));
    cfg.applyTo(rec);
    const segs = [];
    rec.recognized = (_, e) => {
      if (e.result.reason !== S.ResultReason.RecognizedSpeech) return;
      try {
        const j = JSON.parse(e.result.properties.getProperty(S.PropertyId.SpeechServiceResponse_JsonResult)), nb = j.NBest && j.NBest[0];
        if (!nb) return;
        segs.push({ text: j.DisplayText || nb.Display || "", pa: nb.PronunciationAssessment || {},
          words: (nb.Words || []).map(w => ({ w: w.Word, acc: w.PronunciationAssessment ? w.PronunciationAssessment.AccuracyScore : null, err: w.PronunciationAssessment ? w.PronunciationAssessment.ErrorType : null, off: w.Offset != null ? w.Offset : null, dur: w.Duration != null ? w.Duration : null })) });
      } catch (err) {}
    };
    await new Promise((res, rej) => {
      rec.sessionStopped = () => res();
      rec.canceled = (_, e) => (e.reason === S.CancellationReason.Error ? rej(new Error("azure-" + e.errorDetails)) : res());
      rec.startContinuousRecognitionAsync(() => {}, rej);
    });
    try { await new Promise(r => rec.stopContinuousRecognitionAsync(r, r)); } catch (e) {}
    rec.close();
    Store.addUsage(wav.seconds, 0);
    return { segs, seconds: wav.seconds };
  }

  // ---------- 원어민 음성 ----------
  const cache = new Map();
  let player = null;
  // 원어민 음성 파일 주소를 만들어 둬요 (같은 문장·속도는 다시 만들지 않아요)
  async function audioUrl(text, rate) {
    const t = await token();
    if (!t.enabled || (t.usage && !t.usage.ttsOn)) throw new Error(t.reason || "tts-off");
    const pct = Math.round(((rate || 0.9) - 1) * 100);
    const key = pct + "|" + text;
    let url = cache.get(key);
    if (!url) {
      const S = await sdk();
      const syn = new S.SpeechSynthesizer(speechConfig(S, t), null);
      const esc = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US"><voice name="${VOICE}"><prosody rate="${pct}%">${esc}</prosody></voice></speak>`;
      const r = await new Promise((res, rej) => syn.speakSsmlAsync(ssml, res, rej));
      syn.close();
      if (r.reason !== S.ResultReason.SynthesizingAudioCompleted) throw new Error("tts-" + (r.errorDetails || r.reason));
      url = URL.createObjectURL(new Blob([r.audioData], { type: "audio/mpeg" }));
      cache.set(key, url);
      Store.addUsage(0, text.length);
    }
    return url;
  }
  // 재생하고, 끝나면 Promise가 풀려요
  async function speak(text, rate) {
    const url = await audioUrl(text, rate);
    if (player) player.pause();
    player = new Audio(url);
    await new Promise((res, rej) => { player.onended = res; player.onerror = () => rej(new Error("play")); player.play().catch(rej); });
  }
  function stop() { if (player) player.pause(); }

  // 연결이 잠깐 끊기거나 토큰이 만료되면 토큰을 새로 받아 한 번 더 해요
  function retry(fn) {
    return async (...a) => {
      try { return await fn(...a); }
      catch (e) {
        const m = String(e && e.message || e);
        if (/no-speech|no-recording|no-key|disabled|free-tier|no-server|EncodingError|decode/i.test(m) || (e && e.name === "EncodingError")) throw e;
        console.warn("Azure 다시 시도", m);
        tok = null; tokAt = 0;
        return await fn(...a);
      }
    };
  }
  window.AzureAssess = retry(assess);
  window.AzureFree = retry(assessFree);
  window.AzureTts = { speak, audioUrl, stop, token, preload: sdk, lastUsage: () => (tok && tok.usage) || null };
})();
