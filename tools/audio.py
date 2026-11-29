# 音の下ごしらえ：BGMと効果音の大きさをそろえる値と、BGMのつなぎ目の位置を測って src/audio_meta.json に書く
# 音のファイルを入れかえたら、リポジトリの一番上で  python3 tools/audio.py  → python3 tools/build.py
# 必要: ffmpeg, numpy
# ファイルそのものは書きかえない（ゲームが再生するときに音量とつなぎ目を合わせる）
import json, pathlib, subprocess, re
import numpy as np

BGM_DIR, SFX_DIR = pathlib.Path('public/bgm'), pathlib.Path('assets/sfx')
# BGMの目標の大きさ（LUFS）。fall は暗い曲なので少し小さめ、rampage は少し大きめ
TARGET = {'title': -14, 'run': -14, 'rampage': -13, 'fall': -16, 'michi': -14, 'ending': -14, 'gameover': -13}
XFADE = {'rampage': 1.0, 'run': 1.5, 'ending': 3.0}          # 曲の終わりを頭に重ねる秒数（ほかは2.5秒）
SFX_WEIGHT = {'pop': 0.8, 'crunch': 0.85, 'hit': 0.8, 'gate': 0.6, 'hurt': 1.0, 'item': 0.9, 'roar': 1.0, 'clear': 0.9, 'click': 0.6, 'zap': 0.8}

def lufs(f):
    out = subprocess.run(['ffmpeg', '-nostats', '-i', str(f), '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', out)[-1])

def pcm(f, sr=22050):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(f), '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True)
    return np.frombuffer(r.stdout, dtype=np.float32), sr

def sound_span(f, floor_db=-50):
    x, sr = pcm(f); hop = sr // 100
    env = np.array([np.sqrt((x[i:i + hop] ** 2).mean()) for i in range(0, len(x) - hop, hop)])
    on = np.where(20 * np.log10(env + 1e-9) > floor_db)[0]
    return (on[0] / 100, on[-1] / 100 + 0.01, x[int(on[0] / 100 * sr):int((on[-1] / 100 + 0.01) * sr)]) if len(on) else (0, len(x) / sr, x)

meta = {'bgm': {}, 'sfx': {}}
for f in sorted(BGM_DIR.glob('*.mp3')):
    k = f.stem; L = lufs(f); st, en, _ = sound_span(f)
    g = 10 ** ((TARGET.get(k, -14) - L) / 20)
    meta['bgm'][k] = {'gain': round(float(g), 3), 'start': round(float(st), 2), 'end': round(float(en), 2), 'xf': XFADE.get(k, 2.5), 'lufs': L}
    print(f'BGM {k:9s} {L:6.1f} LUFS → gain {g:.2f}  音のある範囲 {st:.2f}〜{en:.2f}s')
for f in sorted(SFX_DIR.glob('*.mp3')):
    k = f.stem; st, en, seg = sound_span(f, -45)
    rms = 20 * np.log10(np.sqrt((seg ** 2).mean()) + 1e-9)
    g = min(1.6, 10 ** ((-16 - rms) / 20)) * SFX_WEIGHT.get(k, 0.8)
    meta['sfx'][k] = {'gain': round(float(g), 3), 'len': round(float(en), 2)}
    print(f'SFX {k:9s} rms {rms:6.1f} dB → gain {g:.2f}  長さ {en:.2f}s')
pathlib.Path('src/audio_meta.json').write_text(json.dumps(meta, ensure_ascii=False, indent=1))
print('wrote src/audio_meta.json')
