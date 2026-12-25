# 배경 소리 만들기

배경화면(`/sea/`, `/korea/`, `/world/`, `/drive/`, `/land/`, `/alien/`, `/space/`, `/fantasy/`, `/city/`)에 넣을 소리를 만드는 지시서입니다. 지금 소리는 `sea/js/sound.js`가 합성하는데 기계음처럼 들려서, 여기서 만든 소리로 바꾸려고 합니다.

## 할 일

1. 아래 프롬프트로 영상을 만들고, 소리만 뽑아 이 폴더에 넣습니다.
2. **먼저 `rain`과 `waves`만** 만들어 올립니다. 사람이 들어 보고 좋다고 하면 나머지 열 개를 만듭니다.
3. 소리마다 서로 다른 결과를 **세 개**(`a`, `b`, `c`) 만듭니다. 사람이 듣고 고릅니다.

## 만드는 조건

- 모델은 Muse Video 2, 길이 30초, 비율 16:9입니다.
- 프롬프트는 아래 영어 문장을 그대로 씁니다. 결과가 기준에 맞지 않아 고쳤다면 고친 문장을 PR 설명에 적습니다.
- 한 번에 만든 30초를 씁니다. 짧은 영상을 이어 붙이지 않습니다.
- 다른 사람의 녹음이나 유튜브 소리를 내려받거나 참고 음원으로 넣지 않습니다.

## 파일

- 이름은 `이름-a.m4a`, `이름-b.m4a`, `이름-c.m4a`입니다. 예: `rain-a.m4a`
- 영상에서 소리를 다시 압축하지 않고 그대로 꺼냅니다.

```bash
ffmpeg -i rain-a.mp4 -vn -c:a copy rain-a.m4a
```

- 영상(mp4)은 저장소에 올리지 않습니다. 용량이 크고 기록에 계속 남습니다.
- 음량 맞추기, 잘라 내기, 반복되게 잇기는 하지 않습니다. 고른 뒤에 한꺼번에 합니다.

## 올리는 방법

- `main`에서 `sound-takes` 브랜치를 만들어 올리고 PR을 엽니다. **`main`에 바로 올리거나 PR을 합치지 않습니다.** `main`은 올리는 즉시 www.gnuinu.com에 공개됩니다.
- 이 폴더에 `.m4a` 파일만 더합니다. `sea/js/sound.js`를 비롯한 다른 파일은 고치지 않습니다.
- PR 설명에 파일마다 쓴 프롬프트와, 아래 기준에 맞지 않는 점을 적습니다. 직접 듣지 못했다면 듣지 못했다고 적습니다.

## 좋은 소리의 기준

- 부드럽고 낮으며, 날카로운 "쉬" 소리나 금속성 소리가 없습니다.
- 처음부터 끝까지 크기가 고르고, 시작과 끝에 소리가 작아지거나 끊기지 않습니다.
- 갑자기 튀는 소리, 똑같이 되풀이되는 소리가 없습니다.
- 말소리가 없고, `space`와 `alien`을 뺀 나머지에는 음악도 없습니다.
- 오래 틀어 두어도 거슬리지 않습니다.

## 프롬프트

### rain

모든 배경의 비 오는 날

```text
One continuous 30-second static shot from under a wooden porch at night, looking at a dark garden in gentle rain. Natural field recording: soft, steady rain on broad leaves and wet soil, with a few round drops falling from the eaves nearby. Warm, low and slightly muffled, with even loudness from the first second to the last. No music. No speech.
```

### waves

바다, 성산일출봉, 독도, 부산, 산토리니, 리우, 금문교

```text
One continuous 30-second static wide shot of a calm sandy beach at dusk. Natural field recording from the dunes: slow, low waves roll in, spread softly over the sand and draw back with a gentle hiss, each one a little different, about eight seconds apart. Deep, rounded and distant, with a quiet sea behind. No music. No speech.
```

### lapping

달빛 항구, 시드니, 미래 도시 강변

```text
One continuous 30-second static shot of a small wooden boat moored in a still harbor at night. Natural field recording: small ripples lap softly against the wooden hull and stone quay at irregular moments, with an occasional faint creak of rope. Intimate, warm and very quiet. No music. No speech.
```

### forest

한라산, 보성, 후지산, 꽃 언덕의 성

```text
One continuous 30-second static shot of a green forest clearing in soft morning light. Natural field recording: a light breeze moves through the leaves, and a few small songbirds call softly from far away, with long, relaxed pauses between calls. Airy, warm and spacious, birds well in the background. No music. No speech.
```

### wind

알프스, 협곡, 기자, 구름 위의 성, 눈 오는 날

```text
One continuous 30-second static wide shot of a high mountain valley above the clouds. Natural field recording from a sheltered ledge: a low, broad wind rises and falls very slowly, brushing over grass and rock. Soft, deep and smooth, like slow breathing, with even loudness throughout. No music. No speech.
```

### stream

울산바위, 구름 봉우리

```text
One continuous 30-second static shot of a shallow stream flowing over mossy stones in a shaded forest. Natural field recording from a few steps away: gentle, low bubbling water with a soft, constantly changing flow. Rounded, warm and calm. No music. No speech.
```

### night

순천만과 보성의 밤, 그 밖의 따뜻한 밤

```text
One continuous 30-second static shot of a reed field under the moon on a warm summer night. Natural field recording: a soft, distant chorus of crickets blends into one gentle texture, while a light breeze moves the reeds. Low, mellow and spacious. No music. No speech.
```

### city

서울, 뉴욕, 파리

```text
One continuous 30-second static shot over a large city at night from a high balcony. Natural field recording from far above: a soft, low, blended hum of distant traffic, like a faraway river, with a gentle night breeze. Smooth, deep and steady. No music. No speech.
```

### car

드라이브

```text
One continuous 30-second shot from inside a quiet modern car cruising at a constant speed on an empty road at night. Natural cabin recording with the windows closed: a deep, soft tire rumble and a faint, muffled flow of air around the car. Cozy, low and perfectly steady. No music. No speech.
```

### space

우주 여덟 장면

```text
One continuous 30-second static shot of a planet drifting slowly in deep space. Sound: a very soft, deep, warm ambient drone that swells and fades slowly like breathing, with wide, gentle reverb. Dark, smooth and peaceful, one sustained texture without melody or beat. No speech.
```

### alien

떠 있는 산, 붉은 행성, 꿈결 구름

```text
One continuous 30-second static shot of floating islands above glowing pastel clouds. Sound: soft, high wind through a vast open space, with a warm, airy pad underneath and a rare, faint glass-like shimmer far away. Dreamy, slow and gentle, without melody or beat. No speech.
```

### future

미래 도시

```text
One continuous 30-second static shot of a calm futuristic city at night, seen from a high terrace. Sound: a deep, soft city hum far below, with quiet flying vehicles gliding past in the distance, each a smooth, low whoosh that fades slowly. Warm, spacious and relaxed. No music. No speech.
```
