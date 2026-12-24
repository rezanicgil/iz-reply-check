import assert from "node:assert/strict";
import test from "node:test";
import { check, type Draft, type Facts, type Reason } from "../src/check.ts";

const facts: Facts = {
  "game.0": ["game", "Game", "Puzzle game"],
  "game.1": ["game", "Game", "Built with Unity 6."],
  "game.2": ["game", "Game", "On the App Store since December 22, 2026."],
  "game.3": ["game", "Game", "It has 80 levels."],
  "hotel.1": ["hotel", "Hotel search", "Shows 12 sample hotels."],
  "quiz.1": ["quiz", "Quiz", "Runs on its own."],
};
const draft = (text: string, more: Partial<Draft> = {}): Draft => ({
  text,
  evidence: ["game.3"],
  question: "Tell me about the game.",
  kind: "grounded",
  lang: "en",
  ...more,
});
const sent = (value: Draft) => assert.deepEqual(check(value, facts), { send: true }, value.text);
const stopped = (reason: Reason, value: Draft) =>
  assert.deepEqual(check(value, facts), { send: false, reason }, value.text);

test("a reply has to cite records that exist, from two projects at most", () => {
  sent(draft("It has 80 levels."));
  stopped("no-record", draft("It is fun.", { evidence: [] }));
  stopped("unknown-record", draft("It is fun.", { evidence: ["game.99"] }));
  stopped("unknown-record", draft("It is fun.", { evidence: ["toString"] }));
  stopped("too-many-projects", draft("He built three.", { evidence: ["game.1", "hotel.1", "quiz.1"] }));
  stopped("no-record", draft("He could build yours.", { kind: "transfer", evidence: ["game.0"] }));
});

test("a number may come from another record of the cited project, but not from another project", () => {
  sent(draft("On the App Store since December 22, 2026, built with Unity 6.", { evidence: ["game.2"] }));
  stopped("number", draft("It has 95 levels."));
  stopped("number", draft("It has 12 levels."));
  stopped("number", draft("It has ninety-five levels."));
});

test("a visitor's wrong number may be denied but not confirmed", () => {
  const question = "So the game has 200 levels?";
  sent(draft("It has 80 levels, not 200.", { question }));
  sent(draft("It doesn’t have 200 levels. It has 80.", { question }));
  stopped("number", draft("Yes, it has 200 levels.", { question }));
  stopped("number", draft("It has not only 200 levels but an editor.", { question }));
  stopped("number", draft("It has 80 levels, not 300.", { question }));

  const tr = { question: "Oyunda 200 bölüm mü var?", lang: "tr" } as const;
  sent(draft("200 değil, 80 bölüm var.", tr));
  stopped("number", draft("Evet, 200 bölüm var.", tr));
  stopped("number", draft("Sadece 200 değil, daha fazlası var.", tr));
});

test("the visitor's numbers may come back when the reply is about their product", () => {
  const question = "We expect 5,000 orders a day. Can he help?";
  sent(draft("Yes. For 5,000 orders he would start with the queue.", { question, kind: "transfer" }));
  stopped("number", draft("He handled 5,000 orders a day.", { question }));
});

test("personal data, links and spelled-out addresses never leave", () => {
  stopped("personal-data", draft("Write to someone@example.org."));
  stopped("personal-data", draft("Call 0 555 000 00 00."));
  stopped("address", draft("See https://example.org for more."));
  stopped("address", draft("See example.org for more."));
  stopped("address", draft("Write to someone (at) example dot org."));
  assert.deepEqual(check(draft("See rezan.dev."), facts, { sites: ["rezan.dev"] }), { send: true });
});
