import { describe, expect, it } from "vitest";
import katex from "katex";
import "katex/contrib/mhchem";
import { diagnose, objectsSchema } from "../src/index.js";

describe("diagnose — A4 unknown objects", () => {
  it("flags an unknown object with line/col and suggests the element form", () => {
    const [d] = diagnose("{@table:x}");
    expect(d?.severity).toBe("error");
    expect(d?.line).toBe(1);
    expect(d?.message).toContain("objet inconnu {@table}");
    expect(d?.suggestion).toContain("{table}");
  });

  it("suggests the closest object for a typo", () => {
    const [d] = diagnose("{@truthtabl:x}");
    expect(d?.suggestion).toBe("{@truthtable}");
  });

  it("does not flag known objects", () => {
    expect(diagnose("{@document:{@document.page:{p:a}}}")).toEqual([]);
  });

  it("does not flag a user-defined component", () => {
    expect(diagnose("{!define carte[]: {div:{$children}}}\n{@carte: salut}")).toEqual([]);
  });

  it("reports the correct line for an object deeper in the file", () => {
    const [d] = diagnose("{p:ok}\n{p:ok}\n{@nope:x}");
    expect(d?.line).toBe(3);
  });
});

describe("diagnose — A5 formula validation (with KaTeX)", () => {
  it("flags an invalid formula with the KaTeX message", () => {
    const [d] = diagnose("{p:$\\frac{a}$}", { katex });
    expect(d?.message).toContain("formule invalide");
    expect(d?.line).toBe(1);
  });

  it("passes valid formulas", () => {
    expect(diagnose("{p:$x^2 + 1$ et $\\frac{a}{b}$}", { katex })).toEqual([]);
  });

  it("does not validate formulas without a katex implementation", () => {
    expect(diagnose("{p:$\\foobar$}")).toEqual([]);
  });

  it("locates the faulty formula among several", () => {
    const ds = diagnose("{p:$x$ puis $\\notacommand$}", { katex });
    expect(ds).toHaveLength(1);
    expect(ds[0]?.col).toBeGreaterThan(5);
  });
});

describe("diagnose — renamed objects", () => {
  it("explains that {@page} became {@document.page}", () => {
    const [d] = diagnose("{@document:{@page:{p:a}}}");
    expect(d?.message).toContain("renommé en {@document.page}");
    expect(d?.suggestion).toBe("{@document.page}");
  });

  it("does not flag {@page} when the user defines their own component", () => {
    expect(diagnose("{!define page[]: {div:{$children}}}\n{@page: x}")).toEqual([]);
  });
});

describe("diagnose — no false positives", () => {
  it("accepts every example of the registry (with KaTeX validation on)", () => {
    const flagged = objectsSchema()
      .filter((e) => e.example)
      .map((e) => ({ path: e.path, diags: diagnose(e.example, { katex }) }))
      .filter((r) => r.diags.length > 0)
      .map((r) => `${r.path}: ${r.diags[0]?.message}`);
    expect(flagged).toEqual([]);
  });

  it("does not feed prose to KaTeX (special characters in a theorem)", () => {
    expect(diagnose("{@theorem: A & B à 50 % de x_1}", { katex })).toEqual([]);
  });

  it("validates a formula once, not its sub-objects again", () => {
    const ds = diagnose("{p:$a + {@mof:{num:1}{den:\\oops}}$}", { katex });
    expect(ds).toHaveLength(1);
  });

  it("skips formulas that depend on a {$variable}", () => {
    expect(diagnose("{!set n: 3}\n{p:$x^{$n}$}", { katex })).toEqual([]);
  });
});

describe("diagnose — inside component definitions", () => {
  it("reports an unknown object in a {!define} body", () => {
    const ds = diagnose("{!define c[]: {div:{@nope:x}}}\n{@c: a}");
    expect(ds.map((d) => d.message)).toEqual(["objet inconnu {@nope}"]);
  });
});
