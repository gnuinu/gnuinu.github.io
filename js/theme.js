// 홈과 배경화면 모음의 색. <head> 에서 바로 실행해서 다른 색이 번쩍이지 않게 합니다. 고르지 않으면 기기의 밝게, 어둡게를 따릅니다.
// 색은 각 페이지의 css 에 [data-theme=이름] 으로 적습니다.
(() => {
  'use strict';
  const root = document.documentElement, dark = matchMedia('(prefers-color-scheme:dark)'), ALL = ['light', 'dark', 'paper', 'navy', 'blossom', 'forest'];
  const read = () => { try { return localStorage.getItem('gnuinu:theme'); } catch { return null; } };
  let now;
  function paint() {
    const v = read(); now = ALL.includes(v) ? v : 'auto';
    root.dataset.theme = now === 'auto' ? (dark.matches ? 'dark' : 'light') : now;
    if (!document.body) return;
    const bg = getComputedStyle(document.body).backgroundColor; // 주소창의 색도 맞춥니다
    document.querySelectorAll('meta[name=theme-color]').forEach((m, i) => { if (i) m.remove(); else { m.removeAttribute('media'); m.content = bg; } });
    document.querySelectorAll('input[name=theme]').forEach((r) => { r.checked = r.value === now; });
  }
  paint();
  document.addEventListener('DOMContentLoaded', () => {
    paint();
    const look = document.getElementById('look'); if (!look) return;
    look.addEventListener('change', (e) => { if (e.target.name !== 'theme') return; try { e.target.value === 'auto' ? localStorage.removeItem('gnuinu:theme') : localStorage.setItem('gnuinu:theme', e.target.value); } catch {} paint(); });
    document.addEventListener('pointerdown', (e) => { if (!look.contains(e.target)) look.open = false; });
    look.addEventListener('keydown', (e) => { if (e.key === 'Escape') { look.open = false; look.querySelector('summary').focus(); } });
  });
  dark.addEventListener('change', paint);
  addEventListener('storage', paint);
})();
