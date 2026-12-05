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
import { Command }                                     from "commander"
import { quantone, colorscheme, type QuantoneOptions } from "./quantone-api.js"

/*  establish environment  */
;(async () => {
    /*  parse command-line arguments  */
    const program = new Command()
        .name("quantone")
        .usage("[<options>] [<color> ...]")
        .option("-n, --neutral <color>",    "base color of the neutral ramp (default: \"#999999\")")
        .option("-a, --accent <color>",     "base color of the chromatic ramps (default: \"#336699\")")
        .option("-s, --shades <count>",     "number of shades per ramp, >= 2 (default: 16)", Number)
        .option("-c, --chromatic <count>",  "number of chromatic hue segments, >= 1 (default: 2)", Number)
        .option("-t, --threshold <chroma>", "OKLCH chroma below which a color maps onto the neutral ramp (default: 0.04)", Number)
        .option("-S, --shift <degrees>",    "OKLCH hue rotation of the source colors, -180..180 (default: 22)", Number)
        .option("-C, --scheme [prefix]",    "print the palette as CSS custom properties with a name prefix (default: \"quantone\")")
        .argument("[color...]", "true colors to map (\"#RRGGBB\", \"#RGB\", ANSI color index 0-255, or ANSI color name)")
        .showHelpAfterError()
        .parse()
    const { scheme, ...options } = program.opts<QuantoneOptions & { scheme?: string | true }>()
    if (scheme === undefined && program.args.length === 0)
        throw new Error("neither colors nor option \"--scheme\" given")

    /*  print the palette as CSS custom properties  */
    if (scheme !== undefined)
        process.stdout.write(colorscheme(options, scheme === true ? undefined : scheme))

    /*  map every color onto the palette  */
    for (const color of program.args)
        process.stdout.write(quantone(options, color) + "\n")
})().catch((ex: unknown) => {
    process.stderr.write(`quantone: ERROR: ${ex instanceof Error ? ex.message : String(ex)}\n`)
    process.exitCode = 1
})

