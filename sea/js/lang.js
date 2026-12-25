// 배경화면의 언어. 화면의 한국어 문구를 열쇠로 영어를 찾아 바꿉니다. 문구를 고치면 여기의 왼쪽도 같이 고칩니다.
// <head> 맨 앞에서 바로 실행해서, 글자가 그려지기 전에 바꿉니다. 자리마다 다른 영어가 필요하면 data-en 을 씁니다.
(() => {
  'use strict';
  const EN = {
    // 제목
    'gnuinu: 지금 한국': 'gnuinu: Korea now', 'gnuinu: 지금 세계': 'gnuinu: The world now', 'gnuinu: 지금 드라이브': 'gnuinu: On the road now', 'gnuinu: 지금 자연': 'gnuinu: Nature now', 'gnuinu: 지금 외계': 'gnuinu: Alien worlds now', 'gnuinu: 지금 우주': 'gnuinu: Space now', 'gnuinu: 중세 판타지': 'gnuinu: Medieval fantasy', 'gnuinu: 지금 바다': 'gnuinu: The sea now', 'gnuinu: 지금 미래 도시': 'gnuinu: Future city now', 'gnuinu 배경화면': 'gnuinu wallpapers',
    '지금 한국': 'Korea now', '지금 세계': 'The world now', '지금 드라이브': 'On the road now', '지금 자연': 'Nature now', '지금 외계': 'Alien worlds now', '지금 우주': 'Space now', '중세 판타지': 'Medieval fantasy', '지금 바다': 'The sea now', '지금 미래 도시': 'Future city now',
    // 장면과 장소
    '한국': 'Korea', '세계': 'World', '드라이브': 'Drive', '자연': 'Nature', '외계': 'Alien', '우주': 'Space', '판타지': 'Fantasy', '바다': 'Sea', '미래 도시': 'Future city',
    '모두': 'All', '성산일출봉': 'Seongsan Ilchulbong', '백록담': 'Hallasan', '서울': 'Seoul', '부산': 'Busan', '울산바위': 'Ulsanbawi', '독도': 'Dokdo', '순천만': 'Suncheon Bay', '보성 녹차밭': 'Boseong tea fields',
    '부산 광안대교': 'Gwangan Bridge, Busan', '한라산 백록담': 'Hallasan crater lake', '설악산 울산바위': 'Ulsanbawi, Seoraksan',
    '뉴욕': 'New York', '파리': 'Paris', '산토리니': 'Santorini', '리우': 'Rio', '리우데자네이루': 'Rio de Janeiro', '후지산': 'Mount Fuji', '피라미드': 'Pyramids', '기자의 피라미드': 'Pyramids of Giza', '시드니': 'Sydney', '금문교': 'Golden Gate',
    '눈길': 'Snow road', '바닷길': 'Coast road', '눈길 운전석': "Snow road, driver's seat", '바닷길 운전석': "Coast road, driver's seat",
    '설산': 'Snowy peaks', '협곡': 'Canyon', '구름 봉우리': 'Cloud peaks', '떠 있는 산': 'Floating mountains', '붉은 행성': 'Red planet', '꿈결 구름': 'Dream clouds',
    '등대섬': 'Lighthouse island', '풍차섬': 'Windmill island', '고층 지구': 'Downtown', '강변': 'Riverside',
    '지구': 'Earth', '달': 'Moon', '목성': 'Jupiter', '토성': 'Saturn', '태양': 'Sun', '성운': 'Nebula', '은하': 'Galaxy', '블랙홀': 'Black hole',
    '꽃 언덕의 성': 'Castle above the poppies', '달빛 항구': 'Moonlit harbor', '구름 위의 성': 'Castle above the clouds',
    // 둘러보기
    '둘러보기': 'Explore', '닫기': 'Close', '새 풍경': 'New view', '전체 화면': 'Full screen', '전체 화면 끝내기': 'Exit full screen',
    '장면': 'Scene', '풍경': 'Place', '시간': 'Time', '날씨': 'Weather', '지금': 'Now', '해돋이': 'Sunrise', '한낮': 'Midday', '노을': 'Sunset', '밤': 'Night', '빠르게': 'Fast', '빠른 하루': 'Time-lapse',
    '실시간': 'Live', '맑음': 'Clear', '구름': 'Cloudy', '비': 'Rain', '눈': 'Snow', '안개': 'Fog', '구름 조금': 'Partly cloudy', '흐림': 'Overcast', '이슬비': 'Drizzle', '천둥 비': 'Thunderstorm',
    '저장': 'Save', '4K 저장': 'Save 4K', '공유': 'Share', '내 위치': 'Location', '모두 보기': 'Gallery',
    '이미지로 저장': 'Save as image', '4K 이미지로 저장': 'Save as 4K image', '이 풍경 공유': 'Share this view', '내 위치의 해와 날씨에 맞추기': 'Location: match the sun and weather where I am', '배경화면 모두 보기': 'Gallery: see all wallpapers',
    '시점': 'View', '3인칭': 'Behind the car', '1인칭': "Driver's seat", '시점 바꾸기': 'View: switch camera',
    '시계와 날씨 늘 보기': 'Keep clock and weather on', '시계 늘 보기': 'Keep clock on', '한 시간마다 새 풍경': 'New view every hour', 'gnuinu 홈으로': 'gnuinu home', '소리 켜기': 'Turn sound on', '소리 끄기': 'Turn sound off',
    '날씨는 약 10km 단위로 줄인 위치로': 'Weather for a location rounded to about 10 km, from', '에서 받습니다(': ' (', '). Claude Opus 5.6 제작': '). Made by Claude Opus 5.6',
    '내 위치 위에서 보기': 'Location: look down on where I am', '내 위치의 해에 맞추기': 'Location: match the sun where I am', '블렌더로 직접 지은 상상 속 풍경입니다. Claude Opus 5.6 제작': 'An imagined place, modeled in Blender. Made by Claude Opus 5.6', '화면을 끌면 돌려 볼 수 있습니다. 지구 사진은': 'Drag to look around. Earth images:', '. Claude Opus 5.6 제작': '. Made by Claude Opus 5.6',
    // 알림
    '날씨를 확인하는 중입니다': 'Checking the weather', '풍경을 불러오는 중입니다.': 'Loading the view', '바다를 불러오는 중입니다.': 'Loading the sea', '도시를 불러오는 중입니다.': 'Loading the city',
    '내 위치에 맞췄습니다': 'Matched to your location', '브라우저 설정에서 위치를 허용해 주세요': 'Allow location in your browser settings', '위치를 찾지 못했습니다': "Couldn't find your location",
    '등대지기를 만났습니다': 'You found the lighthouse keeper', '새해 첫 해돋이': 'First sunrise of the year', '새해 복 많이 받으세요': 'Happy New Year', '설날입니다. 새해 복 많이 받으세요': 'Happy Lunar New Year', '풍성한 한가위 보내세요': 'Happy Chuseok', '메리 크리스마스': 'Merry Christmas',
    '주소를 복사했습니다': 'Link copied', '주소창의 주소를 복사해 주세요': 'Copy the link from the address bar', '저장하지 못했습니다': "Couldn't save the image", '다 그렸습니다. 한 번 더 누르면 저장합니다': 'Ready. Tap once more to save', '저장했습니다': 'Saved',
    // 화면 설명
    '하늘에서 내려다본 한국': 'Korea seen from the sky', '하늘에서 내려다본 세계': 'The world seen from the sky', '달리는 차에서 본 풍경': 'The view from a moving car',
    '하늘에서 본 뉴욕 맨해튼': 'Manhattan, New York, seen from the sky', '하늘에서 본 파리 에펠탑과 센강': 'The Eiffel Tower and the Seine in Paris, seen from the sky', '하늘에서 본 산토리니의 흰 마을과 바다 절벽': 'White villages and sea cliffs of Santorini, seen from the sky', '하늘에서 본 리우데자네이루의 바위산과 해변': 'Granite peaks and beaches of Rio de Janeiro, seen from the sky', '하늘에서 본 후지산과 가와구치 호수': 'Mount Fuji and Lake Kawaguchi, seen from the sky', '하늘에서 본 기자의 피라미드': 'The pyramids of Giza, seen from the sky', '하늘에서 본 시드니 오페라 하우스와 하버 브리지': 'Sydney Opera House and Harbour Bridge, seen from the sky', '하늘에서 본 샌프란시스코 금문교': 'The Golden Gate Bridge in San Francisco, seen from the sky',
    '눈 내린 도시와 숲을 달리는 길': 'Driving through a snowy city and forest', '바닷가 도시와 들판을 달리는 길': 'Driving through a seaside city and open fields', '높은 곳에서 바라본 산과 골짜기': 'Mountains and valleys from high above', '떠 있는 바위산과 거대한 행성': 'Floating mountains and a giant planet', '등대가 있는 작은 섬과 돛단배가 보이는 잔잔한 바다': 'A calm sea with a small lighthouse island and a sailboat', '높은 곳에서 내려다본 미래 도시': 'A future city from high above',
    '하늘에서 본 제주 성산일출봉': 'Seongsan Ilchulbong on Jeju, seen from the sky', '하늘에서 본 한라산 백록담': 'The crater lake of Hallasan, seen from the sky', '하늘에서 본 서울 한강과 남산': 'The Han River and Namsan in Seoul, seen from the sky', '하늘에서 본 부산 광안대교와 마린시티': 'Gwangan Bridge and Marine City in Busan, seen from the sky', '하늘에서 본 설악산 울산바위': 'Ulsanbawi in Seoraksan, seen from the sky', '하늘에서 본 동해의 독도': 'Dokdo in the East Sea, seen from the sky', '하늘에서 본 순천만의 갈대밭과 물길': 'Reed beds and channels of Suncheon Bay, seen from the sky', '하늘에서 본 보성 녹차밭': 'The tea fields of Boseong, seen from the sky',
    '높은 곳에서 내려다본 눈 덮인 산맥과 호수': 'Snowy mountains and lakes from high above', '높은 곳에서 내려다본 붉은 협곡과 강': 'A red canyon and its river from high above', '구름바다 위로 솟은 돌기둥 봉우리들': 'Stone pillars rising above a sea of clouds',
    '폭포가 쏟아지는 떠 있는 바위산과 거대한 행성': 'Floating mountains with waterfalls and a giant planet', '고리 두른 행성이 뜬 붉은 사막과 떠 있는 바위': 'A red desert with floating rocks under a ringed planet', '분홍 구름바다 위에 떠 있는 섬과 거대한 바위 고리': 'Islands and a giant stone ring above pink clouds',
    '등대가 있는 섬과 돛단배가 보이는 잔잔한 바다': 'A calm sea with a lighthouse island and a sailboat', '풍차가 도는 섬과 돛단배가 보이는 잔잔한 바다': 'A calm sea with a windmill island and a sailboat', '팔각정이 있는 섬과 돛단배가 보이는 잔잔한 바다': 'A calm sea with a pavilion island and a sailboat', '큰 나무가 선 섬과 돛단배가 보이는 잔잔한 바다': 'A calm sea with a great tree on an island and a sailboat', '돌기둥이 남은 섬과 돛단배가 보이는 잔잔한 바다': 'A calm sea with an island of old stone columns and a sailboat',
    '강이 굽이치는 도심의 유리 빌딩 숲': 'Glass towers downtown beside a winding river', '강 한가운데 섬에서 하늘로 이어진 우주 엘리베이터와 도시': 'A space elevator rising from an island in the river, with the city around it', '강가 산책로에서 건너다본 미래 도시': 'The future city seen across the river from a promenade', '미래 도시 풍경': 'A future city landscape', '우주 엘리베이터': 'Space elevator',
    '우주에서 본 지구': 'Earth seen from space', '우주에서 내려다본 지구': 'Earth seen from space', '달의 땅 위로 떠 있는 지구': 'Earth above the surface of the Moon', '줄무늬 구름과 대적점이 보이는 목성': 'Jupiter with its cloud bands and Great Red Spot', '고리를 두른 토성': 'Saturn and its rings', '불길이 솟는 태양 표면': 'The surface of the Sun with flames rising from it', '별이 태어나는 빛나는 성운': 'A glowing nebula where stars are born', '별과 먼지가 감긴 나선 은하': 'A spiral galaxy of stars and dust', '빛이 휘어 보이는 블랙홀과 뜨거운 원반': 'A black hole bending the light of its hot disk',
    '상상으로 그린 성운입니다': 'An imagined nebula', '상상으로 그린 나선 은하입니다': 'An imagined spiral galaxy', '중력에 휘는 빛의 길을 계산해 그렸습니다': 'Drawn by tracing how gravity bends light',
    '중세 판타지 풍경': 'A medieval fantasy landscape', '붉은 꽃이 핀 언덕 너머 바위 위에 선 성과 마을': 'A castle and its town on a crag beyond a hill of red poppies', '등불 켜진 골목 끝에 돛배가 떠 있는 항구 마을': 'A harbor town with a lantern-lit lane leading down to sailing ships', '구름바다 위로 솟은 바위산의 성과 긴 돌다리': 'A castle on a rock above a sea of clouds, reached by a long stone bridge',
    // 모음 페이지
    '지구의 땅과 도시 불빛은': 'Earth\'s land and city lights are', '사진입니다.': 'images.',
    '배경화면': 'Wallpapers', '지금 내 시간의 해와 날씨로 움직입니다. 전체 화면으로 띄우거나 4K 이미지로 저장하세요.': 'They follow the sun and weather where you are. Open one full screen or save it in 4K.', '미리보기 시간': 'Preview time', '낮': 'Day', '아무 풍경이나 열기': 'Surprise me',
    '한국과 세계의 풍경은 실제 높이와 크기를 참고해 빚은 모습이며, 지도처럼 정확하지는 않습니다.': 'The scenes of Korea and the world are modeled on real heights and sizes, but they are not map-accurate.', 'Claude Opus 5.6이 만들었습니다.': 'Made by Claude Opus 5.6.',
  };
  ['풍경', '바다', '도시'].forEach((n) => { EN[`이 브라우저에서는 3D ${n}${n === '풍경' ? '을' : '를'} 그릴 수 없습니다. 크롬, 사파리, 엣지의 최신 버전에서 열어 주세요.`] = "This browser can't draw the 3D scene. Please open it in the latest Chrome, Safari or Edge."; });

  // 주소의 ?lang=en, 전에 고른 값, 브라우저 언어 순서로 정합니다. 검색 로봇에게는 늘 한국어를 보여 줍니다.
  const saved = () => { try { return localStorage.getItem('gnuinu:lang'); } catch { return null; } }, ok = (l) => (l === 'ko' || l === 'en' ? l : null), langs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'ko'];
  let lang = ok(new URLSearchParams(location.search).get('lang')) || ok(saved()) || (/bot|crawl|spider|yeti/i.test(navigator.userAgent) || langs.some((l) => /^ko/i.test(l)) ? 'ko' : 'en');
  const locale = () => (lang === 'ko' ? 'ko-KR' : langs.find((l) => /^en/i.test(l)) || 'en-US');
  const t = (ko) => (lang === 'en' && EN[ko]) || ko;

  const texts = new WeakMap(), ATTR = ['aria-label', 'title'], root = document.documentElement;
  function text(n) {
    const now = n.data, old = texts.get(n), ko = old && now === old.en ? old.ko : now, key = ko.trim(); if (!key) return;
    if (lang === 'ko') { if (ko !== now) n.data = ko; return; }
    const own = n.parentElement && n.parentElement.dataset && n.parentElement.dataset.en, to = own || EN[key]; if (!to) return;
    const en = ko.replace(key, () => to).replace(/ {2,}/g, ' '); texts.set(n, { ko, en }); if (now !== en) n.data = en;
  }
  function element(e) {
    if (e.dataset && 'lang' in e.dataset) { e.textContent = lang === 'ko' ? 'English' : '한국어'; e.lang = lang === 'ko' ? 'en' : 'ko'; }
    for (const a of ATTR) { const v = e.getAttribute(a), k = `ko-${a}`; if (v === null) continue; const ko = e.getAttribute(k) || v; if (lang === 'en' && EN[ko]) { if (v !== EN[ko]) { e.setAttribute(k, ko); e.setAttribute(a, EN[ko]); } } else if (e.hasAttribute(k)) { e.setAttribute(a, ko); e.removeAttribute(k); } }
  }
  function walk(n) {
    if (n.nodeType === 3) return text(n); if (n.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(n.tagName)) return;
    element(n); for (let c = n.firstChild; c; c = c.nextSibling) walk(c);
  }
  root.lang = lang;
  const eye = new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(walk))); eye.observe(root, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', () => { eye.disconnect(); walk(root); });
  addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-lang]')) set(lang === 'ko' ? 'en' : 'ko'); });
  function set(l) { lang = l; root.lang = l; try { localStorage.setItem('gnuinu:lang', l); } catch {} walk(root); dispatchEvent(new Event('langchange')); }
  window.Lang = { t, set, locale, get en() { return lang === 'en'; }, us: /-US$/i.test(langs[0]) };
})();
