# html rules

## a11y/accesskey

- Axis: a11y
- Stop class: C
- Check stage: source

Reports any element that has an `accesskey` attribute.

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

- **targets**: Every element in the HTML namespace of every source HTML file (pages, layouts, parts) that has an `accesskey` attribute. Elements in SVG or MathML are not checked.
- **counting**: One diagnostic per element with the attribute. Elements inside `<template>` content are checked as well (stage source).
- **normalization**: None. The attribute is reported by its presence, whatever its value (an empty `accesskey=""` is reported).
- **boundary**: Presence only; there is no threshold.
- **anchor**: The `accesskey` attribute, from the first character of the attribute name to the end of its value (including the closing quote).
- **notes**: ["Unused-part rules do not matter here: stage source applies to every recognized file, including parts that are never included.","Examples are built on the base fixture (`exampleBase` in meta.json): `files` entries replace or add base files, a `null` value removes one, and `count` is the number of diagnostics of the rule under test only."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<a href=\"/\" accesskey=\"s\">Search</a>",
    "valid": false,
    "count": 1,
    "note": "A single accesskey is reported."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<a href=\"/\" accesskey=\"\">Search</a><button accesskey=\"b\">Go</button>",
    "valid": false,
    "count": 2,
    "note": "An empty value is still reported; each element counts once."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<a href=\"/\">Search</a>",
    "valid": true,
    "note": "No accesskey."
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Example</title>\n<a href=\"/\" accesskey=\"s\">Search</a>",
    "valid": true,
    "note": "The rule is off at relaxed."
  }
]
```

## a11y/aria-hidden-focusable

- Axis: a11y
- Stop class: C
- Check stage: composed

Reports tabbable elements that are inside an element with aria-hidden="true" (or are such an element).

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

- **targets**: Every tabbable element (defined in notes) of the composed page that has an inclusive ancestor (itself or any ancestor) with `aria-hidden="true"`.
- **counting**: One diagnostic per tabbable element, even when several ancestors are aria-hidden. Non-tabbable descendants are not reported.
- **normalization**: The `aria-hidden` value must be exactly `true` (case-sensitive); any other value does not hide.
- **boundary**: Presence only; there is no threshold.
- **anchor**: The start tag of the tabbable element (from `<` to `>`). locations also gets the start tag of the nearest aria-hidden inclusive ancestor as the second location.
- **notes**: ["Tabbable element (static focusability): not hidden, not inside an element with the `inert` attribute, not `disabled` (`button`, `input`, `select`, `textarea`, or inside a disabled `fieldset` other than its first `legend`), and either (a) it has a `tabindex` attribute whose value parses as an integer (HTML rules for parsing integers) that is 0 or greater, or (b) it has no such `tabindex` attribute and is one of: `a[href]`, `area[href]`, `button`, `input` (not type=hidden), `select`, `textarea`, `summary` that is the first `summary` child of a `details`, `audio[controls]`, `video[controls]`, or any element whose `contenteditable` is empty, `true` or `plaintext-only`. An element with a negative `tabindex` is never tabbable.","A negative `tabindex` removes an element from sequential focus, so `tabindex=\"-1\"` inside an aria-hidden subtree is the accepted way to keep it focus-free (an `inert` ancestor is another).","`input type=hidden` is not tabbable. Tabbability is evaluated without CSS.","Examples are built on the base fixture (`exampleBase` in meta.json): `files` entries replace or add base files, a `null` value removes one, and `count` is the number of diagnostics of the rule under test only."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Example</title>\n<div aria-hidden=\"true\"><a href=\"/\">Home</a></div>",
    "valid": false,
    "count": 1,
    "note": "A link inside an aria-hidden container."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<button aria-hidden=\"true\">Go</button>",
    "valid": false,
    "count": 1,
    "note": "The aria-hidden element itself is tabbable."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<div aria-hidden=\"true\"><div aria-hidden=\"true\"><a href=\"/\">Home</a></div></div>",
    "valid": false,
    "count": 1,
    "note": "Nested aria-hidden ancestors still give one diagnostic per focusable element."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<div aria-hidden=\"true\"><span tabindex=\"0\">x</span><a href=\"/\">Home</a></div>",
    "valid": false,
    "count": 2,
    "note": "A tabindex=0 span and a link are two elements."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<div aria-hidden=\"true\"><a href=\"/\" tabindex=\"-1\">Home</a></div>",
    "valid": true,
    "note": "tabindex=-1 is not tabbable."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<div aria-hidden=\"true\"><button disabled>Go</button><input type=\"hidden\" name=\"a\"></div>",
    "valid": true,
    "note": "Disabled and hidden inputs are not tabbable."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<div aria-hidden=\"true\" inert><a href=\"/\">Home</a></div>",
    "valid": true,
    "note": "An inert ancestor removes focusability."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<div aria-hidden=\"false\"><a href=\"/\">Home</a></div>",
    "valid": true,
    "note": "Only the exact value true hides."
  }
]
```

## a11y/aria-valid

- Axis: a11y
- Stop class: C
- Check stage: source

Reports unknown roles and aria-* attributes and wrongly typed aria values; from standard on also roles not permitted on the element and missing required aria attributes.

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

- **targets**: Every `role` attribute and every attribute whose name starts with `aria-` on every element of every source HTML file. Role permission and required-attribute checks (standard and strict only) apply to elements in the HTML namespace; elements in SVG and MathML accept any known role.
- **counting**: At most one diagnostic per attribute occurrence. For a `role` attribute the first failing check in this order is reported: (1) unknown role token, (2) the first known role token (the first token that is a known, non-abstract role) is not permitted on the element (standard, strict), (3) required attributes missing for that first known role token (standard, strict). For an `aria-*` attribute: (1) unknown attribute name, otherwise (2) invalid value for its type.
- **normalization**: Attribute names are ASCII-lowercased by the parser. `role` is split on ASCII whitespace; tokens are compared case-sensitively against the lowercase role names (`Button` is unknown). Value checks are case-sensitive and exact (`True` is invalid); values are not trimmed, so surrounding whitespace makes a token, integer or number value invalid.
- **boundary**: A role token is valid if it is in the role list. An integer or number at the stated limit is valid.
- **anchor**: The offending attribute, from the first character of its name to the end of its value (including the closing quote).
- **notes**: ["Known roles (WAI-ARIA 1.2, non-abstract): alert alertdialog application article banner blockquote button caption cell checkbox code columnheader combobox complementary contentinfo definition deletion dialog directory document emphasis feed figure form generic grid gridcell group heading img insertion link list listbox listitem log main marquee math menu menubar menuitem menuitemcheckbox menuitemradio meter navigation none note option paragraph presentation progressbar radio radiogroup region row rowgroup rowheader scrollbar search searchbox separator slider spinbutton status strong subscript superscript switch tab table tablist tabpanel term textbox time timer toolbar tooltip tree treegrid treeitem. Abstract roles (command, composite, input, landmark, range, roletype, section, sectionhead, select, structure, widget, window) and DPUB roles are unknown. An empty `role=\"\"` is not reported.","Known attributes (WAI-ARIA 1.2 states and properties): aria-activedescendant aria-atomic aria-autocomplete aria-busy aria-checked aria-colcount aria-colindex aria-colspan aria-controls aria-current aria-describedby aria-details aria-disabled aria-dropeffect aria-errormessage aria-expanded aria-flowto aria-grabbed aria-haspopup aria-hidden aria-invalid aria-keyshortcuts aria-label aria-labelledby aria-level aria-live aria-modal aria-multiline aria-multiselectable aria-orientation aria-owns aria-placeholder aria-posinset aria-pressed aria-readonly aria-relevant aria-required aria-roledescription aria-rowcount aria-rowindex aria-rowspan aria-selected aria-setsize aria-sort aria-valuemax aria-valuemin aria-valuenow aria-valuetext. Any other attribute starting with `aria-` is unknown.","Value types. true/false: aria-atomic, aria-busy, aria-disabled, aria-modal, aria-multiline, aria-multiselectable, aria-readonly, aria-required (values `true`|`false`). true/false/undefined: aria-expanded, aria-grabbed, aria-hidden, aria-selected (`true`|`false`|`undefined`). tristate: aria-checked, aria-pressed (`true`|`false`|`mixed`|`undefined`). Tokens: aria-autocomplete (`inline`|`list`|`both`|`none`), aria-current (`page`|`step`|`location`|`date`|`time`|`true`|`false`), aria-haspopup (`false`|`true`|`menu`|`listbox`|`tree`|`grid`|`dialog`), aria-invalid (`grammar`|`false`|`spelling`|`true`), aria-live (`assertive`|`off`|`polite`), aria-orientation (`horizontal`|`undefined`|`vertical`), aria-sort (`ascending`|`descending`|`none`|`other`). Token lists (space-separated, each from the set, at least one token): aria-dropeffect (`copy`|`execute`|`link`|`move`|`none`|`popup`), aria-relevant (`additions`|`all`|`removals`|`text`). Integers matching `^-?[0-9]+$`: aria-colcount, aria-colindex, aria-colspan, aria-level, aria-posinset, aria-rowcount, aria-rowindex, aria-rowspan, aria-setsize. Numbers matching `^-?(?:[0-9]+(?:\\.[0-9]+)?|\\.[0-9]+)$`: aria-valuemax, aria-valuemin, aria-valuenow. ID reference (one token without whitespace, non-empty): aria-activedescendant, aria-details, aria-errormessage. ID reference lists (any number of whitespace-separated tokens, may be empty): aria-controls, aria-describedby, aria-flowto, aria-labelledby, aria-owns. Free strings (any value, including empty): aria-keyshortcuts, aria-label, aria-placeholder, aria-roledescription, aria-valuetext. Whether an ID exists is checked by `html/id-reference`, not here.","Permitted roles (standard, strict), checked for the first known role token. An element's implicit role (table in notes below) is always permitted. Any role: `a` without `href`, abbr, address, b, bdi, bdo, blockquote, canvas, cite, code, data, del, dfn, div, em, figure, hgroup, i, ins, kbd, mark, output, p, pre, q, rp, rt, ruby, s, samp, slot, small, span, strong, sub, sup, table, tbody, td, tfoot, th, thead, time, tr, u, var, wbr. No role beyond the implicit one: area, base, body, caption, col, colgroup, datalist, dd, head, html, label, legend, link, main, map, meta, meter, noscript, optgroup, option, param, picture, progress, script, source, style, summary, template, textarea, title, track.","Restricted permitted roles: `a[href]` button, checkbox, menuitem, menuitemcheckbox, menuitemradio, option, radio, switch, tab, treeitem. article: application, document, feed, main, none, presentation, region. aside: feed, none, note, presentation, region, search. audio and video: application. br: none, presentation. button: checkbox, combobox, gridcell, link, menuitem, menuitemcheckbox, menuitemradio, option, radio, separator, slider, switch, tab, treeitem. details: group. dialog: alertdialog. dl: group, list, none, presentation. dt: listitem. embed and iframe: application, document, img, none, presentation. fieldset: none, presentation, radiogroup. figcaption: group, none, presentation. footer and header: group, none, presentation. form: none, presentation, search. h1-h6: none, presentation, tab. hr: none, presentation. img with a non-empty `alt` or no `alt`: button, checkbox, link, math, menuitem, menuitemcheckbox, menuitemradio, meter, option, progressbar, radio, scrollbar, separator, slider, switch, tab, treeitem; img with `alt=\"\"`: none, presentation. li: menuitem, menuitemcheckbox, menuitemradio, option, none, presentation, radio, separator, tab, treeitem. menu, ol, ul: directory, group, listbox, menu, menubar, none, presentation, radiogroup, tablist, toolbar, tree. nav: menu, menubar, none, presentation, tablist. object: application, document, img. search: form, group, none, presentation, region, search. section: alert, alertdialog, application, banner, complementary, contentinfo, dialog, document, feed, group, log, main, marquee, navigation, none, note, presentation, search, status, tabpanel. select (no `multiple`, no `size` greater than 1): menu; other select: none.","`input` by type: button, reset, submit (and image): checkbox, combobox, link, menuitem, menuitemcheckbox, menuitemradio, option, radio, switch, tab (image: link, menuitem, menuitemcheckbox, menuitemradio, radio, switch); checkbox: button, menuitemcheckbox, option, switch; radio: menuitemradio; text, search, tel, url, email without `list`: combobox, searchbox, spinbutton, textbox; with `list`: none beyond implicit; every other type (color, date, datetime-local, file, hidden, month, number, password, range, time, week): none beyond implicit.","Implicit roles (also used by `a11y/no-redundant-role`, context conditions ignored here): a[href] and area[href] link; article article; aside complementary; button button; datalist listbox; details group; dialog dialog; fieldset group; figure figure; footer contentinfo; form form; h1-h6 heading; header banner; hr separator; html document; img img (alt non-empty or absent) or presentation (alt empty); input button/image/reset/submit button, checkbox checkbox, radio radio, range slider, number spinbutton, search searchbox, text/email/tel/url textbox (combobox with `list`); li listitem; main main; menu list; meter meter; nav navigation; ol and ul list; optgroup group; option option; output status; progress progressbar; search search; section region; select listbox or combobox; table table; tbody/thead/tfoot rowgroup; td cell; textarea textbox; tr row.","Required attributes (standard, strict), checked for the first known role token when it is one of: checkbox, menuitemcheckbox, menuitemradio, radio, switch need `aria-checked`; combobox needs `aria-controls` and `aria-expanded`; heading needs `aria-level`; option needs `aria-selected`; scrollbar needs `aria-controls` and `aria-valuenow`; slider, spinbutton and meter need `aria-valuenow`; separator needs `aria-valuenow` only when the element has a `tabindex` attribute that parses as an integer. Presence of the attribute (any value) satisfies the requirement. Native host semantics also satisfy it: `aria-checked` by `input` of type checkbox or radio; `aria-level` by h1-h6; `aria-valuenow` by `input` of type range or number, `meter` and `progress`; `aria-selected` by `option`; `aria-controls` and `aria-expanded` by `select` and by `input` with a `list` attribute.","Behaviour by level: relaxed performs the name and value checks only (unknown role, unknown aria-* attribute, invalid value); standard and strict add the permission and required-attribute checks. Level changes nothing else.","Examples are built on the base fixture (`exampleBase` in meta.json): `files` entries replace or add base files, a `null` value removes one, and `count` is the number of diagnostics of the rule under test only."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Example</title>\n<div role=\"buton\">Go</div>",
    "valid": false,
    "count": 1,
    "note": "Unknown role token."
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Example</title>\n<div role=\"Button\">Go</div>",
    "valid": false,
    "count": 1,
    "note": "Role tokens are case-sensitive."
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Example</title>\n<div role=\"widget\">Go</div>",
    "valid": false,
    "count": 1,
    "note": "Abstract roles are unknown."
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Example</title>\n<div aria-foo=\"x\">Go</div>",
    "valid": false,
    "count": 1,
    "note": "Unknown aria attribute."
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Example</title>\n<div aria-hidden=\"yes\">Go</div>",
    "valid": false,
    "count": 1,
    "note": "Invalid true/false/undefined value."
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Example</title>\n<div role=\"heading\" aria-level=\"2.5\">Go</div>",
    "valid": false,
    "count": 1,
    "note": "aria-level must be an integer."
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Example</title>\n<div role=\"slider\">Go</div>",
    "valid": true,
    "note": "Required attributes are not checked at relaxed."
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Example</title>\n<ul role=\"button\"><li>Go</li></ul>",
    "valid": true,
    "note": "Role permission is not checked at relaxed."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<div role=\"slider\">Go</div>",
    "valid": false,
    "count": 1,
    "note": "slider without aria-valuenow."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<ul role=\"button\"><li>Go</li></ul>",
    "valid": false,
    "count": 1,
    "note": "button is not permitted on ul."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<div role=\"heading\">Go</div>",
    "valid": false,
    "count": 1,
    "note": "heading without aria-level."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<div role=\"heading\" aria-level=\"2\">Go</div>",
    "valid": true,
    "note": "Required attribute present."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<a href=\"/\" role=\"button\">Go</a>",
    "valid": true,
    "note": "button is permitted on a[href]."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<nav role=\"navigation\"><a href=\"/\">Home</a></nav>",
    "valid": true,
    "note": "An implicit role is permitted here (redundancy is a11y/no-redundant-role)."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<input type=\"checkbox\" role=\"switch\" aria-label=\"Wi-Fi\">",
    "valid": true,
    "note": "Native checkbox satisfies aria-checked."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<div aria-valuenow=\"-1.5\" role=\"progressbar\">x</div>",
    "valid": true,
    "note": "Numbers may be negative decimals."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<div role=\"buton button\">Go</div>",
    "valid": false,
    "count": 1,
    "note": "Every token is validated: the unknown first token is reported, once for the attribute."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<ul role=\"presentation button\"><li>Go</li></ul>",
    "valid": true,
    "note": "Permission is checked for the first known role token only (`presentation` is permitted on ul); the second token is known and not checked further."
  }
]
```

## a11y/autoplay

- Axis: a11y
- Stop class: C
- Check stage: source

Reports video and audio elements that have `autoplay` but not `muted`.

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

- **targets**: `video` and `audio` elements of every source HTML file.
- **counting**: One diagnostic per element that has the `autoplay` attribute and lacks the `muted` attribute.
- **normalization**: Both attributes are boolean: only presence matters, whatever the value (`autoplay="false"` still counts as present).
- **boundary**: Presence only; there is no threshold.
- **anchor**: The `autoplay` attribute, from the first character of its name to the end of its value.
- **notes**: ["`muted` on the element itself is the only exemption; a `muted` on a different element, or a `<source>`, is not.","Examples are built on the base fixture (`exampleBase` in meta.json): `files` entries replace or add base files, a `null` value removes one, and `count` is the number of diagnostics of the rule under test only."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Example</title>\n<video src=\"/a.mp4\" autoplay></video>",
    "valid": false,
    "count": 1,
    "note": "autoplay without muted."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<audio src=\"/a.mp3\" autoplay=\"false\"></audio>",
    "valid": false,
    "count": 1,
    "note": "The value is irrelevant; autoplay is present."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<video src=\"/a.mp4\" autoplay muted></video>",
    "valid": true,
    "note": "muted present."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<video src=\"/a.mp4\" autoplay=\"\" muted=\"\"></video>",
    "valid": true,
    "note": "Empty attribute values are present."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<video src=\"/a.mp4\" controls></video>",
    "valid": true,
    "note": "No autoplay."
  }
]
```

## a11y/button-name

- Axis: a11y
- Stop class: C
- Check stage: composed

Reports buttons (button elements and elements with role=button) that have no accessible name.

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

- **targets**: Every `button` element and every element whose `role` attribute has the first token `button` (compared case-sensitively), except `input` (covered by `a11y/control-name`) and `a[href]` (covered by `a11y/link-name`), on the composed page. Hidden elements are not checked.
- **counting**: One diagnostic per target element whose accessible name (defined in notes) is empty.
- **normalization**: Names are normalized as described in notes before the emptiness test.
- **boundary**: A name with at least one remaining character is valid; there is no length threshold.
- **anchor**: The start tag of the element (from `<` to `>`).
- **notes**: ["Accessible name = static subset of Accessible Name and Description Computation 1.2, computed on the composed page for element E.","(1) If E has `aria-labelledby` and the computation is not already inside an aria-labelledby traversal: split the value on ASCII whitespace, resolve each token to the first element in tree order whose `id` equals it (unresolved tokens are skipped), take the text alternative of each referenced element R (R's own hidden state is ignored but its hidden descendants are skipped; R's own `aria-labelledby` is ignored; R's non-empty `aria-label` is used, otherwise R's content as in step 4), and join the results with one space. If the normalized result is non-empty it is the name; otherwise continue with step 2.","(2) E's `aria-label` when non-empty after normalization.","(3) Native source: `input type=button` uses `value`; `input type=image` uses `alt`; `input type=submit|reset` uses `value` and, when `value` is absent or empty, has the default name (\"Submit\"/\"Reset\"), which counts as a non-empty name. Then, for `input` (types other than submit and reset), `select`, `textarea` and `button`, the texts of all associated `<label>` elements in tree order joined with one space. A label labels E when it has `for` equal to E's `id` and E is the first element in tree order with that id, or when it has no `for` and E is the first labelable descendant of the label (labelable: `button`, `input` other than type=hidden, `meter`, `output`, `progress`, `select`, `textarea`). A label's text is its content computed as in step 4, with E and E's descendants excluded.","(4) Name from content, used for `button`, `a[href]`, `h1`-`h6`, elements whose role is button, link or heading, every referenced element and every label: concatenate the contributions of the child nodes in order. A text node contributes its text with character references decoded. A comment contributes nothing. A hidden element contributes nothing. An element contributes its `aria-label` when non-empty after normalization; otherwise `img` contributes its non-empty `alt`, `svg` the text content of its first direct child `title`, `br` one space, `input`/`select`/`textarea`/`video`/`audio`/`canvas`/`iframe`/`object`/`embed` nothing, and any other element the concatenation of its children. A child's own `aria-labelledby` is not followed. These elements additionally contribute one space before and after their contribution: address, article, aside, blockquote, details, dd, div, dl, dt, fieldset, figcaption, figure, footer, form, h1-h6, header, hr, li, main, nav, ol, p, pre, section, summary, table, tbody, td, tfoot, th, thead, tr, ul.","(5) Otherwise the name is the empty string. The `title` attribute and `placeholder` are never name sources (the tooltip step of the algorithm is deliberately not applied).","Normalization of a text alternative: replace every run of Unicode White_Space characters with one space and trim. A name is empty when nothing remains after removing U+200B, U+200C, U+200D, U+2060 and U+FEFF as well.","Hidden: an element is hidden when it or any ancestor has the `hidden` attribute (any value) or `aria-hidden` with the exact value `true`; `<input type=\"hidden\">` is always hidden; the content of `<template>` and of `<noscript>` is part of the tree and is inspected (scripting is disabled, so noscript content is parsed as markup). CSS (`display`, `visibility`, `opacity`) is never evaluated.","Examples are built on the base fixture (`exampleBase` in meta.json): `files` entries replace or add base files, a `null` value removes one, and `count` is the number of diagnostics of the rule under test only."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Example</title>\n<button></button>",
    "valid": false,
    "count": 1,
    "note": "No content."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<button><span aria-hidden=\"true\">x</span></button>",
    "valid": false,
    "count": 1,
    "note": "Hidden content does not name."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<button title=\"Close\"></button>",
    "valid": false,
    "count": 1,
    "note": "title is not a name source."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<div role=\"button\" tabindex=\"0\"></div>",
    "valid": false,
    "count": 1,
    "note": "role=button is a target."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<button>Save</button>",
    "valid": true,
    "note": "Text content."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<button aria-label=\"Close\">x</button>",
    "valid": true,
    "note": "aria-label."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<button><img src=\"/i.png\" alt=\"Close\"></button>",
    "valid": true,
    "note": "Image alt contributes."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<span id=\"l\">Go</span><button aria-labelledby=\"l\"></button>",
    "valid": true,
    "note": "aria-labelledby resolves to a non-empty text."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<button hidden></button>",
    "valid": true,
    "note": "Hidden elements are not checked."
  }
]
```

## a11y/control-name

- Axis: a11y
- Stop class: C
- Check stage: composed

Reports input, select and textarea elements that have no accessible name.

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

- **targets**: `input` (except `type=hidden`), `select` and `textarea` elements of the composed page. Hidden elements are not checked.
- **counting**: One diagnostic per target whose accessible name (defined in notes) is empty.
- **normalization**: Names are normalized as described in notes before the emptiness test.
- **boundary**: A name with at least one remaining character is valid.
- **anchor**: The start tag of the element (from `<` to `>`).
- **notes**: ["Accessible name = static subset of Accessible Name and Description Computation 1.2, computed on the composed page for element E.","(1) If E has `aria-labelledby` and the computation is not already inside an aria-labelledby traversal: split the value on ASCII whitespace, resolve each token to the first element in tree order whose `id` equals it (unresolved tokens are skipped), take the text alternative of each referenced element R (R's own hidden state is ignored but its hidden descendants are skipped; R's own `aria-labelledby` is ignored; R's non-empty `aria-label` is used, otherwise R's content as in step 4), and join the results with one space. If the normalized result is non-empty it is the name; otherwise continue with step 2.","(2) E's `aria-label` when non-empty after normalization.","(3) Native source: `input type=button` uses `value`; `input type=image` uses `alt`; `input type=submit|reset` uses `value` and, when `value` is absent or empty, has the default name (\"Submit\"/\"Reset\"), which counts as a non-empty name. Then, for `input` (types other than submit and reset), `select`, `textarea` and `button`, the texts of all associated `<label>` elements in tree order joined with one space. A label labels E when it has `for` equal to E's `id` and E is the first element in tree order with that id, or when it has no `for` and E is the first labelable descendant of the label (labelable: `button`, `input` other than type=hidden, `meter`, `output`, `progress`, `select`, `textarea`). A label's text is its content computed as in step 4, with E and E's descendants excluded.","(4) Name from content, used for `button`, `a[href]`, `h1`-`h6`, elements whose role is button, link or heading, every referenced element and every label: concatenate the contributions of the child nodes in order. A text node contributes its text with character references decoded. A comment contributes nothing. A hidden element contributes nothing. An element contributes its `aria-label` when non-empty after normalization; otherwise `img` contributes its non-empty `alt`, `svg` the text content of its first direct child `title`, `br` one space, `input`/`select`/`textarea`/`video`/`audio`/`canvas`/`iframe`/`object`/`embed` nothing, and any other element the concatenation of its children. A child's own `aria-labelledby` is not followed. These elements additionally contribute one space before and after their contribution: address, article, aside, blockquote, details, dd, div, dl, dt, fieldset, figcaption, figure, footer, form, h1-h6, header, hr, li, main, nav, ol, p, pre, section, summary, table, tbody, td, tfoot, th, thead, tr, ul.","(5) Otherwise the name is the empty string. The `title` attribute and `placeholder` are never name sources (the tooltip step of the algorithm is deliberately not applied).","Normalization of a text alternative: replace every run of Unicode White_Space characters with one space and trim. A name is empty when nothing remains after removing U+200B, U+200C, U+200D, U+2060 and U+FEFF as well.","Hidden: an element is hidden when it or any ancestor has the `hidden` attribute (any value) or `aria-hidden` with the exact value `true`; `<input type=\"hidden\">` is always hidden; the content of `<template>` and of `<noscript>` is part of the tree and is inspected (scripting is disabled, so noscript content is parsed as markup). CSS (`display`, `visibility`, `opacity`) is never evaluated.","`placeholder` and `title` are not name sources. `input type=submit` and `type=reset` always have a name; `input type=button` needs `value` or another source.","Examples are built on the base fixture (`exampleBase` in meta.json): `files` entries replace or add base files, a `null` value removes one, and `count` is the number of diagnostics of the rule under test only."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Example</title>\n<input type=\"text\" name=\"q\">",
    "valid": false,
    "count": 1,
    "note": "No label."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<input type=\"text\" name=\"q\" placeholder=\"Search\">",
    "valid": false,
    "count": 1,
    "note": "placeholder does not name."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<input type=\"text\" name=\"q\" title=\"Search\">",
    "valid": false,
    "count": 1,
    "note": "title does not name."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<select name=\"s\"><option>A</option></select>",
    "valid": false,
    "count": 1,
    "note": "select without label."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<input type=\"button\">",
    "valid": false,
    "count": 1,
    "note": "Button input without value."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<label for=\"n\"> </label><input id=\"n\" type=\"text\">",
    "valid": false,
    "count": 1,
    "note": "The label has no text."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<label for=\"n\">Name</label><input id=\"n\" type=\"text\">",
    "valid": true,
    "note": "Label by for."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<label>Name <input type=\"text\"></label>",
    "valid": true,
    "note": "Wrapping label."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<input type=\"hidden\" name=\"a\"><input type=\"submit\"><input type=\"image\" src=\"/a.png\" alt=\"Go\">",
    "valid": true,
    "note": "Hidden, submit and image-with-alt need no further name."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<textarea aria-label=\"Note\"></textarea>",
    "valid": true,
    "note": "aria-label."
  }
]
```

## a11y/heading-nonempty

- Axis: a11y
- Stop class: C
- Check stage: composed

Reports headings whose accessible name is empty.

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

- **targets**: `h1`-`h6` elements and elements whose first valid role token is `heading`, on the composed page, except when an `h1`-`h6` has a first role token of `none` or `presentation`. Hidden elements are not checked.
- **counting**: One diagnostic per heading whose accessible name is empty.
- **normalization**: Names are normalized as described in notes. Headings are named by `aria-labelledby`, `aria-label`, then their content.
- **boundary**: A name with at least one remaining character is valid.
- **anchor**: The start tag of the heading element (from `<` to `>`).
- **notes**: ["Accessible name = static subset of Accessible Name and Description Computation 1.2, computed on the composed page for element E.","(1) If E has `aria-labelledby` and the computation is not already inside an aria-labelledby traversal: split the value on ASCII whitespace, resolve each token to the first element in tree order whose `id` equals it (unresolved tokens are skipped), take the text alternative of each referenced element R (R's own hidden state is ignored but its hidden descendants are skipped; R's own `aria-labelledby` is ignored; R's non-empty `aria-label` is used, otherwise R's content as in step 4), and join the results with one space. If the normalized result is non-empty it is the name; otherwise continue with step 2.","(2) E's `aria-label` when non-empty after normalization.","(3) Native source: `input type=button` uses `value`; `input type=image` uses `alt`; `input type=submit|reset` uses `value` and, when `value` is absent or empty, has the default name (\"Submit\"/\"Reset\"), which counts as a non-empty name. Then, for `input` (types other than submit and reset), `select`, `textarea` and `button`, the texts of all associated `<label>` elements in tree order joined with one space. A label labels E when it has `for` equal to E's `id` and E is the first element in tree order with that id, or when it has no `for` and E is the first labelable descendant of the label (labelable: `button`, `input` other than type=hidden, `meter`, `output`, `progress`, `select`, `textarea`). A label's text is its content computed as in step 4, with E and E's descendants excluded.","(4) Name from content, used for `button`, `a[href]`, `h1`-`h6`, elements whose role is button, link or heading, every referenced element and every label: concatenate the contributions of the child nodes in order. A text node contributes its text with character references decoded. A comment contributes nothing. A hidden element contributes nothing. An element contributes its `aria-label` when non-empty after normalization; otherwise `img` contributes its non-empty `alt`, `svg` the text content of its first direct child `title`, `br` one space, `input`/`select`/`textarea`/`video`/`audio`/`canvas`/`iframe`/`object`/`embed` nothing, and any other element the concatenation of its children. A child's own `aria-labelledby` is not followed. These elements additionally contribute one space before and after their contribution: address, article, aside, blockquote, details, dd, div, dl, dt, fieldset, figcaption, figure, footer, form, h1-h6, header, hr, li, main, nav, ol, p, pre, section, summary, table, tbody, td, tfoot, th, thead, tr, ul.","(5) Otherwise the name is the empty string. The `title` attribute and `placeholder` are never name sources (the tooltip step of the algorithm is deliberately not applied).","Normalization of a text alternative: replace every run of Unicode White_Space characters with one space and trim. A name is empty when nothing remains after removing U+200B, U+200C, U+200D, U+2060 and U+FEFF as well.","Hidden: an element is hidden when it or any ancestor has the `hidden` attribute (any value) or `aria-hidden` with the exact value `true`; `<input type=\"hidden\">` is always hidden; the content of `<template>` and of `<noscript>` is part of the tree and is inspected (scripting is disabled, so noscript content is parsed as markup). CSS (`display`, `visibility`, `opacity`) is never evaluated.","The textual-emptiness rule `html/no-empty-element` is separate; this rule also reports headings whose children contribute nothing to the name (for example only hidden content).","Examples are built on the base fixture (`exampleBase` in meta.json): `files` entries replace or add base files, a `null` value removes one, and `count` is the number of diagnostics of the rule under test only."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Example</title>\n<h2></h2>",
    "valid": false,
    "count": 1,
    "note": "Empty heading."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<h2> \n </h2>",
    "valid": false,
    "count": 1,
    "note": "Whitespace only."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<h2><span aria-hidden=\"true\">x</span></h2>",
    "valid": false,
    "count": 1,
    "note": "Hidden content does not name."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<div role=\"heading\" aria-level=\"2\"></div>",
    "valid": false,
    "count": 1,
    "note": "role=heading is a target."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<h2>Title</h2>",
    "valid": true,
    "note": "Text."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<h2><img src=\"/a.png\" alt=\"Logo\"></h2>",
    "valid": true,
    "note": "Image alt contributes."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<h2 hidden></h2>",
    "valid": true,
    "note": "Hidden headings are not checked."
  }
]
```

## a11y/img-alt

- Axis: a11y
- Stop class: C
- Check stage: source

Reports img elements that have no alt attribute; an empty alt marks the image as decorative and is accepted.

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

- **targets**: Every `img` element of every source HTML file, hidden or not.
- **counting**: One diagnostic per `img` without an `alt` attribute.
- **normalization**: None. The value is not examined: `alt=""`, `alt` (no value) and whitespace-only values all count as present.
- **boundary**: Presence only; there is no threshold.
- **anchor**: The start tag of the `img` element (from `<` to `>`).
- **notes**: ["`role=\"presentation\"` or `aria-hidden` does not replace `alt`. The quality of the text is checked by `a11y/img-alt-quality`.","Examples are built on the base fixture (`exampleBase` in meta.json): `files` entries replace or add base files, a `null` value removes one, and `count` is the number of diagnostics of the rule under test only."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Example</title>\n<img src=\"/a.png\">",
    "valid": false,
    "count": 1,
    "note": "No alt."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<img src=\"/a.png\"><img src=\"/b.png\" role=\"presentation\">",
    "valid": false,
    "count": 2,
    "note": "role does not replace alt."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<img src=\"/a.png\" alt=\"A cat\">",
    "valid": true,
    "note": "alt with text."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<img src=\"/a.png\" alt=\"\">",
    "valid": true,
    "note": "Empty alt = decorative."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<img src=\"/a.png\" alt>",
    "valid": true,
    "note": "Valueless alt is present."
  }
]
```

## a11y/img-alt-quality

- Axis: a11y
- Stop class: C
- Check stage: source

Reports alt text that looks like a file name or starts with a filler word such as "image"; at strict also alt text longer than maxLength code points.

### Level defaults

```json
{
  "relaxed": null,
  "standard": {
    "words": [
      "画像",
      "image"
    ]
  },
  "strict": {
    "words": [
      "画像",
      "image"
    ],
    "maxLength": 125
  }
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "words": {
      "type": "array",
      "items": {
        "type": "string",
        "minLength": 1
      }
    },
    "maxLength": {
      "type": "integer",
      "minimum": 0
    }
  }
}
```

### Judgment specification

- **targets**: `img` elements of every source HTML file that have an `alt` attribute whose normalized value is non-empty.
- **counting**: Up to two diagnostics per `img`: one "pattern" diagnostic when the normalized alt looks like a file name or starts with a word of `words`; and (only when the level has `maxLength`) one "length" diagnostic when it is too long. Each check is independent.
- **normalization**: Normalized alt: replace each run of Unicode White_Space with one space, trim, then `toLowerCase()` for the pattern check (the length is counted on the normalized text before lowercasing, in Unicode code points). `words` entries are lowercased the same way before use. An empty normalized alt is never reported.
- **boundary**: Length: `maxLength` itself is valid; one more code point is a violation.
- **anchor**: The `alt` attribute, from the first character of its name to the end of its value.
- **actual**: For the length diagnostic, the code point count as a decimal string. For the pattern diagnostic: null.
- **expected**: For the length diagnostic, `<= ` followed by `maxLength` (for example `<= 125`). For the pattern diagnostic: null.
- **notes**: ["File-name-like: the normalized lowercase alt matches `^[^\\s/\\\\]+\\.(?:apng|avif|bmp|gif|heic|ico|jpe?g|png|svg|tiff?|webp)$` (a single token that is a file name with an image extension), or `^(?:img|dsc|dscn|dscf|pxl|screenshot)[-_]?[0-9][0-9_-]*(?:\\.[a-z0-9]+)?$` (camera and screenshot names such as `img_0001`, `dsc01234.jpg`, `screenshot-2024-01-02`).","Starts with a word: a `words` entry W matches when the normalized lowercase alt starts with W and either the alt equals W, or W ends with a character that is not in [a-z0-9], or the next character after W is not in [a-z0-9]. So `image of a cat`, `image: cat` and `image` match the word `image`, while `imagery` and `image2` do not (`image2.png` is caught by the file-name pattern). Non-ASCII words such as `画像` match as plain prefixes.","`words` replaces the whole default list when set (arrays are not merged). `maxLength` exists only at strict; at standard the length is not checked.","`alt=\"\"` and whitespace-only alt belong to `a11y/img-alt` semantics (decorative) and are skipped here.","At relaxed the rule is off.","Examples are built on the base fixture (`exampleBase` in meta.json): `files` entries replace or add base files, a `null` value removes one, and `count` is the number of diagnostics of the rule under test only."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<img src=\"/a.png\" alt=\"photo.JPG\">",
    "valid": false,
    "count": 1,
    "note": "File name with extension, case-insensitive."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<img src=\"/a.png\" alt=\"IMG_0001\">",
    "valid": false,
    "count": 1,
    "note": "Camera name."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<img src=\"/a.png\" alt=\"  Image of   a cat \">",
    "valid": false,
    "count": 1,
    "note": "Starts with the word image after normalization."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<img src=\"/a.png\" alt=\"画像\">",
    "valid": false,
    "count": 1,
    "note": "Japanese default word."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<img src=\"/a.png\" alt=\"Imagery of a city\">",
    "valid": true,
    "note": "The word boundary: imagery is not the word image."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<img src=\"/a.png\" alt=\"A cat on a sofa\">",
    "valid": true,
    "note": "Descriptive alt."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<img src=\"/a.png\" alt=\"cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cdd\">",
    "valid": true,
    "note": "Standard has no length check (127 code points)."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<img src=\"/a.png\" alt=\"cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat c\">",
    "valid": true,
    "note": "Exactly 125 code points is valid at strict."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<img src=\"/a.png\" alt=\"cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat cat ca\">",
    "valid": false,
    "count": 1,
    "note": "126 code points exceeds 125."
  },
  {
    "level": "standard",
    "options": {
      "words": [
        "photo"
      ]
    },
    "file": "index.html",
    "input": "<title>Example</title>\n<img src=\"/a.png\" alt=\"photo\">",
    "valid": false,
    "count": 1,
    "note": "A custom words list replaces the default."
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Example</title>\n<img src=\"/a.png\" alt=\"photo.jpg\">",
    "valid": true,
    "note": "Off at relaxed."
  }
]
```

## a11y/landmark-name

- Axis: a11y
- Stop class: C
- Check stage: composed

Reports landmarks of the same kind that appear more than once without a name or with the same name.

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

- **targets**: Landmark elements of the composed page that are not hidden, of the kinds banner, complementary, contentinfo, form, navigation, region and search (`main` is excluded; `html/single-main` handles it).
- **counting**: Landmarks are grouped by kind. In a group with two or more members, one diagnostic per landmark with an empty name, and one diagnostic per landmark after the first (document order) whose name equals the name of an earlier landmark of the same kind. A landmark with an empty name gets only the unnamed diagnostic. Groups of one landmark produce nothing. For form and region only named elements are landmarks, so unnamed `form`/`section` are neither counted nor reported.
- **normalization**: The name of a landmark is computed from steps 1 and 2 of the accessible name computation only (`aria-labelledby` then `aria-label`; never content, never `title`), normalized as described, and compared after `toLowerCase()`.
- **boundary**: Two landmarks of one kind are the smallest group that is checked; a single landmark is always valid.
- **anchor**: The start tag of the offending landmark element. For a duplicate-name diagnostic locations is [that landmark, the first landmark with that name].
- **notes**: ["Kind of an element: the first token of `role` that is a landmark role (banner, complementary, contentinfo, form, navigation, region, search, main) decides the kind; a first valid non-landmark token (for example `none`) makes it a non-landmark. Without a `role` attribute: `header` is banner and `footer` is contentinfo when they have no ancestor among article, aside, main, nav, section; `aside` is complementary; `nav` is navigation; `search` is search; `form` is form and `section` is region only when their name is non-empty.","Composition is applied first, so landmarks in layouts and parts are counted together with the page's own.","(1) If E has `aria-labelledby` and the computation is not already inside an aria-labelledby traversal: split the value on ASCII whitespace, resolve each token to the first element in tree order whose `id` equals it (unresolved tokens are skipped), take the text alternative of each referenced element R (R's own hidden state is ignored but its hidden descendants are skipped; R's own `aria-labelledby` is ignored; R's non-empty `aria-label` is used, otherwise R's content as in step 4), and join the results with one space. If the normalized result is non-empty it is the name; otherwise continue with step 2.","(2) E's `aria-label` when non-empty after normalization.","Hidden: an element is hidden when it or any ancestor has the `hidden` attribute (any value) or `aria-hidden` with the exact value `true`; `<input type=\"hidden\">` is always hidden; the content of `<template>` and of `<noscript>` is part of the tree and is inspected (scripting is disabled, so noscript content is parsed as markup). CSS (`display`, `visibility`, `opacity`) is never evaluated.","Examples are built on the base fixture (`exampleBase` in meta.json): `files` entries replace or add base files, a `null` value removes one, and `count` is the number of diagnostics of the rule under test only."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<nav><a href=\"/\">Home</a></nav><nav><a href=\"/\">Docs</a></nav>",
    "valid": false,
    "count": 2,
    "note": "Two unnamed navs are two diagnostics."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<nav aria-label=\"Main\"><a href=\"/\">Home</a></nav><nav><a href=\"/\">Docs</a></nav>",
    "valid": false,
    "count": 1,
    "note": "Only the unnamed one is reported."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<nav aria-label=\"Main\"><a href=\"/\">Home</a></nav><nav aria-label=\"main\"><a href=\"/\">Docs</a></nav>",
    "valid": false,
    "count": 1,
    "note": "Names are compared case-insensitively; the second occurrence is reported."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<section aria-label=\"A\">a</section><section aria-label=\"A\">b</section>",
    "valid": false,
    "count": 1,
    "note": "Two named regions with the same name."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<aside>a</aside><aside>b</aside>",
    "valid": false,
    "count": 2,
    "note": "Unnamed complementary landmarks."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<nav aria-label=\"Main\"><a href=\"/\">Home</a></nav><nav aria-label=\"Footer\"><a href=\"/\">Docs</a></nav>",
    "valid": true,
    "note": "Distinct names."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<nav><a href=\"/\">Home</a></nav>",
    "valid": true,
    "note": "A single landmark needs no name."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<section>a</section><section>b</section>",
    "valid": true,
    "note": "Unnamed sections are not landmarks."
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Example</title>\n<nav><a href=\"/\">Home</a></nav><nav><a href=\"/\">Docs</a></nav>",
    "valid": true,
    "note": "Off at relaxed."
  }
]
```

## a11y/link-name

- Axis: a11y
- Stop class: C
- Check stage: composed

Reports a[href] elements that have no accessible name.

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

- **targets**: `a` elements that have an `href` attribute (any value, including empty) on the composed page. Hidden elements are not checked.
- **counting**: One diagnostic per target whose accessible name (defined in notes) is empty.
- **normalization**: Names are normalized as described in notes before the emptiness test.
- **boundary**: A name with at least one remaining character is valid.
- **anchor**: The start tag of the `a` element (from `<` to `>`).
- **notes**: ["Accessible name = static subset of Accessible Name and Description Computation 1.2, computed on the composed page for element E.","(1) If E has `aria-labelledby` and the computation is not already inside an aria-labelledby traversal: split the value on ASCII whitespace, resolve each token to the first element in tree order whose `id` equals it (unresolved tokens are skipped), take the text alternative of each referenced element R (R's own hidden state is ignored but its hidden descendants are skipped; R's own `aria-labelledby` is ignored; R's non-empty `aria-label` is used, otherwise R's content as in step 4), and join the results with one space. If the normalized result is non-empty it is the name; otherwise continue with step 2.","(2) E's `aria-label` when non-empty after normalization.","(3) Native source: `input type=button` uses `value`; `input type=image` uses `alt`; `input type=submit|reset` uses `value` and, when `value` is absent or empty, has the default name (\"Submit\"/\"Reset\"), which counts as a non-empty name. Then, for `input` (types other than submit and reset), `select`, `textarea` and `button`, the texts of all associated `<label>` elements in tree order joined with one space. A label labels E when it has `for` equal to E's `id` and E is the first element in tree order with that id, or when it has no `for` and E is the first labelable descendant of the label (labelable: `button`, `input` other than type=hidden, `meter`, `output`, `progress`, `select`, `textarea`). A label's text is its content computed as in step 4, with E and E's descendants excluded.","(4) Name from content, used for `button`, `a[href]`, `h1`-`h6`, elements whose role is button, link or heading, every referenced element and every label: concatenate the contributions of the child nodes in order. A text node contributes its text with character references decoded. A comment contributes nothing. A hidden element contributes nothing. An element contributes its `aria-label` when non-empty after normalization; otherwise `img` contributes its non-empty `alt`, `svg` the text content of its first direct child `title`, `br` one space, `input`/`select`/`textarea`/`video`/`audio`/`canvas`/`iframe`/`object`/`embed` nothing, and any other element the concatenation of its children. A child's own `aria-labelledby` is not followed. These elements additionally contribute one space before and after their contribution: address, article, aside, blockquote, details, dd, div, dl, dt, fieldset, figcaption, figure, footer, form, h1-h6, header, hr, li, main, nav, ol, p, pre, section, summary, table, tbody, td, tfoot, th, thead, tr, ul.","(5) Otherwise the name is the empty string. The `title` attribute and `placeholder` are never name sources (the tooltip step of the algorithm is deliberately not applied).","Normalization of a text alternative: replace every run of Unicode White_Space characters with one space and trim. A name is empty when nothing remains after removing U+200B, U+200C, U+200D, U+2060 and U+FEFF as well.","Hidden: an element is hidden when it or any ancestor has the `hidden` attribute (any value) or `aria-hidden` with the exact value `true`; `<input type=\"hidden\">` is always hidden; the content of `<template>` and of `<noscript>` is part of the tree and is inspected (scripting is disabled, so noscript content is parsed as markup). CSS (`display`, `visibility`, `opacity`) is never evaluated.","Examples are built on the base fixture (`exampleBase` in meta.json): `files` entries replace or add base files, a `null` value removes one, and `count` is the number of diagnostics of the rule under test only."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Example</title>\n<a href=\"/\"></a>",
    "valid": false,
    "count": 1,
    "note": "No content."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<a href=\"/\"><img src=\"/a.png\" alt=\"\"></a>",
    "valid": false,
    "count": 1,
    "note": "Empty alt contributes nothing."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<a href=\"/\" title=\"Home\"></a>",
    "valid": false,
    "count": 1,
    "note": "title is not a name source."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<a href=\"/\">Home</a>",
    "valid": true,
    "note": "Text."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<a href=\"/\" aria-label=\"Home\"></a>",
    "valid": true,
    "note": "aria-label."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<a href=\"/\"><svg viewBox=\"0 0 1 1\"><title>Home</title></svg></a>",
    "valid": true,
    "note": "svg title contributes."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<a id=\"anchor\"></a>",
    "valid": true,
    "note": "Without href it is not a link."
  }
]
```

## a11y/link-text

- Axis: a11y
- Stop class: C
- Check stage: composed

Reports links whose entire accessible name is a vague phrase such as "here" or "read more".

### Level defaults

```json
{
  "relaxed": {
    "words": [
      "here",
      "click here",
      "read more",
      "more",
      "こちら",
      "ここ"
    ]
  },
  "standard": {
    "words": [
      "here",
      "click here",
      "read more",
      "more",
      "こちら",
      "ここ"
    ]
  },
  "strict": {
    "words": [
      "here",
      "click here",
      "read more",
      "more",
      "こちら",
      "ここ",
      "this",
      "link",
      "詳細"
    ]
  }
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "words": {
      "type": "array",
      "items": {
        "type": "string",
        "minLength": 1
      }
    }
  }
}
```

### Judgment specification

- **targets**: `a[href]` elements of the composed page that are not hidden and whose accessible name is non-empty (empty names are `a11y/link-name`).
- **counting**: One diagnostic per link whose normalized name equals an entry of `words`.
- **normalization**: Take the accessible name (notes). Then: apply Unicode `toLowerCase()`; collapse each run of Unicode White_Space to one space; trim; repeatedly remove one trailing character from the set `. , ; : ! ? … 。 、 ！ ？ ． ， » › > →` and trailing spaces until none is left. `words` entries are lowercased the same way (without the trailing-character removal) before comparing.
- **boundary**: The match is on the whole name only; a name that merely contains or starts with a word is valid.
- **anchor**: The start tag of the `a` element (from `<` to `>`).
- **notes**: ["`words` replaces the default list entirely when set. The relaxed and standard defaults are `here`, `click here`, `read more`, `more`, `こちら`, `ここ`; strict adds `this`, `link`, `詳細`.","Because the name is the accessible name, a link with `aria-label=\"Install guide\"` and text `Read more` is valid, and one with `aria-label=\"more\"` and text `Install guide` is a violation.","Accessible name = static subset of Accessible Name and Description Computation 1.2, computed on the composed page for element E.","(1) If E has `aria-labelledby` and the computation is not already inside an aria-labelledby traversal: split the value on ASCII whitespace, resolve each token to the first element in tree order whose `id` equals it (unresolved tokens are skipped), take the text alternative of each referenced element R (R's own hidden state is ignored but its hidden descendants are skipped; R's own `aria-labelledby` is ignored; R's non-empty `aria-label` is used, otherwise R's content as in step 4), and join the results with one space. If the normalized result is non-empty it is the name; otherwise continue with step 2.","(2) E's `aria-label` when non-empty after normalization.","(3) Native source: `input type=button` uses `value`; `input type=image` uses `alt`; `input type=submit|reset` uses `value` and, when `value` is absent or empty, has the default name (\"Submit\"/\"Reset\"), which counts as a non-empty name. Then, for `input` (types other than submit and reset), `select`, `textarea` and `button`, the texts of all associated `<label>` elements in tree order joined with one space. A label labels E when it has `for` equal to E's `id` and E is the first element in tree order with that id, or when it has no `for` and E is the first labelable descendant of the label (labelable: `button`, `input` other than type=hidden, `meter`, `output`, `progress`, `select`, `textarea`). A label's text is its content computed as in step 4, with E and E's descendants excluded.","(4) Name from content, used for `button`, `a[href]`, `h1`-`h6`, elements whose role is button, link or heading, every referenced element and every label: concatenate the contributions of the child nodes in order. A text node contributes its text with character references decoded. A comment contributes nothing. A hidden element contributes nothing. An element contributes its `aria-label` when non-empty after normalization; otherwise `img` contributes its non-empty `alt`, `svg` the text content of its first direct child `title`, `br` one space, `input`/`select`/`textarea`/`video`/`audio`/`canvas`/`iframe`/`object`/`embed` nothing, and any other element the concatenation of its children. A child's own `aria-labelledby` is not followed. These elements additionally contribute one space before and after their contribution: address, article, aside, blockquote, details, dd, div, dl, dt, fieldset, figcaption, figure, footer, form, h1-h6, header, hr, li, main, nav, ol, p, pre, section, summary, table, tbody, td, tfoot, th, thead, tr, ul.","(5) Otherwise the name is the empty string. The `title` attribute and `placeholder` are never name sources (the tooltip step of the algorithm is deliberately not applied).","Normalization of a text alternative: replace every run of Unicode White_Space characters with one space and trim. A name is empty when nothing remains after removing U+200B, U+200C, U+200D, U+2060 and U+FEFF as well.","Hidden: an element is hidden when it or any ancestor has the `hidden` attribute (any value) or `aria-hidden` with the exact value `true`; `<input type=\"hidden\">` is always hidden; the content of `<template>` and of `<noscript>` is part of the tree and is inspected (scripting is disabled, so noscript content is parsed as markup). CSS (`display`, `visibility`, `opacity`) is never evaluated.","Examples are built on the base fixture (`exampleBase` in meta.json): `files` entries replace or add base files, a `null` value removes one, and `count` is the number of diagnostics of the rule under test only."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Example</title>\n<a href=\"/x/\">click here</a>",
    "valid": false,
    "count": 1,
    "note": "Vague phrase."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<a href=\"/x/\">  Click   HERE! </a>",
    "valid": false,
    "count": 1,
    "note": "Case, whitespace and trailing punctuation are normalized."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<a href=\"/x/\">Read more...</a>",
    "valid": false,
    "count": 1,
    "note": "Trailing dots are removed."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<a href=\"/x/\">こちら</a>",
    "valid": false,
    "count": 1,
    "note": "Japanese default word."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<a href=\"/x/\" aria-label=\"more\">Install guide</a>",
    "valid": false,
    "count": 1,
    "note": "The accessible name is aria-label."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<a href=\"/x/\">Read more about the installer</a>",
    "valid": true,
    "note": "Only whole-name matches count."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<a href=\"/x/\" aria-label=\"Install guide\">Read more</a>",
    "valid": true,
    "note": "aria-label wins."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<a href=\"/x/\">link</a>",
    "valid": true,
    "note": "link is not in the standard list."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<a href=\"/x/\">link</a>",
    "valid": false,
    "count": 1,
    "note": "link is in the strict list."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<a href=\"/x/\">詳細</a>",
    "valid": false,
    "count": 1,
    "note": "詳細 is in the strict list."
  },
  {
    "level": "standard",
    "options": {
      "words": [
        "docs"
      ]
    },
    "file": "index.html",
    "input": "<title>Example</title>\n<a href=\"/x/\">docs</a>",
    "valid": false,
    "count": 1,
    "note": "A custom list replaces the default."
  }
]
```

## a11y/media-captions

- Axis: a11y
- Stop class: C
- Check stage: source

Reports video elements that have no caption or subtitle track.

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

- **targets**: `video` elements of every source HTML file.
- **counting**: One diagnostic per `video` that has no direct child `track` element with `kind` captions or subtitles and a non-empty `src`.
- **normalization**: `kind` is compared after ASCII lowercasing; a missing or invalid `kind` is the default `subtitles`, which is accepted. `src` is trimmed of ASCII whitespace and must be non-empty.
- **boundary**: One qualifying track is enough.
- **anchor**: The start tag of the `video` element (from `<` to `>`).
- **notes**: ["Only direct children of the `video` count, in the same source file. A `track` that arrives through `kumito-include` is not seen at stage source, so such a video is reported.","`kind` values `descriptions`, `chapters` and `metadata` do not count. `srclang` and `label` are not required.","`audio` elements and videos without sound are not exempt; `muted` does not matter.","Examples are built on the base fixture (`exampleBase` in meta.json): `files` entries replace or add base files, a `null` value removes one, and `count` is the number of diagnostics of the rule under test only."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<video src=\"/a.mp4\" controls></video>",
    "valid": false,
    "count": 1,
    "note": "No track."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<video src=\"/a.mp4\"><track kind=\"descriptions\" src=\"/a.vtt\"></video>",
    "valid": false,
    "count": 1,
    "note": "descriptions is not a caption."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<video src=\"/a.mp4\"><track kind=\"captions\"></video>",
    "valid": false,
    "count": 1,
    "note": "Track without src."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<video src=\"/a.mp4\"><track kind=\"captions\" src=\"/a.vtt\" srclang=\"en\"></video>",
    "valid": true,
    "note": "Captions track."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<video src=\"/a.mp4\"><track src=\"/a.vtt\"></video>",
    "valid": true,
    "note": "No kind defaults to subtitles."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<video src=\"/a.mp4\"></video>",
    "valid": true,
    "note": "Off at standard."
  }
]
```

## a11y/no-autofocus

- Axis: a11y
- Stop class: C
- Check stage: source

Reports any element that has an `autofocus` attribute.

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

- **targets**: Every element in the HTML namespace of every source HTML file that has an `autofocus` attribute.
- **counting**: One diagnostic per element with the attribute.
- **normalization**: None. Presence only, whatever the value (including `autofocus=""`).
- **boundary**: Presence only; there is no threshold.
- **anchor**: The `autofocus` attribute, from the first character of its name to the end of its value.
- **notes**: ["Examples are built on the base fixture (`exampleBase` in meta.json): `files` entries replace or add base files, a `null` value removes one, and `count` is the number of diagnostics of the rule under test only."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<input type=\"text\" aria-label=\"Q\" autofocus>",
    "valid": false,
    "count": 1,
    "note": "autofocus present."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<input type=\"text\" aria-label=\"Q\" autofocus=\"\"><button autofocus>Go</button>",
    "valid": false,
    "count": 2,
    "note": "Two elements."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<input type=\"text\" aria-label=\"Q\">",
    "valid": true,
    "note": "No autofocus."
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Example</title>\n<input type=\"text\" aria-label=\"Q\" autofocus>",
    "valid": true,
    "note": "Off at relaxed."
  }
]
```

## a11y/no-redundant-role

- Axis: a11y
- Stop class: C
- Check stage: source

Reports a role attribute that repeats the element's implicit role, such as <nav role="navigation">.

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

- **targets**: Every element in the HTML namespace of every source HTML file that has a `role` attribute.
- **counting**: One diagnostic per element whose first known non-abstract role token (ASCII-whitespace split, compared case-sensitively) equals the element's implicit role as given by the table in notes.
- **normalization**: None beyond the case-sensitive token comparison.
- **boundary**: Presence-based; there is no threshold.
- **anchor**: The `role` attribute, from the first character of its name to the end of its value.
- **notes**: ["Implicit roles (closed list): `a[href]` link; `area[href]` link; article article; aside complementary; button button; datalist listbox; details group; dialog dialog; fieldset group; figure figure; form form; h1-h6 heading; hr separator; img img (only when `alt` is absent or non-empty; `alt=\"\"` is presentation, so role img is not redundant); input type button/submit/reset/image button, checkbox checkbox, radio radio, range slider, number spinbutton, search searchbox without `list`, text/email/tel/url textbox without `list` (with `list` the implicit role is combobox, so role textbox is not redundant and role combobox is); main main; menu list; meter meter; nav navigation; ol list; ul list; optgroup group; option option; output status; progress progressbar; search search; select listbox when `multiple` or `size` greater than 1, otherwise combobox; table table; textarea textbox.","Conditional: `section` region only when it has a non-empty `aria-label` or non-empty `aria-labelledby` attribute (an unnamed `<section role=\"region\">` is not redundant); `li` listitem only when its parent element in the same file is ul, ol or menu; `header` banner and `footer` contentinfo only in an outer layout file (a layout containing `<html>`) when the element has no ancestor among article, aside, main, nav, section in that file. In pages, parts and inner layouts the context is unknown at stage source, so `header`/`footer` are never reported.","Not covered (never reported): td, th, tr, tbody, thead, tfoot and the other elements not listed.","Examples are built on the base fixture (`exampleBase` in meta.json): `files` entries replace or add base files, a `null` value removes one, and `count` is the number of diagnostics of the rule under test only."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Example</title>\n<nav role=\"navigation\"><a href=\"/\">Home</a></nav>",
    "valid": false,
    "count": 1,
    "note": "Redundant navigation role."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<button role=\"button\">Go</button>",
    "valid": false,
    "count": 1,
    "note": "Redundant button role."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<ul role=\"list\"><li>a</li></ul>",
    "valid": false,
    "count": 1,
    "note": "Redundant list role."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<a href=\"/\" role=\"link\">Home</a>",
    "valid": false,
    "count": 1,
    "note": "a[href] is a link."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<input type=\"text\" aria-label=\"Q\" role=\"textbox\">",
    "valid": false,
    "count": 1,
    "note": "Plain text input is a textbox."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<section role=\"region\" aria-label=\"Intro\">a</section>",
    "valid": false,
    "count": 1,
    "note": "A named section is a region."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<img src=\"/a.png\" alt=\"A cat\" role=\"img\">",
    "valid": false,
    "count": 1,
    "note": "img with alt is img."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<a role=\"link\">Home</a>",
    "valid": true,
    "note": "a without href is not a link."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<section role=\"region\">a</section>",
    "valid": true,
    "note": "An unnamed section is not a region, so role=region adds meaning."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<img src=\"/a.png\" alt=\"\" role=\"img\">",
    "valid": true,
    "note": "alt=\"\" means presentation."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<input type=\"text\" list=\"l\" aria-label=\"Q\" role=\"textbox\">",
    "valid": true,
    "note": "With list the implicit role is combobox."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<div role=\"button\" tabindex=\"0\">Go</div>",
    "valid": true,
    "note": "div has no implicit role."
  },
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<html lang=\"en\"><head><title>%s</title><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"></head><body><header role=\"banner\"><a href=\"/\">Home</a></header><main><kumito-slot></kumito-slot></main></body></html>",
    "valid": false,
    "count": 1,
    "note": "Top-level header in an outer layout is banner."
  },
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<html lang=\"en\"><head><title>%s</title><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"></head><body><article><header role=\"banner\">x</header></article><main><kumito-slot></kumito-slot></main></body></html>",
    "valid": true,
    "note": "header inside article is not banner."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<header role=\"banner\">x</header>",
    "valid": true,
    "note": "Page fragments never report header/footer (context unknown)."
  }
]
```

## a11y/prefer-native

- Axis: a11y
- Stop class: C
- Check stage: source

Reports div and span elements that fake a native control or structure with a role such as button or link.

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

- **targets**: `div` and `span` elements of every source HTML file that have a `role` attribute.
- **counting**: One diagnostic per element whose first known non-abstract role token (ASCII-whitespace split, case-sensitive) is in the list in notes.
- **normalization**: None beyond the case-sensitive token comparison.
- **boundary**: Presence-based; there is no threshold.
- **anchor**: The `role` attribute, from the first character of its name to the end of its value.
- **notes**: ["Roles that have a native HTML element: button link checkbox radio textbox searchbox slider spinbutton switch combobox listbox option heading list listitem table row cell columnheader rowheader img separator navigation main banner contentinfo complementary form article region progressbar meter term definition. Roles outside this list (for example `alert`, `dialog`, `tablist`, `tab`, `tabpanel`, `menu`, `presentation`, `none`, `group`, `status`, `tooltip`) are not reported.","Only `div` and `span` are examined; `<a role=\"button\">`, `<li role=\"button\">` and others are not.","Examples are built on the base fixture (`exampleBase` in meta.json): `files` entries replace or add base files, a `null` value removes one, and `count` is the number of diagnostics of the rule under test only."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<div role=\"button\" tabindex=\"0\">Go</div>",
    "valid": false,
    "count": 1,
    "note": "Use <button>."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<span role=\"link\" tabindex=\"0\">Docs</span>",
    "valid": false,
    "count": 1,
    "note": "Use <a href>."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<span role=\"checkbox\" aria-checked=\"true\">Yes</span>",
    "valid": false,
    "count": 1,
    "note": "Use input type=checkbox."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<div role=\"alert\">Saved</div>",
    "valid": true,
    "note": "alert has no native element."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<div role=\"presentation\">x</div>",
    "valid": true,
    "note": "presentation is allowed."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<a href=\"/\" role=\"button\">Go</a>",
    "valid": true,
    "note": "Only div and span are examined."
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Example</title>\n<div role=\"button\" tabindex=\"0\">Go</div>",
    "valid": true,
    "note": "Off at relaxed."
  }
]
```

## a11y/skip-link

- Axis: a11y
- Stop class: C
- Check stage: composed

Reports a page whose first tabbable element is not a skip link, written in the outer layout, that points to the main content.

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

- **targets**: Every page and error page of the composed result, with its outer layout.
- **counting**: One diagnostic per page that fails the condition. The condition holds when (1) the document has a `main` element, and (2) the first tabbable element in document order inside `body` is an `a` that is written in the outer layout file itself (an `a` that comes from the page, a part or an inner layout does not count) and whose `href` is `#` followed by the `id` of an element that is the first `main` or a descendant of it.
- **normalization**: The fragment is compared to the `id` exactly (no percent-decoding, case-sensitive); an `href` of `#` alone, with a query, or with an absolute URL does not qualify.
- **boundary**: The first tabbable element must be the skip link; a skip link that is second or later does not qualify, and neither does one written in the page, a part or an inner layout.
- **anchor**: The start tag of the first `main`; when there is no `main`, the start tag of `body`, or of `html` when `body` has no source start tag.
- **notes**: ["Tabbable element (static focusability): not hidden, not inside an element with the `inert` attribute, not `disabled` (`button`, `input`, `select`, `textarea`, or inside a disabled `fieldset` other than its first `legend`), and either (a) it has a `tabindex` attribute whose value parses as an integer (HTML rules for parsing integers) that is 0 or greater, or (b) it has no such `tabindex` attribute and is one of: `a[href]`, `area[href]`, `button`, `input` (not type=hidden), `select`, `textarea`, `summary` that is the first `summary` child of a `details`, `audio[controls]`, `video[controls]`, or any element whose `contenteditable` is empty, `true` or `plaintext-only`. An element with a negative `tabindex` is never tabbable.","The check runs on the composed page, so a skip link written in the outer layout is found; it must come before every other tabbable element of the layout.","The visibility of the link (for example CSS that shows it on focus) is not evaluated. Missing `main` is also reported by `html/single-main`.","Examples are built on the base fixture (`exampleBase` in meta.json): `files` entries replace or add base files, a `null` value removes one, and `count` is the number of diagnostics of the rule under test only.","The anchor is the first `main`, which is normally in the layout, so the same occurrence used by several pages is reported once."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<h1 id=\"content\">Welcome</h1>",
    "valid": true,
    "note": "The base layout has the skip link first and its target is the main id."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<h1 id=\"content\">Welcome</h1>",
    "files": {
      "layout.html": "<html lang=\"en\"><head><title>%s</title><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"></head><body><a href=\"#content\">Skip to content</a><main><kumito-slot></kumito-slot></main></body></html>"
    },
    "valid": true,
    "note": "The target may be any element inside main."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<p>Hi</p>",
    "files": {
      "layout.html": "<html lang=\"en\"><head><title>%s</title><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"></head><body><nav aria-label=\"Main\"><a href=\"/\">Home</a></nav><a href=\"#main\">Skip</a><main id=\"main\"><kumito-slot></kumito-slot></main></body></html>"
    },
    "valid": false,
    "count": 1,
    "note": "The skip link is not the first tabbable element."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<p>Hi</p>",
    "valid": false,
    "count": 1,
    "note": "The layout has no skip link.",
    "files": {
      "layout.html": "<html lang=\"en\"><head><title>%s</title><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"></head><body><main id=\"main\"><kumito-slot></kumito-slot></main></body></html>"
    }
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<p>Hi</p>",
    "files": {
      "layout.html": "<html lang=\"en\"><head><title>%s</title><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"></head><body><a href=\"#other\">Skip</a><main id=\"main\"><kumito-slot></kumito-slot></main></body></html>"
    },
    "valid": false,
    "count": 1,
    "note": "The href does not point to main."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<a href=\"#main\">Skip</a>\n<p>Hi</p>",
    "files": {
      "layout.html": "<html lang=\"en\"><head><title>%s</title><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"></head><body><main id=\"main\"><kumito-slot></kumito-slot></main></body></html>"
    },
    "valid": false,
    "count": 1,
    "note": "A skip link written in the page does not count; it must be in the outer layout."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<p>Hi</p>",
    "valid": true,
    "note": "Off at standard."
  }
]
```

## a11y/svg-name

- Axis: a11y
- Stop class: C
- Check stage: composed

Reports inline svg elements that have no accessible name and are not marked aria-hidden.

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

- **targets**: Outermost `svg` elements (no `svg` ancestor) of the composed page. Nested `svg` elements are part of the outer one.
- **counting**: One diagnostic per target that is not hidden by `aria-hidden="true"` (on itself or an ancestor) and has an empty name.
- **normalization**: The name uses steps 1 and 2 of the accessible name computation (`aria-labelledby`, `aria-label`) and, as step 3, the text content of the first direct child `title` element; normalization as in notes. `desc` is not a name source.
- **boundary**: A name with at least one remaining character is valid.
- **anchor**: The start tag of the `svg` element (from `<` to `>`).
- **notes**: ["Only `aria-hidden=\"true\"` marks decoration; `role=\"presentation\"` and `role=\"none\"` do not exempt the element. An svg inside a named link or button is still reported when it has neither a name nor `aria-hidden`.","Hidden: an element is hidden when it or any ancestor has the `hidden` attribute (any value) or `aria-hidden` with the exact value `true`; `<input type=\"hidden\">` is always hidden; the content of `<template>` and of `<noscript>` is part of the tree and is inspected (scripting is disabled, so noscript content is parsed as markup). CSS (`display`, `visibility`, `opacity`) is never evaluated.","(1) If E has `aria-labelledby` and the computation is not already inside an aria-labelledby traversal: split the value on ASCII whitespace, resolve each token to the first element in tree order whose `id` equals it (unresolved tokens are skipped), take the text alternative of each referenced element R (R's own hidden state is ignored but its hidden descendants are skipped; R's own `aria-labelledby` is ignored; R's non-empty `aria-label` is used, otherwise R's content as in step 4), and join the results with one space. If the normalized result is non-empty it is the name; otherwise continue with step 2.","(2) E's `aria-label` when non-empty after normalization.","Examples are built on the base fixture (`exampleBase` in meta.json): `files` entries replace or add base files, a `null` value removes one, and `count` is the number of diagnostics of the rule under test only."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<svg viewBox=\"0 0 1 1\"><path d=\"M0 0h1v1z\"/></svg>",
    "valid": false,
    "count": 1,
    "note": "Unnamed and not hidden."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<svg viewBox=\"0 0 1 1\"><desc>A square</desc></svg>",
    "valid": false,
    "count": 1,
    "note": "desc does not name."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<svg viewBox=\"0 0 1 1\"></svg><svg viewBox=\"0 0 2 2\"></svg>",
    "valid": false,
    "count": 2,
    "note": "Two svgs."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<svg viewBox=\"0 0 1 1\" aria-hidden=\"true\"></svg>",
    "valid": true,
    "note": "Decorative."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<svg viewBox=\"0 0 1 1\" role=\"img\" aria-label=\"Logo\"></svg>",
    "valid": true,
    "note": "aria-label."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<svg viewBox=\"0 0 1 1\"><title>Logo</title><svg><path d=\"M0 0\"/></svg></svg>",
    "valid": true,
    "note": "title; the nested svg is part of the outer one."
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Example</title>\n<svg viewBox=\"0 0 1 1\"></svg>",
    "valid": true,
    "note": "Off at relaxed."
  }
]
```

## a11y/tabindex

- Axis: a11y
- Stop class: C
- Check stage: source

Reports tabindex values greater than max (0 by default), which create a custom tab order.

### Level defaults

```json
{
  "relaxed": {
    "max": 0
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
  "additionalProperties": false,
  "properties": {
    "max": {
      "type": "integer",
      "minimum": 0
    }
  }
}
```

### Judgment specification

- **targets**: Every element of every source HTML file that has a `tabindex` attribute whose value parses as an integer.
- **counting**: One diagnostic per element whose parsed value is greater than `max`.
- **normalization**: The value is parsed with the HTML rules for parsing integers (skip leading ASCII whitespace, optional `-` or `+`, then ASCII digits; anything after the digits is ignored). A value that fails to parse is ignored: this rule does not check that the value is an integer.
- **boundary**: `max` itself is valid; `max + 1` is a violation (default: 0 valid, 1 violation).
- **anchor**: The `tabindex` attribute, from the first character of its name to the end of its value.
- **actual**: The parsed integer as a decimal string (for example `3`).
- **expected**: `<= ` followed by `max` (for example `<= 0`).
- **notes**: ["Negative values are always valid. Elements in SVG are included.","Examples are built on the base fixture (`exampleBase` in meta.json): `files` entries replace or add base files, a `null` value removes one, and `count` is the number of diagnostics of the rule under test only."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Example</title>\n<div tabindex=\"1\">x</div>",
    "valid": false,
    "count": 1,
    "note": "1 > 0."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<div tabindex=\"5\"></div><div tabindex=\" 2 \"></div>",
    "valid": false,
    "count": 2,
    "note": "Whitespace is skipped by integer parsing."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<div tabindex=\"0\">x</div><div tabindex=\"-1\">y</div>",
    "valid": true,
    "note": "0 and negatives."
  },
  {
    "level": "standard",
    "options": {
      "max": 2
    },
    "file": "index.html",
    "input": "<title>Example</title>\n<div tabindex=\"2\">x</div>",
    "valid": true,
    "note": "Allowed by max=2."
  },
  {
    "level": "standard",
    "options": {
      "max": 2
    },
    "file": "index.html",
    "input": "<title>Example</title>\n<div tabindex=\"3\">x</div>",
    "valid": false,
    "count": 1,
    "note": "3 exceeds max=2."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<div tabindex=\"abc\">x</div>",
    "valid": true,
    "note": "A value that is not an integer is ignored; this rule does not check integer syntax."
  }
]
```

## a11y/table-header

- Axis: a11y
- Stop class: C
- Check stage: composed

Requires data tables to have header cells (th); at standard each th needs scope; at strict the table also needs a caption.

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

- **targets**: `table` elements of the composed page that are not hidden and whose first role token is not `presentation` or `none`. A table's own cells are the `td`/`th` elements whose nearest `table` ancestor is that table.
- **counting**: Check A (all levels): one diagnostic per table that has at least one own cell and no own `th`. Check B (standard, strict): one diagnostic per own `th` whose `scope` attribute is absent or not one of `col`, `row`, `colgroup`, `rowgroup` (ASCII-case-insensitive). Check C (strict): one diagnostic per table with at least one own cell that has no `caption` element as first element child with non-empty text content after trimming Unicode White_Space.
- **normalization**: `scope` is compared after ASCII lowercasing. Caption text is the text content of `caption` (normalized by collapsing and trimming White_Space).
- **boundary**: A table with no own cells is never reported. One `th` satisfies check A.
- **anchor**: Checks A and C: the start tag of the `table` element. Check B: the start tag of the `th` element.
- **notes**: ["Behaviour by level: relaxed runs check A; standard runs A and B; strict runs A, B and C. The levels are cumulative.","`id`/`headers` association does not replace `scope`; `aria-label` does not replace `caption`.","Examples are built on the base fixture (`exampleBase` in meta.json): `files` entries replace or add base files, a `null` value removes one, and `count` is the number of diagnostics of the rule under test only."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Example</title>\n<table><tr><td>a</td></tr></table>",
    "valid": false,
    "count": 1,
    "note": "A table without th."
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Example</title>\n<table><tr><th>A</th></tr><tr><td>a</td></tr></table>",
    "valid": true,
    "note": "A th exists; scope is only checked from standard."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<table><tr><th>A</th><th scope=\"col\">B</th></tr><tr><td>a</td><td>b</td></tr></table>",
    "valid": false,
    "count": 1,
    "note": "The first th has no scope."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<table><tr><th scope=\"foo\">A</th></tr><tr><td>a</td></tr></table>",
    "valid": false,
    "count": 1,
    "note": "Invalid scope value."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<table><tr><th scope=\"col\">A</th></tr><tr><td>a</td></tr></table>",
    "valid": true,
    "note": "th with scope."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<table><tr><th scope=\"col\">A</th></tr><tr><td>a</td></tr></table>",
    "valid": false,
    "count": 1,
    "note": "No caption at strict."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<table><caption> </caption><tr><th scope=\"col\">A</th></tr><tr><td>a</td></tr></table>",
    "valid": false,
    "count": 1,
    "note": "Empty caption."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<table><caption>Sizes</caption><tr><th scope=\"col\">A</th></tr><tr><td>a</td></tr></table>",
    "valid": true,
    "note": "Complete table."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<table role=\"presentation\"><tr><td>layout</td></tr></table>",
    "valid": true,
    "note": "Presentation tables are skipped."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<table></table>",
    "valid": true,
    "note": "No cells."
  }
]
```

## a11y/zoom-lock

- Axis: a11y
- Stop class: C
- Check stage: source

Reports a viewport meta that blocks zooming: user-scalable=no (or 0), or maximum-scale below 2.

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

- **targets**: `meta` elements with `name` equal (ASCII case-insensitive) to `viewport` in every source HTML file (in practice outer layouts; pages may not contain them).
- **counting**: One diagnostic per such `meta` whose `content` contains at least one locking property.
- **normalization**: Parse `content`: remove ASCII whitespace around `=`, split on runs of `,`, `;` and ASCII whitespace into `key=value` pairs, lowercase keys and values. A locking property is `user-scalable` with value `no` or `0`, or `maximum-scale` whose value is a decimal number (`^-?[0-9]*\.?[0-9]+$`) below 2. Other values (for example `maximum-scale=device-width`) are ignored. If a key repeats, every occurrence is examined.
- **boundary**: `maximum-scale=2` is valid; `maximum-scale=1.99` is a violation.
- **anchor**: The `content` attribute of the meta, from the first character of its name to the end of its value.
- **notes**: ["`user-scalable=yes`, `user-scalable=1` and a missing property are valid. A meta with both a locking `user-scalable` and `maximum-scale` still yields one diagnostic.","Examples are built on the base fixture (`exampleBase` in meta.json): `files` entries replace or add base files, a `null` value removes one, and `count` is the number of diagnostics of the rule under test only."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "layout.html",
    "input": "<html lang=\"en\"><head><title>%s</title><meta name=\"viewport\" content=\"width=device-width, initial-scale=1, maximum-scale=1\"></head><body><main><kumito-slot></kumito-slot></main></body></html>",
    "valid": false,
    "count": 1,
    "note": "maximum-scale=1."
  },
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<html lang=\"en\"><head><title>%s</title><meta name=\"viewport\" content=\"width=device-width, user-scalable=no\"></head><body><main><kumito-slot></kumito-slot></main></body></html>",
    "valid": false,
    "count": 1,
    "note": "user-scalable=no."
  },
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<html lang=\"en\"><head><title>%s</title><meta name=\"viewport\" content=\"width=device-width, maximum-scale=1.99\"></head><body><main><kumito-slot></kumito-slot></main></body></html>",
    "valid": false,
    "count": 1,
    "note": "1.99 < 2."
  },
  {
    "level": "strict",
    "file": "layout.html",
    "input": "<html lang=\"en\"><head><title>%s</title><meta name=\"viewport\" content=\"width=device-width, user-scalable=0, maximum-scale=1\"></head><body><main><kumito-slot></kumito-slot></main></body></html>",
    "valid": false,
    "count": 1,
    "note": "Both locks in one meta: one diagnostic."
  },
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<html lang=\"en\"><head><title>%s</title><meta name=\"viewport\" content=\"width=device-width, maximum-scale=2\"></head><body><main><kumito-slot></kumito-slot></main></body></html>",
    "valid": true,
    "note": "maximum-scale=2 is valid."
  },
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<html lang=\"en\"><head><title>%s</title><meta name=\"viewport\" content=\"width=device-width, user-scalable=yes, maximum-scale=5\"></head><body><main><kumito-slot></kumito-slot></main></body></html>",
    "valid": true,
    "note": "Zoom allowed."
  }
]
```

## core/duplicate-meta

- Axis: core
- Stop class: L
- Check stage: source

A page repeats a `meta` with the same `name` or the same `property`.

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

- **targets**: The `meta` elements of the HTML namespace in every page and error page (anywhere in the file) that have exactly one of `name` or `property` with a non-empty value.
- **counting**: The key of a meta is (`name`, value lowercased in ASCII) or (`property`, value as written). A `name` key and a `property` key never equal each other. In document order, every meta after the first with the same key gets one diagnostic, with locations [that meta, the first meta with the key].
- **normalization**: `name` values are compared after ASCII lowercasing; `property` values exactly.
- **boundary**: Two metas with the same key give one diagnostic. Metas that other rules reject (for example `name="viewport"`) still take part in duplicate detection. Layouts and parts are not checked by this rule.
- **anchor**: The start tag of the element, from `<` to the closing `>`, in the source file that contains it.
- **notes**: ["File kinds: a page is a `.html` file that is not `layout.html`, not inside `_parts/` and not an error page; an error page is a `NNN.html` file directly in srcDir with NNN from 400 to 599; a part is a `.html` file inside `_parts/`; the root layout is `layout.html` directly in srcDir; a group layout is a `layout.html` directly inside a folder named `(name)`; any other `layout.html` is an inner layout. A group layout or the root layout that contains an `<html>` start tag is an outer layout; a group layout without one is an inner layout.","Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<meta name=\"description\" content=\"A\">\n<meta name=\"robots\" content=\"noindex\">\n",
    "valid": true,
    "note": "Different names."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<meta name=\"description\" content=\"A\">\n<meta name=\"Description\" content=\"B\">\n",
    "valid": false,
    "count": 1,
    "note": "Same name, different case."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<meta property=\"og:title\" content=\"A\">\n<meta property=\"og:title\" content=\"B\">\n",
    "valid": false,
    "count": 1,
    "note": "Same property."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<meta name=\"og:title\" content=\"A\">\n<meta property=\"og:title\" content=\"B\">\n",
    "valid": true,
    "note": "A name key and a property key are different."
  }
]
```

## core/duplicate-title

- Axis: core
- Stop class: L
- Check stage: source

A page has two or more `<title>` elements.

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

- **targets**: The `title` elements of the HTML namespace in every page and error page, anywhere in the file (a `title` inside inline SVG is not one).
- **counting**: Every `title` after the first, in document order, gets one diagnostic with locations [that title, the first title].
- **boundary**: One title is fine; two give one diagnostic.
- **anchor**: The start tag of the element, from `<` to the closing `>`, in the source file that contains it.
- **notes**: ["File kinds: a page is a `.html` file that is not `layout.html`, not inside `_parts/` and not an error page; an error page is a `NNN.html` file directly in srcDir with NNN from 400 to 599; a part is a `.html` file inside `_parts/`; the root layout is `layout.html` directly in srcDir; a group layout is a `layout.html` directly inside a folder named `(name)`; any other `layout.html` is an inner layout. A group layout or the root layout that contains an `<html>` start tag is an outer layout; a group layout without one is an inner layout.","Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>Text</p>\n",
    "valid": true,
    "note": "One title."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<title>Again</title>\n",
    "valid": false,
    "count": 1,
    "note": "Two titles."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<svg viewBox=\"0 0 8 8\"><title>Icon</title></svg>\n",
    "valid": true,
    "note": "An SVG title is not a page title."
  }
]
```

## core/forbidden-meta

- Axis: core
- Stop class: L
- Check stage: source

The page head region has a `meta` that is not allowed: no usable key, `charset`, `http-equiv`, `viewport`, `referrer`, or an `og:` property other than the four allowed.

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

- **targets**: Every HTML-namespace `meta` element in the head region of every page and error page.
- **counting**: One diagnostic per meta. A meta is allowed only in one of two forms. Form A: a `name` attribute whose value (ASCII-lowercased) is non-empty and is not `viewport` or `referrer`, a `content` attribute (any value, empty included), and no `property`, `charset` or `http-equiv` attribute. Form B: a `property` attribute whose value is exactly one of `og:title`, `og:description`, `og:image`, `og:type`, a `content` attribute, and no `name`, `charset` or `http-equiv` attribute. Every other meta is a violation.
- **normalization**: `name` is compared after ASCII lowercasing; `property` is compared exactly (`OG:Title` is a violation).
- **boundary**: A meta outside the head region is reported by core/head-position instead. In the head region, `<meta charset>`, `<meta http-equiv="refresh">`, `<meta itemprop="x" content="y">`, `<meta name="a">` (no `content`) and `<meta property="og:url" content="x">` are violations.
- **anchor**: The start tag of the element, from `<` to the closing `>`, in the source file that contains it.
- **notes**: ["The head region of a page or error page is the leading run of top-level nodes made only of whitespace text, comments and HTML-namespace `title` and `meta` elements; it ends at the first top-level node that is anything else (any other element or text that is not whitespace).","File kinds: a page is a `.html` file that is not `layout.html`, not inside `_parts/` and not an error page; an error page is a `NNN.html` file directly in srcDir with NNN from 400 to 599; a part is a `.html` file inside `_parts/`; the root layout is `layout.html` directly in srcDir; a group layout is a `layout.html` directly inside a folder named `(name)`; any other `layout.html` is an inner layout. A group layout or the root layout that contains an `<html>` start tag is an outer layout; a group layout without one is an inner layout.","Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<meta name=\"description\" content=\"A page\">\n<meta property=\"og:image\" content=\"/img/a.png\">\n<meta name=\"robots\" content=\"\">\n",
    "valid": true,
    "note": "Allowed forms, an empty content is fine."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<meta charset=\"utf-8\">\n",
    "valid": false,
    "count": 1,
    "note": "charset."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<meta name=\"viewport\" content=\"width=device-width\">\n<meta name=\"Referrer\" content=\"no-referrer\">\n",
    "valid": false,
    "count": 2,
    "note": "viewport and referrer."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<meta name=\"a\" property=\"og:title\" content=\"b\">\n<meta name=\"d\">\n",
    "valid": false,
    "count": 2,
    "note": "Both name and property; and a meta with no content."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<meta property=\"og:url\" content=\"/x/\">\n<meta property=\"OG:Title\" content=\"x\">\n<meta http-equiv=\"refresh\" content=\"1\">\n",
    "valid": false,
    "count": 3,
    "note": "Disallowed property, wrong-case property, http-equiv."
  }
]
```

## core/head-position

- Axis: core
- Stop class: L
- Check stage: source

A `<title>` or `<meta>` is outside the head region of a page, or is used at all in a part or inner layout.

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

- **targets**: Every HTML-namespace `title` and `meta` element in every page, error page, part and inner layout. Outer layouts are not checked (their head is theirs).
- **counting**: One diagnostic per element. In a page or error page, a title or meta is a violation unless it is a top-level node inside the head region. In a part or inner layout, every title or meta is a violation. An element nested inside any other element, or inside `template` or `noscript`, is outside the head region.
- **boundary**: A `title` inside inline SVG belongs to the SVG namespace and is allowed. The head region ends at the first top-level element that is not a title or meta, or at the first non-whitespace text.
- **anchor**: The start tag of the element, from `<` to the closing `>`, in the source file that contains it.
- **notes**: ["The head region of a page or error page is the leading run of top-level nodes made only of whitespace text, comments and HTML-namespace `title` and `meta` elements; it ends at the first top-level node that is anything else (any other element or text that is not whitespace).","File kinds: a page is a `.html` file that is not `layout.html`, not inside `_parts/` and not an error page; an error page is a `NNN.html` file directly in srcDir with NNN from 400 to 599; a part is a `.html` file inside `_parts/`; the root layout is `layout.html` directly in srcDir; a group layout is a `layout.html` directly inside a folder named `(name)`; any other `layout.html` is an inner layout. A group layout or the root layout that contains an `<html>` start tag is an outer layout; a group layout without one is an inner layout.","Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<meta name=\"description\" content=\"A\">\n<p>Text</p>\n",
    "valid": true,
    "note": "Title and meta come first."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>Text</p>\n<meta name=\"description\" content=\"A\">\n",
    "valid": false,
    "count": 1,
    "note": "A meta after body content."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<div><title>Nested</title></div>\n",
    "valid": false,
    "count": 1,
    "note": "A nested title."
  },
  {
    "level": "standard",
    "file": "_parts/nav.html",
    "input": "<title>Nav</title>\n<nav><a href=\"/\">Home</a></nav>\n",
    "valid": false,
    "count": 1,
    "note": "A part may not have a title."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\nIntro text\n<meta name=\"a\" content=\"b\">\n",
    "valid": false,
    "count": 1,
    "note": "Non-whitespace text ends the head region."
  }
]
```

## core/include-cycle

- Axis: core
- Stop class: L
- Check stage: composed

Parts include each other in a cycle.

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

- **targets**: The include graph followed while composing a page, error page, or the layouts and parts they reach.
- **counting**: Follow includes depth first, keeping the stack of parts being expanded. When a `kumito-include` names a part that is already on the stack, report one diagnostic at that include element. The message names the cycle path as part names (the `src` form) joined by ` -> `, starting at the repeated part and ending at it again.
- **boundary**: A part including itself is a cycle of length one. The same part included twice side by side is not a cycle.
- **anchor**: The start tag of the `kumito-include` that closes the cycle; further locations are the include call positions that led to it.
- **notes**: ["The composed page is the page after layouts and parts are expanded (kumito-include and kumito-slot are gone). Elements that Kumito generates for the output head are not part of the checked tree. Template content is traversed.","When the same occurrence in a layout or part gives the same diagnostic (same ruleId, locations, actual and expected) in several pages, it is reported once. Diagnostics from different occurrences within one expansion (for example two tokens of the same attribute) are not merged. Page-level requirements are reported once per page."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<kumito-include src=\"a\"></kumito-include>\n<kumito-include src=\"a\"></kumito-include>\n",
    "files": {
      "_parts/a.html": "<p>A</p>\n"
    },
    "valid": true,
    "note": "Including the same part twice is fine."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<kumito-include src=\"a\"></kumito-include>\n",
    "files": {
      "_parts/a.html": "<kumito-include src=\"b\"></kumito-include>\n",
      "_parts/b.html": "<kumito-include src=\"a\"></kumito-include>\n"
    },
    "valid": false,
    "count": 1,
    "note": "a includes b and b includes a."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<kumito-include src=\"a\"></kumito-include>\n",
    "files": {
      "_parts/a.html": "<kumito-include src=\"a\"></kumito-include>\n"
    },
    "valid": false,
    "count": 1,
    "note": "A part that includes itself."
  }
]
```

## core/include-missing

- Axis: core
- Stop class: L
- Check stage: composed

A `kumito-include` names a part that does not exist.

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

- **targets**: Every `kumito-include` element reached while composing a page or error page (in the page, layouts and parts).
- **counting**: One diagnostic per include whose `src` is not an existing part. `src` is valid only when it is one or more segments joined by `/`, each matching `^[a-z0-9]+(-[a-z0-9]+)*$`, and `_parts/<src>.html` exists. Everything else (empty, `..`, a leading `/`, an extension, uppercase) is a missing part.
- **normalization**: The `src` value is used exactly as written, without trimming.
- **boundary**: A `kumito-include` with no `src` attribute is reported by core/include-syntax only.
- **anchor**: The start tag of the `kumito-include`; further locations are the include call positions that led to it.
- **notes**: ["The composed page is the page after layouts and parts are expanded (kumito-include and kumito-slot are gone). Elements that Kumito generates for the output head are not part of the checked tree. Template content is traversed.","When the same occurrence in a layout or part gives the same diagnostic (same ruleId, locations, actual and expected) in several pages, it is reported once. Diagnostics from different occurrences within one expansion (for example two tokens of the same attribute) are not merged. Page-level requirements are reported once per page."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<kumito-include src=\"nav/main\"></kumito-include>\n",
    "files": {
      "_parts/nav/main.html": "<nav><a href=\"/\">Home</a></nav>\n"
    },
    "valid": true,
    "note": "The part exists."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<kumito-include src=\"nope\"></kumito-include>\n",
    "valid": false,
    "count": 1,
    "note": "No such part."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<kumito-include src=\"nav.html\"></kumito-include>\n",
    "files": {
      "_parts/nav.html": "<nav></nav>\n"
    },
    "valid": false,
    "count": 1,
    "note": "An extension makes the name invalid."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<kumito-include src=\"../index\"></kumito-include>\n<kumito-include src=\"\"></kumito-include>\n<kumito-include src=\"/nav\"></kumito-include>\n",
    "files": {
      "_parts/nav.html": "<nav></nav>\n"
    },
    "valid": false,
    "count": 3,
    "note": "Dot-dot, empty and rooted values."
  }
]
```

## core/include-syntax

- Axis: core
- Stop class: L
- Check stage: source

A Kumito element is used wrongly: `kumito-include` without `src`, with other attributes or children; `kumito-slot` outside a layout or with attributes or children; or any other `kumito-` element.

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

- **targets**: Every element whose name starts with `kumito-` (any namespace) in every HTML source file.
- **counting**: One diagnostic per element, however many faults it has. Faults for `kumito-include`: no `src` attribute; any attribute other than `src`; any child node other than whitespace-only text (comments, elements and other text are violations). Faults for `kumito-slot`: the file is not a layout (it is a page, error page or part); any attribute; any child node other than whitespace-only text. Fault for any other `kumito-` name: always.
- **normalization**: Names and attribute names are compared ASCII case-insensitively. ASCII whitespace is U+0009, U+000A, U+000C, U+000D and U+0020.
- **boundary**: `src=""` is present (core/include-missing judges its value). The slash in `<kumito-include src="a" />` is ignored by the parser, so it opens an element that swallows what follows and is reported when the swallowed content is not whitespace.
- **anchor**: The start tag of the element, from `<` to the closing `>`, in the source file that contains it.
- **notes**: ["File kinds: a page is a `.html` file that is not `layout.html`, not inside `_parts/` and not an error page; an error page is a `NNN.html` file directly in srcDir with NNN from 400 to 599; a part is a `.html` file inside `_parts/`; the root layout is `layout.html` directly in srcDir; a group layout is a `layout.html` directly inside a folder named `(name)`; any other `layout.html` is an inner layout. A group layout or the root layout that contains an `<html>` start tag is an outer layout; a group layout without one is an inner layout.","Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<kumito-include src=\"nav\"></kumito-include>\n<kumito-include src=\"nav\">\n</kumito-include>\n",
    "files": {
      "_parts/nav.html": "<nav><a href=\"/\">Home</a></nav>\n"
    },
    "valid": true,
    "note": "Correct includes; whitespace inside is fine."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<kumito-include></kumito-include>\n",
    "valid": false,
    "count": 1,
    "note": "No src."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<kumito-include src=\"nav\" class=\"x\"></kumito-include>\n",
    "files": {
      "_parts/nav.html": "<nav></nav>\n"
    },
    "valid": false,
    "count": 1,
    "note": "An extra attribute."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<kumito-include src=\"nav\"><!-- c --></kumito-include>\n<kumito-include src=\"nav\">text</kumito-include>\n",
    "files": {
      "_parts/nav.html": "<nav></nav>\n"
    },
    "valid": false,
    "count": 2,
    "note": "A comment and text as children."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<kumito-slot></kumito-slot>\n<kumito-foo></kumito-foo>\n",
    "valid": false,
    "count": 2,
    "note": "A slot in a page and an unknown kumito- element."
  },
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s</title>\n</head>\n<body>\n<main>\n<kumito-slot id=\"x\"></kumito-slot>\n</main>\n</body>\n</html>\n",
    "valid": false,
    "count": 1,
    "note": "A slot with an attribute."
  }
]
```

## core/inner-layout-document

- Axis: core
- Stop class: L
- Check stage: source

An inner layout contains `<html>`, `<head>` or `<body>`.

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

- **targets**: Every inner layout file (see file kinds) for start tags named `html`, `head` or `body`.
- **counting**: One diagnostic per such start tag. A group layout that contains an `<html>` start tag is an outer layout and is not checked here; a group layout without one is an inner layout and its `<head>` or `<body>` start tags are violations.
- **normalization**: Names are compared ASCII case-insensitively.
- **boundary**: End tags alone and omitted tags are not reported (a missing `<head>` is simply not written).
- **anchor**: The start tag of the element, from `<` to the closing `>`, in the source file that contains it.
- **notes**: ["File kinds: a page is a `.html` file that is not `layout.html`, not inside `_parts/` and not an error page; an error page is a `NNN.html` file directly in srcDir with NNN from 400 to 599; a part is a `.html` file inside `_parts/`; the root layout is `layout.html` directly in srcDir; a group layout is a `layout.html` directly inside a folder named `(name)`; any other `layout.html` is an inner layout. A group layout or the root layout that contains an `<html>` start tag is an outer layout; a group layout without one is an inner layout.","Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "docs/layout.html",
    "input": "<section>\n<kumito-slot></kumito-slot>\n</section>\n",
    "valid": true,
    "note": "A plain inner layout."
  },
  {
    "level": "standard",
    "file": "docs/layout.html",
    "input": "<html>\n<head></head>\n<body>\n<kumito-slot></kumito-slot>\n</body>\n</html>\n",
    "valid": false,
    "count": 3,
    "note": "html, head and body."
  },
  {
    "level": "standard",
    "file": "docs/(g)/layout.html",
    "input": "<html lang=\"en\">\n<head><title>%s</title></head>\n<body><kumito-slot></kumito-slot></body>\n</html>\n",
    "valid": true,
    "note": "A group layout with html is an outer layout."
  },
  {
    "level": "standard",
    "file": "docs/(g)/layout.html",
    "input": "<body>\n<kumito-slot></kumito-slot>\n</body>\n",
    "valid": false,
    "count": 1,
    "note": "A group layout without html is an inner layout; its body is a violation."
  }
]
```

## core/missing-title

- Axis: core
- Stop class: L
- Check stage: source

A page has no `<title>`, or its title text is empty.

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

- **targets**: Every page and error page.
- **counting**: Let N be the number of HTML-namespace `title` elements in the file, anywhere. N = 0: one diagnostic for the file. N >= 1: the first title in document order is evaluated; if its title string is empty, one diagnostic at that element (more than one title is also reported by core/duplicate-title).
- **normalization**: The title string is the text of the title element with character references decoded, leading and trailing ASCII whitespace removed, and every run of ASCII whitespace inside replaced by one U+0020. ASCII whitespace is U+0009, U+000A, U+000C, U+000D and U+0020.
- **boundary**: `<title>&nbsp;</title>` is not empty because U+00A0 is not ASCII whitespace.
- **anchor**: N = 0: the file, line 1 column 1. Otherwise the start tag of the first title.
- **notes**: ["File kinds: a page is a `.html` file that is not `layout.html`, not inside `_parts/` and not an error page; an error page is a `NNN.html` file directly in srcDir with NNN from 400 to 599; a part is a `.html` file inside `_parts/`; the root layout is `layout.html` directly in srcDir; a group layout is a `layout.html` directly inside a folder named `(name)`; any other `layout.html` is an inner layout. A group layout or the root layout that contains an `<html>` start tag is an outer layout; a group layout without one is an inner layout.","Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>x</p>\n",
    "valid": true,
    "note": "A non-empty title."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "No title."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>  \n </title>\n<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Whitespace-only title."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>&nbsp;</title>\n<p>x</p>\n",
    "valid": true,
    "note": "A non-breaking space is content."
  },
  {
    "level": "standard",
    "file": "404.html",
    "input": "<p>Not found</p>\n",
    "valid": false,
    "count": 1,
    "note": "Error pages need a title too."
  }
]
```

## core/no-outer-layout

- Axis: core
- Stop class: L
- Check stage: site

A page has no outer layout.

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

- **targets**: Every page and error page.
- **counting**: A page has an outer layout when its own folder or any ancestor folder up to srcDir holds a root layout (srcDir) or a group layout with `<html>` (the folder is named `(name)`). An error page may only use the root layout. One diagnostic per page or error page without one.
- **boundary**: A root layout that lacks `<html>` is still the root layout here (core/outer-layout-document reports it).
- **anchor**: The page file, line 1 column 1.
- **notes**: ["File kinds: a page is a `.html` file that is not `layout.html`, not inside `_parts/` and not an error page; an error page is a `NNN.html` file directly in srcDir with NNN from 400 to 599; a part is a `.html` file inside `_parts/`; the root layout is `layout.html` directly in srcDir; a group layout is a `layout.html` directly inside a folder named `(name)`; any other `layout.html` is an inner layout. A group layout or the root layout that contains an `<html>` start tag is an outer layout; a group layout without one is an inner layout."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>x</p>\n",
    "valid": true,
    "note": "The base root layout applies to every page."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>x</p>\n",
    "valid": false,
    "count": 4,
    "note": "The root layout is removed, so the example page, the base guide and about pages and the base error page 404 all lack an outer layout.",
    "files": {
      "layout.html": null
    }
  },
  {
    "level": "standard",
    "file": "docs/(g)/page.html",
    "input": "<title>Home</title>\n<p>x</p>\n",
    "files": {
      "layout.html": null,
      "index.html": null,
      "guide.html": null,
      "about.html": null,
      "404.html": null,
      "docs/(g)/layout.html": "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s</title>\n</head>\n<body>\n<main>\n<kumito-slot></kumito-slot>\n</main>\n</body>\n</html>\n"
    },
    "valid": true,
    "note": "The base layout and base pages are removed; a group layout with html applies to the page under it."
  },
  {
    "level": "standard",
    "file": "404.html",
    "input": "<title>Home</title>\n<p>x</p>\n",
    "files": {
      "layout.html": null,
      "index.html": null,
      "guide.html": null,
      "about.html": null,
      "docs/(g)/layout.html": "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s</title>\n</head>\n<body>\n<main>\n<kumito-slot></kumito-slot>\n</main>\n</body>\n</html>\n"
    },
    "valid": false,
    "count": 1,
    "note": "The root layout and the other base pages are removed; the error page needs the root layout, and a group layout elsewhere does not help."
  }
]
```

## core/outer-layout-document

- Axis: core
- Stop class: L
- Check stage: source

The root layout has no `<html>` element.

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

- **targets**: The root layout `layout.html` directly in srcDir.
- **counting**: One diagnostic when the file contains no `<html>` start tag (outside comments).
- **normalization**: Names are compared ASCII case-insensitively.
- **boundary**: `<head>` and `<body>` may be omitted (the parser supplies them); `<html>` may not.
- **anchor**: The file, from line 1 column 1 to line 1 column 1.
- **notes**: ["File kinds: a page is a `.html` file that is not `layout.html`, not inside `_parts/` and not an error page; an error page is a `NNN.html` file directly in srcDir with NNN from 400 to 599; a part is a `.html` file inside `_parts/`; the root layout is `layout.html` directly in srcDir; a group layout is a `layout.html` directly inside a folder named `(name)`; any other `layout.html` is an inner layout. A group layout or the root layout that contains an `<html>` start tag is an outer layout; a group layout without one is an inner layout.","Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s</title>\n</head>\n<body>\n<main>\n<kumito-slot></kumito-slot>\n</main>\n</body>\n</html>\n",
    "valid": true,
    "note": "The root layout has html."
  },
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<main>\n<kumito-slot></kumito-slot>\n</main>\n",
    "valid": false,
    "count": 1,
    "note": "No html element."
  },
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<!doctype html>\n<html lang=\"en\">\n<title>%s</title>\n<kumito-slot></kumito-slot>\n</html>\n",
    "valid": true,
    "note": "head and body tags are omitted; that is fine."
  }
]
```

## core/page-document

- Axis: core
- Stop class: L
- Check stage: source

A page, error page or part contains `<!doctype>`, `<html>`, `<head>` or `<body>`.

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

- **targets**: Every page, error page and part, for doctype tokens and for start tags named `html`, `head` or `body`.
- **counting**: One diagnostic per doctype token and per such start tag. The tags are found on the parser's start-tag tokens because the parser discards them in a body context.
- **normalization**: Names are compared ASCII case-insensitively.
- **boundary**: End tags alone are not reported. Layouts are not checked by this rule.
- **anchor**: The doctype or the start tag.
- **notes**: ["File kinds: a page is a `.html` file that is not `layout.html`, not inside `_parts/` and not an error page; an error page is a `NNN.html` file directly in srcDir with NNN from 400 to 599; a part is a `.html` file inside `_parts/`; the root layout is `layout.html` directly in srcDir; a group layout is a `layout.html` directly inside a folder named `(name)`; any other `layout.html` is an inner layout. A group layout or the root layout that contains an `<html>` start tag is an outer layout; a group layout without one is an inner layout.","Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>Text</p>\n",
    "valid": true,
    "note": "A page fragment."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<!doctype html>\n<html lang=\"en\">\n<head><title>x</title></head>\n<body>\n<p>x</p>\n</body>\n</html>\n",
    "valid": false,
    "count": 4,
    "note": "doctype, html, head and body."
  },
  {
    "level": "standard",
    "file": "_parts/nav.html",
    "input": "<body><nav></nav></body>\n",
    "valid": false,
    "count": 1,
    "note": "A part with body."
  }
]
```

## core/slot-count

- Axis: core
- Stop class: L
- Check stage: source

A layout does not contain exactly one `<kumito-slot>`.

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

- **targets**: Every layout file (root, group and inner), counting elements named `kumito-slot` of any namespace, anywhere in the file including template and noscript content.
- **counting**: Zero slots: one diagnostic for the file. Two or more: every slot after the first gets one diagnostic, with locations [that slot, the first slot]. Exactly one: no diagnostic. `actual` is the number of slots, `expected` is `= 1`.
- **normalization**: Names are compared ASCII case-insensitively.
- **boundary**: Exactly one passes.
- **anchor**: Zero slots: the file, line 1 column 1. Otherwise the start tag of the extra slot.
- **actual**: The number of `kumito-slot` elements in the file, as digits.
- **expected**: `= 1`
- **notes**: ["File kinds: a page is a `.html` file that is not `layout.html`, not inside `_parts/` and not an error page; an error page is a `NNN.html` file directly in srcDir with NNN from 400 to 599; a part is a `.html` file inside `_parts/`; the root layout is `layout.html` directly in srcDir; a group layout is a `layout.html` directly inside a folder named `(name)`; any other `layout.html` is an inner layout. A group layout or the root layout that contains an `<html>` start tag is an outer layout; a group layout without one is an inner layout.","Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s</title>\n</head>\n<body>\n<main>\n<kumito-slot></kumito-slot>\n</main>\n</body>\n</html>\n",
    "valid": true,
    "note": "One slot."
  },
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<!doctype html>\n<html lang=\"en\">\n<head><title>%s</title></head>\n<body><main></main></body>\n</html>\n",
    "valid": false,
    "count": 1,
    "note": "No slot."
  },
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<!doctype html>\n<html lang=\"en\">\n<head><title>%s</title></head>\n<body><main><kumito-slot></kumito-slot><kumito-slot></kumito-slot><kumito-slot></kumito-slot></main></body>\n</html>\n",
    "valid": false,
    "count": 2,
    "note": "Three slots: two diagnostics."
  }
]
```

## core/title-template

- Axis: core
- Stop class: L
- Check stage: source

The `<title>` in an outer layout's head is missing, repeated, or does not contain `%s` exactly once.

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

- **targets**: Every outer layout file (root layout and group layouts with `<html>`), looking at HTML-namespace `title` elements inside its `head` element (the parser supplies the head when it is not written).
- **counting**: Let N be the number of title elements in the head. N = 0: one diagnostic for the file. N >= 2: every title after the first gets one diagnostic with locations [that title, the first title]. N = 1: count non-overlapping occurrences of the two characters `%s` in the title text (character references decoded), scanning left to right; if the count is not 1, one diagnostic at the title, with actual = the count and expected = `= 1`.
- **normalization**: The title text is the decoded text content.
- **boundary**: `%s` once passes. `%%s` contains one `%s` and passes. `%s - %s` and `Site` fail.
- **anchor**: N = 0: the file, line 1 column 1. Otherwise the start tag of the title.
- **actual**: The number of `%s` occurrences (when N = 1), as digits.
- **expected**: `= 1`
- **notes**: ["File kinds: a page is a `.html` file that is not `layout.html`, not inside `_parts/` and not an error page; an error page is a `NNN.html` file directly in srcDir with NNN from 400 to 599; a part is a `.html` file inside `_parts/`; the root layout is `layout.html` directly in srcDir; a group layout is a `layout.html` directly inside a folder named `(name)`; any other `layout.html` is an inner layout. A group layout or the root layout that contains an `<html>` start tag is an outer layout; a group layout without one is an inner layout.","Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s</title>\n</head>\n<body>\n<main>\n<kumito-slot></kumito-slot>\n</main>\n</body>\n</html>\n",
    "valid": true,
    "note": "One title with one %s."
  },
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>Site</title>\n</head>\n<body>\n<main>\n<kumito-slot></kumito-slot>\n</main>\n</body>\n</html>\n",
    "valid": false,
    "count": 1,
    "note": "No %s."
  },
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s | %s</title>\n</head>\n<body>\n<main>\n<kumito-slot></kumito-slot>\n</main>\n</body>\n</html>\n",
    "valid": false,
    "count": 1,
    "note": "Two %s."
  },
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<!doctype html>\n<html lang=\"en\">\n<head><meta name=\"viewport\" content=\"width=device-width\"></head>\n<body><kumito-slot></kumito-slot></body>\n</html>\n",
    "valid": false,
    "count": 1,
    "note": "No title in the head."
  },
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s</title>\n<title>%s</title>\n</head>\n<body>\n<main>\n<kumito-slot></kumito-slot>\n</main>\n</body>\n</html>\n",
    "valid": false,
    "count": 1,
    "note": "A second title in the head."
  }
]
```

## html/attr-quotes

- Axis: html
- Stop class: C
- Check stage: source

Attribute values must be quoted (relaxed) or double-quoted (standard, strict).

### Level defaults

```json
{
  "relaxed": {
    "style": "quoted"
  },
  "standard": {
    "style": "double"
  },
  "strict": {
    "style": "double"
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "style": {
      "enum": [
        "quoted",
        "double"
      ]
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Every attribute that is written with `=` and a value (or `=` with no value) on every element of every namespace in every HTML source file.
- **counting**: One diagnostic per attribute. `style` = `quoted`: the value must be enclosed in `"` or `'`. `style` = `double`: the value must be enclosed in `"`.
- **normalization**: The source spelling of the attribute is examined.
- **boundary**: A bare attribute with no `=` (`disabled`) is not checked. A single-quoted value that contains a double quote is still a violation in `double` style (write `&quot;`). An unquoted empty value (`a=`) is a violation.
- **anchor**: The attribute, from the first character of its name to the end of its value (to the end of its name when it has no value).
- **notes**: ["Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/x/\" class=\"a\">x</a>\n<input disabled>\n",
    "valid": true,
    "note": "Double quotes; a bare attribute."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href='/x/'>x</a>\n",
    "valid": false,
    "count": 1,
    "note": "Single quotes at standard."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=/x/>x</a>\n",
    "valid": false,
    "count": 1,
    "note": "Unquoted."
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href='/x/'>x</a>\n",
    "valid": true,
    "note": "Single quotes are fine at relaxed."
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=x>x</a>\n",
    "valid": false,
    "count": 1,
    "note": "Unquoted at relaxed."
  }
]
```

## html/boolean-attr-style

- Axis: html
- Stop class: C
- Check stage: source

A boolean attribute is written with a value (`disabled="disabled"`).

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

- **targets**: Every attribute of an HTML-namespace element whose name is one of `allowfullscreen`, `async`, `autofocus`, `autoplay`, `checked`, `controls`, `default`, `defer`, `disabled`, `formnovalidate`, `hidden`, `inert`, `ismap`, `itemscope`, `loop`, `multiple`, `muted`, `nomodule`, `novalidate`, `open`, `playsinline`, `readonly`, `required`, `reversed`, `selected`.
- **counting**: One diagnostic per such attribute that is written with `=`, whatever the value, including `=""`.
- **normalization**: Attribute names are compared ASCII case-insensitively.
- **boundary**: `hidden="until-found"` is the one allowed valued form and is not reported. A value that is neither empty nor the attribute's own name (`disabled="false"`) is also reported by html/valid-attribute.
- **anchor**: The attribute, from the first character of its name to the end of its value (to the end of its name when it has no value).
- **notes**: ["Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<input type=\"checkbox\" checked disabled>\n<div hidden=\"until-found\">x</div>\n",
    "valid": true,
    "note": "Bare attributes; the one valued hidden form."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<input type=\"text\" disabled=\"disabled\">\n",
    "valid": false,
    "count": 1,
    "note": "The name as the value."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<input type=\"text\" disabled=\"\">\n",
    "valid": false,
    "count": 1,
    "note": "An empty value."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<input type=\"text\" required=\"false\">\n",
    "valid": false,
    "count": 1,
    "note": "A different value (valid-attribute also reports it)."
  }
]
```

## html/button-type

- Axis: html
- Stop class: C
- Check stage: source

A `<button>` has no `type` attribute.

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

- **targets**: Every HTML-namespace `button` element in every HTML source file.
- **counting**: One diagnostic per button that has no `type` attribute.
- **normalization**: The attribute name is compared ASCII case-insensitively.
- **boundary**: Any `type` attribute, including `type=""`, satisfies this rule; its value is judged by html/valid-attribute.
- **anchor**: The start tag of the element, from `<` to the closing `>`, in the source file that contains it.
- **notes**: ["Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<button type=\"button\">Go</button>\n<button type=\"submit\">Send</button>\n",
    "valid": true,
    "note": "Both have a type."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<button>Go</button>\n",
    "valid": false,
    "count": 1,
    "note": "No type."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<button type=\"\">Go</button>\n",
    "valid": true,
    "note": "Present, even though the value is bad (valid-attribute reports it)."
  }
]
```

## html/class-attr-hygiene

- Axis: html
- Stop class: C
- Check stage: source

A `class` attribute is empty; at standard and strict, also when a class name appears twice in it.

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

- **targets**: Every `class` attribute on every element of every namespace in every HTML source file.
- **counting**: Empty check (all levels): one diagnostic when the value contains only ASCII whitespace or the attribute has no value (`class=""`, `class`, `class=" "`). Duplicate check (standard and strict only): the value is split on ASCII whitespace and every token after the first occurrence of the same token gets one diagnostic.
- **normalization**: Tokens are compared exactly (case-sensitive). ASCII whitespace is U+0009, U+000A, U+000C, U+000D and U+0020.
- **boundary**: `class="a b a"` has one duplicate. Relaxed does not run the duplicate check.
- **anchor**: The attribute, from the first character of its name to the end of its value (to the end of its name when it has no value).
- **notes**: ["The duplicate check runs at `standard` and `strict` and not at `relaxed`; it is part of the rule's level behavior, not an option.","Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p class=\"a b\">x</p>\n",
    "valid": true,
    "note": "Distinct classes."
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Home</title>\n<p class=\"\">x</p>\n<p class>y</p>\n",
    "valid": false,
    "count": 2,
    "note": "Empty and bare class."
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Home</title>\n<p class=\"a a\">x</p>\n",
    "valid": true,
    "note": "Relaxed ignores duplicates."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p class=\"a b a a\">x</p>\n",
    "valid": false,
    "count": 2,
    "note": "Two repeats of `a`."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p class=\"A a\">x</p>\n",
    "valid": true,
    "note": "Case-sensitive: A and a differ."
  }
]
```

## html/class-defined

- Axis: html
- Stop class: C
- Check stage: composed

A class used in the HTML has no definition in the CSS that the page loads.

### Level defaults

```json
{
  "relaxed": null,
  "standard": null,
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

- **targets**: The `class` attribute tokens of every element (any namespace) of the composed page.
- **counting**: The CSS set of a page is the CSS files Kumito links into that page: the global CSS files, the same-name CSS of the outer layout, inner layouts, the parts used, and the page. A class is defined when a class selector with that name appears anywhere in a selector of any style rule of those files: in any position of a compound selector, inside `:is()`, `:where()`, `:not()`, `:has()`, in nested rules, and inside `@media`, `@supports`, `@layer`, `@container` and `@scope` blocks. One diagnostic per class token occurrence in a `class` attribute that is neither defined nor listed in `allow`. Repeated tokens are each reported, also inside one attribute (`class="x x"` with `x` undefined gives two diagnostics). A class in a layout or part that is used by many pages is reported once (the same occurrence gives the same diagnostic in every page).
- **normalization**: Class names are compared exactly (case-sensitive) after CSS escapes in selectors are decoded. `allow` entries are compared by exact string equality (no wildcards).
- **boundary**: A CSS file that cannot be parsed contributes no classes, and a page that links such a file is not checked by this rule (the syntax error is reported by the CSS rules). Definitions in CSS files that the page does not link do not count, even when other pages link them.
- **anchor**: The attribute, from the first character of its name to the end of its value (to the end of its name when it has no value).
- **actual**: The class name.
- **notes**: ["The composed page is the page after layouts and parts are expanded (kumito-include and kumito-slot are gone). Elements that Kumito generates for the output head are not part of the checked tree. Template content is traversed.","When the same occurrence in a layout or part gives the same diagnostic (same ruleId, locations, actual and expected) in several pages, it is reported once. Diagnostics from different occurrences within one expansion (for example two tokens of the same attribute) are not merged. Page-level requirements are reported once per page."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<p class=\"lead\">x</p>\n",
    "files": {
      "index.css": ".lead { margin: 0; }\n"
    },
    "valid": true,
    "note": "The page's CSS defines .lead."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<p class=\"lead nope\">x</p>\n",
    "files": {
      "index.css": ".lead { margin: 0; }\n"
    },
    "valid": false,
    "count": 1,
    "note": "nope has no definition."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<p class=\"a\">x</p>\n",
    "files": {
      "index.css": ":is(.a, .b) { margin: 0; }\n"
    },
    "valid": true,
    "note": "A class inside :is() counts as defined."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<p class=\"other\">x</p>\n",
    "files": {
      "index.css": ".lead { margin: 0; }\n",
      "docs/index.html": "<title>Docs</title>\n",
      "docs/index.css": ".other { margin: 0; }\n"
    },
    "valid": false,
    "count": 1,
    "note": "Defined only in another page's CSS."
  },
  {
    "level": "strict",
    "options": {
      "allow": [
        "js-toggle"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<p class=\"js-toggle\">x</p>\n",
    "valid": true,
    "note": "Listed in allow."
  },
  {
    "level": "strict",
    "options": {
      "allow": [
        "js-*"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<p class=\"js-toggle\">x</p>\n",
    "valid": false,
    "count": 1,
    "note": "allow is not a wildcard match."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<p class=\"nope nope\">x</p>\n",
    "valid": false,
    "count": 2,
    "note": "Each repeated token is reported; the two diagnostics have the same location but come from different tokens of one attribute."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>x</p>\n",
    "files": {
      "layout.html": "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s | Example</title>\n</head>\n<body>\n<a href=\"#main\">Skip to main content</a>\n<main id=\"main\" class=\"shell\">\n<kumito-slot></kumito-slot>\n</main>\n</body>\n</html>\n"
    },
    "valid": false,
    "count": 1,
    "note": "The undefined class is in the layout used by all four base pages; the same occurrence is reported once."
  }
]
```

## html/comment

- Axis: html
- Stop class: C
- Check stage: source

An HTML comment is present, except an invalidation comment.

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

- **targets**: Every comment node in every HTML source file, including comments in the head region, inside SVG, inside template and noscript content, conditional comments, and bogus comments such as `<!x>`, `<?x?>` and `<![CDATA[x]]>` that the parser turns into comments.
- **counting**: One diagnostic per comment, except a comment whose text, with leading and trailing ASCII whitespace removed, starts with `kumito-disable`; those are invalidation comments and are validated by their own rules.
- **normalization**: ASCII whitespace is U+0009, U+000A, U+000C, U+000D and U+0020.
- **boundary**: `<!---->` is a comment. Text that looks like a comment inside `script` or `style` content is not a comment node.
- **anchor**: The whole comment, from `<!--` (or the opening of the bogus comment) to its end.
- **notes**: ["Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>x</p>\n",
    "valid": true,
    "note": "No comments."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- TODO -->\n<p>x</p>\n<!---->\n",
    "valid": false,
    "count": 2,
    "note": "A comment and an empty comment."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/button-type -- legacy markup -->\n<button>Go</button>\n",
    "valid": true,
    "note": "The invalidation comment is not reported by this rule."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<svg viewBox=\"0 0 8 8\"><!-- icon --></svg>\n",
    "valid": false,
    "count": 1,
    "note": "A comment inside SVG."
  }
]
```

## html/data-attr-pattern

- Axis: html
- Stop class: C
- Check stage: source

The part of a `data-*` attribute name after `data-` does not match the naming pattern.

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

- **targets**: Every attribute whose name, ASCII-lowercased, starts with `data-`, on every element of every namespace in every HTML source file.
- **counting**: One diagnostic per attribute whose name after the first five characters (as written in the source) does not match `pattern` as a whole. An empty remainder (`data-`) never matches.
- **normalization**: `pattern` is `kebab`, `bem`, or a regular expression written between two `/` characters. `kebab` is `^[a-z][a-z0-9]*(-[a-z0-9]+)*$`. `bem` is `^[a-z][a-z0-9]*(-[a-z0-9]+)*(__[a-z0-9]+(-[a-z0-9]+)*)?(--[a-z0-9]+(-[a-z0-9]+)*)?$`. A `/.../` value is a JavaScript regular expression compiled with the `u` flag and must match the whole value.
- **boundary**: The source spelling is matched, so `data-userId` fails kebab (html/lowercase also reports the uppercase letter).
- **anchor**: The attribute, from the first character of its name to the end of its value (to the end of its name when it has no value).
- **notes**: ["Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<div data-user-id=\"1\">x</div>\n",
    "valid": true,
    "note": "kebab."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<div data-user_id=\"1\" data-userId=\"2\" data-=\"3\">x</div>\n",
    "valid": false,
    "count": 3,
    "note": "Underscore, camelCase, empty remainder."
  },
  {
    "level": "standard",
    "options": {
      "pattern": "/^[a-z_]+$/"
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<div data-user_id=\"1\">x</div>\n",
    "valid": true,
    "note": "A looser pattern."
  }
]
```

## html/data-uri-size

- Axis: html
- Stop class: C
- Check stage: source

A `data:` URI in the HTML is longer than `maxBytes` bytes (strict: `0`, so every `data:` URI is rejected, an empty one included).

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

- **targets**: In every HTML source file, the `data:` URIs found in these attributes of every element (any namespace): `href`, `xlink:href`, `src`, `poster`, `data`, `action`, `formaction`, `background`, each URL of `srcset`, and the `content` of a `meta` whose `property` is `og:image`.
- **counting**: One diagnostic per `data:` URI whose size is greater than `maxBytes`. A value is recognised as a `data:` URI when, after ASCII whitespace is trimmed from both ends, it starts with `data:` (ASCII case-insensitive). Each URL of a `srcset` is judged on its own.
- **normalization**: The size is the number of UTF-8 bytes of the URI string as written, from the `d` of `data:` to its last character, with the surrounding ASCII whitespace of the attribute value excluded. Nothing is decoded: percent escapes and base64 text count as written, and the `data:` prefix and the media type count.
- **boundary**: A URI of exactly `maxBytes` bytes passes; one more byte is reported. With `maxBytes` 0 every `data:` URI is reported, `data:,` (6 bytes) included.
- **anchor**: The attribute, from the first character of its name to the end of its value (to the end of its name when it has no value).
- **actual**: The size of the URI in bytes, as digits.
- **expected**: `<= ` followed by `maxBytes`
- **notes**: ["Bytes are counted on the URI text, never on a decoded payload.","Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"data:text/plain,AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\" alt=\"A\" width=\"8\" height=\"8\">\n",
    "valid": true,
    "note": "A URI of exactly 1024 bytes."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"data:text/plain,AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\" alt=\"A\" width=\"8\" height=\"8\">\n",
    "valid": false,
    "count": 1,
    "note": "1025 bytes: one over."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"data:text/plain;base64,QUJD\" alt=\"A\" width=\"8\" height=\"8\">\n",
    "valid": false,
    "count": 1,
    "note": "Strict (0): any data URI is over, here 27 bytes."
  },
  {
    "level": "standard",
    "options": {
      "maxBytes": 20
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"data:text/plain,abcd\" alt=\"A\" width=\"8\" height=\"8\">\n<img src=\"data:text/plain,a%20b\" alt=\"B\" width=\"8\" height=\"8\">\n<img src=\"  data:text/plain,abcd  \" alt=\"C\" width=\"8\" height=\"8\">\n",
    "valid": false,
    "count": 1,
    "note": "`data:text/plain,abcd` is 20 bytes and passes with maxBytes 20, also with surrounding whitespace; `data:text/plain,a%20b` is 21 bytes as written (it is not decoded) and fails."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"data:,\" alt=\"A\" width=\"8\" height=\"8\">\n",
    "valid": false,
    "count": 1,
    "note": "Strict: even an empty data URI (6 bytes) is rejected."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"/a.png\" alt=\"A\" width=\"8\" height=\"8\">\n",
    "valid": true,
    "note": "No data URI."
  }
]
```

## html/explicit-end-tag

- Axis: html
- Stop class: C
- Check stage: source

An element whose end tag HTML allows you to omit is written without its end tag.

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

- **targets**: Every HTML element in every HTML source file whose start tag is written in the file and whose name is one of `body`, `caption`, `colgroup`, `dd`, `dt`, `head`, `html`, `li`, `optgroup`, `option`, `p`, `rp`, `rt`, `tbody`, `td`, `tfoot`, `th`, `thead`, `tr`.
- **counting**: One diagnostic per such element that has no end tag written for it. An element is closed implicitly when the parser has no end-tag location for it (it ended because a sibling started, its parent closed, or the file ended).
- **boundary**: Elements the parser invents (an implied `tbody`, `head`, `body`) have no start tag in the source and are never reported.
- **anchor**: The start tag of the element, from `<` to the closing `>`, in the source file that contains it.
- **notes**: ["Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<ul>\n<li>One</li>\n<li>Two</li>\n</ul>\n<p>Text</p>\n",
    "valid": true,
    "note": "Every end tag is written."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<ul>\n<li>One\n<li>Two</li>\n</ul>\n",
    "valid": false,
    "count": 1,
    "note": "The first li has no end tag."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>One\n<p>Two</p>\n",
    "valid": false,
    "count": 1,
    "note": "The first p ends where the second starts."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<table>\n<tr><td>1<td>2</tr>\n</table>\n",
    "valid": false,
    "count": 2,
    "note": "Both td lack end tags; the implied tbody is not reported."
  }
]
```

## html/form-action

- Axis: html
- Stop class: C
- Check stage: source

A form submits to a destination outside the site: an `http:`/`https:` URL or a `//` URL whose origin is not allowed, or any other URL scheme.

### Level defaults

```json
{
  "relaxed": null,
  "standard": {
    "allowOrigins": []
  },
  "strict": {
    "allowOrigins": []
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "allowOrigins": {
      "type": "array",
      "items": {
        "type": "string",
        "pattern": "^https://(\\[[0-9a-f:.]+\\]|[a-z0-9.-]+)(:[0-9]{1,5})?$"
      }
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: The `action` attribute of every HTML-namespace `form`, and the `formaction` attribute of every `button` and `input`, in every HTML source file.
- **counting**: One diagnostic per attribute whose value (trimmed of ASCII whitespace) is one of: (1) an absolute `http:` or `https:` URL whose origin (WHATWG URL parser) is not exactly one of `allowOrigins`; (2) a value starting with `//` (scheme-relative), always, even when its host is listed in `allowOrigins`, because it cannot be confirmed to be https; (3) a URL with another scheme (`mailto:`, `tel:`, `file:`, `data:` ...; `mailto:` and `tel:` are exempt only for the `href` of `a` and `area`). A value that the URL parser rejects is a violation.
- **normalization**: Origin comparison is exact on the serialized origin. Scheme names are compared ASCII case-insensitively.
- **boundary**: An empty value and site-internal values (starting with a single `/`) are not judged here; the other relative values are reported by html/link-form, and a missing page by html/link-internal. `javascript:` and `vbscript:` values are reported by html/no-javascript-url only.
- **anchor**: The attribute, from the first character of its name to the end of its value (to the end of its name when it has no value).
- **actual**: The origin of the destination for cases (1); the scheme with its colon, or `//`, for the others.
- **notes**: ["Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<form action=\"/search/\"><button type=\"submit\">Go</button></form>\n<form action=\"\"><button type=\"submit\">Go</button></form>\n",
    "valid": true,
    "note": "Internal and empty destinations."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<form action=\"https://forms.example.com/s\"><button type=\"submit\">Go</button></form>\n",
    "valid": false,
    "count": 1,
    "note": "An external form."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<form action=\"/s/\"><button type=\"submit\" formaction=\"https://forms.example.com/s\">Go</button></form>\n",
    "valid": false,
    "count": 1,
    "note": "An external formaction."
  },
  {
    "level": "standard",
    "options": {
      "allowOrigins": [
        "https://forms.example.com"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<form action=\"https://forms.example.com/s\"><button type=\"submit\">Go</button></form>\n",
    "valid": true,
    "note": "The origin is allowed."
  },
  {
    "level": "standard",
    "options": {
      "allowOrigins": [
        "https://forms.example.com"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<form action=\"//forms.example.com/s\"><button type=\"submit\">Go</button></form>\n<form action=\"mailto:a@example.com\"><button type=\"submit\">Go</button></form>\n",
    "valid": false,
    "count": 2,
    "note": "A `//` URL is not passed by the allow list, and `mailto:` is not exempt in a form action."
  }
]
```

## html/heading-h1

- Axis: html
- Stop class: C
- Check stage: composed

The number of `<h1>` elements inside `<main>` is different from `count`.

### Level defaults

```json
{
  "relaxed": null,
  "standard": {
    "count": 1
  },
  "strict": {
    "count": 1
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "count": {
      "type": "integer",
      "minimum": 0
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: HTML-namespace `h1` elements that are descendants of any `main` element in the composed page.
- **counting**: Let n be the number of such h1 elements and c the `count` option. n < c: one diagnostic on the first `main` (or the page file when there is no main). n > c: every h1 after the c-th gets one diagnostic. `actual` is n, `expected` is `= c`.
- **boundary**: n equal to c passes, including c = 0 with no h1.
- **anchor**: n < c: the start tag of the first `main` (the page's source file at line 1 column 1 if there is none). n > c: the start tag of the surplus h1.
- **actual**: n, as digits.
- **expected**: `= ` followed by `count`
- **notes**: ["An `h1` outside `main` (for example in a layout header) is not counted.","The composed page is the page after layouts and parts are expanded (kumito-include and kumito-slot are gone). Elements that Kumito generates for the output head are not part of the checked tree. Template content is traversed.","When the same occurrence in a layout or part gives the same diagnostic (same ruleId, locations, actual and expected) in several pages, it is reported once. Diagnostics from different occurrences within one expansion (for example two tokens of the same attribute) are not merged. Page-level requirements are reported once per page."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Title</h1>\n<p>x</p>\n",
    "valid": true,
    "note": "One h1 in main."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "No h1 in main."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>A</h1>\n<h1>B</h1>\n<h1>C</h1>\n",
    "valid": false,
    "count": 2,
    "note": "Three h1: the second and third are reported."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Title</h1>\n",
    "files": {
      "layout.html": "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s</title>\n</head>\n<body>\n<header><h1>Site</h1></header>\n<main>\n<kumito-slot></kumito-slot>\n</main>\n</body>\n</html>\n"
    },
    "valid": true,
    "note": "An h1 in the layout's header is outside main and not counted."
  },
  {
    "level": "standard",
    "options": {
      "count": 2
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>A</h1>\n<h1>B</h1>\n",
    "valid": true,
    "note": "count raised to 2 (the other base pages, which have one h1, are removed).",
    "files": {
      "guide.html": null,
      "about.html": null,
      "404.html": null
    }
  },
  {
    "level": "standard",
    "options": {
      "count": 0
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<p>x</p>\n",
    "valid": true,
    "note": "count lowered to 0 (the other base pages, which have one h1, are removed).",
    "files": {
      "guide.html": null,
      "about.html": null,
      "404.html": null
    }
  }
]
```

## html/heading-order

- Axis: html
- Stop class: C
- Check stage: composed

Headings skip a level, the first heading is not `h1`, or a heading is deeper than `maxLevel`.

### Level defaults

```json
{
  "relaxed": null,
  "standard": {
    "maxLevel": 6
  },
  "strict": {
    "maxLevel": 4
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "maxLevel": {
      "type": "integer",
      "minimum": 1,
      "maximum": 6
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Every HTML-namespace `h1` to `h6` element of the whole composed page (not only `main`), in document order.
- **counting**: Let the levels be L1, L2, ... Ln. Check 1: L1 must be 1; otherwise one diagnostic on the first heading, actual = L1, expected = `= 1`. Check 2: for i >= 2, Li must be at most L(i-1) + 1 (going deeper by more than one level is a skip; going back up by any amount is fine); otherwise one diagnostic on heading i, actual = Li, expected = `<= ` followed by L(i-1) + 1. Check 3: Li must be at most `maxLevel`; otherwise one diagnostic on heading i, actual = Li, expected = `<= ` followed by `maxLevel`. A heading can have both a skip and a depth diagnostic.
- **normalization**: Levels are the numbers in the element names. Hidden headings count.
- **boundary**: A page with no heading passes. The level equal to `maxLevel` passes.
- **anchor**: The start tag of the element, from `<` to the closing `>`, in the source file that contains it.
- **actual**: The heading level as a digit.
- **expected**: See counting.
- **notes**: ["`role=\"heading\"` and `hgroup` are not considered.","The composed page is the page after layouts and parts are expanded (kumito-include and kumito-slot are gone). Elements that Kumito generates for the output head are not part of the checked tree. Template content is traversed.","When the same occurrence in a layout or part gives the same diagnostic (same ruleId, locations, actual and expected) in several pages, it is reported once. Diagnostics from different occurrences within one expansion (for example two tokens of the same attribute) are not merged. Page-level requirements are reported once per page."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>A</h1>\n<h2>B</h2>\n<h3>C</h3>\n<h2>D</h2>\n",
    "valid": true,
    "note": "No skips; going back up is fine."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h2>A</h2>\n",
    "valid": false,
    "count": 1,
    "note": "The first heading is not h1."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>A</h1>\n<h3>C</h3>\n",
    "valid": false,
    "count": 1,
    "note": "h1 to h3 skips h2."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>A</h1>\n<h2>B</h2>\n<h3>C</h3>\n<h4>D</h4>\n<h5>E</h5>\n<h6>F</h6>\n",
    "valid": true,
    "note": "Standard allows up to h6."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>A</h1>\n<h2>B</h2>\n<h3>C</h3>\n<h4>D</h4>\n",
    "valid": true,
    "note": "h4 equals maxLevel 4."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>A</h1>\n<h2>B</h2>\n<h3>C</h3>\n<h4>D</h4>\n<h5>E</h5>\n",
    "valid": false,
    "count": 1,
    "note": "h5 is deeper than maxLevel 4."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h2>A</h2>\n",
    "files": {
      "layout.html": "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s</title>\n</head>\n<body>\n<header><h3>Site</h3></header>\n<main>\n<kumito-slot></kumito-slot>\n</main>\n</body>\n</html>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Headings in the layout count in document order: the layout's h3 comes first and is not h1. All four pages use the layout, and the same occurrence is reported once."
  }
]
```

## html/id-pattern

- Axis: html
- Stop class: C
- Check stage: source

An `id` does not match the naming pattern, or (strict) is longer than `maxLength`.

### Level defaults

```json
{
  "relaxed": null,
  "standard": {
    "pattern": "kebab"
  },
  "strict": {
    "pattern": "kebab",
    "maxLength": 40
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
    },
    "maxLength": {
      "type": "integer",
      "minimum": 0
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Every `id` attribute on every element of every namespace in every HTML source file.
- **counting**: Pattern check: one diagnostic per id whose whole value does not match `pattern` (an empty value never matches). Length check (when `maxLength` is set): one diagnostic per id longer than `maxLength` code points. One id can produce both.
- **normalization**: `pattern` is `kebab`, `bem`, or a regular expression written between two `/` characters. `kebab` is `^[a-z][a-z0-9]*(-[a-z0-9]+)*$`. `bem` is `^[a-z][a-z0-9]*(-[a-z0-9]+)*(__[a-z0-9]+(-[a-z0-9]+)*)?(--[a-z0-9]+(-[a-z0-9]+)*)?$`. A `/.../` value is a JavaScript regular expression compiled with the `u` flag and must match the whole value.
- **boundary**: A value of exactly `maxLength` code points passes.
- **anchor**: The attribute, from the first character of its name to the end of its value (to the end of its name when it has no value).
- **actual**: Pattern check: the id as written. Length check: the length in code points.
- **expected**: Pattern check: the `pattern` option as configured. Length check: `<= ` followed by `maxLength`.
- **notes**: ["`maxLength` exists only in the strict default, so setting it at standard is a configuration error.","Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h2 id=\"getting-started\">A</h2>\n",
    "valid": true,
    "note": "kebab."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h2 id=\"GettingStarted\">A</h2>\n<h2 id=\"getting_started\">B</h2>\n",
    "valid": false,
    "count": 2,
    "note": "Uppercase and underscore."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<h2 id=\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\">A</h2>\n",
    "valid": true,
    "note": "Forty code points."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<h2 id=\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\">A</h2>\n",
    "valid": false,
    "count": 1,
    "note": "Forty-one code points: only the length check fires."
  },
  {
    "level": "standard",
    "options": {
      "pattern": "bem"
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h2 id=\"card__title--big\">A</h2>\n",
    "valid": true,
    "note": "bem pattern."
  },
  {
    "level": "standard",
    "options": {
      "pattern": "/^(main|sec-[0-9]+)$/"
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h2 id=\"sec-1\">A</h2>\n<h2 id=\"part-1\">B</h2>\n",
    "valid": false,
    "count": 1,
    "note": "A custom regular expression (it also admits the base layout's `main` id)."
  }
]
```

## html/id-reference

- Axis: html
- Stop class: L
- Check stage: composed

An attribute refers to an `id` that does not exist on the composed page.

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

- **targets**: In the composed page: `for` (on `label`, `output`); `list` (on `input`); `form` (on `button`, `fieldset`, `input`, `object`, `output`, `select`, `textarea`); `popovertarget` (on `button`, `input`); `itemref`; `headers` (on `td`, `th`); the id-list attributes `aria-labelledby`, `aria-describedby`, `aria-controls`, `aria-owns`, `aria-flowto`, `aria-details`, `aria-errormessage`; `aria-activedescendant`; and `href` on `a` and `area` whose value starts with `#`.
- **counting**: `for`, `list`, `form`, `popovertarget`, `aria-activedescendant` and `#` hrefs hold one id; `itemref`, `headers` and the id-list attributes hold ids separated by ASCII whitespace. One diagnostic per referenced id that no element of the page carries.
- **normalization**: Ids are compared exactly (case-sensitive). The fragment of a `#` href has its percent-escapes decoded as UTF-8 first (a malformed escape keeps the raw text). An id-list attribute that is empty or only whitespace has no references. Only `id` attributes count as targets (`name` on `a` does not).
- **boundary**: `href="#"`, `href="#top"` (ASCII case-insensitive) and an empty fragment point to the top of the page and are never reported here (html/no-empty-href handles `#`). `href` values that do not start with `#` (including `/page/#x`) are not checked here; html/link-internal checks those.
- **anchor**: The attribute, from the first character of its name to the end of its value (to the end of its name when it has no value).
- **notes**: ["The composed page is the page after layouts and parts are expanded (kumito-include and kumito-slot are gone). Elements that Kumito generates for the output head are not part of the checked tree. Template content is traversed.","Targets are the ids of all elements of the composed page, template content included.","When the same occurrence in a layout or part gives the same diagnostic (same ruleId, locations, actual and expected) in several pages, it is reported once. Diagnostics from different occurrences within one expansion (for example two tokens of the same attribute) are not merged. Page-level requirements are reported once per page."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h2 id=\"intro\">Intro</h2>\n<a href=\"#intro\">Jump</a>\n",
    "valid": true,
    "note": "The fragment exists."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"#missing\">Jump</a>\n",
    "valid": false,
    "count": 1,
    "note": "The fragment does not exist."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"#top\">Top</a>\n<a href=\"#\">Here</a>\n",
    "valid": true,
    "note": "Top-of-page forms are not checked by this rule."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<label for=\"q\">Search</label>\n<input id=\"q\" type=\"text\">\n<div aria-labelledby=\"a b\">x</div>\n<h2 id=\"a\">A</h2>\n",
    "valid": false,
    "count": 1,
    "note": "`b` in the id list is missing."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<label for=\"nav-label\">x</label>\n",
    "files": {
      "layout.html": "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s</title>\n</head>\n<body>\n<span id=\"nav-label\"></span>\n<main>\n<kumito-slot></kumito-slot>\n</main>\n</body>\n</html>\n"
    },
    "valid": true,
    "note": "The target comes from the layout."
  }
]
```

## html/img-dimensions

- Axis: html
- Stop class: C
- Check stage: source

An `<img>` lacks a `width` or a `height` attribute.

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

- **targets**: Every HTML-namespace `img` element in every HTML source file (including inside `picture`).
- **counting**: One diagnostic per img where the `width` attribute or the `height` attribute is absent.
- **normalization**: Only the presence of the attributes is examined (names compared ASCII case-insensitively); values are not examined.
- **boundary**: Any value, including an empty one, `0` or `100%`, counts as present (html/valid-attribute judges the value). `source` and SVG `image` are not checked.
- **anchor**: The start tag of the element, from `<` to the closing `>`, in the source file that contains it.
- **notes**: ["Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"/a.png\" alt=\"A\" width=\"640\" height=\"480\">\n",
    "valid": true,
    "note": "Both set."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"/a.png\" alt=\"A\">\n",
    "valid": false,
    "count": 1,
    "note": "Neither set."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"/a.png\" alt=\"A\" width=\"640\">\n",
    "valid": false,
    "count": 1,
    "note": "height missing."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"/a.png\" alt=\"A\" width=\"100%\" height=\"480\">\n",
    "valid": true,
    "note": "A percentage is present, so this rule is satisfied (html/valid-attribute judges the value)."
  }
]
```

## html/img-loading

- Axis: html
- Stop class: C
- Check stage: source

An `<img>` lacks an explicit `loading` attribute.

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

- **targets**: Every HTML-namespace `img` element in every HTML source file.
- **counting**: One diagnostic per img with no `loading` attribute.
- **boundary**: Any `loading` attribute satisfies this rule; its value is judged by html/valid-attribute.
- **anchor**: The start tag of the element, from `<` to the closing `>`, in the source file that contains it.
- **notes**: ["Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"/a.png\" alt=\"A\" width=\"8\" height=\"8\" loading=\"lazy\">\n",
    "valid": true,
    "note": "loading is explicit."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"/a.png\" alt=\"A\" width=\"8\" height=\"8\">\n",
    "valid": false,
    "count": 1,
    "note": "loading is missing."
  }
]
```

## html/inline-svg-size

- Axis: html
- Stop class: C
- Check stage: source

An inline `<svg>` is larger than `maxBytes`.

### Level defaults

```json
{
  "relaxed": {
    "maxBytes": 20480
  },
  "standard": {
    "maxBytes": 4096
  },
  "strict": {
    "maxBytes": 2048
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

- **targets**: Every outermost `svg` element (one that is not inside another `svg`) of the HTML or any namespace in every HTML source file, including template content.
- **counting**: One diagnostic per outermost svg whose size is greater than `maxBytes`. The size is the number of UTF-8 bytes of the source text from the `<` of the `<svg` start tag to the `>` of its end tag (to the end of the element's source range when there is no end tag), with every CRLF replaced by LF first.
- **normalization**: Every CRLF is replaced by LF before counting, so the size is the same on every operating system; a lone CR is kept (one byte). Character references are not decoded.
- **boundary**: Exactly `maxBytes` bytes passes; one more is reported. Nested svg elements are part of their outermost svg.
- **anchor**: The start tag of the element, from `<` to the closing `>`, in the source file that contains it.
- **actual**: The size in bytes, as digits.
- **expected**: `<= ` followed by `maxBytes`
- **notes**: ["Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "options": {
      "maxBytes": 52
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<svg viewBox=\"0 0 8 8\"><path d=\"M0 0h8v8H0z\"/></svg>\n",
    "valid": true,
    "note": "Exactly 52 bytes with maxBytes 52."
  },
  {
    "level": "standard",
    "options": {
      "maxBytes": 51
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<svg viewBox=\"0 0 8 8\"><path d=\"M0 0h8v8H0z\"/></svg>\n",
    "valid": false,
    "count": 1,
    "note": "One byte over."
  },
  {
    "level": "standard",
    "options": {
      "maxBytes": 54
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<svg viewBox=\"0 0 8 8\">\r\n<path d=\"M0 0h8v8H0z\"/>\r\n</svg>\n",
    "valid": true,
    "note": "Written with CRLF; counted as 54 bytes after LF normalization."
  },
  {
    "level": "standard",
    "options": {
      "maxBytes": 53
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<svg viewBox=\"0 0 8 8\">\r\n<path d=\"M0 0h8v8H0z\"/>\r\n</svg>\n",
    "valid": false,
    "count": 1,
    "note": "The same file with one byte less allowed."
  }
]
```

## html/lang

- Axis: html
- Stop class: C
- Check stage: composed

The composed page's `<html lang>` is missing; invalid as a BCP 47 tag (standard and strict); or different from the site `lang` setting (strict).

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

- **targets**: The `html` element of every composed page and error page; its `lang` attribute (`xml:lang` is ignored).
- **counting**: The check grows with the resolved level, and each check reports at most one diagnostic per page. relaxed: the attribute must be present and its value must contain at least one character that is not ASCII whitespace. standard: also, `Intl.getCanonicalLocales(value)` of Node.js 24, given the value exactly as written, must succeed. strict: also, the canonical form of the value (`Intl.getCanonicalLocales(value)[0]`) must equal the canonical form of the site `lang` setting.
- **normalization**: The value is taken exactly as written, with no trimming, for the BCP 47 check. Comparison with the setting is on canonical forms, so `ja-jp` equals `ja-JP`. Language tags that the Node.js function rejects (including grandfathered irregular tags and a lone private-use tag such as `x-foo`) are invalid.
- **boundary**: `lang=""` and a whitespace-only value are violations even at relaxed. At strict, a missing `lang` setting is a configuration error reported elsewhere, so this rule is never evaluated without one.
- **anchor**: The `lang` attribute when present. When the attribute is missing: the `<html>` start tag in the outer layout (the layout file at line 1 column 1 when the html element is implied).
- **actual**: Invalid tag or mismatch: the attribute value as written. Missing: null.
- **expected**: Mismatch with the setting: the setting's value as written. Otherwise null.
- **notes**: ["The composed page is the page after layouts and parts are expanded (kumito-include and kumito-slot are gone). Elements that Kumito generates for the output head are not part of the checked tree. Template content is traversed.","When the same occurrence in a layout or part gives the same diagnostic (same ruleId, locations, actual and expected) in several pages, it is reported once. Diagnostics from different occurrences within one expansion (for example two tokens of the same attribute) are not merged. Page-level requirements are reported once per page.","The diagnostic is anchored in the layout, so the same occurrence used by several pages is reported once."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>x</p>\n",
    "valid": true,
    "note": "lang is a valid tag."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>x</p>\n",
    "files": {
      "layout.html": "<!doctype html>\n<html>\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s</title>\n</head>\n<body>\n<main>\n<kumito-slot></kumito-slot>\n</main>\n</body>\n</html>\n"
    },
    "valid": false,
    "count": 1,
    "note": "No lang attribute."
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>x</p>\n",
    "files": {
      "layout.html": "<!doctype html>\n<html lang=\"\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s</title>\n</head>\n<body>\n<main>\n<kumito-slot></kumito-slot>\n</main>\n</body>\n</html>\n"
    },
    "valid": false,
    "count": 1,
    "note": "An empty value fails even at relaxed."
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>x</p>\n",
    "files": {
      "layout.html": "<!doctype html>\n<html lang=\"e n\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s</title>\n</head>\n<body>\n<main>\n<kumito-slot></kumito-slot>\n</main>\n</body>\n</html>\n"
    },
    "valid": true,
    "note": "Relaxed does not check the tag syntax."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>x</p>\n",
    "files": {
      "layout.html": "<!doctype html>\n<html lang=\"e n\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s</title>\n</head>\n<body>\n<main>\n<kumito-slot></kumito-slot>\n</main>\n</body>\n</html>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Not a valid BCP 47 tag."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>x</p>\n",
    "files": {
      "layout.html": "<!doctype html>\n<html lang=\"zh-Hans-CN\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s</title>\n</head>\n<body>\n<main>\n<kumito-slot></kumito-slot>\n</main>\n</body>\n</html>\n"
    },
    "valid": true,
    "note": "A script and region subtag is valid."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>x</p>\n",
    "files": {
      "layout.html": "<!doctype html>\n<html lang=\"ja-jp\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s</title>\n</head>\n<body>\n<main>\n<kumito-slot></kumito-slot>\n</main>\n</body>\n</html>\n"
    },
    "valid": true,
    "note": "The site `lang` setting is \"ja-JP\" (config); the canonical forms of `ja-jp` and `ja-JP` are equal.",
    "config": {
      "lang": "ja-JP"
    }
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "The site `lang` setting is \"ja-JP\" (config); the page says `en`. The base layout is used by all pages and the same occurrence is reported once.",
    "config": {
      "lang": "ja-JP"
    }
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>x</p>\n",
    "valid": true,
    "note": "The base layout says `en` and the base `lang` setting is \"en\"."
  }
]
```

## html/link-external

- Axis: html
- Stop class: C
- Check stage: source

A link to an external URL uses a scheme that is not in `schemes` and whose origin is not in `allowOrigins`; a `//` URL is always reported. `mailto:` and `tel:` are always fine.

### Level defaults

```json
{
  "relaxed": {
    "schemes": [
      "http",
      "https"
    ],
    "allowOrigins": []
  },
  "standard": {
    "schemes": [
      "https"
    ],
    "allowOrigins": []
  },
  "strict": {
    "schemes": [
      "https"
    ],
    "allowOrigins": []
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "schemes": {
      "type": "array",
      "items": {
        "type": "string",
        "pattern": "^[a-z][a-z0-9+.-]*$"
      }
    },
    "allowOrigins": {
      "type": "array",
      "items": {
        "type": "string",
        "pattern": "^https://(\\[[0-9a-f:.]+\\]|[a-z0-9.-]+)(:[0-9]{1,5})?$"
      }
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: The `href` of every HTML-namespace `a` and `area` element in every HTML source file whose value, trimmed of ASCII whitespace, is an absolute URL (it has a scheme) or starts with `//`.
- **counting**: One diagnostic per such link that is not allowed. A link with a scheme is allowed when its scheme (ASCII-lowercased, without the colon) is in `schemes`, or when the origin of the URL, as computed by the WHATWG URL parser, is exactly one of `allowOrigins`. A value starting with `//` cannot be confirmed to be https, so it is always a violation, also when its host is listed in `allowOrigins`. A value the URL parser rejects is a violation. To allow only certain sites, set `schemes` to an empty array and list the sites in `allowOrigins`.
- **normalization**: Scheme names are compared ASCII case-insensitively. Origin comparison is exact on the serialized origin.
- **boundary**: `mailto:` and `tel:` are never checked (this exemption exists for the `href` of `a` and `area` only). `javascript:` and `vbscript:` are left to html/no-javascript-url. `data:` is not an external link. Site-internal and `#`-only values are not external.
- **anchor**: The attribute, from the first character of its name to the end of its value (to the end of its name when it has no value).
- **actual**: The scheme of the link, or an empty string for a value starting with `//`.
- **notes**: ["Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"https://example.com/\">x</a>\n<a href=\"mailto:a@example.com\">m</a>\n<a href=\"tel:+810000000000\">t</a>\n<a href=\"/a/\">i</a>\n",
    "valid": true,
    "note": "https, mailto, tel and internal links."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"http://example.com/\">x</a>\n",
    "valid": false,
    "count": 1,
    "note": "http at standard."
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"http://example.com/\">x</a>\n",
    "valid": true,
    "note": "http is fine at relaxed."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"//cdn.example.com/x\">x</a>\n<a href=\"ftp://example.com/x\">y</a>\n",
    "valid": false,
    "count": 2,
    "note": "A scheme-relative URL and ftp."
  },
  {
    "level": "standard",
    "options": {
      "schemes": [],
      "allowOrigins": [
        "https://docs.example.com"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"https://docs.example.com/a\">x</a>\n<a href=\"https://other.example.com/\">y</a>\n",
    "valid": false,
    "count": 1,
    "note": "Only the listed origin is allowed."
  },
  {
    "level": "standard",
    "options": {
      "schemes": [],
      "allowOrigins": [
        "https://cdn.example.com"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"//cdn.example.com/x\">x</a>\n<a href=\"https://cdn.example.com/x\">y</a>\n",
    "valid": false,
    "count": 1,
    "note": "The allow list does not pass a `//` URL."
  }
]
```

## html/link-form

- Axis: html
- Stop class: L
- Check stage: source

A site-internal reference does not start with `/`, or a link to a page lacks the trailing `/`.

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

- **targets**: Reference attributes in every HTML source file: `a` and `area` `href`; `img` and `source` `src` and each `srcset` URL; `video` `src` and `poster`; `audio` and `track` `src`; `link` `href` (rel not covered by html/no-manual-asset-link or html/no-manual-generated-head); `form` `action`; `button` and `input` `formaction`; the `content` of `meta property="og:image"`.
- **counting**: One diagnostic per reference (per URL for `srcset`). Take the value with leading and trailing ASCII whitespace removed. Skip: an empty value; a value starting with `#`; any value with a scheme (`https:`, `http:`, `mailto:`, `tel:`, `data:`, `ftp:`, `javascript:` ...; other rules judge these); a value starting with `//`. For every other value: (1) if it does not start with `/` it is a relative reference and is a violation. (2) If it starts with a single `/`, take the path before the first `?` or `#`, percent-decode it as UTF-8, and split on `/`: a `.` or `..` segment, or an empty segment other than the final one produced by a trailing `/`, is a violation. (3) For the `href` of `a` and `area` only: if the path matches a source asset (group folders removed), or its last segment contains a `.`, it is an asset reference and needs no trailing `/`; otherwise it is a page reference, and a path whose last segment is not empty (so it lacks a trailing `/`) is a violation; `/guide#x` and `/guide?x=1` are violations, `/guide/#x` is not.
- **normalization**: Scheme detection: a value matching `^[A-Za-z][A-Za-z0-9+.-]*:` has a scheme. Percent-decoding is applied only to decide segments.
- **boundary**: A path whose last segment contains a `.` (`/files/a.pdf`, `/a.html`), and a path that matches a source asset without a `.` (an extensionless file), need no trailing `/`. `/` alone is fine. This rule looks only at the list of source asset paths, never at whether a page exists. `.` and `..` segments are reported only by this rule.
- **anchor**: The attribute, from the first character of its name to the end of its value (to the end of its name when it has no value).
- **notes**: ["Source references never include the site's base path; Kumito adds it on output.","Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/guide/\">Guide</a>\n<a href=\"/guide/#x\">X</a>\n<a href=\"/files/a.pdf\">PDF</a>\n<img src=\"/img/a.png\" alt=\"A\" width=\"8\" height=\"8\">\n",
    "valid": true,
    "note": "All forms are correct."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"guide/\">Guide</a>\n<a href=\"../up/\">Up</a>\n<a href=\"./x/\">X</a>\n",
    "valid": false,
    "count": 3,
    "note": "Relative references."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/guide\">Guide</a>\n<a href=\"/guide#x\">X</a>\n",
    "valid": false,
    "count": 2,
    "note": "Missing trailing slash on page links."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/a/../b/\">x</a>\n<a href=\"/a//b/\">y</a>\n",
    "valid": false,
    "count": 2,
    "note": "Dot and empty segments."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"https://example.com/x\">x</a>\n<a href=\"mailto:a@example.com\">m</a>\n<a href=\"#top\">t</a>\n",
    "valid": true,
    "note": "Absolute, mailto and fragment-only values are not judged by this rule."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"img/a.png\" alt=\"A\" width=\"8\" height=\"8\">\n",
    "valid": false,
    "count": 1,
    "note": "A relative image reference."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/license\">License</a>\n",
    "files": {
      "license": "MIT\n"
    },
    "valid": true,
    "note": "`/license` matches an extensionless asset, so no trailing slash is needed."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<form action=\"/search\"><button type=\"submit\">Go</button></form>\n",
    "valid": true,
    "note": "The trailing-slash requirement is for `a` and `area` links only."
  }
]
```

## html/link-internal

- Axis: html
- Stop class: L
- Check stage: site

An internal link points to a page or a `#id` that does not exist.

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

- **targets**: Site-internal references (a value that starts with a single `/`) in the composed pages from `a` and `area` `href`, and from `form` `action` and `button`/`input` `formaction`.
- **counting**: One diagnostic per reference. After cutting `?` and `#` and percent-decoding the path (UTF-8), a path with a `.` or `..` segment or an empty segment other than a trailing one is html/link-form's alone and is not judged here. For `a` and `area` `href`: (1) if the path matches a source asset (group folders removed) it is an asset reference and is fine here (a missing one is html/resource-exists). (2) Otherwise, if its last segment contains a `.` it is an asset-like reference judged by html/resource-exists, not here. (3) Otherwise it is a page reference. For `form` `action` and `button`/`input` `formaction`, every value is a page reference. For a page reference: if the path does not end with `/`, `/` is appended for this check (the missing slash itself is html/link-form). The page must exist: its URL (the page URL rule: `a/b.html` is `/a/b/`, `a/index.html` is `/a/`, root `index.html` is `/`) equals the path, or equals the old URL of a configured redirect. Error pages have no URL and are never targets. (4) For `a` and `area` with a `#fragment` (non-empty after percent-decoding) on a page reference whose target page exists and is not a redirect source: the composed target page must contain an element with that `id` (exact comparison). A target page that failed to compose is not checked for the fragment.
- **normalization**: Path comparison is exact and case-sensitive. A fragment of `top` is not special here: it must exist as an id.
- **boundary**: A fragment-only href (`#x`) is judged by html/id-reference. An empty fragment (`/guide/#`) is ignored. The query is ignored. For `form` and `formaction` only the page existence in (3) is checked, never fragments.
- **anchor**: The attribute, from the first character of its name to the end of its value (to the end of its name when it has no value).
- **notes**: ["A link to a configured redirect source counts as a link to an existing page; site/link-to-redirect reports it separately.","The composed page is the page after layouts and parts are expanded (kumito-include and kumito-slot are gone). Elements that Kumito generates for the output head are not part of the checked tree. Template content is traversed.","When the same occurrence in a layout or part gives the same diagnostic (same ruleId, locations, actual and expected) in several pages, it is reported once. Diagnostics from different occurrences within one expansion (for example two tokens of the same attribute) are not merged. Page-level requirements are reported once per page."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/guide/\">Guide</a>\n",
    "valid": true,
    "note": "The base guide page exists at `/guide/`."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/missing/\">Missing</a>\n",
    "valid": false,
    "count": 1,
    "note": "The page does not exist."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/guide/#intro\">Intro</a>\n",
    "valid": false,
    "count": 1,
    "note": "The base guide page has no element with id `intro`."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/guide/#g\">G</a>\n",
    "files": {
      "guide.html": "<title>Guide</title>\n<h1 id=\"g\">G</h1>\n"
    },
    "valid": true,
    "note": "The id exists on the composed target page (the base guide page is replaced)."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/guide\">Guide</a>\n",
    "valid": true,
    "note": "Without the trailing slash the page `/guide/` is still found here; html/link-form reports the slash."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/nope\">Missing</a>\n",
    "valid": false,
    "count": 1,
    "note": "A missing page without a trailing slash is reported here too (and by html/link-form)."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<form action=\"/missing/\"><button type=\"submit\">Go</button></form>\n<form action=\"/guide/#nope\"><button type=\"submit\">Go</button></form>\n",
    "valid": false,
    "count": 1,
    "note": "A form action to a missing page is reported; a fragment on a form action is never checked."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/a/../guide/\">x</a>\n",
    "valid": true,
    "note": "A `..` segment is html/link-form's alone; this rule does not resolve it."
  }
]
```

## html/lowercase

- Axis: html
- Stop class: C
- Check stage: source

An element or attribute name is not written in lowercase.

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

- **targets**: In every HTML source file: the tag name of every start tag, and the name of every attribute, as written in the source text. For elements of the SVG and MathML namespaces, only the tag name of the `svg` or `math` root start tag is checked; every other element name and every attribute name inside them is exempt (SVG uses camelCase names such as `viewBox` and `linearGradient`). Attributes on the `svg` and `math` root are exempt too.
- **counting**: One diagnostic per start-tag name and per attribute name that contains an ASCII uppercase letter. End tags are not reported.
- **normalization**: The source spelling is used, not the parser's lowercased name.
- **boundary**: Only A-Z count as uppercase. `<svg viewBox>` passes; `<SVG>` fails.
- **anchor**: The name itself: the tag name after `<`, or the attribute name.
- **notes**: ["Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p class=\"a\">x</p>\n<svg viewBox=\"0 0 8 8\"><linearGradient id=\"g\"></linearGradient></svg>\n",
    "valid": true,
    "note": "Lowercase HTML; SVG camelCase is exempt."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<DIV>x</DIV>\n",
    "valid": false,
    "count": 1,
    "note": "An uppercase tag name; the end tag is not reported again."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p CLASS=\"a\" Id=\"b\">x</p>\n",
    "valid": false,
    "count": 2,
    "note": "Two attribute names."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<SVG viewBox=\"0 0 8 8\"></SVG>\n",
    "valid": false,
    "count": 1,
    "note": "The svg root tag name itself must be lowercase."
  }
]
```

## html/max-depth

- Axis: html
- Stop class: C
- Check stage: composed

Elements are nested deeper than `max`.

### Level defaults

```json
{
  "relaxed": {
    "max": 24
  },
  "standard": {
    "max": 16
  },
  "strict": {
    "max": 12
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

- **targets**: Every element of the composed page: the `html` element is at depth 1, its children at depth 2, and so on. Elements of every namespace count, including everything inside inline SVG and inside template content (a template's content children are one deeper than the `template` element). The `html`, `head` and `body` elements that the parser supplies count even when not written. Elements that Kumito generates in the output head are not counted.
- **counting**: Report each element whose depth is exactly `max` + 1 (the first level over the limit). Deeper descendants are not reported separately. One diagnostic per such element.
- **boundary**: An element at depth `max` passes; at `max` + 1 it is reported.
- **anchor**: The start tag of the element at depth `max` + 1. An element that has no start tag in any source file (an implied one) is anchored at the first line, first column of the outer layout.
- **actual**: The greatest depth reached by any element in the reported element's subtree, as digits.
- **expected**: `<= ` followed by `max`
- **notes**: ["With the base fixture, `main` and the skip link are at depth 3 and the first element a page writes is at depth 4.","The composed page is the page after layouts and parts are expanded (kumito-include and kumito-slot are gone). Elements that Kumito generates for the output head are not part of the checked tree. Template content is traversed.","When the same occurrence in a layout or part gives the same diagnostic (same ruleId, locations, actual and expected) in several pages, it is reported once. Diagnostics from different occurrences within one expansion (for example two tokens of the same attribute) are not merged. Page-level requirements are reported once per page."]

### Examples

```json
[
  {
    "level": "standard",
    "options": {
      "max": 6
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<div class=\"a\"><div class=\"b\"><div class=\"c\">x</div></div></div>\n",
    "valid": true,
    "note": "Depths 4, 5, 6 with max 6."
  },
  {
    "level": "standard",
    "options": {
      "max": 6
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<div class=\"a\"><div class=\"b\"><div class=\"c\"><div class=\"d\">x</div></div></div></div>\n",
    "valid": false,
    "count": 1,
    "note": "The fourth div is at depth 7, one over."
  },
  {
    "level": "standard",
    "options": {
      "max": 6
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<div class=\"a\"><div class=\"b\"><div class=\"c\"><div class=\"d\"><div class=\"e\">x</div></div></div></div></div>\n",
    "valid": false,
    "count": 1,
    "note": "Only the first element over the limit is reported; actual is 8."
  },
  {
    "level": "standard",
    "options": {
      "max": 6
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<svg viewBox=\"0 0 8 8\"><g><g><g>x</g></g></g></svg>\n",
    "valid": false,
    "count": 1,
    "note": "Elements inside SVG count: g at depth 7."
  }
]
```

## html/max-elements

- Axis: html
- Stop class: O
- Check stage: composed

The composed page has more than `max` elements.

### Level defaults

```json
{
  "relaxed": {
    "max": 6000
  },
  "standard": {
    "max": 3000
  },
  "strict": {
    "max": 1500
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

- **targets**: Every element of the composed page, of every namespace, including `html`, `head` and `body` that the parser supplies, and including template content. Elements that Kumito generates in the output head, and the `kumito-include` and `kumito-slot` elements, are not counted.
- **counting**: The total is compared with `max`; one diagnostic per page whose total is over.
- **boundary**: A total equal to `max` passes; `max` + 1 is reported.
- **anchor**: The page's source file, line 1 column 1 (this rule cannot be disabled by a comment).
- **actual**: The total number of elements, as digits.
- **expected**: `<= ` followed by `max`
- **notes**: ["With the base fixture a page without content has 7 elements: html, head, meta, title, body, a (the skip link) and main; the base guide, about and error pages have 10 (they add h1, p and a).","The composed page is the page after layouts and parts are expanded (kumito-include and kumito-slot are gone). Elements that Kumito generates for the output head are not part of the checked tree. Template content is traversed."]

### Examples

```json
[
  {
    "level": "standard",
    "options": {
      "max": 10
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<p>a</p>\n<p>b</p>\n<p>c</p>\n",
    "valid": true,
    "note": "7 + 3 = 10 elements with max 10; the other base pages have exactly 10 too."
  },
  {
    "level": "standard",
    "options": {
      "max": 10
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<p>a</p>\n<p>b</p>\n<p>c</p>\n<p>d</p>\n",
    "valid": false,
    "count": 1,
    "note": "11 elements with max 10."
  }
]
```

## html/meta-allow

- Axis: html
- Stop class: C
- Check stage: source

A page's `meta name` is not in the allowed list.

### Level defaults

```json
{
  "relaxed": null,
  "standard": null,
  "strict": {
    "names": [
      "description",
      "robots",
      "author",
      "og:*",
      "twitter:*"
    ]
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "names": {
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

- **targets**: Every HTML-namespace `meta` element with a `name` attribute in the head region of every page and error page.
- **counting**: One diagnostic per such meta whose `name` is not allowed. An entry of `names` ending in `*` allows every name that starts with the text before the `*`; any other entry allows only that exact name. Metas with `property` instead of `name` are not checked here. A meta with an empty `name` is reported.
- **normalization**: The `name` value is ASCII-lowercased before comparison; entries are used as written.
- **boundary**: Metas that core/forbidden-meta rejects (such as `viewport`) are also reported here if their name is not allowed.
- **anchor**: The `name` attribute, from the first character of its name to the end of its value.
- **actual**: The name, lowercased.
- **notes**: ["The head region is defined as the leading run of whitespace, comments, `title` and `meta` at the top of the file.","Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<meta name=\"description\" content=\"x\">\n<meta name=\"twitter:card\" content=\"summary\">\n",
    "valid": true,
    "note": "description and a twitter: name."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<meta name=\"keywords\" content=\"x\">\n",
    "valid": false,
    "count": 1,
    "note": "keywords is not on the list."
  },
  {
    "level": "strict",
    "options": {
      "names": [
        "author"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<meta name=\"description\" content=\"x\">\n",
    "valid": false,
    "count": 1,
    "note": "A narrower list."
  }
]
```

## html/no-base-element

- Axis: html
- Stop class: L
- Check stage: source

A `<base>` element is present.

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

- **targets**: Every `base` element of the HTML namespace in every HTML source file.
- **counting**: One diagnostic per element.
- **normalization**: Element names are compared ASCII case-insensitively.
- **boundary**: Presence only.
- **anchor**: The start tag of the element, from `<` to the closing `>`, in the source file that contains it.
- **notes**: ["Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>Base is not used.</p>\n",
    "valid": true,
    "note": "No base element."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<base href=\"/\">\n<p>Text</p>\n",
    "valid": false,
    "count": 1,
    "note": "A base element."
  }
]
```

## html/no-consecutive-br

- Axis: html
- Stop class: C
- Check stage: source

Two or more `<br>` elements follow each other.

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

- **targets**: Every HTML-namespace `br` element in every HTML source file.
- **counting**: Within one parent, a run is a sequence of `br` siblings separated only by white space text and comments. Every `br` that has an earlier `br` in its run gets one diagnostic, so a run of three gives two.
- **normalization**: White space is the set matched by `\s` with the `u` flag in ECMAScript (includes U+00A0 and line terminators).
- **boundary**: Any other element or non-white-space text between two `br` elements ends the run.
- **anchor**: The start tag of the element, from `<` to the closing `>`, in the source file that contains it.
- **notes**: ["Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>a<br>b<br>c</p>\n",
    "valid": true,
    "note": "Separated by text."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>a<br><br>b</p>\n",
    "valid": false,
    "count": 1,
    "note": "Two in a row."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>a<br>\n<!-- c -->\n<br>\n<br>b</p>\n",
    "valid": false,
    "count": 2,
    "note": "A run of three separated by white space and a comment."
  }
]
```

## html/no-empty-element

- Axis: html
- Stop class: C
- Check stage: composed

An element listed in `elements` (by default `p`, `li` and the headings) has no content.

### Level defaults

```json
{
  "relaxed": null,
  "standard": {
    "elements": [
      "p",
      "li",
      "h1",
      "h2",
      "h3",
      "h4",
      "h5",
      "h6"
    ]
  },
  "strict": {
    "elements": [
      "p",
      "li",
      "h1",
      "h2",
      "h3",
      "h4",
      "h5",
      "h6"
    ]
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "elements": {
      "type": "array",
      "items": {
        "type": "string",
        "minLength": 1
      }
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Every HTML-namespace element of the composed page whose name is in `elements`.
- **counting**: One diagnostic per element that is empty: it has no child element and no text other than white space; comments are ignored. Void elements are never reported.
- **normalization**: White space is the set matched by `\s` with the `u` flag in ECMAScript (includes U+00A0 and line terminators). U+00A0 therefore counts as white space, so `<p>&nbsp;</p>` is empty. `elements` entries are matched exactly against the lowercase element name.
- **boundary**: Any child element, even an empty `span` or an `img`, makes the parent non-empty.
- **anchor**: The start tag of the element, from `<` to the closing `>`, in the source file that contains it.
- **notes**: ["The composed page is the page after layouts and parts are expanded (kumito-include and kumito-slot are gone). Elements that Kumito generates for the output head are not part of the checked tree. Template content is traversed.","When the same occurrence in a layout or part gives the same diagnostic (same ruleId, locations, actual and expected) in several pages, it is reported once. Diagnostics from different occurrences within one expansion (for example two tokens of the same attribute) are not merged. Page-level requirements are reported once per page."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>Text</p>\n<p><img src=\"/a.png\" alt=\"A\" width=\"8\" height=\"8\"></p>\n<ul><li>One</li></ul>\n",
    "valid": true,
    "note": "Content, and an image child."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p></p>\n<p>  \n </p>\n<p>&nbsp;</p>\n<p><!-- c --></p>\n",
    "valid": false,
    "count": 4,
    "note": "Empty, whitespace, a non-breaking space, and a comment only."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<ul><li></li></ul>\n<h2> </h2>\n",
    "valid": false,
    "count": 2,
    "note": "Empty li and heading."
  },
  {
    "level": "standard",
    "options": {
      "elements": [
        "div"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<div></div>\n<p></p>\n",
    "valid": false,
    "count": 1,
    "note": "elements limited to div."
  }
]
```

## html/no-empty-href

- Axis: html
- Stop class: C
- Check stage: source

A link has `href=""` or `href="#"`.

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

- **targets**: The `href` attribute of every HTML-namespace `a` and `area` element in every HTML source file.
- **counting**: One diagnostic per element whose `href` value, after trimming ASCII whitespace, is empty or exactly `#`. A bare `href` has the empty value.
- **normalization**: ASCII whitespace is U+0009, U+000A, U+000C, U+000D and U+0020.
- **boundary**: `href="#top"` and an `a` without `href` pass.
- **anchor**: The attribute, from the first character of its name to the end of its value (to the end of its name when it has no value).
- **notes**: ["Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"#top\">Top</a>\n<a>No link</a>\n",
    "valid": true,
    "note": "A real fragment and a placeholder anchor without href."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"\">x</a>\n<a href=\"#\">y</a>\n<a href>z</a>\n<a href=\" # \">w</a>\n",
    "valid": false,
    "count": 4,
    "note": "Empty, hash, bare, and padded hash."
  }
]
```

## html/no-event-handler-attr

- Axis: html
- Stop class: L
- Check stage: source

An attribute whose name starts with `on` is present.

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

- **targets**: Every attribute on every element (any namespace) in every HTML source file whose name starts with the letters `on`.
- **counting**: One diagnostic per attribute.
- **normalization**: The attribute name is compared ASCII case-insensitively. The name `on` alone also matches.
- **boundary**: Presence only. The value is not inspected (`onclick=""` is a violation).
- **anchor**: The attribute, from the first character of its name to the end of its value (to the end of its name when it has no value).
- **notes**: ["Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<button type=\"button\" data-on=\"x\">Go</button>\n",
    "valid": true,
    "note": "`data-on` does not start with `on`."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<button type=\"button\" onclick=\"go()\">Go</button>\n",
    "valid": false,
    "count": 1,
    "note": "An event handler attribute."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<svg viewBox=\"0 0 8 8\"><rect width=\"8\" height=\"8\" onload=\"\"></rect></svg>\n",
    "valid": false,
    "count": 1,
    "note": "On an SVG element, with an empty value."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/\" ONMOUSEOVER=\"x()\" onfocus=\"y()\">a</a>\n",
    "valid": false,
    "count": 2,
    "note": "Case-insensitive; one diagnostic per attribute."
  }
]
```

## html/no-iframe

- Axis: html
- Stop class: L
- Check stage: source

An `iframe`, `frame` or `frameset` element is present.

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

- **targets**: Every start tag named `iframe`, `frame` or `frameset` in every HTML source file.
- **counting**: One diagnostic per start tag. The parser discards frame and frameset start tags in a body context, so these are found on the start-tag tokens the parser's tokenizer produces; `iframe` may equally be read from the tree.
- **normalization**: Element names are compared ASCII case-insensitively.
- **boundary**: Presence only.
- **anchor**: The start tag of the element, from `<` to the closing `>`, in the source file that contains it.
- **notes**: ["Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>An iframe is not used here.</p>\n",
    "valid": true,
    "note": "The word appears only in text."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<iframe src=\"/a/\" title=\"A\"></iframe>\n",
    "valid": false,
    "count": 1,
    "note": "An iframe."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<frameset cols=\"50%,50%\"><frame src=\"/a/\"></frameset>\n",
    "valid": false,
    "count": 2,
    "note": "frameset and frame tokens are each reported even though the parser drops them in a fragment."
  }
]
```

## html/no-inline-style

- Axis: html
- Stop class: L
- Check stage: source

A `style` attribute is present on any element, including elements inside inline SVG.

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

- **targets**: Every `style` attribute on every element of the HTML, SVG and MathML namespaces in every HTML source file (pages, error pages, layouts, parts), including content inside template and noscript.
- **counting**: One diagnostic per attribute. When a start tag repeats `style`, only the first occurrence is a parsed attribute; the repeat is reported by html/valid-attribute.
- **normalization**: The attribute name is compared ASCII case-insensitively.
- **boundary**: Presence only. `style=""` and a bare `style` are violations.
- **anchor**: The attribute, from the first character of its name to the end of its value (to the end of its name when it has no value).
- **notes**: ["Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p class=\"lead\">Text</p>\n",
    "valid": true,
    "note": "No style attribute."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p style=\"color: red\">Text</p>\n",
    "valid": false,
    "count": 1,
    "note": "A style attribute on an HTML element."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<svg viewBox=\"0 0 8 8\"><rect width=\"8\" height=\"8\" style=\"fill: red\"></rect></svg>\n",
    "valid": false,
    "count": 1,
    "note": "Inside inline SVG."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p style=\"\">a</p>\n<p STYLE>b</p>\n",
    "valid": false,
    "count": 2,
    "note": "An empty value and a bare attribute still count; the name is case-insensitive."
  }
]
```

## html/no-javascript-url

- Axis: html
- Stop class: L
- Check stage: source

A URL attribute value starts with `javascript:` or `vbscript:`.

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

- **targets**: The attributes `action`, `background`, `cite`, `codebase`, `data`, `formaction`, `href`, `longdesc`, `manifest`, `poster`, `profile`, `src`, `xlink:href` on every element (any namespace) in every HTML source file.
- **counting**: One diagnostic per attribute. `srcset`, `ping`, and the SVG animation attributes (`values`, `to`, `from`, `by`) are not inspected.
- **normalization**: Start from the attribute value after character references are decoded. Remove every U+0009, U+000A and U+000D anywhere in it. Remove leading characters in U+0000 to U+0020. Compare the start of the result ASCII case-insensitively with `javascript:` and `vbscript:`.
- **boundary**: The value must start with the scheme after normalization. `/javascript:x` and `x-javascript:` do not. An empty value does not.
- **anchor**: The attribute, from the first character of its name to the end of its value (to the end of its name when it has no value).
- **notes**: ["Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/javascript-guide/\">Guide</a>\n",
    "valid": true,
    "note": "The text javascript is not at the start and is not followed by a colon scheme."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"javascript:alert(1)\">x</a>\n",
    "valid": false,
    "count": 1,
    "note": "Plain javascript URL."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\" \tJaVaScRiPt:x()\">x</a>\n",
    "valid": false,
    "count": 1,
    "note": "Leading whitespace and mixed case are ignored."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"java&#9;script:x()\">x</a>\n",
    "valid": false,
    "count": 1,
    "note": "A decoded tab inside the scheme is removed before comparing."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<form action=\"vbscript:x\"><button type=\"submit\">Go</button></form>\n",
    "valid": false,
    "count": 1,
    "note": "vbscript on form action."
  }
]
```

## html/no-manual-asset-link

- Axis: html
- Stop class: L
- Check stage: source

A `<link>` loads a stylesheet, or preloads CSS or JavaScript.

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

- **targets**: Every `link` element of the HTML namespace in every HTML source file.
- **counting**: One diagnostic per element. A `link` is a violation when any of the following holds: (1) its `rel` tokens include `stylesheet` (this covers `alternate stylesheet`); (2) its `rel` tokens include `modulepreload`; (3) its `rel` tokens include `preload` and its `as` value is `style` or `script`; (4) its `rel` tokens include `preload` and its `href` path (query and fragment removed) ends with `.css`, `.js` or `.mjs`.
- **normalization**: `rel` is split on ASCII whitespace and tokens are compared ASCII case-insensitively. `as` is compared ASCII case-insensitively after trimming ASCII whitespace. The `href` path is lowercased before the suffix test. A missing `href` never satisfies (4).
- **boundary**: `rel="preload" as="font"` with a non-CSS, non-JS `href` is allowed, as is `as="image"` or `as="fetch"`. Other `rel` values (`icon`, `canonical`, `prefetch`, `alternate`, ...) are not this rule's concern.
- **anchor**: The start tag of the element, from `<` to the closing `>`, in the source file that contains it.
- **notes**: ["Kumito links the CSS and JS files that belong to a page by itself; writing the link by hand is what this rule stops.","Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<link rel=\"preload\" as=\"font\" href=\"/fonts/a.woff2\" type=\"font/woff2\" crossorigin>\n",
    "valid": true,
    "note": "A font preload is allowed."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<link rel=\"icon\" href=\"/favicon.ico\">\n",
    "valid": true,
    "note": "An icon link is allowed."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<link rel=\"stylesheet\" href=\"/a.css\">\n",
    "valid": false,
    "count": 1,
    "note": "Stylesheet."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<link rel=\"preload\" as=\"style\" href=\"/x\">\n<link rel=\"preload\" href=\"/b.js\">\n<link rel=\"modulepreload\" href=\"/m\">\n",
    "valid": false,
    "count": 3,
    "note": "preload with as=style, preload of a .js href, and modulepreload."
  }
]
```

## html/no-manual-generated-head

- Axis: html
- Stop class: L
- Check stage: source

An outer layout's head contains a tag that Kumito generates: `meta charset`, canonical link, `og:url`, Content-Security-Policy meta, `referrer` meta, or a `describedby` link.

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

- **targets**: Every element that is a descendant of the `head` element of every outer layout (root layout and group layouts with `<html>`), HTML namespace.
- **counting**: One diagnostic per element matching any of: a `meta` with a `charset` attribute; a `link` whose `rel` tokens include `canonical`; a `meta` whose `property` is exactly `og:url`; a `meta` whose `http-equiv` is `content-security-policy`; a `meta` whose `name` is `referrer`; a `link` whose `rel` tokens include `describedby`.
- **normalization**: `rel` tokens, `http-equiv` and `name` are compared ASCII case-insensitively; `property` exactly.
- **boundary**: `meta http-equiv="refresh"` and `meta name="viewport"` are not generated by Kumito and are not reported. Elements outside the head are not reported. In page head regions the same tags are reported by core/forbidden-meta.
- **anchor**: The start tag of the element, from `<` to the closing `>`, in the source file that contains it.
- **notes**: ["File kinds: a page is a `.html` file that is not `layout.html`, not inside `_parts/` and not an error page; an error page is a `NNN.html` file directly in srcDir with NNN from 400 to 599; a part is a `.html` file inside `_parts/`; the root layout is `layout.html` directly in srcDir; a group layout is a `layout.html` directly inside a folder named `(name)`; any other `layout.html` is an inner layout. A group layout or the root layout that contains an `<html>` start tag is an outer layout; a group layout without one is an inner layout.","Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s</title>\n<meta name=\"description\" content=\"Site\">\n</head>\n<body>\n<main>\n<kumito-slot></kumito-slot>\n</main>\n</body>\n</html>\n",
    "valid": true,
    "note": "viewport and description are the layout's own."
  },
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s</title>\n<meta charset=\"utf-8\">\n</head>\n<body>\n<main>\n<kumito-slot></kumito-slot>\n</main>\n</body>\n</html>\n",
    "valid": false,
    "count": 1,
    "note": "charset."
  },
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s</title>\n<link rel=\"canonical\" href=\"/\">\n<meta property=\"og:url\" content=\"/\">\n</head>\n<body>\n<main>\n<kumito-slot></kumito-slot>\n</main>\n</body>\n</html>\n",
    "valid": false,
    "count": 2,
    "note": "canonical and og:url."
  },
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s</title>\n<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'self'\">\n<meta name=\"referrer\" content=\"no-referrer\">\n</head>\n<body>\n<main>\n<kumito-slot></kumito-slot>\n</main>\n</body>\n</html>\n",
    "valid": false,
    "count": 2,
    "note": "CSP and referrer."
  },
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<!doctype html>\n<html lang=\"en\">\n<head>\n<title>%s</title>\n<link rel=\"describedby\" href=\"/llms.txt\">\n</head>\n<body>\n<main>\n<kumito-slot></kumito-slot>\n</main>\n</body>\n</html>\n",
    "valid": false,
    "count": 1,
    "note": "Kumito generates the describedby link to llms.txt on public pages."
  }
]
```

## html/no-object-embed

- Axis: html
- Stop class: L
- Check stage: source

An `object`, `embed` or `applet` element is present.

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

- **targets**: Every start tag named `object`, `embed` or `applet` in every HTML source file.
- **counting**: One diagnostic per element.
- **normalization**: Element names are compared ASCII case-insensitively.
- **boundary**: Presence only.
- **anchor**: The start tag of the element, from `<` to the closing `>`, in the source file that contains it.
- **notes**: ["Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>An object is not embedded.</p>\n",
    "valid": true,
    "note": "No such element."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<object data=\"/a.pdf\" type=\"application/pdf\"></object>\n",
    "valid": false,
    "count": 1,
    "note": "object."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<embed src=\"/a.swf\">\n<applet code=\"A\"></applet>\n",
    "valid": false,
    "count": 2,
    "note": "embed and applet."
  }
]
```

## html/no-presentational-inline

- Axis: html
- Stop class: C
- Check stage: source

A purely presentational inline element (by default `b`, `i`, `u`) is used.

### Level defaults

```json
{
  "relaxed": null,
  "standard": null,
  "strict": {
    "elements": [
      "b",
      "i",
      "u"
    ]
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "elements": {
      "type": "array",
      "items": {
        "type": "string",
        "minLength": 1
      }
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Every HTML-namespace element in every HTML source file whose name is in `elements`.
- **counting**: One diagnostic per element.
- **normalization**: `elements` entries are matched exactly against the lowercase element name.
- **boundary**: The element's content is not inspected.
- **anchor**: The start tag of the element, from `<` to the closing `>`, in the source file that contains it.
- **notes**: ["Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<p><strong>a</strong> <em>b</em></p>\n",
    "valid": true,
    "note": "Semantic elements."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<p><b>a</b> <i>b</i> <u>c</u></p>\n",
    "valid": false,
    "count": 3,
    "note": "The three defaults."
  },
  {
    "level": "strict",
    "options": {
      "elements": [
        "small"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<p><b>a</b> <small>b</small></p>\n",
    "valid": false,
    "count": 1,
    "note": "Only small is listed."
  }
]
```

## html/no-script-element

- Axis: html
- Stop class: L
- Check stage: source

A `<script>` element is present, including inside inline SVG. Elements that Kumito inserts itself are not checked.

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

- **targets**: Every start tag whose name is `script` (ASCII case-insensitive) in the HTML, SVG or MathML namespace, in every HTML source file, including content inside template and noscript.
- **counting**: One diagnostic per element, whatever its type, `src` or content (`type="application/ld+json"` and `type="module"` included).
- **normalization**: Element names are compared ASCII case-insensitively.
- **boundary**: Presence only.
- **anchor**: The start tag of the element, from `<` to the closing `>`, in the source file that contains it.
- **notes**: ["The script elements that Kumito adds to the output head to load the page's JavaScript are created after checking and are never part of a checked tree.","Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>Text</p>\n",
    "valid": true,
    "note": "No script element."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<script>alert(1)</script>\n",
    "valid": false,
    "count": 1,
    "note": "Inline script."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<script src=\"/a.js\" defer></script>\n",
    "valid": false,
    "count": 1,
    "note": "External script."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<script type=\"application/ld+json\">{}</script>\n",
    "valid": false,
    "count": 1,
    "note": "Data blocks are scripts too."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<svg viewBox=\"0 0 8 8\"><script>x()</script></svg>\n",
    "valid": false,
    "count": 1,
    "note": "Inside SVG."
  }
]
```

## html/no-self-link

- Axis: html
- Stop class: C
- Check stage: composed

A page links to itself (a link with no fragment).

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

- **targets**: The `href` of every HTML-namespace `a` and `area` element of every composed page, including links that come from layouts and parts. Error pages have no URL and are not checked.
- **counting**: One diagnostic per link whose value starts with a single `/`, has no `#`, and whose path (before any `?`, percent-decoded as UTF-8) equals the URL of the page being checked. A query string does not matter.
- **normalization**: Path comparison is exact and case-sensitive. The page URL is the page's URL (`a/b.html` is `/a/b/`, `a/index.html` is `/a/`, the root `index.html` is `/`).
- **boundary**: A link with any `#` (`/guide/#x`), an absolute URL to the same page, and a path without the trailing slash do not match.
- **anchor**: The attribute, from the first character of its name to the end of its value (to the end of its name when it has no value).
- **notes**: ["A site navigation shared by a layout therefore needs the current page's link written without `href` (or as plain text) on that page.","The composed page is the page after layouts and parts are expanded (kumito-include and kumito-slot are gone). Elements that Kumito generates for the output head are not part of the checked tree. Template content is traversed.","When the same occurrence in a layout or part gives the same diagnostic (same ruleId, locations, actual and expected) in several pages, it is reported once. Diagnostics from different occurrences within one expansion (for example two tokens of the same attribute) are not merged. Page-level requirements are reported once per page."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/guide/\">Guide</a>\n<a href=\"/#top\">Top</a>\n",
    "valid": true,
    "note": "Another page, and a fragment link to this page."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/\">Home</a>\n",
    "valid": false,
    "count": 1,
    "note": "The page `index.html` has the URL `/`."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>x</p>\n",
    "files": {
      "layout.html": "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s</title>\n</head>\n<body>\n<nav><a href=\"/\">Home</a></nav>\n<main>\n<kumito-slot></kumito-slot>\n</main>\n</body>\n</html>\n"
    },
    "valid": false,
    "count": 1,
    "note": "A link in the layout counts on every page, here on the page at `/`."
  },
  {
    "level": "strict",
    "file": "docs/index.html",
    "input": "<title>Docs</title>\n<a href=\"/docs/?x=1\">Same</a>\n",
    "valid": false,
    "count": 1,
    "note": "The query does not make it a different page."
  }
]
```

## html/no-style-element

- Axis: html
- Stop class: L
- Check stage: source

A `<style>` element is present, including inside inline SVG.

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

- **targets**: Every start tag whose name is `style` (ASCII case-insensitive) in the HTML, SVG or MathML namespace, in every HTML source file, including content inside template and noscript.
- **counting**: One diagnostic per element. The element's content is not inspected.
- **normalization**: Element names are compared ASCII case-insensitively.
- **boundary**: Presence only. An empty `<style></style>` is a violation.
- **anchor**: The start tag of the element, from `<` to the closing `>`, in the source file that contains it.
- **notes**: ["Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>Text</p>\n",
    "valid": true,
    "note": "No style element."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<style>p { color: red }</style>\n<p>Text</p>\n",
    "valid": false,
    "count": 1,
    "note": "A style element in the body."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<svg viewBox=\"0 0 8 8\"><style>rect { fill: red }</style></svg>\n",
    "valid": false,
    "count": 1,
    "note": "A style element inside SVG."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<noscript><style></style></noscript>\n",
    "valid": false,
    "count": 1,
    "note": "Inside noscript, which is parsed as markup."
  }
]
```

## html/no-wrapper-soup

- Axis: html
- Stop class: C
- Check stage: composed

Attribute-less `div` and `span` elements are nested one inside another more than `maxChain` levels deep.

### Level defaults

```json
{
  "relaxed": null,
  "standard": {
    "maxChain": 3
  },
  "strict": {
    "maxChain": 2
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "maxChain": {
      "type": "integer",
      "minimum": 0
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: HTML-namespace `div` and `span` elements of the composed page that have no attributes at all (any attribute, including `class`, `id`, `style`, `data-*` and `hidden`, makes an element a non-wrapper).
- **counting**: The chain length of a wrapper is the number of consecutive wrappers from it up through its parent, grandparent, and so on, stopping at the first ancestor that is not a wrapper (a wrapper's parent must be a wrapper; siblings and text do not matter; a template boundary stops the chain). Report each wrapper whose chain length equals `maxChain` + 1: one diagnostic per such wrapper, so deeper levels are not reported again. `div` and `span` count together.
- **boundary**: A chain of exactly `maxChain` passes; `maxChain` + 1 is reported. `maxChain` = 0 reports every attribute-less div and span.
- **anchor**: The start tag of the element, from `<` to the closing `>`, in the source file that contains it.
- **actual**: `maxChain` plus the number of wrappers in the longest chain of nested wrappers that continues below the reported one (including itself), as digits.
- **expected**: `<= ` followed by `maxChain`
- **notes**: ["Layouts and parts are expanded, so a chain can cross a part boundary.","The composed page is the page after layouts and parts are expanded (kumito-include and kumito-slot are gone). Elements that Kumito generates for the output head are not part of the checked tree. Template content is traversed.","When the same occurrence in a layout or part gives the same diagnostic (same ruleId, locations, actual and expected) in several pages, it is reported once. Diagnostics from different occurrences within one expansion (for example two tokens of the same attribute) are not merged. Page-level requirements are reported once per page."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<div><div><div>x</div></div></div>\n",
    "valid": true,
    "note": "Three wrappers with maxChain 3."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<div><div><div><div>x</div></div></div></div>\n",
    "valid": false,
    "count": 1,
    "note": "Four wrappers: the fourth is reported with actual 4."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<div><span><div><span>x</span></div></span></div>\n",
    "valid": false,
    "count": 1,
    "note": "div and span count together."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<div><div class=\"a\"><div><div>x</div></div></div></div>\n",
    "valid": true,
    "note": "The class attribute breaks the chain."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<div><div><div>x</div></div></div>\n",
    "valid": false,
    "count": 1,
    "note": "Strict allows only two."
  }
]
```

## html/parse-error

- Axis: html
- Stop class: L
- Check stage: source

The HTML has a syntax error: an unclosed or wrongly crossed element, a stray `<` or `&`, or another parser error.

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

- **targets**: The source text of every HTML source file.
- **counting**: Two sources, both reported under this rule. (1) Every parse error that the pinned HTML parser reports for the file, except these error kinds: duplicate attribute (reported by html/valid-attribute), missing doctype (documents need no doctype because Kumito writes it) and misplaced doctype (reported by core/page-document). (2) Every `&` in the source text of a text node (including title and textarea content) or of an attribute value that does not start a complete character reference, that is `&#` followed by decimal digits and `;`, `&#x` or `&#X` followed by hexadecimal digits and `;`, or `&` followed by a named reference from the HTML named character reference table with its closing `;`. The contents of script and style elements and of comments are not examined for (2). One diagnostic per error or per `&`.
- **normalization**: For (2) the raw source text is examined before character references are decoded.
- **boundary**: `&amp;` is fine. `A & B`, `a&b`, `?a=1&b=2` in an attribute value, and `&copy` without `;` are violations. A raw `<` in text that does not begin a tag, comment or doctype (`a < b`) is reported by (1).
- **anchor**: For (1): the position the parser reports. For (2): the `&` character itself (one column wide). For an element still open at the end of the file whose end tag cannot be omitted (`div`, `span`, `ul` ...): the start tag of the innermost such element. Open elements that may omit their end tag (`p`, `li`, ...) are not errors.
- **notes**: ["A page fragment is parsed in a body context, so a missing doctype or head is never an error. Elements that closing tags omit legally (`li`, `p`, `td`, ...) are not errors; html/explicit-end-tag handles those.","Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>Tom &amp; Jerry &copy; 2026</p>\n",
    "valid": true,
    "note": "Complete character references."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<div><span>Text</div>\n",
    "valid": false,
    "count": 1,
    "note": "`</div>` closes while `span` is still open."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>A & B</p>\n",
    "valid": false,
    "count": 1,
    "note": "A raw ampersand."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/?a=1&b=2\">x</a>\n",
    "valid": false,
    "count": 1,
    "note": "A raw ampersand in an attribute value."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>1 < 2</p>\n",
    "valid": false,
    "count": 1,
    "note": "A raw less-than sign."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<div>\n<p>Open\n",
    "valid": false,
    "count": 1,
    "note": "A div left open at the end of the file is reported at its start tag; the open `p` may omit its end tag and is not an error."
  }
]
```

## html/resource-exists

- Axis: html
- Stop class: L
- Check stage: site

A site-internal file reference points to a file that does not exist.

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

- **targets**: Site-internal references (a value that starts with a single `/`) in the composed pages, from: `img` and `source` `src` and every `srcset` URL; `video` `src` and `poster`; `audio` and `track` `src`; `link` `href` for any rel not covered by html/no-manual-asset-link or html/no-manual-generated-head (`icon`, `apple-touch-icon`, ...); the `content` of `meta property="og:image"`; and `href` of `a` and `area` when the path is asset-like (its last segment contains a `.`).
- **counting**: One diagnostic per reference (per URL for `srcset`). A reference is resolved by percent-decoding its path (UTF-8) after cutting at the first `?` or `#`, then comparing the path without its leading `/` with the source path of every file of kind asset, after removing group folders `(name)/`. The reference is a violation when no asset matches. Pages, parts, layouts, CSS files and JS files are not assets, so pointing an `img` at `/guide/` or at a `.css` source is a violation.
- **normalization**: Comparison is exact and case-sensitive on every platform. A path that cannot be percent-decoded as UTF-8 matches nothing.
- **boundary**: Paths with a `.` or `..` segment, an empty segment, or no leading `/` belong to html/link-form and are not judged here. `data:` URIs, values with a scheme and values starting with `//` are not site-internal and are skipped here (site/external-resource judges external resources).
- **anchor**: The attribute, from the first character of its name to the end of its value (to the end of its name when it has no value).
- **notes**: ["For `a` and `area`, a path with no `.` in its last segment is a page reference and is judged by html/link-internal, never here (a path that matches no asset is read as a page, and page URLs never have a `.` in the last segment).","The composed page is the page after layouts and parts are expanded (kumito-include and kumito-slot are gone). Elements that Kumito generates for the output head are not part of the checked tree. Template content is traversed.","When the same occurrence in a layout or part gives the same diagnostic (same ruleId, locations, actual and expected) in several pages, it is reported once. Diagnostics from different occurrences within one expansion (for example two tokens of the same attribute) are not merged. Page-level requirements are reported once per page."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"/img/logo.png\" alt=\"Logo\" width=\"8\" height=\"8\">\n",
    "files": {
      "img/logo.png": "<binary>"
    },
    "valid": true,
    "note": "The asset exists."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"/img/none.png\" alt=\"x\" width=\"8\" height=\"8\">\n",
    "valid": false,
    "count": 1,
    "note": "The asset is missing."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"/a.png\" alt=\"x\" srcset=\"/a.png 1x, /b.png 2x\" width=\"8\" height=\"8\">\n",
    "files": {
      "a.png": "<binary>"
    },
    "valid": false,
    "count": 1,
    "note": "Only the second srcset URL is missing."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/files/manual.pdf\">Manual</a>\n",
    "valid": false,
    "count": 1,
    "note": "An asset-like href on a link is judged here."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"/img/logo.png\" alt=\"Logo\" width=\"8\" height=\"8\">\n",
    "files": {
      "(shared)/img/logo.png": "<binary>"
    },
    "valid": true,
    "note": "Group folders are removed before matching: the file is `(shared)/img/logo.png`."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"/guide/\" alt=\"x\" width=\"8\" height=\"8\">\n",
    "valid": false,
    "count": 1,
    "note": "A page URL (the base guide page) is not an asset."
  }
]
```

## html/sectioning-heading

- Axis: html
- Stop class: C
- Check stage: composed

A `section`, `article`, `aside` or `nav` has neither a heading nor an `aria-label`.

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

- **targets**: Every HTML-namespace `section`, `article`, `aside` and `nav` element of the composed page.
- **counting**: One diagnostic per element that has no heading and no `aria-label`. An element has a heading when it has a descendant `h1` to `h6` that is not inside another `section`, `article`, `aside` or `nav` element nested within it (a heading of a nested sectioning element does not count for the outer one). `aria-labelledby` does not satisfy the rule.
- **normalization**: `aria-label` counts when its value contains at least one character that is not ASCII whitespace.
- **boundary**: An empty heading still counts as a heading (a11y/heading-nonempty judges emptiness).
- **anchor**: The start tag of the element, from `<` to the closing `>`, in the source file that contains it.
- **notes**: ["The composed page is the page after layouts and parts are expanded (kumito-include and kumito-slot are gone). Elements that Kumito generates for the output head are not part of the checked tree. Template content is traversed.","When the same occurrence in a layout or part gives the same diagnostic (same ruleId, locations, actual and expected) in several pages, it is reported once. Diagnostics from different occurrences within one expansion (for example two tokens of the same attribute) are not merged. Page-level requirements are reported once per page."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>A</h1>\n<section>\n<h2>B</h2>\n<p>x</p>\n</section>\n<nav aria-label=\"Pages\"><a href=\"/\">Home</a></nav>\n",
    "valid": true,
    "note": "A heading, and an aria-label."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<section>\n<p>x</p>\n</section>\n",
    "valid": false,
    "count": 1,
    "note": "No heading, no label."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<section>\n<article>\n<h2>Inner</h2>\n</article>\n</section>\n",
    "valid": false,
    "count": 1,
    "note": "The section's only heading belongs to the nested article; only the section is reported."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<nav aria-label=\"  \"><a href=\"/\">Home</a></nav>\n<aside aria-labelledby=\"t\"><p id=\"t\">Side</p></aside>\n",
    "valid": false,
    "count": 2,
    "note": "A blank aria-label and aria-labelledby alone do not count."
  }
]
```

## html/single-main

- Axis: html
- Stop class: C
- Check stage: composed

The composed page does not contain exactly one `<main>`.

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

- **targets**: Every HTML-namespace `main` element of every composed page and error page (template content included), hidden or not.
- **counting**: Zero: one diagnostic for the page. Two or more: every `main` after the first gets one diagnostic, with locations [that main, the first main]. `actual` is the number of mains, `expected` is `= 1`.
- **boundary**: Exactly one passes.
- **anchor**: Zero: the page's source file at line 1 column 1. Otherwise the start tag of the extra `main`.
- **actual**: The number of `main` elements, as digits.
- **expected**: `= 1`
- **notes**: ["The composed page is the page after layouts and parts are expanded (kumito-include and kumito-slot are gone). Elements that Kumito generates for the output head are not part of the checked tree. Template content is traversed.","When the same occurrence in a layout or part gives the same diagnostic (same ruleId, locations, actual and expected) in several pages, it is reported once. Diagnostics from different occurrences within one expansion (for example two tokens of the same attribute) are not merged. Page-level requirements are reported once per page."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>x</p>\n",
    "valid": true,
    "note": "The layout supplies the only main."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<main><p>x</p></main>\n",
    "valid": false,
    "count": 1,
    "note": "The page adds a second main."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>x</p>\n",
    "files": {
      "layout.html": "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s</title>\n</head>\n<body>\n<kumito-slot></kumito-slot>\n</body>\n</html>\n",
      "guide.html": null,
      "about.html": null,
      "404.html": null
    },
    "valid": false,
    "count": 1,
    "note": "No main anywhere (the other base pages are removed so that only this page is counted)."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<main><p>x</p></main>\n",
    "files": {
      "layout.html": "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s</title>\n</head>\n<body>\n<kumito-slot></kumito-slot>\n</body>\n</html>\n",
      "guide.html": null,
      "about.html": null,
      "404.html": null
    },
    "valid": true,
    "note": "The page supplies the only main (the other base pages, which have none in this layout, are removed)."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>x</p>\n",
    "files": {
      "layout.html": "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s</title>\n</head>\n<body>\n<kumito-slot></kumito-slot>\n</body>\n</html>\n"
    },
    "valid": false,
    "count": 4,
    "note": "A layout without main: every page and the error page lacks one, one diagnostic per page."
  }
]
```

## html/target-blank-rel

- Axis: html
- Stop class: C
- Check stage: source

A link that opens in a new window lacks the required `rel` tokens.

### Level defaults

```json
{
  "relaxed": {
    "rel": "noopener"
  },
  "standard": {
    "rel": "noopener"
  },
  "strict": {
    "rel": "noopener noreferrer"
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "rel": {
      "enum": [
        "noopener",
        "noopener noreferrer"
      ]
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Every HTML-namespace `a`, `area` and `form` element whose `target` attribute is `_blank`.
- **counting**: One diagnostic per such element whose `rel` attribute does not contain every token of the `rel` option. `noreferrer` alone does not satisfy `noopener`; the tokens must be written.
- **normalization**: `target` is compared ASCII case-insensitively after trimming ASCII whitespace. `rel` is split on ASCII whitespace and its tokens are compared ASCII case-insensitively.
- **boundary**: An element with no `target`, or another target, is not checked.
- **anchor**: The `target` attribute, from the first character of its name to the end of its value.
- **actual**: The `rel` value as written, or null when there is no `rel`.
- **expected**: The `rel` option's value.
- **notes**: ["Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"https://example.com/\" target=\"_blank\" rel=\"noopener\">x</a>\n<a href=\"/a/\" target=\"_self\">y</a>\n",
    "valid": true,
    "note": "noopener present; other target ignored."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"https://example.com/\" target=\"_blank\">x</a>\n",
    "valid": false,
    "count": 1,
    "note": "No rel."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"https://example.com/\" target=\"_BLANK\" rel=\"noreferrer\">x</a>\n",
    "valid": false,
    "count": 1,
    "note": "noreferrer does not stand in for noopener."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"https://example.com/\" target=\"_blank\" rel=\"noopener\">x</a>\n",
    "valid": false,
    "count": 1,
    "note": "Strict needs noreferrer too."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"https://example.com/\" target=\"_blank\" rel=\"Noreferrer NOOPENER nofollow\">x</a>\n",
    "valid": true,
    "note": "Tokens in any order and case."
  }
]
```

## html/unique-id

- Axis: html
- Stop class: L
- Check stage: composed

Two elements of the composed page share the same `id`.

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

- **targets**: Every `id` attribute of every element (any namespace, template content included) of the composed page.
- **counting**: Elements are visited in document order. For each id value that occurs more than once, every occurrence after the first gets one diagnostic. Its locations are [that occurrence, the first occurrence, then the remaining occurrences (neither that one nor the first) in document order].
- **normalization**: Values are compared exactly (case-sensitive, no trimming, no character-reference difference after decoding). An empty value is ignored.
- **boundary**: Two occurrences give one diagnostic with two locations; three give two diagnostics with three locations each.
- **anchor**: The `id` attribute of the later occurrence, from the first character of its name to the end of its value.
- **notes**: ["The composed page is the page after layouts and parts are expanded (kumito-include and kumito-slot are gone). Elements that Kumito generates for the output head are not part of the checked tree. Template content is traversed.","Duplicates may come from different files (a layout and a page); locations then name each file.","When the same occurrence in a layout or part gives the same diagnostic (same ruleId, locations, actual and expected) in several pages, it is reported once. Diagnostics from different occurrences within one expansion (for example two tokens of the same attribute) are not merged. Page-level requirements are reported once per page."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h2 id=\"a\">A</h2>\n<h2 id=\"b\">B</h2>\n",
    "valid": true,
    "note": "Distinct ids."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h2 id=\"a\">A</h2>\n<h2 id=\"a\">B</h2>\n",
    "valid": false,
    "count": 1,
    "note": "A duplicate within the page."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h2 id=\"a\">A</h2>\n<h2 id=\"a\">B</h2>\n<h2 id=\"a\">C</h2>\n",
    "valid": false,
    "count": 2,
    "note": "Three occurrences give two diagnostics, each with three locations."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h2 id=\"top\">A</h2>\n",
    "files": {
      "layout.html": "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s</title>\n</head>\n<body>\n<header id=\"top\">Site</header>\n<main>\n<kumito-slot></kumito-slot>\n</main>\n</body>\n</html>\n"
    },
    "valid": false,
    "count": 1,
    "note": "The page repeats an id that the layout already defines."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h2 id=\"A\">A</h2>\n<h2 id=\"a\">B</h2>\n",
    "valid": true,
    "note": "Case-sensitive: A and a differ."
  }
]
```

## html/valid-attribute

- Axis: html
- Stop class: L
- Check stage: source

An attribute is unknown for its element, repeated, has a value outside its allowed set, or has a malformed `srcset`.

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

- **targets**: Attributes of elements of the HTML namespace in every HTML source file, plus the repeated-attribute check on elements of every namespace. Elements whose name starts with `kumito-` are skipped (core/include-syntax covers them). Four checks, each reported under this rule. (1) Repeated attribute: a start tag that writes the same attribute name (compared ASCII case-insensitively) more than once. (2) Unknown attribute: an attribute that is not allowed on the element. Allowed are the global attributes `accesskey`, `autocapitalize`, `autofocus`, `class`, `contenteditable`, `dir`, `draggable`, `enterkeyhint`, `hidden`, `id`, `inert`, `inputmode`, `is`, `itemid`, `itemprop`, `itemref`, `itemscope`, `itemtype`, `lang`, `nonce`, `popover`, `slot`, `spellcheck`, `style`, `tabindex`, `title`, `translate`, `writingsuggestions`; any `data-*` attribute whose name has at least one character after `data-` and no ASCII uppercase letter; any `aria-*` attribute and `role` (their values are checked by a11y/aria-valid); any attribute whose name starts with `on`, ASCII case-insensitively (html/no-event-handler-attr reports those); the presentational attributes listed under html/valid-element; and the element-specific attributes defined for that element in the pinned HTML metadata (see the dependency versions). (3) Enumerated value: an attribute with a closed value set has a value outside it (the sets are listed in notes). (4) `srcset` on `img` and `source`: see counting.
- **counting**: One diagnostic per repeat, per unknown attribute, per bad value and per `srcset` error. For (1) report the second and every later occurrence, with locations [that occurrence, the first occurrence]. For (4): `srcset` is parsed with the WHATWG algorithm for parsing a srcset attribute. It is an error when the list has no candidate, a candidate has more than one descriptor, a descriptor is neither a width descriptor (`^[1-9][0-9]*w$`) nor a density descriptor (a number greater than 0 followed by `x`, `^(0|[1-9][0-9]*)(\.[0-9]+)?x$` with a non-zero value), width and density descriptors are mixed across candidates, two candidates have the same descriptor (a candidate with no descriptor counts as `1x`), or a width descriptor is used and the element has no `sizes` attribute.
- **normalization**: Attribute names and enumerated values are compared ASCII case-insensitively after trimming ASCII whitespace from the value. A boolean attribute (list in notes) is valid with the value empty or equal to its own name; any other value is an enumerated-value error. `hidden` is also valid with `until-found`.
- **boundary**: An attribute with no value is the empty value. Element-specific attribute sets are those of the pinned metadata; attributes of SVG and MathML elements are not checked for (2) and (3).
- **anchor**: For (1) and (2) and (3): The attribute, from the first character of its name to the end of its value (to the end of its name when it has no value). For (4): the `srcset` attribute.
- **notes**: ["Enumerated sets: `dir` ltr|rtl|auto; `button` `type` submit|reset|button; `input` `type` button|checkbox|color|date|datetime-local|email|file|hidden|image|month|number|password|radio|range|reset|search|submit|tel|text|time|url|week; `form` `method` get|post|dialog; `target` (on `a`, `area`, `form`) a browsing context name or _blank|_self|_parent|_top (a name starting with `_` must be one of the four); `loading` lazy|eager; `decoding` sync|async|auto; `fetchpriority` high|low|auto; `crossorigin` empty|anonymous|use-credentials; `preload` none|metadata|auto (and empty); `scope` row|col|rowgroup|colgroup|auto; `wrap` soft|hard; `spellcheck` true|false|empty; `draggable` true|false; `contenteditable` true|false|plaintext-only|empty; `translate` yes|no|empty; `autocapitalize` off|none|on|sentences|words|characters; `kind` subtitles|captions|descriptions|chapters|metadata; `shape` rect|circle|poly|default.","Boolean attributes: allowfullscreen, async, autofocus, autoplay, checked, controls, default, defer, disabled, formnovalidate, hidden, inert, ismap, itemscope, loop, multiple, muted, nomodule, novalidate, open, playsinline, readonly, required, reversed, selected. html/boolean-attr-style separately reports any boolean attribute written with a value.","Presentational attributes are reported by html/valid-element, not here, so they are not also reported as unknown.","Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"/a.png\" alt=\"A\" srcset=\"/a.png 1x, /a2.png 2x\" width=\"8\" height=\"8\">\n<input type=\"text\" disabled>\n",
    "valid": true,
    "note": "Known attributes, valid srcset, boolean attribute."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p id=\"a\" id=\"b\">x</p>\n",
    "valid": false,
    "count": 1,
    "note": "A repeated attribute (the second occurrence is reported, with the first as a second location)."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p foo=\"1\">x</p>\n",
    "valid": false,
    "count": 1,
    "note": "An unknown attribute."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<button type=\"push\">x</button>\n<input disabled=\"false\">\n",
    "valid": false,
    "count": 2,
    "note": "A value outside the enumerated set and a boolean attribute with another value."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"/a.png\" alt=\"A\" srcset=\"/a.png 100w, /b.png 2x\" sizes=\"100vw\">\n",
    "valid": false,
    "count": 1,
    "note": "Width and density descriptors mixed."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"/a.png\" alt=\"A\" srcset=\"/a.png 100w, /b.png 200w\" sizes=\"100vw\">\n",
    "valid": true,
    "note": "Width descriptors with sizes."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"/a.png\" alt=\"A\" srcset=\"/a.png 100w, /b.png 200w\">\n",
    "valid": false,
    "count": 1,
    "note": "Width descriptors without sizes."
  }
]
```

## html/valid-element

- Axis: html
- Stop class: L
- Check stage: source

An obsolete element, a presentational attribute, or a custom element other than `kumito-` ones is used.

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

- **targets**: Every start tag and attribute in every HTML source file, in three groups. (1) Obsolete elements, matched on start-tag tokens by name: `acronym`, `basefont`, `bgsound`, `big`, `blink`, `center`, `command`, `content`, `dir`, `font`, `image`, `isindex`, `keygen`, `listing`, `marquee`, `menuitem`, `multicol`, `nextid`, `nobr`, `noembed`, `noframes`, `plaintext`, `rb`, `rtc`, `shadow`, `spacer`, `strike`, `tt`, `xmp`. (`applet`, `frame` and `frameset` belong to html/no-object-embed and html/no-iframe.) (2) Presentational attributes on elements of the HTML namespace: `align` (any element), `alink`, `background` (`body`, `table`, `td`, `th`), `bgcolor`, `border` (`img`, `object`, `table`), `cellpadding`, `cellspacing`, `char`, `charoff`, `clear`, `compact`, `frame` (`table`), `hspace`, `link` (`body`), `marginheight`, `marginwidth`, `noshade`, `nowrap`, `rules`, `scrolling`, `size` (`hr`), `text` (`body`), `valign`, `vlink`, `vspace`, and `width` or `height` on `table`, `td`, `th`, `col`, `colgroup`, `hr`, `pre`. (3) Unknown elements: an element of the HTML namespace whose name is not in the known HTML element set (a, abbr, address, area, article, aside, audio, b, base, bdi, bdo, blockquote, body, br, button, canvas, caption, cite, code, col, colgroup, data, datalist, dd, del, details, dfn, dialog, div, dl, dt, em, embed, fieldset, figcaption, figure, footer, form, h1, h2, h3, h4, h5, h6, head, header, hgroup, hr, html, i, iframe, img, input, ins, kbd, label, legend, li, link, main, map, mark, math, menu, meta, meter, nav, noscript, object, ol, optgroup, option, output, p, param, picture, pre, progress, q, rp, rt, ruby, s, samp, script, search, section, select, slot, small, source, span, strong, style, sub, summary, sup, svg, table, tbody, td, template, textarea, tfoot, th, thead, time, title, tr, track, u, ul, var, video, wbr) and does not start with `kumito-`; this covers both names with a hyphen (`<my-card>`) and without (`<foo>`).
- **counting**: One diagnostic per element or attribute. An element named in group 1 is reported once and not also as unknown.
- **normalization**: Names are compared ASCII case-insensitively.
- **boundary**: SVG and MathML elements are not checked for (3), and their attributes are not checked for (2). Elements whose names start with `kumito-` are skipped here (core/include-syntax judges them). `width` and `height` are valid on `img`, `video`, `canvas`, `iframe`, `embed`, `object`, `input`, `source` and are reported only on the elements listed in group 2.
- **anchor**: Groups 1 and 3: The start tag of the element, from `<` to the closing `>`, in the source file that contains it. Group 2: The attribute, from the first character of its name to the end of its value (to the end of its name when it has no value).
- **notes**: ["Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>Text</p>\n<kumito-include src=\"nav\"></kumito-include>\n",
    "valid": true,
    "note": "Known elements; a kumito- element is left to the include rules."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<center>Text</center>\n",
    "valid": false,
    "count": 1,
    "note": "An obsolete element."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<table width=\"100%\" bgcolor=\"#fff\"><tr><td align=\"left\">x</td></tr></table>\n",
    "valid": false,
    "count": 3,
    "note": "Three presentational attributes."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<my-card>x</my-card>\n<foo>y</foo>\n",
    "valid": false,
    "count": 2,
    "note": "Custom elements with and without a hyphen."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"/a.png\" alt=\"A\" width=\"8\" height=\"8\">\n",
    "valid": true,
    "note": "width and height on img are fine."
  }
]
```

## html/valid-nesting

- Axis: html
- Stop class: L
- Check stage: composed

Elements are nested in a way the HTML content model does not allow: block content inside `p`, a link inside a link, interactive content inside interactive content, a non-`li` directly inside a list, or a malformed table.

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

- **targets**: The composed page, read as a literal tree: the tree obtained by pairing start and end tags as written, where an element whose end tag is omitted ends at the end tag of an ancestor or at one of the following closed rules, and with no other repair (no foster parenting, no implied tbody): a start tag of `li` ends the open `li`; a start tag of `dt` or `dd` ends the open `dt` or `dd`; a start tag of `tr` ends the open `tr`; a start tag of `td` or `th` ends the open `td` or `th`; a start tag of `thead`, `tbody` or `tfoot` ends the open `thead`, `tbody` or `tfoot` (the three form one group). Each rule also ends everything open inside the ended element. No other rule applies; in particular a `p` is not ended by a following block element, so `<p><div>` is a `div` inside a `p`. Only the five groups below are checked.
- **counting**: One diagnostic per offending element or per misplaced child. Group 1: an element whose content model is phrasing content (`p`, `h1`-`h6`, `pre`, `span`, `em`, `strong`, `small`, `code`, `kbd`, `samp`, `var`, `abbr`, `cite`, `dfn`, `q`, `s`, `mark`, `sub`, `sup`, `time`, `u`, `b`, `i`, `bdi`, `bdo`, `label`) has a child element that is not phrasing content. Phrasing elements are `a`, `abbr`, `area` inside `map`, `audio`, `b`, `bdi`, `bdo`, `br`, `button`, `canvas`, `cite`, `code`, `data`, `datalist`, `del`, `dfn`, `em`, `embed`, `i`, `iframe`, `img`, `input`, `ins`, `kbd`, `label`, `link`, `map`, `mark`, `math`, `meta`, `meter`, `noscript`, `object`, `output`, `picture`, `progress`, `q`, `ruby`, `s`, `samp`, `script`, `select`, `slot`, `small`, `span`, `strong`, `sub`, `sup`, `svg`, `template`, `textarea`, `time`, `u`, `var`, `video`, `wbr`; the diagnostic is on the child. Group 2: an `a` element that has an `a` element as a descendant at any depth; the diagnostic is on the inner `a`. Group 3: an interactive element that is a descendant of an `a` that has `href`, or of a `button`; interactive elements are `a` with `href`, `button`, `details`, `embed`, `iframe`, `label`, `select`, `textarea`, `input` whose `type` is not `hidden`, `audio` or `video` with `controls`, `img` or `object` with `usemap`; the diagnostic is on the inner element. Group 4: a child element of `ul`, `ol` or `menu` that is not `li`, `script` or `template`; an `li` whose parent is not `ul`, `ol` or `menu`; a child element of `dl` that is not `dt`, `dd`, `div`, `script` or `template`; a child element of a `div` inside `dl` that is not `dt`, `dd`, `script` or `template`; a `dt` or `dd` whose parent is not `dl` or such a `div`. Group 5: child elements of `table` other than `caption`, `colgroup`, `thead`, `tbody`, `tfoot`, `tr`, `script`, `template`; more than one `caption`, `thead` or `tfoot`; `caption` not first; `thead` not before the first `tbody`, `tr` or `tfoot`; `tfoot` not after all `tbody` and `tr`; `tbody` mixed with direct `tr` children; child elements of `thead`, `tbody`, `tfoot` other than `tr`, `script`, `template`; child elements of `tr` other than `td`, `th`, `script`, `template`; child elements of `colgroup` other than `col`, `template`; a `td` or `th` whose parent is not `tr`; a `tr` whose parent is not `table`, `thead`, `tbody` or `tfoot`; a `caption`, `colgroup`, `thead`, `tbody` or `tfoot` whose parent is not `table`.
- **normalization**: Element names are compared as parsed (lowercase). `a`, `ins`, `del`, `map`, `object`, `video` and `audio` are transparent and are not themselves restricted by group 1.
- **boundary**: Text nodes are never reported. Whitespace-only text between children is ignored. Direct text in a `ul` is not checked.
- **anchor**: The start tag of the offending element (the child, or the inner element, as stated per group).
- **notes**: ["The composed page is the page after layouts and parts are expanded (kumito-include and kumito-slot are gone). Elements that Kumito generates for the output head are not part of the checked tree. Template content is traversed.","The parser's own repair of these mistakes (for example closing `p` when `div` starts) would hide them, which is why a literal tree is used. Origin of each literal element is that of the element starting at the same offset in the composed text.","When the same occurrence in a layout or part gives the same diagnostic (same ruleId, locations, actual and expected) in several pages, it is reported once. Diagnostics from different occurrences within one expansion (for example two tokens of the same attribute) are not merged. Page-level requirements are reported once per page."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>Text <span>inline</span></p>\n<ul>\n<li>One</li>\n<li>Two</li>\n</ul>\n",
    "valid": true,
    "note": "Valid nesting."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p><span><div>Block</div></span></p>\n",
    "valid": false,
    "count": 1,
    "note": "A div inside span inside p: phrasing-only parents."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/a/\">x <a href=\"/b/\">y</a></a>\n",
    "valid": false,
    "count": 1,
    "note": "A link inside a link (group 2)."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<button type=\"button\"><a href=\"/a/\">x</a></button>\n",
    "valid": false,
    "count": 1,
    "note": "A link inside a button (group 3)."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<ul>\n<li>One</li>\n<p>Two</p>\n</ul>\n",
    "valid": false,
    "count": 1,
    "note": "A p directly inside ul (group 4)."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<table>\n<tr><td>1</td></tr>\n<thead><tr><th>h</th></tr></thead>\n</table>\n",
    "valid": false,
    "count": 1,
    "note": "A thead that follows a direct tr (group 5)."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>Text\n<div>Block</div>\n",
    "valid": false,
    "count": 1,
    "note": "The literal tree keeps the `div` inside the open `p` (the parser would close the `p`), so it is found."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<ul>\n<li>One\n<li>Two\n</ul>\n",
    "valid": true,
    "note": "An `li` start tag ends the open `li`; the omitted end tags are html/explicit-end-tag's concern."
  }
]
```

## html/viewport

- Axis: html
- Stop class: C
- Check stage: source

The outer layout's head has no `meta name="viewport"`.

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

- **targets**: Every outer layout file (root layout and group layouts with `<html>`), looking at HTML-namespace `meta` elements inside its `head` element (the parser supplies the head when it is not written).
- **counting**: One diagnostic per outer layout when no such meta has a `name` attribute equal to `viewport`. The `content` value is not checked here (a11y/zoom-lock looks at it).
- **normalization**: `name` is compared ASCII case-insensitively.
- **boundary**: One viewport meta is enough; extra ones are not reported by this rule.
- **anchor**: The `<head>` start tag when it is written in the file, otherwise the file at line 1 column 1.
- **notes**: ["Pages cannot write a viewport meta (core/forbidden-meta); the layout owns it.","Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>%s</title>\n</head>\n<body>\n<main>\n<kumito-slot></kumito-slot>\n</main>\n</body>\n</html>\n",
    "valid": true,
    "note": "The layout has a viewport meta."
  },
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<!doctype html>\n<html lang=\"en\">\n<head>\n<title>%s</title>\n</head>\n<body><kumito-slot></kumito-slot></body>\n</html>\n",
    "valid": false,
    "count": 1,
    "note": "No viewport meta; reported at the head start tag."
  },
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<!doctype html>\n<html lang=\"en\">\n<title>%s</title>\n<meta name=\"Viewport\" content=\"width=device-width\">\n<kumito-slot></kumito-slot>\n</html>\n",
    "valid": true,
    "note": "The name is case-insensitive and the head is implied."
  }
]
```

## html/void-style

- Axis: html
- Stop class: C
- Check stage: source

A void element is written with a closing slash (`<br />`).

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

- **targets**: Every start tag of a void HTML element (`area`, `base`, `br`, `col`, `embed`, `hr`, `img`, `input`, `link`, `meta`, `source`, `track`, `wbr`) in every HTML source file.
- **counting**: One diagnostic per such start tag that ends with `/>` (a `/` immediately before the closing `>`).
- **boundary**: `<br>` passes; `<br/>` and `<br />` are both reported. Whitespace before the slash does not matter. A slash on a non-void element (`<div />`) is a parser error (html/parse-error), not this rule. Void-looking elements inside SVG and MathML are not HTML elements and are not checked.
- **anchor**: The start tag of the element, from `<` to the closing `>`, in the source file that contains it.
- **notes**: ["Parsing: every HTML source file is parsed with the WHATWG HTML parser with scripting disabled, so the content of noscript is parsed as markup. Pages, error pages, parts and inner layouts are parsed as fragments in a body context; the root layout and group outer layouts are parsed as documents. The content of template elements is part of the tree. Positions are the parser's source locations (1-based line and column; columns count Unicode code points; only CRLF and LF end a line, a lone CR does not)."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>a<br>b</p>\n<img src=\"/a.png\" alt=\"A\">\n",
    "valid": true,
    "note": "Void elements without a slash."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>a<br />b</p>\n",
    "valid": false,
    "count": 1,
    "note": "A void element with the slash."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"/a.png\" alt=\"A\"/>\n<hr/>\n",
    "valid": false,
    "count": 2,
    "note": "Two void elements with a slash, written without a space."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<svg viewBox=\"0 0 8 8\"><path d=\"M0 0h8v8z\" /></svg>\n",
    "valid": true,
    "note": "SVG elements are not HTML void elements; the slash is fine there."
  }
]
```

## seo/favicon

- Axis: seo
- Stop class: C
- Check stage: source

Reports an outer layout whose head has no link with rel=icon.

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

- **targets**: Every outer layout file: a `layout.html` that contains an `<html>` element (the root layout and group layouts with `<html>`).
- **counting**: One diagnostic per outer layout file without a qualifying link.
- **normalization**: `rel` is split on ASCII whitespace and compared after ASCII lowercasing. A qualifying link is a `link` element in `head` whose `rel` tokens include `icon` (so `icon` and `shortcut icon` qualify; `apple-touch-icon` and `mask-icon` do not) and whose `href`, trimmed, is non-empty.
- **boundary**: One qualifying link is enough.
- **anchor**: The start tag of `head` when written in the source; otherwise the start tag of `html`.
- **notes**: ["The link must be written in the layout file itself; one that would arrive through `kumito-include` is not seen at stage source.","Whether the target file exists is checked by `html/resource-exists`.","Examples are built on the base fixture (`exampleBase` in meta.json): `files` entries replace or add base files, a `null` value removes one, and `count` is the number of diagnostics of the rule under test only."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<html lang=\"en\"><head><title>%s</title><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"></head><body><main><kumito-slot></kumito-slot></main></body></html>",
    "valid": false,
    "count": 1,
    "note": "No icon link."
  },
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<html lang=\"en\"><head><title>%s</title><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><link rel=\"apple-touch-icon\" href=\"/touch.png\"></head><body><main><kumito-slot></kumito-slot></main></body></html>",
    "valid": false,
    "count": 1,
    "note": "apple-touch-icon is not an icon link."
  },
  {
    "level": "strict",
    "file": "layout.html",
    "input": "<html lang=\"en\"><head><title>%s</title><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><link rel=\"icon\" href=\" \"></head><body><main><kumito-slot></kumito-slot></main></body></html>",
    "valid": false,
    "count": 1,
    "note": "Empty href."
  },
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<html lang=\"en\"><head><title>%s</title><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><link rel=\"icon\" href=\"/favicon.ico\"></head><body><main><kumito-slot></kumito-slot></main></body></html>",
    "valid": true,
    "note": "Icon present."
  },
  {
    "level": "standard",
    "file": "layout.html",
    "input": "<html lang=\"en\"><head><title>%s</title><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><link rel=\"Shortcut Icon\" href=\"/favicon.ico\"></head><body><main><kumito-slot></kumito-slot></main></body></html>",
    "valid": true,
    "note": "rel is case-insensitive and may hold several tokens."
  },
  {
    "level": "relaxed",
    "file": "layout.html",
    "input": "<html lang=\"en\"><head><title>%s</title><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"></head><body><main><kumito-slot></kumito-slot></main></body></html>",
    "valid": true,
    "note": "Off at relaxed."
  }
]
```

## seo/meta-description

- Axis: seo
- Stop class: C
- Check stage: composed

Requires a non-empty meta description in the output head, no longer than max (and at strict no shorter than min) characters.

### Level defaults

```json
{
  "relaxed": null,
  "standard": {
    "max": 160
  },
  "strict": {
    "min": 50,
    "max": 160
  }
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "min": {
      "type": "integer",
      "minimum": 0
    },
    "max": {
      "type": "integer",
      "minimum": 0
    }
  }
}
```

### Judgment specification

- **targets**: Every page of the composed result (Applies to pages only: error pages (400-599), moved pages generated for redirects and pages whose composition was blocked are not examined.).
- **counting**: One diagnostic per page. The description is the `content` of the `meta` whose `name` equals `description` (ASCII case-insensitive) in the composed head, after the page's meta replaced the outer layout's (so a description inherited from the layout counts). A page has at most one such meta after composition.
- **normalization**: The content is trimmed and each ASCII whitespace run is collapsed to one space; length is counted in Unicode code points. Missing meta, missing `content`, or an empty normalized content is the "required" violation (reported once, not also as too short).
- **boundary**: `max` and `min` themselves are valid: length 160 is valid and 161 is a violation at max 160; length 50 is valid and 49 a violation at min 50.
- **anchor**: The `meta` start tag when the meta exists (its source file is the page or the layout that supplied it); when no description exists, the start tag of the page's `<title>`.
- **actual**: The code point count as a decimal string; `0` for the required violation.
- **expected**: `<= ` followed by `max` for too long; `>= ` followed by `min` for too short; for the required violation `>= ` followed by `min` when the level has `min`, otherwise `>= 1`.
- **notes**: ["`min` exists only at strict (standard rejects it). `meta property=og:description` is not a description.","Examples are built on the base fixture (`exampleBase` in meta.json): `files` entries replace or add base files, a `null` value removes one, and `count` is the number of diagnostics of the rule under test only."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<meta name=\"description\" content=\"dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd\">\n<p>x</p>",
    "valid": true,
    "note": "160 characters is valid (the base guide and about pages are removed because they have no description).",
    "files": {
      "guide.html": null,
      "about.html": null
    }
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<meta name=\"description\" content=\"ddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd\">\n<p>x</p>",
    "valid": false,
    "count": 1,
    "note": "161 characters exceeds 160 (the base guide and about pages are removed because they have no description).",
    "files": {
      "guide.html": null,
      "about.html": null
    }
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<p>x</p>",
    "valid": false,
    "count": 1,
    "note": "Required; the base layout has none (the base guide and about pages are removed because they have no description either).",
    "files": {
      "guide.html": null,
      "about.html": null
    }
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<meta name=\"description\" content=\"   \">\n<p>x</p>",
    "valid": false,
    "count": 1,
    "note": "Blank content counts as missing (the base guide and about pages are removed because they have no description).",
    "files": {
      "guide.html": null,
      "about.html": null
    }
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Example</title>\n<p>x</p>",
    "files": {
      "layout.html": "<html lang=\"en\"><head><title>%s</title><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><meta name=\"description\" content=\"dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd\"></head><body><main><kumito-slot></kumito-slot></main></body></html>"
    },
    "valid": true,
    "note": "Inherited from the outer layout."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<meta name=\"description\" content=\"dddddddddddddddddddddddddddddddddddddddddddddddddd\">\n<p>x</p>",
    "valid": true,
    "note": "min 50 is valid (the base guide and about pages are removed because they have no description).",
    "files": {
      "guide.html": null,
      "about.html": null
    }
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<meta name=\"description\" content=\"ddddddddddddddddddddddddddddddddddddddddddddddddd\">\n<p>x</p>",
    "valid": false,
    "count": 1,
    "note": "49 < 50 (the base guide and about pages are removed because they have no description).",
    "files": {
      "guide.html": null,
      "about.html": null
    }
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Example</title>\n<meta name=\"description\" content=\"  dddddddddddddddddddddddddddddddddddddddddddddddddd  \">\n<p>x</p>",
    "valid": true,
    "note": "Surrounding whitespace is trimmed before counting (the base guide and about pages are removed because they have no description).",
    "files": {
      "guide.html": null,
      "about.html": null
    }
  },
  {
    "level": "standard",
    "options": {
      "max": 200
    },
    "file": "index.html",
    "input": "<title>Example</title>\n<meta name=\"description\" content=\"dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd\">\n<p>x</p>",
    "valid": true,
    "note": "A raised max (the base guide and about pages are removed because they have no description).",
    "files": {
      "guide.html": null,
      "about.html": null
    }
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Example</title>\n<p>x</p>",
    "valid": true,
    "note": "Off at relaxed."
  },
  {
    "level": "standard",
    "file": "404.html",
    "input": "<title>Example</title>\n<p>Not found</p>",
    "valid": true,
    "note": "Error pages are not examined (the base pages, which have no description, are removed).",
    "files": {
      "index.html": null,
      "guide.html": null,
      "about.html": null
    }
  }
]
```

## seo/title-length

- Axis: seo
- Stop class: C
- Check stage: composed

Reports an output title longer than max characters (80 at standard, 60 at strict).

### Level defaults

```json
{
  "relaxed": null,
  "standard": {
    "max": 80
  },
  "strict": {
    "max": 60
  }
}
```

### Options

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "max": {
      "type": "integer",
      "minimum": 0
    }
  }
}
```

### Judgment specification

- **targets**: Every page of the composed result (Applies to pages only: error pages (400-599), moved pages generated for redirects and pages whose composition was blocked are not examined.).
- **counting**: One diagnostic per page whose output title is longer than `max`.
- **normalization**: The output title is the text of the `<title>` in the composed page: the outer layout's template with its single `%s` replaced by the page's title string (decoded, trimmed, ASCII whitespace runs collapsed, as for `core/missing-title`), then trimmed and with each ASCII whitespace run collapsed to one space. Length is counted in Unicode code points (not UTF-16 units, not grapheme clusters).
- **boundary**: `max` itself is valid; `max + 1` is a violation.
- **anchor**: The start tag of the page's own `<title>` element in the page source.
- **actual**: The code point count as a decimal string.
- **expected**: `<= ` followed by `max` (for example `<= 80`).
- **notes**: ["An empty title never reaches this rule: `core/missing-title` is reported and the page is not composed.","Examples are built on the base fixture (`exampleBase` in meta.json): `files` entries replace or add base files, a `null` value removes one, and `count` is the number of diagnostics of the rule under test only."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx</title>\n<p>x</p>",
    "valid": true,
    "note": "70 + the base template suffix ` | Example` (10) = 80 code points at standard."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx</title>\n<p>x</p>",
    "valid": false,
    "count": 1,
    "note": "71 + 10 = 81 code points."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀</title>\n<p>x</p>",
    "valid": true,
    "note": "70 emoji + 10 = 80 code points (150 UTF-16 units)."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx</title>\n<p>x</p>",
    "valid": true,
    "note": "50 + 10 = 60 at strict."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx</title>\n<p>x</p>",
    "valid": false,
    "count": 1,
    "note": "51 + 10 = 61 at strict."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx</title>\n<p>x</p>",
    "files": {
      "layout.html": "<html lang=\"en\"><head><title>%s | Docs</title><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"></head><body><main><kumito-slot></kumito-slot></main></body></html>"
    },
    "valid": true,
    "note": "The template counts: 53 + 7 = 60."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx</title>\n<p>x</p>",
    "files": {
      "layout.html": "<html lang=\"en\"><head><title>%s | Docs</title><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"></head><body><main><kumito-slot></kumito-slot></main></body></html>"
    },
    "valid": false,
    "count": 1,
    "note": "54 + 7 = 61."
  },
  {
    "level": "standard",
    "options": {
      "max": 100
    },
    "file": "index.html",
    "input": "<title>xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx</title>\n<p>x</p>",
    "valid": true,
    "note": "Custom max 100; the output title is 80 code points."
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx</title>\n<p>x</p>",
    "valid": true,
    "note": "Off at relaxed."
  },
  {
    "level": "standard",
    "file": "404.html",
    "input": "<title>xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx</title>\n<p>x</p>",
    "valid": true,
    "note": "Error pages are not examined."
  }
]
```

## seo/title-unique

- Axis: seo
- Stop class: O
- Check stage: site

Reports pages whose output title is the same as that of another page.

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

- **targets**: Every page of the composed result (Applies to pages only: error pages (400-599), moved pages generated for redirects and pages whose composition was blocked are not examined.).
- **counting**: Pages are ordered by output URL in code point order. For each set of pages with equal output titles, every page after the first yields one diagnostic (a set of N pages yields N-1).
- **normalization**: The output title is the text of the `<title>` in the composed page: the outer layout's template with its single `%s` replaced by the page's title string (decoded, trimmed, ASCII whitespace runs collapsed, as for `core/missing-title`), then trimmed and with each ASCII whitespace run collapsed to one space. Length is counted in Unicode code points (not UTF-16 units, not grapheme clusters). Titles are compared as exact strings after Unicode NFC normalization (case-sensitive).
- **boundary**: Two titles are duplicates only when equal; there is no similarity threshold.
- **anchor**: The start tag of the page's own `<title>` element in the page source.
- **notes**: ["locations is [the later page's title, the first page's title]. Stop class O: disabled only through configuration; a disable comment is not accepted.","Examples are built on the base fixture (`exampleBase` in meta.json): `files` entries replace or add base files, a `null` value removes one, and `count` is the number of diagnostics of the rule under test only."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "a.html",
    "input": "<title>Same</title>\n<p>a</p>",
    "files": {
      "b.html": "<title>Same</title>\n<p>b</p>"
    },
    "valid": false,
    "count": 1,
    "note": "Two pages with equal titles: one diagnostic on the later page."
  },
  {
    "level": "standard",
    "file": "a.html",
    "input": "<title>Same</title>\n<p>a</p>",
    "files": {
      "b.html": "<title>  Same </title>\n<p>b</p>"
    },
    "valid": false,
    "count": 1,
    "note": "Whitespace is normalized."
  },
  {
    "level": "strict",
    "file": "a.html",
    "input": "<title>Same</title>\n<p>a</p>",
    "files": {
      "b.html": "<title>Same</title>\n<p>b</p>",
      "c.html": "<title>Same</title>\n<p>c</p>"
    },
    "valid": false,
    "count": 2,
    "note": "Three pages: two diagnostics."
  },
  {
    "level": "standard",
    "file": "a.html",
    "input": "<title>Alpha</title>\n<p>a</p>",
    "files": {
      "b.html": "<title>Beta</title>\n<p>b</p>"
    },
    "valid": true,
    "note": "Distinct titles."
  },
  {
    "level": "standard",
    "file": "a.html",
    "input": "<title>Same</title>\n<p>a</p>",
    "files": {
      "b.html": "<title>same</title>\n<p>b</p>"
    },
    "valid": true,
    "note": "Case differs, so not equal."
  },
  {
    "level": "standard",
    "file": "a.html",
    "input": "<title>Same</title>\n<p>a</p>",
    "files": {
      "404.html": "<title>Same</title>\n<p>missing</p>"
    },
    "valid": true,
    "note": "Error pages are not examined."
  },
  {
    "level": "relaxed",
    "file": "a.html",
    "input": "<title>Same</title>\n<p>a</p>",
    "files": {
      "b.html": "<title>Same</title>\n<p>b</p>"
    },
    "valid": true,
    "note": "Off at relaxed."
  }
]
```
