/** BERT's WordPiece tokenizer (uncased), for the text detector. */
export const CLS = 101;
export const SEP = 102;
const UNK = 100;
const PUNCTUATION = /([!-/:-@[-`{-~\p{P}])/gu;

function wordPieces(word: string, vocab: ReadonlyMap<string, number>): number[] {
  const ids: number[] = [];
  for (let start = 0; start < word.length; ) {
    let end = word.length;
    let id: number | undefined;
    for (; end > start; end--) {
      id = vocab.get((start > 0 ? "##" : "") + word.slice(start, end));
      if (id !== undefined) break;
    }
    if (id === undefined) return [UNK];
    ids.push(id);
    start = end;
  }
  return ids;
}

export function tokenize(text: string, vocab: ReadonlyMap<string, number>): number[] {
  const plain = text.toLowerCase().normalize("NFD").replace(/\p{Mn}/gu, "");
  const words = plain.replace(PUNCTUATION, " $1 ").split(/\s+/).filter(Boolean);
  return [CLS, ...words.flatMap((w) => wordPieces(w, vocab)), SEP];
}
