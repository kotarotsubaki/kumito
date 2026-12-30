# other rules

## core/approval-orphan

- Axis: core
- Stop class: L
- Check stage: site

An approval in the configuration matches no valid disable comment.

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

- **targets**: Every entry of the "approvals" array of the configuration, checked against every valid disable comment (as defined by core/disable-comment) in every recognized source .html, .css and .js file.
- **counting**: One diagnostic per orphaned approval entry, in the order of the array. An approval matches a comment when file, rule, reason and hash are all equal to the comment values listed below. A valid comment that lists several rule IDs can match one approval per rule ID. Several identical (comment, target line) pairs in one file are all matched by a single approval. A matching approval is not orphaned even when the target line has no violation, and even when the listed rule is switched off; site/disable-unused reports the unused comment instead. Invalid comments match nothing.
- **normalization**: file is the path of the source file relative to the project root, with "/" separators, compared literally (case-sensitive, no symlink resolution), for example "src/index.html". rule is the rule ID. reason is compared with the comment reason after trimming whitespace (code point equality, no Unicode normalization). hash is "sha256:" followed by 64 lowercase hex digits, the SHA-256 of the UTF-8 bytes of: the comment text from its opening delimiter to its closing delimiter inclusive, then one LF, then the target line without its line terminator.
- **boundary**: A single changed character in the comment, its reason or the target line (or a different file or rule) makes the approval orphaned. Lines of the hashed text are not otherwise normalized: indentation and trailing spaces of the target line count.
- **anchor**: None. The diagnostic has no location (it is tied to the configuration, not to a file); the message contains the approval entry.
- **notes**: ["An approval whose rule is not a stop-class C rule of this catalog, or that has an empty reason or a malformed hash or file path, is a configuration error (exit code 2) and never reaches this rule.","A comment that has no matching approval is reported as a pending-approval diagnostic of the suppressed rule; it is not reported by this rule."]

### Examples

```json
[
  {
    "level": "standard",
    "config": {
      "approvals": [
        {
          "file": "src/index.html",
          "rule": "html/no-empty-href",
          "reason": "legacy anchor kept for print",
          "hash": "sha256:7c5948b4334ab8d9eb660b79667e8eed6f2ab73024294d47d815022d816d5ee5"
        }
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy anchor kept for print -->\n<a href=\"#\">Top</a>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: the approval matches the comment (file, rule, reason and hash). The hash is SHA-256 of the comment text, a line feed and the target line."
  },
  {
    "level": "standard",
    "config": {
      "approvals": [
        {
          "file": "src/index.html",
          "rule": "html/no-empty-href",
          "reason": "legacy anchor kept for print",
          "hash": "sha256:7c5948b4334ab8d9eb660b79667e8eed6f2ab73024294d47d815022d816d5ee5"
        }
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy anchor kept for print -->\r\n<a href=\"#\">Top</a>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: CRLF line endings give the same hash because line terminators are not part of the hashed text."
  },
  {
    "level": "standard",
    "config": {
      "approvals": [
        {
          "file": "src/index.html",
          "rule": "html/no-empty-href",
          "reason": "legacy anchor kept for print",
          "hash": "sha256:7c5948b4334ab8d9eb660b79667e8eed6f2ab73024294d47d815022d816d5ee5"
        }
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: no disable comment exists for the approval."
  },
  {
    "level": "standard",
    "config": {
      "approvals": [
        {
          "file": "src/index.html",
          "rule": "html/no-empty-href",
          "reason": "legacy anchor kept for print",
          "hash": "sha256:7c5948b4334ab8d9eb660b79667e8eed6f2ab73024294d47d815022d816d5ee5"
        }
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- changed reason text here -->\n<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: the reason of the comment was changed after approval, so the approval no longer matches."
  },
  {
    "level": "standard",
    "config": {
      "approvals": [
        {
          "file": "src/index.html",
          "rule": "html/no-empty-href",
          "reason": "legacy anchor kept for print",
          "hash": "sha256:7c5948b4334ab8d9eb660b79667e8eed6f2ab73024294d47d815022d816d5ee5"
        }
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy anchor kept for print -->\n<a href=\"#\" class=\"top\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: the target line was edited after approval, so the hash differs."
  },
  {
    "level": "standard",
    "config": {
      "approvals": [
        {
          "file": "src/index.html",
          "rule": "html/no-empty-href",
          "reason": "legacy anchor kept for print",
          "hash": "sha256:4a1faac75685fe7ad108c9188d4d471c180932c6ff75082e7900b0d5584cf668"
        }
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy anchor kept for print -->\n<p>No violation here</p>\n",
    "valid": true,
    "count": 0,
    "note": "Valid for this rule: an approval that matches a valid comment is never orphaned, even when the target line has no violation (site/disable-unused reports that case)."
  },
  {
    "level": "standard",
    "config": {
      "approvals": [
        {
          "file": "src/index.html",
          "rule": "html/no-empty-href",
          "reason": "legacy markup kept for print",
          "hash": "sha256:dea84aa6c07d9e3d4b60f3a303077320669f37c60b68d7c4bf40e8710b2a0271"
        },
        {
          "file": "src/index.html",
          "rule": "html/button-type",
          "reason": "legacy markup kept for print",
          "hash": "sha256:dea84aa6c07d9e3d4b60f3a303077320669f37c60b68d7c4bf40e8710b2a0271"
        }
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href,html/button-type -- legacy markup kept for print -->\n<a href=\"#\">Top</a><button>Go</button>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: one comment with two rule IDs is covered by one approval per rule."
  },
  {
    "level": "standard",
    "config": {
      "approvals": [
        {
          "file": "src/index.html",
          "rule": "html/no-empty-href",
          "reason": "legacy markup kept for print",
          "hash": "sha256:dea84aa6c07d9e3d4b60f3a303077320669f37c60b68d7c4bf40e8710b2a0271"
        },
        {
          "file": "src/index.html",
          "rule": "html/button-type",
          "reason": "legacy markup kept for print",
          "hash": "sha256:dea84aa6c07d9e3d4b60f3a303077320669f37c60b68d7c4bf40e8710b2a0271"
        },
        {
          "file": "src/index.html",
          "rule": "html/img-dimensions",
          "reason": "legacy markup kept for print",
          "hash": "sha256:dea84aa6c07d9e3d4b60f3a303077320669f37c60b68d7c4bf40e8710b2a0271"
        }
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href,html/button-type -- legacy markup kept for print -->\n<a href=\"#\">Top</a><button>Go</button>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: the approval names a rule that is not listed in the comment."
  },
  {
    "level": "standard",
    "config": {
      "approvals": [
        {
          "file": "src/index.html",
          "rule": "html/no-empty-href",
          "reason": "legacy anchor kept for print",
          "hash": "sha256:0f606c1fa6d566412ba846425a50ced4c6e51b4174a7974891b7234c29c9d890"
        }
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- -->\n<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: the comment is itself invalid (empty reason), so it matches nothing."
  },
  {
    "level": "standard",
    "config": {
      "approvals": [
        {
          "file": "src/index.html",
          "rule": "html/no-empty-href",
          "reason": "legacy anchor kept for print",
          "hash": "sha256:7c5948b4334ab8d9eb660b79667e8eed6f2ab73024294d47d815022d816d5ee5"
        }
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy anchor kept for print -->\n<a href=\"#\">Top</a>\n<hr>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy anchor kept for print -->\n<a href=\"#\">Top</a>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: two identical comment and target pairs in one file are both covered by one approval."
  },
  {
    "level": "standard",
    "config": {
      "approvals": [
        {
          "file": "src/about.html",
          "rule": "html/no-empty-href",
          "reason": "legacy anchor kept for print",
          "hash": "sha256:7c5948b4334ab8d9eb660b79667e8eed6f2ab73024294d47d815022d816d5ee5"
        }
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy anchor kept for print -->\n<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: the approval names a different file than the one holding the comment."
  },
  {
    "level": "standard",
    "config": {
      "approvals": [
        {
          "file": "src/index.html",
          "rule": "html/no-empty-href",
          "reason": "legacy anchor kept for print",
          "hash": "sha256:7c5948b4334ab8d9eb660b79667e8eed6f2ab73024294d47d815022d816d5ee5"
        },
        {
          "file": "src/gone.html",
          "rule": "html/no-empty-href",
          "reason": "legacy anchor kept for print",
          "hash": "sha256:7c5948b4334ab8d9eb660b79667e8eed6f2ab73024294d47d815022d816d5ee5"
        }
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy anchor kept for print -->\n<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: only the approval whose file has no matching comment is orphaned; the approval that matches the comment in src/index.html is not counted."
  },
  {
    "level": "standard",
    "config": {
      "approvals": [
        {
          "file": "src/missing.html",
          "rule": "html/no-empty-href",
          "reason": "legacy anchor kept for print",
          "hash": "sha256:7c5948b4334ab8d9eb660b79667e8eed6f2ab73024294d47d815022d816d5ee5"
        },
        {
          "file": "src/gone.html",
          "rule": "html/no-empty-href",
          "reason": "legacy anchor kept for print",
          "hash": "sha256:7c5948b4334ab8d9eb660b79667e8eed6f2ab73024294d47d815022d816d5ee5"
        }
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy anchor kept for print -->\n<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 2,
    "note": "Two orphaned approvals give two diagnostics (one per approval)."
  }
]
```

## core/disable-comment

- Axis: core
- Stop class: L
- Check stage: source

A disable comment is malformed: wrong form, no target line, an unknown rule ID, a rule that cannot be stopped by a comment, or an empty reason.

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

- **targets**: Every comment in every recognized source .html, .css and .js file in the source directory, including layouts, parts, error pages and files that nothing uses: HTML comment nodes (<!-- ... -->, parsed with parse5 with scripting disabled, so comments inside noscript and template contents are included), CSS block comments (/* ... */, wherever the tokenizer reports one, including inside declaration values), JS block comments and JS line comments (// ...). Files that fail to decode or parse (files/utf8, css/syntax, js/syntax) are not scanned. Assets are not scanned.
- **counting**: A candidate is a comment whose text, after removing the delimiters and trimming whitespace, starts with the exact (case-sensitive) string "kumito-disable". This includes "kumito-disabled", "kumito-disable-line" and a bare "kumito-disable". Comments that do not start with it are ordinary comments and are ignored. One diagnostic per candidate that is not valid, however many conditions it fails. An invalid candidate has no effect at all: it suppresses nothing, is not counted by site/disable-limit, is not checked by site/disable-reason-length and cannot match an approval.
- **normalization**: Whitespace is the set removed by ECMAScript String.prototype.trim. Physical lines are separated by CRLF or LF only (a lone CR, U+2028, U+2029 and form feed do not separate lines; a lone CR in a file is reported by files/line-ending). Columns count Unicode code points. Everything is compared case-sensitively, as written, in code points. The reason is the text after the separator with leading and trailing whitespace removed.
- **boundary**: A candidate is valid only if all of the following hold. (1) Delimiters: <!-- --> in HTML, /* */ in CSS and JS; a JS // comment is never valid. (2) The whole comment, from the opening to the closing delimiter, is on one physical line. (3) The line contains nothing but whitespace outside the comment. (4) The trimmed comment text matches ^kumito-disable-next-line[ \t]+ID(?:[ \t]*,[ \t]*ID)*[ \t]+--(?:[ \t]+(.*))?$ where ID is [a-z0-9]+(?:-[a-z0-9]+)*/[a-z0-9]+(?:-[a-z0-9]+)*. (5) The reason (the captured text, trimmed) is not empty. (6) Every ID is a rule ID of this catalog whose stop class is C, and no ID appears twice. (7) A target line exists: the first line after the comment line that contains a non-whitespace character; and that line does not itself contain a candidate comment.
- **anchor**: The start of the comment (the "<!--", "/*" or "//").
- **notes**: ["The target line is a line of the source file, not of the composed page.","The first condition that fails is named in the message; which condition is named is not part of the contract.","A disable comment suppresses the violations of the listed rules whose primary location starts on the target line of the same file; that effect and the approval it needs are defined by the other site/ and core/ rules."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy anchor kept for the print layout -->\n<a href=\"#\">Top</a>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: one known C rule, a reason, the next line holds code."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href,html/button-type -- legacy markup kept -->\n<a href=\"#\">Top</a>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: two rule IDs separated by a comma without spaces."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href , html/button-type -- legacy markup kept -->\n<a href=\"#\">Top</a>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: spaces around the comma are allowed."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy anchor kept -->\n\n   \n<a href=\"#\">Top</a>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: blank lines between the comment and its target are skipped."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito is a static site tool -->\n<!-- disable html/no-empty-href -->\n<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: an ordinary comment that does not start with kumito-disable is not a candidate."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\r\n<!-- kumito-disable-next-line html/no-empty-href -- legacy anchor kept -->\r\n<a href=\"#\">Top</a>\r\n",
    "valid": true,
    "count": 0,
    "note": "Valid: CRLF line endings."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href --  -->\n<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: the reason is empty."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href legacy anchor -->\n<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: the reason separator is missing."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href --legacy -->\n<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: the separator is not surrounded by whitespace."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-such-rule -- legacy anchor kept -->\n<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: unknown rule ID."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line HTML/no-empty-href -- legacy anchor kept -->\n<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: rule ID in upper case."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line core/slot-count -- legacy anchor kept -->\n<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: a rule that can never be stopped (stop class L)."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line site/disable-limit -- legacy anchor kept -->\n<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: a rule that can only be stopped in the configuration (stop class O)."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href, html/no-empty-href -- legacy anchor kept -->\n<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: the same rule ID twice in one comment."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy anchor kept -->\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: no line follows the comment."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy anchor kept -->\n\n\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: only blank lines follow the comment."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- first -->\n<!-- kumito-disable-next-line html/button-type -- second -->\n<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: the target line is another disable comment (stacking is not allowed; list the rule IDs in one comment). The second comment is valid."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>x</p> <!-- kumito-disable-next-line html/no-empty-href -- legacy anchor kept -->\n<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: code on the same line as the comment."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy anchor kept -->\r<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: a lone CR does not end the line, so the code after it is on the same line as the comment."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href --\n  legacy anchor kept -->\n<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: the comment spans two lines."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-line html/no-empty-href -- legacy anchor kept -->\n<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: unknown directive name (only kumito-disable-next-line exists)."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable -->\n<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: bare kumito-disable."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "site.css"
      ]
    },
    "file": "site.css",
    "input": "/* kumito-disable-next-line css/no-important -- vendor widget forces the value */\n.a { color: red !important; }\n",
    "valid": true,
    "count": 0,
    "note": "Valid in CSS. The CSS file is listed in globalCss so that it belongs to the site."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "site.css"
      ]
    },
    "file": "site.css",
    "input": "/* kumito-disable-next-line css/no-important -- */\n.a { color: red !important; }\n",
    "valid": false,
    "count": 1,
    "note": "Invalid in CSS: empty reason. The CSS file is listed in globalCss so that it belongs to the site."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "site.js"
      ]
    },
    "file": "site.js",
    "input": "/* kumito-disable-next-line js/no-console -- diagnostics for the support team */\nconsole.log(\"ready\");\n",
    "valid": true,
    "count": 0,
    "note": "Valid in JS (block comment)."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "site.js"
      ]
    },
    "file": "site.js",
    "input": "// kumito-disable-next-line js/no-console -- diagnostics for the support team\nconsole.log(\"ready\");\n",
    "valid": false,
    "count": 1,
    "note": "Invalid in JS: the line-comment form is not accepted."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "site.js"
      ]
    },
    "file": "site.js",
    "input": "var a = 1; /* kumito-disable-next-line js/no-console -- diagnostics for the support team */\nconsole.log(\"ready\");\n",
    "valid": false,
    "count": 1,
    "note": "Invalid in JS: code on the same line."
  }
]
```

## core/foreign-directive

- Axis: core
- Stop class: L
- Check stage: source

A comment starts with a suppression or instruction directive of another tool.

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

- **targets**: Every comment in every recognized source .html, .css and .js file (HTML comments, CSS block comments, JS block comments and JS line comments), whatever the kind of file, including layouts, parts and files nothing uses. Files that fail to decode or parse are not scanned.
- **counting**: One diagnostic per comment that starts with a listed directive, even if it names several tools.
- **normalization**: Take the comment text between its delimiters (for a JS line comment, the text after "//"). Remove leading whitespace (as String.prototype.trim does). For CSS and JS block comments also remove any run of "*" and whitespace characters at the start (doc-style "/** ... */"); for JS line comments also remove any run of "/" and whitespace characters at the start ("/// ..."). Then test the result against the pattern below. Matching is case-sensitive.
- **boundary**: The directive must be at the start of the stripped text and must not continue into a longer word. Pattern: ^(?:eslint-disable(?:-[a-z]+)*|stylelint-disable(?:-[a-z]+)*|prettier-ignore(?:-[a-z]+)*|@ts-ignore|@ts-nocheck|jshint|jslint|htmlhint|\[?html-validate-disable(?:-[a-z]+)*)(?![A-Za-z0-9_-]). The list is closed: names such as eslint-enable, @ts-expect-error, @ts-check and html-validate-enable are not directives for this rule. A name in the middle of a comment is not a directive.
- **anchor**: The start of the comment (the "<!--", "/*" or "//").
- **actual**: The matched directive name without a leading "[", for example "eslint-disable-next-line". The whole matched name is reported, for example "prettier-ignore-start".
- **notes**: ["The listed families are eslint-disable*, stylelint-disable*, prettier-ignore* (prettier-ignore, prettier-ignore-start, prettier-ignore-end, ...), @ts-ignore, @ts-nocheck, jshint, jslint, htmlhint and html-validate-disable*.","Kumito itself never reads these comments; the rule keeps them out of the source so that a reader is not misled into thinking a check is suppressed."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- prettier-ignore -->\n<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: prettier-ignore in an HTML comment."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- htmlhint attr-lowercase: false -->\n<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: htmlhint directive."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- [html-validate-disable-next no-inline-style] -->\n<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: html-validate directive in its bracketed form."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- html-validate-disable -->\n<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: html-validate directive without brackets (still the listed name)."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- eslint-disable-next-line no-console -->\n<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: eslint directive in an HTML comment (all comment kinds are checked in all file kinds)."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- note about jshint settings -->\n<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: the name appears in the middle of ordinary prose, not at the start of the comment."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- eslint-enable -->\n<!-- @ts-expect-error -->\n<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: an unlisted directive name (the list is closed)."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- ESLINT-DISABLE -->\n<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: upper-case spelling is not a directive of the other tool."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- eslint-disabled -->\n<!-- jshints -->\n<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: the name continues into a longer word."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- eslint-disable jshint -->\n<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: only one diagnostic per comment even when two names are present."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!--    htmlhint -->\n<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: leading whitespace is ignored."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy anchor kept for print -->\n<a href=\"#\">Top</a>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: a kumito disable comment is not a foreign directive."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- prettier-ignore-start -->\n<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: prettier-ignore-start belongs to the prettier-ignore* family."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- prettier-ignore-end -->\n<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: prettier-ignore-end belongs to the prettier-ignore* family."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- prettier-ignored -->\n<!-- prettier-ignore_x -->\n<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: the name continues into a longer word (a letter or an underscore after the family name)."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "site.css"
      ]
    },
    "file": "site.css",
    "input": "/* stylelint-disable color-no-invalid-hex */\n.a { margin: 0; }\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: stylelint-disable in CSS. The CSS file is listed in globalCss."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "site.css"
      ]
    },
    "file": "site.css",
    "input": "/* stylelint-disable-next-line */\n.a { margin: 0; }\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: stylelint-disable-next-line in CSS. The CSS file is listed in globalCss."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "site.css"
      ]
    },
    "file": "site.css",
    "input": "/** @ts-ignore */\n.a { margin: 0; }\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: leading asterisks of a doc-style comment are skipped before matching. The CSS file is listed in globalCss."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "site.css"
      ]
    },
    "file": "site.css",
    "input": "/* see stylelint-disable docs */\n.a { margin: 0; }\n",
    "valid": true,
    "count": 0,
    "note": "Valid: not at the start of the comment. The CSS file is listed in globalCss."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "site.js"
      ]
    },
    "file": "site.js",
    "input": "// eslint-disable-next-line no-console\nconsole.warn(\"x\");\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: eslint-disable-next-line as a JS line comment. The JS file is listed in globalJs."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "site.js"
      ]
    },
    "file": "site.js",
    "input": "/* eslint-disable */\nconsole.warn(\"x\");\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: eslint-disable as a JS block comment. The JS file is listed in globalJs."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "site.js"
      ]
    },
    "file": "site.js",
    "input": "/// @ts-ignore\nconsole.warn(\"x\");\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: leading slashes of a triple-slash line comment are skipped. The JS file is listed in globalJs."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "site.js"
      ]
    },
    "file": "site.js",
    "input": "// @ts-nocheck\nconsole.warn(\"x\");\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: @ts-nocheck. The JS file is listed in globalJs."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "site.js"
      ]
    },
    "file": "site.js",
    "input": "/* jshint ignore:line */\nconsole.warn(\"x\");\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: jshint directive. The JS file is listed in globalJs."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "site.js"
      ]
    },
    "file": "site.js",
    "input": "/*jslint browser: true */\nconsole.warn(\"x\");\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: jslint directive without a space after the opening delimiter. The JS file is listed in globalJs."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "site.js"
      ]
    },
    "file": "site.js",
    "input": "// prettier-ignore\nconsole.warn(\"x\");\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: prettier-ignore as a JS line comment. The JS file is listed in globalJs."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "site.js"
      ]
    },
    "file": "site.js",
    "input": "// this file is not eslint-disable friendly\nconsole.warn(\"x\");\n",
    "valid": true,
    "count": 0,
    "note": "Valid: not at the start of the comment. The JS file is listed in globalJs."
  }
]
```

## site/disable-limit

- Axis: site
- Stop class: O
- Check stage: site

The number of valid disable comments in one file or in the whole site exceeds its limit.

### Level defaults

```json
{
  "relaxed": {
    "perFile": 20,
    "perSite": 200
  },
  "standard": {
    "perFile": 5,
    "perSite": 50
  },
  "strict": {
    "perFile": 2,
    "perSite": 10
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "perFile": {
      "type": "integer",
      "minimum": 0
    },
    "perSite": {
      "type": "integer",
      "minimum": 0
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Every valid disable comment (as defined by core/disable-comment) in every recognized source .html, .css and .js file, counted in the source files, not in composed pages.
- **counting**: perFile: the count of valid comments in each source file; one diagnostic for each file whose count exceeds perFile. perSite: the sum over all source files; one diagnostic for the site if it exceeds perSite. Both are checked independently. A comment counts once however many rule IDs it lists, and whether or not it is used or approved. A part included by many pages is counted once. Invalid comments are not counted.
- **boundary**: Exactly the limit passes; one more is reported. A limit of 0 reports any valid comment.
- **anchor**: perFile: the start of the file (line 1, column 1). perSite: none; the diagnostic has no location.
- **actual**: The count, as a decimal string without a unit.
- **expected**: "<= <limit>", for example "<= 5".
- **notes**: ["Defaults: relaxed 20 per file and 200 per site, standard 5 and 50, strict 2 and 10.","Diagnostics for files come in the code point order of the file path, followed by the diagnostic for the site."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "p01.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
    "valid": true,
    "count": 0,
    "note": "relaxed: 20 comments in one file equal the per-file limit and pass."
  },
  {
    "level": "relaxed",
    "file": "p01.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
    "valid": false,
    "count": 1,
    "note": "relaxed: 21 comments in one file exceed the per-file limit 20; one diagnostic for the file."
  },
  {
    "level": "relaxed",
    "file": "p01.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
    "files": {
      "p02.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p03.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p04.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p05.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p06.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p07.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p08.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p09.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p10.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n"
    },
    "valid": true,
    "count": 0,
    "note": "relaxed: 200 comments in total (10 files of 20) equal the per-site limit and pass."
  },
  {
    "level": "relaxed",
    "file": "p01.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
    "files": {
      "p02.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p03.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p04.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p05.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p06.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p07.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p08.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p09.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p10.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p11.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n"
    },
    "valid": false,
    "count": 1,
    "note": "relaxed: 201 comments in total exceed the per-site limit 200; one diagnostic without a location. No file exceeds its own limit."
  },
  {
    "level": "standard",
    "file": "p01.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
    "valid": true,
    "count": 0,
    "note": "standard: 5 comments in one file equal the per-file limit and pass."
  },
  {
    "level": "standard",
    "file": "p01.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
    "valid": false,
    "count": 1,
    "note": "standard: 6 comments in one file exceed the per-file limit 5; one diagnostic for the file."
  },
  {
    "level": "standard",
    "file": "p01.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
    "files": {
      "p02.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p03.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p04.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p05.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p06.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p07.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p08.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p09.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p10.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n"
    },
    "valid": true,
    "count": 0,
    "note": "standard: 50 comments in total (10 files of 5) equal the per-site limit and pass."
  },
  {
    "level": "standard",
    "file": "p01.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
    "files": {
      "p02.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p03.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p04.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p05.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p06.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p07.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p08.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p09.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p10.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p11.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n"
    },
    "valid": false,
    "count": 1,
    "note": "standard: 51 comments in total exceed the per-site limit 50; one diagnostic without a location. No file exceeds its own limit."
  },
  {
    "level": "strict",
    "file": "p01.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
    "valid": true,
    "count": 0,
    "note": "strict: 2 comments in one file equal the per-file limit and pass."
  },
  {
    "level": "strict",
    "file": "p01.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
    "valid": false,
    "count": 1,
    "note": "strict: 3 comments in one file exceed the per-file limit 2; one diagnostic for the file."
  },
  {
    "level": "strict",
    "file": "p01.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
    "files": {
      "p02.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p03.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p04.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p05.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n"
    },
    "valid": true,
    "count": 0,
    "note": "strict: 10 comments in total (5 files of 2) equal the per-site limit and pass."
  },
  {
    "level": "strict",
    "file": "p01.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
    "files": {
      "p02.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p03.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p04.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p05.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
      "p06.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n"
    },
    "valid": false,
    "count": 1,
    "note": "strict: 11 comments in total exceed the per-site limit 10; one diagnostic without a location. No file exceeds its own limit."
  },
  {
    "level": "standard",
    "file": "p01.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-such-rule -- reason -->\n<a href=\"#\">Top</a>\n\n",
    "valid": true,
    "count": 0,
    "note": "Invalid comments (empty reason, unknown rule ID) are not counted: 5 valid comments in the file pass."
  },
  {
    "level": "strict",
    "file": "p01.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href, html/button-type -- legacy -->\n<a href=\"#\">Top</a><button>x</button>\n<!-- kumito-disable-next-line html/no-empty-href, html/button-type -- legacy -->\n<a href=\"#\">Top</a><button>x</button>\n\n",
    "valid": true,
    "count": 0,
    "note": "A comment with two rule IDs counts once: two such comments pass the strict per-file limit 2."
  },
  {
    "level": "standard",
    "options": {
      "perFile": 2
    },
    "file": "p01.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
    "valid": false,
    "count": 1,
    "note": "Configured perFile 2: 3 comments are reported."
  },
  {
    "level": "standard",
    "options": {
      "perFile": 2
    },
    "file": "p01.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
    "valid": true,
    "count": 0,
    "note": "Configured perFile 2: 2 comments pass."
  },
  {
    "level": "standard",
    "options": {
      "perFile": 0,
      "perSite": 0
    },
    "file": "p01.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
    "valid": false,
    "count": 2,
    "note": "Configured perFile 0 and perSite 0: any valid comment exceeds both limits (one diagnostic for the file, one for the site)."
  },
  {
    "level": "standard",
    "options": {
      "perSite": 5
    },
    "file": "p01.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
    "files": {
      "p02.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n"
    },
    "valid": false,
    "count": 1,
    "note": "Configured perSite 5: 6 comments in total, no file above the default 5."
  },
  {
    "level": "standard",
    "options": {
      "perSite": 11
    },
    "file": "p01.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n",
    "files": {
      "p02.html": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy -->\n<a href=\"#\">Top</a>\n\n"
    },
    "valid": false,
    "count": 3,
    "note": "Two files with 6 comments each exceed the standard per-file limit 5 (two diagnostics); the 12 comments also exceed the configured perSite 11 (one more diagnostic)."
  }
]
```

## site/disable-reason-length

- Axis: site
- Stop class: O
- Check stage: source

The reason of a disable comment has fewer code points than the minimum.

### Level defaults

```json
{
  "relaxed": {
    "min": 8
  },
  "standard": {
    "min": 20
  },
  "strict": {
    "min": 30
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "min": {
      "type": "integer",
      "minimum": 0
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Every valid disable comment (as defined by core/disable-comment) in every recognized source .html, .css and .js file.
- **counting**: One diagnostic per valid comment whose reason is too short, regardless of the number of rule IDs in the comment. Invalid comments, including those with an empty reason, are not measured.
- **normalization**: The reason is the text after the " -- " separator with leading and trailing whitespace (as String.prototype.trim) removed. Its length is the number of Unicode code points as written, with no normalization; inner whitespace counts.
- **boundary**: A reason with exactly min code points passes; min - 1 is reported. With min 0 nothing is reported.
- **anchor**: The start of the comment.
- **actual**: The number of code points of the reason, as a decimal string without a unit.
- **expected**: ">= <min>", for example ">= 20".
- **notes**: ["Defaults: relaxed 8, standard 20, strict 30."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- kept-for -->\n<a href=\"#\">Top</a>\n",
    "valid": true,
    "count": 0,
    "note": "Default relaxed minimum is 8: a reason of 8 code points is accepted (the minimum itself passes)."
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- kept-fo -->\n<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "Default relaxed minimum is 8: a reason of 7 code points is one short, so it is reported."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- kept-for-print-kept- -->\n<a href=\"#\">Top</a>\n",
    "valid": true,
    "count": 0,
    "note": "Default standard minimum is 20: a reason of 20 code points is accepted (the minimum itself passes)."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- kept-for-print-kept -->\n<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "Default standard minimum is 20: a reason of 19 code points is one short, so it is reported."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- kept-for-print-kept-for-print- -->\n<a href=\"#\">Top</a>\n",
    "valid": true,
    "count": 0,
    "note": "Default strict minimum is 30: a reason of 30 code points is accepted (the minimum itself passes)."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- kept-for-print-kept-for-print -->\n<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "Default strict minimum is 30: a reason of 29 code points is one short, so it is reported."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href --   kept-for-print-kept   -->\n<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "Leading and trailing whitespace is not counted: 19 code points remain."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- ああああああああああああああああああああ -->\n<a href=\"#\">Top</a>\n",
    "valid": true,
    "count": 0,
    "note": "Characters are counted as code points, not bytes: 20 Japanese characters pass."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- 🙂🙂🙂🙂🙂🙂🙂🙂🙂🙂🙂🙂🙂🙂🙂🙂🙂🙂🙂🙂 -->\n<a href=\"#\">Top</a>\n",
    "valid": true,
    "count": 0,
    "note": "A character outside the Basic Multilingual Plane counts as one code point: 20 of them pass."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- 🙂🙂🙂🙂🙂🙂🙂🙂🙂🙂🙂🙂🙂🙂🙂🙂🙂🙂🙂 -->\n<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "19 code points are reported (counting bytes or 16-bit units would give a different number)."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- a b a b a b a b a bc -->\n<a href=\"#\">Top</a>\n",
    "valid": true,
    "count": 0,
    "note": "Inner spaces count (20 code points); only the outer whitespace is trimmed."
  },
  {
    "level": "standard",
    "options": {
      "min": 5
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- short -->\n<a href=\"#\">Top</a>\n",
    "valid": true,
    "count": 0,
    "note": "Configured minimum 5: a 5-code-point reason passes."
  },
  {
    "level": "standard",
    "options": {
      "min": 5
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- shor -->\n<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "Configured minimum 5: 4 code points are reported."
  },
  {
    "level": "strict",
    "options": {
      "min": 0
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- x -->\n<a href=\"#\">Top</a>\n",
    "valid": true,
    "count": 0,
    "note": "Configured minimum 0 never reports."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- -->\n<a href=\"#\">Top</a>\n",
    "valid": true,
    "count": 0,
    "note": "An empty reason is an invalid comment (core/disable-comment); this rule only measures valid comments."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "site.css"
      ]
    },
    "file": "site.css",
    "input": "/* kumito-disable-next-line css/no-important -- short */\n.a { color: red !important; }\n",
    "valid": false,
    "count": 1,
    "note": "CSS block comments are measured too. The CSS file is listed in globalCss."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href, html/button-type -- short -->\n<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "One diagnostic per comment, not per rule ID."
  }
]
```

## site/disable-unused

- Axis: site
- Stop class: O
- Check stage: source

A valid disable comment names a rule that has no violation on its target line.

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

- **targets**: Every (valid disable comment, listed rule ID) pair, where the comment is valid as defined by core/disable-comment.
- **counting**: One diagnostic per listed rule ID that has no violation on the target line, so a comment naming two unused rules gives two diagnostics. A rule that is switched off (by level or configuration) never has a violation, so naming it is reported. A violation that the comment itself suppresses or that is pending approval counts as a violation for this purpose.
- **normalization**: A violation is "on the target line" when the primary location of a diagnostic of that rule (the first entry of its locations, after violations of composed pages are mapped back to their source origin) is in the same source file and its start line equals the target line. Violations of every stage are considered, so this rule is evaluated after all other checks have run; its diagnostics carry the stage "source".
- **boundary**: A violation whose primary location is on the target line is enough. A violation whose later locations (include path, second occurrence) are on the target line does not count.
- **anchor**: The start of the comment.
- **actual**: The unused rule ID.
- **notes**: ["The stage of this rule is source (F), because its diagnostics are located in source files, but it is judged only after all checks of every stage (source, composed and site) have finished, since a violation of any stage can use up a comment.","A rule whose check was skipped for a page because composition failed produces no violation, so a comment for it counts as unused in that run.","This rule has no options and is on at every level; it can only be stopped with the rules setting."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy anchor kept for the print layout -->\n<a href=\"#\">Top</a>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: the target line has an html/no-empty-href violation."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy anchor kept for the print layout -->\n<p>Text</p>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: the target line has no violation of the listed rule."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy anchor kept for the print layout -->\n\n<p>Text</p>\n<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: the violation is on a later line, not on the first non-blank line after the comment."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href, html/button-type -- legacy markup kept for print -->\n<a href=\"#\">Top</a>\n",
    "valid": false,
    "count": 1,
    "note": "One diagnostic for each listed rule ID that has no violation on the target line (here html/button-type); html/no-empty-href is used."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href, html/img-loading -- legacy markup kept for print -->\n<a href=\"#\">Top</a><img src=\"/a.png\" alt=\"\" width=\"1\" height=\"1\">\n",
    "valid": false,
    "count": 1,
    "note": "html/img-loading is off at standard, so a comment naming it never has a violation to stop: it is reported even though the rule is off."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- -->\n<p>Text</p>\n",
    "valid": true,
    "count": 0,
    "note": "An invalid comment (empty reason) is not examined by this rule."
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy anchor kept -->\n<p>Text</p>\n",
    "valid": false,
    "count": 1,
    "note": "The rule is on at every level."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy anchor kept for the print layout -->\n<a href=\"#\">Top</a>\n",
    "valid": true,
    "count": 0,
    "note": "Valid at strict."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy anchor kept for print -->\n<kumito-include src=\"nav\"></kumito-include>\n",
    "files": {
      "_parts/nav.html": "<nav>\n<a href=\"#\">Top</a>\n</nav>\n"
    },
    "valid": false,
    "count": 1,
    "note": "A comment above the include line does not stop a violation inside the part: the primary location of the violation is the part line, so the comment is unused."
  },
  {
    "level": "standard",
    "file": "_parts/nav.html",
    "input": "<nav>\n<!-- kumito-disable-next-line html/no-empty-href -- legacy anchor kept for print -->\n<a href=\"#\">Top</a>\n</nav>\n",
    "files": {
      "index.html": "<title>Home</title>\n<kumito-include src=\"nav\"></kumito-include>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Valid: the comment sits in the part, above the line that holds the violation (the primary location of the violation is the part line, mapped back from the composed page)."
  }
]
```

## site/error-page-404

- Axis: site
- Stop class: O
- Check stage: site

The site has no 404.html in the source root.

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

- **targets**: The source root directory (the top level of the source directory).
- **counting**: At most one diagnostic for the site.
- **normalization**: The file must be a regular file named exactly "404.html" (lower case) directly in the source root. Symbolic links and files in other folders, including parts, do not count.
- **boundary**: Present or absent; there is no count.
- **anchor**: None. The diagnostic has no location.
- **notes**: ["Off at relaxed, on at standard and strict."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: 404.html exists in the source root (it comes from the base fixture)."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: there is no 404.html (the base file is removed with null).",
    "files": {
      "404.html": null
    }
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "404.html": null,
      "docs/404.html": "<title>Not found</title>\n<h1>Not found</h1>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Invalid: a 404.html in a subfolder is not the root error page (it is also reported by files/error-page-place)."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "404.html": null,
      "_parts/404.html": "<title>Not found</title>\n<h1>Not found</h1>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Invalid: a part named 404.html is not an error page."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "410.html": "<title>Gone</title>\n<h1>Gone</h1>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Valid: a root 404.html next to another error page."
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "valid": true,
    "count": 0,
    "note": "Off at relaxed: with no 404.html the rule reports nothing.",
    "files": {
      "404.html": null
    }
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "valid": false,
    "count": 1,
    "note": "On at strict.",
    "files": {
      "404.html": null
    }
  }
]
```

## site/external-resource

- Axis: site
- Stop class: C
- Check stage: source

An image, media or track resource is loaded from outside the site and outside the allowed https origins.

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

- **targets**: HTML-namespace elements in every recognized source .html file (pages, layouts, parts, error pages, parts nothing includes; the content of <template> and <noscript> is included, because all HTML is parsed with scripting disabled): img (src, srcset), source (src, srcset), video (src, poster), audio (src), track (src). Other elements and attributes, CSS url() values and link elements are out of scope.
- **counting**: One diagnostic per offending attribute occurrence. For srcset, the candidate URLs are taken with the WHATWG algorithm "parse a srcset attribute" (a URL is a run of non-whitespace characters with trailing commas removed) and every candidate is judged; the attribute is reported once, and actual is the first offending URL.
- **normalization**: Remove leading and trailing ASCII whitespace from the value. An empty value is ignored. Classify: a value starting with "data:" (case-insensitive) is ignored (its size is checked by html/data-uri-size); a value starting with "/" but not "//" is a site-internal reference and ignored; a value without a scheme that does not start with "/" or "//" is a relative reference and ignored (reported by html/link-form); every other value, that is a value starting with "//" or with a scheme ([A-Za-z][A-Za-z0-9+.-]*:), is external, which includes "mailto:" and "tel:": these two are exempt only for the href of a and area elements, never for the resource attributes of this rule. An external value is allowed only if the WHATWG URL parser accepts it, its scheme is "https:" (a value starting with "//" is never allowed, even when its host is in the list, because its scheme is not known to be https), it has no username or password, and the origin of the parsed URL (default port removed, host in lower case) equals an entry of allowExternalResources.
- **boundary**: There is no count; any single offending URL is a violation. http: is never allowed, whatever the list says.
- **anchor**: The start of the attribute (its name) in the source file.
- **actual**: The first offending URL, trimmed, as written in the source.
- **notes**: ["The allowed origins are the top-level allowExternalResources setting (https://host[:port] entries); this rule has no options of its own.","The generated Content-Security-Policy allows the same origins for images and media; an external URL in a link element (for example rel=\"icon\") is not checked by this rule and is blocked by the policy when the browser loads it."]

### Examples

```json
[
  {
    "level": "standard",
    "config": {
      "allowExternalResources": [
        "https://cdn.example.net"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"https://cdn.example.net/a.png\" alt=\"\">\n",
    "valid": true,
    "count": 0,
    "note": "Valid: https URL on an allowed origin."
  },
  {
    "level": "standard",
    "config": {
      "allowExternalResources": [
        "https://cdn.example.net"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"https://other.example/a.png\" alt=\"\">\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: https URL on an origin that is not allowed."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"https://other.example/a.png\" alt=\"\">\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: with the default empty allow list every external resource is reported."
  },
  {
    "level": "standard",
    "config": {
      "allowExternalResources": [
        "https://cdn.example.net"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"http://cdn.example.net/a.png\" alt=\"\">\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: http is never allowed, even for an allowed host."
  },
  {
    "level": "standard",
    "config": {
      "allowExternalResources": [
        "https://cdn.example.net"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"//cdn.example.net/a.png\" alt=\"\">\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: a scheme-relative URL is external and is never allowed, even when its host is in the allow list."
  },
  {
    "level": "standard",
    "config": {
      "allowExternalResources": [
        "https://cdn.example.net"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"ftp://cdn.example.net/a.png\" alt=\"\">\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: any other scheme is reported."
  },
  {
    "level": "standard",
    "config": {
      "allowExternalResources": [
        "https://cdn.example.net"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"mailto:a@example.com\" alt=\"\">\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: mailto: is exempt only for the href of a and area; as a resource it is another scheme."
  },
  {
    "level": "standard",
    "config": {
      "allowExternalResources": [
        "https://cdn.example.net"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<video poster=\"tel:+10000000000\"></video>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: tel: in a resource attribute is another scheme."
  },
  {
    "level": "standard",
    "config": {
      "allowExternalResources": [
        "https://cdn.example.net"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"mailto:a@example.com\">Mail</a><a href=\"tel:+10000000000\">Call</a>\n",
    "valid": true,
    "count": 0,
    "note": "Valid for this rule: mailto: and tel: links are not resources (anchors are outside the target list)."
  },
  {
    "level": "standard",
    "config": {
      "allowExternalResources": [
        "https://cdn.example.net"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<noscript><img src=\"https://other.example/a.png\" alt=\"\"></noscript>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: the content of noscript is checked as elements."
  },
  {
    "level": "standard",
    "config": {
      "allowExternalResources": [
        "https://cdn.example.net"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"https://\" alt=\"\">\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: a URL that cannot be parsed is reported."
  },
  {
    "level": "standard",
    "config": {
      "allowExternalResources": [
        "https://cdn.example.net"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"https://user@cdn.example.net/a.png\" alt=\"\">\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: user information in the URL."
  },
  {
    "level": "standard",
    "config": {
      "allowExternalResources": [
        "https://cdn.example.net"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"https://cdn.example.net:8443/a.png\" alt=\"\">\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: a different port is a different origin."
  },
  {
    "level": "standard",
    "config": {
      "allowExternalResources": [
        "https://cdn.example.net"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"https://CDN.EXAMPLE.NET:443/a.png\" alt=\"\">\n",
    "valid": true,
    "count": 0,
    "note": "Valid: scheme and host are case-insensitive and the default port is dropped before comparing origins."
  },
  {
    "level": "standard",
    "config": {
      "allowExternalResources": [
        "https://cdn.example.net"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"  https://cdn.example.net/a.png  \" alt=\"\">\n",
    "valid": true,
    "count": 0,
    "note": "Valid: surrounding ASCII whitespace of the attribute value is ignored."
  },
  {
    "level": "standard",
    "config": {
      "allowExternalResources": [
        "https://cdn.example.net"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"data:image/gif;base64,R0lGODlhAQABAAAAACw=\" alt=\"\">\n",
    "valid": true,
    "count": 0,
    "note": "Valid: data URIs are not external URLs (their size is checked by html/data-uri-size)."
  },
  {
    "level": "standard",
    "config": {
      "allowExternalResources": [
        "https://cdn.example.net"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"/img/a.png\" alt=\"\">\n",
    "valid": true,
    "count": 0,
    "note": "Valid: site-internal reference (its existence is checked by html/resource-exists)."
  },
  {
    "level": "standard",
    "config": {
      "allowExternalResources": [
        "https://cdn.example.net"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"img/a.png\" alt=\"\">\n",
    "valid": true,
    "count": 0,
    "note": "Valid for this rule: a relative reference is reported by html/link-form, not here."
  },
  {
    "level": "standard",
    "config": {
      "allowExternalResources": [
        "https://cdn.example.net"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<img srcset=\"https://cdn.example.net/a.png 1x, https://other.example/b.png 2x\" src=\"/a.png\" alt=\"\">\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: one diagnostic per attribute; the second candidate is the first offending URL."
  },
  {
    "level": "standard",
    "config": {
      "allowExternalResources": [
        "https://cdn.example.net"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<picture><source srcset=\"https://other.example/a.avif 1x\" type=\"image/avif\"><img src=\"/a.png\" alt=\"\"></picture>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: srcset on source."
  },
  {
    "level": "standard",
    "config": {
      "allowExternalResources": [
        "https://cdn.example.net"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<video src=\"/v.mp4\" poster=\"https://other.example/p.png\"></video>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: poster of video."
  },
  {
    "level": "standard",
    "config": {
      "allowExternalResources": [
        "https://cdn.example.net"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<audio src=\"https://cdn.example.net/a.mp3\"></audio><video><track src=\"https://other.example/t.vtt\"></video>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: track src; the allowed audio src passes."
  },
  {
    "level": "standard",
    "config": {
      "allowExternalResources": [
        "https://cdn.example.net"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"https://other.example/a.png\" srcset=\"https://other.example/b.png 2x\" alt=\"\">\n",
    "valid": false,
    "count": 2,
    "note": "Two offending attributes on one element give two diagnostics."
  },
  {
    "level": "standard",
    "config": {
      "allowExternalResources": [
        "https://cdn.example.net"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<link rel=\"icon\" href=\"https://other.example/i.png\"><a href=\"https://other.example/\">x</a>\n",
    "valid": true,
    "count": 0,
    "note": "Valid for this rule: link elements and anchors are outside the target list (links are checked by html/link-external)."
  },
  {
    "level": "standard",
    "config": {
      "allowExternalResources": [
        "https://cdn.example.net"
      ]
    },
    "file": "_parts/unused.html",
    "input": "<img src=\"https://other.example/a.png\" alt=\"\">\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: parts that no page includes are checked too."
  },
  {
    "level": "standard",
    "config": {
      "allowExternalResources": [
        "https://cdn.example.net"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<template><img src=\"https://other.example/a.png\" alt=\"\"></template>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: the content of template elements is checked."
  },
  {
    "level": "relaxed",
    "config": {
      "allowExternalResources": [
        "https://cdn.example.net"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"https://other.example/a.png\" alt=\"\">\n",
    "valid": false,
    "count": 1,
    "note": "The rule is on at relaxed."
  },
  {
    "level": "strict",
    "config": {
      "allowExternalResources": [
        "https://cdn.example.net"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"https://cdn.example.net/a.png\" alt=\"\">\n",
    "valid": true,
    "count": 0,
    "note": "Valid at strict."
  }
]
```

## site/link-to-redirect

- Axis: site
- Stop class: C
- Check stage: site

An internal link points at a redirect source instead of the destination.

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

- **targets**: The href attribute of every a and area element (HTML namespace; the content of <template> is traversed too, because all HTML is parsed with scripting disabled) in the composed output of every page and error page.
- **counting**: One diagnostic per href attribute occurrence, identified by its origin in the source files (file, line, column). A link that comes from a layout or part and therefore appears in many pages is reported once, with the include path of the first page in the code point order of page URLs.
- **normalization**: Remove surrounding ASCII whitespace. Only values that start with "/" but not "//" are considered. The path is the part before the first "?" or "#"; it is percent-decoded as UTF-8 (a path that does not decode is ignored) and compared as an exact string with the sources of the redirects setting, which end with "/".
- **boundary**: The path must equal a source exactly, including the trailing slash. Relative references, absolute URLs and links without a trailing slash never match.
- **anchor**: The start of the href attribute at its origin in the source files.
- **actual**: The decoded path of the link, which is the redirect source.
- **expected**: The destination of that redirect as written in the setting.
- **notes**: ["Off at relaxed, on at standard and strict."]

### Examples

```json
[
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/old/": "/a/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/old/\">Old</a>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Invalid: the link points at a redirect source."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/old/": "/a/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/a/\">A</a>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Valid: the link points at the destination directly."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/old/": "/a/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/old/#intro\">Old</a>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Invalid: the fragment is ignored."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/old/": "/a/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/old/?x=1\">Old</a>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Invalid: the query is ignored."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/old/": "/a/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/%6Fld/\">Old</a>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Invalid: the path is percent-decoded before comparing."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/old/": "/a/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/old\">Old</a>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Valid for this rule: a path without the trailing slash is reported by html/link-form."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/old/": "/a/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"https://example.com/old/\">Old</a>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Valid for this rule: absolute URLs are external links."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/old/": "/a/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<map name=\"m\"><area href=\"/old/\" alt=\"Old\"></map>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Invalid: area href is a link too."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/old/": "/a/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<form action=\"/old/\"></form>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Valid for this rule: only a and area links are checked."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/old/": "/a/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<template><a href=\"/old/\">Old</a></template>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Invalid: links inside template content are checked like any other link."
  },
  {
    "level": "relaxed",
    "config": {
      "redirects": {
        "/old/": "/a/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/old/\">Old</a>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Off at relaxed."
  },
  {
    "level": "strict",
    "config": {
      "redirects": {
        "/old/": "/a/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/old/\">Old</a><a href=\"/old/\">Again</a>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": false,
    "count": 2,
    "note": "On at strict: two links give two diagnostics."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/old/": "/a/"
      }
    },
    "file": "layout.html",
    "input": "<html lang=\"en\"><head><title>%s</title></head><body><nav><a href=\"/old/\">Old</a></nav><main><kumito-slot></kumito-slot></main></body></html>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "A link in the layout is reported once for its source location, not once per page that uses the layout (the layout is applied to the four pages of this fixture and to the 404 page)."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {}
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/old/\">Old</a>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Valid: with no redirects configured nothing can be reported."
  }
]
```

## site/max-stylesheets

- Axis: site
- Stop class: O
- Check stage: composed

One page links more stylesheet files than the limit.

### Level defaults

```json
{
  "relaxed": {
    "max": 24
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
      "minimum": 0
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Every page and error page: the <link rel="stylesheet"> elements that Kumito adds to its head through the automatic links (global CSS, layout CSS, part CSS, page CSS).
- **counting**: The number of distinct CSS output files linked by the page, distinct by output URL (the same file reachable twice, for example a layout CSS also listed in globalCss, counts once).
- **boundary**: A count equal to max passes; max + 1 is reported. With max 0 any stylesheet is reported.
- **anchor**: The source file of the page (or error page), line 1, column 1.
- **actual**: The number of stylesheets, as a decimal string.
- **expected**: "<= <max>", for example "<= 10".
- **notes**: ["Defaults: relaxed 24, standard 10, strict 6.","The global stylesheets are linked from every page and error page of the base fixture (index, guide, about and 404), so an example that exceeds the limit with global stylesheets alone gets one diagnostic for each of these four pages."]

### Examples

```json
[
  {
    "level": "relaxed",
    "config": {
      "globalCss": [
        "c01.css",
        "c02.css",
        "c03.css",
        "c04.css",
        "c05.css",
        "c06.css",
        "c07.css",
        "c08.css",
        "c09.css",
        "c10.css",
        "c11.css",
        "c12.css",
        "c13.css",
        "c14.css",
        "c15.css",
        "c16.css",
        "c17.css",
        "c18.css",
        "c19.css",
        "c20.css",
        "c21.css",
        "c22.css",
        "c23.css",
        "c24.css"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "c01.css": "body{margin:0}\n",
      "c02.css": "body{margin:0}\n",
      "c03.css": "body{margin:0}\n",
      "c04.css": "body{margin:0}\n",
      "c05.css": "body{margin:0}\n",
      "c06.css": "body{margin:0}\n",
      "c07.css": "body{margin:0}\n",
      "c08.css": "body{margin:0}\n",
      "c09.css": "body{margin:0}\n",
      "c10.css": "body{margin:0}\n",
      "c11.css": "body{margin:0}\n",
      "c12.css": "body{margin:0}\n",
      "c13.css": "body{margin:0}\n",
      "c14.css": "body{margin:0}\n",
      "c15.css": "body{margin:0}\n",
      "c16.css": "body{margin:0}\n",
      "c17.css": "body{margin:0}\n",
      "c18.css": "body{margin:0}\n",
      "c19.css": "body{margin:0}\n",
      "c20.css": "body{margin:0}\n",
      "c21.css": "body{margin:0}\n",
      "c22.css": "body{margin:0}\n",
      "c23.css": "body{margin:0}\n",
      "c24.css": "body{margin:0}\n"
    },
    "valid": true,
    "count": 0,
    "note": "relaxed: 24 stylesheets equal the limit and pass."
  },
  {
    "level": "relaxed",
    "config": {
      "globalCss": [
        "c01.css",
        "c02.css",
        "c03.css",
        "c04.css",
        "c05.css",
        "c06.css",
        "c07.css",
        "c08.css",
        "c09.css",
        "c10.css",
        "c11.css",
        "c12.css",
        "c13.css",
        "c14.css",
        "c15.css",
        "c16.css",
        "c17.css",
        "c18.css",
        "c19.css",
        "c20.css",
        "c21.css",
        "c22.css",
        "c23.css",
        "c24.css",
        "c25.css"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "c01.css": "body{margin:0}\n",
      "c02.css": "body{margin:0}\n",
      "c03.css": "body{margin:0}\n",
      "c04.css": "body{margin:0}\n",
      "c05.css": "body{margin:0}\n",
      "c06.css": "body{margin:0}\n",
      "c07.css": "body{margin:0}\n",
      "c08.css": "body{margin:0}\n",
      "c09.css": "body{margin:0}\n",
      "c10.css": "body{margin:0}\n",
      "c11.css": "body{margin:0}\n",
      "c12.css": "body{margin:0}\n",
      "c13.css": "body{margin:0}\n",
      "c14.css": "body{margin:0}\n",
      "c15.css": "body{margin:0}\n",
      "c16.css": "body{margin:0}\n",
      "c17.css": "body{margin:0}\n",
      "c18.css": "body{margin:0}\n",
      "c19.css": "body{margin:0}\n",
      "c20.css": "body{margin:0}\n",
      "c21.css": "body{margin:0}\n",
      "c22.css": "body{margin:0}\n",
      "c23.css": "body{margin:0}\n",
      "c24.css": "body{margin:0}\n",
      "c25.css": "body{margin:0}\n"
    },
    "valid": false,
    "count": 4,
    "note": "relaxed: 25 stylesheets exceed the limit 24: every one of the four pages (index, guide, about and the 404 page) links all the global stylesheets, so each gets one diagnostic."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "c01.css",
        "c02.css",
        "c03.css",
        "c04.css",
        "c05.css",
        "c06.css",
        "c07.css",
        "c08.css",
        "c09.css",
        "c10.css"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "c01.css": "body{margin:0}\n",
      "c02.css": "body{margin:0}\n",
      "c03.css": "body{margin:0}\n",
      "c04.css": "body{margin:0}\n",
      "c05.css": "body{margin:0}\n",
      "c06.css": "body{margin:0}\n",
      "c07.css": "body{margin:0}\n",
      "c08.css": "body{margin:0}\n",
      "c09.css": "body{margin:0}\n",
      "c10.css": "body{margin:0}\n"
    },
    "valid": true,
    "count": 0,
    "note": "standard: 10 stylesheets equal the limit and pass."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "c01.css",
        "c02.css",
        "c03.css",
        "c04.css",
        "c05.css",
        "c06.css",
        "c07.css",
        "c08.css",
        "c09.css",
        "c10.css",
        "c11.css"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "c01.css": "body{margin:0}\n",
      "c02.css": "body{margin:0}\n",
      "c03.css": "body{margin:0}\n",
      "c04.css": "body{margin:0}\n",
      "c05.css": "body{margin:0}\n",
      "c06.css": "body{margin:0}\n",
      "c07.css": "body{margin:0}\n",
      "c08.css": "body{margin:0}\n",
      "c09.css": "body{margin:0}\n",
      "c10.css": "body{margin:0}\n",
      "c11.css": "body{margin:0}\n"
    },
    "valid": false,
    "count": 4,
    "note": "standard: 11 stylesheets exceed the limit 10: every one of the four pages (index, guide, about and the 404 page) links all the global stylesheets, so each gets one diagnostic."
  },
  {
    "level": "strict",
    "config": {
      "globalCss": [
        "c01.css",
        "c02.css",
        "c03.css",
        "c04.css",
        "c05.css",
        "c06.css"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "c01.css": "body{margin:0}\n",
      "c02.css": "body{margin:0}\n",
      "c03.css": "body{margin:0}\n",
      "c04.css": "body{margin:0}\n",
      "c05.css": "body{margin:0}\n",
      "c06.css": "body{margin:0}\n"
    },
    "valid": true,
    "count": 0,
    "note": "strict: 6 stylesheets equal the limit and pass."
  },
  {
    "level": "strict",
    "config": {
      "globalCss": [
        "c01.css",
        "c02.css",
        "c03.css",
        "c04.css",
        "c05.css",
        "c06.css",
        "c07.css"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "c01.css": "body{margin:0}\n",
      "c02.css": "body{margin:0}\n",
      "c03.css": "body{margin:0}\n",
      "c04.css": "body{margin:0}\n",
      "c05.css": "body{margin:0}\n",
      "c06.css": "body{margin:0}\n",
      "c07.css": "body{margin:0}\n"
    },
    "valid": false,
    "count": 4,
    "note": "strict: 7 stylesheets exceed the limit 6: every one of the four pages (index, guide, about and the 404 page) links all the global stylesheets, so each gets one diagnostic."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "c01.css",
        "c02.css",
        "c03.css",
        "c04.css",
        "c05.css",
        "c06.css",
        "c07.css",
        "c08.css",
        "layout.css"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<kumito-include src=\"nav\"></kumito-include>\n",
    "files": {
      "layout.css": "body{margin:0}\n",
      "index.css": "body{margin:0}\n",
      "c01.css": "body{margin:0}\n",
      "c02.css": "body{margin:0}\n",
      "c03.css": "body{margin:0}\n",
      "c04.css": "body{margin:0}\n",
      "c05.css": "body{margin:0}\n",
      "c06.css": "body{margin:0}\n",
      "c07.css": "body{margin:0}\n",
      "c08.css": "body{margin:0}\n",
      "_parts/nav.html": "<nav><p>nav</p></nav>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Distinct output files are counted once: 8 global files, layout.css (also listed in globalCss and attached to the layout) and index.css make 10."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "c01.css",
        "c02.css",
        "c03.css",
        "c04.css",
        "c05.css",
        "c06.css",
        "c07.css",
        "c08.css",
        "layout.css"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<kumito-include src=\"nav\"></kumito-include>\n",
    "files": {
      "layout.css": "body{margin:0}\n",
      "index.css": "body{margin:0}\n",
      "c01.css": "body{margin:0}\n",
      "c02.css": "body{margin:0}\n",
      "c03.css": "body{margin:0}\n",
      "c04.css": "body{margin:0}\n",
      "c05.css": "body{margin:0}\n",
      "c06.css": "body{margin:0}\n",
      "c07.css": "body{margin:0}\n",
      "c08.css": "body{margin:0}\n",
      "_parts/nav.html": "<nav><p>nav</p></nav>\n",
      "_parts/nav.css": "body{margin:0}\n"
    },
    "valid": false,
    "count": 1,
    "note": "Part stylesheets count as well: nav.css (linked because index includes nav) makes 11 for the index page only; the other pages stay at 9."
  },
  {
    "level": "standard",
    "options": {
      "max": 2
    },
    "config": {
      "globalCss": [
        "c01.css",
        "c02.css"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "c01.css": "body{margin:0}\n",
      "c02.css": "body{margin:0}\n"
    },
    "valid": true,
    "count": 0,
    "note": "Configured max 2: two stylesheets pass."
  },
  {
    "level": "standard",
    "options": {
      "max": 2
    },
    "config": {
      "globalCss": [
        "c01.css",
        "c02.css",
        "c03.css"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "c01.css": "body{margin:0}\n",
      "c02.css": "body{margin:0}\n",
      "c03.css": "body{margin:0}\n"
    },
    "valid": false,
    "count": 4,
    "note": "Configured max 2: three stylesheets are reported: every one of the four pages (index, guide, about and the 404 page) links all the global stylesheets, so each gets one diagnostic."
  },
  {
    "level": "standard",
    "options": {
      "max": 0
    },
    "config": {
      "globalCss": [
        "c01.css"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "c01.css": "body{margin:0}\n"
    },
    "valid": false,
    "count": 4,
    "note": "Configured max 0: any stylesheet is reported: every one of the four pages (index, guide, about and the 404 page) links all the global stylesheets, so each gets one diagnostic."
  }
]
```

## site/orphan-page

- Axis: site
- Stop class: O
- Check stage: site

No other page links to this page.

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

- **targets**: Every page (not the top page "/", not error pages, not generated redirect pages). The links are the href attributes of a and area elements (HTML namespace; the content of <template> is traversed too, because all HTML is parsed with scripting disabled) in the composed output of every page and every error page, including links that come from layouts and parts.
- **counting**: A page is an orphan when its in-degree is 0: no page or error page other than itself has such a link to its URL. This is not reachability: a group of pages that only link to each other is not reported. One diagnostic per orphan page.
- **normalization**: Remove surrounding ASCII whitespace. Only values that start with "/" but not "//" are considered; the path is the part before the first "?" or "#", percent-decoded as UTF-8, and compared as an exact string with the page URL (which ends with "/", has no basePath and has group directory names removed). Absolute URLs, relative references and paths without the trailing slash do not link. A link to a redirect source does not link the destination.
- **boundary**: One link from one other page is enough. A link from the page to itself does not count.
- **anchor**: The source file of the page, line 1, column 1.
- **notes**: ["allow lists page URLs, for example \"/about/\", compared as exact strings; entries that match no page are ignored. The default is an empty list.","Off at relaxed, on at standard and strict."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/a/\">x</a>\n",
    "files": {
      "a.html": "<title>A</title>\n<a href=\"/\">x</a>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Valid: both pages are linked from another page."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/a/\">x</a>\n",
    "files": {
      "a.html": "<title>A</title>\n<a href=\"/\">x</a>\n",
      "b.html": "<title>B</title>\n<p>B</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Invalid: nobody links to /b/."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>Home</p>\n",
    "files": {
      "a.html": "<title>A</title>\n<a href=\"/b/\">x</a>\n",
      "b.html": "<title>B</title>\n<a href=\"/a/\">x</a>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Valid: pages that only link to each other are not orphans. The rule counts links into a page, not reachability from the top page."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/a/\">x</a>\n",
    "files": {
      "a.html": "<title>A</title>\n<a href=\"/\">x</a><a href=\"/c/\">x</a>\n",
      "c.html": "<title>C</title>\n<a href=\"/c/\">x</a>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Valid: /c/ is linked from /a/ (its own link to itself would not count)."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/a/\">x</a>\n",
    "files": {
      "a.html": "<title>A</title>\n<a href=\"/\">x</a>\n",
      "c.html": "<title>C</title>\n<a href=\"/c/\">x</a>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Invalid: a link from a page to itself does not count."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/a/#top\">x</a>\n",
    "files": {
      "a.html": "<title>A</title>\n<a href=\"/\">x</a>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Valid: a fragment is ignored."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/a/?v=1\">x</a>\n",
    "files": {
      "a.html": "<title>A</title>\n<a href=\"/\">x</a>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Valid: a query is ignored."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/%61/\">x</a>\n",
    "files": {
      "a.html": "<title>A</title>\n<a href=\"/\">x</a>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Valid: the path is percent-decoded before matching."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/a\">x</a>\n",
    "files": {
      "a.html": "<title>A</title>\n<a href=\"/\">x</a>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Invalid: a link without the trailing slash is not a link to the page (html/link-form reports it)."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"https://example.com/a/\">x</a>\n",
    "files": {
      "a.html": "<title>A</title>\n<a href=\"/\">x</a>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Invalid: an absolute URL is an external link and does not count."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<map name=\"m\"><area href=\"/a/\" alt=\"A\"></map>\n",
    "files": {
      "a.html": "<title>A</title>\n<a href=\"/\">x</a>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Valid: area href counts as a link."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<template><a href=\"/a/\">x</a></template>\n",
    "files": {
      "a.html": "<title>A</title>\n<a href=\"/\">x</a>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Valid: links inside template content are collected like any other link."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "layout.html": "<html lang=\"en\"><head><title>%s</title></head><body><nav><a href=\"/\">Home</a><a href=\"/a/\">A</a></nav><main><kumito-slot></kumito-slot></main></body></html>\n",
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Valid: a link in the layout appears on every page, so every page is linked from another page."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "404.html": "<title>Not found</title>\n<a href=\"/a/\">x</a>\n",
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Valid: a link from an error page counts."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>Home</p>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Invalid: the top page \"/\" and the error page are never reported; /a/ is, while /guide/ and /about/ of the base fixture link to each other and are not orphans."
  },
  {
    "level": "standard",
    "options": {
      "allow": [
        "/a/"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<p>Home</p>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Valid: /a/ is in the allow list."
  },
  {
    "level": "standard",
    "options": {
      "allow": [
        "a.html"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<p>Home</p>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Invalid: allow entries are page URLs, not source paths; \"a.html\" matches nothing."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>Home</p>\n",
    "files": {
      "docs/index.html": "<title>Docs</title>\n<p>Docs</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "The top page of a sub-folder (/docs/) is not the top page and is reported when nobody links to it."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/old/": "/a/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<a href=\"/old/\">x</a>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Invalid: a link to a redirect source does not link the destination page."
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>Home</p>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Off at relaxed."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>Home</p>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "On at strict."
  }
]
```

## site/page-weight

- Axis: site
- Stop class: O
- Check stage: composed

The output of one page (HTML plus the stylesheets and scripts it links) is larger than the limit in bytes.

### Level defaults

```json
{
  "relaxed": {
    "max": 3145728
  },
  "standard": {
    "max": 786432
  },
  "strict": {
    "max": 409600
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

- **targets**: Every page and every error page, as written to the output directory. The generated redirect pages are not pages for this rule.
- **counting**: The weight of a page is the byte length of its output HTML file plus the byte length of each distinct CSS and JS output file that its head links through the automatic links (distinct by output URL; a file linked once counts once). Images, fonts, other assets, the sitemap, and files referenced only from string literals of scripts are not counted (an image of any size does not change the weight).
- **normalization**: Bytes are those of the files exactly as written: the HTML serialization of the composed page (UTF-8, including the generated head), CSS and JS after URL rewriting with CRLF replaced by LF. The default limits use K = 1024 and M = 1024 K.
- **boundary**: A weight equal to max passes; max + 1 is reported.
- **anchor**: The source file of the page (or error page), line 1, column 1.
- **actual**: The weight in bytes, as a decimal string without a unit.
- **expected**: "<= <max>", for example "<= 786432".
- **notes**: ["Defaults: relaxed 3 M = 3145728, standard 768 K = 786432, strict 400 K = 409600 bytes.","Examples use the field \"pad\" to ask for the given number of ASCII characters to replace the token in the file, and \"totalBytes\" states the resulting weight of the index page. The weight includes the base layout of the base fixture (its newlines enter the output as whitespace text, which parse5 serializes unchanged), the generated head and the linked CSS and JS; the page file of those examples has no trailing newline. For the base fixture with an empty pad the index page weighs 783 bytes of HTML plus 22 bytes of global.css; the other pages of the base fixture weigh less than 900 bytes each, so only the index page can exceed a limit of 1000 bytes or more."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Home</title><h1>Home</h1><p>{{PAD}}</p>",
    "valid": true,
    "count": 0,
    "note": "Default relaxed limit 3M = 3145728 bytes: a page of exactly 3145728 bytes passes.",
    "pad": {
      "file": "index.html",
      "token": "{{PAD}}",
      "char": "a",
      "bytes": 3144923
    },
    "totalBytes": 3145728
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Home</title><h1>Home</h1><p>{{PAD}}</p>",
    "valid": false,
    "count": 1,
    "note": "3145729 bytes is one byte over the 3M limit.",
    "pad": {
      "file": "index.html",
      "token": "{{PAD}}",
      "char": "a",
      "bytes": 3144924
    },
    "totalBytes": 3145729
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title><h1>Home</h1><p>{{PAD}}</p>",
    "valid": true,
    "count": 0,
    "note": "Default standard limit 768K = 786432 bytes: a page of exactly 786432 bytes passes.",
    "pad": {
      "file": "index.html",
      "token": "{{PAD}}",
      "char": "a",
      "bytes": 785627
    },
    "totalBytes": 786432
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title><h1>Home</h1><p>{{PAD}}</p>",
    "valid": false,
    "count": 1,
    "note": "786433 bytes is one byte over the 768K limit.",
    "pad": {
      "file": "index.html",
      "token": "{{PAD}}",
      "char": "a",
      "bytes": 785628
    },
    "totalBytes": 786433
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title><h1>Home</h1><p>{{PAD}}</p>",
    "valid": true,
    "count": 0,
    "note": "Default strict limit 400K = 409600 bytes: a page of exactly 409600 bytes passes.",
    "pad": {
      "file": "index.html",
      "token": "{{PAD}}",
      "char": "a",
      "bytes": 408795
    },
    "totalBytes": 409600
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title><h1>Home</h1><p>{{PAD}}</p>",
    "valid": false,
    "count": 1,
    "note": "409601 bytes is one byte over the 400K limit.",
    "pad": {
      "file": "index.html",
      "token": "{{PAD}}",
      "char": "a",
      "bytes": 408796
    },
    "totalBytes": 409601
  },
  {
    "level": "standard",
    "options": {
      "max": 2000
    },
    "file": "index.html",
    "input": "<title>Home</title><h1>Home</h1><p>{{PAD}}</p>",
    "valid": true,
    "count": 0,
    "note": "Configured max 2000: the index page of exactly 2000 bytes passes (the other pages of the base fixture are smaller).",
    "pad": {
      "file": "index.html",
      "token": "{{PAD}}",
      "char": "a",
      "bytes": 1195
    },
    "totalBytes": 2000
  },
  {
    "level": "standard",
    "options": {
      "max": 2000
    },
    "file": "index.html",
    "input": "<title>Home</title><h1>Home</h1><p>{{PAD}}</p>",
    "valid": false,
    "count": 1,
    "note": "Configured max 2000: 2001 bytes is reported (only the index page; the other pages of the base fixture are smaller).",
    "pad": {
      "file": "index.html",
      "token": "{{PAD}}",
      "char": "a",
      "bytes": 1196
    },
    "totalBytes": 2001
  },
  {
    "level": "standard",
    "options": {
      "max": 1500
    },
    "config": {
      "globalCss": [
        "site.css"
      ],
      "globalJs": [
        "app.js"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title><h1>Home</h1><p>{{PAD}}</p>",
    "files": {
      "site.css": "body{margin:0}\n",
      "app.js": "console.warn(\"ready\");\n"
    },
    "valid": true,
    "count": 0,
    "note": "The linked stylesheet and script are added to the HTML bytes: the HTML, site.css (15 bytes) and app.js (23 bytes) together are exactly the limit 1500. The base global.css is not linked because globalCss is replaced.",
    "pad": {
      "file": "index.html",
      "token": "{{PAD}}",
      "char": "a",
      "bytes": 641
    },
    "totalBytes": 1500
  },
  {
    "level": "standard",
    "options": {
      "max": 1500
    },
    "config": {
      "globalCss": [
        "site.css"
      ],
      "globalJs": [
        "app.js"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title><h1>Home</h1><p>{{PAD}}</p>",
    "files": {
      "site.css": "body{margin:0}\n",
      "app.js": "console.warn(\"ready\");\n"
    },
    "valid": false,
    "count": 1,
    "note": "One byte more than the combined HTML, CSS and JS size is reported.",
    "pad": {
      "file": "index.html",
      "token": "{{PAD}}",
      "char": "a",
      "bytes": 642
    },
    "totalBytes": 1501
  }
]
```

## site/redirect-chain

- Axis: site
- Stop class: O
- Check stage: site

The destination of a redirect is itself the source of another redirect.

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

- **targets**: Every entry of the top-level redirects setting.
- **counting**: One diagnostic per entry whose internal destination equals the source of a different entry. An entry whose destination equals its own source is not reported here. External destinations are never reported.
- **normalization**: Exact string comparison of the paths of the setting.
- **boundary**: A chain of n redirects reports n - 1 entries.
- **anchor**: The configuration file, line 1, column 1.
- **actual**: The source path of the entry.
- **notes**: ["Off at relaxed, on at standard and strict. Where a chain is allowed, the generated redirect page points at the destination written in the setting and is not resolved further."]

### Examples

```json
[
  {
    "level": "relaxed",
    "config": {
      "redirects": {
        "/x/": "/y/",
        "/y/": "/a/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Off at relaxed: a chain passes."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/x/": "/y/",
        "/y/": "/a/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Invalid: the destination of /x/ is itself a source."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/old/": "/a/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Valid: the destination is a page."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/x/": "/y/",
        "/y/": "/z/",
        "/z/": "/a/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": false,
    "count": 2,
    "note": "One diagnostic per source whose destination is a source (/x/ and /y/)."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/x/": "/y/",
        "/y/": "/x/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": false,
    "count": 2,
    "note": "A cycle is also a chain: both sources are reported (site/redirect-valid reports the cycle as well)."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/x/": "/x/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "A self-redirect is not a chain (the destination must be another source); site/redirect-valid reports it."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/x/": "https://other.example/y/",
        "/y/": "/a/"
      },
      "allowExternalRedirects": true
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Valid: an external destination cannot chain."
  },
  {
    "level": "strict",
    "config": {
      "redirects": {
        "/x/": "/y/",
        "/y/": "/a/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "On at strict."
  }
]
```

## site/redirect-valid

- Axis: site
- Stop class: L
- Check stage: site

A redirect source collides with a page, redirects form a cycle, or an internal destination does not exist.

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

- **targets**: Every entry of the top-level redirects setting. The setting is already validated: both sides are site-internal paths of the form "/seg/.../" (segments follow the file naming rule), or the value is an https URL when allowExternalRedirects is true, and a source appears once. Malformed settings are configuration errors (exit code 2), not diagnostics of this rule.
- **counting**: Three independent conditions, each evaluated for every entry and each giving one diagnostic per (source, condition), in the order of the sources by code point and then of the conditions below. (1) Collision: the source equals the URL of a page (the top page is "/"; error pages have no URL; a group directory name is not part of a URL). (2) Cycle: the source lies on a cycle of the graph that follows every internal destination which is itself a source; a source that only leads into a cycle is not on it, and a self-redirect is a cycle. (3) Missing destination: the destination is an internal path that is neither the URL of a page nor a redirect source.
- **normalization**: Paths are compared as the exact strings of the setting (they do not include basePath).
- **boundary**: A destination that is another source is accepted by condition (3); chains are judged by site/redirect-chain only, and the cycle condition catches the chains that never end.
- **anchor**: The configuration file, line 1, column 1.
- **actual**: The source path of the entry.
- **notes**: ["External destinations are never checked for existence.","A source that collides with an asset or a generated file is reported by files/route-conflict, not by this rule."]

### Examples

```json
[
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/old/": "/a/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Valid: the source is free and the destination is a page."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/old/": "/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Valid: the top page is a destination."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/a/": "/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Invalid: the source is the URL of an existing page."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/old/": "/missing/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Invalid: the destination is not a page and not a redirect source."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/a/": "/missing/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": false,
    "count": 2,
    "note": "Both problems are reported separately: source collides with a page, and the destination does not exist."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/x/": "/y/",
        "/y/": "/x/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": false,
    "count": 2,
    "note": "Invalid: a cycle reports every source on it."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/x/": "/x/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Invalid: a redirect to itself is a cycle of length one."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/t/": "/x/",
        "/x/": "/y/",
        "/y/": "/x/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": false,
    "count": 2,
    "note": "Invalid: /t/ only leads into the cycle and is not on it, so only /x/ and /y/ are reported."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/x/": "/y/",
        "/y/": "/a/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Valid for this rule: a chain that ends at a page is allowed here (site/redirect-chain judges chains)."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/old/": "https://other.example/new/"
      },
      "allowExternalRedirects": true
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Valid: an external destination is not checked for existence (the setting allowExternalRedirects must be true)."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/old/": "/a/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "(docs)/old.html": "<title>Old</title>\n<p>Old</p>\n",
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Invalid: a source that equals the URL of a page in a group directory: the group name is not part of the URL."
  },
  {
    "level": "standard",
    "config": {
      "redirects": {
        "/404/": "/"
      }
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "files": {
      "a.html": "<title>A</title>\n<p>A</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Valid: an error page has no URL, so it cannot collide with a source."
  }
]
```

## site/secret-pattern

- Axis: site
- Stop class: C
- Check stage: source

A source file contains text in the shape of a known secret (cloud key, private key header, access token).

### Level defaults

```json
{
  "relaxed": {
    "extraPatterns": []
  },
  "standard": {
    "extraPatterns": []
  },
  "strict": {
    "extraPatterns": []
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "extraPatterns": {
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

- **targets**: Every recognized source file of these types in the source directory, whether or not anything uses it: .html (including layouts, parts, error pages), .css, .js, .svg, .json and .txt. Files of other types are not scanned. A file that cannot be decoded as UTF-8 is skipped, see the normalization.
- **counting**: Matches of the built-in patterns below and of every entry of extraPatterns are collected on the text of each file. Matches are non-overlapping per pattern (global, left to right). Across patterns, matches are sorted by start offset (then longer first, then pattern order: built-ins in the listed order, then extraPatterns in array order) and a match that overlaps an already kept match is dropped. One diagnostic per kept match, so the same value written twice is reported twice and one value matched by two patterns is reported once.
- **normalization**: Every target file is decoded as UTF-8 in fatal mode (an invalid byte sequence is an error, never a replacement character); a file that fails to decode is skipped by this rule (files/utf8 reports it for .html, .css, .js and .svg). A leading byte order mark is removed before scanning for .json and .txt files, which files/utf8 does not check. A .html, .css, .js or .svg file with a byte order mark is a files/utf8 violation and is skipped, as SPEC-65 requires. In the decoded text CRLF is replaced by LF. Nothing else is decoded: HTML character references, JavaScript escapes and JSON escapes are matched as written. Patterns are case-sensitive, without the multiline flag. extraPatterns entries are JavaScript regular expression sources compiled with the u flag; a match of length 0 is ignored. Built-in patterns, in order, with their labels: aws-access-key-id: /(?<![A-Za-z0-9_-])AKIA[0-9A-Z]{16}(?![A-Za-z0-9_-])/u; private-key: /-----BEGIN [A-Z ]*PRIVATE KEY-----/u; github-token: /(?<![A-Za-z0-9_-])ghp_[A-Za-z0-9]{36}(?![A-Za-z0-9_-])/u; github-fine-grained-token: /(?<![A-Za-z0-9_-])github_pat_[A-Za-z0-9_]{22,}/u; slack-token: /(?<![A-Za-z0-9_-])xox[baprs]-[A-Za-z0-9-]{10,}/u; api-secret-key: /(?<![A-Za-z0-9_-])sk-[A-Za-z0-9_-]{20,}/u.
- **boundary**: The built-in patterns for the key and token shapes start at a boundary (the character before must not be a letter, digit, "_" or "-"); the fixed-length shapes (AKIA and ghp_) also end at a boundary. The patterns with an open-ended length (github_pat_, xox*, sk-) take the longest run. A shape that is one character too short does not match.
- **anchor**: The start of the match (line and column in the source file; the column counts Unicode code points); the end is the end of the match.
- **actual**: The label of the pattern that produced the kept match, for example "aws-access-key-id"; for an extra pattern "extra-pattern-<i>" with the zero-based index in extraPatterns. The matched text is never echoed.
- **notes**: ["This is a heuristic for accidents, not a secret scanner: encoded or split secrets are not found.","extraPatterns are added to the built-in patterns; to turn the rule off use the rules setting. Invalid regular expressions are a configuration error.","The values in the examples are placeholders or documentation examples, never real credentials."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>AKIAIOSFODNN7EXAMPLE</p>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: AWS access key ID (this is the example key from the AWS documentation)."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>AKIAIOSFODNN7EXAMPLEX</p>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: the key is followed by another identifier character, so it is not a whole key ID."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>xAKIAIOSFODNN7EXAMPLE</p>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: the key is preceded by an identifier character."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>akiaIOSFODNN7EXAMPLE</p>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: matching is case-sensitive."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>-----BEGIN RSA PRIVATE KEY-----</p>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: a PEM private key header."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>-----BEGIN PRIVATE KEY-----</p>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: the header without an algorithm."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>-----BEGIN PUBLIC KEY-----</p><p>-----BEGIN CERTIFICATE-----</p>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: public keys and certificates are not secrets."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>ghp_0123456789abcdefghijklmnopqrstuvwxyz</p>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: a GitHub token of 36 characters after ghp_ (a placeholder, not a real token)."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>ghp_0123456789abcdefghijklmnopqrstuvwxy</p>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: 35 characters after ghp_."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>ghp_0123456789abcdefghijklmnopqrstuvwxyza</p>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: 37 characters after ghp_ (the match must end at a boundary)."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>github_pat_ABCDEFGHIJKLMNOPQRSTUV</p>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: a fine-grained GitHub token with 22 characters."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>github_pat_ABCDEFGHIJKLMNOPQRSTU</p>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: 21 characters after github_pat_."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>xoxb-1234567890-placeholder</p>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: a Slack token shape (a placeholder)."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>xoxb-123456789</p>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: only 9 characters after xoxb-."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>sk-abcdefghijklmnopqrst</p>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: sk- followed by 20 identifier characters."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>sk-abcdefghijklmnopqrs</p>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: 19 characters after sk-."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p class=\"mask-image-container-wrapper\">x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: \"sk-\" inside a longer identifier (mask-image-container-wrapper) is not a key because it is preceded by an identifier character."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>AKIAIOSFODNN7EXAMPLE and AKIAIOSFODNN7EXAMPLE</p>\n",
    "valid": false,
    "count": 2,
    "note": "The same value twice gives two diagnostics, one per occurrence."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<!-- AKIAIOSFODNN7EXAMPLE -->\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: comments are scanned; the source text is scanned, not the rendered page."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>AKIA&#73;OSFODNN7EXAMPLE</p>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: character references are not decoded."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>AKIAIOSFODNN7EXAMPLE</p><p>sk-abcdefghijklmnopqrst</p>\n",
    "valid": false,
    "count": 2,
    "note": "Two different keys give two diagnostics."
  },
  {
    "level": "standard",
    "options": {
      "extraPatterns": [
        "corp-[0-9]{8}"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<p>corp-12345678</p>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: an extra pattern."
  },
  {
    "level": "standard",
    "options": {
      "extraPatterns": [
        "corp-[0-9]{8}"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<p>corp-1234567</p>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: the extra pattern needs 8 digits."
  },
  {
    "level": "standard",
    "options": {
      "extraPatterns": [
        "AKIA[0-9A-Z]{16}"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<p>AKIAIOSFODNN7EXAMPLE</p>\n",
    "valid": false,
    "count": 1,
    "note": "Overlapping matches count once: the extra pattern matches the same text as the built-in pattern."
  },
  {
    "level": "standard",
    "options": {
      "extraPatterns": [
        "corp-[0-9]{8}"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<p>AKIAIOSFODNN7EXAMPLE</p>\n",
    "valid": false,
    "count": 1,
    "note": "An extra pattern does not switch off the built-in patterns."
  },
  {
    "level": "standard",
    "file": "config.json",
    "input": "{\"awsKey\": \"AKIAIOSFODNN7EXAMPLE\"}\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: a .json file is scanned as UTF-8 text."
  },
  {
    "level": "standard",
    "file": "notes.txt",
    "input": "key=AKIAIOSFODNN7EXAMPLE\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: a .txt file."
  },
  {
    "level": "standard",
    "file": "icon.svg",
    "input": "<svg xmlns=\"http://www.w3.org/2000/svg\"><desc>AKIAIOSFODNN7EXAMPLE</desc></svg>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: an .svg file."
  },
  {
    "level": "standard",
    "file": "config.json",
    "input": "base64:77u/eyJhd3NLZXkiOiAiQUtJQUlPU0ZPRE5ON0VYQU1QTEUifQo=",
    "valid": false,
    "count": 1,
    "note": "Invalid: a byte order mark at the start of a .json file is removed and the file is still scanned."
  },
  {
    "level": "standard",
    "file": "notes.txt",
    "input": "base64:77u/a2V5PUFLSUFJT1NGT0ROTjdFWEFNUExFCg==",
    "valid": false,
    "count": 1,
    "note": "Invalid: a byte order mark at the start of a .txt file is removed and the file is still scanned."
  },
  {
    "level": "standard",
    "file": "a.html",
    "input": "base64:77u/PHA+QUtJQUlPU0ZPRE5ON0VYQU1QTEU8L3A+Cg==",
    "valid": true,
    "count": 0,
    "note": "Valid for this rule: an .html file with a byte order mark is a files/utf8 violation and is not scanned here."
  },
  {
    "level": "standard",
    "file": "config.json",
    "input": "base64:eyJhd3NLZXkiOiAiQUtJQUlPU0ZPRE5ON0VYQU1QTEUiLCAieCI6ICL/In0K",
    "valid": true,
    "count": 0,
    "note": "Valid for this rule: a file that fails the fatal UTF-8 decode is skipped, even though it holds a key shape before the invalid byte."
  },
  {
    "level": "standard",
    "file": "notes.md",
    "input": "AKIAIOSFODNN7EXAMPLE\n",
    "valid": true,
    "count": 0,
    "note": "Valid for this rule: other extensions such as .md are not scanned."
  },
  {
    "level": "standard",
    "config": {
      "globalCss": [
        "site.css"
      ]
    },
    "file": "site.css",
    "input": "/* AKIAIOSFODNN7EXAMPLE */\n.a { margin: 0; }\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: a CSS file."
  },
  {
    "level": "standard",
    "config": {
      "globalJs": [
        "site.js"
      ]
    },
    "file": "site.js",
    "input": "var k = \"AKIAIOSFODNN7EXAMPLE\";\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: a JS file."
  },
  {
    "level": "standard",
    "file": "_parts/unused.html",
    "input": "<p>AKIAIOSFODNN7EXAMPLE</p>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: a part that no page includes is scanned too."
  },
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>AKIAIOSFODNN7EXAMPLE</p>\n",
    "valid": false,
    "count": 1,
    "note": "On at relaxed."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>AKIAIOSFODNN7EXAMPLE</p>\n",
    "valid": false,
    "count": 1,
    "note": "On at strict."
  }
]
```

## site/site-url-https

- Axis: site
- Stop class: O
- Check stage: site

The siteUrl setting does not use https.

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

- **targets**: The top-level siteUrl setting, which has already been validated and normalized (a lower-case origin of the form "https://host[:port]" or "http://host[:port]", with no path and no default port; anything else is a configuration error and never reaches this rule).
- **counting**: At most one diagnostic.
- **normalization**: None. Only the normalized form reaches this rule, so the scheme is already lower case and no parsing or case folding is done.
- **boundary**: Only the scheme matters: a value that does not start with "https:" (that is, "http:") is reported and "https:" passes, regardless of host or port.
- **anchor**: The configuration file, line 1, column 1.
- **actual**: "http:"
- **expected**: "https:"
- **notes**: ["Off at relaxed, on at standard and strict."]

### Examples

```json
[
  {
    "level": "relaxed",
    "config": {
      "siteUrl": "http://docs.internal"
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "valid": true,
    "count": 0,
    "note": "Off at relaxed: an http siteUrl passes."
  },
  {
    "level": "standard",
    "config": {
      "siteUrl": "http://docs.internal"
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "valid": false,
    "count": 1,
    "note": "On at standard: an http siteUrl is reported."
  },
  {
    "level": "standard",
    "config": {
      "siteUrl": "http://localhost:3000"
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "valid": false,
    "count": 1,
    "note": "localhost is not special: switch the rule off to use it."
  },
  {
    "level": "standard",
    "config": {
      "siteUrl": "https://docs.example.com"
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: https."
  },
  {
    "level": "strict",
    "config": {
      "siteUrl": "http://docs.internal"
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "valid": false,
    "count": 1,
    "note": "On at strict."
  },
  {
    "level": "strict",
    "config": {
      "siteUrl": "https://docs.example.com:8443"
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: https with a port."
  }
]
```

## site/todo-marker

- Axis: site
- Stop class: C
- Check stage: source

Text or an attribute value in a source HTML file contains a TODO-style marker.

### Level defaults

```json
{
  "relaxed": null,
  "standard": null,
  "strict": {
    "markers": [
      "TODO",
      "FIXME",
      "XXX"
    ]
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "markers": {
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

- **targets**: Every recognized source .html file (pages, layouts, parts, error pages, and parts that no page includes): every text node and every attribute value of every element, including the content of <template> (all HTML is parsed with scripting disabled, so the content of <noscript> is examined too). Comments are not examined. CSS, JS and other files are not examined.
- **counting**: One diagnostic per text node or attribute value that contains at least one marker, however many markers it contains.
- **normalization**: Text and attribute values are the values after the HTML parser decoded character references. A marker is a literal string (not a pattern) matched case-sensitively. It matches only where the character before and the character after are not ASCII letters, digits or "_" (a marker at the start or end of the value is bounded by the edge).
- **boundary**: "TODO", "TODO:" and "TODO-12" match; "TODOS", "XXXL", "TODO_1" and "todo" do not. A markers list replaces the default list as a whole; an empty list reports nothing.
- **anchor**: The start of the text node, or the start of the attribute (its name), in the source file.
- **actual**: The first marker found in the value (by position, then by order in markers).
- **notes**: ["Default markers: TODO, FIXME, XXX. The rule is off at relaxed and standard and on at strict."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>TODO write this</p>\n",
    "valid": true,
    "count": 0,
    "note": "Off at relaxed."
  },
  {
    "level": "standard",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>TODO write this</p>\n",
    "valid": true,
    "count": 0,
    "note": "Off at standard."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>TODO write this</p>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: a marker in the text."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>FIXME</p>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: FIXME."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>XXX</p>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: XXX."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"/a.png\" alt=\"TODO describe\">\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: a marker in an attribute value."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>done</p><!-- TODO remove the old markup -->\n",
    "valid": true,
    "count": 0,
    "note": "Valid: comments are not examined."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>todo and Todo</p>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: matching is case-sensitive."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>TODOS and XXXL and TODO_1</p>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: the marker must not be adjacent to a letter, digit or underscore."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>TODO: write this, TODO-12, (FIXME)</p>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: punctuation is a boundary; one diagnostic per text node even with several markers."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>T&#79;DO</p>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: character references are decoded before matching."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>TODO</p><p>FIXME</p>\n",
    "valid": false,
    "count": 2,
    "note": "Two text nodes give two diagnostics."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<img src=\"/a.png\" alt=\"TODO\" title=\"FIXME\">\n",
    "valid": false,
    "count": 2,
    "note": "Two attributes give two diagnostics."
  },
  {
    "level": "strict",
    "options": {
      "markers": [
        "HACK"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<p>TODO</p>\n",
    "valid": true,
    "count": 0,
    "note": "With markers [\"HACK\"] the default markers are replaced, not extended."
  },
  {
    "level": "strict",
    "options": {
      "markers": [
        "HACK"
      ]
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<p>HACK</p>\n",
    "valid": false,
    "count": 1,
    "note": "Configured marker HACK."
  },
  {
    "level": "strict",
    "options": {
      "markers": []
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<p>TODO</p>\n",
    "valid": true,
    "count": 0,
    "note": "An empty markers list reports nothing."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<p>ok</p>\n",
    "valid": true,
    "count": 0,
    "note": "Valid: no marker."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>TODO</title><p>ok</p>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: the title text is output text."
  },
  {
    "level": "strict",
    "file": "_parts/unused.html",
    "input": "<p>TODO</p>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: a part that no page includes is checked too (the rule looks at all source HTML files)."
  },
  {
    "level": "strict",
    "file": "layout.html",
    "input": "<!doctype html>\n<html lang=\"en\">\n<head>\n<title>%s | Example</title>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n</head>\n<body>\n<a href=\"#main\">Skip to main content</a>\n<main id=\"main\">\n<kumito-slot></kumito-slot>\n<p>TODO</p>\n</main>\n</body>\n</html>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: a layout is a source HTML file and is checked once, however many pages use it."
  },
  {
    "level": "strict",
    "file": "index.html",
    "input": "<title>Home</title>\n<noscript><p>TODO</p></noscript>\n",
    "valid": false,
    "count": 1,
    "note": "Invalid: the content of noscript is examined as elements."
  },
  {
    "level": "strict",
    "file": "site.css",
    "input": "/* TODO */\n.a { margin: 0; }\n",
    "valid": true,
    "count": 0,
    "note": "Valid: only HTML files are examined."
  }
]
```
