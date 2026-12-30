// 모형을 짓는 일꾼. 도시를 짓는 0.5초 동안 화면이 멈추지 않도록 따로 돌립니다.
self.window = self;
importScripts(...new URL(location.href).search.slice(1).split('&').map(decodeURIComponent));
onmessage = (e) => { const c = window.MiniSeoul.build(e.data), move = new Set(), dig = (o) => { if (ArrayBuffer.isView(o)) move.add(o.buffer); else if (typeof ImageBitmap !== 'undefined' && o instanceof ImageBitmap) move.add(o); else if (o && typeof o === 'object') Object.values(o).forEach(dig); }; dig(c); postMessage(c, [...move]); };
