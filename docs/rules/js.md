# js rules

## js/ecma-version

- Axis: js
- Stop class: C
- Check stage: source

The file parses with the latest ECMAScript version but uses syntax newer than the allowed `version`.

### Level defaults

```json
{
  "relaxed": {
    "version": "latest"
  },
  "standard": {
    "version": 2022
  },
  "strict": {
    "version": 2022
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "version": {
      "enum": [
        "latest",
        2015,
        2016,
        2017,
        2018,
        2019,
        2020,
        2021,
        2022,
        2023,
        2024,
        2025
      ],
      "description": "Newest ECMAScript edition whose syntax is allowed: \"latest\" or the edition year."
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: The whole file, parsed as a classic script.
- **counting**: At most one diagnostic per file (parsing stops at the first error).
- **normalization**: Not applicable.
- **boundary**: With `version: "latest"` the rule never reports. Syntax is allowed when it belongs to the chosen edition or an earlier one.
- **anchor**: The position of the first parse error produced with the allowed version, which is the first construct that is newer than it. Positions are 1-based lines and columns; a column counts Unicode code points from the start of the line (the UTF-16 column that acorn reports is converted); line terminators are CRLF and LF only (a lone CR, U+2028 and U+2029 do not start a new line, although acorn counts them). A diagnostic starts at the start of the anchor node and ends at the end of that node.
- **notes**: ["Applied only when the file parses as a classic script with the latest version (otherwise `js/syntax` or `js/no-import` reports and this rule is not applied). The file is then parsed again with the pinned acorn, `sourceType: \"script\"`, `locations: true` and `ecmaVersion` set to the integer `version`; all other options are at their defaults. If that parse fails, the rule reports the error position.","`version` is `\"latest\"` or the year of an edition, an integer from 2015 to 2025. Only syntax is checked; the use of newer built-in functions or properties (`Array.prototype.at`) is not.","Because only the first error is available, a file with several newer constructs gets one diagnostic."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\na ??= 1;\nclass A { #x = 1; }\n",
    "valid": true,
    "count": 0,
    "note": "ES2021 and ES2022 syntax is allowed at 2022."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst r = /[\\p{L}--[a-z]]/v;\n",
    "valid": false,
    "count": 1,
    "note": "The `v` regular expression flag (ES2024) is newer than 2022."
  },
  {
    "level": "standard",
    "options": {
      "version": 2020
    },
    "file": "app.js",
    "input": "\"use strict\";\na ??= 1;\n",
    "valid": false,
    "count": 1,
    "note": "Logical assignment (ES2021) is newer than 2020."
  },
  {
    "level": "standard",
    "options": {
      "version": 2019
    },
    "file": "app.js",
    "input": "\"use strict\";\nconst x = a?.b;\n",
    "valid": false,
    "count": 1,
    "note": "Optional chaining (ES2020) is newer than 2019."
  },
  {
    "level": "standard",
    "options": {
      "version": "latest"
    },
    "file": "app.js",
    "input": "\"use strict\";\nconst r = /[\\p{L}--[a-z]]/v;\n",
    "valid": true,
    "count": 0,
    "note": "latest allows everything that parses."
  },
  {
    "level": "relaxed",
    "file": "app.js",
    "input": "\"use strict\";\nconst r = /[\\p{L}--[a-z]]/v;\n",
    "valid": true,
    "count": 0,
    "note": "The default at relaxed is latest."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\nconst r = /[\\p{L}--[a-z]]/v;\n",
    "valid": false,
    "count": 1,
    "note": "The default at strict is 2022."
  }
]
```

## js/entry-policy

- Axis: js
- Stop class: L
- Check stage: site

Only the global JavaScript files and the same-named JavaScript file of an allowed page may exist; any other JavaScript file (layout or part script, page script without an allowance, `.mjs`, `.cjs`, `.ts`, `.tsx`, `.mts`, `.cts`, `.jsx`) is a violation.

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

- **targets**: Every file under srcDir whose name ends in lowercase `.js`, `.mjs`, `.cjs`, `.ts`, `.tsx`, `.mts`, `.cts` or `.jsx`.
- **counting**: One diagnostic per offending file. A `.js` file `X.js` is valid when it is listed in `globalJs`, or when the same-directory file `X.html` is a page (not a layout, part or error page) that is listed in `pageJs`. Every other `.js` file is a violation: a script next to a layout, a part or an error page, a script with no same-named `.html`, and a script next to a page that is not listed in `pageJs`. A file ending in `.mjs`, `.cjs`, `.ts`, `.tsx`, `.mts`, `.cts` or `.jsx` is always a violation.
- **normalization**: Extensions are matched exactly in lowercase on the file name; a name such as `app.JS` is not a script and is left to the file-structure rules. Paths in `globalJs` and `pageJs` are compared as exact srcDir-relative strings.
- **boundary**: Not applicable (a file either qualifies or it does not).
- **anchor**: The file itself. Anchor: { file, start 1:1, end 1:1 } (the file as a whole). Positions are 1-based lines and columns; a column counts Unicode code points from the start of the line (the UTF-16 column that acorn reports is converted); line terminators are CRLF and LF only (a lone CR, U+2028 and U+2029 do not start a new line, although acorn counts them). A diagnostic starts at the start of the anchor node and ends at the end of that node.
- **notes**: ["The other `js/*` rules are not restricted to the files that this rule allows: they apply to every `.js` file, including one that this rule reports.","Only the file name and the configuration decide the verdict; the file content is not read.","A `.js` file listed in `globalJs` is valid wherever it lives (for example inside a parts directory).","Entries of `pageJs` that do not name a usable page are reported by `js/page-allow-valid`; this rule only decides which script files are allowed."]

### Examples

```json
[
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "site.js"
      ]
    },
    "file": "site.js",
    "input": "\"use strict\";\n",
    "valid": true,
    "count": 0,
    "note": "A global script listed in globalJs is allowed."
  },
  {
    "level": "standard",
    "config": {
      "pageJs": [
        "guide.html"
      ]
    },
    "file": "guide.js",
    "input": "\"use strict\";\n",
    "valid": true,
    "count": 0,
    "note": "The same-named script of a page listed in pageJs is allowed (`guide.html` is in the base)."
  },
  {
    "level": "standard",
    "file": "guide.js",
    "input": "\"use strict\";\n",
    "valid": false,
    "count": 1,
    "note": "A page script without an allowance is a violation."
  },
  {
    "level": "standard",
    "config": {
      "pageJs": [
        "guide.html"
      ]
    },
    "file": "_parts/card.js",
    "input": "\"use strict\";\n",
    "files": {
      "_parts/card.html": "<p>Card</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "A script next to a part is a violation even if a page is allowed."
  },
  {
    "level": "standard",
    "file": "layout.js",
    "input": "\"use strict\";\n",
    "valid": false,
    "count": 1,
    "note": "A script next to a layout (`layout.html` is in the base) is a violation."
  },
  {
    "level": "standard",
    "file": "orphan.js",
    "input": "\"use strict\";\n",
    "valid": false,
    "count": 1,
    "note": "A script with no same-named HTML file is a violation."
  },
  {
    "level": "standard",
    "file": "legacy.mjs",
    "input": "export const a = 1;\n",
    "valid": false,
    "count": 1,
    "note": "`.mjs` is always a violation of this rule."
  },
  {
    "level": "standard",
    "file": "tool.ts",
    "input": "const a: number = 1;\n",
    "valid": false,
    "count": 1,
    "note": "`.ts` is always a violation of this rule."
  },
  {
    "level": "standard",
    "file": "tool.tsx",
    "input": "const a: number = 1;\n",
    "valid": false,
    "count": 1,
    "note": "`.tsx` is always a violation of this rule."
  },
  {
    "level": "standard",
    "file": "tool.mts",
    "input": "const a: number = 1;\n",
    "valid": false,
    "count": 1,
    "note": "`.mts` is always a violation of this rule."
  },
  {
    "level": "standard",
    "file": "tool.cts",
    "input": "const a: number = 1;\n",
    "valid": false,
    "count": 1,
    "note": "`.cts` is always a violation of this rule."
  }
]
```

## js/max-bytes

- Axis: js
- Stop class: C
- Check stage: source

The size of one JavaScript file on disk must not exceed `max` bytes.

### Level defaults

```json
{
  "relaxed": {
    "max": 65536
  },
  "standard": {
    "max": 32768
  },
  "strict": {
    "max": 16384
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
      "minimum": 0,
      "description": "Inclusive upper limit."
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Every `.js` file under srcDir, whether or not `js/entry-policy` allows it.
- **counting**: One measurement per file: the number of bytes of the file as stored on disk (raw bytes). A CRLF counts 2 bytes and a lone CR 1 byte.
- **normalization**: None: bytes are not normalised, so the same text with CRLF line endings is larger than with LF. A UTF-8 BOM, if present, counts 3 bytes (`files/utf8` reports the BOM).
- **boundary**: A file is allowed when its size <= max (exactly max passes).
- **anchor**: `{ file, start 1:1, end 1:1 }` (the file as a whole). Positions are 1-based lines and columns; a column counts Unicode code points from the start of the line (the UTF-16 column that acorn reports is converted); line terminators are CRLF and LF only (a lone CR, U+2028 and U+2029 do not start a new line, although acorn counts them). A diagnostic starts at the start of the anchor node and ends at the end of that node.
- **actual**: The byte count as a decimal number string (no unit).
- **expected**: `<= ` followed by the limit, for example `<= 32768`.
- **notes**: ["Not applied to a file that `js/syntax` reports or that is not valid UTF-8.","The measure is the same as the file size measured by `files/max-size`: the raw bytes on disk.","The limits are in bytes, not characters: non-ASCII text counts 2 to 4 bytes per character."]

### Examples

```json
[
  {
    "level": "standard",
    "options": {
      "max": 40
    },
    "file": "app.js",
    "input": "\"use strict\";\n// xxxxxxxxxxxxxxxxxxxxxx\n",
    "valid": true,
    "count": 0,
    "note": "Exactly 40 bytes with a limit of 40 (the limit is inclusive)."
  },
  {
    "level": "standard",
    "options": {
      "max": 40
    },
    "file": "app.js",
    "input": "\"use strict\";\n// xxxxxxxxxxxxxxxxxxxxxxx\n",
    "valid": false,
    "count": 1,
    "note": "41 bytes; actual \"41\", expected \"<= 40\"."
  },
  {
    "level": "standard",
    "options": {
      "max": 40
    },
    "file": "app.js",
    "input": "\"use strict\";\n// ああああああああ\n",
    "valid": false,
    "count": 1,
    "note": "Bytes are UTF-8 bytes: 8 hiragana letters are 24 bytes, so the file is 14 + 3 + 24 + 1 = 42 bytes."
  },
  {
    "level": "standard",
    "options": {
      "max": 40
    },
    "file": "app.js",
    "input": "\"use strict\";\r\n// xxxxxxxxxxxxxxxxxxxxxx\n",
    "valid": false,
    "count": 1,
    "note": "Raw bytes: CRLF counts 2, so the file is 41 bytes (actual \"41\", expected \"<= 40\")."
  },
  {
    "level": "standard",
    "options": {
      "max": 41
    },
    "file": "app.js",
    "input": "\"use strict\";\r\n// xxxxxxxxxxxxxxxxxxxxxx\n",
    "valid": true,
    "count": 0,
    "note": "The same 41-byte file with CRLF passes a limit of 41."
  },
  {
    "level": "standard",
    "options": {
      "max": 40
    },
    "file": "app.js",
    "input": "\"use strict\";\r// xxxxxxxxxxxxxxxxxxxxxx\n",
    "valid": true,
    "count": 0,
    "note": "A lone CR counts 1 byte (40 bytes), so this file passes a limit of 40."
  },
  {
    "level": "relaxed",
    "options": {
      "max": 64
    },
    "file": "app.js",
    "input": "\"use strict\";\n// xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx\n",
    "valid": true,
    "count": 0,
    "note": "Same measurement at relaxed (the defaults are 65536, 32768 and 16384 bytes; small limits are used here)."
  },
  {
    "level": "strict",
    "options": {
      "max": 64
    },
    "file": "app.js",
    "input": "\"use strict\";\n// xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx\n",
    "valid": false,
    "count": 1,
    "note": "Same measurement at strict."
  }
]
```

## js/max-complexity

- Axis: js
- Stop class: C
- Check stage: source

The cyclomatic complexity of a function must not exceed `max`.

### Level defaults

```json
{
  "relaxed": {
    "max": 20
  },
  "standard": {
    "max": 10
  },
  "strict": {
    "max": 6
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
      "minimum": 0,
      "description": "Inclusive upper limit."
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Every function: `FunctionDeclaration`, `FunctionExpression`, `ArrowFunctionExpression`, and the functions of methods, getters and setters.
- **counting**: One measurement per function. complexity = 1 + the number of these nodes inside the function (parameters and default values included): `IfStatement`, `ConditionalExpression`, `SwitchCase` with a test (the `default` clause is excluded), `ForStatement`, `ForInStatement`, `ForOfStatement`, `WhileStatement`, `DoWhileStatement`, `CatchClause`, `LogicalExpression` with `&&`, `||` or `??`, and an `AssignmentExpression` with `&&=`, `||=` or `??=`.
- **normalization**: Not applicable.
- **boundary**: A function is allowed when complexity <= max (exactly max passes).
- **anchor**: The function unit: for a function that is the value of a method, getter or setter (class `MethodDefinition`, or an object `Property` with `method`, `get` or `set`), that definition node; otherwise the function node (an arrow function starts at `async` or at its parameters). Positions are 1-based lines and columns; a column counts Unicode code points from the start of the line (the UTF-16 column that acorn reports is converted); line terminators are CRLF and LF only (a lone CR, U+2028 and U+2029 do not start a new line, although acorn counts them). A diagnostic starts at the start of the anchor node and ends at the end of that node.
- **actual**: The measured complexity as a decimal number string (no unit).
- **expected**: `<= ` followed by the limit, for example `<= 10`.
- **notes**: ["Function boundary: a nested function is a separate unit. Its branches are not counted in the enclosing function and it is measured on its own. The code of the Program outside functions is not measured. Class field initialisers and static blocks are not functions; their branches count in the enclosing function (or nowhere, at the top level).","Not counted: `else`, `try`, `finally`, `switch` itself, `default`, `?.`, `break`, `return`.","Several functions can exceed the limit; each gives one diagnostic."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(a) {\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n}\n",
    "valid": true,
    "count": 0,
    "note": "Complexity exactly 20 is allowed at relaxed (1 + 19 `if`)."
  },
  {
    "level": "relaxed",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(a) {\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n}\n",
    "valid": false,
    "count": 1,
    "note": "Complexity 21 exceeds the limit 20 at relaxed; actual \"21\", expected \"<= 20\"."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(a) {\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n}\n",
    "valid": true,
    "count": 0,
    "note": "Complexity exactly 10 is allowed at standard (1 + 9 `if`)."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(a) {\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n}\n",
    "valid": false,
    "count": 1,
    "note": "Complexity 11 exceeds the limit 10 at standard; actual \"11\", expected \"<= 10\"."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(a) {\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n}\n",
    "valid": true,
    "count": 0,
    "note": "Complexity exactly 6 is allowed at strict (1 + 5 `if`)."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(a) {\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n}\n",
    "valid": false,
    "count": 1,
    "note": "Complexity 7 exceeds the limit 6 at strict; actual \"7\", expected \"<= 6\"."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(a, b) {\n  const x = a && b;\n  const y = a || b;\n  const z = (a ?? b) ? 1 : 2;\n  a ||= b;\n  return x + y + z;\n}\n",
    "valid": true,
    "count": 0,
    "note": "Complexity 6: 1 + `&&` + `||` + `??` + `?:` + `||=`."
  },
  {
    "level": "standard",
    "options": {
      "max": 2
    },
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(a) {\n  switch (a) {\n    case 1: return 1;\n    case 2: return 2;\n    default: return 0;\n  }\n}\n",
    "valid": false,
    "count": 1,
    "note": "Complexity 3: the two `case` clauses count, `default` does not."
  },
  {
    "level": "standard",
    "options": {
      "max": 6
    },
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(a) {\n  for (const x of a) {}\n  for (const k in a) {}\n  for (let i = 0; i < 1; i += 1) {}\n  while (a) { break; }\n  do {} while (a);\n  try {} catch (e) {}\n}\n",
    "valid": false,
    "count": 1,
    "note": "Complexity 7: for-of, for-in, for, while, do-while and catch each add 1."
  },
  {
    "level": "standard",
    "options": {
      "max": 2
    },
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(a) {\n  return a?.b?.c ?? 1;\n}\n",
    "valid": true,
    "count": 0,
    "note": "Optional chaining does not count; only `??` does (complexity 2)."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nfunction outer(a) {\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  if (a) {}\n  const inner = (b) => {\n    if (b) {}\n    if (b) {}\n    if (b) {}\n    if (b) {}\n    if (b) {}\n    if (b) {}\n    if (b) {}\n    if (b) {}\n    if (b) {}\n  };\n}\n",
    "valid": true,
    "count": 0,
    "note": "The outer function is 10 and the inner function is 10; the inner branches are not added to the outer function."
  },
  {
    "level": "standard",
    "options": {
      "max": 1
    },
    "file": "app.js",
    "input": "\"use strict\";\nif (a) {}\nif (a) {}\nif (a) {}\n",
    "valid": true,
    "count": 0,
    "note": "Top-level code outside a function is not measured."
  }
]
```

## js/max-depth

- Axis: js
- Stop class: C
- Check stage: source

The nesting depth of blocks must not exceed `max`.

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
      "minimum": 0,
      "description": "Inclusive upper limit."
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: `IfStatement`, `ForStatement`, `ForInStatement`, `ForOfStatement`, `WhileStatement`, `DoWhileStatement`, `SwitchStatement` and `TryStatement`.
- **counting**: The depth of such a statement is 1 + the number of enclosing counted statements within the same function (or within the Program when it is outside every function). The depth is reset to 0 at every function boundary (declaration, expression, arrow function, method, getter, setter). One diagnostic per counted statement whose depth exceeds `max`; deeper statements inside it are reported too, each on its own.
- **normalization**: Not applicable.
- **boundary**: A statement is allowed when its depth <= max (exactly max passes).
- **anchor**: The statement. Positions are 1-based lines and columns; a column counts Unicode code points from the start of the line (the UTF-16 column that acorn reports is converted); line terminators are CRLF and LF only (a lone CR, U+2028 and U+2029 do not start a new line, although acorn counts them). A diagnostic starts at the start of the anchor node and ends at the end of that node.
- **actual**: The depth of the statement as a decimal number string (no unit).
- **expected**: `<= ` followed by the limit, for example `<= 4`.
- **notes**: ["An `IfStatement` that is the `alternate` of another `IfStatement` (`else if`) has the same depth as the `if` it continues, so a chain does not deepen.","Code inside the `catch` and `finally` blocks of a `try` is nested in that `try` (depth + 1). Plain blocks, labeled statements and `case` clauses add nothing.","Class static blocks and field initialisers are not function boundaries."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(a) {\n  if (a) {\n    if (a) {\n      if (a) {\n        if (a) {\n          if (a) {\n            if (a) {\n            }\n          }\n        }\n      }\n    }\n  }\n}\n",
    "valid": true,
    "count": 0,
    "note": "Nesting depth exactly 6 is allowed at relaxed."
  },
  {
    "level": "relaxed",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(a) {\n  if (a) {\n    if (a) {\n      if (a) {\n        if (a) {\n          if (a) {\n            if (a) {\n              if (a) {\n              }\n            }\n          }\n        }\n      }\n    }\n  }\n}\n",
    "valid": false,
    "count": 1,
    "note": "Depth 7 exceeds 6 at relaxed; only the statement at depth 7 is reported (actual \"7\", expected \"<= 6\")."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(a) {\n  if (a) {\n    if (a) {\n      if (a) {\n        if (a) {\n        }\n      }\n    }\n  }\n}\n",
    "valid": true,
    "count": 0,
    "note": "Nesting depth exactly 4 is allowed at standard."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(a) {\n  if (a) {\n    if (a) {\n      if (a) {\n        if (a) {\n          if (a) {\n          }\n        }\n      }\n    }\n  }\n}\n",
    "valid": false,
    "count": 1,
    "note": "Depth 5 exceeds 4 at standard; only the statement at depth 5 is reported (actual \"5\", expected \"<= 4\")."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(a) {\n  if (a) {\n    if (a) {\n      if (a) {\n      }\n    }\n  }\n}\n",
    "valid": true,
    "count": 0,
    "note": "Nesting depth exactly 3 is allowed at strict."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(a) {\n  if (a) {\n    if (a) {\n      if (a) {\n        if (a) {\n        }\n      }\n    }\n  }\n}\n",
    "valid": false,
    "count": 1,
    "note": "Depth 4 exceeds 3 at strict; only the statement at depth 4 is reported (actual \"4\", expected \"<= 3\")."
  },
  {
    "level": "standard",
    "options": {
      "max": 1
    },
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(a) {\n  if (a) {}\n  else if (b) {}\n  else if (c) {}\n  else if (d) {}\n  else {}\n}\n",
    "valid": true,
    "count": 0,
    "note": "An `else if` chain stays at the depth of its first `if` (depth 1)."
  },
  {
    "level": "standard",
    "options": {
      "max": 1
    },
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(a) {\n  if (a) {\n    if (b) {}\n  }\n}\n",
    "valid": false,
    "count": 1,
    "note": "A nested if is depth 2."
  },
  {
    "level": "standard",
    "options": {
      "max": 1
    },
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(a) {\n  try {\n    if (a) {}\n  } catch (e) {}\n}\n",
    "valid": false,
    "count": 1,
    "note": "`try` counts as 1, so the `if` inside is depth 2."
  },
  {
    "level": "standard",
    "options": {
      "max": 1
    },
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(a) {\n  switch (a) {\n    case 1:\n      for (const x of a) {}\n  }\n}\n",
    "valid": false,
    "count": 1,
    "note": "`switch` is depth 1 and the `for...of` inside it is depth 2."
  },
  {
    "level": "standard",
    "options": {
      "max": 1
    },
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(a) {\n  {\n    { if (a) {} }\n  }\n}\n",
    "valid": true,
    "count": 0,
    "note": "Plain blocks are not counted."
  },
  {
    "level": "standard",
    "options": {
      "max": 2
    },
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(a) {\n  if (a) {\n    if (a) {\n      const g = () => {\n        if (a) {\n          if (a) {}\n        }\n      };\n    }\n  }\n}\n",
    "valid": true,
    "count": 0,
    "note": "A nested function restarts the depth at 0: outer depth 2, inner depth 2."
  },
  {
    "level": "standard",
    "options": {
      "max": 1
    },
    "file": "app.js",
    "input": "\"use strict\";\nif (a) {\n  while (b) {}\n}\n",
    "valid": false,
    "count": 1,
    "note": "Top-level code is measured too (the base is the Program)."
  }
]
```

## js/max-function-lines

- Axis: js
- Stop class: C
- Check stage: source

The number of lines of a function must not exceed `max`.

### Level defaults

```json
{
  "relaxed": {
    "max": 150
  },
  "standard": {
    "max": 80
  },
  "strict": {
    "max": 50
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
      "minimum": 0,
      "description": "Inclusive upper limit."
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Every function: `FunctionDeclaration`, `FunctionExpression`, `ArrowFunctionExpression`, and the functions of methods, getters and setters.
- **counting**: One measurement per function: end line - start line + 1, where the lines are those of the function unit (below), both ends included. Blank lines, comment lines and the lines of nested functions are counted (it is the physical span).
- **normalization**: Not applicable.
- **boundary**: A function is allowed when its line count <= max (exactly max passes).
- **anchor**: The function unit: for a function that is the value of a method, getter or setter (class `MethodDefinition`, or an object `Property` with `method`, `get` or `set`), that definition node; otherwise the function node. Positions are 1-based lines and columns; a column counts Unicode code points from the start of the line (the UTF-16 column that acorn reports is converted); line terminators are CRLF and LF only (a lone CR, U+2028 and U+2029 do not start a new line, although acorn counts them). A diagnostic starts at the start of the anchor node and ends at the end of that node.
- **actual**: The line count as a decimal number string (no unit).
- **expected**: `<= ` followed by the limit, for example `<= 80`.
- **notes**: ["A nested function is measured on its own as well as inside its parent's span.","Lines end at CRLF and LF only; a lone CR, U+2028 and U+2029 do not end a line (acorn counts them, Kumito does not)."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f() {\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n}\n",
    "valid": true,
    "count": 0,
    "note": "A function of exactly 150 lines is allowed at relaxed."
  },
  {
    "level": "relaxed",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f() {\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n}\n",
    "valid": false,
    "count": 1,
    "note": "151 lines exceeds the limit 150 at relaxed; actual \"151\", expected \"<= 150\"."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f() {\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n}\n",
    "valid": true,
    "count": 0,
    "note": "A function of exactly 80 lines is allowed at standard."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f() {\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n}\n",
    "valid": false,
    "count": 1,
    "note": "81 lines exceeds the limit 80 at standard; actual \"81\", expected \"<= 80\"."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f() {\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n}\n",
    "valid": true,
    "count": 0,
    "note": "A function of exactly 50 lines is allowed at strict."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f() {\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n  g();\n}\n",
    "valid": false,
    "count": 1,
    "note": "51 lines exceeds the limit 50 at strict; actual \"51\", expected \"<= 50\"."
  },
  {
    "level": "standard",
    "options": {
      "max": 1
    },
    "file": "app.js",
    "input": "\"use strict\";\nconst f = () => 1;\n",
    "valid": true,
    "count": 0,
    "note": "A one-line arrow function is 1 line."
  },
  {
    "level": "standard",
    "options": {
      "max": 4
    },
    "file": "app.js",
    "input": "\"use strict\";\nfunction outer() {\n  const g = () => {\n    return 1;\n  };\n}\n",
    "valid": false,
    "count": 1,
    "note": "outer spans 5 lines and exceeds 4; the inner arrow function spans 3 lines and is fine."
  },
  {
    "level": "standard",
    "options": {
      "max": 4
    },
    "file": "app.js",
    "input": "\"use strict\";\nclass A {\n  static async m() {\n\n    return 1;\n  }\n}\n",
    "valid": true,
    "count": 0,
    "note": "A method counts from the line of its definition (including `static async`) to its closing brace, blank lines included: 4 lines, which is exactly the limit."
  },
  {
    "level": "standard",
    "options": {
      "max": 4
    },
    "file": "app.js",
    "input": "\"use strict\";\nclass A {\n  static async m() {\n\n\n    return 1;\n  }\n}\n",
    "valid": false,
    "count": 1,
    "note": "The same method with one more blank line spans 5 lines; actual \"5\", expected \"<= 4\"."
  },
  {
    "level": "standard",
    "options": {
      "max": 1
    },
    "file": "app.js",
    "input": "\"use strict\";\nfunction f() {\rg();\r}\n",
    "valid": true,
    "count": 0,
    "note": "A lone CR does not end a line, so the function spans 1 line."
  },
  {
    "level": "standard",
    "options": {
      "max": 1
    },
    "file": "app.js",
    "input": "\"use strict\";\nfunction f() { g(); }\n",
    "valid": true,
    "count": 0,
    "note": "U+2028 does not end a line, so the function spans 1 line."
  }
]
```

## js/no-alert

- Axis: js
- Stop class: C
- Check stage: source

Use of `alert`, `confirm` or `prompt`.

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

- **targets**: Calls of an unshadowed global `alert`, `confirm` or `prompt`.
- **counting**: One diagnostic per call.
- **normalization**: Names are case-sensitive.
- **boundary**: Not applicable.
- **anchor**: The `CallExpression`. Positions are 1-based lines and columns; a column counts Unicode code points from the start of the line (the UTF-16 column that acorn reports is converted); line terminators are CRLF and LF only (a lone CR, U+2028 and U+2029 do not start a new line, although acorn counts them). A diagnostic starts at the start of the anchor node and ends at the end of that node.
- **notes**: ["An unshadowed global NAME is an `Identifier` NAME that resolves to no binding declared in the file (scope analysis as defined in `js/no-undef`), or a `MemberExpression` with the static member name NAME whose object is an unshadowed global `window`, `self` or `globalThis` identifier (`window.NAME`, `self.NAME`, `globalThis.NAME`). Aliases (`const w = window; w.NAME`), computed keys that are not static and string concatenation are not followed.","A static string is a string `Literal` or a `TemplateLiteral` without expressions (its value is the cooked string). A static member name is the name of a `MemberExpression` property: the identifier of a non-computed access, or the value of a computed access whose key is a static string. A `ChainExpression` (optional chaining) is transparent: `a?.b` is analysed as `a.b`. Private names (`#x`) never match.","`window.alert(...)` matches; a method of another object (`dialog.confirm(...)`) and a reference without a call do not."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nalert(\"x\");\nconfirm(\"y\");\nwindow.prompt(\"z\");\n",
    "valid": false,
    "count": 3,
    "note": "Three dialogs."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\ndialog.confirm(\"x\");\nconst a = alert;\n",
    "valid": true,
    "count": 0,
    "note": "Another receiver; no call."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\nalert(1);\n",
    "valid": false,
    "count": 1,
    "note": "Same at strict."
  }
]
```

## js/no-console

- Axis: js
- Stop class: C
- Check stage: source

Use of `console.*`; only the methods in `allow` are permitted (`warn` and `error` at standard, `error` at strict).

### Level defaults

```json
{
  "relaxed": null,
  "standard": {
    "allow": [
      "warn",
      "error"
    ]
  },
  "strict": {
    "allow": [
      "error"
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
        "minLength": 1
      },
      "description": "Console method names that are permitted. Replaces the default list."
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Every reference to an unshadowed global `console` (identifier, or `window.console`, `self.console`, `globalThis.console`).
- **counting**: One diagnostic per reference. A reference is accepted only when it is the object of a member access with a static member name that is in `allow` (`console.error(...)`); every other reference is a violation: a method not in `allow`, a computed key that is not static (`console[m]()`), and a bare use (`const c = console;`, `f(console)`).
- **normalization**: Method names are compared exactly (case-sensitive) with the `allow` entries.
- **boundary**: Not applicable.
- **anchor**: For `console.NAME` the member expression (so the diagnostic starts at `console`); for any other reference the `Identifier` or `window.console` member expression. Positions are 1-based lines and columns; a column counts Unicode code points from the start of the line (the UTF-16 column that acorn reports is converted); line terminators are CRLF and LF only (a lone CR, U+2028 and U+2029 do not start a new line, although acorn counts them). A diagnostic starts at the start of the anchor node and ends at the end of that node.
- **actual**: The method name for `console.NAME`; null for other references.
- **notes**: ["An unshadowed global NAME is an `Identifier` NAME that resolves to no binding declared in the file (scope analysis as defined in `js/no-undef`), or a `MemberExpression` with the static member name NAME whose object is an unshadowed global `window`, `self` or `globalThis` identifier (`window.NAME`, `self.NAME`, `globalThis.NAME`). Aliases (`const w = window; w.NAME`), computed keys that are not static and string concatenation are not followed.","A static string is a string `Literal` or a `TemplateLiteral` without expressions (its value is the cooked string). A static member name is the name of a `MemberExpression` property: the identifier of a non-computed access, or the value of a computed access whose key is a static string. A `ChainExpression` (optional chaining) is transparent: `a?.b` is analysed as `a.b`. Private names (`#x`) never match.","`allow` replaces the default list entirely (it is not merged).","The rule is off at relaxed."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconsole.log(1);\nconsole.info(2);\n",
    "valid": false,
    "count": 2,
    "note": "Methods not in allow."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconsole.warn(1);\nconsole.error(2);\n",
    "valid": true,
    "count": 0,
    "note": "Allowed at standard."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\nconsole.warn(1);\nconsole.error(2);\n",
    "valid": false,
    "count": 1,
    "note": "Only `error` is allowed at strict."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconsole[\"log\"](1);\nconsole[m]();\n",
    "valid": false,
    "count": 2,
    "note": "A static computed key not in allow, and a non-static key."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst c = console;\n",
    "valid": false,
    "count": 1,
    "note": "A bare reference."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nwindow.console.log(1);\n",
    "valid": false,
    "count": 1,
    "note": "Through window."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(console) { console.log(1); }\n",
    "valid": true,
    "count": 0,
    "note": "A shadowed name."
  },
  {
    "level": "standard",
    "options": {
      "allow": [
        "log"
      ]
    },
    "file": "app.js",
    "input": "\"use strict\";\nconsole.log(1);\nconsole.warn(2);\n",
    "valid": false,
    "count": 1,
    "note": "The option replaces the default: only log is allowed."
  }
]
```

## js/no-constant-condition

- Axis: js
- Stop class: C
- Check stage: source

A condition whose truthiness is decided without running the code, including infinite loops such as `while (true)`, `while (1)` and `for (;;)`.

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

- **targets**: The test expression of `IfStatement`, `ConditionalExpression`, `WhileStatement`, `DoWhileStatement` and `ForStatement`; and a `ForStatement` with no test.
- **counting**: One diagnostic per statement or expression with a constant test.
- **normalization**: Not applicable.
- **boundary**: Not applicable.
- **anchor**: The test expression; for a `for` statement with no test, the whole `ForStatement`. Positions are 1-based lines and columns; a column counts Unicode code points from the start of the line (the UTF-16 column that acorn reports is converted); line terminators are CRLF and LF only (a lone CR, U+2028 and U+2029 do not start a new line, although acorn counts them). A diagnostic starts at the start of the anchor node and ends at the end of that node.
- **notes**: ["The test is constant when its truthiness is known by these finite rules (static value and truthiness are computed as ECMAScript does, with no runtime state).","Static value: a non-regular-expression `Literal`; a `TemplateLiteral` without expressions; the unshadowed global identifiers `undefined`, `NaN` and `Infinity`; a unary `-`, `+`, `!`, `~`, `void` (value `undefined`) or `typeof` applied to a static value; a binary operator among `+ - * / % ** | & ^ << >> >>> == != === !== < <= > >=` applied to two static primitive values (a failing operation, such as mixing bigint and number, makes the value unknown); a logical expression with static operands; a conditional expression whose test is static.","Truthiness: a static value gives its truthiness. Also always truthy: a function, arrow function, class, object or array expression, a regular-expression literal, a `new` expression, and `typeof x` or `void x` for any `x` (`void` is falsy; `typeof` is truthy). Assignment `=` has the truthiness of its right side. A sequence expression has the truthiness of its last expression. `!x` is the opposite of the truthiness of `x` when that is known. `a && b` is falsy when `a` is known falsy or `b` is known falsy; truthy when both are known truthy. `a || b` is truthy when `a` is known truthy or `b` is known truthy; falsy when both are known falsy. `a ?? b`: when `a` is the literal `null` or `undefined` it has the truthiness of `b`; when `a` is a known non-nullish static value it has the truthiness of `a`; otherwise unknown. Everything else (identifiers, calls, member accesses) is unknown.","`while (true)`, `while (1)`, `do ... while (0)` and `for (;;)` are all violations; an intentional infinite loop must use a non-constant condition or a disable comment."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nif (true) { a(); }\n",
    "valid": false,
    "count": 1,
    "note": "Literal condition."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nwhile (1) { a(); }\nfor (;;) { b(); }\n",
    "valid": false,
    "count": 2,
    "note": "Infinite loops, with a literal and without a test."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\ndo { a(); } while (0);\n",
    "valid": false,
    "count": 1,
    "note": "do-while with a constant."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nif (1 + 1 === 2) { a(); }\n",
    "valid": false,
    "count": 1,
    "note": "A foldable expression."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst v = true ? 1 : 2;\n",
    "valid": false,
    "count": 1,
    "note": "A conditional expression."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nif (a || true) { b(); }\nif (a && false) { b(); }\n",
    "valid": false,
    "count": 2,
    "note": "Short-circuit with a known operand."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nif (a && true) { b(); }\nif (a || false) { b(); }\n",
    "valid": true,
    "count": 0,
    "note": "The result still depends on `a`."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nif (x = 1) { b(); }\nif (typeof a) { b(); }\n",
    "valid": false,
    "count": 2,
    "note": "Assignment of a constant and `typeof`."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nif (a === b) { c(); }\nwhile (n > 0) { n -= 1; }\nfor (let i = 0; i < n; i += 1) {}\n",
    "valid": true,
    "count": 0,
    "note": "Ordinary conditions."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nif (null ?? a) { b(); }\n",
    "valid": true,
    "count": 0,
    "note": "null ?? a depends on a."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nif (() => 1) { b(); }\nif (new Foo()) { b(); }\n",
    "valid": false,
    "count": 2,
    "note": "Always-truthy expressions."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\nwhile (true) { if (a) { break; } }\n",
    "valid": false,
    "count": 1,
    "note": "Same at strict."
  }
]
```

## js/no-debugger

- Axis: js
- Stop class: C
- Check stage: source

A `debugger` statement.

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

- **targets**: `DebuggerStatement` nodes.
- **counting**: One diagnostic per statement.
- **normalization**: Not applicable.
- **boundary**: Not applicable.
- **anchor**: The `DebuggerStatement`. Positions are 1-based lines and columns; a column counts Unicode code points from the start of the line (the UTF-16 column that acorn reports is converted); line terminators are CRLF and LF only (a lone CR, U+2028 and U+2029 do not start a new line, although acorn counts them). A diagnostic starts at the start of the anchor node and ends at the end of that node.
- **notes**: ["The `debugger` identifier used as a property name (`a.debugger`) is not a statement."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\ndebugger;\n",
    "valid": false,
    "count": 1,
    "note": "A debugger statement."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst o = { debugger: 1 };\no.debugger;\n",
    "valid": true,
    "count": 0,
    "note": "Property names are not statements."
  },
  {
    "level": "relaxed",
    "file": "app.js",
    "input": "\"use strict\";\ndebugger;\ndebugger;\n",
    "valid": false,
    "count": 2,
    "note": "Each statement counts."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst s = \"😀\"; debugger;\n",
    "valid": false,
    "count": 1,
    "note": "One diagnostic at line 2, column 16 (code points; the emoji counts once, acorn reports UTF-16 column 17)."
  }
]
```

## js/no-dom0-handler

- Axis: js
- Stop class: C
- Check stage: source

Assigning an event handler property such as `el.onclick = ...`; use `addEventListener`.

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

- **targets**: Assignment targets (any operator) that are (1) member expressions whose static member name is one of the event handler property names below, on any receiver, or (2) an `Identifier` that is an unshadowed global with one of those names (`onload = fn`).
- **counting**: One diagnostic per matching target.
- **normalization**: Names are case-sensitive (`onClick` is not a handler property). Only the closed list below is matched, so `obj.online = true` and `cfg.onChange = fn` are not reported.
- **boundary**: Not applicable.
- **anchor**: The matching assignment target. Positions are 1-based lines and columns; a column counts Unicode code points from the start of the line (the UTF-16 column that acorn reports is converted); line terminators are CRLF and LF only (a lone CR, U+2028 and U+2029 do not start a new line, although acorn counts them). A diagnostic starts at the start of the anchor node and ends at the end of that node.
- **notes**: ["A static string is a string `Literal` or a `TemplateLiteral` without expressions (its value is the cooked string). A static member name is the name of a `MemberExpression` property: the identifier of a non-computed access, or the value of a computed access whose key is a static string. A `ChainExpression` (optional chaining) is transparent: `a?.b` is analysed as `a.b`. Private names (`#x`) never match.","An assignment target is the left-hand side of an `AssignmentExpression` (any operator, including logical assignment), every target nested in an `ArrayPattern`, `ObjectPattern`, `RestElement` or `AssignmentPattern` of a destructuring assignment, and the left-hand side of a `for...in` or `for...of` that is not a declaration. Operands of `UpdateExpression` are not assignment targets.","An unshadowed global NAME is an `Identifier` NAME that resolves to no binding declared in the file (scope analysis as defined in `js/no-undef`), or a `MemberExpression` with the static member name NAME whose object is an unshadowed global `window`, `self` or `globalThis` identifier (`window.NAME`, `self.NAME`, `globalThis.NAME`). Aliases (`const w = window; w.NAME`), computed keys that are not static and string concatenation are not followed.","Event handler property names (closed list): onabort onafterprint onanimationcancel onanimationend onanimationiteration onanimationstart onauxclick onbeforeinput onbeforematch onbeforeprint onbeforetoggle onbeforeunload onblur oncancel oncanplay oncanplaythrough onchange onclick onclose oncommand oncontextlost oncontextmenu oncontextrestored oncopy oncuechange oncut ondblclick ondevicemotion ondeviceorientation ondeviceorientationabsolute ondrag ondragend ondragenter ondragleave ondragover ondragstart ondrop ondurationchange onemptied onended onerror onfocus onformdata onfullscreenchange onfullscreenerror ongotpointercapture onhashchange oninput oninvalid onkeydown onkeypress onkeyup onlanguagechange onload onloadeddata onloadedmetadata onloadstart onlostpointercapture onmessage onmessageerror onmousedown onmouseenter onmouseleave onmousemove onmouseout onmouseover onmouseup onoffline ononline onorientationchange onpagehide onpagereveal onpageshow onpageswap onpaste onpause onplay onplaying onpointercancel onpointerdown onpointerenter onpointerleave onpointermove onpointerout onpointerover onpointerrawupdate onpointerup onpopstate onprogress onratechange onreadystatechange onrejectionhandled onreset onresize onscroll onscrollend onsecuritypolicyviolation onseeked onseeking onselect onselectionchange onselectstart onslotchange onstalled onstorage onsubmit onsuspend ontimeupdate ontoggle ontouchcancel ontouchend ontouchmove ontouchstart ontransitioncancel ontransitionend ontransitionrun ontransitionstart onunhandledrejection onunload onvolumechange onwaiting onwheel.","The same list is used by `js/no-dynamic-code` (attribute names), `js/no-unload` and the known globals of `js/no-undef`."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nel.onclick = go;\nwindow.onload = init;\n",
    "valid": false,
    "count": 2,
    "note": "Member assignments."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nonload = init;\n",
    "valid": false,
    "count": 1,
    "note": "Assignment to the global handler property."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nel[\"onchange\"] = go;\nel.onclick ||= go;\n",
    "valid": false,
    "count": 2,
    "note": "A static computed key and a logical assignment."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nobj.online = true;\ncfg.onChange = fn;\nel.addEventListener(\"click\", go);\n",
    "valid": true,
    "count": 0,
    "note": "Not handler property names."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(onload) { onload = 1; }\n",
    "valid": true,
    "count": 0,
    "note": "A shadowed name is not the global."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\nel.onsubmit = go;\n",
    "valid": false,
    "count": 1,
    "note": "Same at strict."
  }
]
```

## js/no-duplicate-case

- Axis: js
- Stop class: C
- Check stage: source

A repeated `case` in one `switch`, or a repeated key in one object literal.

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

- **targets**: `SwitchStatement.cases[].test` expressions, and `Property` nodes of an `ObjectExpression` (spread elements are ignored).
- **counting**: One diagnostic per repeated occurrence: every occurrence after the first with the same key is reported. `locations` is [the repeated occurrence, the first earlier occurrence it conflicts with].
- **normalization**: Case tests: a `case` test has a key when it is a `Literal` (number by numeric value, so `1` and `1.0` are the same; string by value; boolean; `null`; bigint by value; regular expression literals never have a key), a `TemplateLiteral` without expressions (as a string), a unary minus or plus applied to a numeric literal (by value), an `Identifier` (by name), or a `MemberExpression` whose object and property are themselves keyed this way (dot or static computed access). A number and a string never match (`case 1` and `case "1"` are different, as in strict equality). A test without a key (calls, other expressions) is never a duplicate. `default` is ignored. Object keys: the key is the property key string: a non-computed identifier, a string or numeric `Literal` converted with ECMAScript `ToString` (so `1`, `1.0` and `"1"` are the same key), or a computed key that is a static string or numeric literal. Other computed keys have no key and are never duplicates.
- **boundary**: A getter and a setter with the same key are allowed together; every other combination of two properties with the same key is a duplicate. Precisely, tracking the kinds seen so far for the key (`value` for plain, shorthand and method properties, `get`, `set`): a `value` is a duplicate when anything was seen; a `get` when `value` or `get` was seen; a `set` when `value` or `set` was seen.
- **anchor**: For a repeated case: the repeated `case` test expression. For a repeated key: the key node of the repeated property. Positions are 1-based lines and columns; a column counts Unicode code points from the start of the line (the UTF-16 column that acorn reports is converted); line terminators are CRLF and LF only (a lone CR, U+2028 and U+2029 do not start a new line, although acorn counts them). A diagnostic starts at the start of the anchor node and ends at the end of that node.
- **notes**: ["Class members are not objects and are not checked. Strict-mode duplicate object keys are legal JavaScript (except a repeated `__proto__: x`, which the parser rejects and `js/syntax` reports).","Only the key is compared, never the values or the case bodies."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nswitch (a) {\n  case 1: break;\n  case 1: break;\n}\n",
    "valid": false,
    "count": 1,
    "note": "Same number."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nswitch (a) {\n  case 1: break;\n  case 1.0: break;\n  case 1: break;\n}\n",
    "valid": false,
    "count": 2,
    "note": "1.0 equals 1; the third repeats the first."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nswitch (a) {\n  case 1: break;\n  case \"1\": break;\n}\n",
    "valid": true,
    "count": 0,
    "note": "A number and a string differ."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nswitch (a) {\n  case b.c: break;\n  case b.c: break;\n  case f(): break;\n  case f(): break;\n}\n",
    "valid": false,
    "count": 1,
    "note": "Member chains are keyed; calls are not."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nswitch (a) {\n  case \"x\": break;\n  case `x`: break;\n}\n",
    "valid": false,
    "count": 1,
    "note": "A plain template literal is a string."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst o = { a: 1, a: 2 };\n",
    "valid": false,
    "count": 1,
    "note": "Repeated key."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst o = { a: 1, \"a\": 2, [\"a\"]: 3 };\n",
    "valid": false,
    "count": 2,
    "note": "Identifier, string and static computed keys are the same."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst o = { 1: 1, \"1\": 2, 1.0: 3 };\n",
    "valid": false,
    "count": 2,
    "note": "Numeric keys convert to strings."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst o = { [a]: 1, [a]: 2 };\n",
    "valid": true,
    "count": 0,
    "note": "A computed key that is not static has no key."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst o = { get a() { return 1; }, set a(v) {} };\n",
    "valid": true,
    "count": 0,
    "note": "A getter and a setter pair."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst o = { get a() { return 1; }, get a() { return 2; } };\n",
    "valid": false,
    "count": 1,
    "note": "Two getters."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst o = { a, a };\n",
    "valid": false,
    "count": 1,
    "note": "Shorthand properties."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst o = { a: 1, ...b, a: 2 };\n",
    "valid": false,
    "count": 1,
    "note": "Spread is ignored; the repeat still counts."
  }
]
```

## js/no-dynamic-code

- Axis: js
- Stop class: L
- Check stage: source

The script runs a string as code or builds loading elements dynamically: `eval`, `Function`, a string passed to `setTimeout` or `setInterval`, creating `script`, `link`, `style`, `iframe`, `object`, `embed` or `base` elements, `document.write`, `document.writeln`, or setting an attribute whose name starts with `on` with `setAttribute`.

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

- **targets**: `CallExpression` and `NewExpression` nodes matching one of: (1) an unshadowed global `eval`, or global `Function` called with or without `new`; (2) an unshadowed global `setTimeout` or `setInterval` called with a string-valued first argument; (3) a call of a member named `createElement` (any receiver) whose first argument is a static string that, lowercased with ASCII rules, is one of `script`, `link`, `style`, `iframe`, `object`, `embed`, `base`; a call of `createElementNS` (any receiver) whose second argument is a static string exactly equal to one of those lowercase names; (4) a call of the member `write` or `writeln` whose object is an unshadowed global `document`; (5) a call of a member named `setAttribute` whose first argument, or of `setAttributeNS` whose second argument, is a static string that, lowercased with ASCII rules, starts with `on` (no fixed list of event names: `onclick`, `onerror`, `onanything` and `one` all match, as in `html/no-event-handler-attr`).
- **counting**: One diagnostic per matching call or `new` expression. Nested matches (an `eval` argument that itself contains a match) are counted separately.
- **normalization**: Element names and attribute names are lowercased with ASCII rules before comparison (`createElement("SCRIPT")` matches); the names of globals and members are case-sensitive.
- **boundary**: Not applicable.
- **anchor**: The matching `CallExpression` or `NewExpression`. Positions are 1-based lines and columns; a column counts Unicode code points from the start of the line (the UTF-16 column that acorn reports is converted); line terminators are CRLF and LF only (a lone CR, U+2028 and U+2029 do not start a new line, although acorn counts them). A diagnostic starts at the start of the anchor node and ends at the end of that node.
- **notes**: ["An unshadowed global NAME is an `Identifier` NAME that resolves to no binding declared in the file (scope analysis as defined in `js/no-undef`), or a `MemberExpression` with the static member name NAME whose object is an unshadowed global `window`, `self` or `globalThis` identifier (`window.NAME`, `self.NAME`, `globalThis.NAME`). Aliases (`const w = window; w.NAME`), computed keys that are not static and string concatenation are not followed.","A static string is a string `Literal` or a `TemplateLiteral` without expressions (its value is the cooked string). A static member name is the name of a `MemberExpression` property: the identifier of a non-computed access, or the value of a computed access whose key is a static string. A `ChainExpression` (optional chaining) is transparent: `a?.b` is analysed as `a.b`. Private names (`#x`) never match.","A string-valued expression is a string `Literal`, any `TemplateLiteral`, or a `BinaryExpression` with operator `+` at least one of whose operands is a string-valued expression. Values held in variables, calls and other expressions are not string-valued.","`window.eval(x)`, `self.setTimeout(\"x\")` and `globalThis.Function(\"x\")` are matched through the unshadowed-global rule; `window.document.write(x)` matches (4).","Not detected: aliases (`const e = eval; e(x)`), `setTimeout(fn)` with a function, `setTimeout(code)` where `code` is a variable, `createElement(tag)` with a non-static argument, `setAttribute(name, v)` with a non-static name, and any string built by concatenation inside `createElement`.","`x.write(...)` on a receiver that is not the global `document` (a stream, a writer) is not reported.","`setAttribute(\"style\", ...)` belongs to `js/no-style-string` and `setAttribute(\"srcdoc\", ...)` to `js/no-html-string`; they are not reported here."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\neval(\"1+1\");\n",
    "valid": false,
    "count": 1,
    "note": "Direct eval."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nwindow.eval(code);\nconst f = new Function(\"a\", \"return a\");\nFunction(\"return 1\");\n",
    "valid": false,
    "count": 3,
    "note": "eval through window, new Function and a plain Function call."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nsetTimeout(\"go()\", 10);\nsetInterval(\"go\" + n, 10);\nsetTimeout(`go()`, 1);\n",
    "valid": false,
    "count": 3,
    "note": "String-valued first arguments."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nsetTimeout(go, 10);\nsetTimeout(() => go(), 10);\nsetTimeout(code, 10);\n",
    "valid": true,
    "count": 0,
    "note": "A function or a variable is not string-valued."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\ndocument.createElement(\"SCRIPT\");\ndocument.createElement(\"div\");\nel.createElement(`link`);\n",
    "valid": false,
    "count": 2,
    "note": "Case-insensitive element names; any receiver."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\ndocument.createElementNS(\"http://www.w3.org/1999/xhtml\", \"iframe\");\n",
    "valid": false,
    "count": 1,
    "note": "createElementNS looks at the second argument."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\ndocument.createElement(tag);\n",
    "valid": true,
    "count": 0,
    "note": "A non-static argument is not detected."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\ndocument.write(\"x\");\nwindow.document.writeln(\"y\");\n",
    "valid": false,
    "count": 2,
    "note": "document.write and writeln."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nstream.write(\"x\");\nfunction f(document) { document.write(\"x\"); }\n",
    "valid": true,
    "count": 0,
    "note": "Another receiver and a shadowed name."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nel.setAttribute(\"onclick\", \"go()\");\nel.setAttribute(\"OnLoad\", \"go()\");\nel.setAttributeNS(null, \"onerror\", \"go()\");\nel.setAttribute(\"one\", \"1\");\n",
    "valid": false,
    "count": 4,
    "note": "Any attribute name that starts with `on` (any letter case) matches, including `one`; `setAttributeNS` looks at the second argument."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst e = eval;\ne(\"1\");\n",
    "valid": true,
    "count": 0,
    "note": "Aliases are not followed."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nel.setAttribute(\"title\", \"x\");\nel.setAttribute(\"data-onclick\", \"y\");\nel.setAttribute(\"aria-label\", \"z\");\n",
    "valid": true,
    "count": 0,
    "note": "Names that do not start with `on` are not reported."
  }
]
```

## js/no-global-pollution

- Axis: js
- Stop class: C
- Check stage: source

Writing to the global scope is not allowed: at relaxed, `var` and `function` declarations that actually bind globally; from standard, also top-level `let`, `const`, `class` and assignments to `window.*` or `globalThis.*`.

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
        "type": "string",
        "minLength": 1
      },
      "description": "Global names that may be bound or assigned (exact match). Replaces the default list."
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Declarations in the Program (never inside a function): `var` declarations (every binding name of the declarator, including destructured names); function declarations; and, when the resolved level is standard or strict, `let`, `const` and `class` declarations directly in the Program's top-level statement list; and, when the resolved level is standard or strict, assignment targets anywhere in the file (also inside functions) that are member expressions of an unshadowed global `window`, `globalThis` or `self` identifier.
- **counting**: One diagnostic per bound name per declaration (`var a, b;` is two; a name declared by two `var` statements is two). One diagnostic per qualifying assignment target.
- **normalization**: Names are compared exactly with the `allow` entries.
- **boundary**: Not applicable.
- **anchor**: The binding identifier of the declaration, or the member expression that is the assignment target. Positions are 1-based lines and columns; a column counts Unicode code points from the start of the line (the UTF-16 column that acorn reports is converted); line terminators are CRLF and LF only (a lone CR, U+2028 and U+2029 do not start a new line, although acorn counts them). A diagnostic starts at the start of the anchor node and ends at the end of that node.
- **actual**: The bound global name, or the static property name of the assignment target (null when the key is not static).
- **notes**: ["An assignment target is the left-hand side of an `AssignmentExpression` (any operator, including logical assignment), every target nested in an `ArrayPattern`, `ObjectPattern`, `RestElement` or `AssignmentPattern` of a destructuring assignment, and the left-hand side of a `for...in` or `for...of` that is not a declaration. Operands of `UpdateExpression` are not assignment targets.","A static string is a string `Literal` or a `TemplateLiteral` without expressions (its value is the cooked string). A static member name is the name of a `MemberExpression` property: the identifier of a non-computed access, or the value of a computed access whose key is a static string. A `ChainExpression` (optional chaining) is transparent: `a?.b` is analysed as `a.b`. Private names (`#x`) never match.","What actually binds globally decides, not the position of the statement: a `var` anywhere outside a function (including inside a block, `if`, loop, `try` or `switch` at the top level) binds a global property; a function declaration directly in the Program binds globally; a function declaration inside a top-level block binds globally only when the code is not strict (ECMAScript Annex B; code is strict when the Program's directive prologue contains `\"use strict\"`), otherwise it is block-scoped and is not reported.","`let`, `const` and `class` bind in a block when they are inside `{ ... }` and are then not reported; only the ones directly in the Program's statement list are reported (standard and strict). `var` and function declarations must be wrapped in an IIFE or a function to avoid the report; a plain block does not help.","Level behaviour: when the resolved level is relaxed only the `var` and function cases are checked. When it is standard or strict the `let`, `const`, `class` and `window.*` / `globalThis.*` / `self.*` cases are checked as well. The option `allow` is the same at every level.","`window[key] = v` with a key that is not static is reported (a global is written); `window.a.b = 1` is not (the target is `window.a.b`, whose object is not the global itself).","`allow` lists names that are exempt (matched against the bound name, or the static property name of the assignment). An array given in the configuration replaces the default (empty) list.","Top-level `this.x = 1` and `Object.defineProperty(window, ...)` are not detected."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "app.js",
    "input": "\"use strict\";\nvar a = 1;\n",
    "valid": false,
    "count": 1,
    "note": "A top-level var."
  },
  {
    "level": "relaxed",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f() {}\n",
    "valid": false,
    "count": 1,
    "note": "A top-level function."
  },
  {
    "level": "relaxed",
    "file": "app.js",
    "input": "\"use strict\";\nlet a = 1;\nwindow.b = 2;\n",
    "valid": true,
    "count": 0,
    "note": "At relaxed, let and window assignments are not checked."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nlet a = 1;\nconst b = 2;\nclass C {}\n",
    "valid": false,
    "count": 3,
    "note": "Top-level lexical declarations."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nwindow.a = 1;\nglobalThis[\"b\"] = 2;\nself.c = 3;\n",
    "valid": false,
    "count": 3,
    "note": "Assignments to the global object."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nwindow[key] = 1;\n",
    "valid": false,
    "count": 1,
    "note": "A non-static key is still a global write."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\n{ let a = 1; const b = 2; class C {} }\n",
    "valid": true,
    "count": 0,
    "note": "Lexical declarations in a block are not global."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\n{ var a = 1; }\n",
    "valid": false,
    "count": 1,
    "note": "A var in a plain block still binds globally."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "{ function f() {} }\n",
    "valid": false,
    "count": 1,
    "note": "Sloppy code: a block function also binds globally."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\n{ function f() {} }\n",
    "valid": true,
    "count": 0,
    "note": "Strict code: a block function is block-scoped."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nvar a, b;\n",
    "valid": false,
    "count": 2,
    "note": "Each binding name counts."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\n(function () {\n  var a = 1;\n  function f() {}\n  window.x = 1;\n})();\n",
    "valid": false,
    "count": 1,
    "note": "var and function inside an IIFE are local; the assignment to window.x is still a global write even inside the function."
  },
  {
    "level": "standard",
    "options": {
      "allow": [
        "App"
      ]
    },
    "file": "app.js",
    "input": "\"use strict\";\nvar App = {};\n",
    "valid": true,
    "count": 0,
    "note": "Allowed by name."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\nconst a = 1;\n",
    "valid": false,
    "count": 1,
    "note": "Same at strict."
  }
]
```

## js/no-html-string

- Axis: js
- Stop class: C
- Check stage: source

Building HTML from a string: `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `DOMParser`, `createContextualFragment`, `setHTMLUnsafe`, `parseHTMLUnsafe` and `srcdoc`.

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

- **targets**: (1) Assignment targets (any operator) that are member expressions with the static member name `innerHTML`, `outerHTML` or `srcdoc`, on any receiver. (2) Calls whose callee is a member with the static name `insertAdjacentHTML`, `createContextualFragment`, `setHTMLUnsafe` or `parseHTMLUnsafe`, on any receiver. (3) `new` expressions of an unshadowed global `DOMParser`. (4) Calls of a member named `setAttribute` whose first argument, or `setAttributeNS` whose second argument, is a static string equal to `srcdoc` after ASCII lowercasing.
- **counting**: One diagnostic per matching target, call or `new` expression.
- **normalization**: Member and global names are case-sensitive; the attribute name in `setAttribute` is lowercased with ASCII rules.
- **boundary**: Not applicable.
- **anchor**: The matching assignment target (the member expression), `CallExpression` or `NewExpression`. Positions are 1-based lines and columns; a column counts Unicode code points from the start of the line (the UTF-16 column that acorn reports is converted); line terminators are CRLF and LF only (a lone CR, U+2028 and U+2029 do not start a new line, although acorn counts them). A diagnostic starts at the start of the anchor node and ends at the end of that node.
- **notes**: ["An unshadowed global NAME is an `Identifier` NAME that resolves to no binding declared in the file (scope analysis as defined in `js/no-undef`), or a `MemberExpression` with the static member name NAME whose object is an unshadowed global `window`, `self` or `globalThis` identifier (`window.NAME`, `self.NAME`, `globalThis.NAME`). Aliases (`const w = window; w.NAME`), computed keys that are not static and string concatenation are not followed.","A static string is a string `Literal` or a `TemplateLiteral` without expressions (its value is the cooked string). A static member name is the name of a `MemberExpression` property: the identifier of a non-computed access, or the value of a computed access whose key is a static string. A `ChainExpression` (optional chaining) is transparent: `a?.b` is analysed as `a.b`. Private names (`#x`) never match.","An assignment target is the left-hand side of an `AssignmentExpression` (any operator, including logical assignment), every target nested in an `ArrayPattern`, `ObjectPattern`, `RestElement` or `AssignmentPattern` of a destructuring assignment, and the left-hand side of a `for...in` or `for...of` that is not a declaration. Operands of `UpdateExpression` are not assignment targets.","Only writes are reported for properties: reading `el.innerHTML` or `el.outerHTML` is not building HTML and is not reported.","Not detected: `Object.assign(el, { innerHTML: x })`, object-literal keys, aliases of `DOMParser`, and non-static keys (`el[name] = x`).","The argument is never inspected: `el.innerHTML = \"\"` is also a violation."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nel.innerHTML = \"<b>x</b>\";\nel.outerHTML += y;\nfr.srcdoc = z;\n",
    "valid": false,
    "count": 3,
    "note": "Writes to the three properties, including a compound assignment."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst h = el.innerHTML;\n",
    "valid": true,
    "count": 0,
    "note": "Reading is not reported."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nel[\"innerHTML\"] = \"\";\nel?.insertAdjacentHTML(\"beforeend\", x);\nrange.createContextualFragment(x);\n",
    "valid": false,
    "count": 3,
    "note": "A static computed key, optional chaining and a method call."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nel.setHTMLUnsafe(x);\nDocument.parseHTMLUnsafe(y);\n",
    "valid": false,
    "count": 2,
    "note": "`setHTMLUnsafe` and `parseHTMLUnsafe` are method calls on any receiver."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst p = new DOMParser();\nconst q = new window.DOMParser();\n",
    "valid": false,
    "count": 2,
    "note": "The constructor through the global and through window."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(DOMParser) { return new DOMParser(); }\n",
    "valid": true,
    "count": 0,
    "note": "A shadowed name."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nel.setAttribute(\"srcdoc\", x);\nel.setAttribute(\"title\", x);\n",
    "valid": false,
    "count": 1,
    "note": "setAttribute with srcdoc."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\n[a.innerHTML, b.innerHTML] = [x, y];\n",
    "valid": false,
    "count": 2,
    "note": "Destructuring assignment targets."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\nel.textContent = \"x\";\n",
    "valid": true,
    "count": 0,
    "note": "textContent is fine."
  }
]
```

## js/no-import

- Axis: js
- Stop class: L
- Check stage: source

The script loads additional JavaScript: a static `import` or `export` statement, `import()`, `importScripts`, `new Worker`, `new SharedWorker`, or `navigator.serviceWorker.register`.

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

- **targets**: `ImportDeclaration`, `ExportNamedDeclaration`, `ExportDefaultDeclaration`, `ExportAllDeclaration` (only in a file that parses as a module but not as a classic script); `ImportExpression`; a `CallExpression` of an unshadowed global `importScripts`; a `NewExpression` of an unshadowed global `Worker` or `SharedWorker`; a `CallExpression` whose callee is the static member name `register` of an object that is the static member name `serviceWorker` of an unshadowed global `navigator` (`navigator.serviceWorker.register(...)`, also through `window.navigator`, `navigator["serviceWorker"]` and optional chaining).
- **counting**: One diagnostic per matching node. In a module-only file every import or export declaration is one diagnostic, and the dynamic patterns listed above are also reported. A `new Worker(...)` is one diagnostic regardless of its arguments; the argument is not inspected.
- **normalization**: Names are matched case-sensitively.
- **boundary**: Not applicable.
- **anchor**: The matching node (the statement for import and export declarations, the `ImportExpression`, the `CallExpression` or the `NewExpression`). Positions are 1-based lines and columns; a column counts Unicode code points from the start of the line (the UTF-16 column that acorn reports is converted); line terminators are CRLF and LF only (a lone CR, U+2028 and U+2029 do not start a new line, although acorn counts them). A diagnostic starts at the start of the anchor node and ends at the end of that node.
- **notes**: ["An unshadowed global NAME is an `Identifier` NAME that resolves to no binding declared in the file (scope analysis as defined in `js/no-undef`), or a `MemberExpression` with the static member name NAME whose object is an unshadowed global `window`, `self` or `globalThis` identifier (`window.NAME`, `self.NAME`, `globalThis.NAME`). Aliases (`const w = window; w.NAME`), computed keys that are not static and string concatenation are not followed.","A static string is a string `Literal` or a `TemplateLiteral` without expressions (its value is the cooked string). A static member name is the name of a `MemberExpression` property: the identifier of a non-computed access, or the value of a computed access whose key is a static string. A `ChainExpression` (optional chaining) is transparent: `a?.b` is analysed as `a.b`. Private names (`#x`) never match.","For a file that parses as a classic script, only the dynamic patterns apply and the file is then analysed by all other rules. For a file that fails the classic parse and passes the module parse with at least one import or export declaration, only this rule is applied (all declarations and dynamic patterns reported) and no other `js/*` rule runs, because the file is not a valid classic script.","A shadowed name (a parameter, a local function, a variable named `importScripts`) is not the global and is not reported; `obj.importScripts(...)` on another object is not reported.","Arguments do not matter: `import(name)` with a non-literal specifier, `new Worker(url)` and `register(url)` are all violations."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst m = import(\"./a.js\");\n",
    "valid": false,
    "count": 1,
    "note": "Dynamic import is valid classic syntax and is reported."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "import a from \"./a.js\";\nimport b from \"./b.js\";\n",
    "valid": false,
    "count": 2,
    "note": "Each static import is reported; the file is not a classic script."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "export const a = 1;\n",
    "valid": false,
    "count": 1,
    "note": "An export statement is reported by this rule."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nimportScripts(\"a.js\");\n",
    "valid": false,
    "count": 1,
    "note": "Global importScripts."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nself.importScripts(\"a.js\");\n",
    "valid": false,
    "count": 1,
    "note": "Through `self`."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst w = new Worker(\"w.js\");\nconst s = new SharedWorker(\"s.js\");\n",
    "valid": false,
    "count": 2,
    "note": "Both constructors."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nnavigator.serviceWorker.register(\"/sw.js\");\n",
    "valid": false,
    "count": 1,
    "note": "Service worker registration."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(importScripts) { importScripts(\"a.js\"); }\n",
    "valid": true,
    "count": 0,
    "note": "The name is a parameter, not the global."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst o = { importScripts() {} };\no.importScripts(\"a.js\");\n",
    "valid": true,
    "count": 0,
    "note": "A method of another object is not the global."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst w = Worker;\n",
    "valid": true,
    "count": 0,
    "note": "Aliasing a constructor without `new` is not detected."
  }
]
```

## js/no-inline-style-write

- Axis: js
- Stop class: C
- Check stage: source

Writing inline styles from script: `el.style.x = ...` and `style.setProperty(...)`; custom properties (`--*`) are allowed. Toggle classes instead.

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

- **targets**: (1) Assignment targets (any operator) that are member expressions whose object is a member expression with the static member name `style`, except when the target key is the static name `cssText` (reported by `js/no-style-string`) or a static string starting with `--`. A key that is not static (`el.style[prop] = v`) is reported. (2) Calls whose callee is the static member name `setProperty` on an object that is a member expression with the static name `style`, unless the first argument is a static string starting with `--`; a first argument that is not static is reported.
- **counting**: One diagnostic per matching target or call.
- **normalization**: Member names are case-sensitive; the `--` prefix is compared exactly.
- **boundary**: Not applicable.
- **anchor**: The matching assignment target or `CallExpression`. Positions are 1-based lines and columns; a column counts Unicode code points from the start of the line (the UTF-16 column that acorn reports is converted); line terminators are CRLF and LF only (a lone CR, U+2028 and U+2029 do not start a new line, although acorn counts them). A diagnostic starts at the start of the anchor node and ends at the end of that node.
- **notes**: ["A static string is a string `Literal` or a `TemplateLiteral` without expressions (its value is the cooked string). A static member name is the name of a `MemberExpression` property: the identifier of a non-computed access, or the value of a computed access whose key is a static string. A `ChainExpression` (optional chaining) is transparent: `a?.b` is analysed as `a.b`. Private names (`#x`) never match.","An assignment target is the left-hand side of an `AssignmentExpression` (any operator, including logical assignment), every target nested in an `ArrayPattern`, `ObjectPattern`, `RestElement` or `AssignmentPattern` of a destructuring assignment, and the left-hand side of a `for...in` or `for...of` that is not a declaration. Operands of `UpdateExpression` are not assignment targets.","Allowed: `el.style[\"--gap\"] = \"4px\"`, `el.style.setProperty(\"--gap\", \"4px\")` and `el.style.removeProperty(...)` (not a write).","The object must be a `.style` member: `style.color = x` where `style` is a plain variable is not detected, and neither is `Object.assign(el.style, {...})`.","`el.style = \"...\"` (assigning to `style` itself) is not covered by this rule's definition."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nel.style.color = \"red\";\nel.style.width += \"px\";\n",
    "valid": false,
    "count": 2,
    "note": "Property writes."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nel.style.setProperty(\"color\", \"red\");\n",
    "valid": false,
    "count": 1,
    "note": "setProperty with a normal property."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nel.style.setProperty(\"--gap\", \"4px\");\nel.style[\"--gap\"] = \"4px\";\n",
    "valid": true,
    "count": 0,
    "note": "Custom properties are allowed."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nel.style[prop] = v;\nel.style.setProperty(name, v);\n",
    "valid": false,
    "count": 2,
    "note": "Non-static keys cannot be proven to be custom properties."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nel.style.cssText = \"x\";\n",
    "valid": true,
    "count": 0,
    "note": "cssText is reported by js/no-style-string, not here."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nel.classList.add(\"on\");\nconst w = el.style.width;\nel.style.removeProperty(\"color\");\n",
    "valid": true,
    "count": 0,
    "note": "Class changes, reads and removal are fine."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst style = {};\nstyle.color = \"red\";\n",
    "valid": true,
    "count": 0,
    "note": "A plain variable named style is not a `.style` member."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\nel.style.color = \"red\";\n",
    "valid": false,
    "count": 1,
    "note": "Same at strict."
  }
]
```

## js/no-network

- Axis: js
- Stop class: C
- Check stage: source

Network access: `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource` and `sendBeacon`.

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

- **targets**: (1) Calls of an unshadowed global `fetch`. (2) `new` expressions of an unshadowed global `XMLHttpRequest`, `WebSocket` or `EventSource`. (3) Calls whose callee is a member with the static name `sendBeacon`, on any receiver.
- **counting**: One diagnostic per matching call or `new` expression.
- **normalization**: Names are case-sensitive.
- **boundary**: Not applicable.
- **anchor**: The matching `CallExpression` or `NewExpression`. Positions are 1-based lines and columns; a column counts Unicode code points from the start of the line (the UTF-16 column that acorn reports is converted); line terminators are CRLF and LF only (a lone CR, U+2028 and U+2029 do not start a new line, although acorn counts them). A diagnostic starts at the start of the anchor node and ends at the end of that node.
- **notes**: ["An unshadowed global NAME is an `Identifier` NAME that resolves to no binding declared in the file (scope analysis as defined in `js/no-undef`), or a `MemberExpression` with the static member name NAME whose object is an unshadowed global `window`, `self` or `globalThis` identifier (`window.NAME`, `self.NAME`, `globalThis.NAME`). Aliases (`const w = window; w.NAME`), computed keys that are not static and string concatenation are not followed.","A static string is a string `Literal` or a `TemplateLiteral` without expressions (its value is the cooked string). A static member name is the name of a `MemberExpression` property: the identifier of a non-computed access, or the value of a computed access whose key is a static string. A `ChainExpression` (optional chaining) is transparent: `a?.b` is analysed as `a.b`. Private names (`#x`) never match.","`window.fetch(...)`, `self.fetch(...)` and `new window.WebSocket(...)` are matched. `fetch` used without a call (`const f = fetch;`) and `typeof XMLHttpRequest` are not.","Dynamic `import()` and workers are reported by `js/no-import`."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nfetch(\"/api\");\nwindow.fetch(\"/api\");\n",
    "valid": false,
    "count": 2,
    "note": "fetch, bare and through window."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nnew XMLHttpRequest();\nnew WebSocket(\"wss://x\");\nnew EventSource(\"/e\");\n",
    "valid": false,
    "count": 3,
    "note": "The three constructors."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nnavigator.sendBeacon(\"/log\", x);\nbeacon.sendBeacon(\"/log\");\n",
    "valid": false,
    "count": 2,
    "note": "sendBeacon on any receiver."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst f = fetch;\nconst t = typeof XMLHttpRequest;\n",
    "valid": true,
    "count": 0,
    "note": "References without a call or `new` are not detected."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(fetch) { fetch(\"/x\"); }\n",
    "valid": true,
    "count": 0,
    "note": "A shadowed name."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\nfetch(\"/x\");\n",
    "valid": false,
    "count": 1,
    "note": "Same at strict."
  }
]
```

## js/no-storage

- Axis: js
- Stop class: C
- Check stage: source

Browser storage: `localStorage`, `sessionStorage`, `document.cookie` and `indexedDB`.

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

- **targets**: (1) Every reference (read, write, call, `typeof`) to an unshadowed global `localStorage`, `sessionStorage` or `indexedDB`. (2) Every member access with the static member name `cookie` whose object is an unshadowed global `document`.
- **counting**: One diagnostic per matching node; `window.localStorage.getItem("a")` is one reference (the `window.localStorage` member expression), not two.
- **normalization**: Names are case-sensitive.
- **boundary**: Not applicable.
- **anchor**: The matching `Identifier` or `MemberExpression`. Positions are 1-based lines and columns; a column counts Unicode code points from the start of the line (the UTF-16 column that acorn reports is converted); line terminators are CRLF and LF only (a lone CR, U+2028 and U+2029 do not start a new line, although acorn counts them). A diagnostic starts at the start of the anchor node and ends at the end of that node.
- **notes**: ["An unshadowed global NAME is an `Identifier` NAME that resolves to no binding declared in the file (scope analysis as defined in `js/no-undef`), or a `MemberExpression` with the static member name NAME whose object is an unshadowed global `window`, `self` or `globalThis` identifier (`window.NAME`, `self.NAME`, `globalThis.NAME`). Aliases (`const w = window; w.NAME`), computed keys that are not static and string concatenation are not followed.","A static string is a string `Literal` or a `TemplateLiteral` without expressions (its value is the cooked string). A static member name is the name of a `MemberExpression` property: the identifier of a non-computed access, or the value of a computed access whose key is a static string. A `ChainExpression` (optional chaining) is transparent: `a?.b` is analysed as `a.b`. Private names (`#x`) never match.","Only `document.cookie` (also `window.document.cookie`) is detected for cookies; `req.cookie` on another object is not.","The rule is off at relaxed and standard and active at strict."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\nlocalStorage.setItem(\"a\", \"1\");\nsessionStorage.getItem(\"a\");\n",
    "valid": false,
    "count": 2,
    "note": "Two storage references."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\nwindow.localStorage.getItem(\"a\");\nconst d = window.indexedDB;\n",
    "valid": false,
    "count": 2,
    "note": "Through window."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\ndocument.cookie = \"a=1\";\nconst c = document.cookie;\n",
    "valid": false,
    "count": 2,
    "note": "Read and write."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\nconst t = typeof localStorage;\n",
    "valid": false,
    "count": 1,
    "note": "`typeof` is a reference."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\nreq.cookie = \"a\";\nfunction f(localStorage) { return localStorage; }\n",
    "valid": true,
    "count": 0,
    "note": "Another receiver and a shadowed name."
  }
]
```

## js/no-style-string

- Axis: js
- Stop class: C
- Check stage: source

Writing a style as a string: `setAttribute("style", ...)` and `style.cssText`.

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

- **targets**: (1) Calls of a member named `setAttribute` whose first argument, or `setAttributeNS` whose second argument, is a static string equal to `style` after ASCII lowercasing. (2) Assignment targets (any operator) that are member expressions with the static member name `cssText` whose object is itself a member expression with the static member name `style` (`el.style.cssText = ...`, `el["style"].cssText += ...`).
- **counting**: One diagnostic per matching call or assignment target.
- **normalization**: The attribute name is lowercased with ASCII rules; member names are case-sensitive.
- **boundary**: Not applicable.
- **anchor**: The matching `CallExpression` or the assignment target. Positions are 1-based lines and columns; a column counts Unicode code points from the start of the line (the UTF-16 column that acorn reports is converted); line terminators are CRLF and LF only (a lone CR, U+2028 and U+2029 do not start a new line, although acorn counts them). A diagnostic starts at the start of the anchor node and ends at the end of that node.
- **notes**: ["A static string is a string `Literal` or a `TemplateLiteral` without expressions (its value is the cooked string). A static member name is the name of a `MemberExpression` property: the identifier of a non-computed access, or the value of a computed access whose key is a static string. A `ChainExpression` (optional chaining) is transparent: `a?.b` is analysed as `a.b`. Private names (`#x`) never match.","An assignment target is the left-hand side of an `AssignmentExpression` (any operator, including logical assignment), every target nested in an `ArrayPattern`, `ObjectPattern`, `RestElement` or `AssignmentPattern` of a destructuring assignment, and the left-hand side of a `for...in` or `for...of` that is not a declaration. Operands of `UpdateExpression` are not assignment targets.","`el.style.cssText = ...` is reported only by this rule; `js/no-inline-style-write` excludes `cssText`.","The object of `cssText` must be a `.style` member: a bare variable (`const s = el.style; s.cssText = x`) and `style.cssText` where `style` is a plain identifier are not detected.","Assigning a string to the `style` property itself (`el.style = \"...\"`) is not covered by this rule's definition."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nel.setAttribute(\"style\", \"color: red\");\nel.setAttribute(\"STYLE\", x);\n",
    "valid": false,
    "count": 2,
    "note": "setAttribute with style, any case."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nel.style.cssText = \"color: red\";\nel.style.cssText += x;\n",
    "valid": false,
    "count": 2,
    "note": "cssText writes."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nel.setAttribute(\"class\", \"a\");\nconst t = el.style.cssText;\n",
    "valid": true,
    "count": 0,
    "note": "Other attributes and reads are fine."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst s = el.style;\ns.cssText = \"x\";\n",
    "valid": true,
    "count": 0,
    "note": "An alias is not followed."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\nel.style.cssText = \"x\";\n",
    "valid": false,
    "count": 1,
    "note": "Same at strict."
  }
]
```

## js/no-undef

- Axis: js
- Stop class: C
- Check stage: source

A reference to an undeclared identifier, or an assignment to an undeclared variable (browser standard globals are known).

### Level defaults

```json
{
  "relaxed": {
    "globals": []
  },
  "standard": {
    "globals": []
  },
  "strict": {
    "globals": []
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "globals": {
      "type": "array",
      "items": {
        "type": "string",
        "minLength": 1
      },
      "description": "Extra names treated as declared globals (exact match). Replaces the default list."
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Every `Identifier` that is a variable reference: in expression position, as an assignment target (including inside destructuring), as the operand of `typeof`, `delete` or an update expression, and as the value of a shorthand property. Not references: non-computed property names (`a.b`, `{ b: 1 }`), class member names, labels, `MetaProperty`, and the identifiers of declarations.
- **counting**: One diagnostic per reference occurrence; every occurrence of the same undeclared name counts separately.
- **normalization**: Names are compared exactly (case-sensitive) after identifier escapes are decoded.
- **boundary**: Not applicable.
- **anchor**: The `Identifier` node of the reference. Positions are 1-based lines and columns; a column counts Unicode code points from the start of the line (the UTF-16 column that acorn reports is converted); line terminators are CRLF and LF only (a lone CR, U+2028 and U+2029 do not start a new line, although acorn counts them). A diagnostic starts at the start of the anchor node and ends at the end of that node.
- **actual**: The undeclared name.
- **notes**: ["Unit of resolution: each file is analysed alone. Names that another file declares or assigns as globals (for example a function from a global script used in a page script) are not known; list them in `globals`.","Declared names: the Program is the global scope. `var` and function declarations are hoisted to the nearest function (or the Program); `let`, `const` and `class` are visible in their whole block (use before declaration is not reported); parameters, `catch` parameters, the name of a named function or class expression (inside its own body), and `arguments` inside non-arrow functions. A function declaration in a block is declared in that block and, when the code is not strict, also in the enclosing function or Program (ECMAScript Annex B). Code is strict when the Program or the enclosing function has `\"use strict\"` in its directive prologue, or is inside a class body.","`typeof undeclared` is a reference and is reported. A `with` body is resolved statically like any block; names created by `eval` are not tracked.","Known globals (a closed list fixed for the catalog version; names not in it must be listed in `globals`): ECMAScript: AggregateError Array ArrayBuffer Atomics BigInt BigInt64Array BigUint64Array Boolean DataView Date Error EvalError FinalizationRegistry Float16Array Float32Array Float64Array Function Infinity Int16Array Int32Array Int8Array Intl Iterator JSON Map Math NaN Number Object Promise Proxy RangeError ReferenceError Reflect RegExp Set SharedArrayBuffer String Symbol SyntaxError TypeError URIError Uint16Array Uint32Array Uint8Array Uint8ClampedArray WeakMap WeakRef WeakSet decodeURI decodeURIComponent encodeURI encodeURIComponent escape eval globalThis isFinite isNaN parseFloat parseInt undefined unescape. Browser values and functions: addEventListener alert atob blur btoa caches cancelAnimationFrame cancelIdleCallback clearInterval clearTimeout close closed confirm console cookieStore createImageBitmap crossOriginIsolated crypto customElements devicePixelRatio dispatchEvent document event external fetch focus frameElement frames getComputedStyle getSelection history indexedDB innerHeight innerWidth isSecureContext length localStorage location locationbar matchMedia menubar moveBy moveTo name navigation navigator open opener origin originAgentCluster outerHeight outerWidth pageXOffset pageYOffset parent performance personalbar postMessage print prompt queueMicrotask removeEventListener reportError requestAnimationFrame requestIdleCallback resizeBy resizeTo screen screenLeft screenTop screenX screenY scroll scrollBy scrollTo scrollX scrollY scrollbars self sessionStorage setInterval setTimeout speechSynthesis status statusbar stop structuredClone toolbar top trustedTypes visualViewport window. Browser interfaces and constructors: AbortController AbortSignal AbstractRange AnimationEffect AnimationEvent Animation AnimationTimeline Attr Audio AudioContext Blob BroadcastChannel ByteLengthQueuingStrategy CDATASection CSS CSSContainerRule CSSFontFaceRule CSSImportRule CSSKeyframeRule CSSKeyframesRule CSSLayerBlockRule CSSLayerStatementRule CSSMediaRule CSSNamespaceRule CSSPageRule CSSRule CSSRuleList CSSStyleDeclaration CSSStyleRule CSSStyleSheet CSSSupportsRule CanvasGradient CanvasPattern CanvasRenderingContext2D CharacterData Clipboard ClipboardEvent ClipboardItem CloseEvent Comment CompositionEvent CompressionStream CountQueuingStrategy CustomElementRegistry CustomEvent DOMException DOMImplementation DOMMatrix DOMMatrixReadOnly DOMParser DOMPoint DOMPointReadOnly DOMQuad DOMRect DOMRectList DOMRectReadOnly DOMStringMap DOMTokenList DataTransfer DataTransferItem DataTransferItemList DecompressionStream Document DocumentFragment DocumentTimeline DocumentType DragEvent Element ElementInternals ErrorEvent Event EventSource EventTarget File FileList FileReader FocusEvent FontFace FontFaceSet FontFaceSetLoadEvent FormData FormDataEvent HTMLAllCollection HTMLAnchorElement HTMLAreaElement HTMLAudioElement HTMLBRElement HTMLBaseElement HTMLBodyElement HTMLButtonElement HTMLCanvasElement HTMLCollection HTMLDListElement HTMLDataElement HTMLDataListElement HTMLDetailsElement HTMLDialogElement HTMLDivElement HTMLDocument HTMLElement HTMLEmbedElement HTMLFieldSetElement HTMLFormControlsCollection HTMLFormElement HTMLHRElement HTMLHeadElement HTMLHeadingElement HTMLHtmlElement HTMLIFrameElement HTMLImageElement HTMLInputElement HTMLLIElement HTMLLabelElement HTMLLegendElement HTMLLinkElement HTMLMapElement HTMLMediaElement HTMLMenuElement HTMLMetaElement HTMLMeterElement HTMLModElement HTMLOListElement HTMLObjectElement HTMLOptGroupElement HTMLOptionElement HTMLOptionsCollection HTMLOutputElement HTMLParagraphElement HTMLPictureElement HTMLPreElement HTMLProgressElement HTMLQuoteElement HTMLScriptElement HTMLSelectElement HTMLSlotElement HTMLSourceElement HTMLSpanElement HTMLStyleElement HTMLTableCaptionElement HTMLTableCellElement HTMLTableColElement HTMLTableElement HTMLTableRowElement HTMLTableSectionElement HTMLTemplateElement HTMLTextAreaElement HTMLTimeElement HTMLTitleElement HTMLTrackElement HTMLUListElement HTMLUnknownElement HTMLVideoElement HashChangeEvent Headers History IDBCursor IDBCursorWithValue IDBDatabase IDBFactory IDBIndex IDBKeyRange IDBObjectStore IDBOpenDBRequest IDBRequest IDBTransaction IDBVersionChangeEvent IdleDeadline Image ImageBitmap ImageData InputEvent IntersectionObserver IntersectionObserverEntry KeyboardEvent KeyframeEffect Location MediaError MediaList MediaQueryList MediaQueryListEvent MediaRecorder MediaSource MediaStream MediaStreamTrack MessageChannel MessageEvent MessagePort MouseEvent MutationObserver MutationRecord NamedNodeMap Navigator Node NodeFilter NodeIterator NodeList Notification OffscreenCanvas Option PageTransitionEvent Path2D Performance PerformanceEntry PerformanceMark PerformanceMeasure PerformanceNavigationTiming PerformanceObserver PerformancePaintTiming PerformanceResourceTiming PermissionStatus Permissions PointerEvent PopStateEvent ProcessingInstruction ProgressEvent PromiseRejectionEvent Range ReadableStream ReadableStreamDefaultReader ReportingObserver Request ResizeObserver ResizeObserverEntry Response SVGCircleElement SVGElement SVGEllipseElement SVGGElement SVGGeometryElement SVGGraphicsElement SVGImageElement SVGLineElement SVGPathElement SVGPolygonElement SVGPolylineElement SVGRectElement SVGSVGElement SVGTextElement SVGUseElement Screen ScreenOrientation SecurityPolicyViolationEvent Selection ServiceWorker ServiceWorkerContainer ServiceWorkerRegistration ShadowRoot SharedWorker StaticRange Storage StorageEvent StyleSheet StyleSheetList SubmitEvent Text TextDecoder TextDecoderStream TextEncoder TextEncoderStream TextMetrics TextTrack TextTrackCue TextTrackList TimeRanges ToggleEvent Touch TouchEvent TouchList TrackEvent TransformStream TransitionEvent TreeWalker UIEvent URL URLPattern URLSearchParams VTTCue ValidityState WebGL2RenderingContext WebGLRenderingContext WebSocket WheelEvent Worker WritableStream XMLDocument XMLHttpRequest XMLHttpRequestEventTarget XMLHttpRequestUpload XMLSerializer. Event handler properties: the names listed in `js/no-dom0-handler`.","The `globals` option adds names to the known set (exact match, no patterns). An array given in the configuration replaces the default list.","Assigning to an undeclared name (`foo = 1`) is reported once for that occurrence."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconsole.log(window.name);\n",
    "valid": true,
    "count": 0,
    "note": "Browser standard globals are known."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst o = new ResizeObserver(() => {});\n",
    "valid": true,
    "count": 0,
    "note": "Interfaces are known."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nfoo();\n",
    "valid": false,
    "count": 1,
    "note": "Undeclared call."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nfoo = 1;\n",
    "valid": false,
    "count": 1,
    "note": "Assignment to an undeclared variable."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nfoo();\nfoo();\n",
    "valid": false,
    "count": 2,
    "note": "Each occurrence counts."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nif (typeof Foo !== \"undefined\") { Foo.run(); }\n",
    "valid": false,
    "count": 2,
    "note": "`typeof Foo` and `Foo.run()` are both references."
  },
  {
    "level": "standard",
    "options": {
      "globals": [
        "foo"
      ]
    },
    "file": "app.js",
    "input": "\"use strict\";\nfoo();\n",
    "valid": true,
    "count": 0,
    "note": "The name is declared as a known global by the option."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(foo) { return foo; }\n",
    "valid": true,
    "count": 0,
    "note": "A parameter declares the name."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "{ function f() {} }\nf();\n",
    "valid": true,
    "count": 0,
    "note": "Sloppy code: the block function is also declared in the enclosing scope."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\n{ function f() {} }\nf();\n",
    "valid": false,
    "count": 1,
    "note": "Strict code: the block function stays in its block."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst o = { a: 1 };\nconsole.log(o.b);\n",
    "valid": true,
    "count": 0,
    "note": "Property names are not references."
  },
  {
    "level": "relaxed",
    "file": "app.js",
    "input": "\"use strict\";\nbar();\n",
    "valid": false,
    "count": 1,
    "note": "Same at relaxed."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\nbar();\n",
    "valid": false,
    "count": 1,
    "note": "Same at strict."
  }
]
```

## js/no-unload

- Axis: js
- Stop class: C
- Check stage: source

Registering an `unload` event handler (it breaks the back/forward cache).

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

- **targets**: (1) Calls of a member named `addEventListener` (any receiver) or of an unshadowed global `addEventListener` whose first argument is a static string equal to `unload`. (2) Assignment targets that are `onunload` (member with the static name `onunload` on any receiver, or an unshadowed global identifier `onunload`).
- **counting**: One diagnostic per registration.
- **normalization**: The event name is compared exactly and case-sensitively: `beforeunload` and `pagehide` are not `unload`.
- **boundary**: Not applicable.
- **anchor**: For (1) the first argument literal; for (2) the assignment target. Positions are 1-based lines and columns; a column counts Unicode code points from the start of the line (the UTF-16 column that acorn reports is converted); line terminators are CRLF and LF only (a lone CR, U+2028 and U+2029 do not start a new line, although acorn counts them). A diagnostic starts at the start of the anchor node and ends at the end of that node.
- **notes**: ["An unshadowed global NAME is an `Identifier` NAME that resolves to no binding declared in the file (scope analysis as defined in `js/no-undef`), or a `MemberExpression` with the static member name NAME whose object is an unshadowed global `window`, `self` or `globalThis` identifier (`window.NAME`, `self.NAME`, `globalThis.NAME`). Aliases (`const w = window; w.NAME`), computed keys that are not static and string concatenation are not followed.","A static string is a string `Literal` or a `TemplateLiteral` without expressions (its value is the cooked string). A static member name is the name of a `MemberExpression` property: the identifier of a non-computed access, or the value of a computed access whose key is a static string. A `ChainExpression` (optional chaining) is transparent: `a?.b` is analysed as `a.b`. Private names (`#x`) never match.","An assignment target is the left-hand side of an `AssignmentExpression` (any operator, including logical assignment), every target nested in an `ArrayPattern`, `ObjectPattern`, `RestElement` or `AssignmentPattern` of a destructuring assignment, and the left-hand side of a `for...in` or `for...of` that is not a declaration. Operands of `UpdateExpression` are not assignment targets.","`removeEventListener(\"unload\", ...)` is not a registration and is not reported. A non-static event name is not detected."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nwindow.addEventListener(\"unload\", f);\naddEventListener(`unload`, f);\n",
    "valid": false,
    "count": 2,
    "note": "Two registrations."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nwindow.onunload = f;\n",
    "valid": false,
    "count": 1,
    "note": "The handler property."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nwindow.addEventListener(\"beforeunload\", f);\nwindow.addEventListener(\"pagehide\", f);\nwindow.removeEventListener(\"unload\", f);\n",
    "valid": true,
    "count": 0,
    "note": "Other events and removal."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\nel.addEventListener(\"unload\", f);\n",
    "valid": false,
    "count": 1,
    "note": "Same at strict."
  }
]
```

## js/no-unreachable

- Axis: js
- Stop class: C
- Check stage: source

Code that can never run, for example statements after `return`, `throw`, `break` or `continue`.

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

- **targets**: Statement lists: `Program.body`, `BlockStatement.body`, `StaticBlock.body`, function bodies and `SwitchCase.consequent`.
- **counting**: One diagnostic per statement list that contains unreachable statements (not one per statement). In each list, find the first statement that terminates (below); every later statement of the same list is unreachable, except the exempt ones. The diagnostic covers from the first non-exempt unreachable statement to the end of the last non-exempt unreachable statement of that list. Nested lists inside unreachable statements are not analysed separately.
- **normalization**: Not applicable.
- **boundary**: Not applicable.
- **anchor**: The first non-exempt unreachable statement (the diagnostic range ends at the last non-exempt unreachable statement of the list). Positions are 1-based lines and columns; a column counts Unicode code points from the start of the line (the UTF-16 column that acorn reports is converted); line terminators are CRLF and LF only (a lone CR, U+2028 and U+2029 do not start a new line, although acorn counts them). A diagnostic starts at the start of the anchor node and ends at the end of that node.
- **notes**: ["A statement terminates when: it is `return`, `throw`, `break` or `continue`; it is a block in which some statement terminates; it is an `if` with an `else` where both branches terminate; it is a `try` whose `finally` block terminates, or whose `try` block terminates and whose `catch` block (if present) terminates. Every other statement (loops, `switch`, labeled statements, expression statements) does not terminate; there is no analysis of infinite loops or of `process.exit`-like calls.","Exempt (hoisted, never reported): function declarations, and `var` declarations in which no declarator has an initializer. A `var` with an initializer, `let`, `const`, `class` and expression statements are reported.","Dead branches of constant conditions (`if (false) {...}`) are reported by `js/no-constant-condition`, not here."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f() {\n  return 1;\n  g();\n}\n",
    "valid": false,
    "count": 1,
    "note": "A statement after return."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f() {\n  return 1;\n  g();\n  h();\n}\n",
    "valid": false,
    "count": 1,
    "note": "One diagnostic per list, covering both statements."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f() {\n  return 1;\n  function g() {}\n  var x;\n}\n",
    "valid": true,
    "count": 0,
    "note": "Hoisted declarations are exempt."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f() {\n  return 1;\n  var x = 1;\n}\n",
    "valid": false,
    "count": 1,
    "note": "A var with an initializer is reported."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(a) {\n  if (a) { return 1; } else { return 2; }\n  g();\n}\n",
    "valid": false,
    "count": 1,
    "note": "Both branches terminate."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f(a) {\n  if (a) { return 1; }\n  g();\n}\n",
    "valid": true,
    "count": 0,
    "note": "No else, so the following statement is reachable."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nfor (;;) {\n  if (a) { break; }\n  continue;\n  g();\n}\n",
    "valid": false,
    "count": 1,
    "note": "After continue."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f() {\n  try { return 1; } finally { g(); }\n  h();\n}\n",
    "valid": false,
    "count": 1,
    "note": "The try block returns and there is no catch block, so the code after the statement is unreachable even though the finally block runs."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f() {\n  try { g(); } catch (e) { return 1; }\n  h();\n}\n",
    "valid": true,
    "count": 0,
    "note": "The try block can complete normally."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f() {\n  throw new Error(\"x\");\n  g();\n}\n",
    "valid": false,
    "count": 1,
    "note": "After throw."
  },
  {
    "level": "relaxed",
    "file": "app.js",
    "input": "\"use strict\";\nfunction f() {\n  return;\n  g();\n}\n",
    "valid": false,
    "count": 1,
    "note": "Same at relaxed."
  }
]
```

## js/no-unused-vars

- Axis: js
- Stop class: C
- Check stage: source

A variable, function or parameter that is never used (names starting with `_` are exempt).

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

- **targets**: Bindings declared by `var`, `let`, `const` (every name in destructuring patterns, including rest names), function declarations, class declarations, function and arrow parameters (every parameter, no 'after-used' exemption), and `catch` parameters.
- **counting**: One diagnostic per unused variable. A name declared more than once in one scope (`var a; var a;`) is one variable and is unused only if none of its references is a use.
- **normalization**: A binding whose name starts with `_` is exempt.
- **boundary**: Not applicable.
- **anchor**: The binding `Identifier` of the declaration; for a variable declared more than once in one scope, the `Identifier` of its first declaration. Positions are 1-based lines and columns; a column counts Unicode code points from the start of the line (the UTF-16 column that acorn reports is converted); line terminators are CRLF and LF only (a lone CR, U+2028 and U+2029 do not start a new line, although acorn counts them). A diagnostic starts at the start of the anchor node and ends at the end of that node.
- **actual**: The unused name.
- **notes**: ["A use is a read of the binding. Not uses: the declaration itself; the target of a plain assignment (`x = 1`, including destructuring targets); an update (`x++`, `x += 1`) or compound assignment whose value is discarded (its parent is an `ExpressionStatement`, or it is the `init` or `update` of a `for` statement); a reference to a function or class from inside its own body (recursion). Everything else, including `typeof x`, is a use.","Exempt bindings: names starting with `_`; bindings of the Program (global) scope, because classic scripts share them with other files (they are governed by `js/no-global-pollution`), including `var` declared in a top-level block; names of function and class expressions; named function expression names.","Parameters of every function kind (including methods, setters, arrow functions and callbacks) are checked; a parameter used only by a default value of a later parameter is used.","`catch (e) {}` with an unused `e` is a violation; use `catch (_e)` or an optional catch binding."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\n(function () {\n  const a = 1;\n})();\n",
    "valid": false,
    "count": 1,
    "note": "An unused constant."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\n(function () {\n  const a = 1;\n  return a;\n})();\n",
    "valid": true,
    "count": 0,
    "note": "Used."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\n(function (a, b) {\n  return b;\n})();\n",
    "valid": false,
    "count": 1,
    "note": "An unused parameter before a used one is still reported."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\n(function (_a, b) {\n  return b;\n})();\n",
    "valid": true,
    "count": 0,
    "note": "An underscore prefix is exempt."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\n(function () {\n  try { f(); } catch (e) {}\n})();\n",
    "valid": false,
    "count": 1,
    "note": "An unused catch binding."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\nvar a = 1;\nfunction f() {}\n",
    "valid": true,
    "count": 0,
    "note": "Global-scope bindings are exempt."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\n(function () {\n  function f() { f(); }\n})();\n",
    "valid": false,
    "count": 1,
    "note": "A recursive call is not a use."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\n(function () {\n  let n = 0;\n  n++;\n  n += 2;\n})();\n",
    "valid": false,
    "count": 1,
    "note": "Updates with a discarded value are not uses."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\n(function () {\n  let n = 0;\n  return n++;\n})();\n",
    "valid": true,
    "count": 0,
    "note": "The value of n++ is used."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\n(function () {\n  let n;\n  n = 1;\n})();\n",
    "valid": false,
    "count": 1,
    "note": "A plain assignment is not a use."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\n(function () {\n  const { a, ...rest } = o;\n  return a;\n})();\n",
    "valid": false,
    "count": 1,
    "note": "An unused rest name."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\n{\n  let a = 1;\n}\n",
    "valid": false,
    "count": 1,
    "note": "A top-level block is not the global scope for let."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\n(function () {\n  var a;\n  var a;\n})();\n",
    "valid": false,
    "count": 1,
    "note": "Two declarations of the same unused variable are one diagnostic, anchored at the first `a` (line 3)."
  }
]
```

## js/page-allow-valid

- Axis: js
- Stop class: L
- Check stage: site

Every entry of `pageJs` must name an existing page that has a same-named `.js` file, and no entry may be listed twice.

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

- **targets**: Each element of the `pageJs` array of the configuration.
- **counting**: One diagnostic per offending entry, in array order. An entry gets at most one diagnostic; the first matching condition wins: (1) the exact same string already appeared earlier in the array (duplicate); (2) no file exists at that srcDir-relative path; (3) the file exists but is not an ordinary page (it is a layout, a part, an error page, or a file in a parts directory); (4) the page exists but the same-directory `X.js` for `X.html` does not exist as a file.
- **normalization**: Entries are compared as exact strings (no case folding, no path normalisation); the form of each entry (srcDir-relative, ends in `.html`, no glob) is validated before this rule runs.
- **boundary**: Not applicable.
- **anchor**: The diagnostic has no source location because it concerns a configuration value. For a duplicate, `locations` is not used; the entry is identified by `actual`.
- **actual**: The offending `pageJs` entry, as written.
- **notes**: ["A duplicate is reported at the second and every later occurrence; the first occurrence is judged on its own by conditions (2) to (4).","This is a violation of the rule (exit code 1), not a configuration error.","Which `.js` files are allowed at all is decided by `js/entry-policy`."]

### Examples

```json
[
  {
    "level": "standard",
    "config": {
      "pageJs": [
        "guide.html"
      ]
    },
    "file": "guide.html",
    "input": "<title>Guide</title>\n<h1>Guide</h1>\n<p><a href=\"/about/\">About</a></p>\n",
    "files": {
      "guide.js": "\"use strict\";\n"
    },
    "valid": true,
    "count": 0,
    "note": "An existing page with a same-named script is valid."
  },
  {
    "level": "standard",
    "config": {
      "pageJs": [
        "missing.html"
      ]
    },
    "file": "guide.html",
    "input": "<title>Guide</title>\n<h1>Guide</h1>\n<p><a href=\"/about/\">About</a></p>\n",
    "valid": false,
    "count": 1,
    "note": "No such file."
  },
  {
    "level": "standard",
    "config": {
      "pageJs": [
        "guide.html"
      ]
    },
    "file": "guide.html",
    "input": "<title>Guide</title>\n<h1>Guide</h1>\n<p><a href=\"/about/\">About</a></p>\n",
    "valid": false,
    "count": 1,
    "note": "The page exists but guide.js does not."
  },
  {
    "level": "standard",
    "config": {
      "pageJs": [
        "guide.html",
        "guide.html"
      ]
    },
    "file": "guide.html",
    "input": "<title>Guide</title>\n<h1>Guide</h1>\n<p><a href=\"/about/\">About</a></p>\n",
    "files": {
      "guide.js": "\"use strict\";\n"
    },
    "valid": false,
    "count": 1,
    "note": "The second identical entry is the duplicate; the first one is valid."
  },
  {
    "level": "standard",
    "config": {
      "pageJs": [
        "layout.html"
      ]
    },
    "file": "layout.html",
    "input": "<!doctype html>\n<html lang=\"en\">\n<head>\n<title>%s | Example</title>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n</head>\n<body>\n<a href=\"#main\">Skip to main content</a>\n<main id=\"main\">\n<kumito-slot></kumito-slot>\n</main>\n</body>\n</html>\n",
    "files": {
      "layout.js": "\"use strict\";\n"
    },
    "valid": false,
    "count": 1,
    "note": "A layout is not a page, even with a same-named script."
  },
  {
    "level": "standard",
    "config": {
      "pageJs": [
        "404.html"
      ]
    },
    "file": "404.html",
    "input": "<title>Not found</title>\n<h1>Not found</h1>\n<p><a href=\"/\">Home</a></p>\n",
    "files": {
      "404.js": "\"use strict\";\n"
    },
    "valid": false,
    "count": 1,
    "note": "An error page is not a page for this rule, even with a same-named script."
  }
]
```

## js/strict-mode

- Axis: js
- Stop class: C
- Check stage: source

The first statement of the file must be the `"use strict"` directive.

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

- **targets**: The first statement of `Program.body`.
- **counting**: At most one diagnostic per file.
- **normalization**: The directive is compared by its raw text: exactly `use strict` between matching single or double quotes, with no escape sequences and no parentheses. Comments, blank lines and a hashbang line before the statement are allowed.
- **boundary**: Not applicable.
- **anchor**: The first statement of the file (its start and end); for a file with no statements, `{ file, start 1:1, end 1:1 }`. Positions are 1-based lines and columns; a column counts Unicode code points from the start of the line (the UTF-16 column that acorn reports is converted); line terminators are CRLF and LF only (a lone CR, U+2028 and U+2029 do not start a new line, although acorn counts them). A diagnostic starts at the start of the anchor node and ends at the end of that node.
- **notes**: ["The directive must be the very first statement. A file whose first statement is another directive (`\"use asm\"`) or any other statement fails even if `\"use strict\"` follows in the directive prologue.","`(\"use strict\");`, a template literal, `'use\\x20strict'` and a `\"use strict\"` placed inside a function do not satisfy the rule.","An empty file, or a file with only comments, is a violation.","The language-level strictness used by other rules (`js/no-global-pollution`, `js/no-undef`) follows ECMAScript: code is strict when the directive prologue of the Program contains `\"use strict\"` at any position."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst a = 1;\n",
    "valid": true,
    "count": 0,
    "note": "Directive first."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "// header\n'use strict';\nconst a = 1;\n",
    "valid": true,
    "count": 0,
    "note": "Single quotes and a leading comment are fine."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "const a = 1;\n",
    "valid": false,
    "count": 1,
    "note": "Missing."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use asm\";\n\"use strict\";\n",
    "valid": false,
    "count": 1,
    "note": "Not the first statement even though it is in the prologue."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "(\"use strict\");\nconst a = 1;\n",
    "valid": false,
    "count": 1,
    "note": "Parenthesised string is not a directive."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "(function () {\n  \"use strict\";\n})();\n",
    "valid": false,
    "count": 1,
    "note": "A function-level directive does not count."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "",
    "valid": false,
    "count": 1,
    "note": "An empty file."
  },
  {
    "level": "strict",
    "file": "app.js",
    "input": "\"use strict\";\nconst a = 1;\n",
    "valid": true,
    "count": 0,
    "note": "Same at strict."
  }
]
```

## js/syntax

- Axis: js
- Stop class: L
- Check stage: source

The file cannot be parsed as a classic script of the latest ECMAScript version (a file whose only problem is an `import` or `export` statement is reported by `js/no-import` instead).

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

- **targets**: Every `.js` file under srcDir, whether or not `js/entry-policy` allows it.
- **counting**: At most one diagnostic per file: parsing stops at the first error.
- **normalization**: The text is the UTF-8 decoded file; line endings are not changed.
- **boundary**: Not applicable.
- **anchor**: The position of the parse error reported by the parser (its `loc`; the start and the end are the same point). Positions are 1-based lines and columns; a column counts Unicode code points from the start of the line (the UTF-16 column that acorn reports is converted); line terminators are CRLF and LF only (a lone CR, U+2028 and U+2029 do not start a new line, although acorn counts them). A diagnostic starts at the start of the anchor node and ends at the end of that node.
- **notes**: ["Parsing uses the pinned acorn with `ecmaVersion: \"latest\"`, `sourceType: \"script\"`, `locations: true`; every other option is left at its default (so early errors such as duplicate `let` declarations, `return` outside a function and `await` outside an async function are syntax errors).","Two-stage analysis. Stage 1 parses as a classic script; on success the file is analysed by the other rules. On failure with error E1, stage 2 parses the same text as a module (`sourceType: \"module\"`, `ecmaVersion: \"latest\"`).","If stage 2 succeeds and the module tree contains at least one `ImportDeclaration`, `ExportNamedDeclaration`, `ExportDefaultDeclaration` or `ExportAllDeclaration`, there is no `js/syntax` diagnostic: the file is reported by `js/no-import` only (see that rule) and no other rule is applied.","If stage 2 succeeds but the tree contains none of those (for example top-level `await` or `import.meta`), the diagnostic is E1.","If stage 2 fails with error E2, the diagnostic is E2 when E1 points at the keyword `import` or `export` (the source text at E1's offset starts with that word followed by neither `(` nor `.`), because the module error is the real one; otherwise it is E1.","When this rule reports, no other `js/*` rule is applied to the file (including `js/max-bytes`); `js/entry-policy` and `js/page-allow-valid` are unaffected.","A file that is not valid UTF-8 is not parsed; the file-structure rule reports it.","No reference (URL, asset) is collected from a file that this rule reports."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst a = 1;\n",
    "valid": true,
    "count": 0,
    "note": "Valid script."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst = ;\n",
    "valid": false,
    "count": 1,
    "note": "Ordinary syntax error at line 2."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "let x = 1;\nlet x = 2;\n",
    "valid": false,
    "count": 1,
    "note": "Redeclaration is an early error."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "function f() {}\nreturn 1;\n",
    "valid": false,
    "count": 1,
    "note": "`return` at the top level is an error in a script."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "await Promise.resolve();\n",
    "valid": false,
    "count": 1,
    "note": "Top-level await parses as a module but there is no import or export, so the classic error is reported."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "import a from \"./a.js\";\n",
    "valid": true,
    "count": 0,
    "note": "Not a js/syntax violation: the module parse succeeds and js/no-import reports it."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "import a from \"./a.js\";\nlet = ;\n",
    "valid": false,
    "count": 1,
    "note": "Both parses fail; the classic error points at `import`, so the module error at line 2 is reported."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "const a = 1;\nexport { a };\n",
    "valid": true,
    "count": 0,
    "note": "Valid as a module with an export; reported by js/no-import, not here."
  },
  {
    "level": "standard",
    "file": "app.js",
    "input": "\"use strict\";\nconst s = \"😀\" +;\n",
    "valid": false,
    "count": 1,
    "note": "The parse error is at the `;` on line 2, column 16: the column counts the emoji (U+1F600) as one code point, whereas acorn reports UTF-16 column 17."
  }
]
```

## js/url-resource

- Axis: js
- Stop class: L
- Check stage: site

A string literal (or a template literal without expressions) that starts with `/` must point at an existing file or page of the site, and no such literal may be a `javascript:` URL.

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

- **targets**: Every string `Literal` and every `TemplateLiteral` without expressions in the file (a template literal without expressions is treated exactly like a string literal, using its cooked value), except: the key of a non-computed property or class member, a directive (`"use strict"`), and the source string of an import or export declaration. A `TemplateLiteral` with at least one expression is never checked for the `/` condition.
- **counting**: One diagnostic per literal. Two independent checks apply to a literal, and a literal can fail only one of them (a `javascript:` literal does not start with `/`). (1) Existence: the literal value starts with `/` and does not start with `//`. (2) Scheme: the value, after removing every U+0009, U+000A and U+000D anywhere in it and removing the leading characters U+0000 to U+0020, starts with `javascript:` compared ASCII case-insensitively (the same normalisation as `html/no-javascript-url`). For a `TemplateLiteral` with expressions only check (2) is applied, to the cooked text of its first quasi (the text before the first `${`).
- **normalization**: For check (1): split the value at the first `?` or `#`; the part before it is the path. The path is percent-decoded as UTF-8 (a malformed sequence means the file cannot exist). Letters are compared exactly (case-sensitive) on every platform.
- **boundary**: Not applicable.
- **anchor**: The literal node. Positions are 1-based lines and columns; a column counts Unicode code points from the start of the line (the UTF-16 column that acorn reports is converted); line terminators are CRLF and LF only (a lone CR, U+2028 and U+2029 do not start a new line, although acorn counts them). A diagnostic starts at the start of the anchor node and ends at the end of that node.
- **actual**: The literal's string value (full value, including any `?` and `#` part) for check (1) and check (2).
- **notes**: ["A static string is a string `Literal` or a `TemplateLiteral` without expressions (its value is the cooked string). A static member name is the name of a `MemberExpression` property: the identifier of a non-computed access, or the value of a computed access whose key is a static string. A `ChainExpression` (optional chaining) is transparent: `a?.b` is analysed as `a.b`. Private names (`#x`) never match.","The path exists when it equals one of: the site path of an asset (the srcDir-relative path with group directories removed, e.g. `/img/logo.png`); the site path of a source `.css` or `.js` file (same rule); the URL of a page (always ends in `/`, group directories removed, the root page is `/`); a redirect source URL listed in the configuration. Every other path does not exist, including a page URL without the trailing `/` (`/guide`), a path to a source `.html` file, a layout or a part, and any path containing a `.`, `..` or empty segment (`/a//b`, `/a/../b`).","The literal `\"/\"` is an ordinary candidate: it exists when the site has a root page.","Only static values are inspected: concatenations (`\"/img/\" + name`), template literals with expressions, and values held in variables are not followed. The query and fragment are never checked.","A value starting with `//` is a scheme-relative external URL and is not checked here; `https:` and `data:` values are not checked here either.","Literals that this rule confirms as existing site paths are the ones the build later rewrites with basePath; this rule only decides existence.","`vbscript:` is not checked by this rule.","Prose containing the word is not a violation: `\"about javascript: tips\"` does not start with the scheme."]

### Examples

```json
[
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "app.js"
      ]
    },
    "file": "app.js",
    "input": "\"use strict\";\nconst a = \"/img/logo.png\";\n",
    "files": {
      "img/logo.png": "PNG"
    },
    "valid": true,
    "count": 0,
    "note": "An existing asset."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "app.js"
      ]
    },
    "file": "app.js",
    "input": "\"use strict\";\nconst a = \"/img/none.png\";\n",
    "valid": false,
    "count": 1,
    "note": "A missing file."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "app.js"
      ]
    },
    "file": "app.js",
    "input": "\"use strict\";\nconst a = \"/guide/\";\n",
    "valid": true,
    "count": 0,
    "note": "A page URL with the trailing slash (`guide.html` is in the base)."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "app.js"
      ]
    },
    "file": "app.js",
    "input": "\"use strict\";\nconst a = \"/guide\";\n",
    "valid": false,
    "count": 1,
    "note": "A page URL without the trailing slash does not exist."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "app.js"
      ]
    },
    "file": "app.js",
    "input": "\"use strict\";\nconst parts = s.split(\"/\");\n",
    "valid": true,
    "count": 0,
    "note": "\"/\" exists when a root page exists (`index.html` is in the base)."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "app.js"
      ]
    },
    "file": "app.js",
    "input": "\"use strict\";\nconst parts = s.split(\"/\");\n",
    "files": {
      "index.html": null
    },
    "valid": false,
    "count": 1,
    "note": "\"/\" is a violation when there is no root page (`index.html` is removed from the base)."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "app.js"
      ]
    },
    "file": "app.js",
    "input": "\"use strict\";\nconst a = \"/img/logo.png?v=2#top\";\n",
    "files": {
      "img/logo.png": "PNG"
    },
    "valid": true,
    "count": 0,
    "note": "Query and fragment are ignored."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "app.js"
      ]
    },
    "file": "app.js",
    "input": "\"use strict\";\nconst a = \"/img/logo%2Epng\";\n",
    "files": {
      "img/logo.png": "PNG"
    },
    "valid": true,
    "count": 0,
    "note": "The path is percent-decoded before the lookup."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "app.js"
      ]
    },
    "file": "app.js",
    "input": "\"use strict\";\nconst a = \"/img/../img/logo.png\";\n",
    "files": {
      "img/logo.png": "PNG"
    },
    "valid": false,
    "count": 1,
    "note": "A `..` segment never exists."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "app.js"
      ]
    },
    "file": "app.js",
    "input": "\"use strict\";\nconst a = \"//cdn.example.com/x.js\";\n",
    "valid": true,
    "count": 0,
    "note": "A scheme-relative URL is external and not checked here."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "app.js"
      ]
    },
    "file": "app.js",
    "input": "\"use strict\";\nconst a = `/missing.png`;\n",
    "valid": false,
    "count": 1,
    "note": "A template literal without expressions is checked."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "app.js"
      ]
    },
    "file": "app.js",
    "input": "\"use strict\";\nconst a = `/img/${n}.png`;\n",
    "valid": true,
    "count": 0,
    "note": "A template literal with an expression is not checked."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "app.js"
      ]
    },
    "file": "app.js",
    "input": "\"use strict\";\nconst o = { \"/x\": 1 };\n",
    "valid": true,
    "count": 0,
    "note": "A property key is not a URL reference."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "app.js"
      ]
    },
    "file": "app.js",
    "input": "\"use strict\";\nconst a = \"javascript:void(0)\";\n",
    "valid": false,
    "count": 1,
    "note": "A javascript: URL."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "app.js"
      ]
    },
    "file": "app.js",
    "input": "\"use strict\";\nconst a = \" \\tJavaScript:alert(1)\";\n",
    "valid": false,
    "count": 1,
    "note": "Leading space and any letter case are normalised before the scheme test."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "app.js"
      ]
    },
    "file": "app.js",
    "input": "\"use strict\";\nconst a = \"about javascript: tips\";\n",
    "valid": true,
    "count": 0,
    "note": "Not a URL that starts with the scheme."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "app.js"
      ]
    },
    "file": "app.js",
    "input": "\"use strict\";\nconst a = `javascript:${code}`;\n",
    "valid": false,
    "count": 1,
    "note": "A template literal with expressions is still tested for the scheme, on its first quasi."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "app.js"
      ]
    },
    "file": "app.js",
    "input": "\"use strict\";\nconst a = `JAVASCRIPT:void(0)`;\n",
    "valid": false,
    "count": 1,
    "note": "A template literal without expressions is the same as a string literal; the scheme test ignores letter case."
  }
]
```
