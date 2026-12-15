
<img src="https://raw.githubusercontent.com/rse/quantone/master/quantone-logo-light.svg" width="400" align="right" alt=""/>

Quantone
========

**Quantize True Colors onto a Toned Palette**

[![NPM](https://nodei.co/npm/quantone.svg?downloads=true&stars=true)](https://nodei.co/npm/quantone/)

[![github (author stars)](https://img.shields.io/github/stars/rse?logo=github&label=author%20stars&color=%233377aa)](https://github.com/rse)
[![github (author followers)](https://img.shields.io/github/followers/rse?label=author%20followers&logo=github&color=%234477aa)](https://github.com/rse)

Abstract
--------

**Quantone** is a small and fast color quantizer, designed by *Dr. Ralf
S. Engelschall*. It maps an arbitrary true color onto a fixed palette
of just a few toned color ramps: one *neutral* ramp and multiple chromatic
ramps, each with the same number of *shades*. This way, the colors of
an application, a terminal program, a website, or a diagram can be
reduced to an unobtrusive and uniform color scheme.

<a href="https://rse.github.io/quantone/"><img src="https://raw.githubusercontent.com/rse/quantone/master/quantone-web.png" alt=""/></a>

**Quantone** is based on the following foundational rules:

1. *Palette Ramps*:
   The palette consists of one *neutral* ramp and *N* chromatic ramps,
   each with K *shades*, i.e. K × (1 + N) colors in total. Every ramp
   is generated with the algorithm of [MRCS](https://github.com/rse/mrcs):
   the lightness of its base color is swept in **OKLCH** in K equal steps
   between a floor and a ceiling bound (0%...100% for a plain grey base
   color, and for a chromatic one 5%...95% by default, configurable by
   the lightness *floor* and the *ceiling* inset below white), while its
   chroma and hue (its *tone*) stay fixed, and the chroma is reduced just
   enough to re-enter the **sRGB** gamut.

2. *Hue Segments*:
   The hue circle is split into N equal-size segments of 360/N degrees.
   Segment 0 is centered on the hue of the *accent* base color, and the
   base color of segment i is the accent color rotated by i × 360/N
   degrees (keeping its lightness, and its chroma as far as the **sRGB**
   gamut allows), like the complement transposition of **MRCS**.
   Alternatively, a named *color harmony* places the base colors at
   unequal hue offsets to the accent color, while every ramp still serves
   one equal-size segment, in hue order: `monochromatic` (0°),
   `complementary` (0°, 180°), `analogous` (0°, ±*spread*), `split` (0°,
   180° ± *spread*), `triadic` (0°, 120°, 240°), `rectangle` (0°,
   *spread*, 180°, 180° + *spread*), and `square` (0°, 90°, 180°, 270°),
   where the *spread* defaults to 30 degrees.

3. *Ramp Selection*:
   A source color with an **OKLCH** chroma below the grey *threshold*
   (default: 0.02) counts as (almost) achromatic and maps onto the
   neutral ramp. Every other source color maps onto the ramp of the
   segment its hue falls into, after its **OKLCH** hue was rotated by the
   *shift* (default: 34 degrees), which shifts the tones of all source
   colors without changing their lightness and chroma.

4. *Shade Selection*:
   The **OKLCH** lightness 0%...100% of the source color is corrected by
   the *gamma* (default: 1, where a gamma above 1 lightens and below 1
   darkens the mid-tones, while black and white stay fixed), rescaled onto
   the lightness range of the selected ramp, and rounded to the nearest
   of its K shades. This way, all shades are used and the lightness
   order of the source colors is preserved.

5. *Contrast Guard*:
   Optionally, a source color is mapped in front of an already displayed
   *back* color (like a text color in front of its background color).
   If the **OKLCH** lightness difference of the selected shade to the back
   color is below the *contrast* (default: 0%, i.e., disabled), the shade
   is stepped away from the back color within the same ramp, first keeping
   and then flipping its lightness polarity, until the contrast is reached
   (or else the ramp end with the highest contrast is used).

6. *Lazy Calculation*:
   Only the palette color a source color maps onto is calculated, on its
   first use only, and the derived values of the last palette options
   are memoized. Additionally, the 256 most recently used mappings are
   cached with an O(1) lookup. Mapping many colors with the same options
   hence costs at most one color space conversion per color.

Installation
------------

```sh
$ npm install [-g] quantone
```

Usage
-----

**Quantone** can be used from the command-line via its CLI. Specify the
palette options and one or more true colors, which are mapped onto the
palette one per line:

```sh
$ quantone \
  --neutral "#999999" \
  --accent "#336699" \
  --shades 16 \
  --chromatic 2 \
  "#ff0000" \
  "#00ff00" \
  "#0000ff" \
  "#808080" \
  196 \
  brightBlue
```

Every color, both a source color and a base color option, can be given
in the hex notation `#RRGGBB` or `#RGB`, as an ANSI color index `0`-`255`,
or as an ANSI color name. An ANSI color is first mapped onto its canonical
RGB value of **xterm**: the indices `0`-`15` onto the 16 system colors,
`16`-`231` onto the 6x6x6 color cube with the channel levels 0, 95, 135,
175, 215, and 255, and `232`-`255` onto the greys 8, 18, ..., 238.

The ANSI color names (case-insensitive) are `black`, `red`, `green`,
`yellow`, `blue`, `magenta`, `cyan`, and `white` for the indices `0`-`7`,
and the same names with a `bright` prefix (like `brightRed`) or suffix
(like `redBright`) for the indices `8`-`15`, plus `gray` and `grey` as
aliases of `brightBlack`.

The options are `-n`|`--neutral <color>` for the base color of the
neutral ramp (default: `#999999`), `-a`|`--accent <color>` for the base
color of the chromatic ramps (default: `#336699`), `-s`|`--shades <count>`
for the number of shades per ramp (minimum: 2, default: 16),
`-c`|`--chromatic <count>` for the number of chromatic hue segments
(minimum: 1, default: 2) or alternatively a color harmony name (see
above), `-W`|`--spread <degrees>` for the **OKLCH** hue spread of the
harmonies `analogous`, `split`, and `rectangle` (range: above 0 up to 90,
default: 30), `-F`|`--floor <percent>` for the **OKLCH**
lightness floor of the chromatic ramps (minimum: 0, default: 5),
`-C`|`--ceiling <percent>` for the **OKLCH** lightness inset below white
of the chromatic ramps (minimum: 0, default: 5, with floor plus ceiling
below 100), `-t`|`--threshold <chroma>` for the
**OKLCH** chroma below which a color maps onto the neutral ramp
(minimum: 0, default: 0.02), `-S`|`--shift <degrees>` for the
**OKLCH** hue rotation of the source colors (range: -180...180, default: 34),
`-g`|`--gamma <factor>` for the **OKLCH** lightness gamma of the source
colors (above 0, default: 1), `-k`|`--contrast <percent>` for the
minimum **OKLCH** lightness contrast to the back color (range: 0...100,
default: 0), and `-b`|`--back <color>` for the back color of all source
colors (as displayed, i.e., not mapped itself).

With `-p`|`--palette`, the entire palette is additionally printed
as CSS custom properties (see `palette()` below), where the colors
to map then become optional. Their name prefix is given with
`-P`|`--prefix <prefix>` (default: `quantone`), which implies `--palette`:

```sh
$ quantone --shades 3 --chromatic 1 --palette --prefix qt
:root {
    --qt-neutral-1: #000000;
    --qt-neutral-2: #636363;
    --qt-neutral-3: #ffffff;
    --qt-accent1-1: #00172f;
    --qt-accent1-2: #4275a9;
    --qt-accent1-3: #c6e1ff;
}
```

Alternatively, **Quantone** can be used programmatically via its
TypeScript/JavaScript API, which provides the function
`quantone(options, color, back)`. All options are optional and take the same
defaults as the CLI. A color is a string, or a number for an ANSI color
index. The optional back color is used (and validated) only with a
`contrast` above 0. The result is always in the notation `#rrggbb`, and invalid
options or colors throw an `Error`:

```ts
import { quantone } from "quantone"

/*  map a true color onto the default palette  */
quantone({}, "#ff0000")

/*  map a true color onto a palette of 8 shades of grey,
    blue, red, and green (3 hue segments)  */
quantone({
    neutral: "#888",
    accent: "#336699",
    shades: 8,
    chromatic: 3,
    threshold: 0.06,
    shift: -30 
}, "#ff8000")

/*  map a true color onto a split-complementary palette
    (accent plus the two hues 20 degrees beside its complement)  */
quantone({ chromatic: "split", spread: 20 }, "#ff8000")

/*  map ANSI colors onto the default palette  */
quantone({}, 208)
quantone({}, "brightCyan")

/*  map a text color with lightened mid-tones and at least
    30% lightness contrast to its displayed background color  */
quantone({ gamma: 1.2, contrast: 30 }, "#000080", "#282c34")
```

Additionally, the function `palette(options, prefix)` renders the
entire palette of the options `neutral`, `accent`, `shades`, `chromatic`,
`spread`, `floor`, and `ceiling` as CSS custom properties of a `:root` block, like the `root` format of
**MRCS**. The colors are named `--<prefix>-neutral-<M>` and
`--<prefix>-accent<N>-<M>`, where N counts the hue segments and M the
shades (dark to light), both from 1. The prefix defaults to `quantone`,
and an empty prefix omits the `<prefix>-` part:

```ts
import { palette } from "quantone"

/*  render the default palette as CSS custom properties  */
palette({})
/*  ":root {\n    --quantone-neutral-1: #000000;\n    [...]\n}\n"  */
```

Finally, the page `quantone-web.html` (to be opened after a build, or online
at [rse.github.io/quantone](https://rse.github.io/quantone/)) allows to
interactively explore the mapping. It takes the palette options (with color
pickers for the neutral and accent color, and a selection of the color
harmony) and a source **HSL** lightness, and
selects the source **HSL** hue and saturation on a hue circle (with grey in the
middle) by mouse, where a
click locks the selection and the arrow keys nudge it. It shows the source and
the palette color side by side, their **OKLCH** distance, and all palette ramps
with their RGB base colors and the selected shade. Below the mapping, it shows
the corresponding `quantone()` call of the current mapping and its result,
and below that, the `palette()` call of the current palette (with a
configurable prefix) and its resulting CSS custom properties, each switchable
between the API call and the equivalent CLI call.

The hue circle additionally shows, as white lines, the grey
threshold as a dotted inner boundary, the divider lines between the hue
segments as dashed lines, starting at this boundary, plus the segment
borders shifted by the hue shift as solid lines, plus the color harmony as
thin spokes from the center to the base colors of the chromatic ramps.
As the borders are determined in
**OKLCH**, they are curved on the **HSL**-based hue circle. Below, a grid shows all 256 ANSI colors in the
**xterm** layout, as source colors, target colors, or both, where hovering
a color loads it into the mapping, and clicking it locks it on the hue circle.

License
-------

Copyright &copy; 2026 Dr. Ralf S. Engelschall (http://engelschall.com/)

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be included
in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE
SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

