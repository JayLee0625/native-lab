// 원어민 vs 내 목소리 비교: 소리 크기 모양과 억양(음높이) 선을 같은 길이로 맞춰 겹쳐 그려요
(function () {
  const RATE = 16000, HOP = 320, WIN = 640; // 20ms 간격, 40ms 창

  async function decode(src) {
    const buf = src instanceof Blob ? await src.arrayBuffer() : await (await fetch(src)).arrayBuffer();
    const AC = window.AudioContext || window.webkitAudioContext;
    const ac = new AC();
    const audio = await new Promise((res, rej) => { const q = ac.decodeAudioData(buf.slice(0), res, rej); if (q && q.catch) q.catch(() => {}); });
    ac.close && ac.close();
    const off = new OfflineAudioContext(1, Math.ceil(audio.duration * RATE), RATE);
    const s = off.createBufferSource(); s.buffer = audio; s.connect(off.destination); s.start();
    return (await off.startRendering()).getChannelData(0);
  }

  // 자기상관으로 음높이(Hz) 찾기, 목소리가 아니면 0
  function pitchOf(x, o) {
    const minLag = Math.floor(RATE / 400), maxLag = Math.floor(RATE / 75);
    let e0 = 0; for (let i = 0; i < WIN; i++) e0 += x[o + i] * x[o + i];
    if (e0 <= 0) return 0;
    let best = 0, bestLag = 0;
    for (let lag = minLag; lag <= maxLag; lag++) {
      let c = 0, e1 = 0;
      for (let i = 0; i < WIN - lag; i++) { c += x[o + i] * x[o + i + lag]; e1 += x[o + i + lag] * x[o + i + lag]; }
      const r = c / Math.sqrt(e0 * e1 + 1e-12);
      if (r > best) { best = r; bestLag = lag; }
    }
    return best > 0.55 ? RATE / bestLag : 0;
  }

  async function analyze(src) {
    const x = await decode(src);
    const env = [], f0 = [];
    for (let o = 0; o + WIN <= x.length; o += HOP) {
      let s = 0; for (let i = 0; i < WIN; i++) s += x[o + i] * x[o + i];
      env.push(Math.sqrt(s / WIN));
    }
    // 앞뒤 무음 잘라내기
    const peak = Math.max(...env, 1e-6), th = peak * 0.08;
    let a = env.findIndex(v => v > th), b = env.length - 1 - [...env].reverse().findIndex(v => v > th);
    if (a < 0) { a = 0; b = env.length - 1; }
    a = Math.max(0, a - 2); b = Math.min(env.length - 1, b + 2);
    const e = env.slice(a, b + 1).map(v => v / peak);
    for (let k = a; k <= b; k++) f0.push(env[k] > th ? pitchOf(x, k * HOP) : 0);
    return { env: e, f0, seconds: (b - a + 1) * HOP / RATE };
  }

  // 자르지 않은 음높이·크기 기록 (20ms 간격, 녹음 시작 = 0) : 단어 시간과 맞춰 억양을 채점할 때 써요
  async function track(src) {
    const x = await decode(src), env = [], f0 = [];
    for (let o = 0; o + WIN <= x.length; o += HOP) {
      let s = 0; for (let i = 0; i < WIN; i++) s += x[o + i] * x[o + i];
      env.push(Math.sqrt(s / WIN));
    }
    const th = Math.max(...env, 1e-6) * 0.08;
    env.forEach((v, k) => f0.push(v > th ? pitchOf(x, k * HOP) : 0));
    return { f0, env, hopMs: 1000 * HOP / RATE };
  }

  // 음높이를 그 사람 평소 높이 기준 반음 단위로 바꿔요 (남녀 목소리 차이를 없애려고)
  function semis(f0) {
    const v = f0.filter(Boolean).sort((p, q) => p - q);
    if (v.length < 3) return f0.map(() => null);
    const med = v[Math.floor(v.length / 2)];
    // 튀는 값(옥타브 오류)은 버려요
    const raw = f0.map(f => { const s = f ? 12 * Math.log2(f / med) : null; return s != null && Math.abs(s) <= 9 ? s : null; });
    const known = raw.map((s, i) => (s == null ? -1 : i)).filter(i => i >= 0);
    if (known.length < 2) return f0.map(() => null);
    // 끊긴 곳(자음·쉬는 곳)은 앞뒤 높이를 이어서 선이 끊기지 않게 해요
    const filled = raw.slice();
    for (let i = 0; i < filled.length; i++) {
      if (filled[i] != null) continue;
      const prev = known.filter(k => k < i).pop(), next = known.find(k => k > i);
      if (prev == null) filled[i] = raw[next];
      else if (next == null) filled[i] = raw[prev];
      else filled[i] = raw[prev] + (raw[next] - raw[prev]) * (i - prev) / (next - prev);
    }
    // 7칸 평균으로 부드럽게
    return filled.map((_, i) => {
      let sum = 0, n = 0;
      for (let k = i - 3; k <= i + 3; k++) if (k >= 0 && k < filled.length) { sum += filled[k]; n++; }
      return sum / n;
    });
  }

  function resample(arr, n) {
    return Array.from({ length: n }, (_, i) => arr[Math.min(arr.length - 1, Math.floor(i * arr.length / n))]);
  }

  function linePath(vals, W, mid, scale) {
    let d = "", pen = false;
    vals.forEach((s, i) => {
      if (s == null) { pen = false; return; }
      const x = (i / (vals.length - 1)) * W, y = mid - s * scale;
      d += (pen ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
      pen = true;
    });
    return d;
  }

  // native, mine: analyze() 결과 (native는 없을 수 있어요)
  function svg(native, mine) {
    const W = 320, H = 150, N = 120, mid = 52, scale = 4.2;
    // 아래쪽 막대: 소리 크기 (원어민은 위로, 나는 아래로 뻗어서 서로 안 가려요)
    const bars = (r, color, up) => resample(r.env, N).map((v, i) => {
      const h = Math.max(1, v * 20), x = i * W / N;
      return `<rect x="${x.toFixed(1)}" y="${(up ? 122 - h : 122).toFixed(1)}" width="${(W / N - 0.6).toFixed(1)}" height="${h.toFixed(1)}" fill="${color}" opacity="0.5"/>`;
    }).join("");
    const nLine = native ? linePath(resample(semis(native.f0), N), W, mid, scale) : "";
    const mLine = linePath(resample(semis(mine.f0), N), W, mid, scale);
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="원어민과 내 목소리의 억양 선과 소리 크기 비교">
      <line x1="0" y1="${mid}" x2="${W}" y2="${mid}" stroke="var(--line)" stroke-dasharray="4 4"/>
      <text x="2" y="12" font-size="10" fill="var(--mut)">높게</text><text x="2" y="${mid * 2 - 4}" font-size="10" fill="var(--mut)">낮게</text>
      ${native ? `<path d="${nLine}" fill="none" stroke="var(--main)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>` : ""}
      <path d="${mLine}" fill="none" stroke="var(--c)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      ${native ? bars(native, "var(--main)", true) : ""}
      ${bars(mine, "var(--c)", false)}
      <text x="${W - 2}" y="${H - 1}" font-size="10" fill="var(--mut)" text-anchor="end">← 시간 (같은 길이로 맞춤) →</text>
    </svg>`;
  }

  // 한 줄 요약: 길이와 억양 모양이 얼마나 비슷한지
  function summary(native, mine) {
    if (!native) return "원어민 음성을 불러오지 못해서 내 목소리만 보여줘요.";
    const ratio = mine.seconds / native.seconds;
    const a = resample(semis(native.f0), 60), b = resample(semis(mine.f0), 60);
    const pairs = a.map((v, i) => [v, b[i]]).filter(p => p[0] != null && p[1] != null);
    let corr = null;
    if (pairs.length > 8) {
      const ma = pairs.reduce((s, p) => s + p[0], 0) / pairs.length, mb = pairs.reduce((s, p) => s + p[1], 0) / pairs.length;
      let num = 0, da = 0, db = 0;
      pairs.forEach(([x, y]) => { num += (x - ma) * (y - mb); da += (x - ma) ** 2; db += (y - mb) ** 2; });
      corr = num / Math.sqrt(da * db + 1e-9);
    }
    const speed = ratio > 1.35 ? "원어민보다 꽤 느려요" : ratio > 1.12 ? "원어민보다 조금 느려요" : ratio < 0.8 ? "원어민보다 빨라요" : "속도는 원어민과 비슷해요";
    const tone = corr == null ? "억양 선을 충분히 못 잡았어요" : corr > 0.6 ? "억양 모양도 많이 닮았어요" : corr > 0.3 ? "억양 모양이 조금 닮았어요" : "억양 오르내림을 더 따라 해봐요";
    return `${speed} (${mine.seconds.toFixed(1)}초 / 원어민 ${native.seconds.toFixed(1)}초). ${tone}.`;
  }

  window.Compare = { analyze, track, svg, summary };
})();
