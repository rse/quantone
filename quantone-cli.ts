#!/usr/bin/env node
/*
**  Quantone -- Quantize True Colors onto a Toned Palette
**  Copyright (c) 2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**
**  Permission is hereby granted, free of charge, to any person obtaining
**  a copy of this software and associated documentation files (the
**  "Software"), to deal in the Software without restriction, including
**  without limitation the rights to use, copy, modify, merge, publish,
**  distribute, sublicense, and/or sell copies of the Software, and to
**  permit persons to whom the Software is furnished to do so, subject to
**  the following conditions:
**
**  The above copyright notice and this permission notice shall be included
**  in all copies or substantial portions of the Software.
**
**  THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
**  EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
**  MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
**  IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
**  CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
**  TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE
**  SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
*/

/*  import dependencies  */
import { Command, InvalidArgumentError }           from "commander"
import { quantone, palette, type QuantoneOptions } from "./quantone-api.js"

/*  establish environment  */
;(async () => {
    /*  parse a decimal number option argument (strictly, unlike "Number")  */
    const decimal = (value: string) => {
        if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(value))
            throw new InvalidArgumentError("expected a decimal number")
        return Number(value)
    }

    /*  parse a decimal number or else a name option argument  */
    const decimalOrName = (value: string) =>
        /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(value) ? Number(value) : value

    /*  parse command-line arguments  */
    const program = new Command()
        .name("quantone")
        .usage("[<options>] [<color> ...]")
        .option("-n, --neutral <color>",    "base color of the neutral ramp (default: \"#999999\")")
        .option("-a, --accent <color>",     "base color of the chromatic ramps (default: \"#336699\")")
        .option("-s, --shades <count>",     "number of shades per ramp, >= 2 (default: 16)", decimal)
        .option("-c, --chromatic <count>",  "number of chromatic hue segments, >= 1, or color harmony " +
            "\"monochromatic\", \"complementary\", \"analogous\", \"split\", \"triadic\", \"rectangle\", or \"square\" (default: 2)", decimalOrName)
        .option("-W, --spread <degrees>",   "OKLCH hue spread of the harmonies \"analogous\", \"split\", and \"rectangle\", 0..90 (default: 30)", decimal)
        .option("-F, --floor <percent>",    "OKLCH lightness floor of the chromatic ramps, >= 0 (default: 5)", decimal)
        .option("-C, --ceiling <percent>",  "OKLCH lightness inset below white of the chromatic ramps, >= 0 (default: 5)", decimal)
        .option("-t, --threshold <chroma>", "OKLCH chroma below which a color maps onto the neutral ramp (default: 0.02)", decimal)
        .option("-S, --shift <degrees>",    "OKLCH hue rotation of the source colors, -180..180 (default: 34)", decimal)
        .option("-g, --gamma <factor>",     "OKLCH lightness gamma of the source colors, > 1 lightens, > 0 (default: 1)", decimal)
        .option("-k, --contrast <percent>", "minimum OKLCH lightness contrast to the back color, 0..100 (default: 0)", decimal)
        .option("-b, --back <color>",       "back color (as displayed) of the source colors for the contrast")
        .option("-p, --palette",            "print the palette as CSS custom properties")
        .option("-P, --prefix <prefix>",    "name prefix of the CSS custom properties, implies \"--palette\" (default: \"quantone\")")
        .argument("[color...]", "true colors to map (\"#RRGGBB\", \"#RGB\", ANSI color index 0-255, or ANSI color name)")
        .showHelpAfterError()
        .parse()
    const { palette: show, prefix, back, ...options } = program.opts<QuantoneOptions & { palette?: true, prefix?: string, back?: string }>()
    const print = show === true || prefix !== undefined
    if (!print && program.args.length === 0)
        throw new Error("neither colors nor option \"--palette\" given")

    /*  map every color onto the palette (before any output, to emit no partial output on errors),
        or else validate all options with a dummy color, as "palette()" ignores some of them  */
    const mappings = program.args.map((color) => quantone(options, color, back) + "\n")
    if (mappings.length === 0)
        quantone(options, "#000000")

    /*  print the palette as CSS custom properties  */
    if (print)
        process.stdout.write(palette(options, prefix))

    /*  print the mapped colors  */
    process.stdout.write(mappings.join(""))
})().catch((ex: unknown) => {
    process.stderr.write(`quantone: ERROR: ${ex instanceof Error ? ex.message : String(ex)}\n`)
    process.exitCode = 1
})

