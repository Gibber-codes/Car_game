import sys, glob, os
import av
import numpy as np
from faster_whisper import WhisperModel


def decode(path):
    """The sound as 16 kHz mono floats, which is what the model takes."""
    out = []
    with av.open(path, mode="r") as box:
        resampler = av.AudioResampler(format="s16", layout="mono", rate=16000)
        for frame in box.decode(audio=0):
            for r in resampler.resample(frame):
                out.append(r.to_ndarray().reshape(-1))
        for r in resampler.resample(None):
            out.append(r.to_ndarray().reshape(-1))
    return np.concatenate(out).astype(np.float32) / 32768.0


folder = sys.argv[1]
model = WhisperModel(sys.argv[2] if len(sys.argv) > 2 else "base.en", device="cpu", compute_type="int8")
for sound in sorted(glob.glob(os.path.join(folder, "*.webm")) + glob.glob(os.path.join(folder, "*.m4a"))):
    print("==", os.path.basename(sound))
    audio = decode(sound)
    print("   length %.1fs, loudest %.3f" % (len(audio) / 16000, float(np.abs(audio).max()) if len(audio) else 0))
    segments, info = model.transcribe(audio, vad_filter=True, word_timestamps=True,
                                      initial_prompt="Notes on a drift car game: clutch kick, handbrake, oversteer, understeer, ramp, barrier, bridge, the 8, gears, revs, steering.")
    # One line for each run of words with no pause of over half a second, so a remark has its own time.
    line, began, last = [], 0.0, 0.0
    for word in (w for s in segments for w in (s.words or [])):
        if line and word.start - last > 0.5:
            print("   [%6.1f - %6.1f] %s" % (began, last, "".join(line).strip()))
            line = []
        if not line:
            began = word.start
        line.append(word.word)
        last = word.end
    if line:
        print("   [%6.1f - %6.1f] %s" % (began, last, "".join(line).strip()))
