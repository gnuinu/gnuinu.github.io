# www.gnuinu.com

[www.gnuinu.com](https://www.gnuinu.com/) 첫 화면입니다. 웹 앱 여섯 개를 그 자리에서 만져 볼 수 있습니다. 빌드도 외부 라이브러리도 없는 정적 페이지입니다. Claude Opus 5.6이 만들었습니다.

- `js/render.js`: WebGL2 구 렌더러와 그림자
- `js/shapes.js`: 글자, 회전체 등 알갱이가 모일 자리 만들기
- `js/scenes.js`: 앱마다 하나씩인 체험 장면
- `js/app.js`: 움직임, 스크롤 전환, 입력

매일 쓰는 화면은 [home/](https://www.gnuinu.com/home/)에 따로 있습니다. 로또 당첨 번호는 `lotto-gak/data/draws.json`, 빅맥 가격은 `mac-per-mac/data/prices.json`에서 읽고, 메모와 기록은 방문자의 브라우저에만 저장합니다. 새 소식은 `home/index.html`에 직접 적습니다.

`og/`는 링크를 공유할 때 보이는 그림(앱들도 이 주소를 씁니다), `home/icons/`는 앱 아이콘이며 둘 다 첫 화면의 장면을 캡처한 것입니다.

앱을 더하려면 `index.html`의 `section`, 이동 점, 전체 앱 목록, `home/index.html`의 앱 목록에 한 줄씩 넣고 `scenes.js`에 같은 id의 장면을 만듭니다.
`CNAME` 파일이 도메인을 연결하므로 지우지 않습니다. 다른 저장소의 GitHub Pages도 `www.gnuinu.com/저장소이름/`으로 열립니다.
