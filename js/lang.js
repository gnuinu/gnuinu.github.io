// 사이트 전체의 언어: 한국어, 영어, 일본어, 중국어. 첫 화면, 홈, 배경화면이 함께 씁니다.
// <head> 에서 말 파일(js/words.js, home/words.js, sea/js/words.js) 바로 뒤에 실행해서 글자가 그려지기 전에 바꿉니다.
// 말 파일은 화면의 한국어를 열쇠로 [영어, 일본어, 중국어] 를 window.WORDS 에 더합니다. 같은 한국어라도 자리마다 달라야 하면 data-key 에 다른 열쇠를 적습니다.
window.Lang = (() => {
  'use strict';
  const ALL = ['ko', 'en', 'ja', 'zh'], NAMES = { ko: '한국어', en: 'English', ja: '日本語', zh: '中文' }, ATTR = ['aria-label', 'title', 'placeholder'];
  const root = document.documentElement, seen = new WeakMap(), words = window.WORDS || {};
  const ok = (l) => (ALL.includes(l) ? l : null), saved = () => { try { return localStorage.getItem('gnuinu:lang'); } catch { return null; } };
  // 주소의 ?lang=, 전에 고른 값, 브라우저 언어 순서로 정합니다. 검색 로봇에게는 늘 한국어를 보여 줍니다.
  const langs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'ko'], wants = langs.map((l) => l.slice(0, 2).toLowerCase());
  const guess = () => (/bot|crawl|spider|yeti/i.test(navigator.userAgent) || wants.includes('ko') ? 'ko' : wants.find(ok) || 'en');
  let lang = ok(new URLSearchParams(location.search).get('lang')) || ok(saved()) || guess();

  const find = (key) => (lang === 'ko' || !Object.hasOwn(words, key) ? undefined : words[key][ALL.indexOf(lang) - 1]);
  const t = (ko) => find(ko) ?? ko;
  // 전에 바꿔 둔 글이면 원래 한국어로 되짚고, 그 사이 새로 적힌 글이면 그 글을 봅니다.
  function change(node, name, now, put) {
    const memo = seen.get(node) || {}, old = memo[name], ko = old && old.to === now ? old.ko : now, key = ko.trim(); if (!key) return;
    const own = node.nodeType === 3 && node.parentElement && node.parentElement.dataset.key, word = find(own || key);
    if (word === undefined && !old) return;
    let to = word === undefined ? ko : ko.replace(key, () => word);
    if (word !== undefined && lang !== 'en') to = to.trim();
    memo[name] = { ko, to }; seen.set(node, memo); if (to !== now) put(to);
  }
  function walk(n) {
    if (n.nodeType === 3) return change(n, 'text', n.data, (v) => { n.data = v; });
    if (n.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(n.tagName)) return;
    for (const a of ATTR) { const v = n.getAttribute(a); if (v) change(n, a, v, (w) => n.setAttribute(a, w)); }
    if ('lang' in n.dataset) { if (!n.options.length) for (const l of ALL) { const o = new Option(NAMES[l], l); o.lang = l; n.add(o); } n.value = lang; return; }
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
  document.addEventListener('DOMContentLoaded', () => { eye.disconnect(); walk(root); });
  // 고르는 자리: <select data-lang aria-label="언어"></select>
  document.addEventListener('change', (e) => { if (e.target.matches('select[data-lang]')) set(e.target.value); });

  return {
    t, set,
    pick: (ko, en, ja, zh) => ({ ko, en, ja, zh })[lang],
    // 값이 들어가는 말: 말 파일의 window.TALK 에 이름마다 네 언어를 차례로 둡니다.
    talk: (name, ...args) => { const v = window.TALK[name][ALL.indexOf(lang)]; return typeof v === 'function' ? v(...args) : v; },
    locale: () => (lang === 'ko' ? 'ko-KR' : langs.find((l) => l.slice(0, 2).toLowerCase() === lang) || { en: 'en-US', ja: 'ja-JP', zh: 'zh-CN' }[lang]),
    get id() { return lang; }, get us() { return lang === 'en' && /-US$/i.test(langs[0]); },
  };
})();
