/**
 * Static analysis for HTSL source — the foundation of `htsl check` and of the
 * editor's error reporting. It never throws: it returns a list of diagnostics with
 * line/column, the faulty source line, and (when possible) a suggestion.
 *
 * Covers today:
 *  - syntax errors recovered by the tolerant parser (unbalanced braces, …);
 *  - unknown objects `{@…}` (A4) with a "did you mean …?" suggestion;
 *  - objects renamed in a past version, with their replacement;
 *  - invalid KaTeX formulas (A5) when a `katex` implementation is provided.
 */
import { parse } from "./parser.js";
import { isKnownObject, listObjects } from "./objects/registry.js";
import { latexOfObject } from "./objects/math.js";
import type { KatexLike, Node, ObjectNode } from "./types.js";

export interface Diagnostic {
  severity: "error" | "warning";
  line: number;
  col: number;
  /** Short, human message, e.g. `objet inconnu {@table}`. */
  message: string;
  /** The faulty source line (for display). */
  excerpt?: string | undefined;
  /** A correction hint, e.g. `{table}` or `{@truthtable}`. */
  suggestion?: string | undefined;
}

export interface DiagnoseOptions {
  /** A KaTeX implementation; when given, every formula is validated (A5). For
   *  `{@ce}` (chemistry) it must have the mhchem extension loaded. */
  katex?: KatexLike;
}

/** Levenshtein distance (bounded use → tiny inputs, no optimisation needed). */
function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, (_, i) => [i, ...Array<number>(n).fill(0)]);
  for (let j = 0; j <= n; j++) dp[0]![j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i]![j] = Math.min(dp[i - 1]![j]! + 1, dp[i]![j - 1]! + 1, dp[i - 1]![j - 1]! + cost);
    }
  }
  return dp[m]![n]!;
}

/** Every registered *object* name (paths + aliases), for `{@…}` suggestions. */
function objectNames(): string[] {
  const names: string[] = [];
  for (const e of listObjects()) {
    if (e.kind !== "object") continue;
    names.push(e.path);
    for (const a of e.aliases) names.push(a);
  }
  return names;
}

/** Is `name` a registered plain element (so the fix is `{name}`, not `{@name}`)? */
function isKnownElementName(name: string): boolean {
  for (const e of listObjects()) {
    if (e.kind !== "element") continue;
    if (e.path === name || e.aliases.includes(name)) return true;
  }
  return false;
}

/** The closest known object name within edit distance 2, or null. */
function closestObject(name: string, candidates: string[]): string | null {
  let best: string | null = null;
  let bestD = Infinity;
  for (const c of candidates) {
    const d = editDistance(name, c);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return bestD <= 2 ? best : null;
}

/** Names removed in a past version → their replacement, so an old document gets an
 *  explicit migration hint instead of a vague "unknown object". */
const RENAMED: Record<string, { to: string; since: string }> = {
  page: { to: "document.page", since: "0.2.0" },
  feuille: { to: "document.page", since: "0.2.0" },
};

/** Formula objects (`$…$`, `{@mtb}`, `{@frac}`…) — the only ones KaTeX validates.
 *  Geometry and plots share the `math.` prefix but are not LaTeX. */
function isFormulaPath(path: string): boolean {
  return (
    path.startsWith("math.text.") || path.startsWith("math.object.") || path.startsWith("math.constant.")
  );
}

function childrenOf(node: Node): Node[] {
  if (node.type === "element" || node.type === "object") return node.children;
  if (node.type === "define") return node.body;
  if (node.type === "set") return node.value;
  return [];
}

/** Does the subtree reference a `{$variable}`? Its LaTeX is unknown before expansion. */
function hasVar(node: Node): boolean {
  return node.type === "var" || childrenOf(node).some(hasVar);
}

/**
 * Depth-first walk, also through `{!define}` bodies and `{!set}` values. `noMath` is
 * true inside a formula (the outer formula already covers its sub-objects) and inside
 * a component definition (its parameters are not substituted yet).
 */
function walk(node: Node, fn: (n: Node, noMath: boolean) => void, noMath = false): void {
  fn(node, noMath);
  const nested =
    noMath || node.type === "define" || (node.type === "object" && isFormulaPath(node.path));
  for (const c of childrenOf(node)) walk(c, fn, nested);
}

/** LaTeX of a formula object, or null when it cannot be built. */
function mathLatex(node: ObjectNode): string | null {
  try {
    return latexOfObject(node);
  } catch {
    return null;
  }
}

export function diagnose(source: string, opts: DiagnoseOptions = {}): Diagnostic[] {
  const diags: Diagnostic[] = [];
  const lines = source.split(/\r?\n/);
  const lineAt = (line: number): string | undefined => lines[line - 1];

  let ast: Node[];
  try {
    ast = parse(source, { mode: "tolerant" });
  } catch {
    return diags; // tolerant parse should not throw; bail safely if it does
  }

  // Component names defined in the file don't count as "unknown objects".
  const defined = new Set<string>();
  for (const n of ast) {
    walk(n, (x) => {
      if (x.type === "define") defined.add(x.name);
    });
  }

  const names = objectNames();

  const visit = (x: Node, noMath: boolean): void => {
    if (x.type === "error") {
      diags.push({
        severity: "error",
        line: x.loc.line,
        col: x.loc.col,
        message: x.message,
        excerpt: lineAt(x.loc.line),
      });
      return;
    }
    if (x.type !== "object") return;
    const at = { line: x.loc.line, col: x.loc.col, excerpt: lineAt(x.loc.line) };

    // A4 — unknown object (a `{!define}` of the same name makes it known).
    if (!isKnownObject(x.path) && !defined.has(x.path) && !defined.has(x.rawPath)) {
      const renamed = RENAMED[x.rawPath];
      if (renamed) {
        diags.push({
          severity: "error",
          ...at,
          message: `{@${x.rawPath}} a été renommé en {@${renamed.to}} (depuis la ${renamed.since})`,
          suggestion: `{@${renamed.to}}`,
        });
        return;
      }
      // Prefer `{name}` when it's a real element (the classic `{@table}` mistake),
      // else the closest known object within edit distance 2.
      const near = closestObject(x.rawPath, names);
      const suggestion = isKnownElementName(x.rawPath)
        ? `{${x.rawPath}} (élément, sans @)`
        : near
          ? `{@${near}}`
          : undefined;
      diags.push({ severity: "error", ...at, message: `objet inconnu {@${x.rawPath}}`, suggestion });
      return;
    }

    // A5 — invalid formula (only real formulas, once each, with KaTeX supplied).
    if (opts.katex && !noMath && isFormulaPath(x.path) && !hasVar(x)) {
      const tex = mathLatex(x);
      if (tex !== null && tex !== "") {
        try {
          opts.katex.renderToString(tex, { throwOnError: true, strict: "ignore" });
        } catch (e) {
          const first = (e as Error).message.split("\n")[0];
          diags.push({ severity: "error", ...at, message: `formule invalide : ${first}` });
        }
      }
    }
  };

  for (const n of ast) walk(n, visit);
  return diags;
}
