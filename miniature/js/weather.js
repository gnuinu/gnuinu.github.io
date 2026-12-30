// 미니어처 서울의 날씨와 계절. 처음에는 서울의 실제 날씨와 오늘의 계절이고, 고르면 천천히 바뀝니다.
window.MiniWeather = (() => {
  'use strict';
  const Sky = window.MiniSky, { min, max, exp, round, sin, PI, random } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), { step, mix } = Sky;
  const KINDS = { clear: '맑음', cloudy: '흐림', fog: '안개', rain: '비', snow: '눈' }, SEASONS = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' }, S = Object.keys(SEASONS);
  const LOOK = { clear: { cloud: 0.12 }, cloudy: { cloud: 0.86, wind: 1.3 }, fog: { cloud: 0.22, fog: 0.85, wind: 0.6 }, rain: { cloud: 0.95, fog: 0.12, rain: 1, wind: 1.5 }, snow: { cloud: 0.8, fog: 0.04, snow: 0.85 } };
  const kindOf = (c) => (c >= 71 && c <= 77 || c === 85 || c === 86 ? 'snow' : c >= 51 ? 'rain' : c >= 45 ? 'fog' : c === 3 ? 'cloudy' : 'clear');

  // 고르지 않으면 now: 서울 한복판의 지금 날씨. 20분 동안은 받아 둔 것을 씁니다
  function create({ calm = () => false, change = () => {} } = {}) {
    const asked = new URLSearchParams(location.search); let kind = asked.get('sky') in KINDS ? asked.get('sky') : 'now', season = S.includes(asked.get('season')) ? asked.get('season') : 'now', air = null, first = true, storm = 5;
    const sky = { cloud: 0.12, fog: 0, rain: 0, snow: 0, wet: 0, cover: 0, flash: 0, wind: 1 }, W = { sky, season: [0, 0, 0, 1], day: Sky.today(), petal: 0, ice: 0, bolt: [0, -200] };
    async function ask() {
      try { const old = JSON.parse(localStorage.getItem('mini:air')); if (old && Date.now() - old.at < 12e5) { air = old; change(); return; } } catch {}
      try {
        const q = new URLSearchParams({ latitude: '37.57', longitude: '126.98', current: 'temperature_2m,weather_code,cloud_cover,rain,showers,snowfall,snow_depth,wind_speed_10m', wind_speed_unit: 'ms' }), r = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`, { referrerPolicy: 'no-referrer', signal: AbortSignal.timeout ? AbortSignal.timeout(9000) : undefined }); if (!r.ok) return; const c = (await r.json()).current;
        air = { at: Date.now(), temp: round(c.temperature_2m), kind: kindOf(c.weather_code), cloud: c.cloud_cover / 100, rain: (c.rain || 0) + (c.showers || 0), snow: c.snowfall || 0, depth: c.snow_depth || 0, wind: c.wind_speed_10m || 0, storm: c.weather_code >= 95 }; try { localStorage.setItem('mini:air', JSON.stringify(air)); } catch {} change();
      } catch {}
    }
    const real = () => { if (!air) return LOOK.clear; const k = air.kind, o = { ...LOOK[k] }; if (k === 'clear' || k === 'cloudy') o.cloud = mix(0.06, 0.9, clamp(air.cloud) ** 1.4); if (k === 'rain') o.rain = clamp(0.35 + air.rain * 0.35); if (k === 'snow') o.snow = clamp(0.4 + air.snow * 0.8); o.wind = clamp(0.6 + air.wind * 0.12, 0.5, 2.2); return o; };
    // 고른 것이 서로 어긋나지 않게: 눈은 겨울에, 다른 계절을 고르면 눈은 그칩니다
    W.pick = (what, v) => { if (what === 'sky') { kind = v; if (v === 'snow' && season !== 'winter' && !(season === 'now' && Sky.seasonOf(Sky.today()).winter > 0.5)) season = 'winter'; } else { season = v; if (v !== 'winter' && v !== 'now' && (kind === 'snow' || kind === 'now' && air && air.kind === 'snow')) kind = 'clear'; } change(); };
    W.step = (dt) => {
      const T = kind === 'now' ? real() : LOOK[kind], auto = season === 'now', day = auto ? Sky.today() : Sky.DAYS[season], w = auto ? Sky.seasonOf(day) : null, still = calm(), to = (a, b, sec) => (first || still ? b : a + (b - a) * (1 - exp(-dt * 3 / sec)));
      for (const k of ['cloud', 'fog', 'rain', 'snow']) sky[k] = to(sky[k], T[k] || 0, T[k] > sky[k] ? 3 : 2.2); sky.wind = to(sky.wind, T.wind || 1, 3);
      const cold = auto ? w.winter : season === 'winter' ? 1 : 0, lying = kind === 'snow' || !auto && season === 'winter' && kind !== 'rain' ? 1 : kind === 'now' && auto && air ? max(clamp(air.depth * 25), air.kind === 'snow' ? 0.8 : 0) : 0;
      sky.wet = to(sky.wet, sky.rain > 0.2 ? 1 : 0, sky.rain > 0.2 ? 5 : 11); sky.cover = to(sky.cover, lying, lying > sky.cover ? 6 : 4); W.ice = to(W.ice, cold * max(lying * 0.3, auto && kind === 'now' && air ? clamp((-6 - air.temp) / 9) : 0), 5);
      const d = ((day - W.day) % 365 + 547.5) % 365 - 182.5; W.day = first || still ? day : (W.day + d * (1 - exp(-dt * 2)) + 365) % 365; let sum = 0; S.forEach((s, i) => { W.season[i] = to(W.season[i], auto ? w[s] : +(s === season), 2.4); sum += W.season[i]; }); for (let i = 0; i < 4; i++) W.season[i] /= sum || 1;
      const dry = 1 - clamp(sky.rain + sky.snow + sky.cover); W.petal = dry * max(W.season[0] * 0.8, W.season[2] * 0.45);
      // 여름 소나기의 번개: 두 번 짧게 번쩍입니다
      sky.flash = 0; if (!still && sky.rain > 0.75 && (W.season[1] > 0.5 || kind === 'now' && air && air.storm)) { storm -= dt; if (storm < 0.42) { const a = 0.42 - storm; sky.flash = max(0, 1 - a / 0.10) * 0.7 + (a > 0.17 ? max(0, 1 - (a - 0.17) / 0.24) : 0); } if (storm <= 0) { storm = 6 + random() * 9; const a = random() * 2 * PI; W.bolt = [sin(a) * 330, sin(a + PI / 2) * 330]; } } first = false;
    };
    // 이른 아침 골짜기와 강에 깔리는 안개
    W.mist = (c) => step(5.1, 6.5, c) * (1 - step(8.0, 10.2, c)) * (W.season[0] * 0.40 + W.season[1] * 0.25 + W.season[2] * 0.62 + W.season[3] * 0.34) * (1 - sky.cloud * 0.7);
    W.settle = () => { first = true; W.step(0.016); };
    ask(); setInterval(() => { if (!document.hidden) ask(); }, 12e5);
    return Object.defineProperties(W, { kind: { get: () => kind }, pickSeason: { get: () => season }, air: { get: () => air }, real: { get: () => kind === 'now' && season === 'now' } });
  }
  return { create, KINDS, SEASONS };
})();
