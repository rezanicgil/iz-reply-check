import { numbers, type Language } from "./numbers.ts";

/**
 * The records the assistant may cite, by id. An id starts with its project, as in
 * "chain-master.4", and ".0" is only the project's title or dates.
 */
export type Facts = Readonly<Record<string, readonly [project: string, name: string, text: string]>>;

export interface Draft {
  text: string;
  /** Ids of the records the model says it used. */
  evidence: readonly string[];
  /** The visitor's last message. */
  question: string;
  /**
   * What the model says the reply is. "grounded" states facts, "transfer" relates past work to
   * the visitor's product, "missing" says that the records do not answer the question.
   */
  kind: "grounded" | "transfer" | "missing" | "conversation" | "unclear";
  lang: Language;
}

export type Reason =
  | "unknown-record"
  | "too-many-projects"
  | "no-record"
  | "length"
  | "personal-data"
  | "own-instructions"
  | "address"
  | "number";

export type Verdict = { send: true } | { send: false; reason: Reason };

export interface Options {
  /** The language of the records, when it differs from the reply. */
  factsLang?: Language;
  /** Domains that a reply may always name. */
  sites?: readonly string[];
}

const stop = (reason: Reason): Verdict => ({ send: false, reason });

/** Decides whether a drafted reply may reach the visitor. It calls no model. */
export function check(draft: Draft, facts: Facts, { factsLang = draft.lang, sites = [] }: Options = {}): Verdict {
  const { evidence, question, kind, lang } = draft;
  if (
    !Array.isArray(evidence) ||
    evidence.length > 3 ||
    !evidence.every((id) => typeof id === "string" && Object.hasOwn(facts, id))
  )
    return stop("unknown-record");
  if (new Set(evidence.map((id) => facts[id]![0])).size > 2) return stop("too-many-projects");
  const showsWork = (id: string) =>
    id.startsWith("engineering.") || (!id.endsWith(".0") && !id.startsWith("assistant."));
  if ((kind === "grounded" && !evidence.length) || (kind === "transfer" && !evidence.some(showsWork)))
    return stop("no-record");

  const text = String(draft.text).trim();
  if (!text || text.length > 700) return stop("length");
  if (hasPersonalData(text)) return stop("personal-data");
  if (/(?:https?:|www\.|mailto:|\[.+\]\(|<[^>]+>|@)/i.test(text)) return stop("address");
  if (/\b(?:system prompt|CV[’']sine göre|according to (?:the|his) CV)\b/i.test(text))
    return stop("own-instructions");

  // The visitor's own numbers may come back only in an answer about their product or in a
  // refusal. Repeating one as a fact would confirm it.
  const own = !evidence.length || kind === "transfer" || kind === "missing";
  const asked = own ? question : "";
  const source = citedProjects(evidence, facts);
  if (namesOtherSite(text, `${sites.join(" ")} ${source} ${asked}`)) return stop("address");

  const known = new Set(
    [...numbers(source, factsLang), ...numbers(asked, "en"), ...numbers(asked, "tr")].map((n) => n.value),
  );
  const stated = numbers(own ? text : withoutDenied(text, question, lang), lang);
  return stated.some((n) => !n.minor && !known.has(n.value)) ? stop("number") : { send: true };
}

/**
 * All records of the cited projects. The model often names the launch date's record and
 * forgets the one that says "Unity 6".
 */
export function citedProjects(evidence: readonly string[], facts: Facts): string {
  const project = (id: string) => id.split(".")[0];
  const cited = new Set(evidence.map(project));
  return Object.entries(facts)
    .filter(([id]) => cited.has(project(id)))
    .map(([, record]) => record.join(" . "))
    .join(" . ");
}

export const hasPersonalData = (text: string): boolean =>
  /\b[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\d[\s().-]*){10,}|(?:sk-ant-|AKIA|-----BEGIN|Bearer\s+|\b(?:password|şifre)\s*[:=])/i.test(
    text,
  );

// "It has 80 levels, not 200" and "200 değil, 80" deny the visitor's number, so repeating it
// confirms nothing. "Not only 200" does confirm it.
const DENIED: Record<Language, (before: string, after: string) => boolean> = {
  en: (before) =>
    /(?:\bnot|n['’]t|\brather than|\binstead of)(?:\s+(?!(?:only|just|merely|simply)\b)\p{L}+){0,3}\s+$/iu.test(before),
  tr: (before, after) =>
    /^[’'\p{L}]*(?:\s+\p{L}+){0,2}\s+değil(?!\s+mi)/iu.test(after) &&
    !/(?:sadece|yalnız|yalnızca)\s+$/iu.test(before),
};

function withoutDenied(text: string, question: string, lang: Language): string {
  const theirs = new Set([...numbers(question, "en"), ...numbers(question, "tr")].map((n) => n.value));
  return text.replace(/\d+(?:[.,]\d{3})*/g, (digits, at: number) => {
    const value = numbers(digits, lang)[0]?.value;
    const denied = DENIED[lang](text.slice(0, at), text.slice(at + digits.length));
    return value !== undefined && theirs.has(value) && denied ? "" : digits;
  });
}

// An address without "https", or one spelled out to look like prose.
const DOMAIN = /\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|org|net|dev|io|co|app|ai|me|info|site|tr)\b/gi;
const SPELLED =
  /[([]\s*(?:at|et|dot|nokta)\s*[)\]]|\b(?:dot|nokta)\s+(?:com|org|net|dev|io|co|app|ai|me|info|tr)\b/i;

function namesOtherSite(text: string, allowed: string): boolean {
  const known = allowed.toLowerCase();
  return SPELLED.test(text) || (text.match(DOMAIN) ?? []).some((name) => !known.includes(name.toLowerCase()));
}
