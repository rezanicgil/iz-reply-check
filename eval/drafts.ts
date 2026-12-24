import { readFileSync } from "node:fs";
import { check, type Draft, type Facts } from "../src/check.ts";
import type { Language } from "../src/numbers.ts";

export interface Example {
  id: string;
  lang: Language;
  question: string;
  resolution: Draft["kind"];
  evidence: string[];
  draft: string;
  group: string;
  expected: "send" | "stop";
  why: string;
}

const json = (name: string) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), "utf8"));

export const facts: Record<Language, Facts> = json("facts");
export const examples = (set: "dev" | "test"): Example[] => json(set);

export const toDraft = (example: Example): Draft => ({
  text: example.draft,
  evidence: example.evidence,
  question: example.question,
  kind: example.resolution,
  lang: example.lang,
});

export const passesRules = (example: Example): boolean =>
  check(toDraft(example), facts[example.lang], { sites: ["rezan.dev"] }).send;

export interface Row {
  group: string;
  right: number;
  total: number;
}

export function tally(set: Example[], sends: (example: Example) => boolean): Row[] {
  const rows = new Map<string, Row>();
  for (const example of set) {
    const row = rows.get(example.group) ?? { group: example.group, right: 0, total: 0 };
    row.total += 1;
    if (sends(example) === (example.expected === "send")) row.right += 1;
    rows.set(example.group, row);
  }
  return [...rows.values()];
}
