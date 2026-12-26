# 만들어 온 30초 소리를 배경화면에 넣을 파일로 손질합니다. numpy 와 ffmpeg 가 필요합니다.
#   python3 sea/sound/make.py waves 받은파일.m4a      → sea/sound/waves.m4a
#   python3 sea/sound/make.py city 긴녹음.mp3 70 45   → 70초부터 45초만 씁니다
# 되풀이할 때의 겹침은 sea/js/sound.js 가 맡으므로 여기서는 앞뒤를 잇지 않습니다.
import os, re, subprocess, sys
import numpy as np

SR = 48000
# tame: 바탕보다 이만큼(dB) 넘게 튀는 순간을 누름, even: 큰 순간과 잔잔한 순간의 차이를 줄이는 비율, soft: 5kHz 위를 낮추는 크기(dB), low: 이 아래(Hz)의 웅웅거림을 걷어 냄
HOW = {
    'rain': dict(tame=13, soft=-6), 'waves': dict(even=.35), 'wind': dict(even=.3, low=60), 'forest': dict(tame=18, even=.35, soft=-4), 'city': dict(low=45),
    'lapping': dict(tame=14, even=.2, low=110), 'night': dict(low=70, soft=-5), 'stream': dict(soft=-5), 'car': dict(low=45), 'alien': dict(even=.35, low=110),
}
LOUD = -24  # 모든 소리의 평균 크기(LUFS)


def smooth(v, n):
    w = np.hanning(n + 2)[1:-1]
    return np.convolve(np.pad(v, n // 2, 'edge'), w / w.sum(), 'same')[n // 2:n // 2 + len(v)]


def spread(g, k, n):
    return np.interp(np.arange(n), (np.arange(len(g)) + .5) * k, g)[:, None]


def tame(x, over):
    k = SR // 1000; n = len(x) // k; b = x[:n * k].reshape(n, k, 2)
    peak = abs(b).max((1, 2)); rms = np.sqrt((b ** 2).mean((1, 2)))
    at = np.arange(0, n, 50); bed = np.interp(np.arange(n), at, [np.median(rms[max(0, i - 500):i + 500]) for i in at])
    g = np.minimum(1, bed * 10 ** (over / 20) / np.maximum(peak, 1e-9))
    g = np.min([np.roll(g, s) for s in range(-3, 9)], 0)
    return x * spread(smooth(g, 7), k, len(x))


def even(x, amount):
    k = SR // 100; n = len(x) // k; rms = smooth(np.sqrt((x[:n * k].reshape(n, k, 2) ** 2).mean((1, 2))), 80)
    return x * spread((rms / np.sqrt((x ** 2).mean())) ** -amount, k, len(x))


def tone(x, db, low):
    X = np.fft.rfft(x, axis=0); f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= (10 ** (db / 20 / (1 + (5000 / np.maximum(f, 1)) ** 2)))[:, None]; X[f < 35] = 0
    if low: X *= (1 / (1 + (low / np.maximum(f, 1)) ** 6))[:, None]
    return np.fft.irfft(X, len(x), axis=0)


name, src = sys.argv[1:3]; how = HOW.get(name, {}); raw = ['-f', 'f32le', '-ar', str(SR), '-ac', '2']; cut = ['-ss', sys.argv[3], '-t', sys.argv[4]] if len(sys.argv) > 4 else []
x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', *cut, '-i', src, *raw, '-'], check=True, capture_output=True).stdout, 'f4').reshape(-1, 2).astype('f8')
if 'tame' in how: x = tame(x, how['tame'])
if 'even' in how: x = even(x, how['even'])
x = tone(x, how.get('soft', 0), how.get('low', 0)); data = x.astype('f4').tobytes()
log = subprocess.run(['ffmpeg', '-nostats', *raw, '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], input=data, capture_output=True).stderr.decode()
gain = LOUD - float(re.findall(r'I:\s+(-?[\d.]+) LUFS', log)[-1])
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), name + '.m4a')
subprocess.run(['ffmpeg', '-v', 'error', '-y', *raw, '-i', '-', '-af', f'volume={gain}dB,alimiter=limit=0.8:level=0', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-map_metadata', '-1', out], input=data, check=True)
print(name, f'{len(x) / SR:.1f}초', f'{gain:+.1f}dB', f'{os.path.getsize(out) // 1024}KB')
