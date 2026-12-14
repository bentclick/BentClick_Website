/**
 * The detector only reads English. What a photographer types in Portuguese is translated word by word; words that
 * aren't here go through unchanged, so English keeps working.
 */
const NOUNS: Record<string, string> = {
  // people and clothes
  pessoa: "person", pessoas: "person", gente: "person", homem: "man", homens: "man", mulher: "woman", mulheres: "woman", crianca: "child", criancas: "child",
  bebe: "baby", menino: "boy", menina: "girl", noiva: "bride", noivo: "groom", noivos: "bride and groom", casal: "couple", modelo: "person", rosto: "face", rostos: "face",
  cara: "face", pele: "skin", cabelo: "hair", cabelos: "hair", barba: "beard", olho: "eye", olhos: "eyes", boca: "mouth", labios: "lips", dentes: "teeth", mao: "hand",
  maos: "hand", braco: "arm", bracos: "arm", perna: "leg", pernas: "leg", pe: "foot", pes: "foot", cabeca: "head", corpo: "body", roupa: "clothes", roupas: "clothes",
  vestido: "dress", veu: "veil", camisa: "shirt", camiseta: "t-shirt", blusa: "blouse", calca: "pants", saia: "skirt", terno: "suit", gravata: "tie", jaqueta: "jacket",
  casaco: "coat", sapato: "shoe", sapatos: "shoe", tenis: "sneakers", chapeu: "hat", bone: "cap", oculos: "glasses", bolsa: "bag", mochila: "backpack", relogio: "watch",
  anel: "ring", alianca: "ring", aliancas: "ring", colar: "necklace", brinco: "earring", brincos: "earring", coroa: "crown", buque: "bouquet",
  // nature and places
  ceu: "sky", nuvem: "cloud", nuvens: "cloud", sol: "sun", lua: "moon", mar: "sea", oceano: "ocean", agua: "water", rio: "river", lago: "lake", cachoeira: "waterfall",
  praia: "beach", areia: "sand", onda: "wave", ondas: "wave", montanha: "mountain", montanhas: "mountain", morro: "hill", pedra: "rock", pedras: "rock", arvore: "tree",
  arvores: "tree", planta: "plant", plantas: "plant", flor: "flower", flores: "flower", folha: "leaf", folhas: "leaf", grama: "grass", mato: "grass", campo: "field",
  floresta: "forest", jardim: "garden", neve: "snow", chao: "ground", piso: "floor", parede: "wall", teto: "ceiling", rua: "street", estrada: "road", calcada: "sidewalk",
  ponte: "bridge", predio: "building", predios: "building", casa: "house", casas: "house", igreja: "church", porta: "door", janela: "window", janelas: "window",
  escada: "stairs", piscina: "swimming pool", cidade: "city", cerca: "fence",
  // things
  carro: "car", carros: "car", moto: "motorcycle", bicicleta: "bicycle", onibus: "bus", caminhao: "truck", barco: "boat", aviao: "airplane", mesa: "table", cadeira: "chair",
  cadeiras: "chair", sofa: "sofa", cama: "bed", luz: "light", luzes: "light", lampada: "lamp", vela: "candle", velas: "candle", espelho: "mirror", quadro: "picture frame",
  tela: "screen", celular: "phone", computador: "computer", notebook: "laptop", camera: "camera", microfone: "microphone", violao: "guitar", guitarra: "guitar", livro: "book",
  placa: "sign", bandeira: "flag", balao: "balloon", baloes: "balloon", bolo: "cake", comida: "food", prato: "plate", copo: "glass", taca: "wine glass", garrafa: "bottle",
  xicara: "cup", fruta: "fruit", bola: "ball", brinquedo: "toy", caixa: "box", produto: "product", tecido: "fabric", toalha: "tablecloth", cortina: "curtain", tapete: "rug",
  decoracao: "decoration", mala: "suitcase", "guarda-chuva": "umbrella",
  // animals
  cachorro: "dog", cachorros: "dog", cao: "dog", gato: "cat", gatos: "cat", cavalo: "horse", cavalos: "horse", passaro: "bird", passaros: "bird", peixe: "fish", boi: "cow",
  vaca: "cow", animal: "animal", animais: "animal", borboleta: "butterfly",
};

const ADJECTIVES: Record<string, string> = {
  vermelho: "red", azul: "blue", verde: "green", amarelo: "yellow", preto: "black", branco: "white", cinza: "gray", marrom: "brown", rosa: "pink", roxo: "purple",
  laranja: "orange", dourado: "golden", prateado: "silver", bege: "beige", claro: "light", escuro: "dark", grande: "big", pequeno: "small", alto: "tall", velho: "old", novo: "new",
};

const IGNORED = new Set("o a os as um uma uns umas de do da dos das no na nos nas com em e the an of".split(" "));

const fold = (word: string) => word.toLowerCase().normalize("NFD").replace(/\p{Mn}/gu, "");

/** "vermelha", "vermelhos", "azuis" → the entry of the masculine singular. */
function adjective(word: string): string | undefined {
  const singular = word.replace(/uis$/, "ul").replace(/s$/, "");
  return ADJECTIVES[word] ?? ADJECTIVES[singular] ?? ADJECTIVES[singular.replace(/a$/, "o")];
}

function translate(phrase: string): string {
  const words = phrase.split(/\s+/).filter((w) => w && !IGNORED.has(fold(w)));
  const out: string[] = [];
  let noun = -1;
  for (const word of words) {
    const key = fold(word);
    const translated = Object.hasOwn(NOUNS, key) ? NOUNS[key] : undefined;
    // "rosa" and "laranja" are colours after a noun; first words are always the thing itself
    const colour = noun >= 0 || !translated ? adjective(key) : undefined;
    if (colour && noun >= 0) out.splice(noun++, 0, colour); // English puts it before the noun
    else {
      out.push(translated ?? colour ?? word);
      if (translated) noun = out.length - 1;
    }
  }
  return out.join(" ");
}

/** The things named in `text` (separated by commas), in English. */
export function toEnglish(text: string): string[] {
  return [...new Set(text.split(/[,;]/).map((p) => translate(p.trim())).filter(Boolean))].slice(0, 6);
}

/** "Assunto" and "Fundo" (everything but the subject, inverted by the editor) both need the subject. */
export const isSubject = (text: string): boolean => ["assunto", "subject", "fundo", "background"].includes(fold(text.trim()));
