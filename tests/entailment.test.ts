import assert from "node:assert/strict";
import test from "node:test";
import type { Draft, Facts } from "../src/check.ts";
import { premise, sentences, support } from "../src/entailment.ts";

const facts: Facts = {
  "game.1": ["game", "Game", "Built with Unity 6."],
  "game.3": ["game", "Game", "It has 80 levels."],
};
const draft: Draft = {
  text: "Good question! It has 80 levels. Ask me more.",
  evidence: ["game.3", "game.1"],
  question: "How long is it?",
  kind: "grounded",
  lang: "en",
};

test("the best supported sentence decides, next to the cited records only", async () => {
  const read: string[] = [];
  const value = await support(draft, facts, async (records, text) => {
    assert.equal(records, "Game: It has 80 levels. Game: Built with Unity 6.");
    read.push(text);
    const entailment = text === "It has 80 levels." ? 0.9 : 0.1;
    return { entailment, neutral: 1 - entailment, contradiction: 0 };
  });
  assert.equal(value, 0.9);
  assert.deepEqual(read, [draft.text, "Good question!", "It has 80 levels.", "Ask me more."]);
});

test("Turkish text is split into sentences too", () => {
  assert.deepEqual(sentences("80 bölüm var. Ücretsiz mi? Evet!", "tr"), ["80 bölüm var.", "Ücretsiz mi?", "Evet!"]);
  assert.equal(premise([], facts), "");
});
