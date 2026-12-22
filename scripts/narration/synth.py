"""Renders narration clips with Piper (offline neural text-to-speech) and ffmpeg.

Called by scripts/build-narration.mjs with a job file of JSON lines:
  {"key": "...", "text": "..."}
Writes <out_dir>/<key>.ogg (Opus, mono) for each line.

  python synth.py <model.onnx> <jobs.jsonl> <out_dir>
"""

import json
import re
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

from piper import PiperVoice, SynthesisConfig

# Spoken-only fixes: the key is computed from the display text, so these never change it.
SAY = [
    (re.compile(r"\bAIs\b"), "A Eyes"),
    (re.compile(r"\bAI\b"), "A I"),
    (re.compile(r"\bk-NN\b"), "K N N"),
    (re.compile(r"\bBit 2\.0\b"), "Bit two point oh"),
]


def spoken(text: str) -> str:
    for pattern, replacement in SAY:
        text = pattern.sub(replacement, text)
    return text


def main() -> None:
    model, jobs_path, out_dir = sys.argv[1], Path(sys.argv[2]), Path(sys.argv[3])
    out_dir.mkdir(parents=True, exist_ok=True)
    voice = PiperVoice.load(model)
    # A little slower than normal speech, and steady, for early readers.
    config = SynthesisConfig(length_scale=1.12, noise_scale=0.6, noise_w_scale=0.7)
    jobs = [json.loads(line) for line in jobs_path.read_text(encoding="utf-8").splitlines() if line.strip()]
    with tempfile.TemporaryDirectory() as tmp:
        for n, job in enumerate(jobs, 1):
            wav_path = Path(tmp) / f"{job['key']}.wav"
            with wave.open(str(wav_path), "wb") as wav:
                voice.synthesize_wav(spoken(job["text"]), wav, syn_config=config)
            ogg_path = out_dir / f"{job['key']}.ogg"
            subprocess.run(
                ["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav_path),
                 "-af", "silenceremove=start_periods=1:start_threshold=-50dB,adelay=120:all=1,apad=pad_dur=0.15",
                 "-ac", "1", "-c:a", "libopus", "-b:a", "20k", "-application", "voip", str(ogg_path)],
                check=True,
            )
            if n % 50 == 0 or n == len(jobs):
                print(f"  {n}/{len(jobs)}", flush=True)


if __name__ == "__main__":
    main()
