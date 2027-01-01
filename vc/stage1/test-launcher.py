"""Simulate M.I.B., dmdt and a renderer on the host. No firmware required."""
import os
from pathlib import Path
import shutil
import signal
import subprocess
import sys
import tempfile
import time

root = Path(__file__).resolve().parent
mock_dmdt = '''
import os, sys
from pathlib import Path
path = Path(__file__).parent
command, *args = sys.argv[1:]
context = (path/'active').read_text()
planes = path/('ctx'+context)
case = os.environ['SCENARIO']
if command == 'gs':
    print('display: Cluster Display\\nterminal: LVDS2\\nsize: 1440 x 542')
    print('context id:',context)
    for plane in planes.read_text().split():
        print(f'  {plane} (--)')
elif command == 'gd':
    print('33 97 98 99')
elif command == 'gc':
    print('78 16 97 59\\n80 98 101 102 99\\n81 99\\n82 98 101 102 33')
    if case == 'occupied':
        print('119 96 33')
elif command == 'dc':
    id, *windows = args
    (path/('ctx'+id)).write_text(' '.join(windows))
    with (path/'commands').open('a') as log:
        print(command,*args,file=log)
    if '96' in windows and case == 'dc failure':
        sys.exit(1)  # Simulate failure after a partial change.
elif command == 'sc':
    with (path/'commands').open('a') as log:
        print(command,*args,file=log)
    (path/'active').write_text(args[1])
elif command == 'ts':
    if case == 'photo failure':
        sys.exit(1)
    Path(args[1]).touch()
    if case == 'external switch' and args[1].endswith('-B.png'):
        (path/'active').write_text('81')
'''
mock_renderer = '''
import os, sys, time
from pathlib import Path
assert sys.argv[1:3] == ['96','overlay']
phase = Path(sys.argv[3])
print('VC probe posted first frame',flush=True)
last = ''
while True:
    if phase.exists():
        observed = phase.read_text().strip()
        if observed != last:
            print(f'VC phase {observed} posted',flush=True)
            last = observed
            if os.environ['SCENARIO']=='crash':
                sys.exit(5)
    time.sleep(.025)
'''


def executable(path, body):
    path.write_text(f"#!{sys.executable}\n"+body)
    path.chmod(0o755)


def run(case, context):
    with tempfile.TemporaryDirectory() as temp:
        path = Path(temp)
        shutil.copytree(root/"sd/mod",path/"mod")
        executable(path/"dmdt",mock_dmdt)
        executable(path/"mod/a4vc/vc-probe",mock_renderer)
        # Exact checking of the real checksum belongs to the build/device check.
        # Inject a checksum command only through the temporary script copy.
        script = path/"mod/a4vc/run-probe.sh"
        script.write_text(script.read_text().replace('sum=$(cksum < "$FIRMWARE")',
                                                     "sum='3124452657 11112'"))
        originals = {72:"33",74:"20 102 101 33",81:"99"}
        for k,v in originals.items():
            (path/f"ctx{k}").write_text(v)
        (path/"active").write_text(str(context))
        jar = path/"mnt/app/eso/hmi/lsd/jars/carplay_hook.jar"
        jar.parent.mkdir(parents=True)
        jar.touch()  # Package fixture includes LuKa's Jar and advertised windows.
        env = dict(os.environ, A4_DMDT=str(path/"dmdt"), A4_VC_TMP=str(path/"run"),
                   A4_VC_PHASE_SECONDS="1", SCENARIO=case)
        proc = subprocess.Popen(["/bin/sh",path/"mod/command.sh"],env=env,stdout=subprocess.PIPE)
        try:
            if case == "SIGTERM":
                deadline=time.monotonic()+8
                while not list(path.glob("vc-probe-*-B.png")):
                    assert proc.poll() is None and time.monotonic()<deadline, "Phase B never reached"
                    time.sleep(.025)
                proc.send_signal(signal.SIGTERM)
            proc.communicate(timeout=18)
        finally:
            if proc.poll() is None:
                proc.terminate()
                proc.wait(timeout=5)
        log = next(path.glob("vc-probe-*.txt")).read_text()
        assert (proc.returncode==0) == (case in ("normal","photo failure","external switch")), log
        for k,v in originals.items():
            assert (path/f"ctx{k}").read_text()==v, log
        commands = path/"commands"
        if case in ("occupied","active CarPlay"):
            assert not commands.exists(),log
            assert ("window 96" if case=="occupied" else "Maps on Cluster") in log
        else:
            changed=originals[context].split()
            changed.insert(-1,"96")
            declare=f"dc {context} {' '.join(changed)}"
            restore=f"dc {context} {originals[context]}"
            switch=f"sc 4 {context}"
            expected = [declare,restore] if case in ("dc failure","crash") else [declare,switch,restore]
            if case not in ("dc failure","crash","external switch"):
                expected.append(switch)
            assert commands.read_text().splitlines()==expected, log
            assert (path/"active").read_text()==str(81 if case=="external switch" else context)
        if case=="photo failure":
            assert log.count("screenshot failed")==2,log
        assert jar.exists() and jar.stat().st_size==0
        print(f"PASS {context}: {case}",flush=True)


for case, ctx in (("normal",72),("normal",74),("occupied",74),("active CarPlay",81),
                  ("dc failure",74),("crash",74),("photo failure",74),("SIGTERM",74),
                  ("external switch",74)):
    run(case,ctx)
