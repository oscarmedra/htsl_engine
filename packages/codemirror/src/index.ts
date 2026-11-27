/**
 * @noah-medra/htsl-codemirror — reusable CodeMirror 6 extensions for HTSL.
 *
 *   import { htslLanguage, htslCompletion, htslLinter } from "@noah-medra/htsl-codemirror";
 */
export { htslLanguage, htslTokens } from "./language.js";
export type { HtslToken } from "./language.js";

export { htslCompletion } from "./completion.js";
export type { CompletionRegistry } from "./completion.js";

export { htslLinter, htslDiagnostics, diagnosticEnd, quickFix } from "./linter.js";
export type { ParseFn, HtslDiagnostic, DiagnoseFn, HtslLinterOptions } from "./linter.js";
