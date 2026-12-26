"""Report attack offsets in 10 ms windows, reading 16-bit PCM without changing the files."""
from pathlib import Path
import wave
import struct
import math

for path in sorted(Path("public/sound").glob("*.wav")):
    with wave.open(str(path)) as source:
        assert source.getsampwidth() == 2
        rate, channels = source.getframerate(), source.getnchannels()
        raw = source.readframes(source.getnframes())
    samples = struct.unpack(f"<{len(raw)//2}h", raw)
    second, step = rate * channels, round(rate/100) * channels
    print(path)
    for start in range(0, len(samples), second):
        chunk = samples[start:start+second]
        values = []
        for t in range(0, len(chunk), step):
            window = chunk[t:t+step]
            values.append(math.sqrt(sum(x*x for x in window)/len(window)))
        peak = max(values)
        onset = next((i for i,x in enumerate(values) if x >= peak*.18), 0)
        graph = "".join(" .:x@"[min(4,int(6*max(values[j:j+5])/max(peak,1)))] for j in range(0,len(values),5))
        print(start//second,round(peak),onset,graph)
