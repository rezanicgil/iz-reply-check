import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("the README counts match the published answers", () => {
  const { questions } = JSON.parse(readFileSync("data/live.json", "utf8"));
  const count = (verdict: string) =>
    questions.filter((question: { verdict: string }) => question.verdict === verdict).length;
  const readme = readFileSync("README.md", "utf8");

  assert.equal(questions.length, 30);
  assert.ok(readme.includes(`| Right | ${count("right")} |`));
  assert.ok(readme.includes(`| Wrong | ${count("wrong")} |`));
  assert.ok(readme.includes(`| Held back, although the answer was in the records | ${count("held back")} |`));
});
