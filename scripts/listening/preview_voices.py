"""Generate comparable English voice samples; no API key required."""
import argparse
import asyncio
import html
import json
from pathlib import Path

import edge_tts

HERE = Path(__file__).resolve().parent
DEFAULT_OUTPUT = HERE.parent.parent / "public" / "assets" / "listening" / "audio" / "preview"
PASSAGE = "Hello! My name is Ben. I’m seven years old. I have a new train. It’s red and yellow. I have two blue cars, too. I like my train."
QUESTION = "Ben has three blue cars."

async def generate(text, voice, path, force):
    if not force and path.exists() and path.stat().st_size > 0:
        return
    temp = path.with_suffix(".tmp")
    for attempt in range(3):
        try:
            await edge_tts.Communicate(text, voice["voice"], rate=voice["rate"], pitch=voice["pitch"]).save(str(temp))
            if not temp.stat().st_size:
                raise RuntimeError("Empty audio")
            temp.replace(path)
            return
        except Exception:
            temp.unlink(missing_ok=True)
            if attempt == 2:
                raise
            await asyncio.sleep(2 ** attempt)

async def main(args):
    voices = json.loads((HERE / "voices.json").read_text(encoding="utf-8"))
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    rows = []
    failures = []
    for key, config in voices.items():
        cells = []
        for kind, text in [("passage", PASSAGE), ("question", QUESTION)]:
            filename = f"{key}-{kind}.mp3"
            try:
                await generate(text, config, output / filename, args.force)
                cells.append(f'<audio controls preload="none" src="{filename}"></audio>')
                print("OK", filename)
            except Exception as exc:
                failures.append(filename)
                cells.append("生成失败")
                print("FAILED", filename, exc)
        rows.append("<tr><th>" + html.escape(config["label"]) + "<br><small>" + html.escape(config["voice"] + " / " + config["rate"] + " / " + config["pitch"]) + "</small></th><td>" + cells[0] + "</td><td>" + cells[1] + "</td></tr>")
    (output / "index.html").write_text(
        '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>闪闪计划 · 音色试听</title><style>body{font:16px system-ui,sans-serif;background:#f7fbff;color:#184c80;padding:16px;max-width:1000px;margin:auto}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:12px;border-bottom:1px solid #dcebf3}audio{width:100%;min-width:140px}small{font-weight:400} @media(max-width:680px){tr,th,td{display:block}thead{display:none}td:before{content:"短文";display:block}td+td:before{content:"判断题"}}</style><h1>闪闪计划 · 音色试听</h1><p>'+html.escape(PASSAGE)+'</p><p>判断题：'+html.escape(QUESTION)+'</p><table><thead><tr><th>音色</th><th>短文</th><th>判断题</th></tr></thead><tbody>'+''.join(rows)+'</tbody></table><script>document.addEventListener("play",e=>{document.querySelectorAll("audio").forEach(a=>{if(a!==e.target)a.pause()})},true)</script></html>',
        encoding="utf-8",
    )
    print("Preview:", output / "index.html")
    if failures:
        print("Failed files:", ", ".join(failures))
        return 1
    return 0

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--force", action="store_true", help="Regenerate existing samples")
    raise SystemExit(asyncio.run(main(parser.parse_args())))
