"""Synthesize short bubble pops or scene chimes, timed to speech cues."""

import array, json, math, wave

job = json.load(open("timing.json"))
rate = 24000
audio = array.array("h", [0]) * (rate * job["seconds"])
for mark in job["marks"]:
    for offset, frequency in [(0, 420), (0.08, 630), (0.16, 840)]:
        start = int((mark["start"] + offset) * rate)
        for k in range(min(rate // 5, len(audio) - start)):
            t = k / rate
            phase = 2 * math.pi * frequency * t * (1 + 1.6 * t)
            audio[start + k] += int(
                2600 * min(1, t * 200) * math.exp(-24 * t) * math.sin(phase)
            )
with wave.open("effects.wav", "wb") as out:
    out.setparams((1, 2, rate, 0, "NONE", ""))
    out.writeframes(audio.tobytes())
