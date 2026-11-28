#!/usr/bin/env python3
"""Build galaxy-board-play.html: single self-contained file.

Inlines style.css + game.js into index.html and embeds the table
background image (assets/table-bg.webp) and both mascot images
(assets/mascot-happy.webp, assets/mascot-sad.webp) as base64 data URIs,
set on window.GALAXY_BOARD_BG / window.SKYPIN_MASCOT_HAPPY /
window.SKYPIN_MASCOT_SAD before game.js runs. Zero external URLs.

Usage: python3 build-single.py
"""
import base64
import pathlib
import sys

ROOT = pathlib.Path(__file__).parent
html = (ROOT / 'index.html').read_text()
css = (ROOT / 'style.css').read_text()
js = (ROOT / 'game.js').read_text()
img = (ROOT / 'assets' / 'table-bg.webp').read_bytes()
happy = (ROOT / 'assets' / 'mascot-happy.webp').read_bytes()
sad = (ROOT / 'assets' / 'mascot-sad.webp').read_bytes()

assert '</script' not in js, 'game.js must not contain a closing script tag'
assert 'http' not in js, 'game.js must not contain http (zero external URLs)'
assert 'http' not in css, 'style.css must not contain http'
assert 'http' not in html.replace('http://localhost', ''), 'index.html must not contain http'

b64 = base64.b64encode(img).decode()
b64h = base64.b64encode(happy).decode()
b64s = base64.b64encode(sad).decode()
html = html.replace('<link rel="stylesheet" href="style.css">',
                    '<style>\n' + css + '\n</style>', 1)
html = html.replace('<script src="game.js"></script>',
                    '<script>window.GALAXY_BOARD_BG="data:image/webp;base64,' + b64 + '";'
                    'window.SKYPIN_MASCOT_HAPPY="data:image/webp;base64,' + b64h + '";'
                    'window.SKYPIN_MASCOT_SAD="data:image/webp;base64,' + b64s + '";</script>\n'
                    '<script>\n' + js + '\n</script>', 1)
assert '<link rel="stylesheet"' not in html, 'CSS link not replaced'
assert '<script src="game.js"' not in html, 'JS script tag not replaced'

out = ROOT / 'galaxy-board-play.html'
out.write_text(html)
print('wrote', out, len(html), 'bytes (table-bg:', len(img), 'bytes, happy:', len(happy), 'bytes, sad:', len(sad), 'bytes)')
