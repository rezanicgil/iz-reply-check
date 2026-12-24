import type { Draft, Facts } from "./check.ts";

/** How a language inference model reads a sentence next to the records. The three add up to 1. */
export interface Reading {
  entailment: number;
  neutral: number;
  contradiction: number;
}

export type Reader = (premise: string, sentence: string) => Promise<Reading>;

const MODEL = "Xenova/mDeBERTa-v3-base-xnli-multilingual-nli-2mil7";

/** Loads a small multilingual inference model that runs on the CPU, without an API. */
export async function loadReader(model = MODEL): Promise<Reader> {
  const { AutoModelForSequenceClassification, AutoTokenizer } = await import("@huggingface/transformers");
  const tokenizer = await AutoTokenizer.from_pretrained(model);
  const network = await AutoModelForSequenceClassification.from_pretrained(model, { dtype: "q8" });
  const labels = Object.entries((network.config as unknown as { id2label: Record<string, string> }).id2label);
  return async (premise, sentence) => {
    const inputs = tokenizer(premise, { text_pair: sentence, truncation: true });
    const { logits } = await network(inputs);
    const raw = Array.from(logits.data as Float32Array);
    const top = Math.max(...raw);
    const weights = raw.map((value) => Math.exp(value - top));
    const total = weights.reduce((sum, value) => sum + value, 0);
    const reading: Reading = { entailment: 0, neutral: 0, contradiction: 0 };
    for (const [index, label] of labels)
      reading[label.toLowerCase() as keyof Reading] = weights[Number(index)]! / total;
    return reading;
  };
}

export const sentences = (text: string, lang: string): string[] =>
  Array.from(new Intl.Segmenter(lang, { granularity: "sentence" }).segment(text), ({ segment }) => segment.trim()).filter(
    Boolean,
  );

/** The cited records as plain text, each with the name of its project. */
export const premise = (ids: readonly string[], facts: Facts): string =>
  ids.map((id) => `${facts[id]![1]}: ${facts[id]![2]}`).join(" ");

// Chosen on data/dev.json, before the first run on data/test.json.
export const MIN_SUPPORT = 0.26;

/**
 * How well the cited records support the draft, from 0 to 1: the best reading of the whole
 * text or of one sentence. Small talk next to a fact needs no support of its own. The price is
 * that one supported sentence can hide a false one.
 */
export async function support(draft: Draft, facts: Facts, read: Reader): Promise<number> {
  const records = premise(draft.evidence, facts);
  let best = 0;
  for (const text of new Set([draft.text, ...sentences(draft.text, draft.lang)]))
    best = Math.max(best, (await read(records, text)).entailment);
  return best;
}
