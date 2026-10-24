"""Run python3 scripts/icons.py to regenerate the checked-in PNG app icons."""
import struct
import zlib
from pathlib import Path


def icon(size, filename):
    rows = []
    for y in range(size):
        row = bytearray()
        for x in range(size):
            # A simple barbell in the central mask-safe area.
            px, py = x / size, y / size
            bar = .25 < px < .75 and .47 < py < .53
            plates = ((.28 < px < .36 or .64 < px < .72) and .32 < py < .68)
            ends = ((.22 < px < .28 or .72 < px < .78) and .40 < py < .60)
            row.extend((220, 232, 172) if bar or plates or ends else (32, 62, 54))
        rows.append(b'\0' + row)
    def chunk(kind, data):
        return struct.pack('!I', len(data)) + kind + data + struct.pack('!I', zlib.crc32(kind + data))
    data = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('!2I5B', size, size, 8, 2, 0, 0, 0))
    data += chunk(b'IDAT', zlib.compress(b''.join(rows))) + chunk(b'IEND', b'')
    Path('public/icons', filename).write_bytes(data)


for size, filename in [(180, 'apple-touch-icon.png'), (192, 'icon-192.png'), (512, 'icon-512.png')]:
    icon(size, filename)
