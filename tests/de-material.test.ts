import { describe, expect, it } from "vitest";
import { DE_BANK } from "@/lib/content/de/bank";
import { getSkill } from "@/lib/content/curriculum";

/** Every word written anywhere on a topic's lesson page, lower-cased. */
function lessonWords(id: string): Set<string> {
  const s = getSkill(id);
  const text = s.explanation.map((x) => [
    x.body, ...(x.points?.flatMap((p) => [p.label, p.rule, p.eg ?? ""]) ?? []),
    ...(x.table ? [...x.table.headers, ...x.table.rows.flat()] : []), ...(x.examples?.map((e) => e.fr) ?? []),
  ].join(" ")).join(" ") + " " + (s.tip ?? "");
  return new Set(text.toLowerCase().split(/[^a-zäöüß]+/));
}

describe("German lesson material", () => {
  it("irregular forms drilled in a topic are written out on its lesson page", () => {
    // Regular present-tense forms follow the ending table; these topics drill forms that can't be worked out.
    for (const id of ["de-w2-sein", "de-w2-haben", "de-w5-modals", "de-w8-perfekt-haben", "de-w8-perfekt-irregular", "de-w9-perfekt-sein"]) {
      const words = lessonWords(id);
      for (const d of DE_BANK[id].drills ?? []) {
        for (const w of d.answer[0].replace(/\[([^|\]]*)[^\]]*\]/g, "$1").toLowerCase().split(" ")) expect(words, `${id}: ${d.verb} ${d.subject} → ${w}`).toContain(w);
      }
    }
  });

  it("the clock topic teaches the numbers it asks for", () => {
    const words = lessonWords("de-w6-routine");
    for (const n of ["eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf"]) expect(words).toContain(n);
  });
});
