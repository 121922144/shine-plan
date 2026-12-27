"""Generate versioned exercise audio from the approved source manifest."""
import asyncio
import json
from pathlib import Path
from preview_voices import generate

HERE = Path(__file__).resolve().parent

async def main():
    data = json.loads((HERE / "exercise-amy.json").read_text(encoding="utf-8"))
    voices = json.loads((HERE / "voices.json").read_text(encoding="utf-8"))
    config = voices[data["voice"]]
    folder = HERE.parent.parent / "public" / "assets" / "listening" / "audio" / data["id"]
    folder.mkdir(parents=True, exist_ok=True)
    items = [(data["id"], data["passage"])]
    for i, q in enumerate(data["questions"], 1):
        items.extend([(f'{data["id"]}-q{i}', q["statement"]), (f'{data["id"]}-q{i}-evidence', q["evidence"])])
    for key, text in items:
        await generate(text, config, folder / (key + ".mp3"), True)
        print("OK", key)

if __name__ == "__main__":
    asyncio.run(main())
