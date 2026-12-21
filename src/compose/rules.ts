/*
 * Why: The composition rules must be detected before malformed source is assembled.
 *
 * How: This module will judge each parsed HTML source once for the ten source-stage
 * rules owned by U3.
 *
 * Contract: Diagnostics use catalog rule IDs, stages and source locations; files whose
 * decoded text is null are not parsed or judged here.
 */
