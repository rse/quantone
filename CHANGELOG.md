
ChangeLog
=========

0.9.4 (2026-12-06)
------------------

- IMPROVEMENT [othr]: web page: GitHub logo icon in header, linking to the GitHub repository
- IMPROVEMENT [docs]: README: web page screenshot links to the web page
- BUGFIX [othr]: web page: highlight the palette slot by the ramp and shade the API selects, instead of the nearest color (wrong cell on duplicate colors)
- BUGFIX [othr]: web page: keep showing the palette ramps when only the grey threshold or the hue shift is invalid

0.9.3 (2026-12-06)
------------------

- FEATURE [code, docs]: new API function "palette()", CLI option "--palette", and web page panel to render the palette as CSS custom properties (like MRCS)
- IMPROVEMENT [docs, othr]: web page: improved layout and overall rendering

0.9.2 (2026-12-05)
------------------

- IMPROVEMENT [docs, othr]: web page: color pickers for "neutral"/"accent", sliders for "shades"/"chromatic", OKLCH distance placed between input and target, and RGB base color shown per palette ramp

0.9.1 (2026-12-05)
------------------

- FEATURE [code, docs]: accept ANSI color indices 0-255 and ANSI color names as colors, mapped onto canonical xterm RGB values
- FEATURE [code, docs]: new option "shift" to rotate the OKLCH hue of the input colors by -180...180 degrees (default: 22)
- FEATURE [code, docs]: redesigned web page: input/target pair, palette ramps, grouped parameters, and an ANSI 256 grid

0.9.0 (2026-12-05)
------------------

- INITIAL: first version: API, CLI, and web page for quantizing true colors onto a toned palette

