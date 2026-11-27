/**
 * CodeMirror linter for HTSL.
 *
 * Two sources of diagnostics:
 *  - by default, the engine's tolerant parser: lexer/parser problems become recovered
 *    `error` nodes carrying the original {@link HTSLError} message and location;
 *  - when a `diagnose` function is supplied (the engine's `diagnose`), its richer
 *    report is used instead: syntax errors **plus** unknown / renamed objects and
 *    invalid formulas, each with a suggestion and, when possible, a one-click fix.
 */
import { linter, type Action, type Diagnostic } from "@codemirror/lint";
import type { Extension } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import type { Node, ParseOptions } from "@noah-medra/htsl-core";

export type ParseFn = (source: string, options?: ParseOptions) => Node[];

export interface HtslDiagnostic {
  line: number;
  col: number;
  message: string;
  severity?: "error" | "warning";
  suggestion?: string | undefined;
}

/** The engine's `diagnose`, pre-bound to its options (e.g. a KaTeX instance). */
export type DiagnoseFn = (source: string) => HtslDiagnostic[];

export interface HtslLinterOptions {
  /** Use the engine's `diagnose` instead of the bare parser errors. */
  diagnose?: DiagnoseFn;
}

function walk(nodes: Node[], out: HtslDiagnostic[]): void {
  for (const n of nodes) {
    if (n.type === "error") out.push({ line: n.loc.line, col: n.loc.col, message: n.message });
    if (n.type === "element" || n.type === "object") walk(n.children, out);
    else if (n.type === "define") walk(n.body, out);
    else if (n.type === "set") walk(n.value, out);
  }
}

/** Pure helper: tolerant-parse `text` and return localized diagnostics. */
export function htslDiagnostics(text: string, parse: ParseFn): HtslDiagnostic[] {
  let ast: Node[] = [];
  try {
    ast = parse(text, { mode: "tolerant" });
  } catch {
    return [];
  }
  const out: HtslDiagnostic[] = [];
  walk(ast, out);
  return out;
}

const OBJECT_HEAD = /^\{@[\w.-]+/;

/**
 * Pure helper: end offset of the underline for a diagnostic starting at `from`.
 * An object opener is underlined whole (`{@table`), anything else on one character.
 */
export function diagnosticEnd(text: string, from: number): number {
  const head = OBJECT_HEAD.exec(text.slice(from, from + 80));
  return Math.min(from + (head ? head[0].length : 1), text.length);
}

/** `{@name}` suggestions can be applied automatically; prose hints cannot. */
const OBJECT_SUGGESTION = /^\{@([\w.-]+)\}$/;

/** Pure helper: the replacement text for a one-click fix, or null. */
export function quickFix(text: string, from: number, suggestion: string | undefined): string | null {
  const m = suggestion ? OBJECT_SUGGESTION.exec(suggestion) : null;
  if (!m || !OBJECT_HEAD.test(text.slice(from, from + 80))) return null;
  return `{@${m[1]}`;
}

/** CodeMirror extension producing underlined diagnostics from HTSL errors. */
export function htslLinter(parse: ParseFn, options: HtslLinterOptions = {}): Extension {
  return linter((view: EditorView): Diagnostic[] => {
    const doc = view.state.doc;
    const text = doc.toString();
    let found: HtslDiagnostic[];
    try {
      found = options.diagnose ? options.diagnose(text) : htslDiagnostics(text, parse);
    } catch {
      found = htslDiagnostics(text, parse); // never let a linter failure break editing
    }
    return found.map((d) => {
      const line = d.line >= 1 && d.line <= doc.lines ? doc.line(d.line) : doc.line(1);
      const from = Math.min(line.from + Math.max(0, d.col - 1), line.to);
      const to = diagnosticEnd(text, from);
      const fix = quickFix(text, from, d.suggestion);
      const actions: Action[] = fix
        ? [
            {
              name: `Remplacer par ${d.suggestion}`,
              apply: (v, f, t) => v.dispatch({ changes: { from: f, to: t, insert: fix } }),
            },
          ]
        : [];
      return {
        from,
        to,
        severity: d.severity ?? "error",
        message: d.suggestion && !fix ? `${d.message} — essayez : ${d.suggestion}` : d.message,
        ...(actions.length ? { actions } : {}),
      };
    });
  });
}
