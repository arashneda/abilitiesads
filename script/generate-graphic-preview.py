#!/usr/bin/env python3
"""Build smaller animated or static gallery derivatives; do not modify originals."""
import base64, hashlib, json, os, sys
from pathlib import Path
from PIL import Image

NAMES = {"001.gif", "004.gif", "023.gif", "048.gif", "005.webp", "006.webp", "017.webp", "018.webp"}
name = sys.argv[1]
assert name in NAMES, name
source = Path("Graphicdesign") / name
target = source.parent / "previews" / (source.stem + ".webp")
target.parent.mkdir(exist_ok=True)
original_bytes = source.stat().st_size
with Image.open(source) as image:
    width, height = image.size
    if image.is_animated:
        loop = image.info.get("loop", 1)
        # Keep every composited GIF frame and its original delay, rather than a still.
        source_frames = image.n_frames
        delays = []
        for i in range(source_frames):
            image.seek(i)
            delays.append(max(10, int(image.info.get("duration", 100))))
        # Limit the in-card animation to a sensible display resolution and quality.
        for max_width, quality in [(640, 72), (560, 67), (480, 62)]:
            frames = []
            for i in range(source_frames):
                image.seek(i)
                frame = image.convert("RGBA")
                frame.thumbnail((max_width, max_width), Image.Resampling.LANCZOS)
                frames.append(frame)
            frames[0].save(target, "WEBP", save_all=True, append_images=frames[1:],
                           duration=delays, loop=loop, quality=quality, method=3)
            for frame in frames:
                frame.close()
            if target.stat().st_size <= min(600_000, original_bytes * 0.6):
                break
        with Image.open(target) as preview:
            assert preview.is_animated, f"{target} must remain animated"
            assert preview.info.get("loop") == loop, (preview.info, loop)
            preview_frames = preview.n_frames
            preview_delay = 0
            for i in range(preview_frames):
                preview.seek(i)
                preview.load()
                preview_delay += int(preview.info.get("duration", 0))
            assert abs(preview_delay - sum(delays)) <= max(100, sum(delays) * .03), (target, preview_delay, sum(delays))
            frame_info = {"originalFrames": source_frames, "previewFrames": preview_frames,
                          "originalDurationMs": sum(delays), "previewDurationMs": preview_delay,
                          "loop": loop, "previewSize": preview.size}
    else:
        frame = image.convert("RGBA" if "A" in image.getbands() else "RGB")
        frame.thumbnail((1000, 1000), Image.Resampling.LANCZOS)
        frame.save(target, "WEBP", quality=81, method=5)
        frame_info = {"originalSize": [width, height], "previewSize": frame.size}
        frame.close()
data = target.read_bytes()
assert len(data) < original_bytes * .8, (target, len(data), original_bytes)
manifest = {"path": target.as_posix(), "originalBytes": original_bytes, "bytes": len(data),
            "sha256": hashlib.sha256(data).hexdigest(), **frame_info}
print("GRAPHIC_MANIFEST " + json.dumps(manifest, separators=(",", ":")))
if os.environ.get("PREVIEW_EXPORT") == "1":
    encoded = base64.b64encode(data).decode("ascii")
    chunks = [encoded[i:i+10000] for i in range(0, len(encoded), 10000)]
    for i, chunk in enumerate(chunks):
        print(f"GRAPHIC_DATA {target.as_posix()} {i+1}/{len(chunks)} {chunk}")
