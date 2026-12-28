// 알갱이가 모일 자리(모양)를 만드는 도구들.
const TAU = Math.PI * 2;
const linear = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// 자리 목록: x, y, z, 반지름, 색
class Spots {
  constructor() { this.list = []; }
  get count() { return this.list.length; }
  add(x, y, z, r, color) { this.list.push([x, y, z, r, color]); return this; }
}

// 간격 d 를 조절해 정해진 개수 안에 들어오게 합니다.
function fit(limit, d, make) {
  for (let i = 0; i < 40; i++) {
    const s = make(d);
    if (s.count <= limit) return s;
    d *= Math.max(1.012, Math.sqrt(s.count / limit) * 0.995);
  }
  return make(d * 1.2);
}

// 캔버스에 그린 그림 안쪽에 벌집 모양으로 자리를 놓습니다.
const pad = document.createElement('canvas');
const pen = pad.getContext('2d', { willReadFrequently: true });
function inside(w, h, d, draw) {
  const unit = 60;
  pad.width = Math.ceil(w * unit);
  pad.height = Math.ceil(h * unit);
  pen.setTransform(unit, 0, 0, unit, (w / 2) * unit, (h / 2) * unit);
  pen.fillStyle = pen.strokeStyle = '#000';
  pen.lineCap = pen.lineJoin = 'round';
  draw(pen);
  const { data } = pen.getImageData(0, 0, pad.width, pad.height);
  const out = [];
  let row = 0;
  for (let y = -h / 2 + d / 2; y < h / 2; y += d * 0.866, row++) {
    for (let x = -w / 2 + (row % 2 ? d / 2 : d); x < w / 2; x += d) {
      const px = Math.floor((x + w / 2) * unit), py = Math.floor((y + h / 2) * unit);
      if (data[(py * pad.width + px) * 4 + 3] > 127) out.push([x, -y]);
    }
  }
  return out;
}

// 이 페이지를 위해 그린 한 줄 굵기 글자들. x 높이 1, 기준선 y=1
const GLYPHS = {
  g: [0.84, (c) => { c.ellipse(0.42, 0.5, 0.42, 0.5, 0, 0, TAU); c.moveTo(0.84, 0.02); c.lineTo(0.84, 1.1); c.arc(0.42, 1.1, 0.42, 0, Math.PI * 0.86); }],
  n: [0.84, (c) => { c.moveTo(0, 0); c.lineTo(0, 1); c.moveTo(0, 0.42); c.arc(0.42, 0.42, 0.42, Math.PI, 0); c.lineTo(0.84, 1); }],
  u: [0.84, (c) => { c.moveTo(0, 0); c.lineTo(0, 0.58); c.arc(0.42, 0.58, 0.42, Math.PI, 0, true); c.lineTo(0.84, 0); c.moveTo(0.84, 0.58); c.lineTo(0.84, 1); }],
  i: [0, (c) => { c.moveTo(0, 0); c.lineTo(0, 1); c.moveTo(0, -0.5); c.lineTo(0, -0.499); }],
  o: [0.9, (c) => { c.ellipse(0.45, 0.5, 0.45, 0.5, 0, 0, TAU); }],
  p: [0.84, (c) => { c.moveTo(0, 0); c.lineTo(0, 1.5); c.moveTo(0.84, 0.5); c.ellipse(0.42, 0.5, 0.42, 0.5, 0, 0, TAU); }],
  s: [0.7, (c) => { c.moveTo(0.66, 0.14); c.bezierCurveTo(0.5, -0.07, 0.03, -0.05, 0.04, 0.25); c.bezierCurveTo(0.05, 0.56, 0.69, 0.42, 0.69, 0.74); c.bezierCurveTo(0.69, 1.07, 0.16, 1.07, 0, 0.83); }],
  5: [0.8, (c) => { c.moveTo(0.72, -0.4); c.lineTo(0.14, -0.4); c.lineTo(0.07, 0.2); c.bezierCurveTo(0.3, 0, 0.82, 0.06, 0.8, 0.52); c.bezierCurveTo(0.78, 1.1, 0.18, 1.12, 0, 0.82); }],
  6: [0.8, (c) => { c.moveTo(0.64, -0.4); c.bezierCurveTo(0.24, -0.16, 0, 0.2, 0, 0.6); c.moveTo(0.8, 0.6); c.ellipse(0.4, 0.6, 0.4, 0.4, 0, 0, TAU); }],
  '.': [0, (c) => { c.moveTo(0, 1); c.lineTo(0, 0.999); }],
};

// 각진 글자. 한 칸이 CELL 이고, 앞의 수는 첫 줄이 x 높이에서 몇 칸 내려오는지입니다.
const CELL = 0.24;
const DOTS = {
  g: [0, '.###', '#..#', '#..#', '#..#', '.###', '...#', '###.'], n: [0, '###.', '#..#', '#..#', '#..#', '#..#'], u: [0, '#..#', '#..#', '#..#', '#..#', '.###'],
  i: [-2, '#', '.', '#', '#', '#', '#', '#'], o: [0, '.##.', '#..#', '#..#', '#..#', '.##.'], p: [0, '###.', '#..#', '#..#', '#..#', '###.', '#...', '#...'], s: [0, '.###', '#...', '.##.', '...#', '###.'],
  5: [-2, '####', '#...', '###.', '...#', '...#', '#..#', '.##.'], 6: [-2, '.##.', '#...', '###.', '#..#', '#..#', '#..#', '.##.'], '.': [4, '#'],
};
// 글자 모양: 두께와 층, 기울기
const CUTS = {
  round: { layers: [[0.38, 0], [0.31, 1], [0.18, 1.75], [0.31, -1]] },
  thin: { layers: [[0.2, 0], [0.15, 1], [0.15, -1]], dot: 1.7 },
  pixel: { layers: [[0.4, 0], [0.4, 1], [0.4, 2], [0.4, -1]], dots: true },
  slant: { layers: [[0.38, 0], [0.31, 1], [0.18, 1.75], [0.31, -1]], lean: 0.32 },
};
// 액체와 수은은 획이 부풀고 이웃끼리 녹아 붙으므로, 획은 가늘게 하고 글자 사이와 g 의 꼬리는 벌려 둡니다.
const wetCut = (cut) => ({ ...cut, wet: true, layers: cut.dots || cut.dot ? cut.layers : [[0.3, 0], [0.265, 1.1], [0.2, 2.1], [0.1, 2.9], [0.24, -1]] });
const wetTail = (c) => { c.ellipse(0.42, 0.5, 0.42, 0.5, 0, 0, TAU); c.moveTo(0.84, 0.02); c.lineTo(0.84, 1.22); c.arc(0.42, 1.22, 0.42, 0, Math.PI * 0.8); };

// 글줄을 통통한 입체 글자로. color(x, y) 로 색을 정합니다.
function lettering(limit, lines, color, leading = 2.05, cut = CUTS.round) {
  const lean = cut.lean || 0, gap = cut.dots ? CELL * 1.4 : cut.wet && !cut.dot ? 0.5 : 0.52, step = (ch) => (cut.dots ? DOTS[ch][1].length * CELL : GLYPHS[ch][0]) + gap;
  const long = (word) => [...word].reduce((n, ch) => n + step(ch), -gap), w = Math.max(...lines.map(long)) + 0.6 + lean * 2;
  const h = lines.length * leading + 0.6;
  const spots = fit(limit, 0.049, (d) => {
    const s = new Spots();
    cut.layers.forEach(([thick, layer]) => {
      const shift = layer % 2 ? d / 2 : 0;
      inside(w, h, d, (c) => {
        c.lineWidth = thick;
        lines.forEach((word, row) => {
          let x = -long(word) / 2;
          const y = (row - (lines.length - 1) / 2) * leading - 0.5;
          for (const ch of word) {
            c.save(); c.transform(1, 0, -lean, 1, x + lean * 0.5, y);
            if (cut.dots) DOTS[ch].slice(1).forEach((line, r) => [...line].forEach((v, n) => { if (v === '#') c.fillRect(n * CELL, (DOTS[ch][0] + r) * CELL - 0.1, CELL + 0.01, CELL + 0.01); }));
            else {
              c.beginPath(); (cut.wet && ch === 'g' ? wetTail : GLYPHS[ch][1])(c); c.stroke();
              if (cut.dot && (ch === 'i' || ch === '.')) { c.lineWidth = thick * cut.dot; c.beginPath(); const y = ch === 'i' ? -0.46 : 1; c.moveTo(0, y); c.lineTo(0.001, y); c.stroke(); }
            }
            c.restore();
            x += step(ch);
          }
        });
      }).forEach(([x, y]) => s.add(x + shift * 0.5, y + shift * 0.3, layer * d * 0.8, d * (0.5 + Math.random() * 0.1), color(x, y)));
    });
    return s;
  });
  return { spots, w, h };
}

// 방문자가 적은 글자. 이 기기의 글꼴로 한 번 그려 보고 그 안쪽에 알갱이를 놓습니다. 이모지는 제 색을 그대로 씁니다.
// layers 의 앞은 획을 굵히거나(+) 깎는(-) 정도, 뒤는 층입니다.
const HAND = {
  round: { weight: 800, layers: [[0.1, 0], [0.02, 1], [-0.1, 1.75], [0.02, -1]] },
  thin: { weight: 300, layers: [[0, 0], [-0.04, 1], [-0.04, -1]] },
  pixel: { weight: 700, layers: [[0, 0], [0, 1], [0, 2], [0, -1]], dots: 16 },
  slant: { weight: 800, layers: [[0.1, 0], [0.02, 1], [-0.1, 1.75], [0.02, -1]], lean: 0.24 },
  wet: [[0, 0], [-0.03, 1.1], [-0.09, 2.1], [-0.16, 2.9], [-0.05, -1]],
};
const letters = (text) => (Intl.Segmenter ? [...new Intl.Segmenter().segment(text)].map((s) => s.segment) : [...text]);
const tidy = (text, most = 14) => letters(String(text || '').replace(/[\s\p{Cc}]+/gu, ' ').trimStart()).slice(0, most).join('');
const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u;

function handwriting(limit, text, room, color, look, wet) {
  const cut = HAND[look], EM = 2, LINE = 2.2, UNIT = 60, lean = cut.lean || 0;
  const font = (px) => `${cut.weight} ${px}px ${getComputedStyle(document.body).fontFamily}`;
  pen.setTransform(1, 0, 0, 1, 0, 0); pen.font = font(100);
  const wide = (s) => (pen.measureText(s).width / 100) * EM;
  // 한 줄에서 세 줄까지 나눠 보고 가장 크게 보이는 쪽을 고릅니다. 낱말 가운데를 끊는 것은 훨씬 커질 때만 합니다.
  const chars = letters(text.trim()), n = chars.length, line = (a, b) => chars.slice(a, b).join('').trim();
  let best = null;
  const weigh = (...cuts) => {
    const at = [0, ...cuts, n], lines = at.slice(1).map((b, i) => line(at[i], b)).filter(Boolean);
    const whole = cuts.every((c) => chars[c] === ' ' || chars[c - 1] === ' ');
    const w = Math.max(...lines.map(wide)) + 0.3 + lean * 2, h = lines.length * LINE, score = Math.min(room / w, 1 / h) * (whole ? 1 : 0.78);
    if (!best || score > best.score) best = { score, lines, w, h: h + 0.4 };
  };
  weigh();
  for (let a = 1; a < n; a++) { weigh(a); for (let b = a + 1; b < n; b++) weigh(a, b); }
  const { lines, w, h } = best;

  // 글과 이모지를 나눠 그립니다. 획을 깎는 붓이 이모지를 지우지 않게 합니다.
  const runs = lines.flatMap((words, row) => {
    const list = [], from = -wide(words) / 2, y = (row - (lines.length - 1) / 2) * LINE;
    for (const ch of letters(words)) {
      const emoji = EMOJI.test(ch), end = list.at(-1);
      if (end && end.emoji === emoji) end.text += ch; else list.push({ text: ch, emoji });
    }
    let past = '';
    return list.map((r) => { const at = from + wide(past); past += r.text; return { ...r, x: at, y, w: wide(r.text) }; });
  });
  const paint = (scale, grow) => {
    pad.width = Math.ceil(w * scale); pad.height = Math.ceil(h * scale);
    pen.font = font(EM * scale); pen.textBaseline = 'alphabetic'; pen.fillStyle = pen.strokeStyle = '#000'; pen.lineJoin = pen.lineCap = 'round';
    const m = pen.measureText('가H'), up = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    for (const r of runs) {
      const x = (r.x + w / 2) * scale, y = (r.y + h / 2) * scale + up;
      pen.setTransform(1, 0, -lean, 1, lean * y - lean * up, 0);
      pen.globalCompositeOperation = 'source-over'; pen.fillText(r.text, x, y);
      if (r.emoji || !grow) continue;
      pen.lineWidth = Math.abs(grow) * scale;
      if (grow < 0) pen.globalCompositeOperation = 'destination-out';
      pen.strokeText(r.text, x, y);
    }
    pen.setTransform(1, 0, 0, 1, 0, 0); pen.globalCompositeOperation = 'source-over';
    return { data: pen.getImageData(0, 0, pad.width, pad.height).data, width: pad.width, scale };
  };
  const colored = (x, y) => { const row = Math.min(lines.length - 1, Math.max(0, Math.round(y / LINE + (lines.length - 1) / 2))); return runs.some((r) => r.emoji && Math.abs(r.y - (row - (lines.length - 1) / 2) * LINE) < 0.01 && x > r.x - 0.1 && x < r.x + r.w + 0.1); };
  const plates = new Map();
  const layers = (wet && !cut.dots && look !== 'thin' ? HAND.wet : cut.layers).map(([grow, layer]) => {
    if (!plates.has(grow)) plates.set(grow, paint(cut.dots ? cut.dots / EM : UNIT, grow));
    return [plates.get(grow), layer];
  });
  let box = null;
  const spots = fit(limit, 0.049, (d) => {
    const s = new Spots();
    for (const [plate, layer] of layers) {
      const shift = layer % 2 ? d / 2 : 0;
      let row = 0;
      for (let y = -h / 2 + d / 2; y < h / 2; y += d * 0.866, row++) {
        for (let x = -w / 2 + (row % 2 ? d / 2 : d); x < w / 2; x += d) {
          const k = (Math.floor((y + h / 2) * plate.scale) * plate.width + Math.floor((x + w / 2) * plate.scale)) * 4;
          if (!(plate.data[k + 3] > (cut.dots ? 100 : 127))) continue;
          const own = colored(x, y) && [0, 1, 2].map((i) => (plate.data[k + i] / 255) ** 2.2);
          s.add(x + shift * 0.5, -y + shift * 0.3, layer * d * 0.8, d * (0.5 + Math.random() * 0.1), own || color(x, -y));
        }
      }
    }
    return s;
  });
  // 글꼴마다 위아래 빈자리가 달라 실제로 놓인 자리를 재서 가운데로 옮깁니다.
  const xs = spots.list.map((p) => p[0]), ys = spots.list.map((p) => p[1]), low = (l) => l.reduce((a, b) => Math.min(a, b), Infinity), high = (l) => l.reduce((a, b) => Math.max(a, b), -Infinity);
  if (xs.length) { box = [low(xs), high(xs), low(ys), high(ys)]; const cx = (box[0] + box[1]) / 2, cy = (box[2] + box[3]) / 2; spots.list.forEach((p) => { p[0] -= cx; p[1] -= cy; }); }
  return { spots, w: box ? box[1] - box[0] + 0.3 : 1, h: box ? box[3] - box[2] + 0.3 : 1 };
}

// 옆모습 곡선 [[반지름, 높이], ...] 을 돌려서 겉면에 자리를 놓습니다.
function revolve(spots, curve, d, color, place = (x, y, z) => [x, y, z]) {
  let carry = 0, ring = 0;
  for (let i = 1; i < curve.length; i++) {
    const [r0, y0] = curve[i - 1], [r1, y1] = curve[i];
    const len = Math.hypot(r1 - r0, y1 - y0);
    let t = carry;
    for (; t < len; t += d * 0.87, ring++) {
      const r = r0 + ((r1 - r0) * t) / len, y = y0 + ((y1 - y0) * t) / len;
      const n = Math.max(1, Math.round((TAU * r) / d));
      for (let k = 0; k < n; k++) {
        const a = ((k + (ring % 2) / 2) / n) * TAU;
        const p = place(Math.cos(a) * r, y, Math.sin(a) * r, a);
        if (p) spots.add(p[0], p[1], p[2], d * 0.56, color(y, a));
      }
    }
    carry = t - len;
  }
}
