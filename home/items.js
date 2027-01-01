/* 홈에 나오는 풍경과 한잔각 게임. 한 줄에 하나씩, 새 장면은 해당 묶음 끝에 더합니다.
   clips/이름-l.webp(큰 창문), 이름-w(가로), 이름-p(세로) 그림과 영상을 함께 넣습니다. */
(() => {
  'use strict';
  const WORLDS = { korea: '한국', world: '세계', drive: '드라이브', land: '자연', alien: '외계', space: '우주', fantasy: '판타지', sea: '바다', undersea: '바닷속', city: '미래 도시' };
  // 이름 | 주소 뒤 | 영상의 시간 | 제목 | 한 줄 | 찾는 말(메모용) | 드라이브 시점
  const SCENES = {
    korea: `seoul|1u|night|서울|남산 너머로 불 켜진 한강|한강,남산타워,북한산,롯데타워,야경
      busan|1v|night|부산 광안대교|밤바다 위로 길게 켜진 다리|광안리,해운대,마린시티,바다,야경
      seongsan|1s|dawn|성산일출봉|바다에서 해가 떠오르는 분화구|제주,일출,바다,섬
      dokdo|1x|day|독도|동쪽 끝, 파도 위의 두 섬|동도,서도,바다,섬
      hallasan|1t|day|한라산 백록담|구름보다 높은 화구호|제주,백록담,산,호수
      ulsan|1w|dusk|설악산 울산바위|노을이 물든 바위 병풍|속초,산,바위
      boseong|1z|day|보성 녹차밭|비탈을 따라 굽이치는 초록 줄|차밭,초록
      suncheon|1y|dusk|순천만|갈대밭 사이로 휘어지는 물길|갈대,습지,노을`,
    world: `newyork|1s|night|뉴욕|창문마다 불이 켜진 맨해튼|미국,맨해튼,자유의 여신상,브루클린,야경
      paris|1t|dusk|파리|센강 옆 에펠탑의 저녁|프랑스,에펠탑,센강,루브르
      santorini|1u|dusk|산토리니|절벽 끝에 붙은 흰 마을|그리스,섬,에게해,노을
      fuji|78|dawn|후지산|호수 건너 첫 햇빛을 받는 봉우리|일본,산,호수
      sydney|3q|day|시드니|하얀 지붕과 아치 다리|호주,오페라하우스,하버브리지
      golden|3r|dusk|금문교|붉은 다리 아래로 흐르는 안개|미국,샌프란시스코,다리
      giza|3p|dusk|기자의 피라미드|모래 위로 길어지는 세 그림자|이집트,사막,피라미드
      rio|1v|day|리우데자네이루|바다로 솟은 슈거로프|브라질,예수상,해변`,
    drive: `coastroad|20x|dusk|바닷길|야자수 옆으로 해 질 때까지|드라이브,드라이빙,운전,노을,야자수|chase
      snowroad|1s0|day|눈길|눈 덮인 숲을 지나 도심으로|드라이브,드라이빙,운전,겨울,숲,사슴|chase
      coastseat|c1t|dusk|바닷길 운전석|핸들 너머로 보는 바다|드라이브,1인칭,운전석|cabin
      snowseat|1og|night|눈길 운전석|전조등에 날리는 눈|드라이브,1인칭,운전석,밤|cabin`,
    land: `alps|3k|day|설산|만년설 아래 호수 하나|산,눈,호수,알프스
      canyon|1t|dusk|협곡|강이 깎아 낸 붉은 벽|그랜드캐니언,사막,강
      pillars|3m|dawn|구름 봉우리|구름을 뚫고 선 돌기둥|장가계,안개,산`,
    alien: `rings|1t|dusk|붉은 행성|고리 두른 달이 뜨는 사막|토성,사막,화성
      float|5c|day|떠 있는 산|공중에서 쏟아지는 폭포|아바타,폭포,판도라
      dream|3m|day|꿈결 구름|분홍 구름 위의 돌고리|분홍,고리`,
    space: `earth|74|dusk|지구|반은 저녁, 반은 불빛|행성,낮과 밤,도시 불빛
      moon|8x|day|달|분화구 너머로 뜬 지구|위성,달 표면,크레이터
      jupiter|1u|day|목성|지구보다 큰 붉은 폭풍|행성,대적점
      saturn|3n|dusk|토성|고리에 드리운 행성의 그림자|행성,고리
      sun|3o|day|태양|표면에서 솟는 불길|항성,해,별
      nebula|79|day|성운|별이 태어나는 구름|별구름,가스
      galaxy|3q|day|은하|별 수천억 개의 소용돌이|은하수,별
      blackhole|3r|day|블랙홀|빛까지 휘어 감기는 곳|인터스텔라,중력`,
    fantasy: `poppy|5c|dusk|꽃 언덕의 성|붉은 꽃밭 너머로 불이 켜지는 성|중세,판타지,성,양귀비,노을,마을
      harbor|5d|night|달빛 항구|등불 켜진 골목 끝의 돛배들|중세,판타지,등대,보름달,바다,야경
      skycastle|5e|dusk|구름 위의 성|구름바다를 건너는 긴 돌다리|중세,판타지,성,구름,다리`,
    sea: `lighthouse|2t|dusk|등대섬|노을 진 바다의 작은 등대|섬,노을,바다,파도
      windmill|b8|day|풍차섬|풍차가 도는 한낮의 섬|섬,바다,파도`,
    undersea: `reef|1s|day|산호초|빛 그물이 일렁이는 산호 정원|바닷속,물고기,산호,열대어,거북
      whale|1u|day|고래|수면 아래를 천천히 지나는 혹등고래|바닷속,혹등고래,새끼 고래
      jelly|1v|night|해파리|어두운 물속에서 저절로 켜지는 등불|바닷속,발광,심해,밤
      kelp|1t|day|해초 숲|햇살이 기둥처럼 내려오는 초록 숲|바닷속,다시마,켈프,물고기 떼`,
    city: `downtown|e1|dusk|고층 지구|유리 빌딩 사이로 차가 나는 도심|미래 도시,빌딩,야경,노을,강
      elevator|e2|night|우주 엘리베이터|강 위의 섬에서 하늘로 오르는 길|미래 도시,보름달,야경,강
      riverside|8f|dusk|강변|산책로에서 건너다본 유리 탑들|미래 도시,빌딩,노을,강,산책로
      folded|1v|day|접힌 도시|강과 동네가 벽처럼 말려 올라간 곳|미래 도시,서울,한강,꿈,상상,접힘`,
  };
  const scenes = [];
  for (const [w, text] of Object.entries(SCENES)) text.split('\n').forEach((l) => {
    const [id, seed, time, title, line, , cam] = l.trim().split('|');
    scenes.push({ id, from: w, by: WORLDS[w], title, line, time, href: `../${w}/?time=${time}${cam ? `&cam=${cam}` : ''}#${seed}` });
  });

  // 커플 밸런스는 두 명일 때만 열려서 뺐습니다.
  const games = [['horse', 'horse-race', '경마'], ['spin', 'spin-wheel', '룰렛'], ['ladder', 'ladder', '사다리 타기'], ['funnel', 'funnel-drop', '깔때기'], ['bomb', 'bomb-card', '폭탄 카드'], ['touch', 'touch-roulette', '손가락 룰렛'], ['nunchi', 'nunchi', '눈치게임'], ['reaction', 'reaction', '반응 속도'], ['five', 'stop-five', '5초 정지'], ['telepathy', 'telepathy', '텔레파시']]
    .map(([id, path, title]) => ({ id, title, href: `/hanjan-gak/#/play/${path}` }));

  window.gnuinuItems = { WORLDS, scenes, games };
})();
