#!/usr/bin/env python3
"""Generate derivatives only. No original media or article content is modified."""
import base64, hashlib, json, os, re, sys, urllib.request
from pathlib import Path
from PIL import Image

def export(p, metadata=None):
    data=p.read_bytes()
    info={"path":p.as_posix(),"bytes":len(data),"sha256":hashlib.sha256(data).hexdigest(),**(metadata or {})}
    print("R3_ASSET "+json.dumps(info,separators=(",",":")),flush=True)
    b64=base64.b64encode(data).decode("ascii")
    for pos in range(0,len(b64),10000):
        print(f"R3_DATA {p.as_posix()} {pos//10000+1}/{(len(b64)+9999)//10000} {b64[pos:pos+10000]}",flush=True)
def fetch(url):
    request=urllib.request.Request(url,headers={"User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"})
    with urllib.request.urlopen(request,timeout=45) as r:
        return r.read()
def fonts():
    url="https://fonts.googleapis.com/css2?family=Roboto:wght@400..700&family=Vazirmatn:wght@400..700&display=swap"
    css=fetch(url).decode("utf8")
    assert "@font-face" in css and "Roboto" in css and "Vazirmatn" in css and "unicode-range" in css
    urls=list(dict.fromkeys(re.findall(r"url\((https://fonts\.gstatic\.com/[^)]+\.woff2)\)",css)))
    assert urls, "No WOFF2 fonts returned"
    Path("fonts").mkdir(exist_ok=True)
    for u in urls:
        # Keep names stable, and the original unmodified WOFF2 from Google's public font service.
        name="font-"+hashlib.sha256(u.encode()).hexdigest()[:16]+".woff2"
        p=Path("fonts")/name
        data=fetch(u)
        assert data[:4]==b"wOF2" and len(data)>1000
        p.write_bytes(data);export(p,{"source":u})
        css=css.replace(u,"../fonts/"+name)
    assert not re.search(r"url\(\s*https?://",css), "Unlocalized font request"
    for family in ["roboto","vazirmatn"]:
        p=Path("fonts")/(family+"-OFL.txt")
        data=fetch(f"https://raw.githubusercontent.com/google/fonts/main/ofl/{family}/OFL.txt")
        assert b"SIL OPEN FONT LICENSE" in data
        p.write_bytes(data);export(p,{"license":"OFL-1.1","family":family})
    p=Path("css/fonts-local.css")
    p.write_text("/* Roboto and Vazirmatn: unmodified Google Fonts WOFF2; OFL licenses in ../fonts/. */\n"+css,encoding="utf-8")
    export(p,{"source":url})
def make(source,target,animated=False):
    target.parent.mkdir(exist_ok=True)
    with Image.open(source) as im:
        original_size=im.size
        if animated:
            n=im.n_frames;loop=im.info.get("loop",1);frames=[];dur=[]
            for i in range(n):
                im.seek(i);dur.append(max(10,int(im.info.get("duration",100))))
                frame=im.convert("RGBA");frame.thumbnail((540,540),Image.Resampling.LANCZOS);frames.append(frame)
            frames[0].save(target,"WEBP",save_all=True,append_images=frames[1:],duration=dur,loop=loop,quality=64,method=3)
            for x in frames:x.close()
            with Image.open(target) as preview:
                assert preview.is_animated and preview.info.get("loop")==loop
                total=0
                for i in range(preview.n_frames):
                    preview.seek(i);preview.load();total+=int(preview.info.get("duration",0))
                assert abs(total-sum(dur))<=100
                meta={"originalDurationMs":sum(dur),"previewDurationMs":total,"previewSize":preview.size,"animated":True}
        else:
            frame=im.convert("RGBA" if "A" in im.getbands() else "RGB");frame.thumbnail((640,640),Image.Resampling.LANCZOS)
            frame.save(target,"WEBP",quality=78,method=5)
            if target.stat().st_size>=source.stat().st_size:
                frame.thumbnail((560,560),Image.Resampling.LANCZOS)
                frame.save(target,"WEBP",quality=69,method=5)
            meta={"previewSize":frame.size,"animated":False};frame.close()
    assert target.stat().st_size<source.stat().st_size, (source,target,target.stat().st_size,source.stat().st_size)
    export(target,{"source":source.as_posix(),"originalBytes":source.stat().st_size,"originalSize":original_size,**meta})
group=sys.argv[1]
if group=="fonts":fonts()
elif group=="photo":
    for i in range(1,9):
        n=f"{i:03}.webp";make(Path("photo")/n,Path("photo/mobile")/n)
elif group=="graphic":
    for n in ["001","004","005","006"]:
        src=Path("Graphicdesign")/(n+(".gif" if n in ["001","004"] else ".webp"))
        make(src,Path("Graphicdesign/mobile")/(n+".webp"),n in ["001","004"])
elif group=="articles":
    for n in ["001","005","013","015","article5-image1"]:
        make(Path("article_photo")/(n+".webp"),Path("article_photo/mobile")/(n+".webp"))
else: raise ValueError(group)
