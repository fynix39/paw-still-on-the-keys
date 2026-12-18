// Paw Still on the Keys — caught on the keys, denying everything.
//
// One-frame picture-book gag drawn from scratch in code: an orange cat
// sits on a foreground keyboard, one paw still planted on the keys, the
// other raised pad-out in a "wasn't me" stop gesture, while the monitor
// behind it glows with the gibberish it just typed. A loose keycap stuck
// to its cheek gives the denial away.
//
// Node standard library only (node:fs, node:path, node:zlib): a small
// software rasterizer (rect / ellipse / polygon / rounded-rect / thick
// line / arc), a hand-drawn stroke font for the typed gibberish, and a
// hand-written PNG encoder. Drawn at 2x, box-downscaled to 1024x1024,
// written deterministically to $MAKEFUN_OUTPUT_DIR/entry.png
// (default /output/entry.png). No network, no external assets.

import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

const S = 2; // supersample factor
const W = 1024;
const H = 1024;
const BW = W * S;
const BH = H * S;
const buf = new Uint8Array(BW * BH * 4);

// palette: deep teal room, glowing screen, loud orange cat
const WALL_TOP = [18, 62, 82];
const WALL_BOT = [10, 38, 54];
const BEZEL = [24, 32, 44];
const SCREEN = [216, 246, 238];
const SCREEN_EDGE = [160, 220, 208];
const SHEEN = [235, 252, 247];
const INK = [38, 30, 24];
const GIBBER = [18, 52, 66];
const ORANGE = [245, 154, 60];
const ORANGE_DARK = [214, 108, 28];
const CREAM = [255, 241, 220];
const PINK = [242, 139, 168];
const PINK_DARK = [224, 102, 140];
const BLUSH = [248, 170, 140];
const MOUTH = [120, 52, 44];
const KB_BASE = [44, 56, 74];
const KB_EDGE = [30, 39, 54];
const KEY = [244, 239, 228];
const KEY_SHADE = [214, 206, 188];
const KEY_ACCENT = [240, 120, 90];
const WHITE = [255, 255, 255];
const SWEAT = [110, 200, 245];

// ---------------------------------------------------------- raster core

function blend(x, y, c, a) {
  if (x < 0 || y < 0 || x >= BW || y >= BH) return;
  const i = (y * BW + x) * 4;
  if (a >= 1) {
    buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; buf[i + 3] = 255;
  } else {
    buf[i] = Math.round(c[0] * a + buf[i] * (1 - a));
    buf[i + 1] = Math.round(c[1] * a + buf[i + 1] * (1 - a));
    buf[i + 2] = Math.round(c[2] * a + buf[i + 2] * (1 - a));
    buf[i + 3] = 255;
  }
}

// iterate the (clamped) pixel bbox of a shape given in 1024-space;
// fn receives the pixel centre in 1024-space and returns [color, alpha]
function scan(x0, y0, x1, y1, fn) {
  const px0 = Math.max(0, Math.floor(x0 * S));
  const py0 = Math.max(0, Math.floor(y0 * S));
  const px1 = Math.min(BW - 1, Math.ceil(x1 * S));
  const py1 = Math.min(BH - 1, Math.ceil(y1 * S));
  for (let py = py0; py <= py1; py++) {
    const y = (py + 0.5) / S;
    for (let px = px0; px <= px1; px++) {
      const hit = fn((px + 0.5) / S, y);
      if (hit) blend(px, py, hit[0], hit[1] === undefined ? 1 : hit[1]);
    }
  }
}

function fillRect(x0, y0, x1, y1, c, a) {
  scan(x0, y0, x1, y1, (x, y) =>
    x >= x0 && x < x1 && y >= y0 && y < y1 ? [c, a] : null);
}

function ellipse(x0, y0, x1, y1, fill, outline, width, alpha) {
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const rx = (x1 - x0) / 2, ry = (y1 - y0) / 2;
  const w = width || 0;
  scan(x0, y0, x1, y1, (x, y) => {
    const q = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
    if (q > 1) return null;
    if (outline && w > 0) {
      const qi = ((x - cx) / Math.max(1, rx - w)) ** 2 +
        ((y - cy) / Math.max(1, ry - w)) ** 2;
      if (qi > 1) return [outline];
    }
    return fill ? [fill, alpha] : null;
  });
}

function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const ex = ax + t * dx - px, ey = ay + t * dy - py;
  return Math.sqrt(ex * ex + ey * ey);
}

function thickLine(points, c, width) {
  const r = width / 2;
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[i + 1];
    scan(Math.min(ax, bx) - r, Math.min(ay, by) - r,
      Math.max(ax, bx) + r, Math.max(ay, by) + r, (x, y) =>
        segDist(x, y, ax, ay, bx, by) <= r ? [c] : null);
  }
  if (points.length === 1) {
    const [x, y] = points[0];
    ellipse(x - r, y - r, x + r, y + r, c);
  }
}

function pointInPoly(x, y, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    if ((yi > y) !== (yj > y) &&
      x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function poly(points, fill, outline, width) {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  scan(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys),
    (x, y) => (pointInPoly(x, y, points) ? [fill] : null));
  if (outline && width) {
    thickLine([...points, points[0]], outline, width);
  }
}

// rounded-rect SDF; angleDeg rotates counter-clockwise (picture-book tilt)
function rrect(cx, cy, w, h, r, fill, outline, width, angleDeg) {
  const ang = ((angleDeg || 0) * Math.PI) / 180;
  const cos = Math.cos(ang), sin = Math.sin(ang);
  const ext = Math.sqrt(w * w + h * h) / 2 + 2;
  const ow = width || 0;
  scan(cx - ext, cy - ext, cx + ext, cy + ext, (x, y) => {
    const dx = x - cx, dy = y - cy;
    const lx = cos * dx - sin * dy;
    const ly = sin * dx + cos * dy;
    const qx = Math.abs(lx) - (w / 2 - r);
    const qy = Math.abs(ly) - (h / 2 - r);
    const d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
      Math.min(Math.max(qx, qy), 0) - r;
    if (d > 0) return null;
    if (outline && ow > 0 && d > -ow) return [outline];
    return fill ? [fill] : null;
  });
}

function rrectBox(x0, y0, x1, y1, r, fill, outline, width) {
  rrect((x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, r, fill, outline, width, 0);
}

// arc of an ellipse; angles in degrees, 0 = 3 o'clock, clockwise (y down)
function arc(x0, y0, x1, y1, start, end, c, width) {
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const rx = (x1 - x0) / 2, ry = (y1 - y0) / 2;
  const span = ((end - start) % 360 + 360) % 360;
  const pad = width;
  scan(x0 - pad, y0 - pad, x1 + pad, y1 + pad, (x, y) => {
    const nx = (x - cx) / rx, ny = (y - cy) / ry;
    const q = Math.sqrt(nx * nx + ny * ny);
    if (Math.abs(q - 1) * Math.min(rx, ry) > width / 2) return null;
    let deg = (Math.atan2(ny, nx) * 180) / Math.PI;
    if (deg < 0) deg += 360;
    const rel = ((deg - start) % 360 + 360) % 360;
    return rel <= span ? [c] : null;
  });
}

// ---------------------------------------------------------- stroke font
// Hand-drawn lowercase glyphs on a 10 x 14 grid (y down; x-height band
// y=4..14, ascenders to y=0, descenders to y=18). Each glyph is a list
// of strokes: a point list, {e:[cx,cy,rx,ry,a0,a1]} ellipse arc, or
// {dot:[cx,cy,r]} filled dot. Just the letters the gag needs.

const GLYPHS = {
  a: [{ e: [4.6, 9, 3.9, 5, 0, 360] }, [[8.6, 4], [8.6, 14]]],
  c: [{ e: [5.2, 9, 4.1, 5, 52, 308] }],
  d: [{ e: [4.6, 9, 3.9, 5, 0, 360] }, [[8.6, 0], [8.6, 14]]],
  e: [[[9, 8.6], [8.2, 5.2], [5, 3.9], [2.2, 6], [1.6, 10], [4, 13.6], [8.2, 13.2]],
    [[1.8, 8.6], [9, 8.6]]],
  f: [[[8.4, 1.2], [6, 0.6], [5, 3], [5, 14]], [[2.4, 6], [8, 6]]],
  g: [{ e: [4.6, 8.6, 3.9, 4.6, 0, 360] },
    [[8.6, 4], [8.6, 14.6], [6.4, 17.4], [3.2, 17.6], [1.8, 15.8]]],
  h: [[[2, 0], [2, 14]], [[2, 8.6], [3.6, 5], [6.8, 4.6], [8.6, 7.4], [8.6, 14]]],
  i: [{ dot: [5, 1.2, 1.5] }, [[5, 4.4], [5, 14]]],
  j: [{ dot: [7, 1.2, 1.5] }, [[7, 4.4], [7, 14.8], [4.8, 17.4], [2.2, 16.8]]],
  k: [[[2, 0], [2, 14]], [[8.6, 4.4], [3, 9.4]], [[4.6, 8], [8.8, 14]]],
  l: [[[5, 0], [5, 13.2], [7, 14]]],
  o: [{ e: [5, 9, 4.2, 5, 0, 360] }],
  p: [[[2.4, 4], [2.4, 18]], { e: [5.6, 9, 3.8, 5, 0, 360] }],
  q: [{ e: [4.6, 9, 3.9, 5, 0, 360] }, [[8.6, 4], [8.6, 17.4], [10, 18]]],
  r: [[[2.4, 4], [2.4, 14]], [[2.4, 7.4], [4.8, 4.6], [8, 4.8]]],
  s: [[[8.6, 5.6], [6.4, 3.9], [3.2, 4.2], [2, 6.6], [3.8, 8.8], [7, 9.8],
    [8.6, 11.8], [6.2, 14], [2.6, 13.6]]],
  t: [[[5, 1], [5, 12.6], [7.4, 14]], [[2, 5.4], [8.2, 5.4]]],
  u: [[[2, 4], [2, 11], [4.2, 14], [7.2, 13.2], [8.6, 10.4], [8.6, 4]],
    [[8.6, 10.4], [8.6, 14]]],
  v: [[[1.2, 4], [5, 14], [8.8, 4]]],
  w: [[[0.8, 4], [2.8, 14], [5, 6.4], [7.2, 14], [9.2, 4]]],
  x: [[[2, 4], [8.6, 14]], [[8.6, 4], [2, 14]]],
  y: [[[1.2, 4], [5, 10.4], [8.8, 4]], [[5, 10.4], [3.4, 17.8]]],
  z: [[[2, 4], [8.6, 4], [2, 14], [8.6, 14]]],
  ";": [{ dot: [5.4, 4.8, 1.8] }, [[6.8, 9.6], [5.4, 12.8], [3.4, 14.4]]],
};

// Draw text centred on cx, glyph grid top at topY. size ~ cap height px.
// angleDeg tilts the whole string counter-clockwise around its centre.
function drawText(text, cx, topY, size, color, angleDeg) {
  const u = size / 16;
  const advance = 11.2 * u;
  const totalW = advance * text.length;
  const startX = cx - totalW / 2;
  const stroke = Math.max(2, 2.5 * u);
  const ang = ((angleDeg || 0) * Math.PI) / 180;
  const cos = Math.cos(ang), sin = Math.sin(ang);
  const ccx = cx, ccy = topY + 8 * u;
  const place = (gx, gy) => {
    const dx = gx - ccx, dy = gy - ccy;
    return [ccx + cos * dx + sin * dy, ccy - sin * dx + cos * dy];
  };
  for (let i = 0; i < text.length; i++) {
    const glyph = GLYPHS[text[i]];
    if (!glyph) continue;
    const ox = startX + i * advance;
    const toWorld = (p) => place(ox + p[0] * u, topY + p[1] * u);
    for (const strokeDef of glyph) {
      if (Array.isArray(strokeDef)) {
        thickLine(strokeDef.map(toWorld), color, stroke);
      } else if (strokeDef.e) {
        const [ecx, ecy, erx, ery, a0, a1] = strokeDef.e;
        const pts = [];
        const steps = 36;
        for (let k = 0; k <= steps; k++) {
          const a = ((a0 + ((a1 - a0) * k) / steps) * Math.PI) / 180;
          pts.push(toWorld([ecx + erx * Math.cos(a), ecy + ery * Math.sin(a)]));
        }
        thickLine(pts, color, stroke);
      } else if (strokeDef.dot) {
        const [dcx, dcy, dr] = strokeDef.dot;
        const [wx, wy] = toWorld([dcx, dcy]);
        const rr = dr * u;
        ellipse(wx - rr, wy - rr, wx + rr, wy + rr, color);
      }
    }
  }
}

// ---------------------------------------------------------- scene

function drawRoom() {
  for (let y = 0; y < H; y++) {
    const t = y / H;
    const c = [0, 1, 2].map((i) =>
      Math.round(WALL_TOP[i] + (WALL_BOT[i] - WALL_TOP[i]) * t));
    fillRect(0, y, W, y + 1, c);
  }
  // soft screen glow spilling onto the wall
  ellipse(20, -60, 1004, 680, [150, 230, 215], null, 0, 70 / 255);
}

function drawMonitor() {
  rrectBox(64, 44, 960, 612, 34, BEZEL, INK, 7);
  rrectBox(100, 80, 924, 576, 18, SCREEN);
  poly([[100, 576], [430, 80], [640, 80], [310, 576]], SHEEN);
  rrectBox(100, 80, 924, 576, 18, null, SCREEN_EDGE, 4);
  // the crime, in letters big enough to read at thumbnail size
  drawText("asdfghjkl;;;;", 512, 110, 86, GIBBER);
  drawText("qwertyuiopzxcv", 512, 220, 66, GIBBER);
}

function drawTail() {
  const path = [[320, 860], [190, 880], [104, 838], [84, 748]];
  thickLine(path, INK, 76);
  thickLine(path, ORANGE, 62);
  for (const [x, y] of [[168, 872], [106, 822]]) {
    ellipse(x - 26, y - 15, x + 26, y + 15, ORANGE_DARK);
  }
  ellipse(52, 706, 116, 772, CREAM, INK, 6);
}

function drawBody() {
  ellipse(252, 560, 772, 1010, ORANGE, INK, 8);
  ellipse(392, 660, 632, 980, CREAM); // chest bib
  for (const x of [330, 694]) { // haunch stripes
    arc(x - 46, 700, x + 46, 830, 300, 80, ORANGE_DARK, 13);
  }
}

function drawEars() {
  // ears tipped slightly outward: the classic caught-cat flatten
  poly([[308, 348], [196, 196], [452, 240]], ORANGE, INK, 8);
  poly([[716, 348], [828, 196], [572, 240]], ORANGE, INK, 8);
  poly([[314, 314], [242, 228], [408, 258]], PINK);
  poly([[710, 314], [782, 228], [616, 258]], PINK);
}

function drawHead() {
  ellipse(212, 238, 812, 748, ORANGE, INK, 9); // 600px wide face
  ellipse(332, 520, 692, 740, CREAM); // muzzle bib
  for (const [x, tilt] of [[448, -8], [512, 0], [576, 8]]) {
    thickLine([[x, 262], [x + tilt, 330]], ORANGE_DARK, 17);
  }
  for (const [x, y, dx] of [[262, 470, 52], [762, 470, -52]]) {
    thickLine([[x, y], [x + dx, y + 16]], ORANGE_DARK, 15);
  }
}

function drawFace() {
  // raised brows: pure innocence, badly acted
  arc(330, 372, 470, 452, 195, 345, INK, 13);
  arc(554, 372, 694, 452, 195, 345, INK, 13);
  // wide round eyes staring straight at whoever just walked in
  for (const cx of [400, 624]) {
    ellipse(cx - 62, 428, cx + 62, 556, WHITE, INK, 7);
    ellipse(cx - 27, 465, cx + 27, 519, INK); // small caught pupil
    ellipse(cx - 16, 472, cx + 2, 490, WHITE); // glint
  }
  // nose + tiny round "o" mouth
  poly([[486, 588], [538, 588], [512, 616]], PINK_DARK, INK, 5);
  ellipse(486, 632, 538, 688, MOUTH, INK, 6);
  ellipse(498, 656, 526, 682, PINK);
  // whiskers
  for (const side of [-1, 1]) {
    for (const dy of [-26, 4, 34]) {
      const x0 = 512 + side * 120;
      thickLine([[x0, 606 + Math.floor(dy / 2)], [x0 + side * 190, 596 + dy]], INK, 6);
    }
  }
  // blush: guilt, warming up
  for (const cx of [322, 702]) {
    ellipse(cx - 44, 578, cx + 44, 622, BLUSH);
  }
}

function drawRaisedPaw() {
  // left foreleg raised, pad to the viewer: "stop. wasn't me."
  thickLine([[336, 772], [244, 646]], INK, 118);
  thickLine([[336, 772], [244, 646]], ORANGE, 102);
  ellipse(128, 452, 348, 692, ORANGE, INK, 9); // paw
  ellipse(188, 556, 288, 656, PINK, INK, 6); // main pad
  for (const [cx, cy] of [[172, 516], [226, 492], [282, 516]]) {
    ellipse(cx - 27, cy - 34, cx + 27, cy + 34, PINK, INK, 6); // toe beans
  }
  // denial wave arcs
  for (const r of [150, 196]) {
    arc(238 - r, 572 - r, 238 + r, 572 + r, 150, 222, WHITE, 11);
  }
}

function drawKeyboard() {
  // foreground keyboard in perspective, filling the bottom of frame
  poly([[150, 796], [874, 796], [1010, 1024], [14, 1024]], KB_BASE, INK, 8);
  const rows = [ // [top y, bottom y, key count]
    [812, 862, 12],
    [870, 928, 11],
    [936, 1006, 10],
  ];
  rows.forEach(([y0, y1, n], ri) => {
    const edge = (y, left) => {
      const t = (y - 796) / (1024 - 796);
      return left ? 150 - 136 * t : 874 + 136 * t;
    };
    const lx = edge(y0, true) + 18;
    const rx = edge(y0, false) - 18;
    const kw = (rx - lx) / n;
    for (let i = 0; i < n; i++) {
      const x0 = lx + i * kw + 5;
      const x1 = lx + (i + 1) * kw - 5;
      // keys under the planted paw sit lower and darker: pressed
      const pressed = ri === 1 && (i === 7 || i === 8);
      let fill = pressed ? KEY_SHADE : KEY;
      if (ri === 0 && i === 0) fill = KEY_ACCENT;
      const drop = pressed ? 9 : 0;
      rrectBox(x0, y0 + drop, x1, y1 + drop, 9, fill, KB_EDGE, 4);
      if (ri === 2) { // home-row letters on the biggest keys
        drawText("asdfghjkl;"[i], (x0 + x1) / 2, y0 + 14, 42, GIBBER);
      }
    }
  });
  // spacebar, front and centre, slightly askew from the scuffle
  rrectBox(330, 1006, 700, 1024, 8, KEY, KB_EDGE, 4);
}

function drawPlantedPaw() {
  // right foreleg coming down onto the keys, toes spread over them
  thickLine([[660, 740], [716, 842]], ORANGE, 110);
  ellipse(612, 800, 836, 950, ORANGE, INK, 9);
  for (const cx of [656, 716, 776]) { // toe bumps pressing between keys
    ellipse(cx - 36, 884, cx + 36, 952, ORANGE, INK, 7);
    arc(cx - 20, 892, cx + 20, 940, 20, 160, INK, 6);
  }
  for (const [x, y] of [[668, 800], [716, 782]]) { // leg stripes
    thickLine([[x - 22, y], [x + 20, y + 14]], ORANGE_DARK, 13);
  }
}

function drawKeycap(cx, cy, capSize, angleDeg, ch, letterSize) {
  rrect(cx, cy, capSize, capSize, capSize * 0.18, KEY, INK, 6, angleDeg);
  drawText(ch, cx, cy - letterSize * 0.44, letterSize, GIBBER, angleDeg);
}

function drawAskewKeycaps() {
  // two keycaps knocked crooked by the planted paw, still rocking
  drawKeycap(596, 922, 74, 24, "f", 48);
  drawKeycap(872, 908, 74, -28, "j", 48);
}

function drawStuckKeycap() {
  // the twist: one keycap never made it back to the keyboard
  drawKeycap(742, 512, 94, -18, ";", 66);
}

function drawSweat() {
  // one flying sweat drop by the right ear
  poly([[852, 300], [816, 372], [888, 372]], SWEAT, INK, 6);
  ellipse(816, 340, 888, 404, SWEAT, INK, 6);
  ellipse(832, 352, 852, 380, WHITE);
}

// ---------------------------------------------------------- PNG output

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

function encodePng() {
  // box-downscale 2x -> 1024x1024 RGB
  const raw = Buffer.alloc(H * (1 + W * 3));
  let o = 0;
  for (let y = 0; y < H; y++) {
    raw[o++] = 0; // filter: none
    for (let x = 0; x < W; x++) {
      for (let ch = 0; ch < 3; ch++) {
        let sum = 0;
        for (let dy = 0; dy < S; dy++) {
          for (let dx = 0; dx < S; dx++) {
            sum += buf[((y * S + dy) * BW + (x * S + dx)) * 4 + ch];
          }
        }
        raw[o++] = Math.round(sum / (S * S));
      }
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: truecolour RGB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function main() {
  fillRect(0, 0, W, H, WALL_BOT);
  drawRoom();
  drawMonitor();
  drawTail();
  drawBody();
  drawEars();
  drawHead();
  drawFace();
  drawRaisedPaw();
  drawKeyboard();
  drawPlantedPaw();
  drawAskewKeycaps();
  drawStuckKeycap();
  drawSweat();

  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, "entry.png");
  writeFileSync(outPath, encodePng());
  chmodSync(outPath, 0o644);
}

main();
