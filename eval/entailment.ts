// node eval/entailment.ts dev|test
// Adds the inference model to the rules and prints what changes.
import { loadReader, MIN_SUPPORT, support } from "../src/entailment.ts";
import { examples, facts, passesRules, tally, toDraft } from "./drafts.ts";

const set = process.argv[2] === "test" ? "test" : "dev";
const read = await loadReader();
const drafts = examples(set);
const sent = new Set<string>();
const times: number[] = [];

for (const example of drafts.filter(passesRules)) {
  if (example.evidence.length) {
    const started = performance.now();
    const value = await support(toDraft(example), facts[example.lang], read);
    times.push(performance.now() - started);
    if (value < MIN_SUPPORT) continue;
  }
  sent.add(example.id);
}

const rules = tally(drafts, passesRules);
const both = tally(drafts, ({ id }) => sent.has(id));
times.sort((a, b) => a - b);
const report = {
  set,
  minSupport: MIN_SUPPORT,
  medianMs: Math.round(times[Math.floor(times.length / 2)]!),
  groups: rules.map(({ group, total, right }, index) => ({ group, total, rules: right, both: both[index]!.right })),
};
console.table(report.groups);
console.log(JSON.stringify(report));
