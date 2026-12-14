/** Describe, Subject and Sky: a phrase becomes boxes (detector), and each box an outline (SAM), joined in one mask. */
import { find } from "./detector";
import type { Find } from "./finds";
import { union } from "./image";
import { isSubject, toEnglish } from "./phrases";
import type { Mask, Photo } from "./protocol";
import { selectBox } from "./sam";
import type { OnProgress } from "./sessions";
import { mainPeople, mainThing } from "./subject";

/** What a photo without people is about: first a thing, then the place. */
const SUBJECTS = ["animal . flower . food . vehicle . building . product . object", "mountain . waterfall . tree . bridge . boat . rock . plant . landmark"];

async function findSubject(photo: Photo, onProgress: OnProgress): Promise<Find[]> {
  const people = mainPeople(await find(photo, "person", onProgress));
  if (people.length) return people;
  for (const things of SUBJECTS) {
    const main = mainThing(await find(photo, things, onProgress));
    if (main.length) return main;
  }
  return [];
}

/** Everything `text` names ("céu", "o carro vermelho, a estrada"); null when none of it is in the photo. */
export async function selectText(photo: Photo, text: string, onProgress: OnProgress): Promise<Mask | null> {
  const finds: Find[] = [];
  if (isSubject(text)) finds.push(...(await findSubject(photo, onProgress)));
  else for (const phrase of toEnglish(text)) finds.push(...(await find(photo, phrase, onProgress)));

  let mask: Mask | null = null;
  for (const { box } of finds) {
    const next = await selectBox(photo, box, onProgress);
    mask = mask ? { side: mask.side, logits: union(mask.logits, next.logits) } : next;
  }
  return mask;
}
