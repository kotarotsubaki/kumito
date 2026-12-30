# css rules

## a11y/contrast

- Axis: a11y
- Stop class: C
- Check stage: source

In one rule, a `color` and a `background-color` that are literal colors (or `var()` references that resolve to literal colors defined in the files listed in `globalCss`) form a text/background pair whose WCAG contrast ratio is below the minimum (3 for large text when the minimum is 4.5).

### Level defaults

```json
{
  "relaxed": null,
  "standard": null,
  "strict": {
    "min": 4.5
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "min": {
      "type": "number",
      "minimum": 1,
      "maximum": 21
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Style rules (not keyframe rules) that directly contain both a `color` declaration and a `background-color` declaration. The `background` shorthand is never read. Each of the two values is a literal color or a single `var(--name)` reference.
- **counting**: One diagnostic per rule whose pair fails. Inside a rule, when a property is declared more than once the declaration with `!important` wins, otherwise the last one. Nested rules and group at-rules inside a style rule are separate blocks.
- **normalization**: Evaluable colors: hex (3, 4, 6, 8 digits), `rgb()`/`rgba()`, `hsl()`/`hsla()`, `hwb()`, `lab()`, `lch()`, `oklab()`, `oklch()`, `color(srgb ...)`, `color(srgb-linear ...)` and the 148 CSS named colors. `currentColor`, system colors, other `color()` spaces, `color-mix()`, `light-dark()` and relative color syntax are not evaluable. A value that is exactly one `var(--name)` is evaluated through the global CSS as described in the notes; any other use of `var()` is not evaluable. Colors are converted to sRGB, each channel clamped to [0, 1], linearised with the sRGB transfer function (threshold 0.04045, exponent 2.4), and relative luminance L = 0.2126 R + 0.7152 G + 0.0722 B. Ratio = (L_lighter + 0.05) / (L_darker + 0.05) in double precision, not rounded.
- **boundary**: A pair violates when ratio < threshold; a ratio equal to the threshold passes. The threshold is `min` for normal text and `min * 2 / 3` for large text (3 when min is 4.5). Large text: the rule's font-size (px-converted as in `a11y/font-size-min`, from `font-size` or the size part of `font`) is at least 24px, or its px value times 3 is at least 56 (14pt) and the rule's font-weight is `bold` or a number of at least 700. A missing or non-convertible font-size makes the text normal.
- **anchor**: The start of the `color` declaration; locations are [the `color` declaration, the `background-color` declaration].
- **actual**: The ratio floored to two decimals, as a number string without units (4.478 becomes "4.47").
- **expected**: `>= <threshold>`, for example ">= 4.5" or ">= 3".
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","If either color has alpha other than 1, is `transparent`, or is not evaluable, the pair is not judged and nothing is reported.","`var()` resolution uses a fixed context that does not depend on the page: the declarations `--name: <value>` in the style rules of the files listed in `globalCss`, whatever the selector (`:root` or any other), nesting or condition. The cascade, scope, the declaring file and definitions in files that are not global CSS are not considered. A global CSS file that has a css/syntax violation contributes no definitions.","A `var()` is resolved only when exactly one declaration of that name exists across all global CSS files and its value, after removing `!important` and surrounding whitespace, is an evaluable color literal. It is not judged (and nothing is reported) when the name has two or more definitions, the definition is part of a cycle or its value is not a literal (it contains `var()` or any other non-evaluable form), or the name is not defined in the global CSS. A fallback written in the `var()` is never read: a defined name is resolved to its definition and an undefined name is not judged.","The unrounded ratio is compared with the threshold; flooring applies only to the reported value so that a reported actual is always below expected."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{color:#767676;background-color:#ffffff}",
    "valid": true,
    "note": "Ratio 4.54, at or above 4.5."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{color:#777777;background-color:#ffffff}",
    "valid": false,
    "count": 1,
    "note": "Ratio 4.478 is below 4.5; actual is reported floored to two decimals as 4.47 and expected as >= 4.5."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{color:#777777;background-color:#ffffff;font-size:24px}",
    "valid": true,
    "note": "24px is large text, threshold 3 (4.5 * 2 / 3)."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{color:#777777;background-color:#ffffff;font-size:23px}",
    "valid": false,
    "count": 1,
    "note": "23px regular weight is normal text."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{color:#777777;background-color:#ffffff;font-size:14pt;font-weight:bold}",
    "valid": true,
    "note": "14pt (18.667px) with weight 700 is large text."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{color:#777777;background-color:#ffffff;font-size:18.66px;font-weight:700}",
    "valid": false,
    "count": 1,
    "note": "18.66px is just below 14pt (56/3 px), so the text is normal."
  },
  {
    "level": "strict",
    "options": {
      "min": 4.4
    },
    "file": "index.css",
    "input": ".a{color:#777777;background-color:#ffffff}",
    "valid": true,
    "note": "Option min 4.4 lowers the threshold."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{color:rgb(0 0 0 / 50%);background-color:#ffffff}",
    "valid": true,
    "note": "A non-opaque color cannot be evaluated and is not judged."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{color:var(--fg);background-color:#ffffff}",
    "valid": true,
    "note": "The name is not defined in the global CSS, so the pair is not judged."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{color:#777777}.a .b{background-color:#ffffff}",
    "valid": true,
    "note": "The two declarations are in different rules."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{color:var(--fg);background-color:var(--bg)}",
    "files": {
      "global.css": ":root{--fg:#777777;--bg:#ffffff}\n"
    },
    "valid": false,
    "count": 1,
    "note": "Both colors are defined in the global CSS; ratio 4.478 is below 4.5."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{color:var(--fg);background-color:var(--bg)}",
    "files": {
      "global.css": ":root{--fg:#767676;--bg:#ffffff}\n"
    },
    "valid": true,
    "note": "Both colors are defined in the global CSS; ratio 4.54 passes."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{color:var(--fg);background-color:#ffffff}",
    "files": {
      "global.css": ".theme{--fg:#777777}\n"
    },
    "valid": false,
    "count": 1,
    "note": "A var() on one side and a literal on the other; the definition may use any selector."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ":root{--fg:#777777}.a{color:var(--fg);background-color:#ffffff}",
    "valid": true,
    "note": "A definition in a local CSS file is not read, so the name is not defined in the global CSS."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{color:var(--fg);background-color:#ffffff}",
    "files": {
      "global.css": ":root{--fg:#777777}\n.dark{--fg:#000000}\n"
    },
    "valid": true,
    "note": "Two definitions of the same name make the reference ambiguous; not judged."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{color:var(--fg);background-color:#ffffff}",
    "files": {
      "global.css": ":root{--base:#777777;--fg:var(--base)}\n"
    },
    "valid": true,
    "note": "The definition is not a literal color (it refers to another variable); not judged."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{color:var(--none,#777777);background-color:#ffffff}",
    "valid": true,
    "note": "The name is not defined; the fallback is never read."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{color:var(--fg,#000000);background-color:#ffffff}",
    "files": {
      "global.css": ":root{--fg:#777777}\n"
    },
    "valid": false,
    "count": 1,
    "note": "The name is defined, so its definition is used and the fallback is ignored."
  }
]
```

## a11y/focus-visible

- Axis: a11y
- Stop class: C
- Check stage: site

A rule removes the focus outline (`outline: none` or `0`) without a replacement indicator in the same rule (`box-shadow`, `border`, or another visible `outline`). At strict, the site's CSS must also contain at least one style rule whose selector includes `:focus-visible`.

### Level defaults

```json
{
  "relaxed": {},
  "standard": {},
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Declarations in any style rule (any selector) that remove the outline: `outline` whose value is exactly `none`, `0`, a zero length (`0px`), `0 none` or `none 0` (ignoring `!important`); `outline-style: none`; `outline-width` equal to zero or a zero length. At strict, additionally the selectors of every style rule of every source CSS file (linked or not).
- **counting**: One diagnostic per removing declaration that has no replacement in the same declaration list. At strict, one further diagnostic, without locations, when no style rule of any source CSS file has a selector that includes the pseudo-class `:focus-visible`; it is reported at most once for the site.
- **normalization**: Property names and keywords compare ASCII case-insensitively; values compare after removing `!important` and collapsing whitespace.
- **boundary**: A replacement is a declaration in the same declaration list (before or after the removal) of one of: `box-shadow` whose value is not `none` or a CSS-wide keyword; `border` or `border-top|right|bottom|left` whose value is not `none`, `hidden`, `0`, a zero length or a CSS-wide keyword; `border-style` not `none`/`hidden`; `outline` that is not itself a removal and not a CSS-wide keyword; `outline-style` not `none`/`hidden`; `outline-width` that is non-zero. A replacement in another rule, even one using `:focus-visible`, does not count. The strict requirement is met by any style rule, in any at-rule context (`@media`, `@layer`, ...) and nesting depth, whose selector list contains the pseudo-class `:focus-visible` at any position (including inside `:is()`, `:not()` and `:where()`); rules inside `@keyframes` are keyframe rules, not style rules. A CSS file that has a css/syntax violation is not searched.
- **anchor**: The start of the removing declaration (its property name). The strict-only diagnostic has no location.
- **actual**: The removing declaration text without `!important`, for example "outline: none"; null for the strict-only diagnostic.
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","Relaxed and standard check each declaration only. Strict adds the site-wide requirement above, which concerns the whole site and not one file or page.","A rule such as `:focus:not(:focus-visible){outline:none}` is not exempt."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "index.css",
    "input": "a:focus{outline:none}",
    "valid": false,
    "count": 1,
    "note": "Outline removed with no replacement in the block."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a:focus{outline:none}",
    "valid": false,
    "count": 1,
    "note": "Outline removed with no replacement in the block."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a:focus{outline:none}",
    "valid": false,
    "count": 2,
    "note": "The outline is removed with no replacement, and no style rule in the site includes `:focus-visible`: one diagnostic for each (the second has no location)."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a:focus{outline:none;box-shadow:0 0 0 2px #000}",
    "valid": true,
    "note": "A visible box-shadow in the same block is a replacement."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a:focus{outline:0;border:2px solid}",
    "valid": true,
    "note": "A visible border in the same block."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a:focus{outline:0;border:none}",
    "valid": false,
    "count": 1,
    "note": "border: none is not a replacement."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a:focus{outline:none}a:focus-visible{box-shadow:0 0 0 2px #000}",
    "valid": false,
    "count": 1,
    "note": "The replacement is in a different rule, so it does not count."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a:focus{outline:none;outline:2px solid}",
    "valid": true,
    "note": "A second visible outline declaration in the same block."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a:focus{outline-style:none}",
    "valid": false,
    "count": 1,
    "note": "outline-style: none is a removal."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a:focus{outline-width:0px}",
    "valid": false,
    "count": 1,
    "note": "A zero outline-width is a removal."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a:focus{outline:2px solid #000}",
    "valid": true,
    "note": "A visible outline is not a removal."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a:focus-visible{outline:2px solid #000}",
    "valid": true,
    "note": "A visible outline on a `:focus-visible` rule satisfies both checks."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a:focus{outline:none;box-shadow:0 0 0 2px #000}",
    "valid": false,
    "count": 1,
    "note": "The removal has a replacement, but no style rule includes `:focus-visible`."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a:focus{outline:none;box-shadow:0 0 0 2px #000}",
    "files": {
      "global.css": ":focus-visible{outline:2px solid #000}\n"
    },
    "valid": true,
    "note": "A `:focus-visible` rule in the global CSS satisfies the site-wide requirement."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a:focus{outline:none;box-shadow:0 0 0 2px #000}",
    "files": {
      "other.css": "a:focus-visible{outline:2px solid #000}\n"
    },
    "valid": true,
    "note": "The requirement is site-wide: a `:focus-visible` rule in any source CSS file counts, even one that no page links."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a:focus-visible{outline:none}",
    "valid": false,
    "count": 1,
    "note": "The `:focus-visible` rule exists, but it removes the outline with no replacement."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a:focus{outline:none;box-shadow:0 0 0 2px #000}",
    "valid": true,
    "note": "Below strict there is no site-wide requirement."
  }
]
```

## a11y/font-size-min

- Axis: a11y
- Stop class: C
- Check stage: source

A literal `font-size` is below the minimum in px (rem and em are converted at 16px).

### Level defaults

```json
{
  "relaxed": null,
  "standard": {
    "minPx": 10
  },
  "strict": {
    "minPx": 12
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "minPx": {
      "type": "integer",
      "minimum": 0
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: `font-size` declarations in style rules (not keyframe rules) and the font-size component of `font` shorthand declarations (the first length, percentage or size keyword token that is not preceded by `/`).
- **counting**: One diagnostic per declaration.
- **normalization**: Units compare case-insensitively. Conversion to px: px=1, pt=4/3, pc=16, in=96, cm=96/2.54, mm=96/25.4, Q=96/101.6, rem=16, em=16, and each 1% = 0.16 (a percentage is read like em against 16px). Absolute-size keywords: xx-small=9, x-small=10, small=13, medium=16, large=18, x-large=24, xx-large=32, xxx-large=48. The px value is rounded to 4 decimals (half away from zero) before comparing and reporting.
- **boundary**: Violation when the px value is less than `minPx`; equal passes. A value of 0 counts as 0px and violates.
- **anchor**: The start of the size token.
- **actual**: The px value rounded to 4 decimals with trailing zeros removed, for example "9.6".
- **expected**: `>= <minPx>`.
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","Not judged: values containing any function (`calc()`, `clamp()`, `min()`, `max()`, `var()`, `env()`), `smaller`, `larger`, CSS-wide keywords, and units that cannot be converted statically (`vw`, `vh`, `ch`, `ex`, `lh`, container units, and so on)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{font-size:10px}",
    "valid": true,
    "note": "Exactly the minimum passes."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{font-size:9.99px}",
    "valid": false,
    "count": 1,
    "note": "Just below 10."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{font-size:0.625rem}",
    "valid": true,
    "note": "0.625rem = 10px."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{font-size:0.6rem}",
    "valid": false,
    "count": 1,
    "note": "0.6rem = 9.6px."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{font-size:xx-small}",
    "valid": false,
    "count": 1,
    "note": "xx-small is 9px."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{font-size:clamp(1px,1vw,2px)}",
    "valid": true,
    "note": "Functions are not evaluated."
  },
  {
    "level": "standard",
    "options": {
      "minPx": 11
    },
    "file": "index.css",
    "input": ".a{font-size:11px}",
    "valid": true,
    "note": "Option minPx 11."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{font-size:11px}",
    "valid": false,
    "count": 1,
    "note": "Strict minimum is 12."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{font-size:75%}",
    "valid": true,
    "note": "75% = 12px."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{font:11px/1 serif}",
    "valid": false,
    "count": 1,
    "note": "The size component of the font shorthand is read."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{font-size:12px}",
    "valid": true,
    "note": "Exactly 12."
  }
]
```

## a11y/reduced-motion

- Axis: a11y
- Stop class: C
- Check stage: source

A rule declares animation or transition but the same file has no `prefers-reduced-motion` stop for it; strict also forbids infinite animation.

### Level defaults

```json
{
  "relaxed": null,
  "standard": {},
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Style rules (not keyframe rules) with motion declarations. Animation family: `animation`, or `animation-name`, whose value is not `none` or a CSS-wide keyword. Transition family: `transition` whose value is not `none` or a CSS-wide keyword; `transition-property` not `none`; `transition-duration` with any time greater than 1ms.
- **counting**: One diagnostic per (declaration list, family) that has motion declarations without a stop, anchored at the first motion declaration of that family. At strict, additionally one diagnostic per `animation` or `animation-iteration-count` declaration whose value contains the keyword `infinite`, whether or not it is stopped.
- **normalization**: Selectors are compared after nesting expansion and the same whitespace/case normalization as `css/no-duplicate-selector`. At-rule preludes compare lower-cased with collapsed whitespace.
- **boundary**: A declaration list is exempt for a family when it sits inside `@media (prefers-reduced-motion: no-preference)`. Otherwise it is stopped when the same file has, inside `@media (prefers-reduced-motion: reduce)` (also `(prefers-reduced-motion)`; an optional leading `screen and` or `all and` is allowed; any other condition makes the block unusable as a stop), a style rule that (a) has the same normalized expanded complex selector as one of the motion rule's expanded selectors, or has the universal selector `*` (alone, or in a list such as `*, *::before, *::after`) as every complex selector's subject, and (b) declares for that family one of: `animation: none`, `animation-name: none`, `transition: none`, `transition-property: none`, or `animation-duration`/`transition-duration` of at most 1ms (0, 0s, 0ms, 0.01ms, 1ms).
- **anchor**: The start of the first motion declaration (or, for infinite iteration, of that declaration).
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","Decided per file: a reset in the global CSS does not stop motion declared in another file. Each file that declares motion carries its own stop.","Motion declared inside `@media (prefers-reduced-motion: reduce)` is still motion and needs its own stop.","Declarations inside `@keyframes` are not motion declarations."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{transition:opacity .2s}",
    "valid": false,
    "count": 1,
    "note": "No stop for reduced motion."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{transition:opacity .2s}@media (prefers-reduced-motion:reduce){.a{transition:none}}",
    "valid": true,
    "note": "The same selector is stopped in the reduce block."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@media (prefers-reduced-motion:no-preference){.a{transition:opacity .2s}}",
    "valid": true,
    "note": "Motion is opt-in."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{animation:spin 1s}@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none}}",
    "valid": true,
    "note": "A universal selector in the reduce block stops every selector for that family."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{animation:spin 1s}@media (prefers-reduced-motion:reduce){.b{animation:none}}",
    "valid": false,
    "count": 1,
    "note": "The stop targets a different selector."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{animation:spin 1s;transition:opacity .2s}@media (prefers-reduced-motion:reduce){.a{animation:none}}",
    "valid": false,
    "count": 1,
    "note": "Only the animation family is stopped; the transition family is not."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{transition:opacity .2s}@media (prefers-reduced-motion:reduce){.a{transition-duration:1ms}}",
    "valid": true,
    "note": "A duration of 1ms or less stops the family."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{transition:opacity .2s}@media (prefers-reduced-motion:reduce){.a{transition-duration:2ms}}",
    "valid": false,
    "count": 1,
    "note": "2ms is longer than the 1ms limit."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{animation:spin 1s infinite}@media (prefers-reduced-motion:reduce){.a{animation:none}}",
    "valid": true,
    "note": "Infinite iteration is allowed at standard."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{animation:spin 1s infinite}@media (prefers-reduced-motion:reduce){.a{animation:none}}",
    "valid": false,
    "count": 1,
    "note": "Strict forbids infinite iteration even when stopped."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{animation:spin 1s infinite}",
    "valid": false,
    "count": 2,
    "note": "One diagnostic for the missing stop and one for the infinite iteration."
  }
]
```

## css/at-rule-allow

- Axis: css
- Stop class: C
- Check stage: source

An at-rule whose name is not on the allow list.

### Level defaults

```json
{
  "relaxed": null,
  "standard": {
    "allow": [
      "media",
      "supports",
      "layer",
      "container",
      "font-face",
      "keyframes",
      "property",
      "page",
      "scope",
      "starting-style",
      "counter-style"
    ]
  },
  "strict": {
    "allow": [
      "media",
      "supports",
      "layer",
      "container",
      "font-face",
      "keyframes",
      "property"
    ]
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "allow": {
      "type": "array",
      "items": {
        "type": "string",
        "pattern": "^-?[a-z][a-z0-9-]*$"
      }
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Every at-rule at any depth, including statement at-rules (`@charset`, `@namespace`, `@layer a, b;`) and at-rules nested in style rules.
- **counting**: One diagnostic per at-rule.
- **normalization**: The at-rule name is lower-cased and compared without `@` by exact string equality with the `allow` entries (entries are written without `@`). A vendor-prefixed name is a different name from the unprefixed one.
- **boundary**: The name must equal one of the entries. Defaults: standard media, supports, layer, container, font-face, keyframes, property, page, scope, starting-style, counter-style; strict the first seven of those (media through property).
- **anchor**: The start of the at-rule (the `@`).
- **actual**: The name with `@`, lower-cased, for example "@charset".
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","`@import` is reported by `css/no-import` and, because it is not on the list, also by this rule."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": "@media (min-width:48rem){.a{color:red}}",
    "valid": true,
    "note": "media is allowed."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@charset \"utf-8\";",
    "valid": false,
    "count": 1,
    "note": "charset is not on the list."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@counter-style x{system:cyclic;symbols:\"*\"}",
    "valid": true,
    "note": "counter-style is allowed at standard."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@counter-style x{system:cyclic;symbols:\"*\"}",
    "valid": false,
    "count": 1,
    "note": "Strict keeps only the first seven names."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@page{margin:1cm}",
    "valid": false,
    "count": 1,
    "note": "page is not allowed at strict."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@-webkit-keyframes a{from{opacity:0}to{opacity:1}}",
    "valid": false,
    "count": 1,
    "note": "A prefixed at-rule name is a different name."
  },
  {
    "level": "standard",
    "options": {
      "allow": [
        "namespace"
      ]
    },
    "file": "index.css",
    "input": "@namespace svg url(http://www.w3.org/2000/svg);",
    "valid": true,
    "note": "Allowed through the option."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{@media (min-width:48rem){color:red}}",
    "valid": true,
    "note": "Nested at-rules are checked too and media is allowed."
  }
]
```

## css/baseline

- Axis: css
- Stop class: C
- Check stage: source

A CSS feature used in the file does not reach the configured Baseline status (newly or widely available), according to the web-features data pinned in meta.json.

### Level defaults

```json
{
  "relaxed": null,
  "standard": {
    "baseline": "newly"
  },
  "strict": {
    "baseline": "widely"
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "baseline": {
      "enum": [
        "newly",
        "widely"
      ]
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Declarations (property and keyword values), at-rules, pseudo-classes, pseudo-elements, the nesting selector `&`, function calls and unit tokens in every source CSS file, mapped to compatibility keys of the pinned web-features data (the keys in the `compat_features` of every entry of kind `feature`). Mapping, with names lower-cased: declaration of property `p` -> `css.properties.p`, plus `css.properties.p.<k>` for each identifier `k` that is a direct token of the value when that key exists in the data; at-rule `@r` -> `css.at-rules.r`; pseudo-class or pseudo-element `s` (functional or not) -> `css.selectors.s`; `&` -> `css.selectors.nesting`; function call `f()` -> every key under `css.types.` whose last segment is `f`; unit `u` -> `css.types.length.<u>` when that key exists (compared ignoring case, so `q` matches `Q`), and for the groups `dvw dvh dvi dvb dvmin dvmax` -> `css.types.length.viewport_percentage_units_dynamic`, `svw svh svi svb svmin svmax` -> `..._small`, `lvw lvh lvi lvb lvmin lvmax` -> `..._large`, `cqw cqh cqi cqb cqmin cqmax` -> `css.types.length.container_query_length_units`.
- **counting**: One diagnostic per declaration (the property key and its keyword keys are judged together), per at-rule, per pseudo-class or pseudo-element or `&` occurrence, per function call and per unit token. A construct that maps to several keys is judged by the lowest status among them.
- **normalization**: Status of a key: `status.by_compat_key[key].baseline` of the feature that lists the key when present, otherwise that feature's `status.baseline`. The value `"high"` is widely available, `"low"` newly available, `false` limited availability. Vendor-prefixed names, custom properties (`--*`) and names that map to no key are not looked up.
- **boundary**: `newly` accepts `"low"` and `"high"`; `widely` accepts only `"high"`. A construct whose keys are all absent from the data is not judged and is never a violation.
- **anchor**: The start of the construct: the property name for a declaration, the at-rule name, the selector token, the function name or the dimension token.
- **actual**: The lowest status found: "limited" or "newly".
- **expected**: The configured threshold: "newly" or "widely".
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","No exemption exists for constructs guarded by `@supports`; the prelude of `@supports` itself is not scanned, its blocks are.","Verdicts depend only on the pinned web-features version."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{display:grid}",
    "valid": true,
    "note": "Baseline widely available (css.properties.display.grid is high)."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{display:grid}",
    "valid": true,
    "note": "Passes the widely threshold."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{field-sizing:content}",
    "valid": true,
    "note": "Baseline newly available (low) in web-features 3.49.0; passes `newly`."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{field-sizing:content}",
    "valid": false,
    "count": 1,
    "note": "Newly is below widely; the property and its keyword are one diagnostic."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{hanging-punctuation:first}",
    "valid": false,
    "count": 1,
    "note": "Limited availability: css.properties.hanging-punctuation is false."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{--hanging-punctuation:first}",
    "valid": true,
    "note": "Custom properties are not looked up."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{color:oklch(0.5 0.1 200)}",
    "valid": true,
    "note": "css.types.color.oklch is high."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@scope (.a){.b{color:red}}",
    "valid": true,
    "note": "css.at-rules.scope is low (newly)."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@scope (.a){.b{color:red}}",
    "valid": false,
    "count": 1,
    "note": "Newly is below widely."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{height:100dvh}",
    "valid": true,
    "note": "`dvh` maps to the dynamic viewport units key, Baseline widely available."
  }
]
```

## css/class-name

- Axis: css
- Stop class: C
- Check stage: source

A class name does not match the configured naming pattern (kebab-case by default); class attributes in HTML are checked by the same rule.

### Level defaults

```json
{
  "relaxed": {
    "pattern": "kebab"
  },
  "standard": {
    "pattern": "kebab"
  },
  "strict": {
    "pattern": "kebab"
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "pattern": {
      "type": "string",
      "anyOf": [
        {
          "enum": [
            "kebab",
            "bem"
          ]
        },
        {
          "pattern": "^/.+/$"
        }
      ]
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Class selectors at any position in selectors of every source CSS file (including inside `:is()`, `:not()`, `:where()`, `:has()` arguments and `@scope` preludes), and the whitespace-separated tokens of the `class` attribute of every element in every source HTML file (pages, error pages, layouts, parts; elements in `<template>` and `<noscript>` content and `<svg>` included).
- **counting**: One diagnostic per class selector occurrence in CSS and per class token occurrence in HTML (a repeated token is reported each time).
- **normalization**: CSS class names are compared after unescaping. HTML tokens are split on ASCII whitespace and compared as written (case-sensitive).
- **boundary**: `kebab` = `^[a-z][a-z0-9]*(-[a-z0-9]+)*$`. `bem` = `^[a-z][a-z0-9]*(-[a-z0-9]+)*(__[a-z0-9]+(-[a-z0-9]+)*)?(--[a-z0-9]+(-[a-z0-9]+)*)?$` (one optional element and one optional modifier). A value written as `/.../` is a JavaScript regular expression with the `u` flag that must match the whole name. The name is compared in full; there is no prefix matching.
- **anchor**: The start of the class name (after the dot in CSS); in HTML the start of the token inside the attribute value.
- **actual**: The class name as written (unescaped in CSS).
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","A `kumito-disable-next-line` comment in the HTML file suppresses HTML tokens; one in the CSS file suppresses CSS selectors."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "index.css",
    "input": ".btn-primary{color:red}",
    "valid": true,
    "note": "kebab-case."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".btn-primary{color:red}",
    "valid": true,
    "note": "kebab-case."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".btn-primary{color:red}",
    "valid": true,
    "note": "kebab-case."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".btnPrimary{color:red}",
    "valid": false,
    "count": 1,
    "note": "camelCase."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".Btn{color:red}",
    "valid": false,
    "count": 1,
    "note": "Upper case."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a--b{color:red}",
    "valid": false,
    "count": 1,
    "note": "Double hyphen is not kebab-case."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a\\:b{color:red}",
    "valid": false,
    "count": 1,
    "note": "The unescaped class name a:b is compared."
  },
  {
    "level": "standard",
    "options": {
      "pattern": "bem"
    },
    "file": "index.css",
    "input": ".block__elem--mod{color:red}",
    "valid": true,
    "note": "bem pattern."
  },
  {
    "level": "standard",
    "options": {
      "pattern": "bem"
    },
    "file": "index.css",
    "input": ".block__elem__x{color:red}",
    "valid": false,
    "count": 1,
    "note": "Two elements are not bem."
  },
  {
    "level": "standard",
    "options": {
      "pattern": "/^x-[a-z]+$/"
    },
    "file": "index.css",
    "input": ".x-a{color:red}",
    "valid": true,
    "note": "Regex matches the whole name."
  },
  {
    "level": "standard",
    "options": {
      "pattern": "/^x-[a-z]+$/"
    },
    "file": "index.css",
    "input": ".y{color:red}",
    "valid": false,
    "count": 1,
    "note": "Regex does not match."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n<p><a href=\"/guide/\">Guide</a></p>\n<p class=\"FooBar baz\">x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Class tokens in HTML are checked by the same rule."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n<p><a href=\"/guide/\">Guide</a></p>\n<p class=\"a-b  c-d\">x</p>\n",
    "valid": true,
    "note": "Whitespace runs are separators."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n<p><a href=\"/guide/\">Guide</a></p>\n<p class=\"Foo Foo\">x</p>\n",
    "valid": false,
    "count": 2,
    "note": "Each token occurrence is reported."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n<p><a href=\"/guide/\">Guide</a></p>\n<noscript><p class=\"FooBar\">x</p></noscript>\n",
    "valid": false,
    "count": 1,
    "note": "Elements inside <noscript> are checked."
  }
]
```

## css/class-single-owner

- Axis: css
- Stop class: C
- Check stage: composed

The same class is the subject of rules in more than one CSS file linked into a composed page.

### Level defaults

```json
{
  "relaxed": null,
  "standard": {},
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Style rules of the CSS files in each composed page's CSS set. Subject: the rightmost compound selector of an expanded complex selector. Subject classes of a compound are its own top-level class selectors plus, recursively, the subject classes of the rightmost compound of each complex selector inside its `:is()` or `:where()` arguments. Classes inside `:not()`, `:has()`, `:nth-child(... of S)` and other functional pseudo-classes are not subject classes.
- **counting**: For each page, each class and each CSS file of the page's set that has a rule with that subject class: the first file in link order owns the class; every other such file produces one diagnostic for that class. A diagnostic of a composed-page rule is reported once per source location even when the file is linked into many pages; the verdict for a location is computed over the pages in URL code point order (error pages last) and the first page that yields it decides the message. The diagnostic key is (class, non-owner file).
- **normalization**: Nesting expansion (textual): a nested rule's selector is expanded against every complex selector of its parent's expanded selector list. An explicit `&` is replaced by the parent complex selector; when `&` shares a compound with other simple selectors (`&.x`, `&:hover`) those simple selectors are appended to the parent's last compound; a relative selector without `&` (`p`, `> p`) is prefixed with `& ` (descendant) or with `&` and its leading combinator. Inside `@scope (<root>)` a leading `:scope` is replaced by each complex selector of the root list; the `to (<limit>)` list is ignored by every selector rule. The expansion yields one or more expanded complex selectors per written one. All class names compared by this rule are CSS identifiers after unescaping (`.a\:b` is the class `a:b`). Class names are compared case-sensitively.
- **boundary**: Any number of rules inside one file is fine; two files is a violation.
- **anchor**: The start of the first rule in the non-owner file whose subject class is the class; locations are [that rule, the owner file's first such rule]. The diagnostic is located by source file position.
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","The CSS set of a composed page is the list of CSS files linked into it, in link order (global CSS in `globalCss` order, the outer layout CSS, inner layout CSS from outer to inner, part CSS in order of first appearance in the composed document, then the page's own CSS), each file once. Error pages are composed pages too. Pages that fail composition are excluded.","A style rule is a postcss Rule that is not a keyframe selector (the rules inside `@keyframes`, `@-webkit-keyframes` and other prefixed keyframes at-rules are keyframe rules, not style rules). Style rules may be nested in other style rules or in group at-rules (`@media`, `@supports`, `@container`, `@layer`, `@scope`, `@starting-style`)."]

### Examples

```json
[
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "global.css",
        "a.css",
        "b.css"
      ]
    },
    "file": "b.css",
    "input": ".btn{margin:0}",
    "files": {
      "a.css": ".btn{color:red}"
    },
    "valid": false,
    "count": 1,
    "note": "The same subject class is styled in two CSS files linked into every page; reported in the later file."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "global.css",
        "a.css",
        "b.css"
      ]
    },
    "file": "b.css",
    "input": ".btn{margin:0}.btn:hover{color:red}",
    "files": {
      "a.css": ".card{color:red}"
    },
    "valid": true,
    "note": "Several rules in one file are fine."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "global.css",
        "a.css",
        "b.css"
      ]
    },
    "file": "b.css",
    "input": "a:not(.btn){margin:0}",
    "files": {
      "a.css": ".btn{color:red}"
    },
    "valid": true,
    "note": "`.btn` inside :not() is not a subject class."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "global.css",
        "a.css",
        "b.css"
      ]
    },
    "file": "b.css",
    "input": ":is(.btn,.link){margin:0}",
    "files": {
      "a.css": ".btn{color:red}"
    },
    "valid": false,
    "count": 1,
    "note": "Classes inside :is() of the subject are subject classes."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "global.css",
        "a.css",
        "b.css"
      ]
    },
    "file": "b.css",
    "input": ".nav .btn{margin:0}",
    "files": {
      "a.css": ".btn{color:red}"
    },
    "valid": false,
    "count": 1,
    "note": "The subject is the rightmost compound `.btn`."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "global.css",
        "a.css",
        "b.css"
      ]
    },
    "file": "b.css",
    "input": ".btn .icon{margin:0}",
    "files": {
      "a.css": ".btn{color:red}"
    },
    "valid": true,
    "note": "`.btn` is not the subject here."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "global.css",
        "a.css",
        "b.css"
      ]
    },
    "file": "b.css",
    "input": ".x{.btn{margin:0}}",
    "files": {
      "a.css": ".btn{color:red}"
    },
    "valid": false,
    "count": 1,
    "note": "The nested rule expands to `.x .btn`, subject `.btn`."
  }
]
```

## css/color-format

- Axis: css
- Stop class: C
- Check stage: source

A color is written in a notation that is not in the allowed set (standard: hex, rgb(), hsl(), oklch(); strict: hex, oklch(); legacy comma syntax and color names are not allowed).

### Level defaults

```json
{
  "relaxed": null,
  "standard": {
    "allow": [
      "hex",
      "rgb",
      "hsl",
      "oklch"
    ]
  },
  "strict": {
    "allow": [
      "hex",
      "oklch"
    ]
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "allow": {
      "type": "array",
      "items": {
        "enum": [
          "hex",
          "rgb",
          "hsl",
          "hwb",
          "lab",
          "lch",
          "oklab",
          "oklch",
          "color",
          "named",
          "legacy"
        ]
      }
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Every color in every source CSS file, global and local: hex tokens; color functions; named colors. Color functions: `rgb`, `rgba`, `hsl`, `hsla`, `hwb`, `lab`, `lch`, `oklab`, `oklch`, `color`. Wrapper functions `color-mix()`, `light-dark()` and `contrast-color()` are not notations; only the colors among their arguments are checked.
- **counting**: One diagnostic per color occurrence.
- **normalization**: Notation tokens of `allow`: `hex` (#rgb, #rgba, #rrggbb, #rrggbbaa); `rgb` and `hsl` (the modern space-separated syntax with the function names `rgb`/`hsl` only); `hwb`, `lab`, `lch`, `oklab`, `oklch`, `color` (the function of that name); `named` (the CSS named colors); `legacy` (comma-separated `rgb()`/`hsl()` and any use of `rgba()`/`hsla()`). The default of standard is [hex, rgb, hsl, oklch] and of strict is [hex, oklch]; setting `allow` replaces the list. Always allowed at every level and never counted as a notation: `transparent`, `currentColor` (any case), the system colors (AccentColor, AccentColorText, ActiveText, ButtonBorder, ButtonFace, ButtonText, Canvas, CanvasText, Field, FieldText, GrayText, Highlight, HighlightText, LinkText, Mark, MarkText, SelectedItem, SelectedItemText, VisitedText), and CSS-wide keywords. Named colors: aliceblue, antiquewhite, aqua, aquamarine, azure, beige, bisque, black, blanchedalmond, blue, blueviolet, brown, burlywood, cadetblue, chartreuse, chocolate, coral, cornflowerblue, cornsilk, crimson, cyan, darkblue, darkcyan, darkgoldenrod, darkgray, darkgreen, darkgrey, darkkhaki, darkmagenta, darkolivegreen, darkorange, darkorchid, darkred, darksalmon, darkseagreen, darkslateblue, darkslategray, darkslategrey, darkturquoise, darkviolet, deeppink, deepskyblue, dimgray, dimgrey, dodgerblue, firebrick, floralwhite, forestgreen, fuchsia, gainsboro, ghostwhite, gold, goldenrod, gray, green, greenyellow, grey, honeydew, hotpink, indianred, indigo, ivory, khaki, lavender, lavenderblush, lawngreen, lemonchiffon, lightblue, lightcoral, lightcyan, lightgoldenrodyellow, lightgray, lightgreen, lightgrey, lightpink, lightsalmon, lightseagreen, lightskyblue, lightslategray, lightslategrey, lightsteelblue, lightyellow, lime, limegreen, linen, magenta, maroon, mediumaquamarine, mediumblue, mediumorchid, mediumpurple, mediumseagreen, mediumslateblue, mediumspringgreen, mediumturquoise, mediumvioletred, midnightblue, mintcream, mistyrose, moccasin, navajowhite, navy, oldlace, olive, olivedrab, orange, orangered, orchid, palegoldenrod, palegreen, paleturquoise, palevioletred, papayawhip, peachpuff, peru, pink, plum, powderblue, purple, rebeccapurple, red, rosybrown, royalblue, saddlebrown, salmon, sandybrown, seagreen, seashell, sienna, silver, skyblue, slateblue, slategray, slategrey, snow, springgreen, steelblue, tan, teal, thistle, tomato, turquoise, violet, wheat, white, whitesmoke, yellow, yellowgreen. Function names and keywords compare case-insensitively. An identifier counts as a named color when it appears where the property's value syntax (css-tree) accepts a `<color>`, or anywhere in the value of a custom property (`--*`) or `@property` descriptor.
- **boundary**: A color violates when its notation is not in `allow`.
- **anchor**: The start of the color token or function.
- **actual**: The color text as written, for example "rgb(0, 0, 0)".
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","Values that do not parse for their property (a `css/invalid-value` case) are still scanned for hex tokens and color functions, but not for named-color identifiers."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{color:#fff}.b{color:rgb(0 0 0 / 50%)}.c{color:hsl(10 20% 30%)}.d{color:oklch(0.5 0.1 200)}",
    "valid": true,
    "note": "hex, space-separated rgb(), hsl() and oklch() are allowed."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{color:rgb(0, 0, 0)}",
    "valid": false,
    "count": 1,
    "note": "Comma-separated rgb() is legacy."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{color:rgba(0 0 0 / .5)}",
    "valid": false,
    "count": 1,
    "note": "rgba() is a legacy function name even with space syntax."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{color:red}",
    "valid": false,
    "count": 1,
    "note": "Named color."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{color:transparent;border-color:currentColor;outline-color:Highlight}",
    "valid": true,
    "note": "transparent, currentColor and system colors are keywords, not notations."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{color:hwb(0 0% 0%)}",
    "valid": false,
    "count": 1,
    "note": "hwb() is not in the standard list."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{background:linear-gradient(red,blue)}",
    "valid": false,
    "count": 2,
    "note": "Each named color is reported."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{--c:red}",
    "valid": false,
    "count": 1,
    "note": "Named colors in custom property values are detected."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{animation-name:red}",
    "valid": true,
    "note": "`red` here is not in a color position."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{color:hsl(10 20% 30%)}",
    "valid": false,
    "count": 1,
    "note": "hsl() is not allowed at strict."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{color:#fff;background:oklch(0.5 0.1 200)}",
    "valid": true,
    "note": "hex and oklch() remain."
  },
  {
    "level": "standard",
    "options": {
      "allow": [
        "named",
        "hex"
      ]
    },
    "file": "index.css",
    "input": ".a{color:red}",
    "valid": true,
    "note": "Named colors allowed by option."
  },
  {
    "level": "standard",
    "options": {
      "allow": [
        "named"
      ]
    },
    "file": "index.css",
    "input": ".a{color:#fff}",
    "valid": false,
    "count": 1,
    "note": "The option replaces the default list, so hex is no longer allowed."
  }
]
```

## css/color-literal

- Axis: css
- Stop class: C
- Check stage: source

A color literal written directly in a local CSS file; colors are defined as custom properties in the global CSS and referenced with `var()`. Global CSS files are not checked.

### Level defaults

```json
{
  "relaxed": null,
  "standard": {},
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: A local CSS file is every source CSS file that is not listed in `globalCss`; a global CSS file is one that is listed there. Declaration values of local CSS files, including custom property declarations, `@property` descriptors such as `initial-value`, `var()` fallbacks, shorthands and gradients.
- **counting**: One diagnostic per literal occurrence.
- **normalization**: A color literal is a hex token, a call of one of `rgb`, `rgba`, `hsl`, `hsla`, `hwb`, `lab`, `lch`, `oklab`, `oklch`, `color`, or a named color (same closed lists and same color-position test as `css/color-format`). Not literals: `transparent`, `currentColor`, system colors, CSS-wide keywords, `var()` references, and the wrapper functions `color-mix()`, `light-dark()`, `contrast-color()` themselves (their literal arguments are literals).
- **boundary**: Any literal in a local file is a violation; there is no count threshold.
- **anchor**: The start of the literal.
- **actual**: The literal text as written.
- **expected**: a `var()` reference to a custom property defined in a global CSS file
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{color:#fff}",
    "valid": false,
    "count": 1,
    "note": "Literal in local CSS."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{color:var(--fg)}",
    "valid": true,
    "note": "Variable reference."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{color:currentColor;border-color:transparent;outline-color:Highlight}",
    "valid": true,
    "note": "Keywords and system colors are not literals."
  },
  {
    "level": "standard",
    "file": "global.css",
    "input": "body{color:#111}:root{--fg:#111}",
    "valid": true,
    "note": "Global CSS is exempt."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ":root{--header-bg:#fff}",
    "valid": false,
    "count": 1,
    "note": "Custom property definitions in local CSS are not exempt."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{color:var(--c,#fff)}",
    "valid": false,
    "count": 1,
    "note": "A fallback literal is a literal."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{border:1px solid red}",
    "valid": false,
    "count": 1,
    "note": "Inside a shorthand."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{background:linear-gradient(red,blue)}",
    "valid": false,
    "count": 2,
    "note": "Two literals."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{color:color-mix(in oklch,var(--a),var(--b))}",
    "valid": true,
    "note": "No literal argument."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{color:color-mix(in oklch,var(--a),#fff)}",
    "valid": false,
    "count": 1,
    "note": "The literal argument is reported, not the wrapper."
  }
]
```

## css/custom-property-cycle

- Axis: css
- Stop class: C
- Check stage: composed

Custom properties reference each other in a cycle (`--a: var(--b)`, `--b: var(--a)`).

### Level defaults

```json
{
  "relaxed": {},
  "standard": {},
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Custom property declarations (`--x: ...`) in the CSS files of each composed page's CSS set.
- **counting**: Nodes are custom property names; for every declaration `--a: <value>` there is an edge a -> b for each `var(--b ...)` anywhere in `<value>`, including `var()` calls nested in the fallback of another `var()` (each `var()` call contributes the edge for its own first argument). All declarations of the same name in the set (any selector, any condition, any layer) are merged. A cycle is a strongly connected component with two or more names or a name with an edge to itself. One diagnostic per declaration that has an edge into the same component as its own name. A diagnostic of a composed-page rule is reported once per source location even when the file is linked into many pages; the verdict for a location is computed over the pages in URL code point order (error pages last) and the first page that yields it decides the message.
- **normalization**: Names are case-sensitive and compared with the leading `--`.
- **boundary**: A single self-reference is a cycle; chains without a return edge are not.
- **anchor**: The start of the declaration (its property name); locations are [the declaration, the first declaration of the next name along its edge].
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","The CSS set of a composed page is the list of CSS files linked into it, in link order (global CSS in `globalCss` order, the outer layout CSS, inner layout CSS from outer to inner, part CSS in order of first appearance in the composed document, then the page's own CSS), each file once. Error pages are composed pages too. Pages that fail composition are excluded."]

### Examples

```json
[
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "global.css",
        "g.css"
      ]
    },
    "file": "g.css",
    "input": ":root{--a:var(--b);--b:var(--a)}",
    "valid": false,
    "count": 2,
    "note": "Each definition inside the cycle is reported."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "global.css",
        "g.css"
      ]
    },
    "file": "g.css",
    "input": ":root{--a:var(--a)}",
    "valid": false,
    "count": 1,
    "note": "Self reference."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "global.css",
        "g.css"
      ]
    },
    "file": "g.css",
    "input": ":root{--a:var(--b);--b:red}",
    "valid": true,
    "note": "No cycle."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "global.css",
        "g.css"
      ]
    },
    "file": "g.css",
    "input": ":root{--a:var(--b,var(--a))}",
    "valid": false,
    "count": 1,
    "note": "The var() inside the fallback is an edge too: --a -> --a is a self-reference."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "global.css",
        "g.css"
      ]
    },
    "file": "g.css",
    "input": ":root{--a:var(--b)}@media (min-width:48rem){:root{--b:var(--a)}}",
    "valid": false,
    "count": 2,
    "note": "Definitions are merged across selectors and conditions."
  }
]
```

## css/custom-property-defined

- Axis: css
- Stop class: C
- Check stage: composed

A `var(--x)` has no definition in the CSS applied to the page and no fallback.

### Level defaults

```json
{
  "relaxed": {},
  "standard": {},
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: `var()` calls in declaration values (including custom property values and fallbacks) of the CSS files of each composed page's CSS set.
- **counting**: One diagnostic per `var()` occurrence whose name is undefined in the set of at least one page that links the file. A diagnostic of a composed-page rule is reported once per source location even when the file is linked into many pages; the verdict for a location is computed over the pages in URL code point order (error pages last) and the first page that yields it decides the message. References in CSS files that no page links are never evaluated (they are reported by `files/orphan-css`).
- **normalization**: Names are case-sensitive and compared with the leading `--`.
- **boundary**: A name is defined when any file of the page's set contains a declaration `--name: ...` (any selector, any condition, any layer) or an `@property --name` rule. Scope, cascade and conditions are not evaluated. A `var()` with a comma after the name has a fallback, even an empty one.
- **anchor**: The start of the `var(` function.
- **actual**: The name, for example "--x".
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","The CSS set of a composed page is the list of CSS files linked into it, in link order (global CSS in `globalCss` order, the outer layout CSS, inner layout CSS from outer to inner, part CSS in order of first appearance in the composed document, then the page's own CSS), each file once. Error pages are composed pages too. Pages that fail composition are excluded.","Custom properties set at run time by scripts are not visible; give them a fallback or a default definition."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{color:var(--x)}",
    "valid": false,
    "count": 1,
    "note": "No definition and no fallback."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{color:var(--x,red)}",
    "valid": true,
    "note": "Fallback present."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{color:var(--x,)}",
    "valid": true,
    "note": "An empty fallback is still a fallback."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "global.css",
        "g.css"
      ]
    },
    "file": "index.css",
    "input": "a{margin:var(--x)}",
    "files": {
      "g.css": ":root{--x:1px}"
    },
    "valid": true,
    "note": "Defined in a CSS file of the page's set."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{margin:var(--x)}",
    "files": {
      "other.css": ":root{--x:1px}"
    },
    "valid": false,
    "count": 1,
    "note": "Defined only in a CSS file that is not linked to the page (not in globalCss)."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@property --x{syntax:\"<length>\";inherits:false;initial-value:0px}a{margin:var(--x)}",
    "valid": true,
    "note": "@property defines the name."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{--y:var(--x);margin:var(--y)}",
    "valid": false,
    "count": 1,
    "note": "The reference inside a custom property value is checked too (--y is defined, --x is not)."
  }
]
```

## css/custom-property-name

- Axis: css
- Stop class: C
- Check stage: source

A custom property name is not kebab-case (or does not match the configured pattern).

### Level defaults

```json
{
  "relaxed": null,
  "standard": {
    "pattern": "kebab"
  },
  "strict": {
    "pattern": "kebab"
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "pattern": {
      "type": "string",
      "anyOf": [
        {
          "enum": [
            "kebab",
            "bem"
          ]
        },
        {
          "pattern": "^/.+/$"
        }
      ]
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Custom property declarations (`--x: ...`) and `@property --x` rules in every source CSS file. References (`var(--x)`) are not checked by this rule.
- **counting**: One diagnostic per definition occurrence.
- **normalization**: The part after the leading `--` is matched; names compare case-sensitively.
- **boundary**: `kebab` = `^[a-z][a-z0-9]*(-[a-z0-9]+)*$`, `bem` = `^[a-z][a-z0-9]*(-[a-z0-9]+)*(__[a-z0-9]+(-[a-z0-9]+)*)?(--[a-z0-9]+(-[a-z0-9]+)*)?$`; `/.../` is a JavaScript regular expression with the `u` flag that must match the whole name.
- **anchor**: The start of the property name (or the name in the `@property` prelude).
- **actual**: The full name with `--`.
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": ":root{--brand-color:1}",
    "valid": true,
    "note": "Name --brand-color."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ":root{--brandColor:1}",
    "valid": false,
    "count": 1,
    "note": "Name --brandColor."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ":root{--Brand:1}",
    "valid": false,
    "count": 1,
    "note": "Name --Brand."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ":root{--a_b:1}",
    "valid": false,
    "count": 1,
    "note": "Name --a_b."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ":root{--a--b:1}",
    "valid": false,
    "count": 1,
    "note": "Name --a--b."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ":root{--1a:1}",
    "valid": false,
    "count": 1,
    "note": "Name --1a."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@property --My-x{syntax:\"*\";inherits:false}",
    "valid": false,
    "count": 1,
    "note": "@property names are checked."
  },
  {
    "level": "strict",
    "options": {
      "pattern": "/^[a-z]+$/"
    },
    "file": "index.css",
    "input": ":root{--ab:1}",
    "valid": true,
    "note": "Regex is matched against the name without `--`."
  },
  {
    "level": "strict",
    "options": {
      "pattern": "/^[a-z]+$/"
    },
    "file": "index.css",
    "input": ":root{--a-b:1}",
    "valid": false,
    "count": 1,
    "note": "The regex does not match `a-b`."
  }
]
```

## css/custom-property-owner

- Axis: css
- Stop class: C
- Check stage: source

A custom property defined in a local CSS file does not start with the owner name derived from the file name (`--header-*` for header.css).

### Level defaults

```json
{
  "relaxed": null,
  "standard": null,
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: A local CSS file is every source CSS file that is not listed in `globalCss`; a global CSS file is one that is listed there. Custom property declarations and `@property --x` rules in local CSS files (layout, part, page and any other local CSS).
- **counting**: One diagnostic per definition occurrence.
- **normalization**: The owner X is the file name without its extension. The name after the leading `--` must equal X or start with `X-`. Comparison is case-sensitive.
- **boundary**: `--header` and `--header-bg` pass for header.css; `--headers` fails.
- **anchor**: The start of the property name.
- **actual**: The full name with `--`.
- **expected**: a name equal to or starting with `--<owner>-`
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "_parts/header.css",
    "input": ":root{--header-bg:var(--x)}",
    "valid": true,
    "note": "Starts with the owner name and a hyphen."
  },
  {
    "level": "strict",
    "file": "_parts/header.css",
    "input": ":root{--header:1}",
    "valid": true,
    "note": "Equal to the owner name."
  },
  {
    "level": "strict",
    "file": "_parts/header.css",
    "input": ":root{--headers:1}",
    "valid": false,
    "count": 1,
    "note": "`headers` is neither `header` nor `header-...`."
  },
  {
    "level": "strict",
    "file": "_parts/header.css",
    "input": ":root{--foo:1}",
    "valid": false,
    "count": 1,
    "note": "Wrong owner."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ":root{--index-x:1}",
    "valid": true,
    "note": "Page CSS is local CSS and its owner is `index`."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ":root{--x:1}",
    "valid": false,
    "count": 1,
    "note": "Page CSS must also use its owner name."
  },
  {
    "level": "strict",
    "file": "global.css",
    "input": ":root{--x:1}",
    "valid": true,
    "note": "Global CSS is exempt."
  }
]
```

## css/custom-property-unused

- Axis: css
- Stop class: C
- Check stage: site

A custom property is defined but never referenced anywhere in the site's CSS.

### Level defaults

```json
{
  "relaxed": null,
  "standard": {},
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Custom property names defined by declarations or `@property` rules in any source CSS file, against all `var()` references in any source CSS file.
- **counting**: One diagnostic per custom property name, at its first definition in file path code point order, then source order.
- **normalization**: Names are case-sensitive and compared with the leading `--`.
- **boundary**: A name is used when at least one `var(--name ...)` occurs anywhere (including inside fallbacks and inside other custom properties' values) other than inside a declaration of the same name.
- **anchor**: The start of the first definition's property name (or the `@property` prelude name).
- **actual**: The name with `--`.
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","References from scripts or `style` attributes are not seen. Files skipped because of a syntax error contribute neither definitions nor references."]

### Examples

```json
[
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "global.css",
        "g.css"
      ]
    },
    "file": "g.css",
    "input": ":root{--a:1px}",
    "valid": false,
    "count": 1,
    "note": "Defined and never referenced."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "global.css",
        "g.css"
      ]
    },
    "file": "index.css",
    "input": "a{margin:var(--a)}",
    "files": {
      "g.css": ":root{--a:1px}"
    },
    "valid": true,
    "note": "Referenced from another file."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "global.css",
        "g.css"
      ]
    },
    "file": "index.css",
    "input": "a{margin:var(--b,var(--a))}",
    "files": {
      "g.css": ":root{--a:1px;--b:2px}"
    },
    "valid": true,
    "note": "A reference inside a fallback counts."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "global.css",
        "g.css"
      ]
    },
    "file": "g.css",
    "input": ":root{--a:var(--a)}",
    "valid": false,
    "count": 1,
    "note": "A reference inside the property's own definition does not count."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "global.css",
        "g.css"
      ]
    },
    "file": "g.css",
    "input": ":root{--a:1px;--b:var(--a)}",
    "valid": false,
    "count": 1,
    "note": "--a is used by --b, but --b itself is unused, so only --b is reported."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@property --p{syntax:\"*\";inherits:false}",
    "valid": false,
    "count": 1,
    "note": "An @property definition counts as a definition."
  }
]
```

## css/data-uri-size

- Axis: css
- Stop class: C
- Check stage: source

A `data:` URI in `url()` is larger than the limit in bytes (the same limit as `html/data-uri-size`).

### Level defaults

```json
{
  "relaxed": {
    "maxBytes": 8192
  },
  "standard": {
    "maxBytes": 1024
  },
  "strict": {
    "maxBytes": 0
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "maxBytes": {
      "type": "integer",
      "minimum": 0
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: `url()` tokens whose URL starts with `data:` (ASCII case-insensitive) and string arguments of `image-set()` and `-webkit-image-set()` that do, in declarations of every source CSS file.
- **counting**: One diagnostic per data URI occurrence.
- **normalization**: The size is the UTF-8 byte length of the URI string as written, from the `d` of `data:` to the end of the URL, excluding the quotes and surrounding whitespace. CSS escapes are not resolved and the payload is not decoded.
- **boundary**: Violation when size > `maxBytes`; equal passes. With 0 every data URI violates.
- **anchor**: The start of the `url(` token (or of the string in `image-set()` or `-webkit-image-set()`).
- **actual**: The byte count as a number string.
- **expected**: `<= <maxBytes>`
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","`css/url-resource` accepts `data:` URLs; only this rule limits them."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "index.css",
    "input": ".a{background:url(data:text/plain,abc)}",
    "valid": true,
    "note": "19 bytes."
  },
  {
    "level": "standard",
    "options": {
      "maxBytes": 19
    },
    "file": "index.css",
    "input": ".a{background:url(data:text/plain,abc)}",
    "valid": true,
    "note": "Exactly 19 bytes with the limit 19."
  },
  {
    "level": "standard",
    "options": {
      "maxBytes": 18
    },
    "file": "index.css",
    "input": ".a{background:url(data:text/plain,abc)}",
    "valid": false,
    "count": 1,
    "note": "19 bytes exceeds 18."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{background:url(data:text/plain,abc)}",
    "valid": false,
    "count": 1,
    "note": "Strict allows 0 bytes, so every data URI violates."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{background:url(/img/a.png)}",
    "valid": true,
    "note": "Not a data URI."
  },
  {
    "level": "standard",
    "options": {
      "maxBytes": 19
    },
    "file": "index.css",
    "input": ".a{background:url(\"data:text/plain,abc\")}",
    "valid": true,
    "note": "Quotes are not counted."
  },
  {
    "level": "standard",
    "options": {
      "maxBytes": 18
    },
    "file": "index.css",
    "input": ".a{background-image:image-set(\"data:text/plain,abc\" 1x)}",
    "valid": false,
    "count": 1,
    "note": "A string inside image-set() is a URL."
  },
  {
    "level": "standard",
    "options": {
      "maxBytes": 18
    },
    "file": "index.css",
    "input": ".a{background-image:-webkit-image-set(\"data:text/plain,abc\" 1x)}",
    "valid": false,
    "count": 1,
    "note": "A string inside -webkit-image-set() is a URL too."
  },
  {
    "level": "standard",
    "options": {
      "maxBytes": 18
    },
    "file": "index.css",
    "input": ".a{background:url(\"data:text/plain,é\")}",
    "valid": true,
    "note": "U+00E9 is 2 bytes in UTF-8: 16 + 2 = 18 bytes, equal to the limit."
  },
  {
    "level": "standard",
    "options": {
      "maxBytes": 20
    },
    "file": "index.css",
    "input": ".a{background:url(\"data:text/plain,\\62 c\")}",
    "valid": false,
    "count": 1,
    "note": "The escape is not resolved: the 21 bytes as written are counted, not the 18 of the unescaped text."
  }
]
```

## css/element-selector-scope

- Axis: css
- Stop class: C
- Check stage: source

A local CSS rule uses an element as its subject: `*`, `html`, `body` and `:root` at every level; from standard on any unqualified type selector such as `p`.

### Level defaults

```json
{
  "relaxed": {},
  "standard": {},
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: A local CSS file is every source CSS file that is not listed in `globalCss`; a global CSS file is one that is listed there. Complex selectors of style rules in local CSS files.
- **counting**: One diagnostic per written complex selector whose subject (rightmost compound of any expansion) is an element subject. A written complex selector is one comma-separated item of a style rule's own selector list as it appears in the source. Rules that report per selector report once per written complex selector, and the metric of a written selector is the maximum over its expansions.
- **normalization**: Nesting expansion (textual): a nested rule's selector is expanded against every complex selector of its parent's expanded selector list. An explicit `&` is replaced by the parent complex selector; when `&` shares a compound with other simple selectors (`&.x`, `&:hover`) those simple selectors are appended to the parent's last compound; a relative selector without `&` (`p`, `> p`) is prefixed with `& ` (descendant) or with `&` and its leading combinator. Inside `@scope (<root>)` a leading `:scope` is replaced by each complex selector of the root list; the `to (<limit>)` list is ignored by every selector rule. The expansion yields one or more expanded complex selectors per written one. Type names and pseudo-class names compare case-insensitively.
- **boundary**: An element subject is a compound with no class selector, no ID selector and no attribute selector among its own top-level simple selectors (pseudo-classes and pseudo-elements do not qualify) and that contains: the universal selector `*`; the type selector `html` or `body`; or the pseudo-class `:root` (all levels); or, at standard and strict, any other type selector (custom element names included). A compound with no type selector, no `*` and no `:root` (for example `.a`, `:hover`, `&`) is never an element subject; an omitted universal selector is not detected.
- **anchor**: The start of the offending compound.
- **actual**: The compound text as written.
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","Subject: the rightmost compound selector of an expanded complex selector.","The set reported depends on the level: relaxed `*`, `html`, `body`, `:root`; standard and strict add every other unqualified type selector."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "index.css",
    "input": "*{margin:0}",
    "valid": false,
    "count": 1,
    "note": "* as the subject of a local rule."
  },
  {
    "level": "relaxed",
    "file": "index.css",
    "input": "html{margin:0}",
    "valid": false,
    "count": 1,
    "note": "html as the subject of a local rule."
  },
  {
    "level": "relaxed",
    "file": "index.css",
    "input": "body{margin:0}",
    "valid": false,
    "count": 1,
    "note": "body as the subject of a local rule."
  },
  {
    "level": "relaxed",
    "file": "index.css",
    "input": ":root{margin:0}",
    "valid": false,
    "count": 1,
    "note": ":root as the subject of a local rule."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "*{margin:0}",
    "valid": false,
    "count": 1,
    "note": "* as the subject of a local rule."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "html{margin:0}",
    "valid": false,
    "count": 1,
    "note": "html as the subject of a local rule."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "body{margin:0}",
    "valid": false,
    "count": 1,
    "note": "body as the subject of a local rule."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ":root{margin:0}",
    "valid": false,
    "count": 1,
    "note": ":root as the subject of a local rule."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "*{margin:0}",
    "valid": false,
    "count": 1,
    "note": "* as the subject of a local rule."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "html{margin:0}",
    "valid": false,
    "count": 1,
    "note": "html as the subject of a local rule."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "body{margin:0}",
    "valid": false,
    "count": 1,
    "note": "body as the subject of a local rule."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ":root{margin:0}",
    "valid": false,
    "count": 1,
    "note": ":root as the subject of a local rule."
  },
  {
    "level": "relaxed",
    "file": "index.css",
    "input": "p{margin:0}",
    "valid": true,
    "note": "Other type selectors are allowed at relaxed."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "p{margin:0}",
    "valid": false,
    "count": 1,
    "note": "Unqualified type selector."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".card p{margin:0}",
    "valid": false,
    "count": 1,
    "note": "The subject is `p`, qualified only by an ancestor."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".card{margin:0}",
    "valid": true,
    "note": "Class subject."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "body.dark{margin:0}",
    "valid": true,
    "note": "A class qualifies the compound."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a:hover{margin:0}",
    "valid": false,
    "count": 1,
    "note": "A pseudo-class does not qualify."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a[href]{margin:0}",
    "valid": true,
    "note": "An attribute selector qualifies."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "p,a{margin:0}",
    "valid": false,
    "count": 2,
    "note": "One diagnostic per written selector."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".card{p{margin:0}}",
    "valid": false,
    "count": 1,
    "note": "Nested `p` expands to `.card p`."
  },
  {
    "level": "standard",
    "file": "global.css",
    "input": "body{margin:0}p{margin:0}",
    "valid": true,
    "note": "Global CSS is exempt."
  }
]
```

## css/font-face

- Axis: css
- Stop class: C
- Check stage: source

An `@font-face` lacks `font-display` (standard), and at strict every source must be a woff2 file.

### Level defaults

```json
{
  "relaxed": null,
  "standard": {},
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Every `@font-face` at-rule in every source CSS file.
- **counting**: One diagnostic per `@font-face` without `font-display`; at strict also one per `url()` source that is not woff2.
- **normalization**: A `url()` source is woff2 when the URL's path (query and fragment removed, percent-decoded, lower-cased) ends with `.woff2`, or the URL is a `data:` URL whose media type is `font/woff2` or `application/font-woff2`; and, when a `format()` hint follows it, the hint (string or identifier, case-insensitive) is `woff2`. `local()` sources are not checked.
- **boundary**: `font-display` is satisfied by the presence of the descriptor with any value (an invalid value is reported by `css/invalid-value`). The file bytes are never read.
- **anchor**: For a missing `font-display` the start of the `@font-face` at-rule; for a source the start of its `url(`.
- **actual**: For a source, the URL as written.
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": "@font-face{font-family:x;src:url(/f.woff2)}",
    "valid": false,
    "count": 1,
    "note": "font-display is missing."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@font-face{font-family:x;src:url(/f.woff2);font-display:swap}",
    "valid": true,
    "note": "Present."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@font-face{font-family:x;src:url(/f.woff);font-display:swap}",
    "valid": true,
    "note": "Formats are not checked at standard."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@font-face{font-family:x;src:url(/f.woff);font-display:swap}",
    "valid": false,
    "count": 1,
    "note": "Not woff2."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@font-face{font-family:x;src:url(/f.woff2) format(\"woff2\"),url(/f.woff) format(\"woff\");font-display:swap}",
    "valid": false,
    "count": 1,
    "note": "The second source is not woff2."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@font-face{font-family:x;src:local(\"X\"),url(/f.woff2?v=1#a);font-display:swap}",
    "valid": true,
    "note": "local() has no file; the query and fragment are ignored."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@font-face{font-family:x;src:url(/f.woff2) format(\"woff\");font-display:swap}",
    "valid": false,
    "count": 1,
    "note": "The format hint contradicts the extension."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@font-face{font-family:x;src:url(data:font/woff2;base64,AAAA);font-display:swap}",
    "valid": true,
    "note": "A data URL with media type font/woff2 is accepted."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@font-face{font-family:x;src:url(/f.woff2)}",
    "valid": false,
    "count": 1,
    "note": "Missing font-display (the woff2 check passes)."
  }
]
```

## css/font-family

- Axis: css
- Stop class: C
- Check stage: source

A `font-family` list does not end with a generic family.

### Level defaults

```json
{
  "relaxed": null,
  "standard": {},
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: `font-family` declarations and `font` shorthand declarations in style rules (keyframe rules included), not the `font-family` descriptor of `@font-face` or `@font-palette-values`.
- **counting**: One diagnostic per declaration.
- **normalization**: The last comma-separated item is examined. It must be a single unquoted identifier equal, ASCII case-insensitively, to one of: serif, sans-serif, monospace, cursive, fantasy, system-ui, ui-serif, ui-sans-serif, ui-monospace, ui-rounded, math, emoji, fangsong.
- **boundary**: Not judged: a value that is only a CSS-wide keyword (`inherit`, `initial`, `unset`, `revert`, `revert-layer`); a last item that is a `var()`/`env()` call; a `font` shorthand that is a system font keyword (`menu`, `caption`, and so on).
- **anchor**: The start of the last item.
- **actual**: The last item as written.
- **expected**: a generic family name
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{font-family:Arial}",
    "valid": false,
    "count": 1,
    "note": "No generic family."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{font-family:Arial,sans-serif}",
    "valid": true,
    "note": "Ends with a generic family."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{font-family:Arial,\"serif\"}",
    "valid": false,
    "count": 1,
    "note": "A quoted string is a family name, not the generic keyword."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{font-family:system-ui}",
    "valid": true,
    "note": "system-ui is generic."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{font-family:Arial,var(--fallback)}",
    "valid": true,
    "note": "A var() as the last item cannot be resolved and is not judged."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{font-family:inherit}",
    "valid": true,
    "note": "CSS-wide keyword."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{font:12px/1 Arial}",
    "valid": false,
    "count": 1,
    "note": "The last family of the font shorthand."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{font:12px/1 Arial,serif}",
    "valid": true,
    "note": "Ends with serif."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@font-face{font-family:Foo;src:url(/f.woff2);font-display:swap}",
    "valid": true,
    "note": "The descriptor in @font-face is a single family name and is exempt."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{font-family:Arial,SANS-SERIF}",
    "valid": true,
    "note": "Case-insensitive."
  }
]
```

## css/invalid-value

- Axis: css
- Stop class: C
- Check stage: source

A declaration value does not match the value syntax of its property.

### Level defaults

```json
{
  "relaxed": {},
  "standard": {},
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Declarations of known properties in style rules and keyframe rules, and descriptors of at-rules known to the pinned css-tree (`@font-face`, `@page`, `@property`, `@counter-style`, ...).
- **counting**: One diagnostic per declaration.
- **normalization**: The value without `!important` is parsed and matched with the css-tree lexer of the pinned version against the syntax of the property (or descriptor). Property names compare case-insensitively.
- **boundary**: Not judged: custom properties; values containing `var()`, `env()`, `attr()` or other unresolved substitutions; CSS-wide keywords; properties and descriptors unknown to css-tree (those are `css/unknown-property`); declarations inside unknown at-rules.
- **anchor**: The start of the value (not the property name).
- **actual**: The value text without `!important`.
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","The pinned css-tree data decides; a value newer than that data is reported until the data is updated (switch the rule off with an approval for that line)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{width:10px}",
    "valid": true,
    "note": "Valid."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{margin:1x}",
    "valid": false,
    "count": 1,
    "note": "`1x` is not a length."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{color:notacolor}",
    "valid": false,
    "count": 1,
    "note": "Not a color."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{color:var(--x)}",
    "valid": true,
    "note": "A value with var() is not validated."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{--x:@@}",
    "valid": true,
    "note": "Custom property values are not validated."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{width:inherit}",
    "valid": true,
    "note": "CSS-wide keyword."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@font-face{font-family:x;src:url(/f.woff2);font-display:foo}",
    "valid": false,
    "count": 1,
    "note": "Descriptor values are validated."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{width:10px !important}",
    "valid": true,
    "note": "`!important` is ignored."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{foo:bar}",
    "valid": true,
    "note": "An unknown property is `css/unknown-property`'s case, not this rule's."
  }
]
```

## css/keyframes

- Axis: css
- Stop class: C
- Check stage: site

A `@keyframes` name is not kebab-case, is defined more than once in the site, or is not used by any animation.

### Level defaults

```json
{
  "relaxed": null,
  "standard": {},
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: `@keyframes` at-rules (unprefixed) at any depth in every source CSS file, and `animation` / `animation-name` declarations and custom property values in every source CSS file.
- **counting**: Three independent checks, each producing its own diagnostics: (1) one per definition whose name is not kebab-case; (2) one per definition after the first, in file path code point order then source order, among definitions with the same name anywhere in the site; (3) one per definition (including duplicates) whose name is never used.
- **normalization**: Names are case-sensitive; a string name (`@keyframes "x"`) is compared without quotes. Kebab = `^[a-z][a-z0-9]*(-[a-z0-9]+)*$`. A name is used when, in any source CSS file, an identifier or string token equal to the name appears in the value of an `animation` or `animation-name` declaration, or as an identifier token in the value of any custom property declaration.
- **boundary**: One definition and one use is a pass. Conditions and layers do not distinguish definitions.
- **anchor**: The start of the keyframes name; for duplicates locations are [the duplicate, the first definition].
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","Names set only from scripts are not seen."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": "@keyframes fade{from{opacity:0}to{opacity:1}}.a{animation:fade 1s}",
    "valid": true,
    "note": "Kebab name, defined once, used."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@keyframes Fade{from{opacity:0}to{opacity:1}}.a{animation:Fade 1s}",
    "valid": false,
    "count": 1,
    "note": "Name is not kebab-case."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@keyframes fade{from{opacity:0}to{opacity:1}}",
    "valid": false,
    "count": 1,
    "note": "Never used."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@keyframes fade{from{opacity:0}to{opacity:1}}.a{animation-name:x,fade}",
    "valid": true,
    "note": "Used in an animation-name list."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@keyframes fade{from{opacity:0}to{opacity:1}}:root{--spin:fade 1s}.a{animation:var(--spin)}",
    "valid": true,
    "note": "A name token in a custom property value counts as a use."
  },
  {
    "level": "standard",
    "file": "b.css",
    "input": "@keyframes fade{from{opacity:0}to{opacity:1}}",
    "files": {
      "a.css": "@keyframes fade{from{opacity:0}to{opacity:1}}"
    },
    "valid": false,
    "count": 3,
    "note": "Two unused definitions plus one duplicate."
  },
  {
    "level": "standard",
    "file": "b.css",
    "input": "@keyframes fade{from{opacity:0}to{opacity:1}}.b{animation:fade 1s}",
    "files": {
      "a.css": "@keyframes fade{from{opacity:0}to{opacity:1}}.a{animation:fade 1s}"
    },
    "valid": false,
    "count": 1,
    "note": "The duplicate definition is reported (the second in file path order); both are used."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@keyframes fade{from{opacity:0}to{opacity:1}}@media (min-width:48rem){@keyframes fade{from{opacity:0}to{opacity:1}}}.a{animation:fade 1s}",
    "valid": false,
    "count": 1,
    "note": "A second definition in a condition is still a duplicate."
  }
]
```

## css/layer-required

- Axis: css
- Stop class: C
- Check stage: site

The first global CSS declares the `@layer` order, and every style rule belongs to a named layer from that list.

### Level defaults

```json
{
  "relaxed": null,
  "standard": null,
  "strict": {
    "order": [
      "reset",
      "base",
      "layout",
      "components",
      "page"
    ]
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "order": {
      "type": "array",
      "items": {
        "type": "string",
        "pattern": "^[a-z0-9]+(-[a-z0-9]+)*$"
      },
      "uniqueItems": true,
      "minItems": 1
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: The first file of `globalCss`, and all top-level style rules of every source CSS file (a top-level style rule is one not nested in another style rule; group at-rules `@media`, `@supports`, `@container`, `@scope`, `@starting-style` are transparent).
- **counting**: (1) One diagnostic when the first `globalCss` file does not begin with the order declaration. (2) One diagnostic per top-level style rule that is not in a valid layer. Nested style rules are covered by their top-level ancestor and are not reported. If `globalCss` is empty and the site has at least one source CSS file, one diagnostic without locations reports the missing declaration.
- **normalization**: Comments are ignored. Layer names are case-sensitive.
- **boundary**: The order declaration: the first statement of the file, ignoring comments and an optional leading `@charset`, is a block-less `@layer a, b, ...;` whose names are exactly the `order` entries in the same order (no dotted names, no extras). A top-level style rule is in a valid layer when it has an `@layer <name> { }` block ancestor and the first segment of the outermost such ancestor's name (`components.card` has first segment `components`) is in `order`. Anonymous `@layer { }`, unlisted names and no `@layer` ancestor all violate. Not required to be in a layer: `@font-face`, `@keyframes`, `@property`, `@page`, `@counter-style`, `@font-feature-values`, `@namespace`, `@charset`, and block-less `@layer` statements; extra block-less `@layer` statements elsewhere are allowed when their names are in `order`.
- **anchor**: For (1) the start of the file's first statement (1:1 when the file is empty); for (2) the start of the rule.
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","`order` entries match the name grammar `^[a-z0-9]+(-[a-z0-9]+)*$` (no dots), are unique, and there is at least one."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "index.css",
    "input": "@layer page{.a{color:red}}",
    "files": {
      "global.css": "@layer reset, base, layout, components, page;@layer base{body{margin:0}}"
    },
    "valid": true,
    "note": "A top-level rule in a listed layer."
  },
  {
    "level": "strict",
    "file": "global.css",
    "input": "@layer base{body{margin:0}}",
    "valid": false,
    "count": 1,
    "note": "The first global CSS does not start with the order declaration."
  },
  {
    "level": "strict",
    "file": "global.css",
    "input": "@layer base, reset, layout, components, page;",
    "valid": false,
    "count": 1,
    "note": "The list differs from `order`."
  },
  {
    "level": "strict",
    "file": "global.css",
    "input": "@charset \"utf-8\";@layer reset, base, layout, components, page;@font-face{font-family:x;src:url(/f.woff2);font-display:swap}",
    "valid": true,
    "note": "@charset may precede the declaration; @font-face needs no layer."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{color:red}",
    "files": {
      "global.css": "@layer reset, base, layout, components, page;"
    },
    "valid": false,
    "count": 1,
    "note": "A style rule outside any layer."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@layer{.a{color:red}}",
    "files": {
      "global.css": "@layer reset, base, layout, components, page;"
    },
    "valid": false,
    "count": 1,
    "note": "An anonymous layer is not a named layer."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@layer other{.a{color:red}}",
    "files": {
      "global.css": "@layer reset, base, layout, components, page;"
    },
    "valid": false,
    "count": 1,
    "note": "`other` is not in `order`."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@layer components.card{.a{color:red}}",
    "files": {
      "global.css": "@layer reset, base, layout, components, page;"
    },
    "valid": true,
    "note": "The first segment of a dotted name is checked."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@media (min-width:48rem){.a{color:red}}",
    "files": {
      "global.css": "@layer reset, base, layout, components, page;"
    },
    "valid": false,
    "count": 1,
    "note": "A rule inside @media but outside a layer."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@layer page{.a{.b{color:red}}}",
    "files": {
      "global.css": "@layer reset, base, layout, components, page;"
    },
    "valid": true,
    "note": "Nested rules are covered by their top-level rule."
  },
  {
    "level": "strict",
    "config": {
      "globalCss": []
    },
    "file": "index.css",
    "input": "@layer page{.a{color:red}}",
    "files": {
      "global.css": null
    },
    "valid": false,
    "count": 1,
    "note": "No CSS file is listed in globalCss while a source CSS file exists: one diagnostic without locations."
  },
  {
    "level": "strict",
    "options": {
      "order": [
        "a",
        "b"
      ]
    },
    "file": "global.css",
    "input": "@layer a, b;@layer a{.x{color:red}}@layer b{.y{color:red}}",
    "valid": true,
    "note": "A custom order."
  }
]
```

## css/line-height-unitless

- Axis: css
- Stop class: C
- Check stage: source

A `line-height` value has a length unit (a unitless number or a percentage is fine).

### Level defaults

```json
{
  "relaxed": null,
  "standard": {},
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: `line-height` declarations and the line-height component of `font` shorthands (the token after `/`) in style rules.
- **counting**: One diagnostic per declaration.
- **normalization**: A length unit is one of (ASCII case-insensitive): em, rem, ex, rex, cap, rcap, ch, rch, ic, ric, lh, rlh, vw, vh, vi, vb, vmin, vmax, svw, svh, svi, svb, svmin, svmax, lvw, lvh, lvi, lvb, lvmin, lvmax, dvw, dvh, dvi, dvb, dvmin, dvmax, cqw, cqh, cqi, cqb, cqmin, cqmax, px, cm, mm, Q, in, pt, pc. The whole value, including tokens inside math functions and `var()` fallbacks, is scanned.
- **boundary**: `%`, bare numbers, `normal`, keywords and `var()` without a length-unit token are accepted.
- **anchor**: The start of the first offending dimension token.
- **actual**: The declaration value.
- **expected**: a unitless number
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{line-height:1.5}",
    "valid": true,
    "note": "line-height: 1.5."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{line-height:24px}",
    "valid": false,
    "count": 1,
    "note": "line-height: 24px."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{line-height:150%}",
    "valid": true,
    "note": "line-height: 150%."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{line-height:1.5em}",
    "valid": false,
    "count": 1,
    "note": "line-height: 1.5em."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{line-height:normal}",
    "valid": true,
    "note": "line-height: normal."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{line-height:var(--lh)}",
    "valid": true,
    "note": "line-height: var(--lh)."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{line-height:0}",
    "valid": true,
    "note": "line-height: 0."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{line-height:calc(1em + 2px)}",
    "valid": false,
    "count": 1,
    "note": "line-height: calc(1em + 2px)."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{font:12px/20px serif}",
    "valid": false,
    "count": 1,
    "note": "The line-height component of the font shorthand."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{font:12px/1.5 serif}",
    "valid": true,
    "note": "Unitless line-height in the shorthand."
  }
]
```

## css/lowercase

- Axis: css
- Stop class: C
- Check stage: source

Upper case in a property name, a unit, or a hex color.

### Level defaults

```json
{
  "relaxed": null,
  "standard": {},
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Property names of declarations (custom properties `--*` excluded), units of dimension tokens, and hex color tokens, in declarations and descriptors of every source CSS file, including values of custom properties.
- **counting**: One diagnostic per property name, per dimension token and per hex token.
- **normalization**: A property name or hex token violates when it contains an ASCII upper-case letter. A unit violates when it differs from its lower-case form, except the canonical spellings `Q`, `Hz` and `kHz`. Exponent letters of numbers (`1E3`) are not units.
- **boundary**: Selectors, at-rule names, function names and keyword values are not covered.
- **anchor**: The start of the offending token.
- **actual**: The token as written.
- **expected**: The lower-case (or canonical) spelling.
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": "A{COLOR:red}",
    "valid": false,
    "count": 1,
    "note": "The property name is upper case; selectors are not covered."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{width:10PX}",
    "valid": false,
    "count": 1,
    "note": "Upper-case unit."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{color:#FFF}",
    "valid": false,
    "count": 1,
    "note": "Upper-case hex digits."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{color:#fff;width:10px}",
    "valid": true,
    "note": "All lower case."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{--Foo:1}",
    "valid": true,
    "note": "Custom property names are not covered by this rule."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{width:1Q;color:RED}",
    "valid": true,
    "note": "`Q` is the canonical unit and keyword values are not covered."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{WIDTH:10PX;color:#ABC}",
    "valid": false,
    "count": 3,
    "note": "Property, unit and hex digits are each reported."
  }
]
```

## css/max-declarations

- Axis: css
- Stop class: C
- Check stage: source

A block has more declarations than the limit.

### Level defaults

```json
{
  "relaxed": {
    "max": 40
  },
  "standard": {
    "max": 24
  },
  "strict": {
    "max": 16
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "max": {
      "type": "integer",
      "minimum": 0
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Every block that directly holds declarations: style rules, keyframe rules, nested group at-rules that contain declarations, `@font-face`, `@page`, `@property`, `@counter-style`, `@font-palette-values`, `@position-try`.
- **counting**: Declarations that are direct children of the block, each occurrence counted (custom properties, repeated properties and `!important` ones included). Declarations in nested rules and nested at-rules are counted in those blocks.
- **boundary**: Violation when the count is greater than `max`; equal passes.
- **anchor**: The start of the rule or at-rule that owns the block.
- **actual**: The count.
- **expected**: `<= <max>`
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it."]

### Examples

```json
[
  {
    "level": "standard",
    "options": {
      "max": 3
    },
    "file": "index.css",
    "input": ".a{margin:0;padding:0;color:red}",
    "valid": true,
    "note": "3 declarations with max 3."
  },
  {
    "level": "standard",
    "options": {
      "max": 3
    },
    "file": "index.css",
    "input": ".a{margin:0;padding:0;color:red;top:0}",
    "valid": false,
    "count": 1,
    "note": "4 declarations."
  },
  {
    "level": "standard",
    "options": {
      "max": 3
    },
    "file": "index.css",
    "input": ".a{margin:0;padding:0;.b{color:red;top:0}}",
    "valid": true,
    "note": "Nested rule declarations are counted in their own block."
  },
  {
    "level": "standard",
    "options": {
      "max": 3
    },
    "file": "index.css",
    "input": ".a{--x:1;--y:2;--z:3;margin:0}",
    "valid": false,
    "count": 1,
    "note": "Custom properties count."
  },
  {
    "level": "standard",
    "options": {
      "max": 3
    },
    "file": "index.css",
    "input": ".a{color:red;color:blue;margin:0;top:0}",
    "valid": false,
    "count": 1,
    "note": "Repeated declarations count each time."
  },
  {
    "level": "standard",
    "options": {
      "max": 3
    },
    "file": "index.css",
    "input": "@font-face{font-family:x;src:url(/f.woff2);font-display:swap;font-weight:400}",
    "valid": false,
    "count": 1,
    "note": "@font-face blocks are counted."
  },
  {
    "level": "relaxed",
    "file": "index.css",
    "input": ".a{color:red}",
    "valid": true,
    "note": "Defaults 40, 24 and 16 apply when no option is set."
  }
]
```

## css/max-nesting-depth

- Axis: css
- Stop class: C
- Check stage: source

A style rule is nested deeper than the limit (group at-rules are not counted).

### Level defaults

```json
{
  "relaxed": {
    "max": 3
  },
  "standard": {
    "max": 2
  },
  "strict": {
    "max": 1
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "max": {
      "type": "integer",
      "minimum": 0
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Style rules. A style rule is a postcss Rule that is not a keyframe selector (the rules inside `@keyframes`, `@-webkit-keyframes` and other prefixed keyframes at-rules are keyframe rules, not style rules). Style rules may be nested in other style rules or in group at-rules (`@media`, `@supports`, `@container`, `@layer`, `@scope`, `@starting-style`).
- **counting**: The depth of a style rule is the number of style rule ancestors in the source (before any expansion); a top-level style rule has depth 0. Group at-rules in between (`@media`, `@supports`, `@container`, `@layer`, `@scope`, `@starting-style`) are transparent. One diagnostic per style rule whose depth is greater than `max`.
- **boundary**: Violation when depth > `max`; equal passes.
- **anchor**: The start of the rule (its selector).
- **actual**: The depth.
- **expected**: `<= <max>`
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{.b{.c{color:red}}}",
    "valid": true,
    "note": "Depth of `.c` is 2; the top-level rule is depth 0."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{.b{.c{.d{color:red}}}}",
    "valid": false,
    "count": 1,
    "note": "Depth 3."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{.b{.c{.d{.e{color:red}}}}}",
    "valid": false,
    "count": 2,
    "note": "Each rule deeper than 2 is reported."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@media (min-width:48rem){.a{.b{color:red}}}",
    "valid": true,
    "note": "At-rules are not counted."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{@media (min-width:48rem){.b{.c{.d{color:red}}}}}",
    "valid": false,
    "count": 1,
    "note": "`.b` depth 1, `.c` 2, `.d` 3; the @media between is not counted."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{.b{color:red}}",
    "valid": true,
    "note": "Depth 1 with max 1."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{.b{.c{color:red}}}",
    "valid": false,
    "count": 1,
    "note": "Depth 2."
  },
  {
    "level": "relaxed",
    "file": "index.css",
    "input": ".a{.b{.c{.d{color:red}}}}",
    "valid": true,
    "note": "Depth 3 with max 3."
  }
]
```

## css/media-breakpoints

- Axis: css
- Stop class: C
- Check stage: source

A width value in an `@media` condition is not one of the allowed breakpoints.

### Level defaults

```json
{
  "relaxed": null,
  "standard": null,
  "strict": {
    "allow": [
      "30rem",
      "48rem",
      "64rem"
    ]
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "allow": {
      "type": "array",
      "items": {
        "type": "string",
        "pattern": "^[0-9]+(\\.[0-9]+)?[a-z]+$"
      }
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: The width features `width`, `min-width` and `max-width`, in the `:` form and in range form (`width >= X`, `X <= width <= Y`), in the conditions of `@media`.
- **counting**: One diagnostic per width value.
- **normalization**: The value is lower-cased, a leading `+` is removed, the number is written in canonical decimal form (`.5` -> `0.5`, `48.0` -> `48`) and the unit is kept; no unit conversion is done (`768px` is not `48rem`). `allow` entries are normalized the same way.
- **boundary**: Violation when the normalized value is not equal to an `allow` entry. A value that is not a literal dimension (`calc()`, unitless `0`) never equals an entry and violates.
- **anchor**: The start of the value token.
- **actual**: The normalized value.
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","Height, aspect-ratio and other features are not checked; `@container` conditions are not checked."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "index.css",
    "input": "@media (min-width:48rem){.a{color:red}}",
    "valid": true,
    "note": "In the list."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@media (min-width:768px){.a{color:red}}",
    "valid": false,
    "count": 1,
    "note": "px is not converted to rem."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@media (min-width:48.0rem){.a{color:red}}",
    "valid": true,
    "note": "Numbers are normalized before comparing."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@media (width >= 48rem){.a{color:red}}",
    "valid": true,
    "note": "Range syntax is read too."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@media (30rem <= width <= 50rem){.a{color:red}}",
    "valid": false,
    "count": 1,
    "note": "The second bound is not in the list."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@media (min-height:50rem){.a{color:red}}",
    "valid": true,
    "note": "Only width features are checked."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@media (min-width:48rem) and (max-width:64rem){.a{color:red}}",
    "valid": true,
    "note": "Both values are in the list."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@media (min-width:0){.a{color:red}}",
    "valid": false,
    "count": 1,
    "note": "`0` is not in the default list."
  },
  {
    "level": "strict",
    "options": {
      "allow": [
        "40rem"
      ]
    },
    "file": "index.css",
    "input": "@media (min-width:40rem){.a{color:red}}",
    "valid": true,
    "note": "Allowed by option."
  }
]
```

## css/media-feature-range

- Axis: css
- Stop class: C
- Check stage: source

A media or container condition uses the `min-`/`max-` prefix form instead of range syntax.

### Level defaults

```json
{
  "relaxed": null,
  "standard": null,
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Parenthesized features in the prelude of `@media` and `@container` of the form `(min-F: v)` or `(max-F: v)` where F is one of: width, height, aspect-ratio, resolution, color, color-index, monochrome, device-width, device-height, device-aspect-ratio.
- **counting**: One diagnostic per such feature.
- **normalization**: Feature names compare ASCII case-insensitively.
- **boundary**: `(width: v)` without a prefix, range syntax and other features are not reported.
- **anchor**: The start of the feature name.
- **actual**: The feature name, lower-cased, for example "min-width".
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "index.css",
    "input": "@media (min-width:48rem){.a{color:red}}",
    "valid": false,
    "count": 1,
    "note": "Prefixed form."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@media (width >= 48rem){.a{color:red}}",
    "valid": true,
    "note": "Range syntax."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@media (max-width:30rem) and (min-resolution:2dppx){.a{color:red}}",
    "valid": false,
    "count": 2,
    "note": "Two prefixed features."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@container (min-width:20rem){.a{color:red}}",
    "valid": false,
    "count": 1,
    "note": "Container conditions are checked too."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@media (width:48rem){.a{color:red}}",
    "valid": true,
    "note": "A plain equality feature is not a min/max form."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@media (prefers-color-scheme:dark){.a{color:red}}",
    "valid": true,
    "note": "Not a range feature."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@media (MIN-WIDTH:48rem){.a{color:red}}",
    "valid": false,
    "count": 1,
    "note": "Case-insensitive."
  }
]
```

## css/no-duplicate-property

- Axis: css
- Stop class: C
- Check stage: source

The same property is declared twice in one block; with `allowFallback`, an adjacent declaration with a different value is allowed as a fallback.

### Level defaults

```json
{
  "relaxed": {
    "allowFallback": true
  },
  "standard": {
    "allowFallback": true
  },
  "strict": {
    "allowFallback": false
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "allowFallback": {
      "type": "boolean"
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Declarations in a single declaration list (one rule, or one at-rule block such as `@font-face`). Declarations in nested rules or nested at-rules are different lists.
- **counting**: One diagnostic per declaration that repeats a property already declared earlier in the same list and is not an allowed fallback.
- **normalization**: Property names compare ASCII case-insensitively (custom property names case-sensitively). Values compare after collapsing whitespace and ASCII case-folding; `!important` is part of the value. Comments are ignored for adjacency.
- **boundary**: With `allowFallback: true` a repeat is allowed when it directly follows the previous declaration of the same property (no declaration of another property between them) and the values differ. Equal values and non-adjacent repeats always violate. Shorthand/longhand pairs are not compared here.
- **anchor**: The start of the repeating declaration; locations are [the repeat, the first declaration of that property in the list].
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "index.css",
    "input": ".a{color:red;color:blue}",
    "valid": true,
    "note": "Adjacent fallback with a different value."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{color:red;color:blue}",
    "valid": true,
    "note": "Adjacent fallback with a different value."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{color:red;color:blue}",
    "valid": false,
    "count": 1,
    "note": "Fallbacks are not allowed at strict."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{display:-webkit-box;display:flex}",
    "valid": true,
    "note": "Adjacent fallback."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{color:red;margin:0;color:blue}",
    "valid": false,
    "count": 1,
    "note": "Not adjacent."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{color:red;color:red}",
    "valid": false,
    "count": 1,
    "note": "Same value is never a fallback."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{color:red;color:blue !important}",
    "valid": true,
    "note": "The importance flag is part of the value."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{COLOR:red;color:blue}",
    "valid": true,
    "note": "Names are compared case-insensitively; values differ."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{--x:1;--x:2}",
    "valid": true,
    "note": "Custom properties follow the same rule; adjacent and different."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{--x:1;--X:1}",
    "valid": true,
    "note": "Custom property names are case-sensitive, so these are different properties."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{color:red;.b{color:blue}}",
    "valid": true,
    "note": "Different blocks."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{color:red;color:blue;color:red}",
    "valid": true,
    "note": "Every adjacent pair differs."
  },
  {
    "level": "standard",
    "options": {
      "allowFallback": false
    },
    "file": "index.css",
    "input": ".a{color:red;color:blue}",
    "valid": false,
    "count": 1,
    "note": "Option allowFallback false."
  }
]
```

## css/no-duplicate-selector

- Axis: css
- Stop class: C
- Check stage: source

The same selector appears in more than one rule of one file (in the same at-rule context).

### Level defaults

```json
{
  "relaxed": null,
  "standard": {},
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Written complex selectors of style rules (not keyframe rules) in each CSS file, compared within that file only.
- **counting**: Occurrences are ordered by source position. Each written complex selector whose key was already seen earlier in the file produces one diagnostic. A written complex selector is one comma-separated item of a style rule's own selector list as it appears in the source. Rules that report per selector report once per written complex selector, and the metric of a written selector is the maximum over its expansions.
- **normalization**: Nesting expansion (textual): a nested rule's selector is expanded against every complex selector of its parent's expanded selector list. An explicit `&` is replaced by the parent complex selector; when `&` shares a compound with other simple selectors (`&.x`, `&:hover`) those simple selectors are appended to the parent's last compound; a relative selector without `&` (`p`, `> p`) is prefixed with `& ` (descendant) or with `&` and its leading combinator. Inside `@scope (<root>)` a leading `:scope` is replaced by each complex selector of the root list; the `to (<limit>)` list is ignored by every selector rule. The expansion yields one or more expanded complex selectors per written one. Key = (context, normalized expanded selector). Context = the chain of enclosing at-rules, outermost first, each as lower-cased name plus its prelude with whitespace collapsed and no space inside parentheses; this includes `@layer` names, `@media` and `@supports` conditions and `@scope` preludes. Selector normalization: whitespace runs become one space; combinators `>`, `+`, `~` get one space on each side; type selectors, pseudo-class names, pseudo-element names and attribute names are lower-cased; attribute values are written in double quotes; class and ID names are case-sensitive; `*.a` and `.a` are different.
- **boundary**: Two selectors in different files, in different contexts, or in different lists that differ in any normalized complex selector are not duplicates. A list is not compared as a whole: each complex selector has its own key.
- **anchor**: The start of the repeated complex selector; locations are [the repeat, the first occurrence].
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","A style rule is a postcss Rule that is not a keyframe selector (the rules inside `@keyframes`, `@-webkit-keyframes` and other prefixed keyframes at-rules are keyframe rules, not style rules). Style rules may be nested in other style rules or in group at-rules (`@media`, `@supports`, `@container`, `@layer`, `@scope`, `@starting-style`)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{color:red}.a{margin:0}",
    "valid": false,
    "count": 1,
    "note": "Same selector twice."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{color:red}@media (min-width:48rem){.a{margin:0}}",
    "valid": true,
    "note": "A different condition context."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@media (min-width:48rem){.a{color:red}}@media (min-width:48rem){.a{margin:0}}",
    "valid": false,
    "count": 1,
    "note": "The same context twice."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{color:red}.a,.b{margin:0}",
    "valid": false,
    "count": 1,
    "note": "The complex selector `.a` appears again inside a list."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a>b{color:red}a  >  b{margin:0}",
    "valid": false,
    "count": 1,
    "note": "Whitespace around combinators is normalized."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{.b{color:red}}.a .b{margin:0}",
    "valid": false,
    "count": 1,
    "note": "A nested rule is compared by its expanded selector."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@layer base{.a{color:red}}@layer page{.a{margin:0}}",
    "valid": true,
    "note": "Different layers are different contexts."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{color:red}",
    "files": {
      "other.css": ".a{margin:0}"
    },
    "valid": true,
    "note": "The same selector in another CSS file is not a duplicate; each file is checked alone."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a, a{color:red}",
    "valid": false,
    "count": 1,
    "note": "A repeated selector inside one list."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a[type=text]{color:red}a[type=\"text\"]{margin:0}",
    "valid": false,
    "count": 1,
    "note": "Attribute value quotes are normalized."
  }
]
```

## css/no-empty-rule

- Axis: css
- Stop class: C
- Check stage: source

An empty rule or an empty at-rule block.

### Level defaults

```json
{
  "relaxed": {},
  "standard": {},
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Style rules, keyframe rules, and at-rules that have a `{}` block (including `@layer name {}`) in every source CSS file.
- **counting**: One diagnostic per empty node, checked in a single pass over the source without removing other nodes first.
- **boundary**: A block is empty when it has no child other than comments and whitespace. A block that contains an empty rule is not itself empty. Block-less statement at-rules (`@layer a, b;`, `@charset`, `@namespace`, `@import`) are never empty rules.
- **anchor**: The start of the rule or at-rule.
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{}",
    "valid": false,
    "count": 1,
    "note": "Empty style rule."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{/* c */}",
    "valid": false,
    "count": 1,
    "note": "Only a comment."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@media (min-width:48rem){}",
    "valid": false,
    "count": 1,
    "note": "Empty at-rule block."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@layer a,b;",
    "valid": true,
    "note": "A block-less statement is not an empty rule."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@layer a{}",
    "valid": false,
    "count": 1,
    "note": "An empty layer block."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{.b{}}",
    "valid": false,
    "count": 1,
    "note": "Only the inner rule is empty; the outer one has a child."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@font-face{}",
    "valid": false,
    "count": 1,
    "note": "Empty @font-face."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{color:red}",
    "valid": true,
    "note": "Has a declaration."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{--x:;}",
    "valid": true,
    "note": "An empty custom property value is still a declaration."
  }
]
```

## css/no-float

- Axis: css
- Stop class: C
- Check stage: source

A `float` declaration other than `none` (float-based layout).

### Level defaults

```json
{
  "relaxed": null,
  "standard": null,
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: `float` declarations in style rules and keyframe rules of every source CSS file.
- **counting**: One diagnostic per declaration.
- **normalization**: Keywords compare ASCII case-insensitively; `!important` is ignored.
- **boundary**: Allowed values: `none`, `initial`, `unset`, `revert`. Every other value (`left`, `right`, `inline-start`, `inline-end`, `inherit`, `revert-layer`, `var()`, anything else) violates.
- **anchor**: The start of the declaration.
- **actual**: The value.
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{float:left}",
    "valid": false,
    "count": 1,
    "note": "float: left."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{float:right}",
    "valid": false,
    "count": 1,
    "note": "float: right."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{float:none}",
    "valid": true,
    "note": "float: none."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{float:inherit}",
    "valid": false,
    "count": 1,
    "note": "float: inherit."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{float:inline-start}",
    "valid": false,
    "count": 1,
    "note": "float: inline-start."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{float:initial}",
    "valid": true,
    "note": "float: initial."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{float:unset}",
    "valid": true,
    "note": "float: unset."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{float:var(--f)}",
    "valid": false,
    "count": 1,
    "note": "float: var(--f)."
  }
]
```

## css/no-hacks

- Axis: css
- Stop class: C
- Check stage: source

Browser-specific CSS hacks.

### Level defaults

```json
{
  "relaxed": {},
  "standard": {},
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Declarations, selectors and at-rule preludes of every source CSS file. Closed list: (1) a declaration whose property name is immediately preceded in the source by `*`, `_`, `+`, `#` or `.` (the parser records such a prefix in the declaration's `raws.before` and leaves it out of the property name), for example `*zoom: 1` and `_height: 1px`; (2) a value whose raw text, after removing `!important`, ends with `\9`, `\0`, `\9\0` or `\0\9`, or contains `\0/`; (3) a value flag `!` followed by an identifier other than `important` (such as `!ie`); (4) a value containing `progid:` (case-insensitive) and the property `-ms-filter`; (5) the selectors `* html ...` and `*+html ...` (universal selector as the ancestor or previous sibling of `html`); (6) a comment inside a selector or inside an at-rule prelude; (7) `\0` or `\9` escapes in an `@media` prelude.
- **counting**: One diagnostic per hack occurrence.
- **normalization**: Case-insensitive for keywords and property names.
- **anchor**: The start of the hack token (property name, value, selector or prelude).
- **actual**: The hack text.
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","Vendor-specific media queries such as `-ms-high-contrast` are handled by `css/no-vendor-prefix`."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{*zoom:1}",
    "valid": false,
    "count": 1,
    "note": "Star property hack."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{_height:1px}",
    "valid": false,
    "count": 1,
    "note": "Underscore property hack."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{color:red\\9}",
    "valid": false,
    "count": 1,
    "note": "`\\9` value hack."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{color:red\\0}",
    "valid": false,
    "count": 1,
    "note": "`\\0` value hack."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{color:red !ie}",
    "valid": false,
    "count": 1,
    "note": "`!ie` flag."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{filter:progid:DXImageTransform.Microsoft.gradient(startColorstr='#000000')}",
    "valid": false,
    "count": 1,
    "note": "IE filter."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "* html .a{color:red}",
    "valid": false,
    "count": 1,
    "note": "Star-html selector hack."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "*+html .a{color:red}",
    "valid": false,
    "count": 1,
    "note": "Star-plus-html selector hack."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "html>/**/body .a{color:red}",
    "valid": false,
    "count": 1,
    "note": "A comment inside a selector."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@media \\0screen{.a{color:red}}",
    "valid": false,
    "count": 1,
    "note": "Escape hack in a media prelude."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{color:red !important}",
    "valid": true,
    "note": "`!important` is not a hack."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{color:red}/* note */",
    "valid": true,
    "note": "Comments outside selectors are fine."
  }
]
```

## css/no-id-selector

- Axis: css
- Stop class: C
- Check stage: source

An ID selector (`#id`).

### Level defaults

```json
{
  "relaxed": null,
  "standard": {},
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: ID selectors anywhere in selectors (including functional pseudo-class arguments, `@scope` preludes and nested selectors) of every source CSS file.
- **counting**: One diagnostic per ID selector occurrence.
- **anchor**: The start of the `#`.
- **actual**: The selector text, for example "#a".
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": "#a{color:red}",
    "valid": false,
    "count": 1,
    "note": "ID selector."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a[id=x]{color:red}",
    "valid": true,
    "note": "An attribute selector is not an ID selector."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a:not(#b){color:red}",
    "valid": false,
    "count": 1,
    "note": "Inside a functional pseudo-class."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{color:#fff}",
    "valid": true,
    "note": "Hex color."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "#a #b{color:red}",
    "valid": false,
    "count": 2,
    "note": "Each ID selector is reported."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "#a{color:red}",
    "valid": false,
    "count": 1,
    "note": "Strict too."
  }
]
```

## css/no-import

- Axis: css
- Stop class: L
- Check stage: source

`@import` is forbidden in every source CSS file.

### Level defaults

```json
{
  "relaxed": {},
  "standard": {},
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Every `@import` at-rule at any position of every source CSS file.
- **counting**: One diagnostic per at-rule.
- **normalization**: At-rule names compare ASCII case-insensitively.
- **anchor**: The start of the at-rule.
- **actual**: "@import"
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","The rule cannot be turned off or approved. Stylesheets are linked automatically in a fixed order."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": "@import \"a.css\";",
    "valid": false,
    "count": 1,
    "note": "String form."
  },
  {
    "level": "relaxed",
    "file": "index.css",
    "input": "@import url(/a.css) layer(base);",
    "valid": false,
    "count": 1,
    "note": "url() form with a layer."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@IMPORT \"a.css\";",
    "valid": false,
    "count": 1,
    "note": "Case-insensitive."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{color:red}",
    "valid": true,
    "note": "No import."
  }
]
```

## css/no-important

- Axis: css
- Stop class: C
- Check stage: source

More `!important` declarations in one file than the limit.

### Level defaults

```json
{
  "relaxed": {
    "max": 5
  },
  "standard": {
    "max": 0
  },
  "strict": {
    "max": 0
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "max": {
      "type": "integer",
      "minimum": 0
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Declarations with the important flag in every source CSS file, at any depth (including keyframe rules and custom property declarations).
- **counting**: Declarations are counted per file in source order. When the file total exceeds `max`, one diagnostic is reported for each declaration after the first `max` of them.
- **normalization**: The flag `!important` is detected by the parser: spaces after the bang and any letter case are accepted; text inside comments or strings is not.
- **boundary**: Total <= `max` passes. A disabled or approved occurrence is still part of the total.
- **anchor**: The start of the declaration.
- **actual**: The total number in the file as a number string.
- **expected**: `<= <max>`
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "index.css",
    "input": ".a{color:red !important}",
    "valid": true,
    "note": "One use with max 5."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{color:red !important}",
    "valid": false,
    "count": 1,
    "note": "Standard allows none."
  },
  {
    "level": "standard",
    "options": {
      "max": 2
    },
    "file": "index.css",
    "input": ".a{color:red !important;margin:0 !important}",
    "valid": true,
    "note": "Two uses, max 2."
  },
  {
    "level": "standard",
    "options": {
      "max": 2
    },
    "file": "index.css",
    "input": ".a{color:red !important;margin:0 !important}.b{top:0 !important}",
    "valid": false,
    "count": 1,
    "note": "Three uses: only the third is reported; actual is the total 3."
  },
  {
    "level": "standard",
    "options": {
      "max": 2
    },
    "file": "index.css",
    "input": ".a{color:red !important;margin:0 !important}.b{top:0 !important}.c{top:0 !important}",
    "valid": false,
    "count": 2,
    "note": "Four uses: the third and fourth are reported."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{color:red ! important}",
    "valid": false,
    "count": 1,
    "note": "Spacing after the bang."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{color:red !IMPORTANT}",
    "valid": false,
    "count": 1,
    "note": "Case-insensitive."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "/* !important */.a{color:red}",
    "valid": true,
    "note": "A comment is not a use."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@media (min-width:48rem){.a{color:red !important}}",
    "valid": false,
    "count": 1,
    "note": "Counted inside at-rules."
  }
]
```

## css/no-legacy-exec

- Axis: css
- Stop class: L
- Check stage: source

Legacy executable CSS: `expression()`, the `behavior` and `-moz-binding` properties, and `javascript:` or `vbscript:` URLs.

### Level defaults

```json
{
  "relaxed": {},
  "standard": {},
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Function calls named `expression` in any value; declarations of the properties `behavior` and `-moz-binding`; `url()` tokens and string arguments of `image-set()` and `-webkit-image-set()` whose URL has the scheme `javascript:` or `vbscript:`.
- **counting**: One diagnostic per occurrence (for a property, the declaration).
- **normalization**: Names compare ASCII case-insensitively. For URLs, ASCII tab, line feed and carriage return are removed, leading control characters and spaces are removed, then the scheme is compared case-insensitively.
- **anchor**: The start of the function, property name or `url(` token.
- **actual**: The matched text.
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","The rule cannot be turned off or approved."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{width:expression(1+1)}",
    "valid": false,
    "count": 1,
    "note": "expression()."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{behavior:url(x.htc)}",
    "valid": false,
    "count": 1,
    "note": "behavior property."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{-moz-binding:url(x.xml#b)}",
    "valid": false,
    "count": 1,
    "note": "-moz-binding property."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{background:url(javascript:alert(1))}",
    "valid": false,
    "count": 1,
    "note": "javascript: URL."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{background:url(\"  JavaScript:x\")}",
    "valid": false,
    "count": 1,
    "note": "javascript: URL with spaces and case."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{background:url(vbscript:x)}",
    "valid": false,
    "count": 1,
    "note": "vbscript: URL."
  },
  {
    "level": "relaxed",
    "file": "index.css",
    "input": "a{background:url(/img/a.png)}",
    "valid": true,
    "note": "Ordinary URL."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a{width:calc(expression(1))}",
    "valid": false,
    "count": 1,
    "note": "Inside another function."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{background-image:image-set(\"javascript:x\" 1x)}",
    "valid": false,
    "count": 1,
    "note": "A string URL in image-set()."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{background-image:-webkit-image-set(\"javascript:x\" 1x)}",
    "valid": false,
    "count": 1,
    "note": "A string URL in -webkit-image-set()."
  }
]
```

## css/no-qualified-type

- Axis: css
- Stop class: C
- Check stage: source

A type selector qualified by a class, ID or attribute selector (`a.btn`).

### Level defaults

```json
{
  "relaxed": null,
  "standard": null,
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Compounds, as written, in selectors of every source CSS file (including functional pseudo-class arguments). `&` is not expanded for this rule.
- **counting**: One diagnostic per compound that has a type selector and at least one class, ID or attribute selector as top-level simple selectors.
- **normalization**: Type names compare case-insensitively.
- **boundary**: `*` is not a type selector; pseudo-classes and pseudo-elements do not qualify.
- **anchor**: The start of the compound.
- **actual**: The compound text.
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","Because nested selectors are not expanded, `a { &.b {} }` is not reported."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "index.css",
    "input": "a.btn{color:red}",
    "valid": false,
    "count": 1,
    "note": "Type with a class."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "div#x{color:red}",
    "valid": false,
    "count": 1,
    "note": "Type with an ID."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "input[type=text]{color:red}",
    "valid": false,
    "count": 1,
    "note": "Type with an attribute."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a:hover{color:red}",
    "valid": true,
    "note": "A pseudo-class does not qualify."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "*.a{color:red}",
    "valid": true,
    "note": "The universal selector is not a type selector."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a a{color:red}",
    "valid": true,
    "note": "Separate compounds."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a.b.c{color:red}",
    "valid": false,
    "count": 1,
    "note": "One diagnostic per compound."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ":is(a.b){color:red}",
    "valid": false,
    "count": 1,
    "note": "Inside an argument."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{color:red}",
    "valid": true,
    "note": "Class only."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a{&.b{color:red}}",
    "valid": true,
    "note": "`&` is not expanded for this rule."
  }
]
```

## css/no-shorthand-override

- Axis: css
- Stop class: C
- Check stage: source

A shorthand declared after a longhand of the same family in one block, which silently overrides it.

### Level defaults

```json
{
  "relaxed": null,
  "standard": {},
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Declaration lists of style rules, keyframe rules and at-rule blocks.
- **counting**: One diagnostic per shorthand declaration per earlier longhand it covers: for each pair (longhand earlier, shorthand later) in the same list. Shorthands and the longhands they cover are in the closed table in the notes.
- **normalization**: Property names compare ASCII case-insensitively; vendor-prefixed properties are not covered.
- **boundary**: A shorthand covers the longhands listed for it, and the longhands of any shorthand listed under it (for example `border` covers `border-color` and `border-top-color`). The pair is skipped when the longhand has `!important` and the shorthand does not. The longhand declared after the shorthand is never reported. `all` is not treated as a shorthand here.
- **anchor**: The start of the shorthand declaration; locations are [the shorthand, the longhand].
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","Covered longhands by shorthand: margin -> margin-top, margin-right, margin-bottom, margin-left; padding -> padding-top, padding-right, padding-bottom, padding-left; border -> border-width, border-style, border-color, border-top, border-right, border-bottom, border-left, every border-<side>-width|style|color, border-image and its longhands; border-width -> border-top-width, border-right-width, border-bottom-width, border-left-width; border-style -> border-top-style, border-right-style, border-bottom-style, border-left-style; border-color -> border-top-color, border-right-color, border-bottom-color, border-left-color; border-top -> border-top-width, border-top-style, border-top-color (likewise border-right, border-bottom, border-left); border-radius -> border-top-left-radius, border-top-right-radius, border-bottom-right-radius, border-bottom-left-radius; background -> background-color, background-image, background-position, background-position-x, background-position-y, background-size, background-repeat, background-attachment, background-origin, background-clip; font -> font-style, font-variant, font-weight, font-stretch, font-size, line-height, font-family; font-variant -> font-variant-caps, font-variant-numeric, font-variant-alternates, font-variant-ligatures, font-variant-east-asian, font-variant-position; list-style -> list-style-type, list-style-position, list-style-image; outline -> outline-width, outline-style, outline-color; overflow -> overflow-x, overflow-y; inset -> top, right, bottom, left; gap -> row-gap, column-gap; flex -> flex-grow, flex-shrink, flex-basis; flex-flow -> flex-direction, flex-wrap; place-content -> align-content, justify-content; place-items -> align-items, justify-items; place-self -> align-self, justify-self; text-decoration -> text-decoration-line, text-decoration-style, text-decoration-color, text-decoration-thickness; transition -> transition-property, transition-duration, transition-timing-function, transition-delay, transition-behavior; animation -> animation-name, animation-duration, animation-timing-function, animation-delay, animation-iteration-count, animation-direction, animation-fill-mode, animation-play-state; columns -> column-width, column-count; column-rule -> column-rule-width, column-rule-style, column-rule-color; grid-template -> grid-template-rows, grid-template-columns, grid-template-areas; grid-area -> grid-row-start, grid-column-start, grid-row-end, grid-column-end; mask -> mask-image, mask-mode, mask-repeat, mask-position, mask-clip, mask-origin, mask-size, mask-composite; scroll-margin -> scroll-margin-top, scroll-margin-right, scroll-margin-bottom, scroll-margin-left; scroll-padding -> scroll-padding-top, scroll-padding-right, scroll-padding-bottom, scroll-padding-left."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{margin-top:1px;margin:0}",
    "valid": false,
    "count": 1,
    "note": "The shorthand overrides the earlier longhand."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{margin:0;margin-top:1px}",
    "valid": true,
    "note": "Correct order."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{border-color:red;border:1px solid}",
    "valid": false,
    "count": 1,
    "note": "Nested families: border covers border-color."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{margin-top:1px !important;margin:0}",
    "valid": true,
    "note": "An important longhand survives a normal shorthand."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{margin-top:1px}.b{margin:0}",
    "valid": true,
    "note": "Different rules."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{background-color:red;color:blue;background:#fff}",
    "valid": false,
    "count": 1,
    "note": "Other declarations in between do not matter."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{margin-left:0;padding:0}",
    "valid": true,
    "note": "Unrelated families."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{font-size:1rem;font:inherit}",
    "valid": false,
    "count": 1,
    "note": "font covers font-size."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{margin-top:1px;margin-top:2px;margin:0}",
    "valid": false,
    "count": 2,
    "note": "Each earlier longhand is reported; both are overridden."
  }
]
```

## css/no-vendor-prefix

- Axis: css
- Stop class: C
- Check stage: source

A vendor-prefixed property, value, at-rule, pseudo-class, pseudo-element or media feature (standard allows only `-webkit-line-clamp`, `-webkit-box-orient` and `display: -webkit-box`).

### Level defaults

```json
{
  "relaxed": null,
  "standard": {
    "allow": [
      "-webkit-line-clamp",
      "-webkit-box-orient",
      "-webkit-box"
    ]
  },
  "strict": {
    "allow": []
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "allow": {
      "type": "array",
      "items": {
        "type": "string",
        "pattern": "^-[a-z]+-[a-z][a-z0-9-]*$"
      }
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Property names, value identifiers and function names (not in custom property values), at-rule names, pseudo-class and pseudo-element names, and media feature names, in every source CSS file.
- **counting**: One diagnostic per prefixed name occurrence.
- **normalization**: Names are lower-cased. The closed prefix list: `-webkit-`, `-moz-`, `-ms-`, `-o-`, `-khtml-`. Custom properties (`--*`) and identifiers inside strings are never prefixed names. `-apple-system` is not matched because `-apple-` is not in the list.
- **boundary**: A prefixed name is allowed when it equals an `allow` entry exactly (lower-cased); entries apply to every kind of name (property, value, function, pseudo, at-rule, media feature). The standard default list is `-webkit-line-clamp`, `-webkit-box-orient` and `-webkit-box` (the `display` value that `-webkit-line-clamp` needs); like every entry, `-webkit-box` applies to the name wherever it occurs.
- **anchor**: The start of the prefixed name.
- **actual**: The name, lower-cased.
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","`display: -webkit-box`, which `-webkit-line-clamp` needs to work, is allowed at standard by the `-webkit-box` entry. Strict allows nothing by default. Setting `allow` replaces the default list, so a custom list must repeat the entries it wants to keep."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{-webkit-line-clamp:3;-webkit-box-orient:vertical}",
    "valid": true,
    "note": "The two allowed properties."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{-webkit-line-clamp:3}",
    "valid": false,
    "count": 1,
    "note": "Strict allows nothing by default."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{-webkit-appearance:none}",
    "valid": false,
    "count": 1,
    "note": "Prefixed property."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{display:-webkit-box}",
    "valid": true,
    "note": "`display: -webkit-box` is in the standard default list."
  },
  {
    "level": "strict",
    "options": {
      "allow": [
        "-webkit-box"
      ]
    },
    "file": "index.css",
    "input": ".a{display:-webkit-box}",
    "valid": true,
    "note": "Allowed through the option at strict."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a::-webkit-scrollbar{width:0}",
    "valid": false,
    "count": 1,
    "note": "Prefixed pseudo-element."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@-moz-document url-prefix(){.a{color:red}}",
    "valid": false,
    "count": 1,
    "note": "Only the at-rule name `@-moz-document` is a prefixed name; `url-prefix()` has no vendor prefix. The at-rule is also reported by css/at-rule-allow."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{font-family:-apple-system,sans-serif}",
    "valid": true,
    "note": "`-apple-` is not in the closed prefix list."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{--x:-webkit-box}",
    "valid": true,
    "note": "Values of custom properties are not scanned."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{width:calc(-webkit-calc(1px))}",
    "valid": false,
    "count": 1,
    "note": "A prefixed function."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@media (-webkit-min-device-pixel-ratio:2){.a{color:red}}",
    "valid": false,
    "count": 1,
    "note": "A prefixed media feature."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".a{display:-webkit-box}",
    "valid": false,
    "count": 1,
    "note": "Strict allows nothing by default."
  },
  {
    "level": "standard",
    "options": {
      "allow": [
        "-webkit-line-clamp"
      ]
    },
    "file": "index.css",
    "input": ".a{display:-webkit-box}",
    "valid": false,
    "count": 1,
    "note": "The option replaces the default list, which no longer contains `-webkit-box`."
  }
]
```

## css/owner-prefix

- Axis: css
- Stop class: C
- Check stage: source

In a layout or part CSS file, a selector does not start with a class derived from the file name (`header.css` -> `.header`, `.header-*`).

### Level defaults

```json
{
  "relaxed": {},
  "standard": {},
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Style rules of owner-prefixed CSS files: the same-name CSS of a layout (`layout.css`, outer or inner) and of a part (`_parts/<name>.css`). A file listed in `globalCss` is still checked when it is such a same-name CSS. Page CSS, error page CSS, other global CSS and other CSS files are not checked.
- **counting**: One diagnostic per written complex selector for which at least one expansion fails. A written complex selector is one comma-separated item of a style rule's own selector list as it appears in the source. Rules that report per selector report once per written complex selector, and the metric of a written selector is the maximum over its expansions.
- **normalization**: Nesting expansion (textual): a nested rule's selector is expanded against every complex selector of its parent's expanded selector list. An explicit `&` is replaced by the parent complex selector; when `&` shares a compound with other simple selectors (`&.x`, `&:hover`) those simple selectors are appended to the parent's last compound; a relative selector without `&` (`p`, `> p`) is prefixed with `& ` (descendant) or with `&` and its leading combinator. Inside `@scope (<root>)` a leading `:scope` is replaced by each complex selector of the root list; the `to (<limit>)` list is ignored by every selector rule. The expansion yields one or more expanded complex selectors per written one. The owner X is the file name without extension, compared case-sensitively.
- **boundary**: For every expanded complex selector, the first (leftmost) compound must contain, among its top-level class selectors, a class whose name equals `X` or starts with `X-`. Classes inside functional pseudo-class arguments do not count. An `@scope (root)` prelude's root selectors are checked like selectors; `:scope` in a selector inside is replaced by the root list first.
- **anchor**: The start of the written complex selector.
- **actual**: The written selector.
- **expected**: a first compound with the class `X` or `X-...`
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","Keyframe rules and the descriptors of `@font-face` and similar at-rules are not selectors and are not checked.","Listing `layout.css` or `_parts/<name>.css` in `globalCss` does not exempt it; the exemption of global CSS applies only to other files."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "_parts/header.css",
    "input": ".header{color:red}",
    "valid": true,
    "note": "Equal to the owner class."
  },
  {
    "level": "relaxed",
    "file": "_parts/header.css",
    "input": ".header-nav a{color:red}",
    "valid": true,
    "note": "Starts with the owner class and a hyphen."
  },
  {
    "level": "relaxed",
    "file": "_parts/header.css",
    "input": ".header__nav{color:red}",
    "valid": false,
    "count": 1,
    "note": "`header__nav` is neither `header` nor `header-...`."
  },
  {
    "level": "relaxed",
    "file": "_parts/header.css",
    "input": ".headers{color:red}",
    "valid": false,
    "count": 1,
    "note": "`headers` is not `header` or `header-...`."
  },
  {
    "level": "relaxed",
    "file": "_parts/header.css",
    "input": "a{color:red}",
    "valid": false,
    "count": 1,
    "note": "No owner class."
  },
  {
    "level": "relaxed",
    "file": "_parts/header.css",
    "input": ".x .header{color:red}",
    "valid": false,
    "count": 1,
    "note": "The first compound must carry the owner class."
  },
  {
    "level": "relaxed",
    "file": "_parts/header.css",
    "input": ".header{.title{color:red}}",
    "valid": true,
    "note": "Nested rule expands to `.header .title`."
  },
  {
    "level": "relaxed",
    "file": "_parts/header.css",
    "input": ".header,.x{color:red}",
    "valid": false,
    "count": 1,
    "note": "Every selector of the list is checked."
  },
  {
    "level": "relaxed",
    "file": "_parts/header.css",
    "input": ":is(.header){color:red}",
    "valid": false,
    "count": 1,
    "note": "The class must be a top-level class of the first compound."
  },
  {
    "level": "relaxed",
    "file": "_parts/header.css",
    "input": "@media (min-width:48rem){.header{color:red}}",
    "valid": true,
    "note": "Inside a group at-rule."
  },
  {
    "level": "relaxed",
    "file": "_parts/header.css",
    "input": "@keyframes k{from{opacity:0}to{opacity:1}}",
    "valid": true,
    "note": "Keyframe rules are not style rules."
  },
  {
    "level": "strict",
    "file": "_parts/header.css",
    "input": ".x{color:red}",
    "valid": false,
    "count": 1,
    "note": "Same at every level."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".x{color:red}",
    "valid": true,
    "note": "Page CSS is not an owner-prefixed file."
  },
  {
    "level": "standard",
    "file": "global.css",
    "input": ".x{color:red}",
    "valid": true,
    "note": "Global CSS is exempt."
  },
  {
    "level": "standard",
    "file": "layout.css",
    "input": ".layout-main{color:red}",
    "valid": true,
    "note": "Layout CSS: owner `layout`."
  },
  {
    "level": "standard",
    "file": "layout.css",
    "input": ".main{color:red}",
    "valid": false,
    "count": 1,
    "note": "Layout CSS without the owner class."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "global.css",
        "layout.css"
      ]
    },
    "file": "layout.css",
    "input": ".main{color:red}",
    "valid": false,
    "count": 1,
    "note": "layout.css is listed in globalCss but is still the same-name CSS of the layout, so it is checked."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "global.css",
        "layout.css"
      ]
    },
    "file": "layout.css",
    "input": ".layout-main{color:red}",
    "valid": true,
    "note": "The owner class is present."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "global.css",
        "_parts/header.css"
      ]
    },
    "file": "_parts/header.css",
    "input": ".x{color:red}",
    "valid": false,
    "count": 1,
    "note": "A part CSS listed in globalCss is still checked."
  }
]
```

## css/prefer-logical

- Axis: css
- Stop class: C
- Check stage: source

A physical directional property such as `margin-left` where a logical property exists.

### Level defaults

```json
{
  "relaxed": null,
  "standard": null,
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Declarations in style rules, keyframe rules and `@page` of every source CSS file whose property name is in the closed list: margin-top, margin-right, margin-bottom, margin-left, padding-top, padding-right, padding-bottom, padding-left, border-top, border-top-width, border-top-style, border-top-color, scroll-margin-top, scroll-padding-top, border-right, border-right-width, border-right-style, border-right-color, scroll-margin-right, scroll-padding-right, border-bottom, border-bottom-width, border-bottom-style, border-bottom-color, scroll-margin-bottom, scroll-padding-bottom, border-left, border-left-width, border-left-style, border-left-color, scroll-margin-left, scroll-padding-left, border-top-left-radius, border-top-right-radius, border-bottom-left-radius, border-bottom-right-radius, top, right, bottom, left.
- **counting**: One diagnostic per declaration.
- **normalization**: Property names compare ASCII case-insensitively; vendor-prefixed names are not in the list.
- **boundary**: Shorthands (`margin`, `padding`, `border`, `inset`), size properties (`width`, `height`, `min-*`, `max-*`), `overflow-x/y`, and values such as `text-align: left` are not reported.
- **anchor**: The start of the declaration (the property name).
- **actual**: The property name, lower-cased.
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "index.css",
    "input": "a{margin-left:0}",
    "valid": false,
    "count": 1,
    "note": "Physical margin."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a{margin-inline-start:0}",
    "valid": true,
    "note": "Logical."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a{top:0}",
    "valid": false,
    "count": 1,
    "note": "Physical offset."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a{inset-block-start:0}",
    "valid": true,
    "note": "Logical offset."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a{width:1px}",
    "valid": true,
    "note": "Size properties are not directional."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a{text-align:left}",
    "valid": true,
    "note": "Values are not checked."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a{border-top-left-radius:0}",
    "valid": false,
    "count": 1,
    "note": "Physical corner."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a{scroll-padding-top:0}",
    "valid": false,
    "count": 1,
    "note": "Physical scroll padding."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a{margin:0 auto}",
    "valid": true,
    "note": "Shorthands are not in the list."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a{MARGIN-LEFT:0}",
    "valid": false,
    "count": 1,
    "note": "Case-insensitive."
  }
]
```

## css/selector-list

- Axis: css
- Stop class: C
- Check stage: source

A rule's selector list has more selectors than the limit.

### Level defaults

```json
{
  "relaxed": {
    "max": 16
  },
  "standard": {
    "max": 8
  },
  "strict": {
    "max": 4
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "max": {
      "type": "integer",
      "minimum": 0
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Style rules (not keyframe rules).
- **counting**: One diagnostic per style rule: the number of comma-separated complex selectors in the rule's own selector list, as written, before any nesting expansion; functional pseudo-class arguments are not counted.
- **boundary**: Violation when the count is greater than `max`; equal passes.
- **anchor**: The start of the rule.
- **actual**: The count.
- **expected**: `<= <max>`
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","A style rule is a postcss Rule that is not a keyframe selector (the rules inside `@keyframes`, `@-webkit-keyframes` and other prefixed keyframes at-rules are keyframe rules, not style rules). Style rules may be nested in other style rules or in group at-rules (`@media`, `@supports`, `@container`, `@layer`, `@scope`, `@starting-style`)."]

### Examples

```json
[
  {
    "level": "standard",
    "options": {
      "max": 2
    },
    "file": "index.css",
    "input": "a,b{color:red}",
    "valid": true,
    "note": "Two selectors with max 2."
  },
  {
    "level": "standard",
    "options": {
      "max": 2
    },
    "file": "index.css",
    "input": "a,b,c{color:red}",
    "valid": false,
    "count": 1,
    "note": "Three selectors."
  },
  {
    "level": "standard",
    "options": {
      "max": 2
    },
    "file": "index.css",
    "input": ":is(a,b,c){color:red}",
    "valid": true,
    "note": "Arguments are not counted."
  },
  {
    "level": "standard",
    "options": {
      "max": 1
    },
    "file": "index.css",
    "input": "@keyframes k{from,to{opacity:0}}",
    "valid": true,
    "note": "Keyframe selector lists are not style rule lists."
  },
  {
    "level": "standard",
    "options": {
      "max": 2
    },
    "file": "index.css",
    "input": "a,b{.c,.d,.e{color:red}}",
    "valid": false,
    "count": 1,
    "note": "Each rule's own list is counted separately; the nested list has 3."
  },
  {
    "level": "relaxed",
    "file": "index.css",
    "input": "a,b{color:red}",
    "valid": true,
    "note": "Defaults 16, 8 and 4 apply when no option is set."
  }
]
```

## css/selector-max-compound

- Axis: css
- Stop class: C
- Check stage: source

A selector has more compound selectors than the limit.

### Level defaults

```json
{
  "relaxed": {
    "max": 6
  },
  "standard": {
    "max": 4
  },
  "strict": {
    "max": 3
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "max": {
      "type": "integer",
      "minimum": 0
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Written complex selectors of style rules. A written complex selector is one comma-separated item of a style rule's own selector list as it appears in the source. Rules that report per selector report once per written complex selector, and the metric of a written selector is the maximum over its expansions.
- **counting**: The count of a complex selector is the number of compound selectors joined by combinators at its top level, after nesting expansion. Each complex selector inside a functional pseudo-class argument (`:is()`, `:where()`, `:not()`, `:has()`, ...) is counted separately by its own top-level compounds; arguments are not added to the outer count. For a written selector the reported count is the largest found among its expansions and its argument selectors. One diagnostic per written complex selector over the limit.
- **normalization**: Nesting expansion (textual): a nested rule's selector is expanded against every complex selector of its parent's expanded selector list. An explicit `&` is replaced by the parent complex selector; when `&` shares a compound with other simple selectors (`&.x`, `&:hover`) those simple selectors are appended to the parent's last compound; a relative selector without `&` (`p`, `> p`) is prefixed with `& ` (descendant) or with `&` and its leading combinator. Inside `@scope (<root>)` a leading `:scope` is replaced by each complex selector of the root list; the `to (<limit>)` list is ignored by every selector rule. The expansion yields one or more expanded complex selectors per written one.
- **boundary**: Violation when the count is greater than `max`; equal passes. Leading combinators of relative selectors are not compounds.
- **anchor**: The start of the written complex selector.
- **actual**: The count.
- **expected**: `<= <max>`
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","A style rule is a postcss Rule that is not a keyframe selector (the rules inside `@keyframes`, `@-webkit-keyframes` and other prefixed keyframes at-rules are keyframe rules, not style rules). Style rules may be nested in other style rules or in group at-rules (`@media`, `@supports`, `@container`, `@layer`, `@scope`, `@starting-style`)."]

### Examples

```json
[
  {
    "level": "standard",
    "options": {
      "max": 3
    },
    "file": "index.css",
    "input": "a b c{color:red}",
    "valid": true,
    "note": "3 compounds with max 3."
  },
  {
    "level": "standard",
    "options": {
      "max": 3
    },
    "file": "index.css",
    "input": "a b c d{color:red}",
    "valid": false,
    "count": 1,
    "note": "4 compounds."
  },
  {
    "level": "standard",
    "options": {
      "max": 3
    },
    "file": "index.css",
    "input": "a > b + c ~ d{color:red}",
    "valid": false,
    "count": 1,
    "note": "Combinators are not counted, compounds are."
  },
  {
    "level": "standard",
    "options": {
      "max": 3
    },
    "file": "index.css",
    "input": "a.b#c[d]:e{color:red}",
    "valid": true,
    "note": "One compound."
  },
  {
    "level": "standard",
    "options": {
      "max": 3
    },
    "file": "index.css",
    "input": ".a .b{.c .d{color:red}}",
    "valid": false,
    "count": 1,
    "note": "The nested selector expands to 4 compounds; the outer rule has 2."
  },
  {
    "level": "standard",
    "options": {
      "max": 3
    },
    "file": "index.css",
    "input": ".a .b{&.c{color:red}}",
    "valid": true,
    "note": "`&.c` merges into the parent's last compound: 2 compounds."
  },
  {
    "level": "standard",
    "options": {
      "max": 3
    },
    "file": "index.css",
    "input": ":is(a b c d){color:red}",
    "valid": false,
    "count": 1,
    "note": "An argument complex selector with 4 compounds is checked on its own."
  },
  {
    "level": "relaxed",
    "file": "index.css",
    "input": "a b c d e f{color:red}",
    "valid": true,
    "note": "6 with the relaxed default 6."
  },
  {
    "level": "relaxed",
    "file": "index.css",
    "input": "a b c d e f g{color:red}",
    "valid": false,
    "count": 1,
    "note": "7."
  }
]
```

## css/selector-max-specificity

- Axis: css
- Stop class: C
- Check stage: source

A selector's specificity (after nesting expansion, compared lexicographically) is above the limit.

### Level defaults

```json
{
  "relaxed": {
    "max": "1,4,3"
  },
  "standard": {
    "max": "0,2,0"
  },
  "strict": {
    "max": "0,2,0"
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "max": {
      "type": "string",
      "pattern": "^(0|[1-9][0-9]*),(0|[1-9][0-9]*),(0|[1-9][0-9]*)$"
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Written complex selectors of style rules. A written complex selector is one comma-separated item of a style rule's own selector list as it appears in the source. Rules that report per selector report once per written complex selector, and the metric of a written selector is the maximum over its expansions.
- **counting**: Specificity (a,b,c) of each expansion: a = ID selectors; b = class selectors, attribute selectors and pseudo-classes; c = type selectors and pseudo-elements (the legacy single-colon `:before`, `:after`, `:first-line`, `:first-letter` are pseudo-elements). `*` and combinators count 0. `:is()`, `:not()`, `:has()` count as their most specific complex-selector argument; `:where()` counts 0; `:nth-child(An+B of S)` and `:nth-last-child(... of S)` count one pseudo-class plus the most specific argument S; `:scope` counts as a pseudo-class; other functional pseudo-classes count as one pseudo-class and their arguments are ignored. The written selector's value is the maximum over its expansions.
- **normalization**: Nesting expansion (textual): a nested rule's selector is expanded against every complex selector of its parent's expanded selector list. An explicit `&` is replaced by the parent complex selector; when `&` shares a compound with other simple selectors (`&.x`, `&:hover`) those simple selectors are appended to the parent's last compound; a relative selector without `&` (`p`, `> p`) is prefixed with `& ` (descendant) or with `&` and its leading combinator. Inside `@scope (<root>)` a leading `:scope` is replaced by each complex selector of the root list; the `to (<limit>)` list is ignored by every selector rule. The expansion yields one or more expanded complex selectors per written one.
- **boundary**: Triples compare lexicographically as integers: (a1,b1,c1) is greater than (a2,b2,c2) when a1 > a2, or a1 = a2 and b1 > b2, or both equal and c1 > c2. Violation when greater than `max`; equal passes.
- **anchor**: The start of the written complex selector.
- **actual**: The specificity as "a,b,c".
- **expected**: `<= <max>` as "<= a,b,c"
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","A style rule is a postcss Rule that is not a keyframe selector (the rules inside `@keyframes`, `@-webkit-keyframes` and other prefixed keyframes at-rules are keyframe rules, not style rules). Style rules may be nested in other style rules or in group at-rules (`@media`, `@supports`, `@container`, `@layer`, `@scope`, `@starting-style`)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a .b{color:red}",
    "valid": true,
    "note": "(0,2,0) equals the limit."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a .b .c{color:red}",
    "valid": false,
    "count": 1,
    "note": "(0,3,0)."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "#a{color:red}",
    "valid": false,
    "count": 1,
    "note": "(1,0,0)."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a b c{color:red}",
    "valid": true,
    "note": "(0,0,3)."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ":where(.a .b .c){color:red}",
    "valid": true,
    "note": ":where() is zero."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ":is(.a,#b){color:red}",
    "valid": false,
    "count": 1,
    "note": ":is() takes the largest argument (1,0,0)."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a:not(.b){color:red}",
    "valid": true,
    "note": "(0,2,0)."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a::before{color:red}",
    "valid": true,
    "note": "(0,0,2)."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a b c d{color:red}",
    "valid": true,
    "note": "(0,1,3) is below (0,2,0) in lexicographic order."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{&.b{color:red}}",
    "valid": true,
    "note": "`&.b` has (0,2,0)."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a{.b .c{color:red}}",
    "valid": false,
    "count": 1,
    "note": "Expands to `.a .b .c`: (0,3,0)."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a,#b{color:red}",
    "valid": false,
    "count": 1,
    "note": "One diagnostic for the written selector `#b`."
  },
  {
    "level": "relaxed",
    "file": "index.css",
    "input": "#a .b .c .d .e{color:red}",
    "valid": true,
    "note": "(1,4,0) is below the relaxed limit (1,4,3)."
  },
  {
    "level": "relaxed",
    "file": "index.css",
    "input": "#a .b .c .d .e f g h i{color:red}",
    "valid": false,
    "count": 1,
    "note": "(1,4,4)."
  },
  {
    "level": "standard",
    "options": {
      "max": "0,9,0"
    },
    "file": "index.css",
    "input": ".a.b.c.d.e.f.g.h.i.j{color:red}",
    "valid": false,
    "count": 1,
    "note": "(0,10,0) is greater than (0,9,0) numerically, not as text."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "#a{color:red}",
    "valid": false,
    "count": 1,
    "note": "Strict has the same default as standard."
  }
]
```

## css/syntax

- Axis: css
- Stop class: L
- Check stage: source

A CSS syntax error, or SCSS/Less syntax in a `.css` file.

### Level defaults

```json
{
  "relaxed": {},
  "standard": {},
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Every source `.css` file.
- **counting**: If the postcss parser throws, exactly one diagnostic (the parser's error) is reported and no scan is done. Otherwise the construct scan below runs and reports one diagnostic per occurrence.
- **normalization**: Construct scan (closed list): (1) a `//` comment; (2) a token `$` followed by an identifier start in a property name, selector or value outside strings and `url()`; (3) an at-rule named `mixin`, `include`, `function`, `return`, `if`, `else`, `each`, `for`, `while`, `extend`, `use`, `forward`, `debug`, `warn`, `error`, `content`, `at-root`, or `plugin`; (4) a Less variable: an at-rule whose name is directly followed by `:`, or a value token `@` followed by an identifier that is not an at-rule keyword position; (5) interpolation `#{` or `@{` outside strings; (6) a selector ending with `:` (nested properties); (7) a nesting selector `&` directly followed by an identifier character or `-` or `_` (parent suffix such as `&-b`, `&__b`); (8) a statement that is a mixin call `.name(...);`.
- **boundary**: Valid CSS Nesting (`&:hover`, `.b &`, `& .c`, nested at-rules) is not reported.
- **anchor**: For a parser error the position it reports (line, column, with the column converted to Unicode code points); for a construct the start of the token.
- **notes**: ["The rule cannot be turned off or approved. A file with this violation receives no other CSS rule (including the `a11y/` rules in the CSS file set)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{color:red",
    "valid": false,
    "count": 1,
    "note": "Unclosed block: the parser error is the only diagnostic."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{color:\"red}",
    "valid": false,
    "count": 1,
    "note": "Unclosed string."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "/* x",
    "valid": false,
    "count": 1,
    "note": "Unclosed comment."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "$c:red;a{color:$c}",
    "valid": false,
    "count": 2,
    "note": "SCSS variable definition and use."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@mixin m{color:red}",
    "valid": false,
    "count": 1,
    "note": "SCSS at-rule."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{\n// c\ncolor:red}",
    "valid": false,
    "count": 1,
    "note": "A `//` comment makes the parser throw; one diagnostic."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{&-b{color:red}}",
    "valid": false,
    "count": 1,
    "note": "SCSS parent suffix."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@v:red;a{color:@v}",
    "valid": false,
    "count": 2,
    "note": "Less variable definition and use."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{color:#{$c}}",
    "valid": false,
    "count": 1,
    "note": "The parser throws on this input, so only its error is reported."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{&:hover{color:red}.b &{color:blue}}",
    "valid": true,
    "note": "Plain CSS nesting is valid."
  },
  {
    "level": "relaxed",
    "file": "index.css",
    "input": "",
    "valid": true,
    "note": "An empty file is valid."
  }
]
```

## css/unit

- Axis: css
- Stop class: C
- Check stage: source

Unit restrictions: physical units are forbidden; from standard `font-size` may use only `rem`, `em` and `%`; at strict `px` is allowed only for the listed properties and `@media` conditions. `@page` and `@media print` are exempt.

### Level defaults

```json
{
  "relaxed": {},
  "standard": {},
  "strict": {
    "pxAllow": [
      "border*",
      "outline*",
      "box-shadow",
      "text-shadow"
    ]
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "pxAllow": {
      "type": "array",
      "items": {
        "type": "string",
        "pattern": "^(--)?[a-z][a-z0-9-]*\\*?$"
      }
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Dimension tokens (number plus unit) in declaration values of every source CSS file, including tokens inside functions, `var()` fallbacks and custom property values; and in the conditions of `@media` and `@container` (physical units only for those preludes at relaxed and above; `px` is exempt in `@media` preludes only).
- **counting**: One diagnostic per offending dimension token, even when several conditions apply to it.
- **normalization**: Units compare ASCII case-insensitively. Physical units (closed list): cm, mm, Q, in, pt, pc. `px` is not physical. The font-size component of the `font` shorthand is the first length, percentage or size keyword token not preceded by `/`. A `pxAllow` entry is a lower-case property name, optionally ending in `*` for prefix match (`border*` matches `border`, `border-radius`, `border-top-width`); it is compared with the declaration's property name.
- **boundary**: Relaxed: physical units violate. Standard: also, in `font-size` (and the size of `font`) any unit other than `rem`, `em`, `%` violates (unitless 0, keywords and `var()` do not). Strict: also `px` violates unless the declaration's property matches a `pxAllow` entry or the token is in an `@media` prelude. Exempt entirely: everything inside `@page` and inside an `@media` at-rule whose every media query has the media type `print` and is not negated (including its prelude and nested rules).
- **anchor**: The start of the dimension token.
- **actual**: The token as written, for example "12px".
- **expected**: For physical units "not cm, mm, Q, in, pt or pc"; for font-size "rem, em or %"; for px "not px". When a token meets several conditions, only the first of these in the order font-size, physical unit, px is used; a condition counts only at the levels where it is active (font-size from standard, px at strict).
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","`pxAllow` exists only at strict; setting it where the resolved level is relaxed or standard is a configuration error."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "index.css",
    "input": "a{width:1cm}",
    "valid": false,
    "count": 1,
    "note": "Physical unit."
  },
  {
    "level": "relaxed",
    "file": "index.css",
    "input": "a{width:1px;font-size:16px}",
    "valid": true,
    "note": "px and a px font-size are fine at relaxed."
  },
  {
    "level": "relaxed",
    "file": "index.css",
    "input": "a{width:1mm}",
    "valid": false,
    "count": 1,
    "note": "Physical unit mm."
  },
  {
    "level": "relaxed",
    "file": "index.css",
    "input": "a{width:1in}",
    "valid": false,
    "count": 1,
    "note": "Physical unit in."
  },
  {
    "level": "relaxed",
    "file": "index.css",
    "input": "a{width:1pt}",
    "valid": false,
    "count": 1,
    "note": "Physical unit pt."
  },
  {
    "level": "relaxed",
    "file": "index.css",
    "input": "a{width:1pc}",
    "valid": false,
    "count": 1,
    "note": "Physical unit pc."
  },
  {
    "level": "relaxed",
    "file": "index.css",
    "input": "a{width:1Q}",
    "valid": false,
    "count": 1,
    "note": "Physical unit Q."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{font-size:1rem}",
    "valid": true,
    "note": "rem."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{font-size:16px}",
    "valid": false,
    "count": 1,
    "note": "px font-size."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{font-size:100%}",
    "valid": true,
    "note": "Percent."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{font-size:clamp(1rem,2vw,2rem)}",
    "valid": false,
    "count": 1,
    "note": "`vw` inside a math function counts."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{font-size:large}",
    "valid": true,
    "note": "Keyword."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{font-size:var(--s)}",
    "valid": true,
    "note": "var() has no unit token."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{font:12px serif}",
    "valid": false,
    "count": 1,
    "note": "The size of the font shorthand."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{font:1rem/16px serif}",
    "valid": true,
    "note": "The line-height after `/` is not the size."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{margin:4px}",
    "valid": true,
    "note": "px is not restricted below strict."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@media print{a{width:1cm}}",
    "valid": true,
    "note": "`@media print` is exempt."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@page{margin:1cm}",
    "valid": true,
    "note": "`@page` is exempt."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@media screen,print{a{width:1cm}}",
    "valid": false,
    "count": 1,
    "note": "Not every query is print."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@media not print{a{width:1cm}}",
    "valid": false,
    "count": 1,
    "note": "A negated print query is not exempt."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a{margin:4px}",
    "valid": false,
    "count": 1,
    "note": "px outside the allowed properties."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a{border:1px solid;border-radius:4px;outline-offset:2px;box-shadow:0 0 2px #000;text-shadow:0 0 1px #000}",
    "valid": true,
    "note": "Allowed properties (prefix patterns `border*`, `outline*`)."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@media (min-width:600px){a{color:red}}",
    "valid": true,
    "note": "px in an @media condition."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "@container (min-width:600px){a{color:red}}",
    "valid": false,
    "count": 1,
    "note": "The exemption is for @media only."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a{width:calc(100% - 4px)}",
    "valid": false,
    "count": 1,
    "note": "px inside a function counts."
  },
  {
    "level": "strict",
    "options": {
      "pxAllow": [
        "margin*"
      ]
    },
    "file": "index.css",
    "input": "a{margin:4px}",
    "valid": true,
    "note": "Allowed by option."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a{--x:4px}",
    "valid": false,
    "count": 1,
    "note": "Custom property values are scanned."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a{width:1PX}",
    "valid": false,
    "count": 1,
    "note": "Units compare case-insensitively."
  },
  {
    "level": "relaxed",
    "file": "index.css",
    "input": "a{font-size:1cm}",
    "valid": false,
    "count": 1,
    "note": "Relaxed has no font-size condition: the physical unit is the only one that applies."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{font-size:1cm}",
    "valid": false,
    "count": 1,
    "note": "Both the physical-unit and the font-size conditions apply; one diagnostic, with expected \"rem, em or %\"."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a{font-size:16px}",
    "valid": false,
    "count": 1,
    "note": "Both the font-size and the px conditions apply; one diagnostic, with expected \"rem, em or %\"."
  }
]
```

## css/unknown-property

- Axis: css
- Stop class: C
- Check stage: source

A property (or at-rule descriptor) that the pinned css-tree data does not know; custom properties are excluded.

### Level defaults

```json
{
  "relaxed": {
    "allow": []
  },
  "standard": {
    "allow": []
  },
  "strict": {
    "allow": []
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "allow": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Declaration property names in style rules and keyframe rules, and descriptor names inside at-rules that css-tree knows (`@font-face`, `@page`, `@property`, `@counter-style`, ...).
- **counting**: One diagnostic per declaration.
- **normalization**: Names are lower-cased before the css-tree lookup; vendor-prefixed names are looked up as written. `allow` entries are lower-case names compared by exact string equality.
- **boundary**: Custom properties (`--*`) are excluded. Declarations inside at-rules unknown to css-tree are not judged.
- **anchor**: The start of the property name.
- **actual**: The name as written.
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","The pinned css-tree data decides; properties newer than the data are reported until they are listed in `allow` or the data is updated."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{colr:red}",
    "valid": false,
    "count": 1,
    "note": "Unknown property."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{--x:1}",
    "valid": true,
    "note": "Custom properties are excluded."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{COLOR:red}",
    "valid": true,
    "note": "Lookup is case-insensitive."
  },
  {
    "level": "standard",
    "options": {
      "allow": [
        "colr"
      ]
    },
    "file": "index.css",
    "input": "a{colr:red}",
    "valid": true,
    "note": "Allowed through the option."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@font-face{font-family:x;src:url(/f.woff2);font-display:swap;foo:bar}",
    "valid": false,
    "count": 1,
    "note": "An unknown descriptor."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "@foo x{a:b}",
    "valid": true,
    "note": "Declarations inside unknown at-rules are not judged."
  }
]
```

## css/unused-class

- Axis: css
- Stop class: C
- Check stage: site

A class that a CSS rule uses as its subject appears in no composed page.

### Level defaults

```json
{
  "relaxed": null,
  "standard": {
    "allow": []
  },
  "strict": {
    "allow": []
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "allow": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Subject classes of style rules in every source CSS file, against the `class` attribute tokens of every element (template and noscript content included) in every composed page and error page of the site. Subject: the rightmost compound selector of an expanded complex selector. Subject classes of a compound are its own top-level class selectors plus, recursively, the subject classes of the rightmost compound of each complex selector inside its `:is()` or `:where()` arguments. Classes inside `:not()`, `:has()`, `:nth-child(... of S)` and other functional pseudo-classes are not subject classes.
- **counting**: One diagnostic per (file, class), at the first rule of the file in source order whose subject classes include the class.
- **normalization**: Nesting expansion (textual): a nested rule's selector is expanded against every complex selector of its parent's expanded selector list. An explicit `&` is replaced by the parent complex selector; when `&` shares a compound with other simple selectors (`&.x`, `&:hover`) those simple selectors are appended to the parent's last compound; a relative selector without `&` (`p`, `> p`) is prefixed with `& ` (descendant) or with `&` and its leading combinator. Inside `@scope (<root>)` a leading `:scope` is replaced by each complex selector of the root list; the `to (<limit>)` list is ignored by every selector rule. The expansion yields one or more expanded complex selectors per written one. All class names compared by this rule are CSS identifiers after unescaping (`.a\:b` is the class `a:b`). Class names are compared case-sensitively; `class` attribute values are split on ASCII whitespace. `allow` entries are class names without the dot, compared by exact string equality.
- **boundary**: A class is used when at least one composed page (any page, whether or not it links the CSS file) has an element with that class token. Pages that fail composition are not part of the site's composed set, so classes used only in them are reported.
- **anchor**: The start of the first rule (its selector).
- **actual**: The class name.
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","Classes added by scripts are not seen; list them in `allow`."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": ".card{color:red}",
    "files": {
      "index.html": "<title>Home</title>\n<h1>Home</h1>\n<p><a href=\"/guide/\">Guide</a></p>\n<p class=\"card\">x</p>\n"
    },
    "valid": true,
    "note": "A page uses the class."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".card{color:red}",
    "files": {
      "index.html": "<title>Home</title>\n<h1>Home</h1>\n<p><a href=\"/guide/\">Guide</a></p>\n<p class=\"other\">x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "No page uses it."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".card{color:red}",
    "files": {
      "index.html": "<title>Home</title>\n<h1>Home</h1>\n<p><a href=\"/guide/\">Guide</a></p>\n<p class=\"a card b\">x</p>\n"
    },
    "valid": true,
    "note": "One token among several."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".card{color:red}",
    "files": {
      "index.html": "<title>Home</title>\n<h1>Home</h1>\n<p><a href=\"/guide/\">Guide</a></p>\n<template><p class=\"card\">x</p></template>\n"
    },
    "valid": true,
    "note": "Elements inside <template> content count."
  },
  {
    "level": "standard",
    "options": {
      "allow": [
        "is-open"
      ]
    },
    "file": "index.css",
    "input": ".is-open{color:red}",
    "files": {
      "index.html": "<title>Home</title>\n<h1>Home</h1>\n<p><a href=\"/guide/\">Guide</a></p>\n<p class=\"other\">x</p>\n"
    },
    "valid": true,
    "note": "Listed in `allow` (classes added by scripts)."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".card .title{color:red}",
    "files": {
      "index.html": "<title>Home</title>\n<h1>Home</h1>\n<p><a href=\"/guide/\">Guide</a></p>\n<p class=\"card\">x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "The subject `.title` is unused; the ancestor `.card` is not a subject."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a:not(.x){color:red}",
    "files": {
      "index.html": "<title>Home</title>\n<h1>Home</h1>\n<p><a href=\"/guide/\">Guide</a></p>\n<p class=\"other\">x</p>\n"
    },
    "valid": true,
    "note": "`.x` inside :not() is not a subject class."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".a,.b{color:red}",
    "files": {
      "index.html": "<title>Home</title>\n<h1>Home</h1>\n<p><a href=\"/guide/\">Guide</a></p>\n<p class=\"a\">x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Only `.b` is unused."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".card{color:red}.card:hover{color:blue}",
    "files": {
      "index.html": "<title>Home</title>\n<h1>Home</h1>\n<p><a href=\"/guide/\">Guide</a></p>\n<p class=\"other\">x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "One diagnostic per class and file."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": ".card{color:red}",
    "files": {
      "index.html": "<title>Home</title>\n<h1>Home</h1>\n<p><a href=\"/guide/\">Guide</a></p>\n<p class=\"other\">x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Same at strict."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".card{color:red}",
    "files": {
      "about.html": "<title>About</title>\n<h1>About</h1>\n<p><a href=\"/guide/\">Guide</a></p>\n<p class=\"card\">x</p>\n"
    },
    "valid": true,
    "note": "A class used on another page counts: the check is site-wide."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": ".card{color:red}",
    "files": {
      "index.html": "<title>Home</title>\n<h1>Home</h1>\n<p><a href=\"/guide/\">Guide</a></p>\n<noscript><p class=\"card\">x</p></noscript>\n"
    },
    "valid": true,
    "note": "Elements inside <noscript> are parsed as elements and count."
  }
]
```

## css/url-resource

- Axis: css
- Stop class: L
- Check stage: site

A CSS `url()` points to an external URL, a scheme other than `data:`, a path outside the source tree, or a file that does not exist as an asset.

### Level defaults

```json
{
  "relaxed": {},
  "standard": {},
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: `url()` tokens and string arguments of `image-set()` and `-webkit-image-set()` in declarations and at-rule descriptors (such as `@font-face` `src`) of every source CSS file.
- **counting**: One diagnostic per URL.
- **normalization**: Leading and trailing ASCII whitespace is removed. Classification in order: `data:` -> accepted (size limited by `css/data-uri-size`); `https:`, `http:` and `//`-prefixed -> external, violation (the `allowExternalResources` setting does not apply to CSS); starts with `#` -> accepted; any other scheme (`mailto:`, `tel:`, `javascript:`, `blob:`, ...) -> violation; starts with a single `/` -> site-internal; anything else (relative reference, including `./` and `../`, and the empty URL) -> violation. A site-internal URL is split into path, query and fragment; the path is percent-decoded as UTF-8 and must contain no `.` or `..` or empty segment and must resolve, from the source directory, to an existing file classified as an asset (the source path with groups removed, not a page, CSS or JS file).
- **anchor**: The start of the `url(` token (or of the string in `image-set()` or `-webkit-image-set()`).
- **actual**: The URL as written.
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it.","The rule cannot be turned off or approved. `javascript:` and `vbscript:` URLs are also reported by `css/no-legacy-exec`."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{background:url(/img/a.png)}",
    "files": {
      "img/a.png": "(binary file)"
    },
    "valid": true,
    "note": "Existing asset."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{background:url(/img/a.png?v=1#x)}",
    "files": {
      "img/a.png": "(binary file)"
    },
    "valid": true,
    "note": "Query and fragment are ignored for existence."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{background:url(/%69mg/a.png)}",
    "files": {
      "img/a.png": "(binary file)"
    },
    "valid": true,
    "note": "The path is percent-decoded."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{background:url(/img/missing.png)}",
    "files": {
      "img/a.png": "(binary file)"
    },
    "valid": false,
    "count": 1,
    "note": "No such file."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{background:url(https://example.com/a.png)}",
    "valid": false,
    "count": 1,
    "note": "External URL; no allow list applies."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{background:url(//example.com/a.png)}",
    "valid": false,
    "count": 1,
    "note": "Scheme-relative external URL."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{background:url(img/a.png)}",
    "files": {
      "img/a.png": "(binary file)"
    },
    "valid": false,
    "count": 1,
    "note": "A relative reference: CSS is written with `/`-rooted paths."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{background:url(/img/../img/a.png)}",
    "files": {
      "img/a.png": "(binary file)"
    },
    "valid": false,
    "count": 1,
    "note": "Dot segments."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{background:url(/img//a.png)}",
    "files": {
      "img/a.png": "(binary file)"
    },
    "valid": false,
    "count": 1,
    "note": "Empty segment."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{background:url(mailto:a@example.com)}",
    "valid": false,
    "count": 1,
    "note": "Any scheme other than data: is reported."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{background:url(data:text/plain,abc)}",
    "valid": true,
    "note": "`data:` is accepted here; its size is `css/data-uri-size`'s."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{background:url(#clip)}",
    "valid": true,
    "note": "A fragment-only reference to the same document."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{background:url(/index.css)}",
    "valid": false,
    "count": 1,
    "note": "A CSS file is not an asset."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{background:url(\"\")}",
    "valid": false,
    "count": 1,
    "note": "An empty URL."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{background-image:image-set(\"/img/missing.png\" 1x)}",
    "valid": false,
    "count": 1,
    "note": "Strings in image-set() are URLs."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{background-image:-webkit-image-set(\"/img/missing.png\" 1x)}",
    "valid": false,
    "count": 1,
    "note": "Strings in -webkit-image-set() are URLs too."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{background:url(tel:+15555550100)}",
    "valid": false,
    "count": 1,
    "note": "`tel:` is not skipped in CSS: it is another scheme."
  }
]
```

## css/z-index

- Axis: css
- Stop class: C
- Check stage: source

`z-index` above 100 (standard); at strict only `var(--z-*)` is allowed.

### Level defaults

```json
{
  "relaxed": null,
  "standard": {
    "max": 100
  },
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "max": {
      "type": "integer",
      "minimum": 0
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: `z-index` declarations in style rules and keyframe rules of every source CSS file.
- **counting**: One diagnostic per declaration.
- **normalization**: Keywords compare case-insensitively; `!important` is ignored. An integer literal is `[+-]?[0-9]+`.
- **boundary**: Standard: only integer literals are measured; violation when the integer is greater than `max` (equal passes, negatives pass). `auto`, CSS-wide keywords, `var()` and other expressions are not measured. Strict: the value must be `auto`, a CSS-wide keyword, or a single `var()` whose name starts with `--z-` (a fallback, if present, must itself be such a `var()`); everything else violates, including every integer literal; `max` has no effect at strict and is not accepted there.
- **anchor**: The start of the value.
- **actual**: Standard: the integer as a string; strict: the value text.
- **expected**: Standard: `<= <max>`; strict: "var(--z-*)".
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{z-index:100}",
    "valid": true,
    "note": "z-index: 100."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{z-index:101}",
    "valid": false,
    "count": 1,
    "note": "z-index: 101."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{z-index:-1}",
    "valid": true,
    "note": "z-index: -1."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{z-index:auto}",
    "valid": true,
    "note": "z-index: auto."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{z-index:var(--z-a)}",
    "valid": true,
    "note": "z-index: var(--z-a)."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{z-index:inherit}",
    "valid": true,
    "note": "z-index: inherit."
  },
  {
    "level": "standard",
    "options": {
      "max": 10
    },
    "file": "index.css",
    "input": "a{z-index:11}",
    "valid": false,
    "count": 1,
    "note": "Limit lowered by option."
  },
  {
    "level": "standard",
    "options": {
      "max": 10
    },
    "file": "index.css",
    "input": "a{z-index:10}",
    "valid": true,
    "note": "Equal to the limit."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{z-index:calc(1 + 1)}",
    "valid": true,
    "note": "Only integer literals are measured at standard."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a{z-index:1}",
    "valid": false,
    "count": 1,
    "note": "Integers are not allowed at strict."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a{z-index:var(--z-modal)}",
    "valid": true,
    "note": "The only accepted form."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a{z-index:var(--index)}",
    "valid": false,
    "count": 1,
    "note": "Name does not start with `--z-`."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a{z-index:var(--z-modal,10)}",
    "valid": false,
    "count": 1,
    "note": "A literal fallback is not allowed."
  },
  {
    "level": "strict",
    "file": "index.css",
    "input": "a{z-index:auto}",
    "valid": true,
    "note": "Keyword."
  }
]
```

## css/zero-unit

- Axis: css
- Stop class: C
- Check stage: source

A zero length written with a unit (`0px`) instead of `0`.

### Level defaults

```json
{
  "relaxed": null,
  "standard": {},
  "strict": {}
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Dimension tokens with a length unit in declaration values of every source CSS file. Length units: em, rem, ex, rex, cap, rcap, ch, rch, ic, ric, lh, rlh, vw, vh, vi, vb, vmin, vmax, svw, svh, svi, svb, svmin, svmax, lvw, lvh, lvi, lvb, lvmin, lvmax, dvw, dvh, dvi, dvb, dvmin, dvmax, cqw, cqh, cqi, cqb, cqmin, cqmax, px, cm, mm, Q, in, pt, pc.
- **counting**: One diagnostic per token.
- **normalization**: A number is zero when its numeric value is 0 (`0`, `0.0`, `00`, `-0`, `0e0`). Units compare ASCII case-insensitively.
- **boundary**: Not reported: `%`, time, angle, resolution and flex units; anything inside math functions (`calc()`, `min()`, `max()`, `clamp()`, `round()`, ...); values of custom properties (`--*`) and the `initial-value` descriptor of `@property`; the `flex` shorthand. At-rule preludes (`@media`) are not scanned.
- **anchor**: The start of the token.
- **actual**: The token as written.
- **expected**: "0"
- **notes**: ["A file that has a css/syntax violation receives no other rule of this file type, so this rule never reports on it."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{margin:0px}",
    "valid": false,
    "count": 1,
    "note": "Zero with a length unit."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{margin:0}",
    "valid": true,
    "note": "Unitless."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{margin:0%}",
    "valid": true,
    "note": "Percent is not a length."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{margin:0s}",
    "valid": true,
    "note": "Time."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{margin:0deg}",
    "valid": true,
    "note": "Angle."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{margin:0fr}",
    "valid": true,
    "note": "Flex."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{margin:0.0em}",
    "valid": false,
    "count": 1,
    "note": "Zero with a decimal."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{margin:-0px}",
    "valid": false,
    "count": 1,
    "note": "Negative zero."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{margin:0PX}",
    "valid": false,
    "count": 1,
    "note": "Upper-case unit."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{width:calc(0px + 1rem)}",
    "valid": true,
    "note": "Unitless zero is invalid inside math functions."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{--gap:0px}",
    "valid": true,
    "note": "Custom property values are exempt."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{flex:1 1 0px}",
    "valid": true,
    "note": "The `flex` shorthand is exempt."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{margin:0px 0em}",
    "valid": false,
    "count": 2,
    "note": "Each token is reported."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{margin:var(--g,0px)}",
    "valid": false,
    "count": 1,
    "note": "A var() fallback is a normal value position."
  },
  {
    "level": "standard",
    "file": "index.css",
    "input": "a{margin:10px}",
    "valid": true,
    "note": "Not zero."
  }
]
```
