import { describe, expect, it } from "vitest";
import { explainMistake } from "@/lib/french/explain-mistake";

const fr = (a: string, e: string) => explainMistake(a, e, "fr").join(" | ");
const de = (a: string, e: string) => explainMistake(a, e, "de").join(" | ");

describe("explainMistake (French)", () => {
  it("possessives and articles follow the noun", () => {
    expect(fr("J'ai oublié mon clés", "J'ai oublié mes clés")).toMatch(/« clés » is plural.*« mes »/);
    expect(fr("ma frère", "mon frère")).toMatch(/masculine/);
    expect(fr("le maison", "la maison")).toMatch(/feminine/);
    expect(fr("ma amie", "mon amie")).toMatch(/vowel/);
    expect(fr("les chat", "le chat")).toMatch(/just one/);
  });
  it("reflexive pronoun, auxiliary, agreement, participle", () => {
    expect(fr("je se amuse", "je m'amuse")).toMatch(/je → me/);
    expect(fr("j'ai allé au cinéma", "je suis allé au cinéma")).not.toBe("");
    expect(fr("il a allé", "il est allé")).toMatch(/takes être/);
    expect(fr("elle est allé", "elle est allée")).toMatch(/With être, the participle agrees/);
    expect(fr("j'ai parler", "j'ai parlé")).toMatch(/past participle/);
    expect(fr("je vais parle", "je vais parler")).toMatch(/infinitive/);
  });
  it("verb endings after the subject", () => {
    expect(fr("nous dormez", "nous dormons")).toMatch(/-ons/);
    expect(fr("tu sait", "tu sais")).toMatch(/With tu/);
  });
  it("prepositions and missing words", () => {
    expect(fr("je vais à le cinéma", "je vais au cinéma")).toMatch(/au/);
    expect(fr("je mange pomme", "je mange une pomme")).toMatch(/little word/);
  });
  it("says nothing when no rule fits instead of guessing", () => {
    expect(explainMistake("bonjour", "bonjour", "fr")).toEqual([]);
  });
});

describe("explainMistake (German)", () => {
  it("articles and verb endings", () => {
    expect(de("Ich sehe der Mann", "Ich sehe den Mann")).toMatch(/« Mann » is masculine and is the object/);
    expect(de("Es gibt ein Supermarkt", "Es gibt einen Supermarkt")).toMatch(/ein → einen/);
    expect(de("mit den Freund", "mit dem Freund")).toMatch(/Dative/);
    expect(de("Sie hat einen Katze", "Sie hat eine Katze")).toMatch(/Only a masculine object changes.*« Katze » keeps « eine »/);
    expect(de("du spielt", "du spielst")).toMatch(/-st/);
    expect(de("wir spielt", "wir spielen")).toMatch(/-en/);
  });
});
