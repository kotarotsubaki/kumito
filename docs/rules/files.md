# files rules

## files/allowed-ext

- Axis: files
- Stop class: O
- Check stage: source

A file has an extension that is not in the allowed list (relaxed: any extension; standard: the strict list plus woff, mp4, webm, mp3, ogg, txt, json, csv, zip).

### Level defaults

```json
{
  "relaxed": {
    "allow": [
      "*"
    ]
  },
  "standard": {
    "allow": [
      "html",
      "css",
      "js",
      "png",
      "jpg",
      "jpeg",
      "webp",
      "avif",
      "gif",
      "svg",
      "ico",
      "woff2",
      "pdf",
      "woff",
      "mp4",
      "webm",
      "mp3",
      "ogg",
      "txt",
      "json",
      "csv",
      "zip"
    ]
  },
  "strict": {
    "allow": [
      "html",
      "css",
      "js",
      "png",
      "jpg",
      "jpeg",
      "webp",
      "avif",
      "gif",
      "svg",
      "ico",
      "woff2",
      "pdf"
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
        "pattern": "^(\\*|[a-z0-9]+)$"
      }
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Every file, except .mjs, .cjs, .ts and .jsx files (reported by js/entry-policy only).
- **counting**: One diagnostic per file.
- **normalization**: The extension is the text after the last '.' of the file name, compared exactly (lowercase) against allow entries written without a dot. A file without '.' has an empty extension and is never allowed, except when allow contains '*'. The entry '*' allows every extension including none; it is the relaxed default.
- **boundary**: Not applicable.
- **anchor**: The file: {file, start 1:1, end 1:1}.
- **actual**: The extension without its dot (empty string when there is none).
- **expected**: The allowed extensions in code point order, joined by ', '.
- **notes**: ["Setting allow replaces the whole list of the level.","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "a.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "valid": true,
    "count": 0,
    "note": "Allowed image."
  },
  {
    "level": "strict",
    "file": "a.woff",
    "input": "base64:AA==",
    "valid": false,
    "count": 1,
    "note": "woff is allowed only at standard and relaxed."
  },
  {
    "level": "strict",
    "file": "a.txt",
    "input": "x",
    "valid": false,
    "count": 1,
    "note": "txt is allowed only at standard and relaxed."
  },
  {
    "level": "strict",
    "file": "LICENSE",
    "input": "x",
    "valid": false,
    "count": 1,
    "note": "No extension."
  },
  {
    "level": "strict",
    "file": "a.exe",
    "input": "base64:TVo=",
    "valid": false,
    "count": 1,
    "note": "Unknown extension."
  },
  {
    "level": "strict",
    "file": "a.mjs",
    "input": "export {};\n",
    "valid": true,
    "count": 0,
    "note": "Reported by js/entry-policy only."
  },
  {
    "level": "strict",
    "options": {
      "allow": [
        "html",
        "css",
        "txt"
      ]
    },
    "file": "a.txt",
    "input": "x",
    "valid": true,
    "count": 0,
    "note": "Allowed through the allow option."
  },
  {
    "level": "strict",
    "options": {
      "allow": [
        "html",
        "css"
      ]
    },
    "file": "a.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "valid": false,
    "count": 1,
    "note": "allow replaces the list, so png is no longer allowed (html and css stay allowed for the base files)."
  },
  {
    "level": "standard",
    "file": "a.txt",
    "input": "x",
    "valid": true,
    "count": 0,
    "note": "txt is allowed at standard."
  },
  {
    "level": "standard",
    "file": "a.zip",
    "input": "base64:UEs=",
    "valid": true,
    "count": 0,
    "note": "zip is allowed at standard."
  },
  {
    "level": "standard",
    "file": "a.exe",
    "input": "base64:TVo=",
    "valid": false,
    "count": 1,
    "note": "Unknown at standard."
  },
  {
    "level": "relaxed",
    "file": "a.exe",
    "input": "base64:TVo=",
    "valid": true,
    "count": 0,
    "note": "Any extension at relaxed."
  },
  {
    "level": "relaxed",
    "file": "LICENSE",
    "input": "x",
    "valid": true,
    "count": 0,
    "note": "No extension at relaxed."
  }
]
```

## files/asset-location

- Axis: files
- Stop class: O
- Check stage: site

Where assets (files other than html, css and js) may be placed: anywhere; shared assets under the assets folder and single-page assets next to their page or under the assets folder; or everything under the assets folder.

### Level defaults

```json
{
  "relaxed": {
    "mode": "anywhere",
    "dir": "assets",
    "rootAllow": [
      "favicon.ico"
    ]
  },
  "standard": {
    "mode": "anywhere",
    "dir": "assets",
    "rootAllow": [
      "favicon.ico"
    ]
  },
  "strict": {
    "mode": "colocated-and-shared",
    "dir": "assets",
    "rootAllow": [
      "favicon.ico"
    ]
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "mode": {
      "enum": [
        "anywhere",
        "colocated-and-shared",
        "central"
      ]
    },
    "dir": {
      "type": "string",
      "pattern": "^[a-z0-9]+(-[a-z0-9]+)*(/[a-z0-9]+(-[a-z0-9]+)*)*$"
    },
    "rootAllow": {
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

- **targets**: Assets (files that are not .html, .css or .js) that are referenced at least once, except assets whose srcDir-relative path is listed in rootAllow. Unreferenced assets are reported only by files/unused-asset.
- **counting**: One diagnostic per misplaced asset. Asset references are collected statically from every source file (pages, error pages, layouts, parts, CSS and JS), whether or not that file is itself used: HTML is parsed with scripting disabled and every element is scanned, including the content of noscript and template; HTML attributes per the reference table (href of a, area and link; src and srcset (each URL) of img and source; src and poster of video; src of audio and track; content of meta property="og:image"), CSS url() tokens and the quoted strings of image-set() and -webkit-image-set(), and JavaScript string literals (a template literal without expressions counts as a string literal) found by the shared reference extractor. A file reported by files/utf8, css/syntax or js/syntax contributes no references (SPEC-65). Only references that start with a single '/' are collected; the value is cut at the first '?' or '#', percent-decoded as UTF-8 and matched to the asset whose output path (source path without Route Group folders) is equal. form action and formaction are not asset references. A single-page asset is referenced by exactly one page: its references come only from that page's HTML (before composition) or from the CSS file of the same name in the same folder as that page; error pages count as pages. Every other referenced asset is shared (referenced by a layout, a part, a global CSS file, any other CSS or JS file, or by two or more pages).
- **normalization**: 'dir' is a path of name-grammar segments, resolved against srcDir (default 'assets', meaning srcDir/assets/); an asset is 'under dir' when its path starts with '<dir>/'. A folder with the same name inside a Route Group folder is not srcDir/<dir>. 'Same folder as the page' means the asset's parent folder is exactly the folder that contains the page's HTML file (a page guide.html in docs/ has the folder docs/; the page docs/guide/index.html has the folder docs/guide/); sub-folders do not qualify. rootAllow entries are matched as exact srcDir-relative paths.
- **boundary**: mode 'anywhere': no violations. mode 'colocated-and-shared': a shared asset must be under dir; a single-page asset must be under dir or in the same folder as its page. mode 'central': every referenced asset must be under dir.
- **anchor**: The asset: {file, start 1:1, end 1:1}.
- **actual**: The asset's srcDir-relative path.
- **expected**: 'under <dir>/' for shared assets (and in 'central'); 'under <dir>/ or in the same folder as <page path>' for single-page assets in 'colocated-and-shared'.
- **notes**: ["The default rootAllow is ['favicon.ico']; setting rootAllow replaces the list, it does not extend it.","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "docs/pic.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "files": {
      "docs/guide.html": "<img src=\"/docs/pic.png\" alt=\"\">\n"
    },
    "valid": true,
    "count": 0,
    "note": "Single-page asset next to its page."
  },
  {
    "level": "strict",
    "file": "docs/img/pic.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "files": {
      "docs/guide.html": "<img src=\"/docs/img/pic.png\" alt=\"\">\n"
    },
    "valid": false,
    "count": 1,
    "note": "A sub-folder is not the same folder as the page."
  },
  {
    "level": "strict",
    "file": "assets/pic.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "files": {
      "docs/guide.html": "<img src=\"/assets/pic.png\" alt=\"\">\n"
    },
    "valid": true,
    "count": 0,
    "note": "Under assets/."
  },
  {
    "level": "strict",
    "file": "pic.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "files": {
      "a.html": "<img src=\"/pic.png\" alt=\"\">\n",
      "b.html": "<img src=\"/pic.png\" alt=\"\">\n"
    },
    "valid": false,
    "count": 1,
    "note": "Referenced by two pages, so shared; it is not under assets/."
  },
  {
    "level": "strict",
    "file": "docs/pic.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "files": {
      "docs/layout.html": "<img src=\"/docs/pic.png\" alt=\"\"><kumito-slot></kumito-slot>\n",
      "docs/a.html": "<p>x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Referenced from a layout in docs, so shared and misplaced."
  },
  {
    "level": "strict",
    "file": "docs/pic.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "files": {
      "docs/guide.html": "<p>x</p>\n",
      "docs/guide.css": ".a{background:url(/docs/pic.png)}\n"
    },
    "valid": true,
    "count": 0,
    "note": "Referenced only by the same-named CSS of the page, so single-page."
  },
  {
    "level": "strict",
    "file": "docs/unused.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "valid": true,
    "count": 0,
    "note": "Unreferenced: reported by files/unused-asset instead."
  },
  {
    "level": "strict",
    "file": "favicon.ico",
    "input": "base64:AAABAAEAAAAAAAAAAAAAAAAAAAAAAA==",
    "files": {
      "a.html": "<link rel=\"icon\" href=\"/favicon.ico\">\n"
    },
    "valid": true,
    "count": 0,
    "note": "Default rootAllow."
  },
  {
    "level": "strict",
    "options": {
      "mode": "central"
    },
    "file": "docs/pic.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "files": {
      "docs/guide.html": "<img src=\"/docs/pic.png\" alt=\"\">\n"
    },
    "valid": false,
    "count": 1,
    "note": "Mode 'central' requires assets/ even for single-page assets."
  },
  {
    "level": "strict",
    "file": "(g)/assets/pic.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "files": {
      "a.html": "<img src=\"/assets/pic.png\" alt=\"\">\n",
      "b.html": "<img src=\"/assets/pic.png\" alt=\"\">\n"
    },
    "valid": false,
    "count": 1,
    "note": "Only srcDir/assets counts, not a group's assets folder (shared)."
  },
  {
    "level": "standard",
    "file": "x/pic.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "files": {
      "a.html": "<img src=\"/x/pic.png\" alt=\"\">\n",
      "b.html": "<img src=\"/x/pic.png\" alt=\"\">\n"
    },
    "valid": true,
    "count": 0,
    "note": "Default mode 'anywhere' at standard."
  },
  {
    "level": "relaxed",
    "file": "x/pic.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "files": {
      "a.html": "<img src=\"/x/pic.png\" alt=\"\">\n",
      "b.html": "<img src=\"/x/pic.png\" alt=\"\">\n"
    },
    "valid": true,
    "count": 0,
    "note": "Default mode 'anywhere' at relaxed."
  },
  {
    "level": "strict",
    "file": "docs/pic.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "files": {
      "docs/layout.html": "<template><img src=\"/docs/pic.png\" alt=\"\"></template><kumito-slot></kumito-slot>\n",
      "docs/a.html": "<p>x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Referenced from a template in a layout, so shared and misplaced: template content is scanned."
  },
  {
    "level": "strict",
    "file": "docs/pic.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "files": {
      "global.css": "body {\n  background: image-set(\"/docs/pic.png\" 1x);\n}\n"
    },
    "valid": false,
    "count": 1,
    "note": "image-set() strings are references; used by the global CSS file, so shared and misplaced."
  },
  {
    "level": "strict",
    "file": "docs/pic.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "files": {
      "global.css": "body {\n  background: url(/docs/pic.png)\n"
    },
    "valid": true,
    "count": 0,
    "note": "The only reference is in a CSS file with a syntax error, which contributes no references: unreferenced, left to files/unused-asset."
  }
]
```

## files/case-collision

- Axis: files
- Stop class: L
- Check stage: site

Two files or folders whose paths differ only by letter case.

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

- **targets**: All files and folders in srcDir (symbolic links included, by link name).
- **counting**: Entries are grouped by a key; each group of two or more entries is a collision. For each group, one diagnostic is reported for every entry after the first in code point order of the original path.
- **normalization**: Key = the full srcDir-relative path, NFC-normalized, then lowercased with String.prototype.toLowerCase.
- **boundary**: Entries with identical original paths cannot exist. A group is skipped when the key of its members' parent folder is itself a collision group (the collision is reported once, at the shallowest level).
- **anchor**: The second and later entries of the group: locations are [that entry, the first entry in code point order]; the primary location is the later entry, {file, start 1:1, end 1:1}.
- **actual**: The path of the reported entry.
- **expected**: A path that is unique after case folding.
- **notes**: ["Fixtures are an in-memory listing, because a case-insensitive file system cannot hold both entries.","Output path conflicts are reported by files/route-conflict, not here.","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "a.html",
    "input": "<p>x</p>\n",
    "files": {
      "A.html": "<p>x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Entries A.html and a.html collide; the later one (a.html) is primary."
  },
  {
    "level": "strict",
    "file": "docs/a.html",
    "input": "<p>x</p>\n",
    "files": {
      "Docs/a.html": "<p>x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Folders Docs and docs collide; their children are not reported again, so exactly one diagnostic."
  },
  {
    "level": "strict",
    "file": "a.html",
    "input": "<p>x</p>\n",
    "files": {
      "b.html": "<p>x</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Different names do not collide."
  },
  {
    "level": "strict",
    "file": "a.html",
    "input": "<p>x</p>\n",
    "files": {
      "A.html": "<p>x</p>\n",
      "a.HTML": "<p>x</p>\n"
    },
    "valid": false,
    "count": 2,
    "note": "Three entries: the second and third are reported."
  }
]
```

## files/content-type

- Axis: files
- Stop class: L
- Check stage: source

A file's extension does not match its content (for example a .png without a PNG signature).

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

- **targets**: Files with these exact lowercase extensions: png, jpg, jpeg, gif, webp, avif, ico, woff2, pdf, mp4, webm, mp3, ogg, svg. Other extensions (woff, zip, txt, json, csv, html, css, js, ...) are not checked. For svg the file must decode as UTF-8 (otherwise files/utf8 reports and this rule skips it); it passes when it parses as well-formed XML 1.0 with namespaces, and its root element has local name 'svg' in the namespace http://www.w3.org/2000/svg. Entity declarations are not expanded and external entities are never loaded.
- **counting**: One diagnostic per file. A signature is checked against the raw bytes at fixed offsets, never by searching, except where stated (webm).
- **normalization**: Byte values are compared exactly; text signatures are ASCII and case-sensitive. png: bytes 0-7 = 89 50 4E 47 0D 0A 1A 0A and bytes 12-15 = 49 48 44 52 (IHDR); minimum length 16. jpg and jpeg: bytes 0-2 = FF D8 FF; minimum length 4. gif: bytes 0-5 = 'GIF87a' or 'GIF89a'; minimum length 13. webp: bytes 0-3 = 'RIFF', bytes 8-11 = 'WEBP', bytes 12-15 = 'VP8 ' or 'VP8L' or 'VP8X'; minimum length 16. avif and mp4 (ISO base media): minimum length 16; bytes 4-7 = 'ftyp'; the box size is the big-endian uint32 at bytes 0-3 and must satisfy 16 <= size <= file length (size 0 and 1 fail); the brands are the major brand (bytes 8-11) and every 4-byte compatible brand at offsets 16, 20, ... while offset+4 <= size (bytes 12-15, the minor version, are ignored). avif passes when any brand is 'avif' or 'avis'. mp4 passes when any brand is one of isom, iso2, iso3, iso4, iso5, iso6, mp41, mp42, avc1, dash, 'M4V ' (with a trailing space). webm: bytes 0-3 = 1A 45 DF A3 and the 7-byte sequence 42 82 84 77 65 62 6D (DocType 'webm') occurs within the first 64 bytes (or the whole file if shorter). mp3: either an ID3v2 header (length >= 10, bytes 0-2 = 'ID3', byte 3 is 02, 03 or 04, bytes 6-9 are each < 0x80) or an MPEG Layer III frame header at offset 0 (length >= 4; byte0 = FF; (byte1 & E0) = E0; version bits (byte1 >> 3) & 3 != 1; layer bits (byte1 >> 1) & 3 = 1; (byte2 >> 4) != F; (byte2 >> 2) & 3 != 3). ogg: bytes 0-3 = 'OggS' and byte 4 = 00; minimum length 27. pdf: bytes 0-4 = '%PDF-', byte 5 is '1' or '2', byte 6 is '.', byte 7 is an ASCII digit; minimum length 8 (offset 0 only). ico: bytes 0-3 = 00 00 01 00, the little-endian uint16 at bytes 4-5 (image count) is >= 1, and length >= 6 + 16 * count. woff2: bytes 0-3 = 'wOF2' (77 4F 46 32); minimum length 48. svg: see targets.
- **boundary**: A file shorter than the stated minimum length fails.
- **anchor**: The whole file: {file, start 1:1, end 1:1}.
- **actual**: For binary formats, the first up to 8 bytes as lowercase hex separated by spaces (for example '3c 70 3e'); for svg one of 'not well-formed XML', 'root element is <name>', 'wrong namespace'.
- **expected**: 'valid <ext> signature' for binary formats; 'svg root element in the SVG namespace' for svg.
- **notes**: ["A 0-byte file with a checked extension fails (it is also reported by files/empty).","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "a.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "valid": true,
    "count": 0,
    "note": "Minimal PNG header, 16 bytes."
  },
  {
    "level": "strict",
    "file": "a.png",
    "input": "base64:iVBORw0KGgoAAAANSUhE",
    "valid": false,
    "count": 1,
    "note": "One byte short of the minimum length."
  },
  {
    "level": "strict",
    "file": "a.png",
    "input": "<p>not a png</p>",
    "valid": false,
    "count": 1,
    "note": "Text in a .png."
  },
  {
    "level": "strict",
    "file": "a.jpg",
    "input": "base64:/9j/4A==",
    "valid": true,
    "count": 0,
    "note": "JPEG start."
  },
  {
    "level": "strict",
    "file": "a.jpeg",
    "input": "base64:/9j/",
    "valid": false,
    "count": 1,
    "note": "Three bytes: below the minimum length 4."
  },
  {
    "level": "strict",
    "file": "a.gif",
    "input": "base64:R0lGODlhAAAAAAAAAA==",
    "valid": true,
    "count": 0,
    "note": "GIF header with logical screen descriptor."
  },
  {
    "level": "strict",
    "file": "a.webp",
    "input": "base64:UklGRgAAAABXRUJQVlA4IA==",
    "valid": true,
    "count": 0,
    "note": "RIFF/WEBP with VP8 chunk."
  },
  {
    "level": "strict",
    "file": "a.webp",
    "input": "base64:UklGRgAAAABXQVZFZm10IA==",
    "valid": false,
    "count": 1,
    "note": "RIFF that is WAVE."
  },
  {
    "level": "strict",
    "file": "a.avif",
    "input": "base64:AAAAGGZ0eXBhdmlmAAAAAGF2aWZtaWYx",
    "valid": true,
    "count": 0,
    "note": "AVIF major brand."
  },
  {
    "level": "strict",
    "file": "a.avif",
    "input": "base64:AAAAGGZ0eXBtaWYxAAAAAG1pYWZhdmlm",
    "valid": true,
    "count": 0,
    "note": "AVIF found in compatible brands."
  },
  {
    "level": "strict",
    "file": "a.avif",
    "input": "base64:AAAAFGZ0eXBpc29tAAAAAG1wNDE=",
    "valid": false,
    "count": 1,
    "note": "An MP4 named .avif."
  },
  {
    "level": "strict",
    "file": "a.mp4",
    "input": "base64:AAAAFGZ0eXBpc29tAAAAAG1wNDE=",
    "valid": true,
    "count": 0,
    "note": "MP4 brands."
  },
  {
    "level": "strict",
    "file": "a.mp4",
    "input": "base64:AAAAFGZ0eXBhdmlmAAAAAG1pZjE=",
    "valid": false,
    "count": 1,
    "note": "An AVIF named .mp4."
  },
  {
    "level": "strict",
    "file": "a.mp4",
    "input": "base64:AAAAQGZ0eXBpc29tAAAAAG1wNDE=",
    "valid": false,
    "count": 1,
    "note": "Box size larger than the file."
  },
  {
    "level": "strict",
    "file": "a.webm",
    "input": "base64:GkXfo59ChoEBQoKEd2VibQ==",
    "valid": true,
    "count": 0,
    "note": "EBML header with DocType webm."
  },
  {
    "level": "strict",
    "file": "a.webm",
    "input": "base64:GkXfo59CgohtYXRyb3NrYQ==",
    "valid": false,
    "count": 1,
    "note": "Matroska, not WebM."
  },
  {
    "level": "strict",
    "file": "a.mp3",
    "input": "base64:SUQzBAAAAAAAAA==",
    "valid": true,
    "count": 0,
    "note": "ID3v2 header."
  },
  {
    "level": "strict",
    "file": "a.mp3",
    "input": "base64://uQAA==",
    "valid": true,
    "count": 0,
    "note": "MPEG-1 Layer III frame header."
  },
  {
    "level": "strict",
    "file": "a.mp3",
    "input": "base64://vwAA==",
    "valid": false,
    "count": 1,
    "note": "Bitrate index 15 is invalid."
  },
  {
    "level": "strict",
    "file": "a.ogg",
    "input": "base64:T2dnUwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    "valid": true,
    "count": 0,
    "note": "27-byte Ogg page header."
  },
  {
    "level": "strict",
    "file": "a.ogg",
    "input": "base64:T2dnUwAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
    "valid": false,
    "count": 1,
    "note": "26 bytes: below the minimum."
  },
  {
    "level": "strict",
    "file": "a.pdf",
    "input": "%PDF-1.7\n",
    "valid": true,
    "count": 0,
    "note": "PDF header."
  },
  {
    "level": "strict",
    "file": "a.pdf",
    "input": "%PDF-9.9\n",
    "valid": false,
    "count": 1,
    "note": "Major version must be 1 or 2."
  },
  {
    "level": "strict",
    "file": "a.ico",
    "input": "base64:AAABAAEAAAAAAAAAAAAAAAAAAAAAAA==",
    "valid": true,
    "count": 0,
    "note": "One icon entry: 6 + 16 bytes."
  },
  {
    "level": "strict",
    "file": "a.ico",
    "input": "base64:AAABAAEAAAAAAAAAAAAAAAAAAAAA",
    "valid": false,
    "count": 1,
    "note": "Directory entry truncated."
  },
  {
    "level": "strict",
    "file": "a.woff2",
    "input": "base64:d09GMgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    "valid": true,
    "count": 0,
    "note": "48-byte header."
  },
  {
    "level": "strict",
    "file": "a.woff",
    "input": "anything",
    "valid": true,
    "count": 0,
    "note": "woff is not checked."
  },
  {
    "level": "strict",
    "file": "a.zip",
    "input": "anything",
    "valid": true,
    "count": 0,
    "note": "zip is not checked."
  },
  {
    "level": "strict",
    "file": "a.svg",
    "input": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"1\" height=\"1\"><rect width=\"1\" height=\"1\"/></svg>\n",
    "valid": true,
    "count": 0,
    "note": "SVG with the SVG namespace."
  },
  {
    "level": "strict",
    "file": "a.svg",
    "input": "<svg width=\"1\"/>\n",
    "valid": false,
    "count": 1,
    "note": "Root element without the SVG namespace."
  },
  {
    "level": "strict",
    "file": "a.svg",
    "input": "<html xmlns=\"http://www.w3.org/1999/xhtml\"/>\n",
    "valid": false,
    "count": 1,
    "note": "Wrong root element."
  },
  {
    "level": "strict",
    "file": "a.svg",
    "input": "<svg xmlns=\"http://www.w3.org/2000/svg\"><g></svg>\n",
    "valid": false,
    "count": 1,
    "note": "Not well-formed."
  }
]
```

## files/dir-depth

- Axis: files
- Stop class: O
- Check stage: source

The physical depth of a source folder exceeds the limit.

### Level defaults

```json
{
  "relaxed": {
    "max": 16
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

- **targets**: Every real folder in srcDir (Route Group folders and the _parts folder included; the source root is depth 0; linked folders are not folders).
- **counting**: Depth = the number of folders on the path from srcDir to the folder: 'a' is 1, 'a/b' is 2. One diagnostic per folder deeper than max (its sub-folders are reported separately).
- **normalization**: Not applicable.
- **boundary**: Depth equal to max passes.
- **anchor**: The folder: {file: folder path, start 1:1, end 1:1}.
- **actual**: The depth as a number string.
- **expected**: '<= ' followed by the limit.
- **notes**: ["Folders count even when empty or containing only ignored entries.","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "x.html",
    "input": "<p>x</p>\n",
    "files": {
      "d1/d2/d3/d4/d5/d6/d7/d8/d9/d10/d11/d12/d13/d14/d15/d16/p.html": "<p>x</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Deepest folder at depth 16."
  },
  {
    "level": "relaxed",
    "file": "x.html",
    "input": "<p>x</p>\n",
    "files": {
      "d1/d2/d3/d4/d5/d6/d7/d8/d9/d10/d11/d12/d13/d14/d15/d16/d17/p.html": "<p>x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Deepest folder at depth 17, one over: only that folder is reported."
  },
  {
    "level": "standard",
    "file": "x.html",
    "input": "<p>x</p>\n",
    "files": {
      "d1/d2/d3/d4/d5/d6/d7/d8/d9/d10/p.html": "<p>x</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Deepest folder at depth 10."
  },
  {
    "level": "standard",
    "file": "x.html",
    "input": "<p>x</p>\n",
    "files": {
      "d1/d2/d3/d4/d5/d6/d7/d8/d9/d10/d11/p.html": "<p>x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Deepest folder at depth 11, one over: only that folder is reported."
  },
  {
    "level": "strict",
    "file": "x.html",
    "input": "<p>x</p>\n",
    "files": {
      "d1/d2/d3/d4/d5/d6/p.html": "<p>x</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Deepest folder at depth 6."
  },
  {
    "level": "strict",
    "file": "x.html",
    "input": "<p>x</p>\n",
    "files": {
      "d1/d2/d3/d4/d5/d6/d7/p.html": "<p>x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Deepest folder at depth 7, one over: only that folder is reported."
  },
  {
    "level": "strict",
    "file": "x.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Files in the root add no depth."
  }
]
```

## files/dir-entries

- Axis: files
- Stop class: O
- Check stage: site

A folder contains more direct entries (files and folders) than the limit.

### Level defaults

```json
{
  "relaxed": {
    "max": 500
  },
  "standard": {
    "max": 60
  },
  "strict": {
    "max": 30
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

- **targets**: Every real folder, including the source root.
- **counting**: Count = the number of direct children (files, folders and symbolic links) after the file listing rules. Files matched by files/junk are not counted. One diagnostic per folder above max.
- **normalization**: Not applicable.
- **boundary**: Count equal to max passes.
- **anchor**: The folder: {file: folder path (srcDir for the root), start 1:1, end 1:1}.
- **actual**: The count as a number string.
- **expected**: '<= ' followed by the limit.
- **notes**: ["Children are not counted recursively.","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "docs/",
    "input": "directory:",
    "filesGenerated": {
      "template": "docs/p-{n}.html",
      "count": 30,
      "content": "<p>x</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "30 entries in docs."
  },
  {
    "level": "strict",
    "file": "docs/",
    "input": "directory:",
    "filesGenerated": {
      "template": "docs/p-{n}.html",
      "count": 31,
      "content": "<p>x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "31 entries."
  },
  {
    "level": "standard",
    "file": "docs/",
    "input": "directory:",
    "filesGenerated": {
      "template": "docs/p-{n}.html",
      "count": 60,
      "content": "<p>x</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "60 entries."
  },
  {
    "level": "standard",
    "file": "docs/",
    "input": "directory:",
    "filesGenerated": {
      "template": "docs/p-{n}.html",
      "count": 61,
      "content": "<p>x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "61 entries."
  },
  {
    "level": "relaxed",
    "file": "docs/",
    "input": "directory:",
    "filesGenerated": {
      "template": "docs/p-{n}.html",
      "count": 500,
      "content": "<p>x</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "500 entries."
  },
  {
    "level": "relaxed",
    "file": "docs/",
    "input": "directory:",
    "filesGenerated": {
      "template": "docs/p-{n}.html",
      "count": 501,
      "content": "<p>x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "501 entries."
  },
  {
    "level": "strict",
    "file": "docs/",
    "input": "directory:",
    "filesGenerated": {
      "template": "docs/sub-{n}/index.html",
      "count": 30,
      "content": "<p>x</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Sub-folders count as one entry each, not their content."
  },
  {
    "level": "strict",
    "options": {
      "max": 7
    },
    "file": "a.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "The root holds the 6 base entries (layout.html, global.css, index.html, guide.html, about.html, 404.html) plus a.html: 7."
  },
  {
    "level": "strict",
    "options": {
      "max": 6
    },
    "file": "a.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "The root holds 7 entries, one over the limit 6."
  },
  {
    "level": "strict",
    "options": {
      "max": 2
    },
    "file": "docs/a.html",
    "input": "<p>x</p>\n",
    "files": {
      "docs/b.html": "<p>x</p>\n",
      "docs/link.html": "symlink:a.html"
    },
    "valid": false,
    "count": 1,
    "note": "A symbolic link counts as an entry: docs holds a.html, b.html and the link, 3 entries."
  }
]
```

## files/empty

- Axis: files
- Stop class: O
- Check stage: site

A 0-byte file, an empty folder, or a Route Group that contains no page.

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

- **targets**: Every file, every folder and every Route Group folder.
- **counting**: One diagnostic per entry (an entry is reported once even if it is both an empty folder and a group without pages; for a Route Group folder that is also empty, actual is 'route group without pages'). A file is empty when its size is 0 bytes. A folder is empty when it has no entries after the file listing rules (ignored dotfiles do not count). A Route Group folder (a folder whose name starts with '(' and ends with ')') is reported when no page or error page exists anywhere below it, including nested groups.
- **normalization**: Not applicable.
- **boundary**: Not applicable.
- **anchor**: The entry: {file, start 1:1, end 1:1}.
- **actual**: 'empty file', 'empty folder' or 'route group without pages'. A Route Group folder that is empty or has no page below it always gets 'route group without pages', never 'empty folder'.
- **expected**: 'content'.
- **notes**: ["Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "a.txt",
    "input": "",
    "valid": false,
    "count": 1,
    "note": "0-byte file."
  },
  {
    "level": "standard",
    "file": "empty-dir",
    "input": "directory:",
    "valid": false,
    "count": 1,
    "note": "Empty folder."
  },
  {
    "level": "standard",
    "file": "(g)/layout.html",
    "input": "<kumito-slot></kumito-slot>\n",
    "valid": false,
    "count": 1,
    "note": "A group with a layout but no page."
  },
  {
    "level": "standard",
    "file": "(g)",
    "input": "directory:",
    "valid": false,
    "count": 1,
    "note": "An empty Route Group folder is one diagnostic, with actual 'route group without pages'."
  },
  {
    "level": "standard",
    "file": "(g)/p.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "A group with a page."
  },
  {
    "level": "standard",
    "file": "(a)/(b)/p.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "A page below nested groups counts for both."
  },
  {
    "level": "standard",
    "file": "docs/",
    "input": "directory:",
    "files": {
      "docs/.gitkeep": ""
    },
    "valid": false,
    "count": 1,
    "note": "A folder containing only an ignored dotfile is empty."
  },
  {
    "level": "relaxed",
    "file": "a.txt",
    "input": "",
    "valid": true,
    "count": 0,
    "note": "Off at relaxed."
  }
]
```

## files/error-page-place

- Axis: files
- Stop class: L
- Check stage: source

A page whose name is three digits is not a valid error page: it is not in the source root, or its number is outside 400-599.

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

- **targets**: Files with the exact extension .html whose name part matches ^[0-9]{3}$, outside the root _parts folder (parts are never error pages).
- **counting**: One diagnostic per offending file.
- **normalization**: The name part is the file name without '.html'. Only the exact pattern of three ASCII digits counts (404, 000, 700); '4040.html' and '40.html' are ordinary pages.
- **boundary**: A file is a valid error page only when it is directly in srcDir (not in a Route Group folder or any subfolder) and its number is between 400 and 599 inclusive. 399 and 600 are violations.
- **anchor**: The file: {file, start 1:1, end 1:1}.
- **actual**: The file's srcDir-relative path.
- **expected**: A file directly in the source root named 400.html to 599.html.
- **notes**: ["A file reported here is treated as an ordinary page for every other purpose.","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "404.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Valid error page in the root."
  },
  {
    "level": "strict",
    "file": "400.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Lower boundary."
  },
  {
    "level": "strict",
    "file": "599.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Upper boundary."
  },
  {
    "level": "strict",
    "file": "399.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Below 400."
  },
  {
    "level": "strict",
    "file": "600.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Above 599."
  },
  {
    "level": "strict",
    "file": "guide/404.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Not in the source root."
  },
  {
    "level": "strict",
    "file": "(docs)/404.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "A Route Group folder is not the root."
  },
  {
    "level": "strict",
    "file": "_parts/404.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Parts are never error pages."
  },
  {
    "level": "strict",
    "file": "4040.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Four digits is an ordinary page name."
  }
]
```

## files/final-newline

- Axis: files
- Stop class: O
- Check stage: source

A file does not end with a line feed.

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

- **targets**: Files with the exact extension .html, .css or .js that decode as UTF-8 without BOM and are not empty (a 0-byte file is reported by files/empty).
- **counting**: One diagnostic per file whose last character is not LF. A file ending with CR LF passes; a file ending with a lone CR fails.
- **normalization**: Not applicable.
- **boundary**: Not applicable.
- **anchor**: The position just after the last character: {file, start L:(c), end L:(c)} where L is the last line and c its length in code points plus 1. Lines end at LF or CRLF only, so a trailing lone CR is part of the last line and counts in its length.
- **notes**: ["Only files with the exact lowercase extension .html, .css or .js whose bytes decode as UTF-8 without a BOM are examined; a file reported by files/utf8 is skipped.","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "a.css",
    "input": "a{}\n",
    "valid": true,
    "count": 0,
    "note": "Ends with LF."
  },
  {
    "level": "standard",
    "file": "a.css",
    "input": "a{}",
    "valid": false,
    "count": 1,
    "note": "No final newline."
  },
  {
    "level": "standard",
    "file": "a.css",
    "input": "a{}\r\n",
    "valid": true,
    "count": 0,
    "note": "CRLF ends with LF."
  },
  {
    "level": "standard",
    "file": "a.css",
    "input": "a{}\r",
    "valid": false,
    "count": 1,
    "note": "A lone CR is not LF."
  },
  {
    "level": "standard",
    "file": "a.css",
    "input": "",
    "valid": true,
    "count": 0,
    "note": "Empty files are left to files/empty."
  },
  {
    "level": "strict",
    "file": "a.js",
    "input": "x();",
    "valid": false,
    "count": 1,
    "note": "Same at strict."
  },
  {
    "level": "relaxed",
    "file": "a.js",
    "input": "x();",
    "valid": true,
    "count": 0,
    "note": "Off at relaxed."
  }
]
```

## files/group-nesting

- Axis: files
- Stop class: O
- Check stage: source

Route Group folders are nested deeper than the limit.

### Level defaults

```json
{
  "relaxed": {
    "max": 2
  },
  "standard": {
    "max": 1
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

- **targets**: Every Route Group folder: a real folder whose name starts with '(' and ends with ')'.
- **counting**: Nesting of a group folder = the number of Route Group folders among its ancestors plus itself ('(a)' is 1, '(a)/(b)' is 2, '(a)/x/(b)' is 2). One diagnostic per group folder whose nesting exceeds max.
- **normalization**: Not applicable.
- **boundary**: Nesting equal to max passes.
- **anchor**: The group folder: {file: folder path, start 1:1, end 1:1}.
- **actual**: The nesting as a number string.
- **expected**: '<= ' followed by the limit.
- **notes**: ["Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "(a)/p.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Nesting 1."
  },
  {
    "level": "strict",
    "file": "(a)/(b)/p.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Nesting 2 exceeds 1."
  },
  {
    "level": "strict",
    "file": "(a)/x/(b)/p.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Groups need not be adjacent."
  },
  {
    "level": "standard",
    "file": "(a)/(b)/p.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Standard limit is 1."
  },
  {
    "level": "relaxed",
    "file": "(a)/(b)/p.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Relaxed limit is 2."
  },
  {
    "level": "relaxed",
    "file": "(a)/(b)/(c)/p.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Nesting 3 exceeds 2."
  }
]
```

## files/indent

- Axis: files
- Stop class: C
- Check stage: source

A file mixes tabs and spaces at the start of lines, within one line's indentation or between lines (style 'space:2' and 'tab' fix the indentation form).

### Level defaults

```json
{
  "relaxed": null,
  "standard": {
    "style": "consistent"
  },
  "strict": {
    "style": "consistent"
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
        "consistent",
        "space:2",
        "tab"
      ]
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Files with the exact extension .html, .css or .js that decode as UTF-8 without BOM.
- **counting**: One diagnostic per file, at its first violating line (the lowest line number among the checks below). Blank lines (empty or only spaces and tabs) and exempt lines are ignored. The indentation of a line is its leading run of U+0020 and U+0009. Lines end at LF or CRLF only; a lone CR does not end a line. Columns are counted in Unicode code points.
- **normalization**: Exempt lines: lines whose first character lies inside a pre element's content or an HTML comment (parse5); inside a CSS comment (postcss; no exemption if the CSS cannot be parsed); inside a JS block comment, template literal or multi-line string (acorn; no exemption if the JS cannot be parsed). The line where a comment opens is not exempt, continuation lines are.
- **boundary**: 'consistent': first, a line whose indentation run contains both a tab and a space is a violation (mixing inside one line, for example ' \t' or '\t '); then the kind of a line is its first character (tab or space), and a line whose kind differs from the kind of the first non-blank, non-exempt indented line is a violation. 'tab': a violation at the first line whose indentation is not made only of tabs. 'space:2': a violation at the first line whose indentation contains a tab or whose number of spaces is odd.
- **anchor**: The indentation run of the line: {file, start L:1, end L:(length of the run + 1)}.
- **notes**: ["Only files with the exact lowercase extension .html, .css or .js whose bytes decode as UTF-8 without a BOM are examined; a file reported by files/utf8 is skipped.","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "a.html",
    "input": "<div>\n  <p>x</p>\n\t<p>y</p>\n</div>\n",
    "valid": false,
    "count": 1,
    "note": "Space-indented line then tab-indented line."
  },
  {
    "level": "standard",
    "file": "a.html",
    "input": "<div>\n  <p>x</p>\n    <p>y</p>\n</div>\n",
    "valid": true,
    "count": 0,
    "note": "Spaces only."
  },
  {
    "level": "standard",
    "file": "a.html",
    "input": "<div>\n \t<p>x</p>\n</div>\n",
    "valid": false,
    "count": 1,
    "note": "A space then a tab in one indentation run mixes both kinds even though no other line is indented."
  },
  {
    "level": "standard",
    "file": "a.html",
    "input": "<div>\n\t <p>x</p>\n</div>\n",
    "valid": false,
    "count": 1,
    "note": "A tab then a space in one indentation run."
  },
  {
    "level": "standard",
    "file": "a.html",
    "input": "<div>\n\t<p>x</p>\n</div>\n",
    "valid": true,
    "count": 0,
    "note": "Tabs only."
  },
  {
    "level": "standard",
    "file": "a.css",
    "input": "/*\n\t * doc\n */\na {\n  color: red;\n}\n",
    "valid": true,
    "count": 0,
    "note": "Continuation lines of a comment are exempt."
  },
  {
    "level": "standard",
    "file": "a.html",
    "input": "<pre>\n\tx\n  y\n</pre>\n",
    "valid": true,
    "count": 0,
    "note": "pre content is exempt."
  },
  {
    "level": "strict",
    "options": {
      "style": "tab"
    },
    "file": "a.css",
    "input": "a {\n  color: red;\n}\n",
    "valid": false,
    "count": 1,
    "note": "Style 'tab' rejects spaces."
  },
  {
    "level": "strict",
    "options": {
      "style": "tab"
    },
    "file": "a.css",
    "input": "a {\n\tcolor: red;\n}\n",
    "valid": true,
    "count": 0,
    "note": "Style 'tab'."
  },
  {
    "level": "strict",
    "options": {
      "style": "space:2"
    },
    "file": "a.css",
    "input": "a {\n  color: red;\n}\n",
    "valid": true,
    "count": 0,
    "note": "Style 'space:2'."
  },
  {
    "level": "strict",
    "options": {
      "style": "space:2"
    },
    "file": "a.css",
    "input": "a {\n   color: red;\n}\n",
    "valid": false,
    "count": 1,
    "note": "Three spaces are not a multiple of 2."
  },
  {
    "level": "strict",
    "options": {
      "style": "space:2"
    },
    "file": "a.css",
    "input": "a {\n\tcolor: red;\n}\n",
    "valid": false,
    "count": 1,
    "note": "Tabs rejected by 'space:2'."
  },
  {
    "level": "strict",
    "file": "a.js",
    "input": "var a = `\n\tx`;\nif (a) {\n  b();\n}\n",
    "valid": true,
    "count": 0,
    "note": "Template literal continuation is exempt."
  },
  {
    "level": "relaxed",
    "file": "a.css",
    "input": "a {\n  b: c;\n\td: e;\n}\n",
    "valid": true,
    "count": 0,
    "note": "Off at relaxed."
  }
]
```

## files/junk

- Axis: files
- Stop class: O
- Check stage: source

A leftover editor or backup file: names ending in ~, .swp, .bak, .orig or .tmp.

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
      }
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Files (not folders) whose name ends with '~', '.swp', '.bak', '.orig' or '.tmp'.
- **counting**: One diagnostic per file.
- **normalization**: The suffix is compared ASCII case-insensitively against '~', '.swp', '.bak', '.orig', '.tmp'. Dotfiles, Thumbs.db and desktop.ini are not listed at all.
- **boundary**: Not applicable.
- **anchor**: The file: {file, start 1:1, end 1:1}.
- **actual**: The file's srcDir-relative path.
- **notes**: ["allow entries are exact srcDir-relative paths of files that are not reported.","A file reported by this rule is exempt from every other files/* rule (while this rule is enabled); an allowed file is treated as an ordinary file.","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "a.html~",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Trailing tilde."
  },
  {
    "level": "strict",
    "file": "a.bak",
    "input": "x",
    "valid": false,
    "count": 1,
    "note": "Backup file; files/allowed-ext does not report it."
  },
  {
    "level": "strict",
    "file": "a.SWP",
    "input": "x",
    "valid": false,
    "count": 1,
    "note": "Case-insensitive suffix."
  },
  {
    "level": "strict",
    "file": "a.tmp",
    "input": "x",
    "valid": false,
    "count": 1,
    "note": ".tmp."
  },
  {
    "level": "strict",
    "file": "a.orig",
    "input": "x",
    "valid": false,
    "count": 1,
    "note": ".orig."
  },
  {
    "level": "strict",
    "options": {
      "allow": [
        "docs/notes.bak"
      ]
    },
    "file": "docs/notes.bak",
    "input": "x",
    "valid": true,
    "count": 0,
    "note": "Listed in allow."
  },
  {
    "level": "strict",
    "options": {
      "allow": [
        "docs/notes.bak"
      ]
    },
    "file": "notes.bak",
    "input": "x",
    "valid": false,
    "count": 1,
    "note": "An allow entry matches the full path, not the base name."
  },
  {
    "level": "relaxed",
    "file": "a.bak",
    "input": "x",
    "valid": false,
    "count": 1,
    "note": "On at every level."
  },
  {
    "level": "standard",
    "file": "a.bak",
    "input": "x",
    "valid": false,
    "count": 1,
    "note": "On at every level."
  }
]
```

## files/line-ending

- Axis: files
- Stop class: O
- Check stage: source

A file mixes LF and CRLF line endings (style 'lf' additionally rejects CRLF).

### Level defaults

```json
{
  "relaxed": null,
  "standard": {
    "style": "consistent"
  },
  "strict": {
    "style": "consistent"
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
        "consistent",
        "lf"
      ]
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Files with the exact extension .html, .css or .js that decode as UTF-8 without BOM. SVG, JSON and text files are not examined.
- **counting**: One diagnostic per file. Terminators are CR LF (CRLF), LF not preceded by CR (LF), and CR not followed by LF (CR).
- **normalization**: Not applicable.
- **boundary**: 'consistent': a violation when the file has terminators of more than one kind; the file with a single kind (or none) passes. 'lf': a violation when the file has any CRLF or CR terminator.
- **anchor**: The first terminator whose kind differs from the first terminator of the file ('consistent'), or the first CRLF or CR terminator ('lf'): {file, start L:c, end L:(c + 1)} (end L:(c + 2) for CRLF), where c is the column of the terminator's first character. Lines are separated by LF and CRLF only (SPEC-8): a lone CR belongs to the line it appears in and is anchored on that line. Columns are counted in Unicode code points.
- **notes**: ["Only files with the exact lowercase extension .html, .css or .js whose bytes decode as UTF-8 without a BOM are examined; a file reported by files/utf8 is skipped.","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "a.html",
    "input": "<p>a</p>\r\n<p>b</p>\n",
    "valid": false,
    "count": 1,
    "note": "CRLF then LF."
  },
  {
    "level": "standard",
    "file": "a.html",
    "input": "<p>a</p>\n<p>b</p>\r\n",
    "valid": false,
    "count": 1,
    "note": "LF then CRLF."
  },
  {
    "level": "standard",
    "file": "a.html",
    "input": "<p>a</p>\r\n<p>b</p>\r\n",
    "valid": true,
    "count": 0,
    "note": "All CRLF is consistent."
  },
  {
    "level": "standard",
    "file": "a.html",
    "input": "<p>a</p>\n<p>b</p>\n",
    "valid": true,
    "count": 0,
    "note": "All LF."
  },
  {
    "level": "standard",
    "file": "a.html",
    "input": "<p>a</p>",
    "valid": true,
    "count": 0,
    "note": "No terminator."
  },
  {
    "level": "strict",
    "options": {
      "style": "lf"
    },
    "file": "a.html",
    "input": "<p>a</p>\r\n<p>b</p>\r\n",
    "valid": false,
    "count": 1,
    "note": "Style 'lf' rejects CRLF."
  },
  {
    "level": "strict",
    "file": "a.html",
    "input": "<p>a</p>\n<p>b</p>\r<p>c</p>\n",
    "valid": false,
    "count": 1,
    "note": "A lone CR counts as a third kind."
  },
  {
    "level": "strict",
    "file": "a.svg",
    "input": "<svg/>\r\n<g/>\n",
    "valid": true,
    "count": 0,
    "note": "SVG files are not examined."
  },
  {
    "level": "relaxed",
    "file": "a.html",
    "input": "<p>a</p>\r\n<p>b</p>\n",
    "valid": true,
    "count": 0,
    "note": "Off at relaxed."
  }
]
```

## files/max-line-length

- Axis: files
- Stop class: C
- Check stage: source

A CSS or JS line is longer than the limit (lines that contain a URL or a data: URI are excluded).

### Level defaults

```json
{
  "relaxed": null,
  "standard": {
    "max": 200
  },
  "strict": {
    "max": 120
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

- **targets**: Files with the exact extension .css or .js that decode as UTF-8 without BOM. HTML is not examined.
- **counting**: One diagnostic per line longer than max. A line's length is its number of Unicode code points without its terminator (LF, or CR LF). A lone CR does not end a line: it is one code point of the line.
- **normalization**: A line is exempt when it contains '://' or 'data:' (ASCII case-insensitive anywhere in the line).
- **boundary**: Length equal to max passes.
- **anchor**: The line: {file, start L:1, end L:(length + 1)}.
- **actual**: The line length as a number string.
- **expected**: '<= ' followed by the limit.
- **notes**: ["Only files with the exact lowercase extension .html, .css or .js whose bytes decode as UTF-8 without a BOM are examined; a file reported by files/utf8 is skipped.","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "a.css",
    "input": {
      "repeat": "x",
      "count": 116,
      "prefix": "/*",
      "suffix": "*/\n"
    },
    "valid": true,
    "count": 0,
    "note": "Line of exactly 120."
  },
  {
    "level": "strict",
    "file": "a.css",
    "input": {
      "repeat": "x",
      "count": 117,
      "prefix": "/*",
      "suffix": "*/\n"
    },
    "valid": false,
    "count": 1,
    "note": "Line of 121."
  },
  {
    "level": "standard",
    "file": "a.css",
    "input": {
      "repeat": "x",
      "count": 196,
      "prefix": "/*",
      "suffix": "*/\n"
    },
    "valid": true,
    "count": 0,
    "note": "Line of exactly 200."
  },
  {
    "level": "standard",
    "file": "a.css",
    "input": {
      "repeat": "x",
      "count": 197,
      "prefix": "/*",
      "suffix": "*/\n"
    },
    "valid": false,
    "count": 1,
    "note": "Line of 201."
  },
  {
    "level": "strict",
    "file": "a.css",
    "input": {
      "repeat": "x",
      "count": 300,
      "prefix": "/* https://example.com/",
      "suffix": " */\n"
    },
    "valid": true,
    "count": 0,
    "note": "Lines containing '://' are exempt."
  },
  {
    "level": "strict",
    "file": "a.css",
    "input": {
      "repeat": "x",
      "count": 300,
      "prefix": "/* data:",
      "suffix": " */\n"
    },
    "valid": true,
    "count": 0,
    "note": "Lines containing 'data:' are exempt."
  },
  {
    "level": "strict",
    "file": "a.js",
    "input": {
      "repeat": "x",
      "count": 300,
      "prefix": "var a = '/img/",
      "suffix": "';\n"
    },
    "valid": false,
    "count": 1,
    "note": "A site path without a scheme is not a URL for this rule."
  },
  {
    "level": "strict",
    "file": "a.css",
    "input": {
      "repeat": "a",
      "count": 200,
      "prefix": "/*",
      "suffix": "*/\r\n"
    },
    "valid": false,
    "count": 1,
    "note": "CRLF is not counted in the length: 204 characters."
  },
  {
    "level": "strict",
    "file": "a.css",
    "input": {
      "repeat": "x",
      "count": 117,
      "prefix": "/*\r",
      "suffix": "*/\n"
    },
    "valid": false,
    "count": 1,
    "note": "A lone CR does not split the line: 2 + 1 + 117 + 2 = 122 code points."
  },
  {
    "level": "strict",
    "file": "a.html",
    "input": {
      "repeat": "a",
      "count": 500,
      "prefix": "<p>",
      "suffix": "</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "HTML is not examined."
  },
  {
    "level": "relaxed",
    "file": "a.css",
    "input": {
      "repeat": "x",
      "count": 496,
      "prefix": "/*",
      "suffix": "*/\n"
    },
    "valid": true,
    "count": 0,
    "note": "Off at relaxed."
  }
]
```

## files/max-lines

- Axis: files
- Stop class: O
- Check stage: source

A file has more lines than the limit for its kind (html, css, js).

### Level defaults

```json
{
  "relaxed": {
    "max": {
      "html": 5000,
      "css": 3000,
      "js": 2000
    }
  },
  "standard": {
    "max": {
      "html": 2000,
      "css": 1000,
      "js": 500
    }
  },
  "strict": {
    "max": {
      "html": 1000,
      "css": 500,
      "js": 300
    }
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "max": {
      "type": "object",
      "properties": {
        "html": {
          "type": "integer",
          "minimum": 0
        },
        "css": {
          "type": "integer",
          "minimum": 0
        },
        "js": {
          "type": "integer",
          "minimum": 0
        }
      },
      "additionalProperties": false
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Files with the exact extension .html, .css or .js that decode as UTF-8 without BOM.
- **counting**: Lines = the number of LF characters, plus 1 when the text does not end with LF and is not empty ('' = 0, '\n' = 1, 'a\nb' = 2, 'a\nb\n' = 2, 'a\n\n' = 2). One diagnostic per file above the limit of its kind.
- **normalization**: A CR before LF is part of the terminator; a lone CR is not a line break.
- **boundary**: Lines equal to the limit pass. The max option is an object; only the kinds written override the level default.
- **anchor**: The whole file: {file, start 1:1, end 1:1}.
- **actual**: The number of lines as a number string.
- **expected**: '<= ' followed by the limit.
- **notes**: ["Only files with the exact lowercase extension .html, .css or .js whose bytes decode as UTF-8 without a BOM are examined; a file reported by files/utf8 is skipped.","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "a.html",
    "input": {
      "repeat": "<p>x</p>\n",
      "count": 5000
    },
    "valid": true,
    "count": 0,
    "note": "html file of exactly 5000 lines."
  },
  {
    "level": "relaxed",
    "file": "a.html",
    "input": {
      "repeat": "<p>x</p>\n",
      "count": 5001
    },
    "valid": false,
    "count": 1,
    "note": "html file of 5001 lines."
  },
  {
    "level": "relaxed",
    "file": "a.css",
    "input": {
      "repeat": "a{}\n",
      "count": 3000
    },
    "valid": true,
    "count": 0,
    "note": "css file of exactly 3000 lines."
  },
  {
    "level": "relaxed",
    "file": "a.css",
    "input": {
      "repeat": "a{}\n",
      "count": 3001
    },
    "valid": false,
    "count": 1,
    "note": "css file of 3001 lines."
  },
  {
    "level": "relaxed",
    "file": "a.js",
    "input": {
      "repeat": "x();\n",
      "count": 2000
    },
    "valid": true,
    "count": 0,
    "note": "js file of exactly 2000 lines."
  },
  {
    "level": "relaxed",
    "file": "a.js",
    "input": {
      "repeat": "x();\n",
      "count": 2001
    },
    "valid": false,
    "count": 1,
    "note": "js file of 2001 lines."
  },
  {
    "level": "standard",
    "file": "a.html",
    "input": {
      "repeat": "<p>x</p>\n",
      "count": 2000
    },
    "valid": true,
    "count": 0,
    "note": "html file of exactly 2000 lines."
  },
  {
    "level": "standard",
    "file": "a.html",
    "input": {
      "repeat": "<p>x</p>\n",
      "count": 2001
    },
    "valid": false,
    "count": 1,
    "note": "html file of 2001 lines."
  },
  {
    "level": "standard",
    "file": "a.css",
    "input": {
      "repeat": "a{}\n",
      "count": 1000
    },
    "valid": true,
    "count": 0,
    "note": "css file of exactly 1000 lines."
  },
  {
    "level": "standard",
    "file": "a.css",
    "input": {
      "repeat": "a{}\n",
      "count": 1001
    },
    "valid": false,
    "count": 1,
    "note": "css file of 1001 lines."
  },
  {
    "level": "standard",
    "file": "a.js",
    "input": {
      "repeat": "x();\n",
      "count": 500
    },
    "valid": true,
    "count": 0,
    "note": "js file of exactly 500 lines."
  },
  {
    "level": "standard",
    "file": "a.js",
    "input": {
      "repeat": "x();\n",
      "count": 501
    },
    "valid": false,
    "count": 1,
    "note": "js file of 501 lines."
  },
  {
    "level": "strict",
    "file": "a.html",
    "input": {
      "repeat": "<p>x</p>\n",
      "count": 1000
    },
    "valid": true,
    "count": 0,
    "note": "html file of exactly 1000 lines."
  },
  {
    "level": "strict",
    "file": "a.html",
    "input": {
      "repeat": "<p>x</p>\n",
      "count": 1001
    },
    "valid": false,
    "count": 1,
    "note": "html file of 1001 lines."
  },
  {
    "level": "strict",
    "file": "a.css",
    "input": {
      "repeat": "a{}\n",
      "count": 500
    },
    "valid": true,
    "count": 0,
    "note": "css file of exactly 500 lines."
  },
  {
    "level": "strict",
    "file": "a.css",
    "input": {
      "repeat": "a{}\n",
      "count": 501
    },
    "valid": false,
    "count": 1,
    "note": "css file of 501 lines."
  },
  {
    "level": "strict",
    "file": "a.js",
    "input": {
      "repeat": "x();\n",
      "count": 300
    },
    "valid": true,
    "count": 0,
    "note": "js file of exactly 300 lines."
  },
  {
    "level": "strict",
    "file": "a.js",
    "input": {
      "repeat": "x();\n",
      "count": 301
    },
    "valid": false,
    "count": 1,
    "note": "js file of 301 lines."
  },
  {
    "level": "strict",
    "options": {
      "max": {
        "css": 2
      }
    },
    "file": "a.css",
    "input": "a{}\nb{}\n",
    "valid": true,
    "count": 0,
    "note": "A final line terminator does not add a line: 2 lines."
  },
  {
    "level": "strict",
    "options": {
      "max": {
        "css": 2
      }
    },
    "file": "a.css",
    "input": "a{}\nb{}",
    "valid": true,
    "count": 0,
    "note": "Without a final terminator still 2 lines."
  },
  {
    "level": "strict",
    "options": {
      "max": {
        "css": 2
      }
    },
    "file": "a.css",
    "input": "a{}\nb{}\n\n",
    "valid": false,
    "count": 1,
    "note": "A blank last line counts: 3 lines."
  },
  {
    "level": "strict",
    "options": {
      "max": {
        "css": 2
      }
    },
    "file": "a.css",
    "input": "a{}\r\nb{}\r\n",
    "valid": true,
    "count": 0,
    "note": "CRLF counts as one terminator: 2 lines."
  },
  {
    "level": "strict",
    "options": {
      "max": {
        "css": 0
      }
    },
    "file": "a.css",
    "input": "",
    "valid": true,
    "count": 0,
    "note": "An empty file has 0 lines."
  },
  {
    "level": "strict",
    "options": {
      "max": {
        "css": 0
      }
    },
    "file": "a.css",
    "input": "\n",
    "valid": false,
    "count": 1,
    "note": "A single LF is 1 line."
  }
]
```

## files/max-pages

- Axis: files
- Stop class: O
- Check stage: site

The site has more pages than the limit.

### Level defaults

```json
{
  "relaxed": {
    "max": 20000
  },
  "standard": {
    "max": 3000
  },
  "strict": {
    "max": 1000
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

- **targets**: Pages with a URL (kind page); error pages, layouts and parts are not counted.
- **counting**: Count = the number of such files. One diagnostic for the whole site when the count is above max.
- **normalization**: Not applicable.
- **boundary**: Count equal to max passes.
- **anchor**: No location (the diagnostic is not tied to a file).
- **actual**: The count as a number string.
- **expected**: '<= ' followed by the limit.
- **notes**: ["Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "page-1.html",
    "input": "<p>x</p>\n",
    "filesGenerated": {
      "template": "page-{n}.html",
      "count": 997,
      "content": "<p>x</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "997 generated pages plus the 3 pages of the base (index, guide, about): 1000."
  },
  {
    "level": "strict",
    "file": "page-1.html",
    "input": "<p>x</p>\n",
    "filesGenerated": {
      "template": "page-{n}.html",
      "count": 998,
      "content": "<p>x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "998 generated pages plus the 3 base pages: 1001."
  },
  {
    "level": "standard",
    "file": "page-1.html",
    "input": "<p>x</p>\n",
    "filesGenerated": {
      "template": "page-{n}.html",
      "count": 2997,
      "content": "<p>x</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "2997 generated plus 3 base pages: 3000."
  },
  {
    "level": "standard",
    "file": "page-1.html",
    "input": "<p>x</p>\n",
    "filesGenerated": {
      "template": "page-{n}.html",
      "count": 2998,
      "content": "<p>x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "2998 generated plus 3 base pages: 3001."
  },
  {
    "level": "relaxed",
    "file": "page-1.html",
    "input": "<p>x</p>\n",
    "filesGenerated": {
      "template": "page-{n}.html",
      "count": 19997,
      "content": "<p>x</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "19997 generated plus 3 base pages: 20000."
  },
  {
    "level": "relaxed",
    "file": "page-1.html",
    "input": "<p>x</p>\n",
    "filesGenerated": {
      "template": "page-{n}.html",
      "count": 19998,
      "content": "<p>x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "19998 generated plus 3 base pages: 20001."
  },
  {
    "level": "strict",
    "options": {
      "max": 3
    },
    "file": "404.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "The base has 3 pages and an error page; the error page is not counted."
  },
  {
    "level": "strict",
    "options": {
      "max": 3
    },
    "file": "a.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "The base has 3 pages; a.html makes 4."
  }
]
```

## files/max-parts

- Axis: files
- Stop class: O
- Check stage: site

The site has more parts than the limit.

### Level defaults

```json
{
  "relaxed": {
    "max": 500
  },
  "standard": {
    "max": 100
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
      "minimum": 0
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Every .html file below the root _parts folder (kind part).
- **counting**: Count = the number of such files. One diagnostic for the whole site when the count is above max.
- **normalization**: Not applicable.
- **boundary**: Count equal to max passes.
- **anchor**: No location (the diagnostic is not tied to a file).
- **actual**: The count as a number string.
- **expected**: '<= ' followed by the limit.
- **notes**: ["Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "_parts/part-1.html",
    "input": "<p>x</p>\n",
    "filesGenerated": {
      "template": "_parts/part-{n}.html",
      "count": 50,
      "content": "<p>x</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "50 parts."
  },
  {
    "level": "strict",
    "file": "_parts/part-1.html",
    "input": "<p>x</p>\n",
    "filesGenerated": {
      "template": "_parts/part-{n}.html",
      "count": 51,
      "content": "<p>x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "51 parts."
  },
  {
    "level": "standard",
    "file": "_parts/part-1.html",
    "input": "<p>x</p>\n",
    "filesGenerated": {
      "template": "_parts/part-{n}.html",
      "count": 100,
      "content": "<p>x</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "100 parts."
  },
  {
    "level": "standard",
    "file": "_parts/part-1.html",
    "input": "<p>x</p>\n",
    "filesGenerated": {
      "template": "_parts/part-{n}.html",
      "count": 101,
      "content": "<p>x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "101 parts."
  },
  {
    "level": "relaxed",
    "file": "_parts/part-1.html",
    "input": "<p>x</p>\n",
    "filesGenerated": {
      "template": "_parts/part-{n}.html",
      "count": 500,
      "content": "<p>x</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "500 parts."
  },
  {
    "level": "relaxed",
    "file": "_parts/part-1.html",
    "input": "<p>x</p>\n",
    "filesGenerated": {
      "template": "_parts/part-{n}.html",
      "count": 501,
      "content": "<p>x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "501 parts."
  },
  {
    "level": "strict",
    "options": {
      "max": 0
    },
    "file": "_parts/a.css",
    "input": "a{}\n",
    "valid": true,
    "count": 0,
    "note": "Only .html files are parts."
  }
]
```

## files/max-size

- Axis: files
- Stop class: O
- Check stage: source

A file is larger than the limit for its kind (html, css, image, font, other; JavaScript is limited by js/max-bytes).

### Level defaults

```json
{
  "relaxed": {
    "max": {
      "html": 524288,
      "css": 262144,
      "image": 5242880,
      "font": 1048576,
      "other": 20971520
    }
  },
  "standard": {
    "max": {
      "html": 262144,
      "css": 131072,
      "image": 1048576,
      "font": 524288,
      "other": 10485760
    }
  },
  "strict": {
    "max": {
      "html": 131072,
      "css": 65536,
      "image": 524288,
      "font": 262144,
      "other": 5242880
    }
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "max": {
      "type": "object",
      "properties": {
        "html": {
          "type": "integer",
          "minimum": 0
        },
        "css": {
          "type": "integer",
          "minimum": 0
        },
        "image": {
          "type": "integer",
          "minimum": 0
        },
        "font": {
          "type": "integer",
          "minimum": 0
        },
        "other": {
          "type": "integer",
          "minimum": 0
        }
      },
      "additionalProperties": false
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Every file except .js files. Kinds by exact lowercase extension: html = html; css = css; image = png, jpg, jpeg, webp, avif, gif, svg, ico; font = woff, woff2, ttf, otf, eot; other = every other extension, including none, .mjs, .cjs, .ts and .jsx.
- **counting**: Size = the raw number of bytes of the file on disk, with no newline normalization (a BOM counts, and a CRLF counts as 2 bytes). K = 1024, M = 1024 K. One diagnostic per file above the limit of its kind.
- **normalization**: Not applicable.
- **boundary**: Size equal to the limit passes. The max option is an object; only the kinds written override the level default.
- **anchor**: The file: {file, start 1:1, end 1:1}.
- **actual**: The size in bytes as a number string.
- **expected**: '<= ' followed by the limit in bytes.
- **notes**: ["This rule reads sizes only, so it also applies to files that fail files/utf8.","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "a.html",
    "input": {
      "repeat": "a",
      "count": 524288
    },
    "valid": true,
    "count": 0,
    "note": "HTML of exactly 524288 bytes."
  },
  {
    "level": "relaxed",
    "file": "a.html",
    "input": {
      "repeat": "a",
      "count": 524289
    },
    "valid": false,
    "count": 1,
    "note": "HTML of 524289 bytes."
  },
  {
    "level": "relaxed",
    "file": "a.gif",
    "input": {
      "repeat": "a",
      "count": 5242880
    },
    "valid": true,
    "count": 0,
    "note": "Image of exactly 5242880 bytes."
  },
  {
    "level": "relaxed",
    "file": "a.gif",
    "input": {
      "repeat": "a",
      "count": 5242881
    },
    "valid": false,
    "count": 1,
    "note": "Image of 5242881 bytes."
  },
  {
    "level": "standard",
    "file": "a.html",
    "input": {
      "repeat": "a",
      "count": 262144
    },
    "valid": true,
    "count": 0,
    "note": "HTML of exactly 262144 bytes."
  },
  {
    "level": "standard",
    "file": "a.html",
    "input": {
      "repeat": "a",
      "count": 262145
    },
    "valid": false,
    "count": 1,
    "note": "HTML of 262145 bytes."
  },
  {
    "level": "standard",
    "file": "a.gif",
    "input": {
      "repeat": "a",
      "count": 1048576
    },
    "valid": true,
    "count": 0,
    "note": "Image of exactly 1048576 bytes."
  },
  {
    "level": "standard",
    "file": "a.gif",
    "input": {
      "repeat": "a",
      "count": 1048577
    },
    "valid": false,
    "count": 1,
    "note": "Image of 1048577 bytes."
  },
  {
    "level": "strict",
    "file": "a.html",
    "input": {
      "repeat": "a",
      "count": 131072
    },
    "valid": true,
    "count": 0,
    "note": "HTML of exactly 131072 bytes."
  },
  {
    "level": "strict",
    "file": "a.html",
    "input": {
      "repeat": "a",
      "count": 131073
    },
    "valid": false,
    "count": 1,
    "note": "HTML of 131073 bytes."
  },
  {
    "level": "strict",
    "file": "a.gif",
    "input": {
      "repeat": "a",
      "count": 524288
    },
    "valid": true,
    "count": 0,
    "note": "Image of exactly 524288 bytes."
  },
  {
    "level": "strict",
    "file": "a.gif",
    "input": {
      "repeat": "a",
      "count": 524289
    },
    "valid": false,
    "count": 1,
    "note": "Image of 524289 bytes."
  },
  {
    "level": "strict",
    "options": {
      "max": {
        "css": 10
      }
    },
    "file": "a.css",
    "input": {
      "repeat": "a",
      "count": 11
    },
    "valid": false,
    "count": 1,
    "note": "CSS 11 bytes with max css 10."
  },
  {
    "level": "strict",
    "options": {
      "max": {
        "css": 10
      }
    },
    "file": "a.css",
    "input": {
      "repeat": "a",
      "count": 10
    },
    "valid": true,
    "count": 0,
    "note": "CSS 10 bytes with max css 10."
  },
  {
    "level": "strict",
    "options": {
      "max": {
        "font": 10
      }
    },
    "file": "a.woff2",
    "input": {
      "repeat": "a",
      "count": 11
    },
    "valid": false,
    "count": 1,
    "note": "Fonts: woff, woff2, ttf, otf, eot."
  },
  {
    "level": "strict",
    "options": {
      "max": {
        "other": 10
      }
    },
    "file": "a.zip",
    "input": {
      "repeat": "a",
      "count": 11
    },
    "valid": false,
    "count": 1,
    "note": "Any other extension is 'other'."
  },
  {
    "level": "strict",
    "options": {
      "max": {
        "image": 10
      }
    },
    "file": "a.ico",
    "input": {
      "repeat": "a",
      "count": 11
    },
    "valid": false,
    "count": 1,
    "note": "ico is an image."
  },
  {
    "level": "strict",
    "options": {
      "max": {
        "image": 10
      }
    },
    "file": "a.svg",
    "input": {
      "repeat": "a",
      "count": 11
    },
    "valid": false,
    "count": 1,
    "note": "svg is an image."
  },
  {
    "level": "strict",
    "options": {
      "max": {
        "other": 10
      }
    },
    "file": "a.js",
    "input": {
      "repeat": "a",
      "count": 100
    },
    "valid": true,
    "count": 0,
    "note": "JavaScript is limited by js/max-bytes, not by this rule."
  },
  {
    "level": "strict",
    "options": {
      "max": {
        "html": 10
      }
    },
    "file": "a.html",
    "input": {
      "repeat": "a",
      "count": 11
    },
    "valid": false,
    "count": 1,
    "note": "Keys not given keep the level default; only html is overridden."
  }
]
```

## files/name-chars

- Axis: files
- Stop class: L
- Check stage: source

A file or folder name (without the extension separator) does not match ^[a-z0-9]+(-[a-z0-9]+)*$. A Route Group folder at any depth outside _parts is checked by the name inside its parentheses, and the root _parts folder is exempt.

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

- **targets**: Every file, every folder (including Route Group folders) and every symbolic link (by link name) in srcDir, except entries whose name starts with '_' (those belong to files/reserved-dir only).
- **counting**: One diagnostic per offending entry, even if both its name and its extension are wrong.
- **normalization**: A file name is split at its last '.': the part before is the name, the part after is the extension. A name without '.' has no extension. A folder has no extension, so a '.' in a folder name is a violation. A Route Group folder is a folder whose name is '(' + inner + ')' at any depth, except inside the root _parts folder; its inner part is checked instead of the whole name. The name must match ^[a-z0-9]+(-[a-z0-9]+)*$ (so leading, trailing and doubled hyphens, uppercase, '_', spaces and non-ASCII characters fail). When a '.' is present the extension must match ^[a-z0-9]+$ and be non-empty, so 'a.HTML' and 'a.' fail; 'a.min.js' fails because its name 'a.min' contains '.'.
- **boundary**: A name that matches is valid; there is no length limit here (see files/name-length).
- **anchor**: The entry itself: {file: path of the entry, start 1:1, end 1:1}.
- **actual**: The entry's base name as written (for example 'Guide.html').
- **expected**: The grammar ^[a-z0-9]+(-[a-z0-9]+)*$ (extension: ^[a-z0-9]+$).
- **notes**: ["A Route Group folder inside the root _parts folder is not exempt (SPEC-14): a folder named '(x)' there fails here.","A group folder whose inner part is empty or invalid, such as '()' or '(Docs)', fails.","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","A symbolic link is not followed; its own name is checked like any other entry, and the link is also reported by files/symlink.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "guide.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Lowercase name with extension."
  },
  {
    "level": "strict",
    "file": "install-guide.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Hyphen-separated lowercase name."
  },
  {
    "level": "strict",
    "file": "(docs)/guide.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Route Group folder with a valid inner name."
  },
  {
    "level": "strict",
    "file": "docs/(g)/guide.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "A Route Group folder at any depth is exempt, not only in the source root."
  },
  {
    "level": "strict",
    "file": "Guide.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Uppercase letter in the name."
  },
  {
    "level": "strict",
    "file": "my_page.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Underscore is not allowed."
  },
  {
    "level": "strict",
    "file": "a.HTML",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Uppercase extension."
  },
  {
    "level": "strict",
    "file": "a.min.js",
    "input": "var a = 1;\n",
    "valid": false,
    "count": 1,
    "note": "Name 'a.min' contains a dot."
  },
  {
    "level": "strict",
    "file": "-a.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Leading hyphen."
  },
  {
    "level": "strict",
    "file": "a--b.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Doubled hyphen."
  },
  {
    "level": "strict",
    "file": "(Docs)/guide.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Group folder '(Docs)' has an invalid inner name; only the folder is reported."
  },
  {
    "level": "strict",
    "file": "_drafts/x.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "A name starting with '_' is reported by files/reserved-dir, not by this rule."
  },
  {
    "level": "strict",
    "file": "_parts/(g)/a.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "A Route Group folder inside _parts is not exempt."
  },
  {
    "level": "strict",
    "file": "Guide.html",
    "input": "symlink:real.html",
    "files": {
      "real.html": "<p>x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "A symbolic link is checked by its name: uppercase letter."
  }
]
```

## files/name-length

- Axis: files
- Stop class: O
- Check stage: source

A file or folder name (without the extension) is longer than the limit.

### Level defaults

```json
{
  "relaxed": {
    "max": 100
  },
  "standard": {
    "max": 48
  },
  "strict": {
    "max": 32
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

- **targets**: Every file, folder and symbolic link.
- **counting**: Length = the number of Unicode code points of the name; for a file, the part before the last '.'; for a Route Group folder, the inner name without the parentheses. One diagnostic per entry above max.
- **normalization**: No normalization.
- **boundary**: Length equal to max passes.
- **anchor**: The entry: {file, start 1:1, end 1:1}.
- **actual**: The length as a number string.
- **expected**: '<= ' followed by the limit.
- **notes**: ["Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Name of exactly 100 characters."
  },
  {
    "level": "relaxed",
    "file": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Name of 101 characters."
  },
  {
    "level": "standard",
    "file": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Name of exactly 48 characters."
  },
  {
    "level": "standard",
    "file": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Name of 49 characters."
  },
  {
    "level": "strict",
    "file": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Name of exactly 32 characters."
  },
  {
    "level": "strict",
    "file": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Name of 33 characters."
  },
  {
    "level": "strict",
    "file": "(gggggggggggggggggggggggggggggggg)/p.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "A group name is measured without its parentheses."
  },
  {
    "level": "strict",
    "file": "(ggggggggggggggggggggggggggggggggg)/p.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "33 characters inside the parentheses."
  },
  {
    "level": "strict",
    "file": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.min.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "The name is the part before the last '.': 'aaaa...a.min' is 36 characters."
  }
]
```

## files/no-minified

- Axis: files
- Stop class: O
- Check stage: source

An html, css or js file has a line longer than the limit, which indicates minified output.

### Level defaults

```json
{
  "relaxed": null,
  "standard": {
    "max": 2000
  },
  "strict": {
    "max": 1000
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

- **targets**: Files with the exact extension .html, .css or .js that decode as UTF-8 without BOM.
- **counting**: One diagnostic per file that has at least one line longer than max (a line ends at LF or CRLF only, so a lone CR is one code point of the line; lines are measured in code points without the terminator). There is no URL or data: exemption.
- **normalization**: Not applicable.
- **boundary**: Length equal to max passes.
- **anchor**: The first line longer than max: {file, start L:1, end L:(length + 1)}.
- **actual**: The length of that first line as a number string.
- **expected**: '<= ' followed by the limit.
- **notes**: ["Only files with the exact lowercase extension .html, .css or .js whose bytes decode as UTF-8 without a BOM are examined; a file reported by files/utf8 is skipped.","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "a.js",
    "input": {
      "repeat": "a",
      "count": 1000,
      "suffix": "\n"
    },
    "valid": true,
    "count": 0,
    "note": "Line of exactly 1000."
  },
  {
    "level": "strict",
    "file": "a.js",
    "input": {
      "repeat": "a",
      "count": 1001,
      "suffix": "\n"
    },
    "valid": false,
    "count": 1,
    "note": "Line of 1001."
  },
  {
    "level": "standard",
    "file": "a.css",
    "input": {
      "repeat": "a",
      "count": 2000,
      "suffix": "\n"
    },
    "valid": true,
    "count": 0,
    "note": "Line of exactly 2000."
  },
  {
    "level": "standard",
    "file": "a.css",
    "input": {
      "repeat": "a",
      "count": 2001,
      "suffix": "\n"
    },
    "valid": false,
    "count": 1,
    "note": "Line of 2001."
  },
  {
    "level": "strict",
    "file": "a.html",
    "input": {
      "repeat": "a",
      "count": 1001,
      "prefix": "<p>",
      "suffix": "</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "HTML is included."
  },
  {
    "level": "strict",
    "file": "a.js",
    "input": {
      "repeat": "a",
      "count": 1001,
      "prefix": "var a='https://e.com/",
      "suffix": "';\n"
    },
    "valid": false,
    "count": 1,
    "note": "URLs are not exempt here."
  },
  {
    "level": "relaxed",
    "file": "a.js",
    "input": {
      "repeat": "a",
      "count": 5000,
      "suffix": "\n"
    },
    "valid": true,
    "count": 0,
    "note": "Off at relaxed."
  }
]
```

## files/orphan-css

- Axis: files
- Stop class: L
- Check stage: site

A CSS file has no HTML file of the same name in the same folder and is not listed in globalCss.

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

- **targets**: Every file with the exact extension .css (including those in _parts).
- **counting**: One diagnostic per CSS file.
- **normalization**: 'Same name in the same folder' means a file with the same directory and the same name part, with extension .html, of kind page, error page, layout or part (layout.css pairs with layout.html; guide.css pairs with guide.html in the same folder, not with guide/index.html). A CSS file also passes when its srcDir-relative path equals an entry of globalCss exactly.
- **boundary**: Not applicable.
- **anchor**: The CSS file: {file, start 1:1, end 1:1}.
- **actual**: The CSS file's srcDir-relative path.
- **expected**: A same-named .html file in the same folder, or an entry in globalCss.
- **notes**: ["JavaScript files are handled by js/entry-policy, not here.","The paired HTML file does not itself need to be used or valid.","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "guide.css",
    "input": "a{}\n",
    "valid": true,
    "count": 0,
    "note": "Paired with the base guide.html."
  },
  {
    "level": "strict",
    "file": "docs/index.css",
    "input": "a{}\n",
    "files": {
      "docs/index.html": "<p>x</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Paired with docs/index.html."
  },
  {
    "level": "strict",
    "file": "layout.css",
    "input": "a{}\n",
    "valid": true,
    "count": 0,
    "note": "Paired with the base layout.html."
  },
  {
    "level": "strict",
    "file": "x.css",
    "input": "a{}\n",
    "valid": false,
    "count": 1,
    "note": "No x.html."
  },
  {
    "level": "strict",
    "file": "docs.css",
    "input": "a{}\n",
    "files": {
      "docs/index.html": "<p>x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "docs.css does not pair with docs/index.html (different folder)."
  },
  {
    "level": "strict",
    "config": {
      "globalCss": [
        "global.css",
        "site.css"
      ]
    },
    "file": "site.css",
    "input": "a{}\n",
    "valid": true,
    "count": 0,
    "note": "Listed in globalCss."
  },
  {
    "level": "strict",
    "config": {
      "globalCss": []
    },
    "file": "global.css",
    "input": "body {\n  margin: 0;\n}\n",
    "valid": false,
    "count": 1,
    "note": "The base global.css is orphaned once globalCss no longer lists it."
  }
]
```

## files/page-form

- Axis: files
- Stop class: O
- Check stage: site

How pages are placed: both guide.html and guide/index.html are accepted, or only the directory form.

### Level defaults

```json
{
  "relaxed": {
    "form": "both"
  },
  "standard": {
    "form": "both"
  },
  "strict": {
    "form": "both"
  }
}
```

### Options

```json
{
  "type": "object",
  "properties": {
    "form": {
      "enum": [
        "both",
        "directory"
      ]
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Pages (kind page; error pages, layouts and parts are not pages for this rule).
- **counting**: One diagnostic per page in file form when form is 'directory'. With form 'both' nothing is reported.
- **normalization**: A page is in directory form when its name is 'index'; otherwise it is in file form. A page whose URL is '/' (index.html in the source root or only inside Route Group folders) is the root page and is accepted in both modes.
- **boundary**: Not applicable.
- **anchor**: The page file: {file, start 1:1, end 1:1}.
- **actual**: 'file form'.
- **expected**: 'directory form'.
- **notes**: ["A page 'a.html' and 'a/index.html' present together is a URL conflict reported by files/route-conflict.","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "docs.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Default form 'both' accepts the file form."
  },
  {
    "level": "strict",
    "file": "docs/index.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Default form 'both' accepts the directory form."
  },
  {
    "level": "strict",
    "options": {
      "form": "directory"
    },
    "file": "docs.html",
    "input": "<p>x</p>\n",
    "files": {
      "guide.html": null,
      "about.html": null,
      "guide/index.html": "<title>Guide</title>\n<h1>Guide</h1>\n<p><a href=\"/about/\">About</a></p>\n",
      "about/index.html": "<title>About</title>\n<h1>About</h1>\n<p><a href=\"/guide/\">Guide</a></p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "form 'directory' rejects the file form (the base pages are put in directory form first)."
  },
  {
    "level": "strict",
    "options": {
      "form": "directory"
    },
    "file": "docs/index.html",
    "input": "<p>x</p>\n",
    "files": {
      "guide.html": null,
      "about.html": null,
      "guide/index.html": "<title>Guide</title>\n<h1>Guide</h1>\n<p><a href=\"/about/\">About</a></p>\n",
      "about/index.html": "<title>About</title>\n<h1>About</h1>\n<p><a href=\"/guide/\">Guide</a></p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "form 'directory' accepts the directory form."
  },
  {
    "level": "strict",
    "options": {
      "form": "directory"
    },
    "file": "index.html",
    "input": "<title>Home</title>\n<h1>Home</h1>\n<p><a href=\"/guide/\">Guide</a></p>\n",
    "files": {
      "guide.html": null,
      "about.html": null,
      "guide/index.html": "<title>Guide</title>\n<h1>Guide</h1>\n<p><a href=\"/about/\">About</a></p>\n",
      "about/index.html": "<title>About</title>\n<h1>About</h1>\n<p><a href=\"/guide/\">Guide</a></p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "The root page is accepted."
  },
  {
    "level": "strict",
    "options": {
      "form": "directory"
    },
    "file": "(g)/index.html",
    "input": "<p>x</p>\n",
    "files": {
      "guide.html": null,
      "about.html": null,
      "guide/index.html": "<title>Guide</title>\n<h1>Guide</h1>\n<p><a href=\"/about/\">About</a></p>\n",
      "about/index.html": "<title>About</title>\n<h1>About</h1>\n<p><a href=\"/guide/\">Guide</a></p>\n",
      "index.html": null
    },
    "valid": true,
    "count": 0,
    "note": "URL '/', accepted as the root page."
  },
  {
    "level": "strict",
    "options": {
      "form": "directory"
    },
    "file": "(g)/docs.html",
    "input": "<p>x</p>\n",
    "files": {
      "guide.html": null,
      "about.html": null,
      "guide/index.html": "<title>Guide</title>\n<h1>Guide</h1>\n<p><a href=\"/about/\">About</a></p>\n",
      "about/index.html": "<title>About</title>\n<h1>About</h1>\n<p><a href=\"/guide/\">Guide</a></p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "A page inside a Route Group is still a file form."
  },
  {
    "level": "strict",
    "options": {
      "form": "directory"
    },
    "file": "404.html",
    "input": "<p>x</p>\n",
    "files": {
      "guide.html": null,
      "about.html": null,
      "guide/index.html": "<title>Guide</title>\n<h1>Guide</h1>\n<p><a href=\"/about/\">About</a></p>\n",
      "about/index.html": "<title>About</title>\n<h1>About</h1>\n<p><a href=\"/guide/\">Guide</a></p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Error pages are not pages for this rule."
  },
  {
    "level": "relaxed",
    "options": {
      "form": "directory"
    },
    "file": "docs.html",
    "input": "<p>x</p>\n",
    "files": {
      "guide.html": null,
      "about.html": null,
      "guide/index.html": "<title>Guide</title>\n<h1>Guide</h1>\n<p><a href=\"/about/\">About</a></p>\n",
      "about/index.html": "<title>About</title>\n<h1>About</h1>\n<p><a href=\"/guide/\">Guide</a></p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Same behavior at relaxed with form 'directory'."
  },
  {
    "level": "standard",
    "options": {
      "form": "directory"
    },
    "file": "docs.html",
    "input": "<p>x</p>\n",
    "files": {
      "guide.html": null,
      "about.html": null,
      "guide/index.html": "<title>Guide</title>\n<h1>Guide</h1>\n<p><a href=\"/about/\">About</a></p>\n",
      "about/index.html": "<title>About</title>\n<h1>About</h1>\n<p><a href=\"/guide/\">Guide</a></p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Same behavior at standard with form 'directory'."
  },
  {
    "level": "strict",
    "options": {
      "form": "directory"
    },
    "file": "guide.html",
    "input": "<title>Guide</title>\n<h1>Guide</h1>\n<p><a href=\"/about/\">About</a></p>\n",
    "files": {
      "about.html": null,
      "about/index.html": "<title>About</title>\n<h1>About</h1>\n<p><a href=\"/guide/\">Guide</a></p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "With form 'directory' the base guide.html alone is one violation (about.html is put in directory form)."
  }
]
```

## files/parts-content

- Axis: files
- Stop class: L
- Check stage: source

The root _parts folder contains a file that is neither .html nor .css.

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

- **targets**: Every file at any depth below the root _parts folder.
- **counting**: One diagnostic per offending file; folders are not reported.
- **normalization**: The extension is the text after the last '.', compared exactly in lowercase. A file with no '.' has an empty extension and is a violation.
- **boundary**: Only 'html' and 'css' pass.
- **anchor**: The file: {file, start 1:1, end 1:1}.
- **actual**: The extension with its dot ('.png'), or the empty string when there is none.
- **expected**: '.html or .css'.
- **notes**: ["A .js file in _parts is also reported by js/entry-policy; both are reported.","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "_parts/nav.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "HTML part."
  },
  {
    "level": "strict",
    "file": "_parts/nav.css",
    "input": "a{}\n",
    "valid": true,
    "count": 0,
    "note": "CSS of a part."
  },
  {
    "level": "strict",
    "file": "_parts/logo.png",
    "input": "base64:iVBORw==",
    "valid": false,
    "count": 1,
    "note": "Image inside _parts."
  },
  {
    "level": "strict",
    "file": "_parts/sub/readme",
    "input": "x",
    "valid": false,
    "count": 1,
    "note": "No extension; found at any depth."
  },
  {
    "level": "strict",
    "file": "_parts/nav.js",
    "input": "var a = 1;\n",
    "valid": false,
    "count": 1,
    "note": "Scripts are not allowed in _parts."
  },
  {
    "level": "strict",
    "file": "docs/logo.png",
    "input": "base64:iVBORw==",
    "valid": true,
    "count": 0,
    "note": "Outside _parts the rule does not apply."
  }
]
```

## files/parts-depth

- Axis: files
- Stop class: O
- Check stage: source

Folders inside the root _parts folder are nested deeper than the limit (0 means flat).

### Level defaults

```json
{
  "relaxed": {
    "max": 2
  },
  "standard": {
    "max": 1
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

- **targets**: Every folder below the root _parts folder.
- **counting**: Depth = the number of folders between _parts (exclusive) and the folder (inclusive): _parts/a is 1, _parts/a/b is 2. One diagnostic per folder deeper than max.
- **normalization**: Not applicable.
- **boundary**: Depth equal to max passes; max 0 allows only files directly in _parts.
- **anchor**: The folder: {file: folder path, start 1:1, end 1:1}.
- **actual**: The depth as a number string.
- **expected**: '<= ' followed by the limit.
- **notes**: ["Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "_parts/a.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Flat _parts."
  },
  {
    "level": "strict",
    "file": "_parts/a/b.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "A sub-folder with max 0."
  },
  {
    "level": "standard",
    "file": "_parts/a/b.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Depth 1 at standard."
  },
  {
    "level": "standard",
    "file": "_parts/a/c/b.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Depth 2 exceeds 1."
  },
  {
    "level": "relaxed",
    "file": "_parts/a/c/b.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Depth 2 at relaxed."
  },
  {
    "level": "relaxed",
    "file": "_parts/a/c/d/b.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Depth 3 exceeds 2."
  }
]
```

## files/path-length

- Axis: files
- Stop class: O
- Check stage: source

The path of a file relative to the source root is longer than the limit.

### Level defaults

```json
{
  "relaxed": {
    "max": 200
  },
  "standard": {
    "max": 120
  },
  "strict": {
    "max": 100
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

- **targets**: Every file and symbolic link (not folders).
- **counting**: Length = the number of Unicode code points of the srcDir-relative path with '/' separators, including the extension. One diagnostic per file above max.
- **normalization**: No normalization; the project root and srcDir prefix are not counted.
- **boundary**: Length equal to max passes.
- **anchor**: The file: {file, start 1:1, end 1:1}.
- **actual**: The length as a number string.
- **expected**: '<= ' followed by the limit.
- **notes**: ["Name lengths are limited separately by files/name-length.","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/bbbbbbbbb.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Path of exactly 200 code points."
  },
  {
    "level": "relaxed",
    "file": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/bbbbbbbbbb.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Path of 201 code points."
  },
  {
    "level": "standard",
    "file": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/bbbbbbbbbbbbbbbbbbbbbb.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Path of exactly 120 code points."
  },
  {
    "level": "standard",
    "file": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/bbbbbbbbbbbbbbbbbbbbbbb.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Path of 121 code points."
  },
  {
    "level": "strict",
    "file": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/bb.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Path of exactly 100 code points."
  },
  {
    "level": "strict",
    "file": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/bbb.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Path of 101 code points."
  }
]
```

## files/reserved-dir

- Axis: files
- Stop class: L
- Check stage: source

A file or folder name starts with '_' other than the root _parts folder, or a folder named _parts exists anywhere except the source root.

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

- **targets**: Every file, folder and symbolic link (by link name).
- **counting**: One diagnostic per offending entry; entries below a reported folder are examined independently.
- **normalization**: Compared on the entry's base name, exactly. A name starting with '_' is a violation unless it is the folder named exactly '_parts' directly in srcDir. A folder named exactly '_parts' at any other depth (including inside Route Group folders or inside _parts) is a violation. A file named '_parts' or '_parts.html' in the root is a violation.
- **boundary**: Not applicable.
- **anchor**: The entry: {file, start 1:1, end 1:1}.
- **actual**: The entry's srcDir-relative path.
- **expected**: No '_' prefix, except the root _parts folder.
- **notes**: ["Such entries are not reported by files/name-chars.","A symbolic link is not followed; its own name is checked like any other entry, and the link is also reported by files/symlink.","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "_parts/nav.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "The root _parts folder is the one allowed exception."
  },
  {
    "level": "strict",
    "file": "_drafts/x.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Folder _drafts is reserved; the file inside is not reported again."
  },
  {
    "level": "strict",
    "file": "_note.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "File name starts with '_'."
  },
  {
    "level": "strict",
    "file": "docs/_parts/nav.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "_parts is only valid in the source root."
  },
  {
    "level": "strict",
    "file": "(g)/_parts/nav.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Inside a Route Group it is not the root."
  },
  {
    "level": "strict",
    "file": "_parts/_parts/a.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Nested _parts."
  },
  {
    "level": "strict",
    "file": "_parts.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "A file is not the _parts folder."
  }
]
```

## files/route-conflict

- Axis: files
- Stop class: L
- Check stage: site

Two sources produce the same output path, one output path is a folder that contains another output, or an output collides with the reserved /_kumito/ area or a generated file (sitemap.xml, llms.txt).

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

- **targets**: The set of output paths: pages (a/b.html -> a/b/index.html; a/index.html -> a/index.html; root index.html -> index.html; Route Group folders removed), error pages (404.html -> 404.html), assets (the source path with Route Group folders removed), redirect sources (a redirect from /x/ -> x/index.html, produced by the configuration file), the generated sitemap.xml, the generated llms.txt, and the reserved area _kumito (the path _kumito and everything below it). CSS and JS sources have no output path of their own.
- **counting**: (1) Same path: every output path produced by two or more producers yields one diagnostic. (2) Containment: every output path P that is produced and has at least one other output path starting with 'P/' yields one diagnostic. (3) Reserved area: every output path equal to '_kumito' or starting with '_kumito/' yields one diagnostic.
- **normalization**: Output paths are compared exactly (case-sensitive; case-only differences are files/case-collision), except that comparison with the reserved llms.txt is ASCII case-insensitive (LLMS.txt conflicts; files/name-chars reports the uppercase name independently), after removing Route Group folders. A redirect source whose URL equals the URL of an existing page is not an output (it is reported by site/redirect-valid only).
- **boundary**: Producers sharing a path always conflict, and a file and a folder of the same name always conflict; there is no tolerance.
- **anchor**: locations lists every producing file, in code point order of the source path, followed by redirect entries (in URL order) located at the configuration file {file: config file, start 1:1, end 1:1}; the first location is primary. For containment, the producers of P come first, then the producers of the contained paths. For the reserved area, the offending source files are the locations (the reserved item has no location). Each location is {file, start 1:1, end 1:1}.
- **actual**: The conflicting output path (for containment, P; for the reserved area, the offending output path).
- **expected**: A unique output path outside _kumito.
- **notes**: ["sitemap.xml and llms.txt are always reserved, whether or not a file with that name exists in srcDir.","No other generated path is reserved by this rule in the MVP.","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "a.html",
    "input": "<p>x</p>\n",
    "files": {
      "a/index.html": "<p>x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "a.html and a/index.html both produce a/index.html."
  },
  {
    "level": "strict",
    "file": "(x)/a.html",
    "input": "<p>x</p>\n",
    "files": {
      "a.html": "<p>x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Route Group folder is removed, so both produce a/index.html."
  },
  {
    "level": "strict",
    "file": "sitemap.xml",
    "input": "<urlset/>\n",
    "valid": false,
    "count": 1,
    "note": "An asset named sitemap.xml collides with the generated sitemap."
  },
  {
    "level": "strict",
    "file": "docs",
    "input": "x",
    "files": {
      "docs/x.html": "<p>x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Asset 'docs' (no extension) is a file where the page docs/x.html needs a folder."
  },
  {
    "level": "strict",
    "file": "a.html",
    "input": "<p>x</p>\n",
    "files": {
      "b.html": "<p>x</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Page a.html and unrelated page b.html do not conflict."
  },
  {
    "level": "strict",
    "file": "_kumito/logo.png",
    "input": "base64:AQ==",
    "valid": false,
    "count": 1,
    "note": "Any output below the reserved _kumito area conflicts."
  },
  {
    "level": "standard",
    "file": "LLMS.txt",
    "input": "x\n",
    "valid": false,
    "count": 1,
    "note": "The reserved llms.txt is compared case-insensitively; files/name-chars also reports the uppercase name."
  }
]
```

## files/section-index

- Axis: files
- Stop class: O
- Check stage: site

A page exists at /a/b/ but no page exists at its parent URL /a/.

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

- **targets**: Every page (kind page) whose URL has two or more segments. The parent of /a/b/c/ is /a/b/. The root URL '/' is never required, and single-segment URLs have no parent to check.
- **counting**: One diagnostic per missing parent URL; the pages that need it are listed in locations.
- **normalization**: URLs are computed with Route Group folders removed ( a/b.html and a/b/index.html both give /a/b/). A parent exists when any page has exactly that URL, in either form. Redirect sources, error pages, assets and layouts never count as a parent.
- **boundary**: Not applicable.
- **anchor**: locations: the child pages needing the parent, in code point order of path; the first is primary, each {file, start 1:1, end 1:1}.
- **actual**: The missing parent URL, for example '/a/'.
- **expected**: A page at that URL.
- **notes**: ["Only the nearest parent is checked for each page; if both /a/ and /a/b/ are missing for a page at /a/b/c/, only /a/b/ is reported (and /a/ is reported only if some other page at /a/x/ needs it).","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "a/b.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "No page at /a/."
  },
  {
    "level": "standard",
    "file": "a/b.html",
    "input": "<p>x</p>\n",
    "files": {
      "a/index.html": "<p>x</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "a/index.html provides /a/."
  },
  {
    "level": "standard",
    "file": "a/b.html",
    "input": "<p>x</p>\n",
    "files": {
      "a.html": "<p>x</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "a.html provides /a/."
  },
  {
    "level": "standard",
    "file": "a.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "A single-segment URL has no parent to check."
  },
  {
    "level": "standard",
    "file": "a/b/c.html",
    "input": "<p>x</p>\n",
    "files": {
      "a/index.html": "<p>x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Nearest parent /a/b/ is missing although /a/ exists."
  },
  {
    "level": "standard",
    "file": "a/b.html",
    "input": "<p>x</p>\n",
    "files": {
      "a/c.html": "<p>x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Two children of the same missing parent give one diagnostic."
  },
  {
    "level": "standard",
    "file": "(g)/a/b.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Route Group folders do not count: parents are URL based."
  },
  {
    "level": "strict",
    "file": "a/b.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Same at strict."
  },
  {
    "level": "relaxed",
    "file": "a/b.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Off at relaxed."
  },
  {
    "level": "standard",
    "file": "guide/intro.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "The base guide.html provides /guide/."
  }
]
```

## files/svg-safe

- Axis: files
- Stop class: L
- Check stage: source

An SVG file contains a script element, an on* attribute, foreignObject, or a reference to an external URL (styles inside the SVG are allowed).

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

- **targets**: Files with the exact extension .svg that decode as UTF-8 and are well-formed XML 1.0 with Namespaces (the same test as files/content-type; for example an undeclared namespace prefix is not well-formed) (a file that is not well-formed is reported by files/content-type and skipped here). Names below are matched on the local name (the part after the last ':') in ASCII case-insensitive form.
- **counting**: One diagnostic per offending item: each element, each attribute, each offending url()/@import token, and each DOCTYPE. An 'url(' token that lies inside an @import rule is not counted separately from the @import.
- **normalization**: (1) Elements: script and foreignObject are violations. (2) Attributes: any attribute whose local name starts with 'on' is a violation. (3) DOCTYPE: any DOCTYPE other than a bare '<!DOCTYPE name>' (that is, one with an internal subset '[ ... ]' or a PUBLIC/SYSTEM identifier) is a violation, which also covers entity declarations; the parser never loads external entities or DTDs. (4) References are collected from: every attribute whose local name is href (including xlink:href); every style attribute; the text content of every style element (CDATA included, raw text, CSS comments are not removed); and any other attribute value containing 'url(' (fill, stroke, filter, clip-path, mask, marker-*, cursor). In CSS text, every '@import' (any form) is a violation, and every 'url(' token (optional whitespace, optional single or double quote, case-insensitive) is classified by its value. Attribute values are first decoded for XML predefined and numeric character references, then every tab, LF and CR is removed and leading and trailing ASCII whitespace and C0 controls are trimmed. CSS escapes are not decoded. (5) Classification: a value starting with '#' is local and allowed; a value that is 'data:image/png|jpeg|gif|webp|avif;base64,...' (type case-insensitive) is allowed; any other value is a violation when it begins with a URL scheme (^[A-Za-z][A-Za-z0-9+.-]*:), including javascript: and other data: types, or begins with '//'. Relative and '/'-rooted paths are allowed.
- **boundary**: The xmlns attribute and namespace declarations are not references. Elements and attributes inside a CDATA or comment are not examined except as raw style text.
- **anchor**: Elements: start of the '<' of the start tag. Attributes and url()/@import in a style or other attribute: start of the attribute name. url()/@import inside a style element: the start of the 'url(' or '@import' token. DOCTYPE: start of '<!DOCTYPE'. The end is the end of the anchored token (tag name, attribute including its closing quote, token up to its closing ')' or the keyword).
- **actual**: The element name as written, the attribute name as written, the decoded reference value, or the text '<!DOCTYPE' for a DOCTYPE.
- **expected**: 'no script element', 'no foreignObject element', 'no event handler attribute', 'no external reference', or 'bare DOCTYPE only' according to the kind.
- **notes**: ["Well-formedness is judged exactly as in files/content-type (XML 1.0 with Namespaces); a file that fails is reported there and skipped here. No XML parser is pinned in the dependency list, so an implementation must provide a non-validating parser with namespace support.","Not checked: scripting through animation targets (set/animate on href) and CSS escapes.","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "a.svg",
    "input": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"1\" height=\"1\"><rect width=\"1\" height=\"1\"/></svg>\n",
    "valid": true,
    "count": 0,
    "note": "Plain SVG."
  },
  {
    "level": "strict",
    "file": "a.svg",
    "input": "<svg xmlns=\"http://www.w3.org/2000/svg\"><style>.a{fill:red}</style><rect class=\"a\" width=\"1\" height=\"1\"/></svg>\n",
    "valid": true,
    "count": 0,
    "note": "A style element is allowed."
  },
  {
    "level": "strict",
    "file": "a.svg",
    "input": "<svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script></svg>\n",
    "valid": false,
    "count": 1,
    "note": "script element."
  },
  {
    "level": "strict",
    "file": "a.svg",
    "input": "<svg xmlns=\"http://www.w3.org/2000/svg\" onload=\"x()\"><rect/></svg>\n",
    "valid": false,
    "count": 1,
    "note": "Event handler attribute."
  },
  {
    "level": "strict",
    "file": "a.svg",
    "input": "<svg xmlns=\"http://www.w3.org/2000/svg\"><foreignObject><div/></foreignObject></svg>\n",
    "valid": false,
    "count": 1,
    "note": "foreignObject."
  },
  {
    "level": "strict",
    "file": "a.svg",
    "input": "<svg xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\"><image xlink:href=\"https://example.com/a.png\"/></svg>\n",
    "valid": false,
    "count": 1,
    "note": "External xlink:href; the xmlns values are not references."
  },
  {
    "level": "strict",
    "file": "a.svg",
    "input": "<svg xmlns=\"http://www.w3.org/2000/svg\"><use href=\"#a\"/><rect id=\"a\" fill=\"url(#g)\"/></svg>\n",
    "valid": true,
    "count": 0,
    "note": "Local references are allowed."
  },
  {
    "level": "strict",
    "file": "a.svg",
    "input": "<svg xmlns=\"http://www.w3.org/2000/svg\"><style>@import url(\"a.css\");</style></svg>\n",
    "valid": false,
    "count": 1,
    "note": "@import is always a violation; the url() inside the same rule is a second token but counted once as part of @import."
  },
  {
    "level": "strict",
    "file": "a.svg",
    "input": "<svg xmlns=\"http://www.w3.org/2000/svg\"><style>.a{background:url(https://e.com/x.png)}</style></svg>\n",
    "valid": false,
    "count": 1,
    "note": "External url() in a style element."
  },
  {
    "level": "strict",
    "file": "a.svg",
    "input": "<svg xmlns=\"http://www.w3.org/2000/svg\"><a href=\"java&#x73;cript:alert(1)\"><rect/></a></svg>\n",
    "valid": false,
    "count": 1,
    "note": "Character references are decoded before classification."
  },
  {
    "level": "strict",
    "file": "a.svg",
    "input": "<!DOCTYPE svg [<!ENTITY x \"y\">]>\n<svg xmlns=\"http://www.w3.org/2000/svg\"/>\n",
    "valid": false,
    "count": 1,
    "note": "Internal subset with an entity declaration."
  },
  {
    "level": "strict",
    "file": "a.svg",
    "input": "<!DOCTYPE svg>\n<svg xmlns=\"http://www.w3.org/2000/svg\"/>\n",
    "valid": true,
    "count": 0,
    "note": "A bare DOCTYPE is allowed."
  },
  {
    "level": "strict",
    "file": "a.svg",
    "input": "<svg xmlns=\"http://www.w3.org/2000/svg\"><image href=\"data:image/png;base64,AAAA\"/></svg>\n",
    "valid": true,
    "count": 0,
    "note": "Raster data URI of an allowed type."
  },
  {
    "level": "strict",
    "file": "a.svg",
    "input": "<svg xmlns=\"http://www.w3.org/2000/svg\"><image href=\"data:text/html;base64,AAAA\"/></svg>\n",
    "valid": false,
    "count": 1,
    "note": "Other data: types are violations."
  },
  {
    "level": "strict",
    "file": "a.svg",
    "input": "<svg xmlns=\"http://www.w3.org/2000/svg\"><image xlink:href=\"https://example.com/a.png\"/></svg>\n",
    "valid": true,
    "count": 0,
    "note": "The xlink prefix is undeclared, so the file is not well-formed with Namespaces; files/content-type reports it and this rule skips it."
  }
]
```

## files/symlink

- Axis: files
- Stop class: L
- Check stage: source

A symbolic link or junction exists in the source tree.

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

- **targets**: Every symbolic link and Windows junction (to a file or a folder), found without following links.
- **counting**: One diagnostic per link; links are never traversed, so nothing below a linked folder is listed through the link.
- **boundary**: Not applicable.
- **anchor**: The link itself: {file: path of the link, start 1:1, end 1:1}.
- **notes**: ["A symbolic link is never followed, so no content check (files/utf8, files/content-type, sizes, line rules and so on) is applied to it. Its name is checked like any other entry by files/name-chars, files/windows-reserved, files/reserved-dir, files/case-collision, files/name-length and files/path-length, and it counts as an entry of its parent folder for files/dir-entries.","A fixture marks a link with the input form 'symlink:<target>'.","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "link.html",
    "input": "symlink:real.html",
    "files": {
      "real.html": "<p>x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Symbolic link to a file."
  },
  {
    "level": "strict",
    "file": "linked-dir",
    "input": "symlink:real-dir",
    "files": {
      "real-dir/a.html": "<p>x</p>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Symbolic link to a folder; the folder content is not listed."
  },
  {
    "level": "strict",
    "file": "real.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Regular file."
  }
]
```

## files/trailing-whitespace

- Axis: files
- Stop class: C
- Check stage: source

A line ends with spaces or tabs (not inside pre).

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

- **targets**: Files with the exact extension .html, .css or .js that decode as UTF-8 without BOM.
- **counting**: One diagnostic per line that has a trailing run of one or more U+0020 or U+0009 characters immediately before its terminator (or the end of the file). A line of only spaces and tabs is a violation.
- **normalization**: Only U+0020 and U+0009 count; NBSP, U+3000 and other Unicode spaces do not. The CR of a CRLF terminator is not part of the run. Lines end at LF or CRLF only: a lone CR does not end a line, so spaces before a lone CR are not trailing. Columns are counted in Unicode code points.
- **boundary**: Not applicable.
- **anchor**: The trailing run: {file, start L:(first column of the run), end L:(column after the run)}.
- **notes**: ["Only files with the exact lowercase extension .html, .css or .js whose bytes decode as UTF-8 without a BOM are examined; a file reported by files/utf8 is skipped.","In HTML, a run that starts inside the content of a pre element (between the end of its start tag and the start of its end tag, as located by parse5) is exempt. textarea is not exempt. CSS and JS have no exemption (template literals included).","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "standard",
    "file": "a.css",
    "input": "a {\n  color: red; \n}\n",
    "valid": false,
    "count": 1,
    "note": "Trailing space."
  },
  {
    "level": "standard",
    "file": "a.css",
    "input": "a {\n  color: red;\t\n}\n",
    "valid": false,
    "count": 1,
    "note": "Trailing tab."
  },
  {
    "level": "standard",
    "file": "a.css",
    "input": "a {\n  color: red;\n}\n",
    "valid": true,
    "count": 0,
    "note": "Clean."
  },
  {
    "level": "standard",
    "file": "a.css",
    "input": "a {\n  \n}\n",
    "valid": false,
    "count": 1,
    "note": "A whitespace-only line."
  },
  {
    "level": "standard",
    "file": "a.css",
    "input": "a {\r\n  color: red;\r\n}\r\n",
    "valid": true,
    "count": 0,
    "note": "CRLF is not trailing whitespace."
  },
  {
    "level": "standard",
    "file": "a.css",
    "input": "a {\n  color: red; \rb: c;\n}\n",
    "valid": true,
    "count": 0,
    "note": "A lone CR does not end the line, so the space before it is not trailing."
  },
  {
    "level": "standard",
    "file": "a.html",
    "input": "<pre>x  \ny</pre>\n",
    "valid": true,
    "count": 0,
    "note": "Inside pre."
  },
  {
    "level": "standard",
    "file": "a.html",
    "input": "<textarea>x  \ny</textarea>\n",
    "valid": false,
    "count": 1,
    "note": "textarea is not exempt."
  },
  {
    "level": "standard",
    "file": "a.js",
    "input": "var a = 1; \n",
    "valid": true,
    "count": 0,
    "note": "NBSP is not counted."
  },
  {
    "level": "strict",
    "file": "a.js",
    "input": "var a = 1; \nvar b = 2; \n",
    "valid": false,
    "count": 2,
    "note": "Two lines, two diagnostics."
  },
  {
    "level": "relaxed",
    "file": "a.js",
    "input": "var a = 1; \n",
    "valid": true,
    "count": 0,
    "note": "Off at relaxed."
  }
]
```

## files/unused-asset

- Axis: files
- Stop class: O
- Check stage: site

An asset that no HTML, CSS or JS file statically references.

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
        "type": "string",
        "minLength": 1
      }
    }
  },
  "additionalProperties": false
}
```

### Judgment specification

- **targets**: Every asset (a file that is not .html, .css or .js) whose srcDir-relative path is not an exact entry of allow. Asset references are collected statically from every source file (pages, error pages, layouts, parts, CSS and JS), whether or not that file is itself used: HTML is parsed with scripting disabled and every element is scanned, including the content of noscript and template; HTML attributes per the reference table (href of a, area and link; src and srcset (each URL) of img and source; src and poster of video; src of audio and track; content of meta property="og:image"), CSS url() tokens and the quoted strings of image-set() and -webkit-image-set(), and JavaScript string literals (a template literal without expressions counts as a string literal) found by the shared reference extractor. A file reported by files/utf8, css/syntax or js/syntax contributes no references (SPEC-65). Only references that start with a single '/' are collected; the value is cut at the first '?' or '#', percent-decoded as UTF-8 and matched to the asset whose output path (source path without Route Group folders) is equal. form action and formaction are not asset references.
- **counting**: One diagnostic per asset with no reference.
- **normalization**: allow entries are exact srcDir-relative paths.
- **boundary**: One reference from any source file (even an unused one) is enough.
- **anchor**: The asset: {file, start 1:1, end 1:1}.
- **actual**: '0' (the number of references).
- **expected**: >= 1
- **notes**: ["There is no implicit exemption (for example favicon.ico or robots.txt must be referenced or listed in allow).","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "img/a.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "files": {
      "p.html": "<img src=\"/img/a.png\" alt=\"\">\n"
    },
    "valid": true,
    "count": 0,
    "note": "Referenced from a page."
  },
  {
    "level": "strict",
    "file": "img/a.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "valid": false,
    "count": 1,
    "note": "Not referenced."
  },
  {
    "level": "strict",
    "file": "img/a.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "files": {
      "index.css": ".a{background:url(/img/a.png)}\n"
    },
    "valid": true,
    "count": 0,
    "note": "Referenced from CSS url()."
  },
  {
    "level": "strict",
    "file": "img/a.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "files": {
      "app.js": "var u = \"/img/a.png\";\n"
    },
    "valid": true,
    "count": 0,
    "note": "Referenced from a JS string literal."
  },
  {
    "level": "strict",
    "file": "img/a.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "files": {
      "p.html": "<img src=\"/img/a.png?v=2\" alt=\"\">\n"
    },
    "valid": true,
    "count": 0,
    "note": "A query string is cut off."
  },
  {
    "level": "strict",
    "file": "img/a.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "files": {
      "p.html": "<img src=\"img/a.png\" alt=\"\">\n"
    },
    "valid": false,
    "count": 1,
    "note": "A relative reference is not collected."
  },
  {
    "level": "strict",
    "options": {
      "allow": [
        "robots.txt"
      ]
    },
    "file": "robots.txt",
    "input": "x",
    "valid": true,
    "count": 0,
    "note": "Listed in allow."
  },
  {
    "level": "standard",
    "file": "img/a.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "valid": false,
    "count": 1,
    "note": "Same at standard."
  },
  {
    "level": "relaxed",
    "file": "img/a.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "valid": true,
    "count": 0,
    "note": "Off at relaxed."
  },
  {
    "level": "strict",
    "file": "img/a.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "files": {
      "p.html": "<template><img src=\"/img/a.png\" alt=\"\"></template>\n"
    },
    "valid": true,
    "count": 0,
    "note": "A reference inside a template element counts."
  },
  {
    "level": "strict",
    "file": "img/a.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "files": {
      "index.css": ".a{background:image-set(\"/img/a.png\" 1x)}\n"
    },
    "valid": true,
    "count": 0,
    "note": "image-set() strings are references."
  },
  {
    "level": "strict",
    "file": "img/a.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "files": {
      "index.css": ".a{background:url(/img/a.png)\n"
    },
    "valid": false,
    "count": 1,
    "note": "The only reference is in a CSS file with a syntax error (unclosed block), which contributes no references."
  },
  {
    "level": "strict",
    "file": "img/a.png",
    "input": "base64:iVBORw0KGgoAAAANSUhEUg==",
    "files": {
      "app.js": "var u = \"/img/a.png\"; }\n"
    },
    "valid": false,
    "count": 1,
    "note": "The only reference is in a JS file with a syntax error, which contributes no references."
  }
]
```

## files/unused-layout

- Axis: files
- Stop class: O
- Check stage: site

A layout.html with no page or error page in its folder or below it.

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

- **targets**: Every file named layout.html outside the root _parts folder.
- **counting**: One diagnostic per layout.html such that no page and no error page lies in the layout's folder or any folder below it (at any depth, Route Group folders included). Whether the layout is actually applied to such a page (SPEC-19) does not matter.
- **normalization**: Not applicable.
- **boundary**: A layout with at least one page or error page below its folder is used, even when a nearer outer layout shadows it for every page there. A layout in a folder without any page or error page below it is unused. The root layout counts every page and error page of the site.
- **anchor**: The layout: {file, start 1:1, end 1:1}.
- **actual**: The layout's srcDir-relative path.
- **expected**: A page or error page in the layout's folder or below.
- **notes**: ["Error pages exist only in the source root, so they matter only to the root layout.","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "docs/layout.html",
    "input": "<kumito-slot></kumito-slot>\n",
    "files": {
      "docs/a.html": "<p>x</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "An inner layout with a page below it."
  },
  {
    "level": "strict",
    "file": "(g)/layout.html",
    "input": "<html><body><kumito-slot></kumito-slot></body></html>\n",
    "valid": false,
    "count": 1,
    "note": "No page or error page below the folder."
  },
  {
    "level": "strict",
    "file": "layout.html",
    "input": "<html><body><kumito-slot></kumito-slot></body></html>\n",
    "files": {
      "index.html": null,
      "guide.html": null,
      "about.html": null,
      "404.html": null,
      "(g)/layout.html": "<html><body><kumito-slot></kumito-slot></body></html>\n",
      "(g)/a.html": "<p>x</p>\n"
    },
    "valid": true,
    "count": 0,
    "note": "The root layout has pages below it (all of them are in the group); the nearer group outer layout shadowing it does not matter."
  },
  {
    "level": "strict",
    "file": "layout.html",
    "input": "<html><body><kumito-slot></kumito-slot></body></html>\n",
    "files": {
      "index.html": null,
      "guide.html": null,
      "about.html": null
    },
    "valid": true,
    "count": 0,
    "note": "An error page below the root counts as a page."
  },
  {
    "level": "strict",
    "file": "layout.html",
    "input": "<html><body><kumito-slot></kumito-slot></body></html>\n",
    "files": {
      "index.html": null,
      "guide.html": null,
      "about.html": null,
      "404.html": null
    },
    "valid": false,
    "count": 1,
    "note": "No page and no error page anywhere."
  },
  {
    "level": "relaxed",
    "file": "(g)/layout.html",
    "input": "<kumito-slot></kumito-slot>\n",
    "valid": true,
    "count": 0,
    "note": "Off at relaxed."
  }
]
```

## files/unused-part

- Axis: files
- Stop class: O
- Check stage: site

A part that no page, layout or part reachable from a page includes.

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

- **targets**: Every .html file in the root _parts folder (kind part).
- **counting**: A part is used when it is reachable: start from every page and error page; follow the layouts that apply to it (the layout chain of SPEC-19, outer to inner) and every kumito-include element found in the page, those layouts and every part reached, transitively. One diagnostic per part that is not reached.
- **normalization**: An include is a kumito-include element (HTML is parsed with scripting disabled; comments are not elements; elements inside template and noscript content count) whose src resolves to an existing part; src values that do not resolve are ignored here. Part names and src values are compared exactly.
- **boundary**: Parts that only include each other (including cycles), and parts included only by an unused layout, are unused.
- **anchor**: The part: {file, start 1:1, end 1:1}.
- **actual**: The part's srcDir-relative path.
- **expected**: A part reachable from a page.
- **notes**: ["A reached part is used even when composition of that page fails for another reason.","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "_parts/nav.html",
    "input": "<p>x</p>\n",
    "files": {
      "layout.html": "<kumito-include src=\"nav\"></kumito-include>\n<kumito-slot></kumito-slot>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Included by the root layout."
  },
  {
    "level": "strict",
    "file": "_parts/nav.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Nobody includes it."
  },
  {
    "level": "strict",
    "file": "_parts/a.html",
    "input": "<kumito-include src=\"b\"></kumito-include>\n",
    "files": {
      "_parts/b.html": "<kumito-include src=\"a\"></kumito-include>\n"
    },
    "valid": false,
    "count": 2,
    "note": "a includes b and b includes a, but no page reaches them: both are unused."
  },
  {
    "level": "strict",
    "file": "_parts/b.html",
    "input": "<p>x</p>\n",
    "files": {
      "_parts/a.html": "<kumito-include src=\"b\"></kumito-include>\n",
      "index.html": "<kumito-include src=\"a\"></kumito-include>\n"
    },
    "valid": true,
    "count": 0,
    "note": "Reached through part a, which the page includes."
  },
  {
    "level": "strict",
    "file": "_parts/nav.html",
    "input": "<p>x</p>\n",
    "files": {
      "(g)/layout.html": "<kumito-include src=\"nav\"></kumito-include>\n<kumito-slot></kumito-slot>\n"
    },
    "valid": false,
    "count": 1,
    "note": "Included only from a layout that applies to no page."
  },
  {
    "level": "strict",
    "file": "_parts/nav.html",
    "input": "<p>x</p>\n",
    "files": {
      "index.html": "<!-- <kumito-include src=\"nav\"></kumito-include> -->\n"
    },
    "valid": false,
    "count": 1,
    "note": "A comment is not an include."
  },
  {
    "level": "standard",
    "file": "_parts/nav.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Same at standard."
  },
  {
    "level": "relaxed",
    "file": "_parts/nav.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Same at relaxed."
  },
  {
    "level": "strict",
    "file": "_parts/nav.html",
    "input": "<p>x</p>\n",
    "files": {
      "index.html": "<template><kumito-include src=\"nav\"></kumito-include></template>\n"
    },
    "valid": true,
    "count": 0,
    "note": "An include inside a template element counts."
  }
]
```

## files/url-depth

- Axis: files
- Stop class: O
- Check stage: source

The number of URL segments of a page exceeds the limit (Route Group folders are not counted).

### Level defaults

```json
{
  "relaxed": {
    "max": 10
  },
  "standard": {
    "max": 5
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

- **targets**: Every page (kind page); error pages have no URL.
- **counting**: Depth = the number of non-empty segments of the page URL: '/' is 0, '/a/' is 1, '/a/b/' is 2. a/b.html and a/b/index.html both have depth 2.
- **normalization**: Route Group folders are removed before counting.
- **boundary**: Depth equal to max passes; more than max is a violation.
- **anchor**: The page: {file, start 1:1, end 1:1}.
- **actual**: The depth as a number string.
- **expected**: '<= ' followed by the limit.
- **notes**: ["Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "relaxed",
    "file": "d1/d2/d3/d4/d5/d6/d7/d8/d9/p.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Depth exactly 10."
  },
  {
    "level": "relaxed",
    "file": "d1/d2/d3/d4/d5/d6/d7/d8/d9/d10/p.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Depth 11, one over."
  },
  {
    "level": "standard",
    "file": "d1/d2/d3/d4/p.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Depth exactly 5."
  },
  {
    "level": "standard",
    "file": "d1/d2/d3/d4/d5/p.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Depth 6, one over."
  },
  {
    "level": "strict",
    "file": "d1/d2/d3/p.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Depth exactly 4."
  },
  {
    "level": "strict",
    "file": "d1/d2/d3/d4/p.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Depth 5, one over."
  },
  {
    "level": "strict",
    "file": "(g)/d1/d2/d3/p.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Route Group folder is not counted: depth 4."
  },
  {
    "level": "strict",
    "file": "d1/d2/d3/index.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "index.html gives URL /d1/d2/d3/, depth 3."
  }
]
```

## files/utf8

- Axis: files
- Stop class: L
- Check stage: source

An html, css, js or svg file is not valid UTF-8, or starts with a byte order mark.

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

- **targets**: Files whose lowercase extension is exactly .html, .css, .js or .svg.
- **counting**: One diagnostic per file.
- **normalization**: The bytes are decoded strictly as UTF-8 (WHATWG decoder with fatal errors, BOM not stripped). Overlong forms, encoded surrogates (U+D800..U+DFFF), code points above U+10FFFF and truncated sequences are invalid. A file starting with EF BB BF is a BOM violation. UTF-16 BOMs (FF FE, FE FF) fail as invalid UTF-8. NUL bytes are valid UTF-8 and are not reported here.
- **boundary**: A 0-byte file is valid.
- **anchor**: The whole file: {file, start 1:1, end 1:1}.
- **actual**: 'byte order mark' when the file starts with EF BB BF, otherwise 'invalid byte sequence' (the BOM check comes first).
- **expected**: 'UTF-8 without BOM'.
- **notes**: ["After a violation, rules that read the file content are not applied to the file (the file text is treated as unavailable); name, placement and size rules still apply.","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","Symbolic links and junctions are not followed and are not examined by this rule.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "a.html",
    "input": "base64:77u/PHA+eDwvcD4K",
    "valid": false,
    "count": 1,
    "note": "A UTF-8 byte order mark (EF BB BF) followed by '<p>x</p>'."
  },
  {
    "level": "strict",
    "file": "a.css",
    "input": "base64:YXt9Cg==",
    "valid": true,
    "count": 0,
    "note": "Plain ASCII."
  },
  {
    "level": "strict",
    "file": "a.js",
    "input": "base64:dmFyIGE9IoNlIjsK",
    "valid": false,
    "count": 1,
    "note": "Shift_JIS byte 83 is an invalid UTF-8 lead byte."
  },
  {
    "level": "strict",
    "file": "a.html",
    "input": "base64:wK8=",
    "valid": false,
    "count": 1,
    "note": "Overlong encoding of '/'."
  },
  {
    "level": "strict",
    "file": "a.html",
    "input": "base64:7aCA",
    "valid": false,
    "count": 1,
    "note": "Encoded surrogate U+D800."
  },
  {
    "level": "strict",
    "file": "a.html",
    "input": "base64:44E=",
    "valid": false,
    "count": 1,
    "note": "Truncated three-byte sequence."
  },
  {
    "level": "strict",
    "file": "a.html",
    "input": "base64:",
    "valid": true,
    "count": 0,
    "note": "Empty file is valid UTF-8."
  },
  {
    "level": "strict",
    "file": "a.txt",
    "input": "base64:g2U=",
    "valid": true,
    "count": 0,
    "note": "Only html, css, js and svg are decoded."
  }
]
```

## files/windows-reserved

- Axis: files
- Stop class: L
- Check stage: source

A file or folder name is a Windows reserved device name (con, prn, aux, nul, com1-com9, lpt1-lpt9, with or without an extension), or ends with '.' or a space.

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

- **targets**: Every file, every folder and every symbolic link (by link name).
- **counting**: One diagnostic per offending entry.
- **normalization**: The entry name without its extension (the part before the last '.'; a folder has no extension, so its whole name) is compared with con, prn, aux, nul, com1..com9, lpt1..lpt9 after ASCII lowercasing, so 'CON' and 'con.html' are violations, while 'console.html', 'com10.html' and 'com1.min.js' (stem 'com1.min') are not. Independently, a name whose last character is '.' or U+0020 is a violation.
- **boundary**: Exact match of the whole stem (the name before the last '.'); there is no length rule.
- **anchor**: The entry itself: {file: path of the entry, start 1:1, end 1:1}.
- **actual**: The entry's base name as written.
- **expected**: A name that is not a Windows device name and does not end in '.' or a space.
- **notes**: ["The same entry can also be reported by files/name-chars; both are reported.","Paths are relative to srcDir, use '/' as separator and are compared exactly (case-sensitive, no Unicode normalization). Entries ignored by the file listing (names starting with '.', Thumbs.db, desktop.ini) do not exist for this rule. Reported file paths use the usual project-root-relative form.","A file matched by files/junk (rule enabled, path not in its allow list) is exempt from this rule.","A symbolic link is not followed; its own name is checked like any other entry, and the link is also reported by files/symlink.","In examples, valid and count refer to diagnostics of this rule only; other rules may also report on the same fixture. filesGenerated expands template ({n} = 1..count) into files with the given content; a {\"repeat\"} input is the chunk repeated count times between optional prefix and suffix."]

### Examples

```json
[
  {
    "level": "strict",
    "file": "con.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Reserved device name with extension."
  },
  {
    "level": "strict",
    "file": "aux/index.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Folder named aux."
  },
  {
    "level": "strict",
    "file": "com9.css",
    "input": "a{}\n",
    "valid": false,
    "count": 1,
    "note": "com1 to com9 are reserved."
  },
  {
    "level": "strict",
    "file": "com10.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "com10 is not reserved."
  },
  {
    "level": "strict",
    "file": "console.html",
    "input": "<p>x</p>\n",
    "valid": true,
    "count": 0,
    "note": "Only exact device names are reserved."
  },
  {
    "level": "strict",
    "file": "lpt1.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "lpt1 to lpt9 are reserved."
  },
  {
    "level": "strict",
    "file": "a.html ",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Name ends with a space."
  },
  {
    "level": "strict",
    "file": "com1.min.js",
    "input": "var a = 1;\n",
    "valid": true,
    "count": 0,
    "note": "The stem is the part before the last '.', here 'com1.min', which is not a device name (files/name-chars reports it instead)."
  },
  {
    "level": "strict",
    "file": "CON.html",
    "input": "<p>x</p>\n",
    "valid": false,
    "count": 1,
    "note": "Uppercase is lowercased before the comparison."
  }
]
```
