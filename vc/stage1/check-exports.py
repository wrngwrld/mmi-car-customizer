"""Check ARM dynamic imports against the extracted MU1329 runtime libraries."""
import struct
import sys
from pathlib import Path


def symbols(path):
    data = path.read_bytes()
    if data[:6] != b"\x7fELF\x01\x01":
        raise ValueError(f"{path}: expected little-endian ELF32")
    origin, = struct.unpack_from("<I", data, 28)
    stride, count = struct.unpack_from("<HH", data, 42)
    segments = [struct.unpack_from("<8I", data, origin+i*stride) for i in range(count)]

    def locate(virtual):
        for kind, offset, address, _, size, _, _, _ in segments:
            if kind == 1 and address <= virtual < address+size:
                return offset+virtual-address
        raise ValueError(f"{path}: unmapped address {virtual:#x}")

    # The firmware's section headers were stripped. Use the same tables as the loader.
    _, offset, _, _, size, _, _, _ = next(seg for seg in segments if seg[0] == 2)
    tags = dict(struct.iter_unpack("<II", data[offset:offset+size]))
    symtab, strings = locate(tags[6]), locate(tags[5])
    _, symbols_count = struct.unpack_from("<II", data, locate(tags[4]))  # DT_HASH
    for i in range(symbols_count):
        name, _, _, info, visibility, index = struct.unpack_from("<IIIBBH", data, symtab+i*tags[11])
        if info >> 4 not in (1, 2) or visibility & 3 not in (0, 3):
            continue
        end = data.index(b"\0",strings+name)
        yield data[strings+name:end].decode(), index != 0, info >> 4 == 2


binary, root = map(Path, sys.argv[1:])
display = root / "ifs2/ifs_display/proc/boot"
libraries = [root/"mifs/proc/boot/libc.so.3", root/"app/armle/lib/libc.so.3",
             root/"app/eso/lib/libdisplayinit.so"]
libraries += [display/f"lib{name}.so.1" for name in ("EGL","GLESv2","screen")]
exports = {name for lib in libraries for name, defined, _ in symbols(lib) if defined}
required = {name for name, defined, weak in symbols(binary) if not defined and not weak}
# These imports are resolved through dlsym and do not appear in the ELF import table.
required.update(("display_init","display_create_window","screen_set_window_property_iv"))
missing = sorted(required-exports)
if missing:
    sys.exit("Missing MU1329 exports: " + ", ".join(missing))
print(f"Verified {len(required)} required imports against MU1329")
