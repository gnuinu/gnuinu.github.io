// 첫 화면의 언어: 한국어, 영어, 일본어, 중국어. <head> 에서 바로 실행해서 글자가 그려지기 전에 바꿉니다. 말은 words.js 에 있습니다.
// 고른 값은 배경화면(sea/js/lang.js)과 같은 자리에 두므로, 한국어와 영어는 배경화면에도 이어집니다.
const Lang = (() => {
  const ALL = ['ko', 'en', 'ja', 'zh'], root = document.documentElement, first = new WeakMap();
  const ok = (l) => (ALL.includes(l) ? l : null), saved = () => { try { return localStorage.getItem('gnuinu:lang'); } catch { return null; } };
  // 주소의 ?lang=, 전에 고른 값, 브라우저 언어 순서로 정합니다. 검색 로봇에게는 늘 한국어를 보여 줍니다.
  const wants = (navigator.languages || [navigator.language || 'ko']).map((l) => l.slice(0, 2).toLowerCase());
  const guess = () => (/bot|crawl|spider|yeti/i.test(navigator.userAgent) || wants.includes('ko') ? 'ko' : wants.find(ok) || 'en');
  let lang = ok(new URLSearchParams(location.search).get('lang')) || ok(saved()) || guess();

  const word = (ko) => (lang === 'ko' ? ko : (WORDS[ko] || [])[ALL.indexOf(lang) - 1]);
  function text(n) {
    const ko = first.get(n) || n.data, key = ko.trim();
    if (!WORDS[key]) return;
    first.set(n, ko);
    const to = ko.replace(key, () => word(key));
    n.data = lang === 'ja' || lang === 'zh' ? to.trim() : to;
  }
  function walk(n) {
    if (n.nodeType === 3) return text(n);
    if (n.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(n.tagName)) return;
    const name = n.getAttribute('aria-label'), ko = n.dataset.ko || name;
    if (WORDS[ko]) { n.dataset.ko = ko; n.setAttribute('aria-label', word(ko)); }
    if (n.id === 'lang') n.value = lang;
    n.childNodes.forEach(walk);
  }
  const mark = () => { root.lang = lang === 'zh' ? 'zh-Hans' : lang; };
  function set(l) {
    lang = ok(l) || lang; mark();
    try { localStorage.setItem('gnuinu:lang', lang); } catch {}
    walk(root); dispatchEvent(new Event('langchange'));
  }
  mark();
  const eye = new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach(walk)));
  eye.observe(root, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', () => {
    eye.disconnect(); walk(root);
    document.getElementById('lang').addEventListener('change', (e) => set(e.target.value));
  });
  // 만지면 바뀌는 말을 지금 언어로 돌려줍니다.
  const talk = (name, ...args) => { const t = TALK[name][ALL.indexOf(lang)]; return typeof t === 'function' ? t(...args) : t; };
  return { talk };
})();
