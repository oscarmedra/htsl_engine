import { describe, expect, it } from "vitest";
import { parse, diagnose } from "@noah-medra/htsl-core";
import { htslDiagnostics, diagnosticEnd, quickFix } from "../src/linter.js";

describe("htslDiagnostics", () => {
  it("reports an unclosed tag with line/column", () => {
    const ds = htslDiagnostics("{p:hello", parse);
    expect(ds).toHaveLength(1);
    expect(ds[0]!.message).toMatch(/jamais fermée/);
    expect(ds[0]!.line).toBe(1);
    expect(typeof ds[0]!.col).toBe("number");
  });

  it("reports an orphan closing brace", () => {
    expect(htslDiagnostics("hello}", parse).some((d) => /orpheline/.test(d.message))).toBe(true);
  });

  it("reports the error at the right line for multi-line input", () => {
    const ds = htslDiagnostics("{p:ok}\n{bad", parse);
    expect(ds.some((d) => d.line === 2 && /jamais fermée/.test(d.message))).toBe(true);
  });

  it("returns no diagnostics for valid input", () => {
    expect(htslDiagnostics("{p:ok}{div.box:{span:hi}}", parse)).toEqual([]);
  });

  it("never throws (tolerant) and reports something on malformed input", () => {
    expect(() => htslDiagnostics("{a[x=]:{@", parse)).not.toThrow();
    expect(htslDiagnostics("{a[x=]", parse).length).toBeGreaterThanOrEqual(1);
  });
});

describe("linter helpers — richer diagnostics from the engine's diagnose()", () => {
  it("underlines the whole object opener, one character otherwise", () => {
    const text = "{p:x} {@table:y}";
    expect(diagnosticEnd(text, 6)).toBe(6 + "{@table".length);
    expect(diagnosticEnd(text, 0)).toBe(1);
    expect(diagnosticEnd("ab", 1)).toBe(2); // never past the end
  });

  it("offers a one-click fix when the suggestion is an object", () => {
    const text = "{@document:{@page:a}}";
    const [d] = diagnose(text);
    const from = text.indexOf("{@page");
    expect(quickFix(text, from, d?.suggestion)).toBe("{@document.page");
  });

  it("offers no automatic fix for a prose hint", () => {
    const text = "{@table:x}";
    const [d] = diagnose(text);
    expect(d?.suggestion).toContain("{table}");
    expect(quickFix(text, 0, d?.suggestion)).toBeNull();
  });
});
