"""Package the map renderer as a standalone offline VC simulator. Needs Zig 0.13 and Pillow."""
import base64, os, subprocess, sys, tempfile
from pathlib import Path
root = Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as d:
    out = Path(d)
    subprocess.run([sys.executable, root/'art.py', out], check=True)
    (out/'sim.c').write_text("""
#include "dash.h"
uint32_t *frame(int speed,int miles,int rpm,int boost,int power,int torque,int g,int elapsed) {
    vc_draw((vc_values){speed,miles,rpm,boost,power,torque,g,elapsed},7000,6000,0);
    return &vc_frame[0][0];
}
""")
    subprocess.run([os.environ.get('ZIG','zig'),'cc','-target','wasm32-freestanding','-O3',
                    '-nostdlib','-Wl,--no-entry','-Wl,--export=frame','-mbulk-memory',
                    '-I',root,'-I',out,out/'sim.c','-o',out/'sim.wasm'],check=True)
    encoded = base64.b64encode((out/'sim.wasm').read_bytes()).decode()
    Path(sys.argv[1]).write_text((root/'simulator.html').read_text().replace('INSERT_WASM',encoded))
