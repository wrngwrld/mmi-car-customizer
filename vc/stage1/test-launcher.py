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
import os, resource, signal, sys, time
from pathlib import Path
assert sys.argv[1:3] == ['96','overlay']
phase = Path(sys.argv[3])
resource.setrlimit(resource.RLIMIT_CORE,(0,0))
print('VC step: eglGetDisplay',flush=True)
if os.environ.get('GRAPHICS_ROOT') != '/proc/boot' or os.environ['SCENARIO'] == 'startup crash':
    os.kill(os.getpid(),signal.SIGSEGV)
assert os.environ['LD_LIBRARY_PATH'].split(':')[0] == '/proc/boot'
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


def filesystem_stubs(path, case):
    tools = path/"qnx-bin"
    tools.mkdir()
    scripts = {
        "mkdir": """case $1 in
    /tmp|/tmp/*|/dev/shmem|/dev/shmem/*)
        echo "mkdir: Function not implemented" >&2; exit 1 ;;
esac
if [ "$SCENARIO" = "mkdir failure" ]; then
    echo "mkdir: Permission denied" >&2; exit 1
fi
exec /bin/mkdir "$@"
""",
        "rmdir": """touch rmdir-called
echo "rmdir: not available" >&2
exit 127
""",
        "cp": """if [ "$SCENARIO" = "copy failure" ]; then
    echo "partial executable" > "$2"
    echo "cp: No space left on device" >&2
    exit 1
fi
exec /bin/cp "$@"
""",
    }
    # Use just this directory as PATH. Missing cksum really is undiscoverable.
    for name in ("awk","cat","chmod","grep","ls","mv","rm","sleep","touch"):
        (tools/name).symlink_to(shutil.which(name))
    if case not in ("no cksum, correct size", "no cksum, wrong size"):
        fingerprint = "0 11112" if case == "bad checksum" else "3124452657 11112"
        scripts["cksum"] = f"echo '{fingerprint}'\n"
    for name, body in scripts.items():
        tool = tools/name
        tool.write_text("#!/bin/sh\n"+body)
        tool.chmod(0o755)
    return tools


def executable(path, body):
    path.write_text(f"#!{sys.executable}\n"+body)
    path.chmod(0o755)


def run(case, context):
    with tempfile.TemporaryDirectory() as temp:
        path = Path(temp)
        shutil.copytree(root/"sd/mod",path/"mod")
        executable(path/"dmdt",mock_dmdt)
        executable(path/"mod/a4vc/vc-probe",mock_renderer)
        firmware = path/"libdisplayinit.so"
        firmware.write_bytes(bytes(11111 if case=="no cksum, wrong size" else 11112))
        script = path/"mod/a4vc/run-probe.sh"
        tools = filesystem_stubs(path,case)
        # run-probe.sh sets its own search path, so inject the QNX stubs here.
        script.write_text(script.read_text().replace("export PATH\n",
                                         f'PATH="{tools}"\nexport PATH\n',1))
        if case == "existing directory":
            (path/"run").mkdir()
            (path/"run/marker").write_text("another run")
        if case == "existing renderer":
            (path/"a4-vc-renderer").write_text("another renderer")
        originals = {72:"33",74:"20 102 101 33",81:"99"}
        for k,v in originals.items():
            (path/f"ctx{k}").write_text(v)
        (path/"active").write_text(str(context))
        jar = path/"mnt/app/eso/hmi/lsd/jars/carplay_hook.jar"
        jar.parent.mkdir(parents=True)
        jar.touch()  # Package fixture includes LuKa's Jar and advertised windows.
        env = dict(os.environ, A4_DMDT=str(path/"dmdt"), A4_VC_TMP="run", A4_VC_RENDERER="./a4-vc-renderer",
                   A4_VC_PHASE_SECONDS="1", SCENARIO=case, A4_VC_FIRMWARE=str(firmware))
        env.pop("GRAPHICS_ROOT",None)
        proc = subprocess.Popen(["/bin/sh",path/"mod/command.sh"],env=env,cwd=path,stdout=subprocess.PIPE)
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
        assert (proc.returncode==0) == (case in ("normal","photo failure","external switch","no cksum, correct size")), log
        for k,v in originals.items():
            assert (path/f"ctx{k}").read_text()==v, log
        commands = path/"commands"
        early_failure = {
            "occupied": ("window 96",),
            "active CarPlay": ("Maps on Cluster",),
            "existing directory": ("cannot create working directory", "File exists"),
            "mkdir failure": ("cannot create working directory", "mkdir: Permission denied"),
            "copy failure": ("cannot copy renderer", "cp: No space left on device"),
            "existing renderer": ("renderer destination already exists",),
            "no cksum, wrong size": ("cksum fehlt", "11111 Bytes"),
            "bad checksum": ("unexpected MU1329 library fingerprint: 0 11112",),
            "startup crash": ("VC step: eglGetDisplay", "Renderer exit code: 139",
                              "renderer did not post a frame"),
        }
        if case in early_failure:
            assert not commands.exists(),log
            assert all(reason in log for reason in early_failure[case]), log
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
        if case in ("normal","startup crash","no cksum, correct size"):
            assert "PATH=" in log and "GRAPHICS_ROOT=/proc/boot" in log, log
            assert "LD_LIBRARY_PATH=/proc/boot:" in log, log
        if case=="no cksum, correct size":
            assert "cksum fehlt, nur Größe geprüft: 11112 Bytes" in log, log
        if case=="startup crash":
            assert "VC probe posted first frame" not in log, log
        if case=="photo failure":
            assert log.count("screenshot failed")==2,log
        assert not (path/"rmdir-called").exists(),log
        if case == "existing directory":
            assert (path/"run/marker").read_text()=="another run"
        else:
            assert not (path/"run").exists(),log
        if case == "existing renderer":
            assert (path/"a4-vc-renderer").read_text()=="another renderer"
        else:
            assert not (path/"a4-vc-renderer").exists(),log
        assert jar.exists() and jar.stat().st_size==0
        print(f"PASS {context}: {case}",flush=True)


for case, ctx in (("normal",72),("normal",74),("occupied",74),("active CarPlay",81),
                  ("dc failure",74),("crash",74),("photo failure",74),("SIGTERM",74),
                  ("external switch",74),("existing directory",74),("mkdir failure",74),
                  ("copy failure",74),("existing renderer",74),
                  ("no cksum, correct size",74),("no cksum, wrong size",74),
                  ("bad checksum",74),("startup crash",74)):
    run(case,ctx)
