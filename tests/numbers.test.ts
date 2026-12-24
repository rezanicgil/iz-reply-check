import assert from "node:assert/strict";
import test from "node:test";
import { numbers, type Language } from "../src/numbers.ts";

const values = (sentence: string, lang: Language) => numbers(sentence, lang).map((n) => n.value);

test("a number has the same value in digits and in words", () => {
  const cases: [string, Language, number[]][] = [
    ["six deliveries, 6 times", "en", [6, 6]],
    ["twenty-five views, over 90,000 views", "en", [25, 90000]],
    ["two hundred thousand and five", "en", [200000, 5]],
    ["90 bini aşkın izlenme, on yedi kilometre", "tr", [90000, 17]],
    ["beş yüz elli beş, sıfır bir", "tr", [555, 0, 1]],
    ["yarım milyonu aşkın", "tr", [1000000]],
  ];
  for (const [sentence, lang, expected] of cases) assert.deepEqual(values(sentence, lang), expected, sentence);
});

test("words that only look like numbers are left alone", () => {
  assert.deepEqual(values("yüz yüze görüşebiliriz, bu yüzden ona yaz", "tr"), []);
  assert.deepEqual(values("a 3D game for a B2B customer", "en"), []);
});

test("a spelled number below ten is marked, because it is often not a claim", () => {
  assert.deepEqual(numbers("one of them, 7 of them", "en"), [
    { value: 1, minor: true },
    { value: 7, minor: false },
  ]);
});
