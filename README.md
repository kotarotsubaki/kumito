<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo/kumito-lockup-reversed.svg">
    <img src="assets/logo/kumito-lockup.svg" alt="Kumito" width="360">
  </picture>
</p>

# Kumito

A small static site tool for writing internal design docs and OSS documentation in plain HTML and CSS, with strict, machine-enforced rules.

> **Status:** Early planning. Nothing is usable yet.

## Why

Most documentation does not need elaborate design. It needs pages that are easy to write, easy to review, and easy to keep healthy over time — by humans and by AI agents alike.

Kumito keeps the source as plain HTML and CSS and enforces a strict, detailed rule set at build time, so markup and styles that are hard to maintain never make it in.

## Planned features

- **Local preview** — run the site locally while you write.
- **Deploy** — publish the built site as static files.
- **Simple routing** — the file layout maps directly to URLs.
- **Strict rules** — lint HTML and CSS against fine-grained rules and fail the build on violations.
- **Shared HTML** — minimal composition at build time for shared parts such as headers and navigation.

## Name

*Kumito* comes from the Japanese 組む (*kumu*, "to assemble") and 糸 (*ito*, "thread").

## License

[MIT](LICENSE)
