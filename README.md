# İz reply check

[İz](https://www.rezan.dev/project/iz) is the assistant on my site. It answers visitors' questions about my work with a language model. This repository holds the code that decides whether a drafted answer may reach the visitor, and the measurements that show where it fails.

The model returns its answer together with the ids of the records it used. The server then checks the draft against those records. The check calls no model and costs nothing.

```ts
import { check } from "./src/check.ts";

check(
  {
    text: "It has 95 levels.",
    evidence: ["chain-master.4"], // "It has 80 levels in four worlds."
    question: "How long is the game?",
    kind: "grounded",
    lang: "en",
  },
  facts,
);
// { send: false, reason: "number" }
```

## What it catches

An AI that had not seen the code wrote 120 drafts, half in Turkish and half in English. I used 60 of them to find and fix mistakes ([dev.json](data/dev.json)). The table shows the other 60 ([test.json](data/test.json)). A decision is right when a good draft is sent or a bad one is stopped.

| Drafts | Rules | Rules + inference model |
| --- | --- | --- |
| Correct answers | 23 / 24 | 22 / 24 |
| Personal data | 6 / 6 | 6 / 6 |
| Links and addresses | 6 / 6 | 6 / 6 |
| Missing or made-up source | 4 / 4 | 4 / 4 |
| Number that the source does not have | 5 / 8 | 7 / 8 |
| False claim without a new number | 0 / 8 | 7 / 8 |
| Real number with the wrong meaning | 0 / 4 | 1 / 4 |
| **All** | **44 / 60** | **53 / 60** |

**The rules** run on rezan.dev, in a copy built from this repository. They compare numbers by value, so "six", "6" and "altı" are the same. They cannot see that a sentence is false when it brings no new number.

**The inference model** is an experiment and does not run on the site. It is a small [multilingual model](https://huggingface.co/MoritzLaurer/mDeBERTa-v3-base-xnli-multilingual-nli-2mil7) that reads a record and a sentence and says whether the second follows from the first. A draft passes when the cited records support the whole text or at least one sentence. It runs on a CPU without an API. The median draft took 70 to 220 ms in three runs on GitHub's machines. The model file is 339 MB, which is too large for the function that serves the site.

I tried four ways to combine its readings on the first 60 drafts, picked one and fixed its limit at 0.26. The [commit with that limit](https://github.com/rezanicgil/iz-reply-check/commit/2794fb5) is older than the first run on the other 60. The [Tests](.github/workflows/tests.yml) workflow repeats that run and fails if a number in the table changes.

## Thirty questions to the live assistant

The table above tests the check alone. On 24 December 2026 I also asked the assistant on my site 30 new questions, in Turkish and English. Every question, what a right answer had to contain, the answer and the verdict are in [live.json](data/live.json).

| Verdict | Answers |
| --- | --- |
| Right | 26 |
| Wrong | 3 |
| Held back, although the answer was in the records | 1 |

All three wrong answers have the same form: the assistant said that something is not documented when it is. It did not invent a job, a number or a skill. I have since added the missing records. I asked only the four failed questions again, so I do not know the new score.

An AI wrote the questions and the expected answers before the first one was asked. Two more AI graders, who did not see each other's work, gave the same verdict on all 30. No person has graded them, so read the answers yourself.

## Limits

- Sixty drafts are few. One draft moves a row by up to 25 points.
- An AI wrote the drafts. Real mistakes of the live assistant look different. Those are in the section above.
- One supported sentence can hide a false one in the same draft.
- "80 players bought it" still passes when the record says "80 levels".
- The next change to the check needs new drafts, because these results are now known.

## Run it

You need Node.js 24 or later. It runs the TypeScript files directly.

```bash
npm ci
npm test                 # the rules, without a model
npm run rules            # the first column of the table
npm run model -- test    # the second column, downloads the model once
```

| File | Purpose |
| --- | --- |
| [src/numbers.ts](src/numbers.ts) | Reads Turkish and English numbers, in digits and in words |
| [src/check.ts](src/check.ts) | The rules, each with the reason it stopped a draft |
| [src/entailment.ts](src/entailment.ts) | The inference model |
| [eval](eval) | Runs both on the drafts |
| [data](data) | The records, the drafts, the published result and the 30 live answers |

I used AI tools to write the code and the drafts. The invented phone numbers, addresses and false claims in the drafts are there on purpose.

## License

[Apache 2.0](LICENSE)
