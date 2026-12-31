# Kumito: instructions for contributors and coding agents

Kumito is a TypeScript npm package (CLI `kumito check` / `build` / `dev`) that composes and checks plain HTML and CSS, refuses to emit anything that breaks its rules, and lets an AI read the diagnostics and fix the source by itself. The MVP is specified in issue #1 and its child issues; each child issue holds the full text of its SPEC clauses and tests.

## Language

- Code, comments, commit messages, issues and pull requests are written in English.

## Commands

Node.js 24.15 or later and pnpm (the exact version is the `packageManager` field of `package.json`).

- `pnpm install --frozen-lockfile`: install. Never edit `pnpm-lock.yaml` by hand.
- `pnpm typecheck`: `tsc` over `src/` and `test/`, no emit.
- `pnpm build`: compile `src/` to `dist/`.
- `pnpm test`: `node --test "test/**/*.test.ts"`. Tests use `node:test` and `node:assert/strict` and run TypeScript directly through Node's type stripping.

## Conventions

- ESM only. Relative imports use the `.ts` extension (`import { x } from './x.ts'`); `rewriteRelativeImportExtensions` rewrites them on build. Use erasable TypeScript syntax only (no `enum`, no `namespace`, no constructor parameter properties).
- Layout of `src/`: `cli.ts`, `types.ts`, `config/`, `site/`, `compose/`, `check/` (rules under `check/rules/<axis>/`), `emit/`, `session/`, `dev/`, and later `pages/`. Dependencies flow one way: `cli -> session -> {config, site, compose, check, emit}`; `dev` is called from `cli`.
- Dependencies are fixed in `package.json`. Do not add or change a dependency; if you need one, stop and report it on the issue as a gap. The packages that influence verdicts (`html-validate`, `stylelint`, `postcss`, `css-tree`, `postcss-selector-parser`, `acorn`, `web-features`, `parse5`) are pinned to the exact versions recorded in `catalog/meta.json`; `test/repository.test.ts` checks that the two agree.
- HTTP uses `node:http`; hashing uses `node:crypto`. Do not add ajv or another JSON Schema validator at run time (`ajv` is a test-only devDependency).
- Every build is a full build: no incremental builds, caches or parallelization.
- `catalog/*.json` is the published rule catalog and is supplied by the maintainers. Read it; never edit it. Rules exist only if they are in the catalog; do not add rules or rule ids. If an example in the catalog disagrees with the implementation, change neither silently: report it in the pull request description when opening the pull request.
- Shared types live in `src/types.ts` and do not change after the foundation unit. If a change is needed, stop and report it on the issue as a gap.

## Units

The MVP is delivered in units. One unit is one issue and one pull request into `main`; units are merged in dependency order.

| Unit | Issue | Owns | Depends on |
|---|---|---|---|
| U1 foundation | #3 | `src/cli.ts`, `src/types.ts`, `src/config/` | none |
| U2 site resolution | #4 | `src/site/` | U1 |
| U3 composition and output shape | #5 | `src/compose/`, `src/emit/` | U2 |
| U4a check foundation | #6 | `src/check/` except `rules/<axis>/`, `docs/rules/` | U3 |
| U4b HTML, a11y, SEO rules | #7 | `src/check/rules/html/`, `a11y/`, `seo/` | U4a |
| U4c CSS rules | #8 | `src/check/rules/css/` | U4a |
| U4d JS rules | #9 | `src/check/rules/js/` | U4a |
| U4e file-structure and site rules | #10 | `src/check/rules/files/`, `site/` | U4a |
| U5 build session | #11 | `src/session/` | U3, U4a |
| U6 dev server | #12 | `src/dev/` | U4a to U4e, U5 |
| U7 AI-facing output | #13 | `src/pages/`, `src/emit/llms-txt.ts`, `src/emit/ai-index.ts`, `schema/kumito.ai-index.schema.json`, and additions listed in #13 | U1 to U6 |

Touch only the files your unit owns (plus its tests and fixtures under `test/`). Do not edit files owned by another unit.

## Implementation flow

1. Read the unit's issue completely, including the SPEC clauses and contract tests it lists.
2. Work test first: write the failing test for each contract test of the unit, run it and see it fail, write the smallest code that passes, then refactor. Cover normal, error, boundary and edge cases, not only the examples in the issue.
3. If the specification does not decide something you need, stop and report it on the issue as a gap. Do not choose silently.
4. Before opening the pull request, run `pnpm typecheck`, `pnpm build` and `pnpm test`.
5. Open one pull request into `main` that closes the unit's issue. The required status check is `ci`: it succeeds only when the whole matrix of 3 operating systems (Linux, Windows, macOS), Node.js 24 and 26, and x64 and arm64 passes.
6. Pull requests are squash-merged.

## Changes that need the maintainer

A pull request that touches any of `.github/**`, `package.json`, `pnpm-lock.yaml`, `AGENTS.md`, `README.md`, `LICENSE` or `catalog/**` is not merged automatically: the maintainer reviews it and approves it with the `owner-approved` label. The list is `business_gate.paths` in `.github/ai-flow.yml`. All other pull requests that pass `ci` are merged automatically.

## Labels

- Every issue and pull request has exactly one `type:` label (`bug`, `feature`, `refactor`, `test`, `docs`, `chore`) and at least one `area:` label.
- `area:` follows the layout of `src/`; `area: infra` covers `.github/`, packaging and repository tooling.
- `priority:` is optional, at most one. `status:` is set only when the state changes. Add `breaking-change` or `security` when they apply.
- A pull request inherits `type:`, `area:` and `priority:` from its issue; `area:` labels are also derived from the changed paths (`.github/ai-labels.json`).
- `owner-approved` is added only by the maintainer. Automation and agents never add it.
