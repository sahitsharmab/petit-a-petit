import type { Lang } from "@/lib/content/languages";
import { diffTokens } from "./evaluate";

/** One place where the answer differs from the correction: the learner's words and the right ones, with the words around them. */
interface Gap { wrong: string[]; right: string[]; before?: string; after?: string }

function gapsOf(answer: string, expected: string): Gap[] {
  const { answerMarks: a, expectedMarks: b } = diffTokens(answer, expected);
  const gaps: Gap[] = [];
  let i = 0;
  let j = 0;
  // Matched tokens pair up in order, so everything between two matches is one gap.
  while (i < a.length || j < b.length) {
    const start = j;
    const wrong: string[] = [];
    const right: string[] = [];
    while (i < a.length && !a[i].ok) wrong.push(a[i++].token);
    while (j < b.length && !b[j].ok) right.push(b[j++].token);
    if (wrong.length || right.length) gaps.push({ wrong, right, before: b[start - 1]?.token, after: b[j]?.token });
    i++;
    j++;
  }
  return gaps;
}

// ---------- French ----------

type Form = "m" | "f" | "vowel" | "pl";
/** Words that change with the noun after them: same family, different form. */
const DETERMINERS: Record<string, { family: string; form: Form }> = {};
const family = (name: string, forms: Partial<Record<Form, string>>) => {
  for (const [form, w] of Object.entries(forms)) DETERMINERS[w!] = { family: name, form: form as Form };
};
family("my", { m: "mon", f: "ma", pl: "mes" });
family("your", { m: "ton", f: "ta", pl: "tes" });
family("his / her", { m: "son", f: "sa", pl: "ses" });
family("our", { m: "notre", pl: "nos" });
family("your (vous)", { m: "votre", pl: "vos" });
family("their", { m: "leur", pl: "leurs" });
family("the", { m: "le", f: "la", vowel: "l'", pl: "les" });
family("a / some", { m: "un", f: "une", pl: "des" });
family("this / these", { m: "ce", f: "cette", vowel: "cet", pl: "ces" });

const SUBJECTS = new Set(["je", "j'", "tu", "il", "elle", "on", "nous", "vous", "ils", "elles"]);
const REFLEXIVE = new Set(["me", "m'", "te", "t'", "se", "s'", "nous", "vous"]);
const AVOIR = new Set(["ai", "as", "a", "avons", "avez", "ont", "j'ai"]);
const ETRE = new Set(["suis", "es", "est", "sommes", "êtes", "sont"]);
const PREPOSITIONS: Record<string, string> = {
  au: "à + le always becomes au (au cinéma, au Canada).",
  aux: "à + les always becomes aux (aux États-Unis).",
  du: "de + le always becomes du (du pain, du Canada).",
  des: "de + les always becomes des.",
  en: "Use en with feminine countries (en France) and transport (en train).",
  à: "Use à with cities (à Paris) and on foot / by bike (à pied, à vélo).",
};
const ENDINGS: [RegExp, RegExp, string][] = [
  [/^nous$/, /ons$/, "With nous, the verb ends in -ons"],
  [/^vous$/, /ez$/, "With vous, the verb ends in -ez"],
  [/^(ils|elles)$/, /ent$/, "With ils / elles, the verb ends in -ent (silent)"],
  [/^tu$/, /[sx]$/, "With tu, the verb ends in -s"],
  [/^(je|j')$/, /[esx]$/, "With je, the verb ends in -e or -s"],
  [/^(il|elle|on)$/, /[etd]$/, "With il / elle / on, the verb ends in -e, -t or -d"],
];

function explainFrench(g: Gap): string | undefined {
  const w = g.wrong.join(" ");
  const r = g.right.join(" ");
  // Negation already has its own note.
  if ([...g.wrong, ...g.right].some((t) => t === "ne" || t === "n'" || t === "pas")) return;

  // Swaps that can span two words: "j'ai" → "je suis", "à le" → "au".
  if (g.wrong.some((t) => AVOIR.has(t)) && g.right.some((t) => ETRE.has(t)) && g.after)
    return `« ${g.after} » takes être in the passé composé, not avoir (like aller, venir, partir, and every se verb).`;
  if (g.wrong.some((t) => ETRE.has(t)) && g.right.some((t) => AVOIR.has(t)) && g.after)
    return `« ${g.after} » takes avoir in the passé composé. Only aller, venir, partir… and se verbs take être.`;
  if (g.right.length === 1 && r in PREPOSITIONS && g.wrong.length && g.wrong.every((t) => t in PREPOSITIONS || ["à", "de", "le", "les", "la", "l'"].includes(t)))
    return PREPOSITIONS[r];

  if (g.wrong.length === 1 && g.right.length === 1) {
    const dw = DETERMINERS[w];
    const dr = DETERMINERS[r];
    if (dw && dr && dw.family === dr.family && g.after) {
      const noun = `« ${g.after} »`;
      if (dr.form === "pl") return `${noun} is plural, so "${dr.family}" is « ${r} », not « ${w} ».`;
      if (dw.form === "pl") return `${noun} is just one, so "${dr.family}" is « ${r} », not « ${w} ».`;
      if (dr.form === "vowel" || (dr.form === "m" && /^[aeiouéèêh]/i.test(g.after) && dw.form === "f"))
        return `${noun} starts with a vowel sound, so it's « ${r} » (easier to say than « ${w} »).`;
      if (dr.form === "f") return `${noun} is feminine, so "${dr.family}" is « ${r} », not « ${w} ».`;
      return `${noun} is masculine, so "${dr.family}" is « ${r} », not « ${w} ».`;
    }
    if (REFLEXIVE.has(w) && REFLEXIVE.has(r))
      return `The extra pronoun matches the subject: je → me, tu → te, il / elle → se, nous → nous, vous → vous (m', t', s' before a vowel). Here it's « ${r} ».`;

    const stemW = w.replace(/(er|ir|re|é|ée|és|ées|ez|e|es|s|ent|ons)$/, "");
    const stemR = r.replace(/(er|ir|re|é|ée|és|ées|ez|e|es|s|ent|ons)$/, "");
    const sameVerb = stemW.length >= 2 && stemW === stemR;
    if (sameVerb && /é$/.test(r) && /(er|ez)$/.test(w))
      return `After ${g.before && (AVOIR.has(g.before) || ETRE.has(g.before)) ? `« ${g.before} »` : "avoir / être"} you need the past participle: -er becomes -é (« ${r} »).`;
    if (sameVerb && /er$/.test(r) && !/er$/.test(w))
      return `After « ${g.before ?? "this word"} » the verb stays in the infinitive (the -er dictionary form): « ${r} ».`;
    if (r.startsWith(w) && /^(e|s|es)$/.test(r.slice(w.length)))
      return g.before && ETRE.has(g.before)
        ? `With être, the participle agrees with the subject: +e if feminine, +s if plural (« ${r} »).`
        : `The ending agrees with the noun: +e if feminine, +s if plural (« ${r} »).`;
    if (g.before && SUBJECTS.has(g.before)) {
      const rule = ENDINGS.find(([s, end]) => s.test(g.before!) && end.test(r));
      return rule ? `${rule[2]}: « ${g.before} ${r} ».` : `After « ${g.before} », the verb is « ${r} », not « ${w} ».`;
    }
  }
  if (!g.wrong.length && g.right.length === 1 && DETERMINERS[r] && g.after)
    return `French nouns need a little word in front: « ${r} ${g.after} ».`;
  if (!g.wrong.length) return `Missing: « ${r} ».`;
  if (!g.right.length) return `« ${w} » isn't needed here.`;
}

// ---------- German ----------

const DE_ARTICLES = new Set(["der", "die", "das", "den", "dem", "des", "ein", "eine", "einen", "einem", "einer", "eines", "kein", "keine", "keinen", "keinem", "keiner"]);
const DE_ENDINGS: [RegExp, RegExp, string][] = [
  [/^ich$/, /e$/, "With ich, the verb ends in -e"],
  [/^du$/, /st$/, "With du, the verb ends in -st"],
  [/^(er|sie|es|man)$/, /t$/, "With er / sie / es, the verb ends in -t"],
  [/^wir$/, /en$/, "With wir, the verb ends in -en"],
  [/^ihr$/, /t$/, "With ihr, the verb ends in -t"],
];

function explainGerman(g: Gap): string | undefined {
  const w = g.wrong.join(" ");
  const r = g.right.join(" ");
  if (g.wrong.length === 1 && g.right.length === 1) {
    if (DE_ARTICLES.has(w) && DE_ARTICLES.has(r)) {
      const noun = g.after ? ` « ${g.after} »` : "";
      if (/^(den|einen|keinen)$/.test(r) && !/^(dem|einem|keinem)$/.test(w))
        return `${noun ? `${noun.trim()} is masculine and` : "A masculine noun"} is the object here (accusative): der → den, ein → einen.`;
      if (/^(dem|einem|keinem|einer|keiner)$/.test(r))
        return `Dative here (after mit, zu, bei, von, aus, nach… or for the person receiving): der / das → dem, die → der, ein → einem.`;
      if (/^(der|die|das|ein|eine|kein|keine)$/.test(r) && /^(den|einen|keinen)$/.test(w))
        return `Only a masculine object changes (der → den, ein → einen).${noun} keeps « ${r} » here.`;
      return `The article matches the noun's gender${noun ? ` (${noun.trim()})` : ""}: der (masculine), die (feminine), das (neuter). Here it's « ${r} ».`;
    }
    if (g.before) {
      const rule = DE_ENDINGS.find(([s, end]) => s.test(g.before!) && end.test(r));
      if (rule) return `${rule[2]}: « ${g.before} ${r} ».`;
    }
  }
  if (!g.wrong.length) return `Missing: « ${r} ».`;
  if (!g.right.length) return `« ${w} » isn't needed here.`;
}

/**
 * Plain-language reasons for the differences between an answer and its correction, from fixed rules (no AI).
 * Returns at most three, most useful first; an empty list when no rule fits.
 */
export function explainMistake(answer: string, expected: string, lang: Lang = "fr"): string[] {
  const explain = lang === "de" ? explainGerman : explainFrench;
  // Tokens are lower-cased for matching; show words as written in the correction ("Supermarkt", not "supermarkt").
  const written = new Map(expected.split(/[\s.,!?;:«»“”"]+|(?<=')/).filter(Boolean).map((w) => [w.toLowerCase(), w]));
  const show = (t?: string) => (t === undefined ? t : written.get(t) ?? t);
  const out: string[] = [];
  for (const g of gapsOf(answer, expected)) {
    const why = explain({ ...g, after: show(g.after) });
    if (why && !out.includes(why)) out.push(why);
  }
  // Rule explanations first; plain "missing / not needed" lines last.
  return out.sort((x, y) => Number(/^Missing|isn't needed/.test(x)) - Number(/^Missing|isn't needed/.test(y))).slice(0, 3);
}
