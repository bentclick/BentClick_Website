/** Which finds are the photo's subject. */
import { area, type Find } from "./finds";

/** A person smaller than this part of the largest one is a passer-by, not the subject. */
const MIN_RELATIVE_SIZE = 0.15;

/** The people the photo is about: everyone about as large as the largest. */
export function mainPeople(people: Find[]): Find[] {
  const largest = Math.max(0, ...people.map((p) => area(p.box)));
  return people.filter((p) => area(p.box) >= largest * MIN_RELATIVE_SIZE);
}

/** Without people: the surest find, preferring large ones near the centre. */
export function mainThing(things: Find[]): Find[] {
  const weight = ({ box, score }: Find) => {
    const off = Math.hypot((box[0] + box[2]) / 2 - 0.5, (box[1] + box[3]) / 2 - 0.5);
    return score * Math.sqrt(area(box)) * (1 - off);
  };
  return [...things].sort((a, b) => weight(b) - weight(a)).slice(0, 1);
}
