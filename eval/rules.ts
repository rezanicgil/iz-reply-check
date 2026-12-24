// node eval/rules.ts [dev|test]
import { examples, passesRules, tally } from "./drafts.ts";

const set = process.argv[2] === "dev" ? "dev" : "test";
console.table(tally(examples(set), passesRules));
