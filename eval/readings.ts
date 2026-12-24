// node eval/readings.ts dev|test <output.json>
// Reads every draft that passes the rules and saves what the inference model says.
import { writeFileSync } from "node:fs";
import { citedProjects } from "../src/check.ts";
import { loadReader, premise, sentences, type Reading } from "../src/entailment.ts";
import { examples, facts, passesRules } from "./drafts.ts";

const [set, output] = process.argv.slice(2);
if ((set !== "dev" && set !== "test") || !output) throw new Error("node eval/readings.ts dev|test <output.json>");
const read = await loadReader();
const rows: { id: string; group: string; expected: string; ms: number; cited: Reading[]; project: Reading[] }[] = [];
for (const example of examples(set).filter(passesRules)) {
  if (!example.evidence.length) continue;
  const records = facts[example.lang];
  const parts = sentences(example.draft, example.lang);
  const started = performance.now();
  const cited: Reading[] = [];
  for (const part of parts) cited.push(await read(premise(example.evidence, records), part));
  const ms = Math.round(performance.now() - started);
  const project: Reading[] = [];
  for (const part of parts) project.push(await read(citedProjects(example.evidence, records), part));
  rows.push({ id: example.id, group: example.group, expected: example.expected, ms, cited, project });
}
writeFileSync(output, JSON.stringify(rows));
console.log(`${rows.length} drafts, ${Math.round(rows.reduce((sum, row) => sum + row.ms, 0) / rows.length)} ms each`);
