#!/usr/bin/env python3
"""Caught on the keys: an orange cat denies everything.

One-frame picture-book gag drawn from scratch with PIL shapes only.
The cat sits on a foreground keyboard, one paw still planted on the
keys, the other raised pad-out in a "wasn't me" stop gesture, while
the monitor behind it glows with the gibberish it just typed. A loose
keycap stuck to its cheek gives the denial away.

Writes a deterministic 1024x1024 PNG to $MAKEFUN_OUTPUT_DIR/entry.png
(default /output). No network, no external assets.
"""

import os

from PIL import Image, ImageDraw, ImageFont

S = 2  # supersample factor; everything is drawn at 2x then downscaled
W = H = 1024

# palette: deep teal room, glowing screen, loud orange cat
WALL_TOP = (18, 62, 82)
WALL_BOT = (10, 38, 54)
BEZEL = (24, 32, 44)
SCREEN = (216, 246, 238)
SCREEN_EDGE = (160, 220, 208)
INK = (38, 30, 24)          # warm near-black outline
GIBBER = (18, 52, 66)
ORANGE = (245, 154, 60)
ORANGE_DARK = (214, 108, 28)
CREAM = (255, 241, 220)
PINK = (242, 139, 168)
PINK_DARK = (224, 102, 140)
KB_BASE = (44, 56, 74)
KB_EDGE = (30, 39, 54)
KEY = (244, 239, 228)
KEY_SHADE = (214, 206, 188)
KEY_ACCENT = (240, 120, 90)
WHITE = (255, 255, 255)
SWEAT = (110, 200, 245)


def sc(v):
    return int(round(v * S))


def box(x0, y0, x1, y1):
    return [sc(x0), sc(y0), sc(x1), sc(y1)]


def pts(coords):
    return [(sc(x), sc(y)) for x, y in coords]


def font(size):
    """Bold monospace for the typed gibberish, with graceful fallbacks."""
    for path in (
        "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationMono-Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ):
        try:
            return ImageFont.truetype(path, sc(size))
        except OSError:
            continue
    try:
        return ImageFont.load_default(size=sc(size))
    except TypeError:
        return ImageFont.load_default()


def rrect(d, xy, r, fill, outline=None, width=0):
    d.rounded_rectangle(box(*xy), radius=sc(r), fill=fill,
                        outline=outline, width=sc(width))


def ell(d, xy, fill, outline=None, width=0):
    d.ellipse(box(*xy), fill=fill, outline=outline, width=sc(width))


def poly(d, coords, fill, outline=None, width=0):
    d.polygon(pts(coords), fill=fill)
    if outline and width:
        d.line(pts(coords + [coords[0]]), fill=outline,
               width=sc(width), joint="curve")


def thick_line(d, coords, fill, width):
    d.line(pts(coords), fill=fill, width=sc(width), joint="curve")
    for x, y in (coords[0], coords[-1]):  # round caps
        r = width / 2
        ell(d, (x - r, y - r, x + r, y + r), fill)


def arc(d, xy, start, end, fill, width):
    d.arc(box(*xy), start, end, fill=fill, width=sc(width))


def rotated_tile(size, draw_fn, angle):
    """Draw on a transparent tile, rotate it, return (image, half)."""
    tile = Image.new("RGBA", (sc(size), sc(size)), (0, 0, 0, 0))
    draw_fn(ImageDraw.Draw(tile), size)
    return tile.rotate(angle, resample=Image.BICUBIC, expand=False)


def paste_center(base, tile, cx, cy):
    base.alpha_composite(tile, (sc(cx) - tile.width // 2,
                                sc(cy) - tile.height // 2))


# ---------------------------------------------------------------- scene

def draw_room(img, d):
    for y in range(H):  # flat vertical gradient wall
        t = y / H
        c = tuple(int(WALL_TOP[i] + (WALL_BOT[i] - WALL_TOP[i]) * t)
                  for i in range(3))
        d.rectangle([0, sc(y), sc(W), sc(y + 1)], fill=c)
    # soft screen glow spilling onto the wall
    glow = Image.new("RGBA", (sc(W), sc(H)), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse(box(20, -60, 1004, 680), fill=(150, 230, 215, 70))
    img.alpha_composite(glow)


def draw_monitor(d):
    rrect(d, (64, 44, 960, 612), 34, BEZEL, INK, 7)
    rrect(d, (100, 80, 924, 576), 18, SCREEN)
    # screen sheen
    poly(d, [(100, 576), (430, 80), (640, 80), (310, 576)],
         (235, 252, 247))
    d.rounded_rectangle(box(100, 80, 924, 576), radius=sc(18),
                        outline=SCREEN_EDGE, width=sc(4))
    # the crime, in letters big enough to read at thumbnail size
    lines = [
        ("asdfghjkl;;;;", 92, 512, 100),
        ("qwertyuiopzxcv", 70, 512, 208),
    ]
    for text, size, cx, y in lines:
        f = font(size)
        w = d.textlength(text, font=f) / S
        d.text((sc(cx - w / 2), sc(y)), text, font=f, fill=GIBBER)


def draw_tail(d):
    # striped tail curling in from the left, tip flicking up by the keys
    thick_line(d, [(320, 860), (190, 880), (104, 838), (84, 748)],
               INK, 76)
    thick_line(d, [(320, 860), (190, 880), (104, 838), (84, 748)],
               ORANGE, 62)
    for x, y in [(168, 872), (106, 822)]:
        ell(d, (x - 26, y - 15, x + 26, y + 15), ORANGE_DARK)
    ell(d, (52, 706, 116, 772), CREAM, INK, 6)


def draw_body(d):
    # big seated body behind the keyboard
    ell(d, (252, 560, 772, 1010), ORANGE, INK, 8)
    ell(d, (392, 660, 632, 980), CREAM)  # chest bib
    for x in (330, 694):  # haunch stripes
        arc(d, (x - 46, 700, x + 46, 830), 300, 80, ORANGE_DARK, 13)


def draw_ears(d):
    # ears tipped slightly outward: the classic caught-cat flatten
    poly(d, [(308, 348), (196, 196), (452, 240)], ORANGE, INK, 8)
    poly(d, [(716, 348), (828, 196), (572, 240)], ORANGE, INK, 8)
    poly(d, [(314, 314), (242, 228), (408, 258)], PINK)
    poly(d, [(710, 314), (782, 228), (616, 258)], PINK)


def draw_head(d):
    ell(d, (212, 238, 812, 748), ORANGE, INK, 9)       # 600px wide face
    ell(d, (332, 520, 692, 740), CREAM)                # muzzle bib
    # forehead stripes
    for x, tilt in [(448, -8), (512, 0), (576, 8)]:
        thick_line(d, [(x, 262), (x + tilt, 330)], ORANGE_DARK, 17)
    for x, y, dx in [(262, 470, 52), (762, 470, -52)]:  # cheek stripes
        thick_line(d, [(x, y), (x + dx, y + 16)], ORANGE_DARK, 15)


def draw_face(d):
    # raised brows: pure innocence, badly acted
    arc(d, (330, 372, 470, 452), 195, 345, INK, 13)
    arc(d, (554, 372, 694, 452), 195, 345, INK, 13)
    # wide round eyes staring straight at whoever just walked in
    for cx in (400, 624):
        ell(d, (cx - 62, 428, cx + 62, 556), WHITE, INK, 7)
        ell(d, (cx - 27, 465, cx + 27, 519), INK)      # small caught pupil
        ell(d, (cx - 16, 472, cx + 2, 490), WHITE)     # glint
    # nose + tiny round "o" mouth
    poly(d, [(486, 588), (538, 588), (512, 616)], PINK_DARK, INK, 5)
    ell(d, (486, 632, 538, 688), (120, 52, 44), INK, 6)
    ell(d, (498, 656, 526, 682), PINK)
    # whiskers
    for side in (-1, 1):
        for i, dy in enumerate((-26, 4, 34)):
            x0 = 512 + side * 120
            thick_line(d, [(x0, 606 + dy // 2),
                           (x0 + side * 190, 596 + dy)], INK, 6)
    # blush: guilt, warming up
    for cx in (322, 702):
        ell(d, (cx - 44, 578, cx + 44, 622), (248, 170, 140))


def draw_raised_paw(img, d):
    # left foreleg raised, pad to the viewer: "stop. wasn't me."
    thick_line(d, [(336, 772), (244, 646)], INK, 118)
    thick_line(d, [(336, 772), (244, 646)], ORANGE, 102)
    ell(d, (128, 452, 348, 692), ORANGE, INK, 9)       # paw
    ell(d, (188, 556, 288, 656), PINK, INK, 6)         # main pad
    for cx, cy in [(172, 516), (226, 492), (282, 516)]:  # toe beans
        ell(d, (cx - 27, cy - 34, cx + 27, cy + 34), PINK, INK, 6)
    # denial wave arcs
    for r in (150, 196):
        arc(d, (238 - r, 572 - r, 238 + r, 572 + r), 150, 222, WHITE, 11)


def draw_keyboard(d):
    # foreground keyboard in perspective, filling the bottom of frame
    poly(d, [(150, 796), (874, 796), (1010, 1024), (14, 1024)],
         KB_BASE, INK, 8)
    rows = [  # (top y, bottom y, key count)
        (812, 862, 12),
        (870, 928, 11),
        (936, 1006, 10),
    ]
    for ri, (y0, y1, n) in enumerate(rows):
        # row's left/right edges follow the trapezoid sides
        def edge(y, left):
            t = (y - 796) / (1024 - 796)
            return (150 - 136 * t) if left else (874 + 136 * t)
        lx, rx = edge(y0, True) + 18, edge(y0, False) - 18
        kw = (rx - lx) / n
        for i in range(n):
            x0 = lx + i * kw + 5
            x1 = lx + (i + 1) * kw - 5
            # keys under the planted paw sit lower and darker: pressed
            pressed = ri == 1 and i in (7, 8)
            fill = KEY_SHADE if pressed else KEY
            if ri == 0 and i == 0:
                fill = KEY_ACCENT
            drop = 9 if pressed else 0
            rrect(d, (x0, y0 + drop, x1, y1 + drop), 9, fill, KB_EDGE, 4)
            if ri == 2:  # home-row letters on the biggest keys
                ch = "asdfghjkl;"[i]
                f = font(40)
                w = d.textlength(ch, font=f) / S
                d.text((sc((x0 + x1) / 2 - w / 2), sc(y0 + 12)), ch,
                       font=f, fill=GIBBER)
    # spacebar, front and centre, slightly askew from the scuffle
    rrect(d, (330, 1006, 700, 1024), 8, KEY, KB_EDGE, 4)


def draw_planted_paw(d):
    # right foreleg coming down onto the keys, toes spread over them
    thick_line(d, [(660, 740), (716, 842)], ORANGE, 110)
    ell(d, (612, 800, 836, 950), ORANGE, INK, 9)
    for cx in (656, 716, 776):  # toe bumps pressing between the keys
        ell(d, (cx - 36, 884, cx + 36, 952), ORANGE, INK, 7)
        arc(d, (cx - 20, 892, cx + 20, 940), 20, 160, INK, 6)
    for x, y in [(668, 800), (716, 782)]:  # leg stripes, kept inside
        thick_line(d, [(x - 22, y), (x + 20, y + 14)], ORANGE_DARK, 13)


def draw_askew_keycaps(img):
    # two keycaps knocked crooked by the planted paw, still rocking
    for cx, cy, angle, ch in [(596, 922, 24, "f"), (872, 908, -28, "j")]:
        def tile(td, size, ch=ch):
            td.rounded_rectangle(box(22, 22, size - 22, size - 22),
                                 radius=sc(13), fill=KEY, outline=INK,
                                 width=sc(6))
            f = font(46)
            w = td.textlength(ch, font=f) / S
            td.text((sc(size / 2 - w / 2), sc(size / 2 - 32)), ch,
                    font=f, fill=GIBBER)
        paste_center(img, rotated_tile(118, tile, angle), cx, cy)


def draw_stuck_keycap(img):
    # the twist: one keycap never made it back to the keyboard
    def tile(td, size):
        td.rounded_rectangle(box(28, 28, size - 28, size - 28),
                             radius=sc(16), fill=KEY, outline=INK,
                             width=sc(7))
        f = font(64)
        w = td.textlength(";", font=f) / S
        td.text((sc(size / 2 - w / 2), sc(size / 2 - 44)), ";",
                font=f, fill=GIBBER)
    paste_center(img, rotated_tile(150, tile, -18), 742, 512)


def draw_sweat(d):
    # one flying sweat drop by the right ear
    poly(d, [(852, 300), (816, 372), (888, 372)], SWEAT, INK, 6)
    ell(d, (816, 340, 888, 404), SWEAT, INK, 6)
    ell(d, (832, 352, 852, 380), WHITE)


def main():
    img = Image.new("RGBA", (sc(W), sc(H)), WALL_BOT + (255,))
    d = ImageDraw.Draw(img)
    draw_room(img, d)
    draw_monitor(d)
    draw_tail(d)
    draw_body(d)
    draw_ears(d)
    draw_head(d)
    draw_face(d)
    draw_raised_paw(img, d)
    draw_keyboard(d)
    draw_planted_paw(d)
    draw_askew_keycaps(img)
    draw_stuck_keycap(img)
    draw_sweat(d)

    out_dir = os.environ.get("MAKEFUN_OUTPUT_DIR", "/output")
    os.makedirs(out_dir, exist_ok=True)
    final = img.convert("RGB").resize((W, H), Image.LANCZOS)
    final.save(os.path.join(out_dir, "entry.png"), "PNG", optimize=True)


if __name__ == "__main__":
    main()
