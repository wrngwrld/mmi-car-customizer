"""Render the actual probe pixels over a fictional map using premultiplied source over."""
from pathlib import Path
import subprocess
import sys
import tempfile

from PIL import Image, ImageDraw

stage = Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as work:
    subprocess.run([sys.executable, stage.parent/"art.py", work], check=True)
    exe = Path(work)/"preview"
    source = b"""
#include <stdio.h>
#include "dash.h"
#include "overlay.h"
int main(void) {
    draw_overlay(2960,'B');
    return fwrite(vc_frame,1,sizeof(vc_frame),stdout)!=sizeof(vc_frame);
}
"""
    subprocess.run(["cc","-O2","-std=c99","-I",stage,"-I",stage.parent,"-I",work,
                    "-x","c","-","-o",exe],input=source,check=True)
    overlay = subprocess.check_output([exe])

base = Image.new("RGB",(1440,542),"#263538")
d = ImageDraw.Draw(base)
for y in range(-130,570,70):
    for x in range(-60,1500,140):
        d.polygon([(x,y),(x+114,y+22),(x+99,y+70),(x-20,y+48)], fill="#2f4142")
        d.line([(x-24,y+53),(x+104,y+76),(x+151,y+84)], fill="#687471", width=4)
river = [(1160,-20),(1090,118),(1110,222),(1220,308),(1150,442),(1195,560)]
d.line(river,fill="#496879",width=58)
road = [(-20,290),(248,173),(524,209),(708,308),(850,307),(1120,187),(1460,158)]
d.line(road,fill="#222526",width=27)
d.line(road,fill="#c9bc8f",width=17)
d.line(road,fill="#69a3bd",width=5)
for at,label in [((150,188),"Nordring"),((752,418),"Stadtpark"),((1200,272),"Uferstrasse")]:
    d.text(at,label,fill="#ebefe9")
out = bytearray(base.tobytes())
for p in range(1440*542):
    alpha = overlay[p*4+3]
    if alpha:
        for c in range(3):
            off = p*3+c
            out[off] = min(255,overlay[p*4+c] + (out[off]*(255-alpha)+127)//255)
Image.frombytes("RGB",base.size,bytes(out)).save(sys.argv[1])
