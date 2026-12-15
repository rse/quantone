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

/*  a color: a hex value "#RRGGBB" or "#RGB", an ANSI color index 0-255
    (as number or decimal string), or an ANSI color name (like "brightRed")  */
export type QuantoneColor = string | number

/*  a named color harmony: the hue placement of the chromatic ramp base colors  */
export type QuantoneHarmony =
    "monochromatic" | "complementary" | "analogous" | "split" | "triadic" | "rectangle" | "square"

/*  palette options (all optional)  */
export type QuantoneOptions = {
    neutral?:   QuantoneColor,  /*  base color of the neutral ramp     (default: "#999999")  */
    accent?:    QuantoneColor,  /*  base color of the chromatic ramps  (default: "#336699")  */
    shades?:    number,         /*  number of shades per ramp, >= 2    (default: 16)         */
    chromatic?: number | QuantoneHarmony, /*  number of hue segments, >= 1,
                                    or a named color harmony           (default: 2)          */
    spread?:    number,         /*  OKLCH hue spread of the harmonies "analogous", "split",
                                    and "rectangle", in degrees, 0..90 (default: 30)         */
    floor?:     number,         /*  OKLCH lightness floor of the chromatic ramps,
                                    in percent, >= 0                   (default: 5)          */
    ceiling?:   number,         /*  OKLCH lightness inset below white of the
                                    chromatic ramps, in percent, >= 0  (default: 5)          */
    threshold?: number,         /*  OKLCH chroma below which a source color maps onto
                                    the neutral ramp, >= 0             (default: 0.02)       */
    shift?:     number,         /*  OKLCH hue rotation of a source color,
                                    in degrees, -180..180              (default: 34)         */
    gamma?:     number,         /*  OKLCH lightness gamma of a source color,
                                    > 1 lightens, < 1 darkens, > 0     (default: 1)          */
    contrast?:  number          /*  minimum OKLCH lightness contrast to a back color,
                                    in percent, 0..100                 (default: 0)          */
}

/*  option defaults  */
const defaultNeutral   = "#999999"
const defaultAccent    = "#336699"
const defaultShades    = 16
const defaultChromatic = 2
const defaultSpread    = 30
const defaultFloor     = 5
const defaultCeiling   = 5
const defaultThreshold = 0.02
const defaultShift     = 34
const defaultGamma     = 1
const defaultContrast  = 0
const defaultPrefix    = "quantone"

/*  ramp generation constants (as in @rse/mrcs)  */
const greyChroma    = 0.01  /*  OKLCH chroma below which a base color counts as plain grey  */
const greyFloor     = 0     /*  lightness floor   of a plain grey color (in percent)        */
const greyCeiling   = 0     /*  lightness ceiling of a plain grey color (in percent)        */
const clampEpsilon  = 0.4 / Math.pow(2, 13)  /*  resolution of the chroma bisection (as in culori)  */

/*  the named color harmonies: the hue offsets of their ramp base colors to the accent
    color (a function of the spread), in increasing order, as the hue segments are  */
const harmonies = new Map<string, (s: number) => number[]>([
    [ "monochromatic", ()  => [ 0 ] ],
    [ "complementary", ()  => [ 0, 180 ] ],
    [ "analogous",     (s) => [ 0, s, 360 - s ] ],
    [ "split",         (s) => [ 0, 180 - s, 180 + s ] ],
    [ "triadic",       ()  => [ 0, 120, 240 ] ],
    [ "rectangle",     (s) => [ 0, s, 180, 180 + s ] ],
    [ "square",        ()  => [ 0, 90, 180, 270 ] ]
])

/*  number of most recently used mappings kept in the mapping cache  */
const cacheSize = 256

/*  number of most recently used palettes kept in the palette memo  */
const paletteMemoSize = 4

/*  syntax of a hex color "#RRGGBB" or "#RGB"  */
const hexPattern = /^#(?:[0-9a-fA-F]{3}){1,2}$/

/*  syntax of an ANSI color index "0" to "255" (as decimal string)  */
const indexPattern = /^(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])$/

/*  syntax of a CSS custom property name prefix (possibly empty)  */
const prefixPattern = /^[a-zA-Z0-9_-]*$/

/*  the 16 ANSI system colors 0-15 (with the canonical default values of xterm)  */
const systemColors = [
    0x000000, 0xcd0000, 0x00cd00, 0xcdcd00, 0x0000ee, 0xcd00cd, 0x00cdcd, 0xe5e5e5,
    0x7f7f7f, 0xff0000, 0x00ff00, 0xffff00, 0x5c5cff, 0xff00ff, 0x00ffff, 0xffffff
]

/*  the lower-case ANSI color names onto their index, with the bright colors named
    in both the "brightRed" and the "redBright" style, plus "gray"/"grey" aliases  */
const systemNames = new Map<string, number>([ [ "gray", 8 ], [ "grey", 8 ] ])
const baseNames = [ "black", "red", "green", "yellow", "blue", "magenta", "cyan", "white" ]
for (let i = 0; i < baseNames.length; i++) {
    systemNames.set(baseNames[i], i)
    systemNames.set(`bright${baseNames[i]}`, i + 8)
    systemNames.set(`${baseNames[i]}bright`, i + 8)
}

/*  scratch registers of the color conversions (avoiding allocations on the hot path)  */
let R = 0
let G = 0
let B = 0
let L = 0
let C = 0
let H = 0

/*  parse a color into the sRGB registers (channels 0..1)  */
const parseColor = (color: QuantoneColor, what: string) => {
    let n: number
    if (typeof color === "string" && hexPattern.test(color)) {
        n = parseInt(color.substring(1), 16)
        if (color.length === 4)
            n = ((n & 0xF00) * 0x1100) | ((n & 0x0F0) * 0x110) | ((n & 0x00F) * 0x11)
    }
    else {
        /*  resolve an ANSI color index or name onto its index  */
        let i: number
        if (typeof color === "number")
            i = color
        else if (indexPattern.test(color))
            i = parseInt(color, 10)
        else
            i = systemNames.get(color.toLowerCase()) ?? -1
        if (!Number.isInteger(i) || i < 0 || i > 255)
            throw new Error(`invalid ${what} color "${color}" ` +
                "(expected \"#RRGGBB\", \"#RGB\", ANSI color index 0-255, or ANSI color name)")

        /*  map the ANSI color index onto its canonical RGB value (as in xterm):
            0-15 are the system colors, 16-231 the 6x6x6 color cube with the
            channel levels 0, 95, 135, ..., 255, and 232-255 the greys 8, 18, ..., 238  */
        if (i < 16)
            n = systemColors[i]
        else if (i < 232) {
            const r = Math.floor((i - 16) / 36)
            const g = Math.floor((i - 16) / 6) % 6
            const b = (i - 16) % 6
            n = ((r ? 55 + 40 * r : 0) << 16) | ((g ? 55 + 40 * g : 0) << 8) | (b ? 55 + 40 * b : 0)
        }
        else
            n = (8 + 10 * (i - 232)) * 0x010101
    }

    /*  store the RGB value into the sRGB registers  */
    R = ((n >> 16) & 0xFF) / 255
    G = ((n >>  8) & 0xFF) / 255
    B = ( n        & 0xFF) / 255
}

/*  convert a gamma-encoded sRGB channel into linear light (as in culori)  */
const toLinear = (c: number) =>
    c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)

/*  convert a linear-light channel into a gamma-encoded sRGB channel (as in culori)  */
const toGamma = (c: number) => {
    const abs = Math.abs(c)
    return abs > 0.0031308 ? (Math.sign(c) || 1) * (1.055 * Math.pow(abs, 1 / 2.4) - 0.055) : c * 12.92
}

/*  convert the sRGB registers into the OKLCH registers (with the arithmetic of culori)  */
const rgbToOKLCH = () => {
    const r  = toLinear(R)
    const g  = toLinear(G)
    const b  = toLinear(B)
    const l_ = Math.cbrt(0.412221469470763  * r + 0.5363325372617348 * g + 0.0514459932675022 * b)
    const m_ = Math.cbrt(0.2119034958178252 * r + 0.6806995506452344 * g + 0.1073969535369406 * b)
    const s_ = Math.cbrt(0.0883024591900564 * r + 0.2817188391361215 * g + 0.6299787016738222 * b)
    const oa = 1.9779985324311684 * l_ - 2.4285922420485799 * m_ + 0.450593709617411  * s_
    const ob = 0.0259040424655478 * l_ + 0.7827717124575296 * m_ - 0.8086757549230774 * s_
    L = 0.210454268309314 * l_ + 0.7936177747023054 * m_ - 0.0040720430116193 * s_
    C = Math.sqrt(oa * oa + ob * ob)
    H = 0
    if (C) {
        H = ((Math.atan2(ob, oa) * 180) / Math.PI) % 360
        if (H < 0)
            H += 360
    }
}

/*  convert OKLCH values into the sRGB registers (with the arithmetic of culori)  */
const oklchToRGB = (l: number, c: number, h: number) => {
    const oa = c ? c * Math.cos((h / 180) * Math.PI) : 0
    const ob = c ? c * Math.sin((h / 180) * Math.PI) : 0
    const l_ = Math.pow(l + 0.3963377773761749 * oa + 0.2158037573099136 * ob, 3)
    const m_ = Math.pow(l - 0.1055613458156586 * oa - 0.0638541728258133 * ob, 3)
    const s_ = Math.pow(l - 0.0894841775298119 * oa - 1.2914855480194092 * ob, 3)
    R = toGamma( 4.0767416360759574 * l_ - 3.3077115392580616 * m_ + 0.2309699031821044 * s_)
    G = toGamma(-1.2684379732850317 * l_ + 2.6097573492876887 * m_ - 0.3413193760026573 * s_)
    B = toGamma(-0.0041960761386756 * l_ - 0.7034186179359362 * m_ + 1.7076146940746117 * s_)
}

/*  check whether the sRGB registers are within the sRGB gamut  */
const inGamut = () =>
    R >= 0 && R <= 1 && G >= 0 && G <= 1 && B >= 0 && B <= 1

/*  format the color of OKLCH values as "#rrggbb", reducing its chroma just enough
    to re-enter the sRGB gamut, which leaves its lightness and hue untouched
    (with the bisection of culori's clampChroma, as used by @rse/mrcs)  */
const formatOKLCH = (l: number, c: number, h: number) => {
    oklchToRGB(l, c, h)
    if (!inGamut()) {
        oklchToRGB(l, 0, h)
        if (inGamut()) {
            let start = 0
            let end   = c
            let good  = 0
            while (end - start > clampEpsilon) {
                const mid = start + (end - start) * 0.5
                oklchToRGB(l, mid, h)
                if (inGamut()) {
                    good  = mid
                    start = mid
                }
                else
                    end = mid
            }
            if (!inGamut())
                oklchToRGB(l, good, h)
        }
    }

    /*  format the clamped sRGB registers as "#rrggbb"  */
    const r = Math.round(Math.max(0, Math.min(1, R || 0)) * 255)
    const g = Math.round(Math.max(0, Math.min(1, G || 0)) * 255)
    const b = Math.round(Math.max(0, Math.min(1, B || 0)) * 255)
    return "#" + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)
}

/*  cache of the most recently used mappings: a Map from the source color to its
    slot for the O(1) lookup, and a doubly-linked list of the slots (over typed
    arrays) for the O(1) LRU ordering, which avoids any Map mutation on a hit  */
class MappingCache {
    private index = new Map<QuantoneColor, number>()
    private keys  = new Array<QuantoneColor>(cacheSize)
    private vals  = new Array<string>(cacheSize)
    private prev  = new Int32Array(cacheSize)
    private next  = new Int32Array(cacheSize)
    private head  = -1
    private tail  = -1
    private size  = 0

    /*  unlink a slot from the list  */
    private unlink (i: number) {
        if (this.prev[i] >= 0)
            this.next[this.prev[i]] = this.next[i]
        else
            this.head = this.next[i]
        if (this.next[i] >= 0)
            this.prev[this.next[i]] = this.prev[i]
        else
            this.tail = this.prev[i]
    }

    /*  append a slot to the list as the most recently used one  */
    private append (i: number) {
        this.prev[i] = this.tail
        this.next[i] = -1
        if (this.tail >= 0)
            this.next[this.tail] = i
        else
            this.head = i
        this.tail = i
    }

    /*  look up a mapping (and mark it as the most recently used one)  */
    get (key: QuantoneColor): string | undefined {
        const i = this.index.get(key)
        if (i === undefined)
            return undefined
        if (i !== this.tail) {
            this.unlink(i)
            this.append(i)
        }
        return this.vals[i]
    }

    /*  remember a mapping (evicting the least recently used one)  */
    set (key: QuantoneColor, val: string) {
        let i = this.size
        if (i < cacheSize)
            this.size++
        else {
            i = this.head
            this.unlink(i)
            this.index.delete(this.keys[i])
        }
        this.keys[i] = key
        this.vals[i] = val
        this.index.set(key, i)
        this.append(i)
    }
}

/*  a color ramp: its fixed chroma and hue (the "tone") and its lightness bounds  */
type Ramp = { c: number, h: number, from: number, to: number }

/*  a palette of options, whose ramps and colors are derived lazily  */
type Palette = {
    neutral:   QuantoneColor,           /*  option values (the memoization key)          */
    accent:    QuantoneColor,
    shades:    number,
    chromatic: number | QuantoneHarmony,
    spread:    number,
    floor:     number,
    ceiling:   number,
    threshold: number,
    shift:     number,
    gamma:     number,
    contrast:  number,
    count:     number,                  /*  number of chromatic segments                 */
    width:     number,                  /*  hue width of a chromatic segment             */
    offsets:   number[] | undefined,    /*  hue offsets of a harmony (else i × width)    */
    l:         number,                  /*  OKLCH of the accent color                    */
    c:         number,
    h:         number,
    grey:      boolean,                 /*  whether the accent color is a plain grey     */
    ramps:     (Ramp   | undefined)[],  /*  neutral ramp at 0, segment ramps at 1..N     */
    colors:    (string | undefined)[],  /*  palette colors, indexed ramp-major           */
    cache:     MappingCache | undefined /*  most recently used mappings (lazily)         */
}

/*  the palettes of the most recently used options, the most recently used one first  */
const palettes: Palette[] = []

/*  derive the palette of the options (validating them)  */
const derivePalette = (neutral: QuantoneColor, accent: QuantoneColor, shades: number, chromatic: number | QuantoneHarmony, spread: number, floor: number, ceiling: number, threshold: number, shift: number, gamma: number, contrast: number): Palette => {
    if (!Number.isInteger(shades) || shades < 2)
        throw new Error(`invalid number of shades "${shades}" (expected integer >= 2)`)
    if (!Number.isFinite(spread) || spread <= 0 || spread > 90)
        throw new Error(`invalid hue spread "${spread}" (expected number > 0 and <= 90)`)
    const harmony = typeof chromatic === "string" ? harmonies.get(chromatic) : undefined
    const offsets = harmony !== undefined ? harmony(spread) : undefined
    const count   = offsets !== undefined ? offsets.length : typeof chromatic === "number" ? chromatic : NaN
    if (!Number.isInteger(count) || count < 1)
        throw new Error(`invalid chromatic segments "${chromatic}" ` +
            `(expected integer >= 1 or harmony "${[ ...harmonies.keys() ].join("\", \"")}")`)
    if ((1 + count) * shades > 2 ** 24)
        throw new Error(`invalid number of palette colors "${(1 + count) * shades}" (expected at most ${2 ** 24})`)
    if (!Number.isFinite(floor) || floor < 0)
        throw new Error(`invalid lightness floor "${floor}" (expected number >= 0)`)
    if (!Number.isFinite(ceiling) || ceiling < 0)
        throw new Error(`invalid lightness ceiling "${ceiling}" (expected number >= 0)`)
    if (floor + ceiling >= 100)
        throw new Error(`invalid lightness floor "${floor}" and ceiling "${ceiling}" (expected sum < 100)`)
    if (!Number.isFinite(threshold) || threshold < 0)
        throw new Error(`invalid grey threshold "${threshold}" (expected number >= 0)`)
    if (!Number.isFinite(shift) || shift < -180 || shift > 180)
        throw new Error(`invalid hue shift "${shift}" (expected number -180..180)`)
    if (!Number.isFinite(gamma) || gamma <= 0)
        throw new Error(`invalid lightness gamma "${gamma}" (expected number > 0)`)
    if (!Number.isFinite(contrast) || contrast < 0 || contrast > 100)
        throw new Error(`invalid lightness contrast "${contrast}" (expected number 0..100)`)
    parseColor(neutral, "neutral")
    parseColor(accent, "accent")
    rgbToOKLCH()
    return {
        neutral, accent, shades, chromatic, spread, floor, ceiling, threshold, shift, gamma, contrast,
        count,
        width:  360 / count,
        offsets,
        l:      L,
        c:      C,
        h:      H,
        grey:   C < greyChroma,
        ramps:  new Array<Ramp | undefined>(1 + count),
        colors: new Array<string | undefined>((1 + count) * shades),
        cache:  undefined
    }
}

/*  derive a ramp of the palette: the neutral ramp (index 0) or the ramp of
    chromatic segment i (index i + 1), whose base color is the accent color rotated
    by i segments (or the i-th harmony offset) on the hue circle and moved into the
    sRGB gamut, exactly like the complement transposition of @rse/mrcs  */
const deriveRamp = (p: Palette, index: number): Ramp => {
    let grey = p.grey
    if (index === 0) {
        parseColor(p.neutral, "neutral")
        rgbToOKLCH()
        grey = C < greyChroma
    }
    else if (index === 1) {
        C = p.c
        H = p.h
    }
    else {
        const offset = p.offsets !== undefined ? p.offsets[index - 1] : (index - 1) * p.width
        parseColor(formatOKLCH(p.l, p.c, (p.h + offset) % 360), "accent")
        rgbToOKLCH()
    }
    return {
        c:    C,
        h:    H,
        from: (grey ? greyFloor : p.floor) / 100,
        to:   (100 - (grey ? greyCeiling : p.ceiling)) / 100
    }
}

/*  map a true color onto the palette of the options
    (with its lightness contrast to an optional, already displayed back color guarded)  */
export function quantone (options: QuantoneOptions, color: QuantoneColor, back?: QuantoneColor): string {
    /*  resolve the options into the (memoized) palette  */
    const neutral   = options.neutral   ?? defaultNeutral
    const accent    = options.accent    ?? defaultAccent
    const shades    = options.shades    ?? defaultShades
    const chromatic = options.chromatic ?? defaultChromatic
    const spread    = options.spread    ?? defaultSpread
    const floor     = options.floor     ?? defaultFloor
    const ceiling   = options.ceiling   ?? defaultCeiling
    const threshold = options.threshold ?? defaultThreshold
    const shift     = options.shift     ?? defaultShift
    const gamma     = options.gamma     ?? defaultGamma
    const contrast  = options.contrast  ?? defaultContrast
    let p: Palette | undefined
    let i = 0
    for (; i < palettes.length; i++) {
        const q = palettes[i]
        if (   q.neutral   === neutral
            && q.accent    === accent
            && q.shades    === shades
            && q.chromatic === chromatic
            && q.spread    === spread
            && q.floor     === floor
            && q.ceiling   === ceiling
            && q.threshold === threshold
            && q.shift     === shift
            && q.gamma     === gamma
            && q.contrast  === contrast) {
            p = q
            break
        }
    }

    /*  keep the palette as the most recently used one (evicting the least recently used one)  */
    if (p === undefined) {
        p = derivePalette(neutral, accent, shades, chromatic, spread, floor, ceiling, threshold, shift, gamma, contrast)
        if (palettes.length >= paletteMemoSize)
            palettes.pop()
        palettes.unshift(p)
    }
    else if (i > 0) {
        palettes.splice(i, 1)
        palettes.unshift(p)
    }

    /*  look up the mapping cache in O(1)
        (keyed by the source and back color if the back color is relevant)  */
    const guard = back !== undefined && p.contrast > 0
    const key   = guard ? `${color}\u0000${back}` : color
    const cache = p.cache ??= new MappingCache()
    let result = cache.get(key)
    if (result !== undefined)
        return result

    /*  convert the back color into its OKLCH lightness (first, as the registers are shared)  */
    let lb = 0
    if (guard) {
        parseColor(back, "back")
        rgbToOKLCH()
        lb = L
    }

    /*  convert the source color into OKLCH  */
    parseColor(color, "source")
    rgbToOKLCH()

    /*  select the ramp: a source with a chroma below the grey threshold maps onto
        the neutral ramp, every other source (with its hue rotated by the shift) onto the
        chromatic segment whose center hue (the accent hue rotated by multiples of the
        segment width) is nearest, also for a harmony, whose ramps keep the segment order  */
    let index = 0
    if (C >= p.threshold) {
        const d = (H + p.shift - p.h) % 360
        index = 1 + (Math.round((d < 0 ? d + 360 : d) / p.width) % p.count)
    }

    /*  select the shade: the source lightness 0..1, gamma-corrected, rescaled
        onto the lightness range of the ramp and rounded to its nearest step  */
    let shade = Math.round(Math.max(0, Math.min(1, L)) ** (1 / p.gamma) * (p.shades - 1))

    /*  derive the ramp on its first use only (after the last use of the shared registers)  */
    const ramp = p.ramps[index] ??= deriveRamp(p, index)

    /*  guard the lightness contrast to the back color: if too low, step the shade
        away from the back color, first keeping and then flipping its lightness polarity,
        until the contrast is reached (or else take the ramp end with the highest contrast)  */
    if (guard) {
        const last      = p.shades - 1
        const min       = p.contrast / 100
        const lightness = (s: number) => ramp.from + ((ramp.to - ramp.from) * (s / last))
        const ls = lightness(shade)
        if (Math.abs(ls - lb) < min) {
            const dir = ls > lb || (ls === lb && lb < 0.5) ? 1 : -1
            let found = -1
            for (const d of [ dir, -dir ]) {
                for (let s = shade + d; found < 0 && s >= 0 && s <= last; s += d)
                    if (Math.abs(lightness(s) - lb) >= min)
                        found = s
                if (found >= 0)
                    break
            }
            if (found < 0)
                found = Math.abs(lightness(0) - lb) > Math.abs(lightness(last) - lb) ? 0 : last
            shade = found
        }
    }

    /*  calculate the palette color on its first use only  */
    const slot = index * p.shades + shade
    result = p.colors[slot]
    if (result === undefined) {
        const l = ramp.from + ((ramp.to - ramp.from) * (shade / (p.shades - 1)))
        result = p.colors[slot] = formatOKLCH(l, ramp.c, ramp.h)
    }

    /*  remember the mapping in O(1)  */
    cache.set(key, result)
    return result
}

/*  render the palette of the options as CSS custom properties of a ":root" block
    (as in @rse/mrcs), named "--<prefix>-neutral-<M>" and "--<prefix>-accent<N>-<M>"  */
export function palette (options: Pick<QuantoneOptions, "neutral" | "accent" | "shades" | "chromatic" | "spread" | "floor" | "ceiling">, prefix = defaultPrefix): string {
    if (!prefixPattern.test(prefix))
        throw new Error(`invalid prefix "${prefix}" (expected characters "a-z", "A-Z", "0-9", "_", or "-")`)
    const neutral   = options.neutral   ?? defaultNeutral
    const accent    = options.accent    ?? defaultAccent
    const shades    = options.shades    ?? defaultShades
    const chromatic = options.chromatic ?? defaultChromatic
    const spread    = options.spread    ?? defaultSpread
    const floor     = options.floor     ?? defaultFloor
    const ceiling   = options.ceiling   ?? defaultCeiling

    /*  reuse the ramps and colors of a memoized palette (which none of the mapping-only
        options grey threshold, hue shift, gamma, and contrast affects), or derive a fresh palette  */
    const p = palettes.find((q) =>
        q.neutral      === neutral
        && q.accent    === accent
        && q.shades    === shades
        && q.chromatic === chromatic
        && q.spread    === spread
        && q.floor     === floor
        && q.ceiling   === ceiling) ??
        derivePalette(neutral, accent, shades, chromatic, spread, floor, ceiling, defaultThreshold, defaultShift, defaultGamma, defaultContrast)

    /*  determine all colors, ramp by ramp, with the shades from dark to light  */
    const head = prefix !== "" ? `--${prefix}-` : "--"
    const vars: [ string, string ][] = []
    for (let index = 0; index <= p.count; index++) {
        const ramp = p.ramps[index] ??= deriveRamp(p, index)
        const name = index === 0 ? "neutral" : `accent${index}`
        for (let shade = 0; shade < p.shades; shade++) {
            const l = ramp.from + ((ramp.to - ramp.from) * (shade / (p.shades - 1)))
            const color = p.colors[index * p.shades + shade] ??= formatOKLCH(l, ramp.c, ramp.h)
            vars.push([ `${head}${name}-${shade + 1}:`, color ])
        }
    }

    /*  emit all colors, with the names padded to vertically align the values  */
    const width = vars.reduce((w, [ name ]) => Math.max(w, name.length), 0)
    let css = ":root {\n"
    for (const [ name, color ] of vars)
        css += `    ${name.padEnd(width)} ${color};\n`
    return css + "}\n"
}

