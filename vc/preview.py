"""Draw the exact VC layer on the host. Pass a PNG path and optionally eight sample integers."""
import pathlib, subprocess, sys, tempfile
from PIL import Image

root = pathlib.Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as d:
    subprocess.run([sys.executable, root/'art.py', d], check=True)
    src = """
#include "dash.h"
#include <stdio.h>
#include <stdlib.h>
int main(int argc, char **argv) {
    vc_values v = {0, 0, 3400, -70, 26, 54, 3, -1};
    if (argc==9) v = (vc_values){atoi(argv[1]),atoi(argv[2]),atoi(argv[3]),atoi(argv[4]),
        atoi(argv[5]),atoi(argv[6]),atoi(argv[7]),atoi(argv[8])};
    else if (argc!=1) return 1;
    vc_draw(v,7000,6000,0);
    fwrite(vc_frame,1,sizeof(vc_frame),stdout);
}
"""
    exe = pathlib.Path(d)/'draw'
    subprocess.run(['cc','-std=c99','-Wall','-I',root,'-I',d,'-x','c','-','-o',exe],input=src.encode(),check=True)
    frame = subprocess.check_output([exe,*sys.argv[2:]])
    Image.frombytes('RGBA',(1440,542),frame).save(sys.argv[1])
