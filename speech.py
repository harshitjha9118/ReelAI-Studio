import json, sys, subprocess, re, wave, math, array, os
from gtts import gTTS


def run(*args):
    subprocess.run(args, check=True)


def ff(*args):
    run("ffmpeg", "-loglevel", "error", "-y", *args)


def duration(path):
    return float(
        subprocess.check_output(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "csv=p=0",
                path,
            ]
        )
    )


job = json.load(open("input.json"))
lang = job["lang"]
voice = {
    "hi": ["hi-IN-MadhurNeural", "hi-IN-SwaraNeural"],
    "en": ["en-US-GuyNeural", "en-US-JennyNeural"],
}[lang][job["voice"] == "Female"]
lines = []
indexes = []
for index, paragraph in enumerate(job["script"].strip().splitlines()):
    for sentence in re.split(r"(?<=[.!?।])\s+", paragraph):
        words = sentence.split()
        while words:
            n = min(10, len(words))
            while n > 1 and len(" ".join(words[:n])) > 64:
                n -= 1
            lines.append(" ".join(words[:n]))
            indexes.append(index)
            words = words[n:]
if not lines or len(lines) > 250 or any(len(x) > 70 for x in lines):
    raise ValueError("Use shorter lines or fewer scenes")
T = job["seconds"]
engine = os.getenv("TTS", "edge")
lengths = []
for i, line in enumerate(lines):
    path = f"{i}.mp3"
    print("Speech", i + 1, "/", len(lines), engine, flush=True)
    if engine == "edge":
        try:
            subprocess.run(
                [
                    sys.executable,
                    "-m",
                    "edge_tts",
                    "-v",
                    voice,
                    "-t",
                    line,
                    "--write-media",
                    path,
                ],
                timeout=22,
                check=True,
                stderr=subprocess.DEVNULL,
            )
        except (subprocess.SubprocessError, OSError):
            engine = "gtts"
            print("Edge unavailable. Using Google Translate default voice", flush=True)
    if engine == "gtts":
        gTTS(line, lang=lang, timeout=20).save(path)
    if engine not in ("gtts", "edge"):
        raise ValueError("Invalid TTS")
    lengths.append(duration(path))
tempo = sum(lengths) / (T * 0.95)
if tempo > 1.65:
    raise ValueError("Script too long. Reduce text or increase duration.")
marks = []
start = 0
with open("list.txt", "w") as listing:
    for i, (line, d) in enumerate(zip(lines, lengths)):
        slot = T * d / sum(lengths)
        speed = max(0.89, tempo)
        marks.append(
            dict(
                scene=indexes[i],
                start=start,
                end=start + min(slot, d / speed + 0.12),
                text=line,
            )
        )
        ff(
            "-i",
            f"{i}.mp3",
            "-af",
            f"atempo={speed},apad,atrim=duration={slot}",
            "-ar",
            "24000",
            f"{i}.wav",
        )
        listing.write(f"file '{i}.wav'\n")
        start += slot
ff("-f", "concat", "-i", "list.txt", "voice.wav")
json.dump(dict(**job, marks=marks, engine=engine), open("timing.json", "w"))
# Original plucked arpeggio and rising cue tones
rate = 24000
with wave.open("score.wav", "wb") as out:
    out.setparams((1, 2, rate, 0, "NONE", ""))
    notes = [
        261.63,
        392,
        523.25,
        659,
        220,
        330,
        440,
        523,
        174.61,
        349,
        440,
        523,
        196,
        294,
        392,
        494,
    ]
    if job["style"] == "Horror":
        notes = [110, 116, 165, 220] * 4
    for j in range(2 * T):
        f = notes[j % 16]
        samples = array.array("h")
        for k in range(rate // 2):
            t = k / rate
            x = 2 * math.pi * f * t
            samples.append(
                int(
                    9500
                    * min(1, t * 70)
                    * math.exp(-7 * t)
                    * (math.sin(x) + 0.26 * math.sin(2 * x) + 0.3 * math.sin(x / 2))
                )
            )
        out.writeframes(samples.tobytes())
