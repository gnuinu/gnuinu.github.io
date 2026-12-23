// 해와 달의 위치, 그리고 날씨. 위치 계산은 천문력 근사식이라 화면에 쓰기에 충분한 정도(약 0.1도)입니다.
(() => {
  'use strict';
  const R = Math.PI / 180, DAY = 864e5, E = 23.4397 * R;
  const { sin, cos, atan2, asin, acos, tan } = Math;
  const days = (ms) => ms / DAY - 10957.5; // 2000-01-01 12:00 UTC 기준
  const dec = (l, b) => asin(sin(b) * cos(E) + cos(b) * sin(E) * sin(l));
  const ra = (l, b) => atan2(sin(l) * cos(E) - tan(b) * sin(E), cos(l));
  const sidereal = (d, lon) => (280.16 + 360.9856235 * d) * R + lon * R;

  function sunCoord(d) {
    const M = (357.5291 + 0.98560028 * d) * R;
    const L = M + (1.9148 * sin(M) + 0.02 * sin(2 * M) + 0.0003 * sin(3 * M) + 102.9372 + 180) * R;
    return { ra: ra(L, 0), dec: dec(L, 0) };
  }
  function moonCoord(d) {
    const L = (218.316 + 13.176396 * d) * R, M = (134.963 + 13.064993 * d) * R, F = (93.272 + 13.22935 * d) * R;
    const l = L + 6.289 * R * sin(M), b = 5.128 * R * sin(F);
    return { ra: ra(l, b), dec: dec(l, b), dist: 385001 - 20905 * cos(M) };
  }
  const wrap = (a) => atan2(sin(a), cos(a));
  function horizon(c, d, lat, lon) {
    const h = wrap(sidereal(d, lon) - c.ra), p = lat * R;
    return { alt: asin(sin(p) * sin(c.dec) + cos(p) * cos(c.dec) * cos(h)) / R, hour: h / R };
  }
  function sun(ms, lat, lon) { const d = days(ms); return horizon(sunCoord(d), d, lat, lon); }
  function moon(ms, lat, lon) {
    const d = days(ms), s = sunCoord(d), m = moonCoord(d), at = horizon(m, d, lat, lon);
    const phi = acos(sin(s.dec) * sin(m.dec) + cos(s.dec) * cos(m.dec) * cos(s.ra - m.ra));
    const inc = atan2(149598000 * sin(phi), m.dist - 149598000 * cos(phi));
    const angle = atan2(cos(s.dec) * sin(s.ra - m.ra), sin(s.dec) * cos(m.dec) - cos(s.dec) * sin(m.dec) * cos(s.ra - m.ra));
    // phase: 0 그믐, 0.5 보름, 1 다시 그믐
    return { ...at, light: (1 + cos(inc)) / 2, phase: 0.5 + (0.5 * inc * (angle < 0 ? -1 : 1)) / Math.PI };
  }
  // 그날 해가 높이 h를 지나는 시각. 백야나 극야면 가장 가까운 시각을 돌려줍니다.
  function crossing(dayMs, lat, lon, h, evening) {
    let noon = 0, best = -99;
    for (let m = 0; m < 1440; m += 5) { const a = sun(dayMs + m * 6e4, lat, lon).alt; if (a > best) { best = a; noon = m; } }
    let lo = noon, hi = noon + (evening ? 720 : -720);
    const low = sun(dayMs + hi * 6e4, lat, lon).alt;
    if (best < h) return { ms: dayMs + noon * 6e4, exact: false };
    if (low > h) return { ms: dayMs + hi * 6e4, exact: false };
    for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (sun(dayMs + mid * 6e4, lat, lon).alt > h) lo = mid; else hi = mid; }
    return { ms: dayMs + lo * 6e4, exact: true };
  }

  /* 위치: 권한이 없으면 시간대의 대표 도시로 어림잡습니다. */
  function zonePlace() {
    let zone = '';
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch {}
    const row = `|${window.SeaZones || ''}|`.split(`|${zone},`)[1];
    if (zone && row) { const [lat, lon] = row.split('|')[0].split(',').map(Number); return { lat, lon, exact: false }; }
    return { lat: 36, lon: -new Date().getTimezoneOffset() / 4, exact: false };
  }
  function zoneName(locale = 'ko-KR') {
    try { return new Intl.DateTimeFormat(locale, { timeZoneName: 'longGeneric' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName').value.replace(/\s*(하계\s*)?(표준\s*)?시(간)?$/, ''); } catch { return ''; }
  }

  /* 날씨 */
  const KINDS = {
    clear: { name: '맑음', cover: 0.08, rain: 0, snow: 0, fog: 0 },
    partly: { name: '구름 조금', cover: 0.42, rain: 0, snow: 0, fog: 0 },
    cloudy: { name: '흐림', cover: 0.95, rain: 0, snow: 0, fog: 0.08 },
    fog: { name: '안개', cover: 0.6, rain: 0, snow: 0, fog: 1 },
    drizzle: { name: '이슬비', cover: 0.85, rain: 0.35, snow: 0, fog: 0.25 },
    rain: { name: '비', cover: 0.95, rain: 0.8, snow: 0, fog: 0.22 },
    snow: { name: '눈', cover: 0.85, rain: 0, snow: 0.8, fog: 0.25 },
    storm: { name: '천둥 비', cover: 1, rain: 1, snow: 0, fog: 0.25 },
  };
  const kindOf = (c) => (c >= 95 ? 'storm' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'snow' : (c >= 61 && c <= 67) || (c >= 80 && c <= 82) ? 'rain' : c >= 51 ? 'drizzle' : c >= 45 ? 'fog' : c === 3 ? 'cloudy' : c === 2 ? 'partly' : 'clear');
  async function weather(place) {
    // 위치는 약 10km 단위로 뭉뚱그려 보냅니다.
    const q = new URLSearchParams({ latitude: place.lat.toFixed(1), longitude: place.lon.toFixed(1), current: 'temperature_2m,weather_code,cloud_cover,wind_speed_10m', wind_speed_unit: 'ms' });
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`, { referrerPolicy: 'no-referrer', signal: AbortSignal.timeout ? AbortSignal.timeout(12000) : undefined });
    if (!r.ok) throw new Error(`weather ${r.status}`);
    const c = (await r.json()).current, kind = kindOf(c.weather_code), k = KINDS[kind];
    if (!Number.isFinite(c.temperature_2m)) throw new Error('weather empty');
    const cover = kind === 'clear' || kind === 'partly' ? Math.min(0.7, c.cloud_cover / 100) : k.cover;
    return { ...k, kind, cover, temp: c.temperature_2m, wind: c.wind_speed_10m || 0 };
  }

  window.SeaSky = { sun, moon, crossing, zonePlace, zoneName, weather, KINDS, kindOf };
})();
