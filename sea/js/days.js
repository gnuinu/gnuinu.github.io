// 특별한 날: 이날만 바다가 조금 달라집니다. 주소에 ?day=christmas 처럼 적으면 미리 볼 수 있습니다.
(() => {
  'use strict';
  const NAMES = ['newyear', 'seollal', 'chuseok', 'christmas'], asked = new URLSearchParams(location.search).get('day');
  // 음력은 브라우저의 달력으로 셉니다. 윤달은 '8bis' 처럼 적혀 걸리지 않습니다
  const lunar = (() => { try { const f = new Intl.DateTimeFormat('en-US-u-ca-dangi', { month: 'numeric', day: 'numeric' }); return f.resolvedOptions().calendar === 'dangi' ? (d) => f.format(d) : null; } catch { return null; } })();
  function of(d) {
    const solar = `${d.getMonth() + 1}/${d.getDate()}`; if (solar === '1/1') return 'newyear'; if (solar === '12/24' || solar === '12/25') return 'christmas';
    const l = lunar ? lunar(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12)) : ''; return l === '1/1' ? 'seollal' : l === '8/15' ? 'chuseok' : '';
  }
  let key = '', id = '';
  window.SeaDay = { of, get id() { if (NAMES.includes(asked)) return asked; const d = new Date(), k = d.toDateString(); if (k !== key) { key = k; id = of(d); } return id; } };
})();
