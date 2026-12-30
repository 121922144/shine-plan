"""Render the six curated listening exercises from bank.ts with consistent role voices."""
import asyncio
import json
import re
import subprocess
import tempfile
from pathlib import Path
from preview_voices import generate

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
VOICES = json.loads((HERE / "voices.json").read_text(encoding="utf-8"))
# Amy's approved Ana voice stays fixed across stories. Male voices are provisional.
ROLES = {"Amy": "ana", "Andy": "andrew", "Bobby": "brian",
         "Rabbit": "ana", "Fish": "andrew", "Aunt Lily": "aria"}
DEFAULT = {"all-pilot-01": "aria", "all-pilot-02": "aria",
           "all-pilot-03": "ana", "all-pilot-04": "aria",
           "all-pilot-05": "jenny", "all-pilot-06": "aria"}
# Explicit speaker for quoted lines and unlabelled excerpts.
PICTURE_QUOTES = {"Oh! The cat has a blue nose!": "andrew",
                  "Yes! It's a funny cat.": "ana"}

def turns(text, exercise_id, evidence=False):
    result = []
    for line in text.splitlines():
        line = line.strip().strip('"')
        if not line:
            continue
        match = re.match(r"^(Amy|Andy|Bobby|Rabbit|Fish|Aunt Lily):\s*(.+)$", line)
        if match:
            role, words = match.groups()
            voice = ROLES[role]
        else:
            words = line
            voice = DEFAULT[exercise_id]
            if exercise_id == "all-pilot-02":
                voice = PICTURE_QUOTES.get(words, voice)
            if exercise_id == "all-pilot-01" and words == "My ruler is in my bag.":
                voice = ROLES["Andy"]
        gap = 0.32
        if exercise_id == "all-pilot-05" and words in {"Two!", "One!", "Three!", "Are you ready?"}:
            gap = 1.15
        if exercise_id == "all-pilot-03" and words == "Who am I?":
            gap = 0.9
        result.append((words, voice, gap))
    if not result:
        raise ValueError("Empty audio script")
    return result

def ffmpeg(*args):
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *map(str, args)], check=True)

async def render(parts, output):
    output.parent.mkdir(parents=True, exist_ok=True)
    if len(parts) == 1:
        words, voice, _ = parts[0]
        await generate(words, VOICES[voice], output, True)
        return
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        segments = []
        for i, (words, voice, gap) in enumerate(parts):
            mp3 = tmp / f"{i}.mp3"
            wav = tmp / f"{i}.wav"
            await generate(words, VOICES[voice], mp3, True)
            ffmpeg("-i", mp3, "-af", f"apad=pad_dur={gap if i < len(parts)-1 else 0}", "-ar", 24000, "-ac", 1, "-c:a", "pcm_s16le", wav)
            segments.append(wav)
        manifest = tmp / "concat.txt"
        manifest.write_text("".join(f"file '{p.name}'\n" for p in segments), encoding="utf-8")
        ffmpeg("-f", "concat", "-safe", 0, "-i", manifest, "-c:a", "libmp3lame", "-b:a", "64k", output)
    if output.stat().st_size == 0:
        raise RuntimeError(f"Empty output: {output}")

def stage_gift_revision():
    """Publish revised text and recordings in the same commit, never separately."""
    bank = ROOT / "src/features/listening/bank.ts"
    source = bank.read_text(encoding="utf-8")
    start = source.index('  exercise("all-pilot-04",')
    end = source.index('  exercise("all-pilot-05",', start)
    section = source[start:end]
    if "Bobby" not in section:
        if "Aunt Lily" not in section:
            raise RuntimeError("Unexpected birthday exercise")
        return False
    revised = section.replace("Bobby", "Aunt Lily")
    bank.write_text(source[:start] + revised + source[end:], encoding="utf-8")
    # The answer meanings, IDs and truth values are unchanged; retain attempts.
    # Bust the old audio URL when the new text and files are published.
    speech = ROOT / "src/features/listening/speech.ts"
    code = speech.read_text(encoding="utf-8")
    old = "const a=new Audio('/assets/listening/audio/'+(staticPilot ? pilot : 'u5-amy-01')+'/'+id+'.mp3')"
    new = "const a=new Audio('/assets/listening/audio/'+(staticPilot ? pilot : 'u5-amy-01')+'/'+id+'.mp3'+(pilot === 'all-pilot-04' ? '?v=2' : ''))"
    if code.count(old) != 1:
        raise RuntimeError("Unexpected audio URL")
    speech.write_text(code.replace(old, new), encoding="utf-8")
    return True

async def main():
    # The old pilot bank is retired; Level 1 uses micro-listening-audio instead.
    if 'all-pilot-04' not in (ROOT / "src/features/listening/bank.ts").read_text(encoding="utf-8"):
        print("Pilot exercises retired; no pilot audio to generate.")
        return
    gift_revision = stage_gift_revision()
    # Read the actual app content rather than maintain a second, drifting question bank.
    data = json.loads(subprocess.check_output(
        ["node", "--experimental-strip-types", "--disable-warning=ExperimentalWarning", "--input-type=module", "-e",
         "import {exercises} from './src/features/listening/bank.ts'; console.log(JSON.stringify(exercises.filter(e=>/^all-pilot-0[1-6]$/.test(e.id))))"],
        cwd=ROOT, text=True, encoding="utf-8"))
    if len(data) != 6 or any(len(e["questions"]) != 5 for e in data):
        raise RuntimeError("Unexpected pilot bank")
    ids = []
    for exercise in data:
        eid = exercise["id"]
        folder = ROOT / "public" / "assets" / "listening" / "audio" / eid
        if not gift_revision or eid == "all-pilot-04":
            await render(turns(exercise["passage"], eid), folder / f"{eid}.mp3")
            for q in exercise["questions"]:
                qid = q["id"]
                await render([(q["statement"], "jenny", 0)], folder / f"{qid}.mp3")
                await render(turns(q["evidence"], eid, evidence=True), folder / f"{qid}-evidence.mp3")
        expected = [eid] + [q["id"] + suffix for q in exercise["questions"] for suffix in ("", "-evidence")]
        for name in expected:
            path = folder / (name + ".mp3")
            subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries", "stream=codec_name", "-of", "csv=p=0", str(path)], check=True, stdout=subprocess.DEVNULL)
            if path.stat().st_size < 500:
                raise RuntimeError(f"Invalid audio: {path}")
        ids.append(eid)
        print("OK", eid, flush=True)
    # Activate static playback only once all 66 files have been generated.
    (ROOT / "src/features/listening/pilot-audio-ready.ts").write_text(
        "// Generated by scripts/listening/generate_pilot_audio.py\nexport const pilotAudioReady: readonly string[] = " + json.dumps(ids) + "\n", encoding="utf-8")

if __name__ == "__main__":
    asyncio.run(main())
