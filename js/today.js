// 방문자 수: 같은 브라우저는 하루에 한 번만 더합니다. 서버 코드는 server/worker.js 입니다.
(() => {
  if (location.hostname !== 'www.gnuinu.com' || top !== self) return;
  const url = 'https://api.gnuinu.com/today', key = 'gnuinu:day', box = document.getElementById('visits');
  const day = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
  // 저장소가 막힌 브라우저는 열 때마다 세어질 수 있으므로 읽기만 합니다.
  let add = false;
  try { add = localStorage.getItem(key) !== day; if (add) localStorage.setItem(key, day); } catch { add = false; }
  if (!add && !box) return;
  const undo = () => { if (add) try { localStorage.removeItem(key); } catch {} };
  fetch(url, { method: add ? 'POST' : 'GET', keepalive: true, credentials: 'omit' })
    .then((r) => (r.ok ? r.json() : Promise.reject()))
    .then(({ today, total }) => {
      if (!box || !(total > 0)) return;
      const [a, b] = box.querySelectorAll('b');
      a.textContent = today.toLocaleString('ko-KR'); b.textContent = total.toLocaleString('ko-KR');
      box.hidden = false;
    })
    .catch(undo);
})();
