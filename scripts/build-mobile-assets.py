#!/usr/bin/env python3
"""生成手机端瘦身资源：签图 WebP 缩略图 + 字体 woff2 子集。

用法：python scripts/build-mobile-assets.py
源文件：assets/fortune-final/*.jpg、源素材/字体原始文件/*（首次可放 assets/fonts 旧文件，脚本会自动兼容）
输出：assets/fortune-thumb/{id}.webp（宽 280）、assets/fonts/MaShanZheng-subset.woff2、SmileySans-subset.woff2
"""
from __future__ import annotations

import pathlib
import re
import string

from PIL import Image
from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
FONTS_DIR = ROOT / "assets" / "fonts"
ORIGINAL_FONTS_DIR = ROOT / "源素材" / "字体原始文件"


def find_font(candidates: list[pathlib.Path]) -> pathlib.Path:
    for path in candidates:
        if path.exists():
            return path
    raise FileNotFoundError(f"找不到字体文件：{[str(p) for p in candidates]}")


def collect_ui_text() -> str:
    chunks: list[str] = []
    for pattern in ("*.html", "*.js", "*.css", "*.webmanifest"):
        for path in ROOT.glob(pattern):
            if path.name.endswith(".min.js"):
                continue
            chunks.append(path.read_text(encoding="utf-8", errors="ignore"))
    for sub in ("src", "shared"):
        directory = ROOT / sub
        if directory.exists():
            for path in directory.glob("*.js"):
                chunks.append(path.read_text(encoding="utf-8", errors="ignore"))
    return "\n".join(chunks)


def build_display_chars() -> str:
    app_js = (ROOT / "app.js").read_text(encoding="utf-8", errors="ignore")
    names = re.findall(r'name:\s*"([^"]+)"', app_js)
    fixed = [
        "新年上上签",
        "福",
        "新年来抽签",
        "抽支上上签",
        "财运签 · 健康签 · 事业签",
        "抽一支新年好运签",
        "正在摇签…",
        "再抽一支好运签",
        "抽到喜欢的那支，就让它留下来",
        "把好运也送给朋友",
        "我的签匣",
        "这份好运签，已经做好了",
        "2027 羊年好运签盲盒",
        "上上签",
    ]
    chars = set("".join(fixed) + "".join(names))
    # 后台、大屏、海报页的标题也使用展示字体：把这些页面的可见文字一并纳入子集
    for page in ("admin.html", "dashboard.html", "poster.html"):
        path = ROOT / page
        if path.exists():
            html = path.read_text(encoding="utf-8", errors="ignore")
            html = re.sub(r"<script[\s\S]*?</script>|<style[\s\S]*?</style>|<[^>]+>", " ", html)
            chars.update(re.findall(r"[\u4e00-\u9fff]", html))
    chars.update(string.printable.strip())
    chars.update("，。、；：！？（）【】「」『』—…·～＋－×")
    chars.discard("\n")
    chars.discard("\r")
    chars.discard("\t")
    return "".join(sorted(chars))


def subset_font(source: pathlib.Path, target: pathlib.Path, chars: str) -> None:
    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = ["*"]
    options.hinting = False
    options.desubroutinize = True
    options.notdef_glyph = True
    options.notdef_outline = True
    options.recalc_bounds = True
    font = subset.load_font(str(source), options)
    subsetter = subset.Subsetter(options=options)
    subsetter.populate(text=chars)
    subsetter.subset(font)
    subset.save_font(font, str(target), options)
    font.close()
    print(f"[font] {target.name}: {target.stat().st_size / 1024:.1f} KB (glyphs chars={len(chars)})")


def build_thumbnails() -> None:
    source_dir = ROOT / "assets" / "fortune-final"
    target_dir = ROOT / "assets" / "fortune-thumb"
    target_dir.mkdir(parents=True, exist_ok=True)
    total_before = 0
    total_after = 0
    for source in sorted(source_dir.glob("*.jpg")):
        target = target_dir / f"{source.stem}.webp"
        total_before += source.stat().st_size
        with Image.open(source) as image:
            height = round(image.height * 280 / image.width)
            thumb = image.convert("RGB").resize((280, height), Image.LANCZOS)
            thumb.save(target, "WEBP", quality=72, method=6)
        total_after += target.stat().st_size
    print(f"[thumb] {len(list(target_dir.glob('*.webp')))} 张 webp，{total_before / 1048576:.1f}MB → {total_after / 1024:.0f}KB")


def main() -> None:
    build_thumbnails()
    ma_source = find_font([
        ORIGINAL_FONTS_DIR / "MaShanZheng-Regular-v18.ttf",
        FONTS_DIR / "MaShanZheng-Regular-v18.ttf",
    ])
    smiley_source = find_font([
        ORIGINAL_FONTS_DIR / "SmileySans-Oblique.woff2",
        FONTS_DIR / "SmileySans-Oblique.woff2",
    ])
    subset_font(ma_source, FONTS_DIR / "MaShanZheng-subset.woff2", build_display_chars())
    subset_font(smiley_source, FONTS_DIR / "SmileySans-subset.woff2", collect_ui_text())


if __name__ == "__main__":
    main()
