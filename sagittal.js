// 옆모습 단면 그림. 머리·입천장·이는 고정, 혀 모양과 바람길은 소리 값(place/manner, height/backness)으로 그려요.
(function () {
  const BASE = `
<path d="M40 0 C34 20 22 40 12 58 C10 64 18 70 30 72 L29 86 C21 90 17 96 19 102 C21 108 26 111 32 112 L40 112 L40 132 L33 132 C25 134 19 138 21 144 C23 150 29 153 35 154 C29 162 26 170 28 176 C30 184 36 188 46 190 C72 196 96 198 112 200 L124 240 L240 240 L240 0 Z" fill="#F3C6A5" stroke="#D9A07E" stroke-width="1.2"/>
<path d="M30 66 C50 57 110 51 170 55 C192 57 206 68 214 86 L198 92 C172 81 112 81 62 85 C46 85 36 77 30 66 Z" fill="#D9878C"/>
<path d="M40 112 C48 108 54 104 60 101 C92 93 130 91 160 93 C182 97 198 110 206 126 L216 158 L210 240 L184 240 C184 206 172 176 150 158 C122 140 84 136 40 132 Z" fill="#6E2730"/>
<path d="M54 92 C84 86 130 84 160 86 L160 94 C130 92 86 94 60 101 Z" fill="#EAD7C0" stroke="#CDB497" stroke-width="0.8"/>
<path d="M160 86 C182 88 201 95 211 108 C215 116 213 126 207 128 C201 128 199 120 193 114 C183 104 171 98 160 94 Z" fill="#E0807F" stroke="#C66466" stroke-width="0.8"/>
<path d="M47 100 C50 93 58 91 63 95 C65 101 61 106 55 108 Z" fill="#E7908C"/>`;
  const TEETH = `
<path d="M47 101 C52 99 58 102 58 107 L52 121 C50 124 45 124 44 121 L44 106 C44 103 45 102 47 101 Z" fill="#FFFDF8" stroke="#BDB2A0" stroke-width="0.9"/>
<path d="M44 129 C45 125 51 125 52 128 L57 148 C53 151 49 150 48 147 Z" fill="#FFFDF8" stroke="#BDB2A0" stroke-width="0.9"/>
<path d="M46 147 C50 155 60 155 63 148 C60 144 52 144 46 147 Z" fill="#E7908C"/>`;

  // 혀끝(t), 혀날(b), 혀등(d), 닿는 곳(c), 바람 시작(a)
  const PLACES = {
    dental:       { t: [44, 122], b: [70, 112], d: [140, 106], c: [46, 122], a: [38, 122] },
    alveolar:     { t: [58, 106], b: [76, 104], d: [140, 108], c: [59, 103], a: [50, 118] },
    alveolarStop: { t: [60, 101], b: [78, 101], d: [140, 108], c: [60, 101], a: null },
    postalveolar: { t: [63, 112], b: [76, 100], d: [140, 106], c: [70, 99], a: [50, 120] },
    retroflex:    { t: [72, 104], b: [86, 110], d: [140, 114], c: [72, 101], a: [50, 122] },
    palatal:      { t: [55, 128], b: [82, 110], d: [118, 97],  c: [112, 95], a: [50, 124] },
    labiovelar:   { t: [55, 130], b: [84, 122], d: [168, 104], c: [168, 101], a: [30, 124] },
    velar:        { t: [56, 130], b: [86, 122], d: [166, 96],  c: [168, 94],  a: null },
    darkL:        { t: [60, 101], b: [80, 106], d: [164, 102], c: [60, 101], a: null },
    rest:         { t: [54, 126], b: [80, 118], d: [140, 114], c: null, a: null }
  };
  const PLACE_FOR = { dental: "dental", alveolar: "alveolar", postalveolar: "postalveolar", palatal: "palatal",
    labiovelar: "labiovelar", labiodental: "rest", bilabial: "rest", velar: "velar", glottal: "rest" };

  function geometry(s) {
    if (!s || s.note) return null;
    if (s.height) { // 모음
      const x = { front: 112, central: 140, central_back: 152, back: 166 }[s.backness] || 140;
      const y = { high: 98, near_high: 102, mid: 110, open_mid: 116, near_open: 122, open: 126 }[s.height] || 112;
      return { t: [54, 127], b: [84, y + 10], d: [x, y], c: null, a: null };
    }
    let key = PLACE_FOR[s.place] || "rest";
    if (s.place === "alveolar" && (s.manner === "stop" || s.manner === "lateral" || s.manner === "nasal" || s.manner === "tap")) key = "alveolarStop";
    if (s.place === "alveolar" && s.velarized) key = "darkL";
    if (s.place === "postalveolar" && s.manner === "approximant") key = "retroflex";
    const g = Object.assign({}, PLACES[key]);
    if (s.place === "labiodental") { g.c = [45, 126]; g.a = [30, 128]; }
    if (s.place === "bilabial") { g.c = [30, 124]; }
    return g;
  }

  function tongue(g) {
    const [tx, ty] = g.t, [bx, by] = g.b, [dx, dy] = g.d;
    return `M${tx} ${ty} C${tx + 6} ${ty - 5} ${bx - 10} ${by} ${bx} ${by} C${(bx + dx) / 2} ${by - 2} ${dx - 18} ${dy} ${dx} ${dy} ` +
      `C${dx + 22} ${dy + 2} 196 ${Math.max(dy + 16, 128)} 196 148 C198 170 194 195 189 216 L170 228 C150 206 122 188 94 178 ` +
      `C76 172 64 164 60 152 C58 142 ${tx + 4} ${ty + 12} ${tx} ${ty} Z`;
  }

  // tone: "native" | "me"
  function render(sound, tone, label) {
    const g = geometry(sound);
    const col = tone === "me" ? "#DE5B3D" : "#127A74";
    let extra = "";
    if (g) {
      extra += `<path d="${tongue(g)}" fill="#E46E6E" stroke="#B84A4E" stroke-width="1"/>`;
      if (g.c) extra += `<circle cx="${g.c[0]}" cy="${g.c[1]}" r="11" fill="none" stroke="${col}" stroke-width="2" stroke-dasharray="4 3"/>`;
      if (sound.to) { // 이중모음: 시작 → 끝 화살표
        const x2 = { front: 112, central: 140, central_back: 152, back: 166 }[sound.to.backness] || 140;
        const y2 = { high: 98, near_high: 102, mid: 110, open_mid: 116, near_open: 122, open: 126 }[sound.to.height] || 104;
        extra += `<path d="M${g.d[0]} ${g.d[1] - 6} L${x2} ${y2 - 10}" stroke="${col}" stroke-width="2.4" stroke-dasharray="4 3" fill="none" stroke-linecap="round"/><circle cx="${x2}" cy="${y2 - 10}" r="4" fill="${col}"/>`;
      }
      if (sound.manner === "nasal") extra += `<path d="M150 66 C140 58 128 56 116 60" stroke="${col}" stroke-width="2" stroke-dasharray="3 3" fill="none" stroke-linecap="round"/><text x="150" y="62" font-size="10" font-weight="800" fill="${col}">코</text>`;
      if (sound.place === "glottal") extra += `<circle cx="186" cy="196" r="9" fill="none" stroke="${col}" stroke-width="2" stroke-dasharray="4 3"/>`;
      if (g.a && sound.manner === "fricative") {
        extra += `<path d="M${g.a[0]} ${g.a[1]} L6 ${g.a[1] - 8} M${g.a[0]} ${g.a[1] + 2} L4 ${g.a[1] + 2} M${g.a[0]} ${g.a[1] + 4} L6 ${g.a[1] + 12}" stroke="${col}" stroke-width="1.8" stroke-dasharray="3 3" fill="none" stroke-linecap="round"/>`;
      }
    } else {
      extra += `<path d="${tongue(PLACES.rest)}" fill="#E46E6E" stroke="#B84A4E" stroke-width="1" opacity=".55"/>`;
      extra += `<text x="95" y="160" text-anchor="middle" font-size="13" font-weight="800" fill="${col}">소리 없음</text>`;
    }
    if (sound && /round/.test(sound.lips || "")) extra += `<path d="M18 104 C8 112 8 136 18 144" fill="none" stroke="${col}" stroke-width="2.4" stroke-linecap="round"/>`;
    if (sound && sound.voiced) extra += `<path d="M178 206 l6 -5 l6 5 l6 -5 l6 5" fill="none" stroke="${col}" stroke-width="2" stroke-linecap="round"/>`;
    return `<svg viewBox="0 52 190 168" class="sag" role="img" aria-label="${label || "옆모습 단면"}">${BASE}${extra}${TEETH}</svg>`;
  }

  window.Sagittal = { render };
})();
