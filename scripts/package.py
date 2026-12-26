"""Package the local release and buildable source without private audio or unprocessed assets."""
from pathlib import Path
import json
import wave
import zipfile

ROOT = Path(__file__).resolve().parent.parent
VERSION = json.loads((ROOT / "package.json").read_text())["version"]
assert VERSION == "3.0.0"
assert json.loads((ROOT / "package-lock.json").read_text())["version"] == VERSION
assert f"version = '{VERSION}'" in (ROOT / "src/catalog.ts").read_text()


def voice_samples(path):
    with wave.open(str(path), "rb") as clip:
        assert (clip.getnchannels(), clip.getframerate(), clip.getsampwidth()) == (1, 32000, 2), path
        return clip.readframes(clip.getnframes())


# Check the clips before writing any bundle. The last 80 ms of every
# combat slot are unused so adjacent calls cannot bleed into one another.
bank = voice_samples(ROOT / "public/sound/breath.wav")
assert len(bank) == 20 * 64000
slots = [bank[i:i + 64000] for i in range(0, len(bank), 64000)]
assert len(set(slots)) == 20 and all(any(s[:58880]) and not any(s[58880:]) for s in slots)
dialogue = set()
for folder in ("voices", "victory"):
    for path in (ROOT / "public" / folder).glob("*.wav"):
        pcm = voice_samples(path)
        assert any(pcm) and 0.55 <= len(pcm) / 64000 <= 3.3, path
        dialogue.add(pcm)
assert len(dialogue) == 20

common = [ROOT / path for path in (
    "README.md", ".env.example", "启动长矛对决.command",
    "docs/2.8开发与验收.md", "docs/2.7开发与验收.md", "docs/2.6开发与验收.md", "docs/2.5开发与验收.md", "docs/Rocketbox-LICENSE.md", "docs/Three-LICENSE.txt", "docs/2.4开发与验收.md", "docs/Scan-LICENSE.txt", "docs/Javelin-LICENSE.txt", "docs/Babylon-LICENSE.md",
    "docs/ws-LICENSE.txt", "docs/art.md", "docs/开发与部署.md", "docs/验收记录.md",
    "docs/来源与动捕.md", "docs/2.3开发与验收.md", "docs/2.2开发与验收.md", "docs/2.1开发与验收.md","docs/CMU-README.txt", "docs/2.0开发与验收.md"
)]


def files(folder):
    return sorted(p for p in (ROOT / folder).rglob("*")
                  if p.is_file() and not p.name.startswith(".") and "__pycache__" not in p.parts)


common.extend(p for p in files("public") if p.name not in ("game.js", "faces.jpg", "game.js.LEGAL.txt"))
common += [ROOT / "docs" / p for p in ("2.9开发与验收.md","创作工坊使用手册.md")]
common += [ROOT / "docs/2.11开发与验收.md"]
common += files("docs/验收-2.11/final")
common += files("docs/验收-2.11.2")
common += files("docs/验收-2.11.3")
common += files("docs/验收-2.11.4")
common += files("docs/验收-2.11.5")
common += files("docs/验收-2.11.6")
common += files("docs/验收-2.11.7")
common += files("docs/验收-2.12.2")
common += files("docs/验收-2.13.0")
common += files("docs/验收-2.14.0")
common += files("docs/验收-2.15.0")
common += files("docs/验收-2.16.0")
common += files("docs/验收-2.17.0")
common += files("docs/验收-2.18.0")
common += files("docs/验收-2.19.0")
common += files("docs/验收-2.20.0")
common += files("docs/验收-3.0.0")
common += [ROOT / "docs/验收-2.11" / name for name in (
    "骨骼与终结.mp4","骨骼编排.png","握刀指骨.png","面部编辑.png","对手关节.png",
    "双人连招.png","受击倒地.png","格挡反击.png","终结电影.png"
)]
common += [ROOT / "docs/2.10开发与验收.md"]
common += files("docs/验收-2.10/final")
common += [ROOT / "docs/验收-2.10" / name for name in (
    "双人编排.mp4","双人编排.png","镜头编排.png","格挡反击.png","受击倒地.png","终结特写.png"
)]
common += files("docs/验收-2.9/final")
common += [ROOT / "docs/验收-2.9" / name for name in (
    "交锋与终结.mp4","同机位对照.mp4","preview.mp4","横屏试招.mp4",
    "并排对照.png","训练刀.png","正式刀.png","创作工坊.png","双掩体.png",
    "终结特写.png","命中前.png","握刀特写.png","bow试招.png",
    "568.png","667.png","844.png","实战试玩.png","双垒切磋.png"
)]
launcher = ROOT / "启动创作工坊.command"
edit_ui = [launcher,ROOT / "editor/index.html",ROOT / "editor/editor.css"]
runtime = common + [ROOT / "public/game.js", ROOT / "dist/server.cjs"]
runtime += list((ROOT / "public").glob("game.js.LEGAL.txt"))
runtime += list((ROOT / "dist").glob("server.cjs.LEGAL.txt"))
source = common + [ROOT / name for name in (
    "package.json", "package-lock.json", "tsconfig.json", ".prettierrc", ".prettierignore", ".gitignore"
)] + files("src") + files("test") + files("scripts") + [ROOT / "studio" / name for name in ("index.html","studio.ts")]

source += edit_ui + sorted((ROOT / "editor").glob("*.ts"))
workshop = runtime + edit_ui + [ROOT / "editor/editor.js"] + list((ROOT / "editor").glob("editor.js.LEGAL.txt"))
for label, items in [("连招版", runtime), ("创作工坊", workshop), ("源码", source)]:
    bundle = ROOT / f"长矛对决-{label}-{VERSION}.zip"
    with zipfile.ZipFile(bundle, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as out:
        for path in items:
            out.write(path, Path("长矛对决") / path.relative_to(ROOT))
    with zipfile.ZipFile(bundle) as out:
        assert out.testzip() is None
        assert ("长矛对决/editor/index.html" in out.namelist()) == (label!="连招版")
        assert ("长矛对决/editor/editor.js" in out.namelist()) == (label=="创作工坊")
        assert not any(v.endswith(("draft.json",".tmp","/current")) for v in out.namelist())
        if label!="连招版":
            assert (out.getinfo("长矛对决/启动创作工坊.command").external_attr >> 16) & 0o100
        assert len(set(out.namelist())) == len(items)
        assert not any(".dat" in v or "originals" in v or ".env" in v and not v.endswith(".env.example") for v in out.namelist())
        assert not any(v.endswith(("slash.json","BNR-LICENSE.txt")) or "评估-2.5" in v for v in out.namelist())
        roster = {Path(v).stem for v in out.namelist() if "/voices/" in v and v.endswith(".wav")}
        assert {Path(v).stem for v in out.namelist() if "/victory/" in v and v.endswith(".wav")} == roster
        for prefix in ("长矛对决/public/art/cast", "长矛对决/public/art/cast/side"):
            avatars = {Path(v).stem for v in out.namelist() if str(Path(v).parent) == prefix}
            assert len(roster) == 10 and avatars == roster | {key + "-blue" for key in roster}
        assert {Path(v).stem for v in out.namelist() if v.endswith(".glb")} == roster
        for sub in ("cards","cards/side"):
            names = {Path(v).stem for v in out.namelist() if str(Path(v).parent) == "长矛对决/public/performers/"+sub}
            assert names == roster | {key+"-blue" for key in roster}
        assert not any(v.lower().endswith((".fbx",".tga",".abc",".bvh")) for v in out.namelist())
        assert len([v for v in out.namelist() if "/sound/" in v and v.endswith(".wav")]) == 15
        assert (out.getinfo("长矛对决/启动长矛对决.command").external_attr >> 16) & 0o100
    print(bundle.name, len(items), "files", bundle.stat().st_size, "bytes")
