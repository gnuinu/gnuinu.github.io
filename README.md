# www.gnuinu.com

[www.gnuinu.com](https://www.gnuinu.com/) 첫 화면입니다. 웹 앱 여섯 개를 그 자리에서 만져 볼 수 있습니다. 빌드도 외부 라이브러리도 없는 정적 페이지입니다. Claude Opus 5.6이 만들었습니다.

- `js/render.js`: WebGL2 구 렌더러와 그림자
- `js/shapes.js`: 글자, 회전체 등 알갱이가 모일 자리 만들기
- `js/scenes.js`: 앱마다 하나씩인 체험 장면
- `js/app.js`: 움직임, 스크롤 전환, 입력

매일 쓰는 화면은 [home/](https://www.gnuinu.com/home/)에 따로 있습니다. 로또 당첨 번호는 `lotto-gak/data/draws.json`, 빅맥 가격은 `mac-per-mac/data/prices.json`에서 읽고, 메모와 기록은 방문자의 브라우저에만 저장합니다. 새 소식은 `home/index.html`에 직접 적습니다. 달력의 공휴일과 대체공휴일은 `home.js`가 계산하고, 선거일과 임시공휴일은 `ONCE`에 직접 적습니다. 맨 위 검색은 `home/search.js`가 방문자의 화면 안에서만 처리하며 앱, 한잔각 게임, 빅맥계산기 품목, 로또 회차, 금액, 메모를 찾습니다.

`og/`는 링크를 공유할 때 보이는 그림(앱들도 이 주소를 씁니다), `home/icons/`는 앱 아이콘이며 둘 다 첫 화면의 장면을 캡처한 것입니다.

`sea/`는 전체 화면으로 띄워 두는 복셀 바다입니다. 해와 달은 `sky.js`가 방문자의 시간대(또는 허용한 위치)로 계산하고, 날씨는 0.1도로 줄인 좌표로 [Open-Meteo](https://open-meteo.com/)에서 15분마다 받습니다. 이 서비스는 비상업 용도만 무료이고 출처 표시가 필요하므로, 이 페이지에는 광고나 추천 링크를 넣지 않습니다. 풍경은 `models.js`의 `plan(seed)`가 씨앗값으로 정해서 열 때마다 달라지고, 주소 끝의 `#값`이 같으면 같은 풍경이 나옵니다. 모형은 `models.js`, 빛과 물결은 `shaders.js`, 움직임은 `main.js`, 버튼은 `panel.js`입니다.

`city/`는 같은 방식의 미래 도시입니다. `build.js`가 씨앗값으로 상자 약 10만 개를 배치하고 `city.js`가 그립니다. 하늘, 해와 달, 시간 흐름은 `sea/js/engine.js`를, 버튼은 `sea/js/panel.js`를 함께 씁니다. 장면을 더할 때는 `SeaEngine.run`에 `open(seed)`와 `render(dt, state)`를 넘기면 됩니다.

`land/`(자연)와 `alien/`(외계)은 상자 대신 실제 같은 지형을 쓰는 배경입니다. 두 페이지는 `land/js/`를 함께 쓰고 `body`의 `data-world`로 갈립니다. 장소마다 다른 값은 `places.js`에 있고 씨앗값을 64로 나눈 나머지가 장소 번호입니다. 새 장소는 맨 뒤에 더하고, 순서를 바꾸지 않습니다(전에 공유한 주소의 풍경이 달라집니다). `world.js`는 풍경을 열 때 침식된 높이, 나무, 그림자를 텍스처에 한 번 구워 두고 매 순간에는 해와 구름과 카메라만 다시 그립니다. 떠 있는 바위와 폭포는 `isles.js`, 셰이더는 `glsl.js`입니다.

`korea/`(한국)는 같은 방식으로 빚은 한국의 여덟 곳입니다. 땅의 모양은 `land/js/korea.js`, 시점과 건물 배치는 `korea-places.js`, 건물과 다리를 그리는 코드는 `builds.js`입니다. 알려진 높이와 크기를 참고해 식으로 만든 모습이며 측량 자료는 쓰지 않았습니다.

`wallpaper/`(배경화면)는 이 배경들을 모은 화면입니다. 미리보기는 `wallpaper/img/이름-day|dusk|night.webp`이고 각 페이지의 화면을 960×540으로 찍은 것입니다. 배경 페이지의 '4K로 저장'은 이 기기의 화면 비율로 긴 쪽 3840 픽셀까지 다시 그려 저장합니다(`Sea.large()`, 휴대폰 메모리가 모자라면 2880). 배경 다섯 페이지는 스크립트를 함께 쓰므로, `sea/js`, `land/js`, `city/js`나 `sea.css`를 고치면 다섯 `index.html`의 `?v=` 값을 같이 바꿉니다(옛 파일과 섞여 읽히는 것을 막습니다). 둘러보기 패널의 아이콘은 `sea/icons.svg`, 장면 사진은 `sea/scenes.webp`(160×160 다섯 장을 가로로 이어 붙임)입니다. 배경 다섯 페이지와 `wallpaper/`는 한국어와 영어로 나옵니다. 브라우저 언어 목록에 한국어가 없으면 영어이고, `?lang=en`이나 화면의 단추로 바꿉니다. 영어 문구는 `sea/js/lang.js`에 한국어를 열쇠로 모아 두었으므로, 페이지의 한국어를 고치면 그 열쇠도 같이 고칩니다. 배경 페이지의 주소에 `?time=night`, `?sky=snow`를 붙이면 그 시간과 날씨로 열립니다. 배경을 더할 때는 다섯 페이지의 `장면` 메뉴, `wallpaper/index.html`, `home/search.js`에도 넣습니다.

앱을 더하려면 `index.html`의 `section`, 이동 점, 전체 앱 목록, `home/index.html`의 앱 목록(검색어는 `data-words`)에 한 줄씩 넣고 `scenes.js`에 같은 id의 장면을 만듭니다. 한잔각 게임이 늘면 `home/search.js`의 게임 목록에도 더합니다.
`CNAME` 파일이 도메인을 연결하므로 지우지 않습니다. 다른 저장소의 GitHub Pages도 `www.gnuinu.com/저장소이름/`으로 열립니다.
