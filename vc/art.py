"""Make the fixed artwork and glyphs from the menus' own font. Requires Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import sys

out = Path(sys.argv[1])
font = Path(__file__).resolve().parents[1] / 'menus/fonts/fonts.ttf'
# The same glyph numbering as menus/fonts.py. Use the same Archivo family as the Halo menu.
def glyph(c, size, stretch):
    f = ImageFont.truetype(str(font), size*3)
    ch = chr(0xe000 + 0*0x160 + ord(c)-32)
    im = Image.new("L", (size*4, size*5))
    ImageDraw.Draw(im).text((size//2, size*3), ch, font=f, fill=255, anchor="ls")
    box = im.getbbox()
    w = round(f.getlength(ch)*stretch/3)
    if not box: return Image.new("L",(w,size)), w, 0
    im = im.crop(box)
    im = im.resize((max(1, round(im.width*stretch/3)), max(1,round(im.height/3))),Image.Resampling.LANCZOS)
    shift = 0
    im = im.transform((im.width+shift,im.height),Image.Transform.AFFINE,(1,0,0,0,1,0),Image.Resampling.BICUBIC)
    return im, w, round((box[1]-size*3)/3)

with (out/'art.h').open('w') as h:
    data = bytearray()
    print('static const struct glyph { int start,w,h,advance,top; } glyphs[4][128] = {', file=h)
    for size, stretch, chars in [(166,1.58,'0123456789-'),(36,1.25,'0123456789.-TESTPhaseAB '),(25,1.18,'0123456789-ReadyBoostPowerTorqueG-forcekm/hpmsLadedruckLeistungDrehmomentKraftBereitTestskalaBeispielUminDECKNDVORMULTIPIZHNEAPL 50%/OpaquePremultipliedStraightExamplscale. '),(21,1.24,'km/hpsbarPSNgft-lb ') ]:
        print('{',file=h)
        for c in sorted(set(chars)):
            im,w,y = glyph(c,size,stretch)
            print(f'[{ord(c)}] = {{{len(data)},{im.width},{im.height},{w},{y}}},',file=h)
            data.extend(im.tobytes())
        print('},',file=h)
    print('};',file=h)
    print('static const unsigned char pixels[] = {',file=h)
    for i in range(0,len(data),32): print(','.join(map(str,data[i:i+32]))+',',file=h)
    print('};',file=h)
