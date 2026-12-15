
ChangeLog
=========

0.9.8 (2026-12-14)
------------------

- FEATURE [code, docs, othr]: option "chromatic" also accepts the color harmonies "monochromatic", "complementary", "analogous", "split", "triadic", "rectangle", and "square" (API, CLI, and web page, with harmony spokes on the hue circle)
- FEATURE [code, docs, othr]: new option "spread" (API, CLI "-W|--spread", and web page) for the hue spread of the harmonies "analogous", "split", and "rectangle" (default: 30)

0.9.7 (2026-12-06)
------------------

- FEATURE [code, docs, othr]: new option "gamma" (API, CLI "-g|--gamma", and web page) for the OKLCH lightness gamma of the source colors (default: 1)
- FEATURE [code, docs]: new option "contrast" and optional "back" color argument (API, CLI "-k|--contrast" and "-b|--back") for stepping the shade away from a too close back color

0.9.6 (2026-12-06)
------------------

- IMPROVEMENT [code, docs, othr]: **BREAKING**: new defaults "floor" and "ceiling" 5 (were 20 and 10) and "threshold" 0.02 (was 0.04)
- IMPROVEMENT [code]: API: memoize the 4 most recently used palettes, so calls alternating between option sets no longer re-derive their palette and lose their mapping cache
- IMPROVEMENT [code]: API: "palette()" reuses the colors already derived for the same options and no longer allocates an unused mapping cache

0.9.5 (2026-12-06)
------------------

- FEATURE [code, docs, othr]: new options "floor" and "ceiling" (API, CLI "-F|--floor" and "-C|--ceiling", and web page) for the OKLCH lightness bounds of the chromatic ramps (default: 20 and 10 percent)

0.9.4 (2026-12-06)
------------------

- IMPROVEMENT [othr]: web page: GitHub logo icon in header, linking to the GitHub repository
- IMPROVEMENT [docs]: README: web page screenshot links to the web page
- IMPROVEMENT [othr]: web page: declare the document language for accessibility tools and load the web fonts faster with a single request
- IMPROVEMENT [othr]: web page: load the Vue bundle from the CDN with a Subresource Integrity hash, so a tampered bundle is refused
- BUGFIX [code, docs]: **BREAKING**: CLI: the palette prefix moved from "--palette [prefix]" to "-P|--prefix <prefix>", as the optional value swallowed the first color
- BUGFIX [othr]: web page: highlight the palette slot by the ramp and shade the API selects, instead of the nearest color (wrong cell on duplicate colors)
- BUGFIX [othr]: web page: keep showing the palette ramps when only the grey threshold or the hue shift is invalid
- BUGFIX [code]: API: "palette()" no longer fails with a RangeError for very large "shades" or "chromatic" values
- BUGFIX [code]: API: reject palettes of more than 2^24 colors with a clear error instead of a RangeError or a near-endless computation
- BUGFIX [code]: CLI: reject empty or malformed numeric option values, reporting the given value instead of "NaN"
- BUGFIX [code]: CLI: emit no partial palette output when a color mapping fails
- BUGFIX [othr]: web page: treat empty "shades"/"chromatic" fields as not given instead of as "0"
- BUGFIX [othr]: web page: validate the palette size limit on "shades" and "chromatic" combined, instead of against the other's default
- BUGFIX [code]: CLI: validate "--threshold" and "--shift" also when only the palette is printed
- BUGFIX [othr]: web page: number the palette shades from 1, like the generated CSS custom properties
- UPDATE [code, docs, othr]: changed the default hue "shift" from 22 to 34 degrees (API, CLI, and web page)
- CLEANUP [code]: API: minor code cleanups (dead store, nullish assignment, redundant type annotation)
- REFACTOR [othr]: web page: deduplicated the CSS of the ANSI color grids and factored the hue circle color math out of the overlay drawing, plus minor code cleanups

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

