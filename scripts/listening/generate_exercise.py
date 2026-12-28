"""Generate exercise audio, keeping character and question voices separate."""
import asyncio
import json
from pathlib import Path
from preview_voices import generate

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent

async def main():
    data = json.loads((HERE / "exercise-amy.json").read_text(encoding="utf-8"))
    voices = json.loads((HERE / "voices.json").read_text(encoding="utf-8"))
    character = voices[data["voice"]]
    teacher = voices[data["question_voice"]]
    folder = ROOT / "public" / "assets" / "listening" / "audio" / data["id"]
    folder.mkdir(parents=True, exist_ok=True)
    # Preserve the approved Amy recordings byte-for-byte when already present.
    await generate(data["passage"], character, folder / (data["id"] + ".mp3"), False)
    for i, q in enumerate(data["questions"], 1):
        key = f'{data["id"]}-q{i}'
        await generate(q["evidence"], character, folder / (key + "-evidence.mp3"), False)
        target = folder / (key + ".mp3")
        await generate(q["statement"], teacher, target, True)
        if target.stat().st_size < 500:
            raise RuntimeError(f"Invalid recording: {target}")
        print("OK", key, teacher["voice"], flush=True)
    # Publish the cache revision with the regenerated files, never before them.
    speech = ROOT / "src/features/listening/speech.ts"
    source = speech.read_text(encoding="utf-8")
    old = "(pilot === 'all-pilot-04' ? '?v=2' : '')"
    new = "(pilot === 'all-pilot-04' || /^u5-amy-01-q[1-5]$/.test(id) ? '?v=2' : '')"
    if new not in source:
        if source.count(old) != 1:
            raise RuntimeError("Unexpected playback URL")
        speech.write_text(source.replace(old, new), encoding="utf-8")

if __name__ == "__main__":
    asyncio.run(main())
