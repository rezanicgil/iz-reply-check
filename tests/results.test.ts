import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { examples, passesRules, tally } from "../eval/drafts.ts";
import { MIN_SUPPORT } from "../src/entailment.ts";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const results = JSON.parse(read("../data/results.json"));

test("the published numbers are what the rules do today", () => {
  const today = new Map(tally(examples("test"), passesRules).map((row) => [row.group, row]));
  for (const { group, total, rules } of results.groups)
    assert.deepEqual(today.get(group), { group, right: rules, total });
  assert.equal(results.minSupport, MIN_SUPPORT);
});

test("the README shows the published totals", () => {
  const sum = (key: "total" | "rules" | "both") =>
    results.groups.reduce((all: number, row: Record<string, number>) => all + row[key]!, 0);
  assert.equal(sum("total"), results.drafts);
  assert.ok(read("../README.md").includes(`| **All** | **${sum("rules")} / 60** | **${sum("both")} / 60** |`));
});
