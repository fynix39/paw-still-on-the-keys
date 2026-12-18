# Paw Still on the Keys

[![make.fun · u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7](https://make.fun/badge/u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7.svg)](https://make.fun/bounty/u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7?utm_source=github&utm_medium=readme&utm_campaign=u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7)
[![rank](https://make.fun/badge/u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7/fynix39/paw-still-on-the-keys/rank.svg)](https://make.fun/bounty/u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7)
[![reward](https://make.fun/badge/u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7/fynix39/paw-still-on-the-keys/reward.svg)](https://make.fun/bounty/u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7?utm_source=github&utm_medium=readme&utm_campaign=u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7)

A one-frame picture-book gag, drawn entirely with code: an orange cat
caught sitting on the keyboard, one paw still planted on the keys,
the other raised pad-out in a "wasn't me" stop gesture. Behind it the
monitor glows with `asdfghjkl;;;;`, two keycaps sit knocked crooked
under its toes, and one loose `;` keycap is stuck to its cheek —
the denial is not holding up.

`main.ts` (Node standard library only — a hand-written rasterizer,
stroke font, and PNG encoder; no network, no external assets) draws
the scene from flat shapes at 2x and downscales it, writing a
deterministic 1024x1024 PNG to `$MAKEFUN_OUTPUT_DIR/entry.png`
(default `/output/entry.png`).

Run it:

```sh
node main.ts
```
