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

/*  palette options (all optional)  */
export type QuantoneOptions = {
    neutral?:   string,  /*  base color of the neutral ramp     (default: "#999999")  */
    accent?:    string,  /*  base color of the chromatic ramps  (default: "#336699")  */
    shades?:    number,  /*  number of shades per ramp, >= 2    (default: 16)         */
    chromatic?: number,  /*  number of hue segments, >= 1       (default: 2)          */
    threshold?: number   /*  OKLCH chroma below which an input color maps onto
                             the neutral ramp, >= 0             (default: 0.04)       */
}

/*  option defaults  */
const defaultNeutral   = "#999999"
const defaultAccent    = "#336699"
const defaultShades    = 16
const defaultChromatic = 2
const defaultThreshold = 0.04

/*  ramp generation constants (as in @rse/mrcs)  */
const greyChroma    = 0.01  /*  OKLCH chroma below which a base color counts as plain grey  */
const greyFloor     = 0     /*  lightness floor   of a plain grey color (in percent)        */
const greyCeiling   = 0     /*  lightness ceiling of a plain grey color (in percent)        */
const colorFloor    = 20    /*  lightness floor   of a chromatic color (in percent)         */
const colorCeiling  = 10    /*  lightness ceiling of a chromatic color (in percent)         */
const clampEpsilon  = 0.4 / Math.pow(2, 13)  /*  resolution of the chroma bisection (as in culori)  */

/*  number of most recently used mappings kept in the mapping cache  */
const cacheSize = 256

/*  syntax of a hex color "#RRGGBB" or "#RGB"  */
const hexPattern = /^#(?:[0-9a-fA-F]{3}){1,2}$/

/*  scratch registers of the color conversions (avoiding allocations on the hot path)  */
let R = 0
let G = 0
let B = 0
let L = 0
let C = 0
let H = 0

/*  parse a hex color into the sRGB registers (channels 0..1)  */
const parseHex = (color: string, what: string) => {
    if (!hexPattern.test(color))
        throw new Error(`invalid ${what} color "${color}" (expected "#RRGGBB" or "#RGB")`)
    let n = parseInt(color.substring(1), 16)
    if (color.length === 4)
        n = ((n & 0xF00) * 0x1100) | ((n & 0x0F0) * 0x110) | ((n & 0x00F) * 0x11)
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
    const r = Math.round(Math.max(0, Math.min(1, R || 0)) * 255)
    const g = Math.round(Math.max(0, Math.min(1, G || 0)) * 255)
    const b = Math.round(Math.max(0, Math.min(1, B || 0)) * 255)
    return "#" + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)
}

/*  cache of the most recently used mappings: a Map from the input color to its
    slot for the O(1) lookup, and a doubly-linked list of the slots (over typed
    arrays) for the O(1) LRU ordering, which avoids any Map mutation on a hit  */
class MappingCache {
    private index = new Map<string, number>()
    private keys  = new Array<string>(cacheSize)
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
    get (key: string): string | undefined {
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
    set (key: string, val: string) {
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

/*  the palette of the last options, whose ramps and colors are derived lazily  */
type Palette = {
    neutral:   string,                  /*  option values (the memoization key)          */
    accent:    string,
    shades:    number,
    chromatic: number,
    threshold: number,
    width:     number,                  /*  hue width of a chromatic segment             */
    l:         number,                  /*  OKLCH of the accent color                    */
    c:         number,
    h:         number,
    grey:      boolean,                 /*  whether the accent color is a plain grey     */
    ramps:     (Ramp   | undefined)[],  /*  neutral ramp at 0, segment ramps at 1..N     */
    colors:    (string | undefined)[],  /*  palette colors, indexed ramp-major           */
    cache:     MappingCache             /*  most recently used mappings                  */
}
let palette: Palette | null = null

/*  derive the palette of the options (validating them)  */
const derivePalette = (neutral: string, accent: string, shades: number, chromatic: number, threshold: number): Palette => {
    if (!Number.isInteger(shades) || shades < 2)
        throw new Error(`invalid number of shades "${shades}" (expected integer >= 2)`)
    if (!Number.isInteger(chromatic) || chromatic < 1)
        throw new Error(`invalid number of chromatic segments "${chromatic}" (expected integer >= 1)`)
    if (!Number.isFinite(threshold) || threshold < 0)
        throw new Error(`invalid grey threshold "${threshold}" (expected number >= 0)`)
    parseHex(neutral, "neutral")
    parseHex(accent, "accent")
    rgbToOKLCH()
    return {
        neutral, accent, shades, chromatic, threshold,
        width:  360 / chromatic,
        l:      L,
        c:      C,
        h:      H,
        grey:   C < greyChroma,
        ramps:  new Array<Ramp | undefined>(1 + chromatic),
        colors: new Array<string | undefined>((1 + chromatic) * shades),
        cache:  new MappingCache()
    }
}

/*  derive a ramp of the palette: the neutral ramp (index 0) or the ramp of
    chromatic segment i (index i + 1), whose base color is the accent color
    rotated by i segments on the hue circle and moved into the sRGB gamut,
    exactly like the complement transposition of @rse/mrcs  */
const deriveRamp = (p: Palette, index: number): Ramp => {
    let grey = p.grey
    if (index === 0) {
        parseHex(p.neutral, "neutral")
        rgbToOKLCH()
        grey = C < greyChroma
    }
    else if (index === 1) {
        C = p.c
        H = p.h
    }
    else {
        parseHex(formatOKLCH(p.l, p.c, (p.h + (index - 1) * p.width) % 360), "accent")
        rgbToOKLCH()
    }
    return {
        c:    C,
        h:    H,
        from: (grey ? greyFloor : colorFloor) / 100,
        to:   (100 - (grey ? greyCeiling : colorCeiling)) / 100
    }
}

/*  map a true color onto the palette of the options  */
export function quantone (options: QuantoneOptions, color: string): string {
    /*  resolve the options into the (memoized) palette  */
    const neutral   = options.neutral   ?? defaultNeutral
    const accent    = options.accent    ?? defaultAccent
    const shades    = options.shades    ?? defaultShades
    const chromatic = options.chromatic ?? defaultChromatic
    const threshold = options.threshold ?? defaultThreshold
    let p = palette
    if (p === null
        || p.neutral   !== neutral
        || p.accent    !== accent
        || p.shades    !== shades
        || p.chromatic !== chromatic
        || p.threshold !== threshold)
        p = palette = derivePalette(neutral, accent, shades, chromatic, threshold)

    /*  look up the mapping cache in O(1)  */
    let result = p.cache.get(color)
    if (result !== undefined)
        return result

    /*  convert the input color into OKLCH  */
    parseHex(color, "input")
    rgbToOKLCH()

    /*  select the ramp: an input with a chroma below the grey threshold maps onto
        the neutral ramp, every other input onto the chromatic segment whose center
        hue (the accent hue rotated by multiples of the segment width) is nearest  */
    let index = 0
    if (C >= p.threshold) {
        const d = H - p.h
        index = 1 + (Math.round((d < 0 ? d + 360 : d) / p.width) % p.chromatic)
    }

    /*  select the shade: the input lightness 0..1 rescaled onto the
        lightness range of the ramp and rounded to its nearest step  */
    const shade = Math.round(Math.max(0, Math.min(1, L)) * (p.shades - 1))

    /*  calculate the palette color on its first use only  */
    const slot = index * p.shades + shade
    result = p.colors[slot]
    if (result === undefined) {
        const ramp = p.ramps[index] ?? (p.ramps[index] = deriveRamp(p, index))
        const l = ramp.from + ((ramp.to - ramp.from) * (shade / (p.shades - 1)))
        result = p.colors[slot] = formatOKLCH(l, ramp.c, ramp.h)
    }

    /*  remember the mapping in O(1)  */
    p.cache.set(color, result)
    return result
}

