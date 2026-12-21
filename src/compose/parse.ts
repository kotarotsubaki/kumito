/*
 * Why: Composition and source rules need identical parse5 trees, token records and
 * source positions.
 *
 * How: This module will wrap document and fragment parsing, tree walking including
 * template content, offset conversion, and shared HTML text helpers.
 *
 * Contract: Parsing always disables scripting and retains source-code locations; all
 * offsets remain UTF-16 offsets until converted to code-point columns.
 */
