# 배경 소리 만들기

배경화면(`/sea/`, `/korea/`, `/world/`, `/drive/`, `/land/`, `/alien/`, `/space/`, `/fantasy/`, `/city/`)에 넣을 소리를 만드는 지시서입니다. 열 개는 넣었고, **`space`와 `future` 두 개만 남았습니다.** 여덟 개는 무료로 공개된 실제 녹음([출처](SOURCES.md))입니다. 아직 소리가 없는 장면에서는 소리 단추가 나오지 않습니다.

**필요한 것은 영상이 아니라 소리(음향)입니다.** 결과물은 `.m4a` 소리 파일뿐이고, 화면은 쓰지 않습니다.

## 할 일

1. 아래 프롬프트 가운데 `space`와 `future`로 **30초짜리 소리**를 만들어 이 폴더에 넣습니다. (완료)라고 적힌 것은 만들지 않습니다.
2. 소리마다 서로 다른 결과를 **두 개**(`a`, `b`) 만듭니다. 사람이 듣고 고릅니다.
3. `space`를 먼저 만들고 `future`를 만듭니다. 한도에 걸리면 거기까지 올리고, 다음에 이어서 만듭니다.

## 만드는 조건

- **소리나 효과음만 만드는 기능이 있으면 그것을 먼저 씁니다.** 길이는 30초입니다.
- 그런 기능이 없을 때만 Muse Video 2(30초, 16:9)로 만들고 소리만 뽑습니다. 이때도 화면의 완성도는 보지 않고 소리만 보고 고릅니다.
- 어느 방법으로 만들었는지 PR 설명에 적습니다.
- 프롬프트는 아래 영어 문장을 그대로 씁니다. 결과가 기준에 맞지 않아 고쳤다면 고친 문장을 PR 설명에 적습니다.
- 한 번에 만든 30초를 씁니다. 짧은 영상을 이어 붙이지 않습니다.
- 다른 사람의 녹음이나 유튜브 소리를 내려받거나 참고 음원으로 넣지 않습니다.

## 파일

- 이름은 `이름-a.m4a`, `이름-b.m4a`입니다. 예: `space-a.m4a`
- 영상 모델로 만들었다면 소리를 다시 압축하지 않고 그대로 꺼냅니다.

```bash
ffmpeg -i space-a.mp4 -vn -c:a copy space-a.m4a
```

- 영상(mp4)은 저장소에 올리지 않습니다. 용량이 크고 기록에 계속 남습니다.
- 음량 맞추기, 잘라 내기, 반복되게 잇기는 하지 않습니다. 고른 뒤에 한꺼번에 합니다.

## 올리는 방법

- 이미 열려 있는 PR의 `sound-takes` 브랜치에 이어서 올립니다. 브랜치가 없으면 `main`에서 새로 만들어 PR을 엽니다. **`main`에 바로 올리거나 PR을 합치지 않습니다.** `main`은 올리는 즉시 www.gnuinu.com에 공개됩니다.
- 이 폴더에 `.m4a` 파일만 더합니다. `rain.m4a`처럼 `-a`, `-b`가 없는 파일은 사이트가 쓰는 것이니 건드리지 않습니다. `sea/js/sound.js`를 비롯한 다른 파일은 고치지 않습니다.
- PR 설명에 파일마다 쓴 프롬프트와, 아래 기준에 맞지 않는 점을 적습니다. 직접 듣지 못했다면 듣지 못했다고 적습니다.

## 좋은 소리의 기준

- 부드럽고 낮으며, 날카로운 "쉬" 소리나 금속성 소리가 없습니다.
- 처음부터 끝까지 크기가 고르고, 시작과 끝에 소리가 작아지거나 끊기지 않습니다.
- 갑자기 튀는 소리, 똑같이 되풀이되는 소리가 없습니다. 특히 끝부분에서 소리가 커지지 않습니다. 30초를 되풀이해 틀기 때문에 그때마다 크게 들립니다.
- 말소리가 없고, `space`와 `alien`을 뺀 나머지에는 음악도 없습니다.
- 오래 틀어 두어도 거슬리지 않습니다.

## 고른 소리를 사이트에 넣기

여기는 소리를 고른 뒤의 일이라 만드는 쪽에서는 하지 않습니다.

```bash
python3 sea/sound/make.py space 고른파일.m4a
```

튀는 소리와 높은 소리를 다듬고 크기를 맞춰 `sea/sound/space.m4a`를 만듭니다. 그다음 `sea/js/sound.js`의 `READY`에 `'space'`를 더하고 `VERSION`을 올리면, `MIX`에 적힌 장면에서 바로 들립니다.

## 프롬프트

### rain (완료)

모든 배경의 비 오는 날

```text
One continuous 30-second static shot from under a wooden porch at night, looking at a dark garden in gentle rain. Natural field recording: soft, steady rain on broad leaves and wet soil, with a few round drops falling from the eaves nearby. Warm, low and slightly muffled, with even loudness from the first second to the last. No music. No speech.
```

### waves (완료)

바다, 성산일출봉, 독도, 부산, 산토리니, 리우, 금문교

```text
One continuous 30-second static wide shot of a calm sandy beach at dusk. Natural field recording from the dunes: slow, low waves roll in, spread softly over the sand and draw back with a gentle hiss, each one a little different, about eight seconds apart. Deep, rounded and distant, with a quiet sea behind. No music. No speech.
```

### lapping (완료)

달빛 항구, 시드니, 미래 도시 강변

```text
Audio only, no visuals needed. One continuous 30-second ambient sound recording of a small wooden boat moored in a still harbor at night. Natural field recording: small ripples lap softly against the wooden hull and stone quay at irregular moments, with an occasional faint creak of rope. Intimate, warm and very quiet. No music. No speech.
```

### forest (완료)

한라산, 보성, 후지산, 꽃 언덕의 성

```text
Audio only, no visuals needed. One continuous 30-second ambient sound recording of a green forest clearing in soft morning light. Natural field recording: a light breeze moves through the leaves, and a few small songbirds call softly from far away, with long, relaxed pauses between calls. Airy, warm and spacious, birds well in the background. No music. No speech.
```

### wind (완료)

알프스, 협곡, 기자, 구름 위의 성, 눈 오는 날

```text
Audio only, no visuals needed. One continuous 30-second ambient sound recording of a high mountain valley above the clouds. Natural field recording from a sheltered ledge: a low, broad wind rises and falls very slowly, brushing over grass and rock. Soft, deep and smooth, like slow breathing, with even loudness throughout. No music. No speech.
```

### stream (완료)

울산바위, 구름 봉우리

```text
Audio only, no visuals needed. One continuous 30-second ambient sound recording of a shallow stream flowing over mossy stones in a shaded forest. Natural field recording from a few steps away: gentle, low bubbling water with a soft, constantly changing flow. Rounded, warm and calm. No music. No speech.
```

### night (완료)

순천만과 보성의 밤, 그 밖의 따뜻한 밤

```text
Audio only, no visuals needed. One continuous 30-second ambient sound recording of a reed field under the moon on a warm summer night. Natural field recording: a soft, distant chorus of crickets blends into one gentle texture, while a light breeze moves the reeds. Low, mellow and spacious. No music. No speech.
```

### city (완료)

서울, 뉴욕, 파리

```text
Audio only, no visuals needed. One continuous 30-second ambient sound recording above a large city at night from a high balcony. Natural field recording from far above: a soft, low, blended hum of distant traffic, like a faraway river, with a gentle night breeze. Smooth, deep and steady. No music. No speech.
```

### car (완료)

드라이브

```text
Audio only, no visuals needed. One continuous 30-second ambient sound recording from inside a quiet modern car cruising at a constant speed on an empty road at night. Natural cabin recording with the windows closed: a deep, soft tire rumble and a faint, muffled flow of air around the car. Cozy, low and perfectly steady. No music. No speech.
```

### space

우주 여덟 장면

```text
Audio only, no visuals needed. One continuous 30-second ambient sound recording of a planet drifting slowly in deep space. Sound: a very soft, deep, warm ambient drone that swells and fades slowly like breathing, with wide, gentle reverb. Dark, smooth and peaceful, one sustained texture without melody or beat. No speech.
```

### alien (완료)

떠 있는 산, 붉은 행성, 꿈결 구름

```text
Audio only, no visuals needed. One continuous 30-second ambient sound recording of floating islands above glowing pastel clouds. Sound: soft, high wind through a vast open space, with a warm, airy pad underneath and a rare, faint glass-like shimmer far away. Dreamy, slow and gentle, without melody or beat. No speech.
```

### future

미래 도시

```text
Audio only, no visuals needed. One continuous 30-second ambient sound recording of a calm futuristic city at night, heard from a high terrace. Sound: a deep, soft city hum far below, with quiet flying vehicles gliding past in the distance, each a smooth, low whoosh that fades slowly. Warm, spacious and relaxed. No music. No speech.
```
