/*
 * Why: Output references and disable comments must be transformed without changing
 * unrelated source bytes.
 *
 * How: This module will apply basePath to HTML, CSS and JS references, substitute hashed
 * CSS and JS URLs, and remove disable comments.
 *
 * Contract: HTML uses parse5 serialization, CSS and JS preserve all non-target bytes,
 * and an empty basePath does not skip absolute og:image or hashed JS references.
 */
