#!/usr/bin/env python3
"""The Wi-Fi card's server (wifi_card/server.py) and MODE wifi of the installer, without Audi's files: small stand-ins
with the right names. The installer therefore refuses them, which is checked too. usage: tests/test_wifi.py [SHELL]"""
import hashlib
import http.client
import os
import re
import signal
import shutil
import socket
import subprocess
import sys
import tempfile
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHELL = sys.argv[1] if len(sys.argv) > 1 else '/bin/sh'
T = tempfile.mkdtemp()
passed = failed = 0
FILES = ['MEKKA_COMPASS', 'OPS', 'ARA', 'CARMENU', 'MAINWIZARD']


def check(what, ok, info=''):
    global passed, failed
    if ok:
        passed += 1
    else:
        failed += 1
        print('FAIL:', what, info)


def free_port():
    s = socket.socket()
    s.bind(('127.0.0.1', 0))
    p = s.getsockname()[1]
    s.close()
    return p


subprocess.run([ROOT + '/tools/make_wifi_card.sh', T + '/card'], check=True, stdout=subprocess.DEVNULL)
# On the MMI a file moved on the SD card gets a short name (8.3) in capitals, seen in a car with v1.5-beta9: an mv that does the same
os.makedirs(T + '/bin')
open(T + '/bin/mv', 'w').write('''#!/usr/bin/env python3
import os, re, sys
a, b = sys.argv[-2:]
if re.match(r'^[a-z0-9_]{1,8}([.][a-z0-9]{1,3})?$', os.path.basename(b)):
    if os.path.exists(b):
        os.remove(b)
    b = os.path.join(os.path.dirname(b), os.path.basename(b).upper())
os.rename(a, b)
''')
os.chmod(T + '/bin/mv', 0o755)
MMI_PATH = T + '/bin:' + os.environ['PATH']
WEB, BK, LOOK = T + '/card/mod/a4carmenu/web', T + '/card/a4carmenu_backup', T + '/look'
os.makedirs(BK)
os.makedirs(LOOK)
for f in FILES:
    open('%s/%s_AU492.kzb' % (BK, f), 'wb').write(os.urandom(50000 if f == 'CARMENU' else 3000))
open(T + '/card/secret.txt', 'w').write('secret')


class Server:
    def __init__(self, seconds=60):
        self.port = free_port()
        for f in os.listdir(LOOK):
            os.remove(LOOK + '/' + f)
        self.p = subprocess.Popen([sys.executable, '-u', ROOT + '/wifi_card/server.py', '127.0.0.1', str(self.port), str(seconds), WEB, BK, LOOK],
                                  stdout=subprocess.PIPE, text=True)
        self.out = ''
        while 'Stops by itself' not in self.out:
            self.out += self.p.stdout.readline()
        self.pin = re.search(r'PIN: (\d{4})', self.out)[1]
        self.cookie = ''

    def ask(self, method, path, body=None, cookie=None):
        c = http.client.HTTPConnection('127.0.0.1', self.port, timeout=10)
        c.request(method, path, body, {'Cookie': self.cookie if cookie is None else cookie})
        r = c.getresponse()
        data = r.read()
        c.close()
        return r.status, data, r.headers

    def login(self):
        s, _, h = self.ask('POST', '/', 'pin=' + self.pin)
        self.cookie = (h['Set-Cookie'] or '').split(';')[0]
        return s, h

    def stop(self):
        self.p.kill()
        self.p.wait()


s = Server()
check('login page', s.ask('GET', '/')[0] == 200)
for m, p in (('GET', '/web/js/app.js'), ('GET', '/version'), ('GET', '/original/OPS_AU492.kzb'), ('PUT', '/look/boot.canim'), ('POST', '/install'), ('POST', '/restore')):
    check('needs the PIN: %s %s' % (m, p), s.ask(m, p, 'x' if m != 'GET' else None)[0] == 403)
check('made-up cookie', s.ask('GET', '/web/js/app.js', cookie='a4=0123')[0] == 403)
for p in ('/web/index.html', '/web/tools.html'):
    st, _, h = s.ask('GET', p, cookie='a4=0123')
    check('a page of an earlier start: back to the PIN: ' + p, st == 303 and h['Location'] == '/', st)
check('wrong PIN', b'Wrong PIN' in s.ask('POST', '/', 'pin=1')[1])
st, h = s.login()
check('right PIN', st == 303 and h['Location'] == '/web/index.html?car' and 'HttpOnly' in h['Set-Cookie'] and 'SameSite=Strict' in h['Set-Cookie'], st)
LIST = [x.split() for x in open(ROOT + '/wifi_card/files.txt') if x[0] != '#']
PAGE = [to[14:] for _, to in LIST if to.startswith('a4carmenu/web/')]
have = sorted(os.path.relpath(os.path.join(d, f), ROOT + '/web') for d, _, fs in os.walk(ROOT + '/web') for f in fs if f[0] != '.' and f != 'card.json')          # card.json: only for the app
check('files.txt has the whole page', sorted(PAGE) == have, set(PAGE) ^ set(have))
for name in PAGE:
    st, d, h = s.ask('GET', '/web/' + name + '?x')
    check('page file ' + name, st == 200 and d == open(WEB + '/' + name, 'rb').read())
check('type of scripts', s.ask('GET', '/web/js/app.js')[2]['Content-Type'].startswith('text/javascript'))
big = open(BK + '/CARMENU_AU492.kzb', 'rb').read()
check('original', s.ask('GET', '/original/CARMENU_AU492.kzb')[1] == big)
check('original that is not there', s.ask('GET', '/original/OPS_AU491.kzb')[0] == 404)
for p in ('/web/../../../secret.txt', '/web/..%2f..%2f..%2fsecret.txt', '/original/../secret.txt', '/etc/passwd', '/web/', '/look/order.txt'):
    st, d, _ = s.ask('GET', p)
    check('not given out: ' + p, st == 404 and b'secret' not in d, st)
for p, b in (('/look/../evil', b'x'), ('/look/order.txt', b'x'), ('/look/custom.sh', b'x'), ('/look/OPS_AU492.mod.kzb', b'too short'), ('/look/CARMENU_AU493.mod.kzb', b'x'),
             ('/look/OPS_AU491.mod.kzb', b''), ('/look/boot.canim', b''), ('/look/menu_background.mod.png', b''), ('/look/own_menus.pack', b''), ('/look/menu_background.png', b'x')):
    check('not taken: ' + p, s.ask('PUT', p, b)[0] == 400)
check('nothing written', os.listdir(LOOK) == [] and not os.path.exists(T + '/evil'), os.listdir(LOOK))
check('install: the car menu cannot be left out', s.ask('POST', '/install', 'car=AU492&boot=0&left=CARMENU_AU492,OPS_AU492,ARA_AU492,MEKKA_COMPASS_AU492,MAINWIZARD_AU492')[0] == 409)
check('install without files', s.ask('POST', '/install', 'car=AU492&boot=0')[0] == 409)
check('install, unknown car', s.ask('POST', '/install', 'car=AU999')[0] == 400)
new = {f: os.urandom(50000 if f == 'CARMENU' else 3000) for f in FILES}
for f in FILES:
    st, d, _ = s.ask('PUT', '/look/%s_AU492.mod.kzb' % f, new[f])
    check('taken: ' + f, st == 200 and d.decode() == hashlib.sha256(new[f]).hexdigest())
# a connection that breaks in the middle of a file: that file no longer counts
c = socket.create_connection(('127.0.0.1', s.port))
c.sendall(('PUT /look/CARMENU_AU492.mod.kzb HTTP/1.1\r\nCookie: %s\r\nContent-Length: 50000\r\n\r\n' % s.cookie).encode() + new['CARMENU'][:20000])
c.close()
time.sleep(0.3)
check('broken upload: no install', s.ask('POST', '/install', 'car=AU492&boot=0')[0] == 409 and not os.path.exists(LOOK + '/order.txt'))
check('sent again', s.ask('PUT', '/look/CARMENU_AU492.mod.kzb', new['CARMENU'])[0] == 200)
check('boot animation missing', s.ask('POST', '/install', 'car=AU492&boot=1')[0] == 409)
check('menu background missing', s.ask('POST', '/install', 'car=AU492&boot=0&menu=1')[0] == 409)
check('menu background: Audi\'s not on the card', s.ask('GET', '/original/menu_background.png')[0] == 404)
pic = os.urandom(5000)
check('menu background taken', s.ask('PUT', '/look/menu_background.mod.png', pic)[0] == 200)
check('own menus missing', s.ask('POST', '/install', 'car=AU492&boot=0&menu=1&own=1')[0] == 409)
own = os.urandom(4600000)          # the first nine designs were 4.5 MB
check('a boot animation of that size is not taken', s.ask('PUT', '/look/boot.canim', own)[0] == 400)
check('own menus taken', s.ask('PUT', '/look/own_menus.pack', own)[0] == 200)
# spare connections that send nothing do not hold up the others
spare = [socket.create_connection(('127.0.0.1', s.port)) for _ in range(5)]
t = time.time()
check('beside idle connections', s.ask('GET', '/web/style.css')[0] == 200 and time.time() - t < 2, time.time() - t)
for c in spare:
    c.close()
c = socket.create_connection(('127.0.0.1', s.port))
c.sendall(b'\xff\xfe nonsense\r\n\r\n')
c.close()
check('still there after nonsense', s.ask('GET', '/')[0] == 303)
check('install', s.ask('POST', '/install', 'car=AU492&boot=0&menu=1&own=1&from=OPS_AU492:' + 'ab' * 32 + ',CARMENU_AU492:' + 'zz' * 32 + ',ARA_AU492:12,CAR_AU492:' + 'ab' * 32)[:2] == (200, b'ok'))
check('server ends', s.p.wait(5) == 0)
order = open(LOOK + '/order.txt').read().split('\n')
at = [i for i, line in enumerate(order) if line.startswith('FROM ')]
check('the original that a look was drawn into', [order[i] for i in at] == ['FROM OPS_AU492 ' + 'ab' * 32] and order[at[0] - 1].startswith('MSHA OPS_AU492 '), order)
order = [line for line in order if not line.startswith('FROM ')]
check('order', order == ['CAR AU492'] + ['MSHA %s_AU492 %s' % (f, hashlib.sha256(new[f]).hexdigest()) for f in FILES] + ['MENUSHA menu ' + hashlib.sha256(pic).hexdigest(), 'OWNSHA own ' + hashlib.sha256(own).hexdigest(), 'DO install end', ''], order)

# an update: numbered files, then the list of their places
UP = T + '/up'
shutil.copytree(T + '/card/mod', UP + '/mod')
CARD_LOOK = UP + '/a4carmenu_look'


def tree(d):
    return {os.path.relpath(os.path.join(a, f), d): open(os.path.join(a, f), 'rb').read() for a, _, fs in os.walk(d) for f in fs}


def updated(files, version='v9.9', spoil=None):
    """sends files {place: bytes}, runs update.sh on the card UP; returns its exit code (or None) and what it said"""
    s = Server()
    s.login()
    for i, d in enumerate(files.values()):
        assert s.ask('PUT', '/update/%d' % i, d)[0] == 200
    st, _, _ = s.ask('POST', '/update', '\n'.join([version] + ['%d %s' % x for x in enumerate(files)]))
    if st != 200:
        s.stop()
        return None, st
    s.p.wait(5)
    shutil.rmtree(CARD_LOOK, ignore_errors=True)
    shutil.copytree(LOOK, CARD_LOOK)
    if spoil is not None:
        open(CARD_LOOK + '/%d' % spoil, 'ab').write(b'x')
    shutil.copy(ROOT + '/wifi_card/update.sh', CARD_LOOK)
    r = subprocess.run([SHELL, CARD_LOOK + '/update.sh', UP, sys.executable], env=dict(os.environ, A4_SYNC='true', PATH=MMI_PATH), capture_output=True, text=True)
    return r.returncode, r.stdout + r.stderr


new_files = {to: open(ROOT + '/' + frm, 'rb').read() for frm, to in LIST}
first = tree(UP + '/mod')
last = len(new_files) - 1
for what, change in (('no way out of mod/', {'a4carmenu/web/../../../evil': b'x'}), ('only known places', {'a4carmenu/MODE': b'x'}), ('no absolute place', {'/etc/x': b'x'}),
                     ('no other scripts', {'command2.sh': b'x'})):
    check('update refused: ' + what, updated(dict(new_files, **change))[0] is None and tree(UP + '/mod') == first)
check('update refused: incomplete', updated({'custom.sh': b'x'})[0] is None)
check('update refused: odd version', updated(new_files, '../x')[0] is None)
rc, said = updated(new_files, spoil=last)
check('update: damaged file', rc == 1 and 'did not arrive whole' in said and tree(UP + '/mod') == first, said)
rc, said = updated(dict(new_files, **{'custom.sh': b'#!/bin/sh\nif then\n'}))
check('update: broken script', rc == 1 and 'has an error' in said and tree(UP + '/mod') == first, said)
newer = dict(new_files, **{'a4carmenu/web/js/new.js': b'// new', 'custom.sh': new_files['custom.sh'] + b'# newer\n'})
rc, said = updated(newer)
now = tree(UP + '/mod')
check('update: in place', rc == 0 and all(now[p] == d for p, d in newer.items()) and now['a4carmenu/VERSION'] == b'v9.9\n' and now['a4carmenu/MODE'] == b'wifi\n', said)
# an update that waits for the look: the server goes on, and custom.sh finds the list
s = Server()
s.login()
for i, d in enumerate(newer.values()):
    s.ask('PUT', '/update/%d' % i, d)
wanted = '\n'.join(['v9.9'] + ['%d %s' % x for x in enumerate(newer)])
check('update with a look: refused when not whole', s.ask('POST', '/update/keep', 'v9.9\n0 command.sh')[0] == 400 and not os.path.exists(LOOK + '/update.txt') and s.p.poll() is None)
check('update with a look: kept, no order yet', s.ask('POST', '/update/keep', wanted)[:2] == (200, b'ok') and s.p.poll() is None and len(open(LOOK + '/update.txt').read().split('\n')) == len(newer) + 1 and not os.path.exists(LOOK + '/order.txt'))
s.stop()
check('update: the old version is kept', {k: v for k, v in first.items() if k != 'a4carmenu/MODE'} == tree(UP + '/a4carmenu_previous'))

# the Tools page: status, logs, screenshots (with a stand-in for the MMI's display tool), restart
shutil.rmtree(T + '/a4screens', ignore_errors=True)
s = Server()
for m, p in (('GET', '/tools'), ('GET', '/tools/log/installer.txt'), ('GET', '/tools/shot/0001.png'), ('DELETE', '/tools/shot/0001.png'), ('POST', '/tools/shoot'), ('POST', '/tools/restart')):
    check('tools need the PIN: %s %s' % (m, p), s.ask(m, p, 'x' if m == 'POST' else None)[0] == 403)
s.login()
open(LOOK + '/status.txt', 'w').write('OPS_AU492 modified\nBOOT none\n')
open(T + '/a4carmenu_log.txt', 'w').write('a line\n')
info = lambda: s.ask('GET', '/tools')[1].decode().split('\n')
got = info()
check('tools: status', 'file OPS_AU492 modified' in got and 'file BOOT none' in got and 'log installer.txt 7' in got and got[0].startswith('version ') and 'shots none 0 0' in got, got)
check('tools: log', s.ask('GET', '/tools/log/installer.txt')[1] == b'a line\n')
check('tools: no helper, no pictures', s.ask('POST', '/tools/shoot', 'count=1')[0] == 409)
for p in ('/tools/log/../secret.txt', '/tools/log/secret.txt', '/tools/shot/../log.txt', '/tools/shot/00a1.png', '/tools/shot/00001.png', '/tools/x'):
    check('tools: not given out: ' + p, s.ask('GET', p)[0] == 404)
open(T + '/dmdt', 'w').write('#!/bin/sh\n[ "$1" = ts ] && echo picture > "$3"\nexit 0\n')
os.chmod(T + '/dmdt', 0o755)
os.makedirs(T + '/tmp')


def helper(dmdt, number):
    open(LOOK + '/shots.on', 'w').write(str(number) + '\n')
    return subprocess.Popen([SHELL, ROOT + '/web/shots.sh', T, LOOK, str(number)], env=dict(os.environ, A4_DMDT=T + dmdt, A4_TMP=T + '/tmp', PATH=MMI_PATH))


def until(what, seconds=20):
    end = time.time() + seconds
    while time.time() < end:
        if what():
            return True
        time.sleep(0.2)
    return False


shots = lambda: [x.split()[1] for x in info() if x.startswith('shot ')]
h = helper('/dmdt', 1)
check('shots: ready', until(lambda: 'shots idle 0 0' in info()))
for q in ('count=0', 'count=91', 'count=x', 'count=1&pause=0', 'count=1;reboot'):
    check('shots: refused ' + q, s.ask('POST', '/tools/shoot', q)[0] == 400)
check('shots: one', s.ask('POST', '/tools/shoot', 'count=1&pause=1')[0] == 200 and until(lambda: shots() == ['0001.png'] and 'shots idle 1 1' in info()), info())
check('shots: not two at a time', s.ask('POST', '/tools/shoot', 'count=30&pause=1')[0] == 200 and s.ask('POST', '/tools/shoot', 'count=1')[0] == 409)
check('shots: running', until(lambda: len(shots()) >= 2) and any(x.startswith('shots running ') for x in info()), info())
s.ask('POST', '/tools/stop', '')
check('shots: stopped', until(lambda: any(x.startswith('shots idle ') for x in info())), info())
n = len(shots())
check('shots: picture', s.ask('GET', '/tools/shot/0001.png')[1] == b'picture\n' and s.ask('GET', '/tools/shot/0001.png')[2]['Content-Type'] == 'image/png')
check('shots: deleted', s.ask('DELETE', '/tools/shot/0001.png')[0] == 200 and s.ask('GET', '/tools/shot/0001.png')[0] == 404 and s.ask('DELETE', '/tools/shot/0001.png')[0] == 404 and len(shots()) == n - 1)
for f in shots():
    s.ask('DELETE', '/tools/shot/' + f)
open(T + '/a4screens/0089.png', 'w').write('x')           # numbers go on after the highest, 0089 is not octal
s.ask('POST', '/tools/shoot', 'count=1')
check('shots: numbers go on', until(lambda: '0090.png' in shots()), shots())
check('shots: names stay in small letters', sorted(os.listdir(T + '/a4screens')) == ['0089.png', '0090.png', 'dmdt.txt'], os.listdir(T + '/a4screens'))
open(T + '/a4screens/0095.PNG', 'w').write('capitals')    # as v1.5-beta9 left it in a real car
until(lambda: 'shots idle 1 1' in info())                  # the last order is done: the next one is taken
check('shots: capitals: listed and shown', '0095.png' in shots() and s.ask('GET', '/tools/shot/0095.png')[1] == b'capitals', shots())
s.ask('POST', '/tools/shoot', 'count=1')
check('shots: capitals: numbers go on', until(lambda: '0096.png' in shots()) and open(T + '/a4screens/0095.PNG').read() == 'capitals', shots())
check('shots: capitals: deleted', s.ask('DELETE', '/tools/shot/0095.png')[0] == 200 and '0095.PNG' not in os.listdir(T + '/a4screens'))
open(LOOK + '/shots.new', 'w').write('0096.png\n')
check('shots: a half written one is left out', '0096.png' not in shots() and '0090.png' in shots(), shots())
os.remove(LOOK + '/shots.new')
os.remove(LOOK + '/shots.on')
check('shots: helper ends with the server', h.wait(10) == 0)
h = helper('/nothing', 2)
check('shots: no display tool', h.wait(10) == 1 and 'shots none 0 0' in info() and s.ask('POST', '/tools/shoot', 'count=1')[0] == 409)
check('restart', s.ask('POST', '/tools/restart', '')[0] == 200 and s.p.wait(5) == 0 and open(LOOK + '/order.txt').read() == 'DO reboot end\n')

s = Server()
check('version', s.login()[0] == 303 and s.ask('GET', '/version')[1] == open(T + '/card/mod/a4carmenu/VERSION', 'rb').read())
s.stop()
s = Server()
for _ in range(5):
    s.ask('POST', '/', 'pin=1')
st, h = s.login()
check('locked after five wrong PINs', st == 403 and not s.cookie, st)
s.stop()
s = Server(2)
check('ends by itself', s.p.wait(8) == 0 and 'Time is up' in s.p.stdout.read())

# the installer: unknown files on the unit are never touched, the server is not even started
unit = T + '/unit'
os.makedirs(unit)
for f in FILES:
    open('%s/%s_AU492.kzb' % (unit, f), 'w').write('not audi')
open(T + '/ifconfig', 'w').write('#!/bin/sh\necho "\tinet 127.0.0.1 netmask"\n')
os.chmod(T + '/ifconfig', 0o755)
env = dict(os.environ, A4_TDIR=unit, A4_MP=sys.executable, A4_IFCONFIG=T + '/ifconfig', A4_PORT=str(free_port()), A4_SECS='1', A4_WAIT='0', A4_SYNC='true')
r = subprocess.run([SHELL, T + '/card/mod/custom.sh'], env=env, capture_output=True, text=True)
check('installer: unknown files', r.returncode == 1 and 'PIN' not in r.stdout and open(unit + '/OPS_AU492.kzb').read() == 'not audi', r.stdout + r.stderr)
# an A3 / S3: its firmware holds the A4's files too, but another version of them. They fail, the A3's own pass: the server starts
# (v1.8 stopped at the A4's, and the A3 could not be reached at all)
unit3 = T + '/unit3'
os.makedirs(unit3)
for f in FILES:
    open('%s/%s_AU492.kzb' % (unit3, f), 'w').write('another version')
src = open(T + '/card/mod/custom.sh').read()
for n in ('MEKKA_COMPASS', 'OPS', 'CARMENU', 'MAINWIZARD'):
    body = ('A3 stand-in ' + n).encode()
    open('%s/%s_AU370.kzb' % (unit3, n), 'wb').write(body)
    src = re.sub(r'(        %s_AU370\) OSHA=)[0-9a-f]{64}' % n, lambda m: m[1] + hashlib.sha256(body).hexdigest(), src)
open(T + '/custom3.sh', 'w').write(src)
shutil.copy(T + '/custom3.sh', T + '/card/mod/custom3.sh')
shortcut = [SHELL, T + '/card/mod/custom3.sh', '--wifi-only']
mode_file = T + '/card/mod/a4carmenu/MODE'
for mode in ('install', 'restore', 'wifi-restore'):
    open(mode_file, 'w').write(mode + '\n')
    r = subprocess.run(shortcut, env=dict(env, A4_TDIR=unit3), capture_output=True, text=True)
    check('shortcut refuses ' + mode, r.returncode == 1 and r.stdout.strip() == 'FAILED: Wi-Fi card required', r.stdout)
open(mode_file, 'w').write('wifi\n')
r = subprocess.run(shortcut, env=dict(env, A4_TDIR=unit3, A4_GO='1'), capture_output=True, text=True)
check('shortcut starts a fresh Wi-Fi session', r.returncode == 0 and 'PIN: ' in r.stdout, r.stdout)

# The JVM disappears just after the first replacement. Its stdout/stderr reader
# goes away, but the installer must still verify the rest and finish the log.
def lost_display():
    card, target = T + '/shortcut', T + '/shortcut-unit'
    shutil.copytree(T + '/card/mod', card + '/mod')
    shutil.copytree(unit3, target)
    shutil.copy(T + '/custom3.sh', card + '/mod/custom.sh')
    port = free_port()
    settings = dict(env, A4_TDIR=target, A4_SECS='30', A4_PORT=str(port), PYTHONUNBUFFERED='1',
                    LD_LIBRARY_PATH='/unused/hmi', A4_LSD=T + '/no-lsd', A4_OWNKEEP=T + '/no-persist')
    p = subprocess.Popen([SHELL, card + '/mod/custom.sh', '--wifi-only'], env=settings,
                         stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        phone = Server.__new__(Server)
        phone.port, phone.cookie = port, ''
        for line in p.stdout:
            if 'PIN: ' in line:
                phone.pin = line.strip().split()[-1]
                break
        else:
            raise AssertionError('no PIN from shortcut')
        check('shortcut login', phone.login()[0] == 303)
        looks = {}
        for name in ('MEKKA_COMPASS', 'OPS', 'CARMENU', 'MAINWIZARD'):
            filename = name + '_AU370'
            looks[filename] = ('A3 new-look ' + name).encode()
            check('shortcut upload ' + name, phone.ask('PUT', '/look/' + filename + '.mod.kzb', looks[filename])[0] == 200)
        check('shortcut install', phone.ask('POST', '/install', 'car=AU370&boot=0')[0] == 200)
        for line in p.stdout:
            if 'MEKKA_COMPASS_AU370: written and checked' in line:
                break
        else:
            raise AssertionError('first write never verified')
        p.stdout.close()
        p.send_signal(signal.SIGHUP)
        result = p.wait(60)
        log = open(card + '/a4carmenu_log.txt').read()
        check('closed menu: installation finished', result == 0 and 'DONE:' in log and log.count(': written and checked') == 4, log[-500:])
        check('closed menu: all four files', all(open(target + '/' + n + '.kzb', 'rb').read() == data for n, data in looks.items()))
    finally:
        if p.poll() is None:
            p.kill()
            p.wait()

lost_display()
r = subprocess.run([SHELL, T + '/card/mod/custom3.sh'], env=dict(env, A4_TDIR=unit3), capture_output=True, text=True)
check('installer: an A3 next to A4 files of another version', 'PIN' in r.stdout and 'FAILED' not in r.stdout and os.path.exists(T + '/card/a4carmenu_backup/MEKKA_COMPASS_AU370.kzb') and open(unit3 + '/OPS_AU492.kzb').read() == 'another version', r.stdout[-600:] + r.stderr)
# what the car said about its lamps comes onto the card when the Wi-Fi card starts, without an install; one that was left over comes first
keep = T + '/persist3'
os.makedirs(keep)
open(keep + '/own_lights.txt.out', 'w').write('older\n')
open(keep + '/own_lights.txt', 'w').write('newer\n')
r = subprocess.run([SHELL, T + '/card/mod/custom3.sh'], env=dict(env, A4_TDIR=unit3, A4_LSD=T + '/lsd3', A4_OWNKEEP=keep), capture_output=True, text=True)
check("installer: the lamps' record without an install", 'PIN' in r.stdout and open(T + '/card/a4carmenu_lights.txt').read() == 'older\nnewer\n' and os.listdir(keep) == [], r.stdout[-600:] + r.stderr)
os.remove(T + '/card/a4carmenu_lights.txt')
# the same unit in backup mode: only the A3's are looked at, so it ends well and does not call the A4's a failure
open(T + '/card/mod/a4carmenu/MODE', 'w').write('backup\n')
r = subprocess.run([SHELL, T + '/card/mod/custom3.sh'], env=dict(env, A4_TDIR=unit3), capture_output=True, text=True)
check('installer: backup on an A3', r.returncode == 0 and 'DONE' in r.stdout and 'FAILED' not in r.stdout and 'A3 3-door' in r.stdout, r.stdout[-600:] + r.stderr)
open(T + '/card/mod/a4carmenu/MODE', 'w').write('wifi\n')
# the same A3 with another mod's parking aid: it starts, says so, and does not take it for Audi's
import shutil
shutil.rmtree(T + '/card/a4carmenu_backup')
open(unit3 + '/OPS_AU370.kzb', 'w').write("another mod's")
r = subprocess.run([SHELL, T + '/card/mod/custom3.sh'], env=dict(env, A4_TDIR=unit3), capture_output=True, text=True)
check("installer: another mod's file does not stop the card", 'PIN' in r.stdout and 'FAILED' not in r.stdout and 'AU492' not in r.stdout and 'OPS_AU370: left as it is' in r.stdout
      and os.path.exists(T + '/card/a4carmenu_backup/CARMENU_AU370.kzb') and not os.path.exists(T + '/card/a4carmenu_backup/OPS_AU370.kzb'), r.stdout[-900:] + r.stderr)
os.remove(T + '/card/mod/custom3.sh')
# the whole script: status for the Tools page, the helper beside the server, and a restart from the phone
AUDI = ROOT + '/files/'
# another car: its files come from the MMI and are put into the backup, if they are the originals
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
u = tempfile.mkdtemp()
for d in ('mod/a4carmenu/web', 'bk', 'look', 'unit', 'boot'):
    os.makedirs(u + '/' + d)
data = {'CARMENU_AU426': os.urandom(70000), 'OPS_AU492': os.urandom(3000), 'MAINWIZARD_AU426': os.urandom(4000)}
other = os.urandom(3000)          # Audi's other version of a file
anim = os.urandom(900)
open(u + '/mod/custom.sh', 'w').write(''.join('        %s) OSHA=%s\n            MSHA= ;;\n' % (n, hashlib.sha256(b).hexdigest() if n != 'MAINWIZARD_AU426' else '0' * 64) for n, b in data.items())
                                      + '        OPS_AU371) OSHA=%s\n            MSHA= ;;\n        OPS_AU371) ALSO=%s ;;\n' % ('1' * 64, hashlib.sha256(other).hexdigest())
                                      + 'BOOTS="Q5_quattro_NavigationPlus:%s"\n' % hashlib.sha256(anim).hexdigest())
for n, b in data.items():
    open('%s/unit/%s.kzb' % (u, n), 'wb').write(b)
open(u + '/unit/OPS_AU371.kzb', 'wb').write(other)
open(u + '/boot/Q5_quattro_NavigationPlus.canim', 'wb').write(anim)
code = open(ROOT + '/wifi_card/server.py').read()
code = code[:code.index('# One of the MMI')]
was, sys.argv = sys.argv, ['server.py', '127.0.0.1', '1', '1', u + '/mod/a4carmenu/web', u + '/bk', u + '/look', u + '/unit', u + '/boot']
srv = {}
exec(compile(code, 'server.py', 'exec'), srv)
sys.argv = was
check('other car: read from the MMI, saved', srv['original']('CARMENU_AU426.kzb') == u + '/bk/CARMENU_AU426.kzb' and open(u + '/bk/CARMENU_AU426.kzb', 'rb').read() == data['CARMENU_AU426'])
check('other car: not the original, not saved', srv['original']('MAINWIZARD_AU426.kzb') == u + '/unit/MAINWIZARD_AU426.kzb' and sorted(os.listdir(u + '/bk')) == ['CARMENU_AU426.kzb'])
check('other car: boot animation saved', srv['original']('Q5_quattro_NavigationPlus.canim') == u + '/bk/Q5_quattro_NavigationPlus.canim')
check("other car: Audi's other version of a file saved", srv['original']('OPS_AU371.kzb') == u + '/bk/OPS_AU371.kzb')
check('other car: not on the MMI', srv['size_of'](srv['original']('ARA_AU426.kzb')) <= 0)
check('files of the allroad and the Q2', 'OPS_AU492' in srv['files_of']('AU496') and len(srv['files_of']('AU496')) == 5 and srv['files_of']('AU276') == ['MEKKA_COMPASS_AU276', 'OPS_AU276', 'CARMENU_AU276', 'MAINWIZARD_AU276'])
shutil.rmtree(u)

if os.path.exists(AUDI + 'OPS_AU492.orig.kzb'):
    for f in FILES:
        shutil.copy('%s%s_AU492.orig.kzb' % (AUDI, f), '%s/%s_AU492.kzb' % (unit, f))
    open(T + '/again', 'w').write('#!/bin/sh\necho x >> "%s/restarts"\n' % T)
    os.chmod(T + '/again', 0o755)
    shutil.rmtree(BK)
    env.update(A4_SECS='60', A4_RESTART=T + '/again', A4_DMDT=T + '/dmdt', A4_TMP=T + '/tmp', PYTHONUNBUFFERED='1', A4_BOOTPLAY=T + '/none/splash.canim')
    p = subprocess.Popen([SHELL, T + '/card/mod/custom.sh'], env=env, stdout=open(T + '/said', 'w'), stderr=subprocess.STDOUT)
    until(lambda: 'Stops by itself' in open(T + '/said').read(), 60)
    s = Server.__new__(Server)
    s.port, s.cookie, s.pin = int(env['A4_PORT']), '', re.search(r'PIN: (\d{4})', open(T + '/said').read())[1]
    s.login()
    until(lambda: 'shots idle 0 0' in info())
    got = info()
    check('script: status', sum(x.endswith('_AU492 original') for x in got) == 5 and 'file BOOT none' in got and 'shots idle 0 0' in got, got)
    # started again while the first one still runs (one only leaves the menu): the new one takes over
    old, p = p, subprocess.Popen([SHELL, T + '/card/mod/custom.sh'], env=env, stdout=open(T + '/said2', 'w'), stderr=subprocess.STDOUT)
    until(lambda: 'Stops by itself' in open(T + '/said2').read(), 60)
    said = open(T + '/said').read(), open(T + '/said2').read()
    check('script: a second start ends the first', old.wait(20) == 0 and 'started again' in said[0] and 'cannot be used' not in said[1] and not os.path.exists(T + '/restarts'), said[1][-500:])
    s.cookie, s.pin = '', re.search(r'PIN: (\d{4})', said[1])[1]
    check('script: the second one works', s.login()[0] == 303 and until(lambda: 'shots idle 0 0' in info()) and os.path.exists(T + '/card/a4carmenu_look/shots.on'), info())
    os.replace(T + '/said2', T + '/said')
    s.ask('POST', '/tools/restart', '')
    check('script: restart', p.wait(20) == 0 and open(T + '/restarts').read() == 'x\n' and 'Nothing was sent' not in open(T + '/said').read(), open(T + '/said').read()[-500:])
    check('script: files as before', all(open('%s/%s_AU492.kzb' % (unit, f), 'rb').read() == open('%s%s_AU492.orig.kzb' % (AUDI, f), 'rb').read() for f in FILES))
    # the app is newer than the card: its update comes with the look. First the card, then the look with the new script, without a new PIN
    def both(version, change, look):
        global s
        out = T + '/said3'
        p = subprocess.Popen([SHELL, T + '/card/mod/custom.sh'], env=env, stdout=open(out, 'w'), stderr=subprocess.STDOUT)
        until(lambda: 'Stops by itself' in open(out).read(), 60)
        s.cookie, s.pin = '', re.search(r'PIN: (\d{4})', open(out).read())[1]
        s.login()
        files = dict({to: open(T + '/card/mod/' + to, 'rb').read() for _, to in LIST}, **change)
        for i, d in enumerate(files.values()):
            s.ask('PUT', '/update/%d' % i, d)
        s.ask('POST', '/update/keep', '\n'.join([version] + ['%d %s' % x for x in enumerate(files)]))
        for f in FILES:
            s.ask('PUT', '/look/%s_AU492.mod.kzb' % f, look[f])
        st = s.ask('POST', '/install', 'car=AU492&boot=0')[0]
        p.wait(90)
        return st, open(out).read()

    looks = [{f: bytes([k]) * os.path.getsize('%s%s_AU492.orig.kzb' % (AUDI, f)) for f in FILES} for k in (1, 2)]
    there = lambda look: all(open('%s/%s_AU492.kzb' % (unit, f), 'rb').read() == look[f] for f in FILES)
    script = open(T + '/card/mod/custom.sh', 'rb').read()
    new_script = script.replace(b'say "--- $MODE: $LABEL', b'echo "I AM THE NEW ONE"; say "--- $MODE: $LABEL')
    os.remove(T + '/restarts')
    st, said = both('v9.9', {'custom.sh': new_script}, looks[0])
    check('update with a look: card, then look', st == 200 and 'Updated to v9.9' in said and 'I AM THE NEW ONE' in said and said.count('PIN:') == 1 and open(T + '/card/mod/a4carmenu/VERSION').read() == 'v9.9\n', said[-900:])
    check('update with a look: installed, one restart', there(looks[0]) and open(T + '/restarts').read() == 'x\n' and not os.path.exists(T + '/card/a4carmenu_status.txt'), said[-900:])
    st, said = both('v9.10', {'custom.sh': b'#!/bin/sh\nif then\n'}, looks[1])
    check('update with a look: a broken one is not taken, the look comes all the same', st == 200 and 'has an error' in said and 'with the version that is there' in said and there(looks[1]) and open(T + '/restarts').read() == 'x\nx\n'
          and open(T + '/card/mod/a4carmenu/VERSION').read() == 'v9.9\n' and open(T + '/card/mod/custom.sh', 'rb').read() == new_script, said[-900:])
shutil.rmtree(T)
print('%s: wifi %d passed, %d failed' % (SHELL, passed, failed))
sys.exit(1 if failed else 0)
