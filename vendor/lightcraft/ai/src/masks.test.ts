import { describe, expect, it } from "vitest";
import { type Find, keepBest, overlap } from "./finds";
import { isSubject, toEnglish } from "./phrases";
import { mainPeople, mainThing } from "./subject";
import { CLS, SEP, tokenize } from "./tokenizer";

const find = (box: Find["box"], score = 0.5): Find => ({ box, score });

describe("toEnglish", () => {
  it.each([
    ["céu", ["sky"]],
    ["o carro vermelho, a estrada", ["red car", "road"]],
    ["flores amarelas", ["yellow flower"]],
    ["Vestido de noiva", ["dress bride"]],
    ["rosa", ["pink"]],
    ["the red car", ["red car"]],
    ["céu, Céu", ["sky"]],
    [" , ", []],
  ])("%s", (text, expected) => expect(toEnglish(text)).toEqual(expected));

  it("knows the words that mean the subject, inverted or not", () => {
    for (const word of ["Assunto", "Subject", "fundo", " Background "]) expect(isSubject(word)).toBe(true);
    expect(isSubject("céu")).toBe(false);
  });
});

describe("finds", () => {
  it("keeps the surest of two boxes on the same thing", () => {
    const sure = find([0, 0, 0.5, 0.5], 0.9);
    const other = find([0.6, 0.6, 1, 1], 0.4);
    expect(keepBest([find([0, 0, 0.5, 0.49], 0.6), other, sure])).toEqual([sure, other]);
    expect(overlap([0, 0, 0.5, 0.5], [0.5, 0.5, 1, 1])).toBe(0);
  });

  it("subject: leaves passers-by out", () => {
    const bride = find([0.3, 0.1, 0.6, 1]);
    expect(mainPeople([bride, find([0.9, 0.5, 0.93, 0.6])])).toEqual([bride]);
    expect(mainPeople([])).toEqual([]);
  });

  it("subject without people: large and central wins", () => {
    const main = find([0.3, 0.3, 0.7, 0.7]);
    expect(mainThing([find([0, 0, 0.1, 0.1], 0.6), main])).toEqual([main]);
    expect(mainThing([])).toEqual([]);
  });
});

describe("tokenize", () => {
  const vocab = new Map([["red", 1], ["car", 2], ["##s", 3], [".", 4]]);
  it("splits words, plurals and punctuation", () => expect(tokenize("Red cars.", vocab)).toEqual([CLS, 1, 2, 3, 4, SEP]));
});
