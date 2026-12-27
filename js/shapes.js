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
