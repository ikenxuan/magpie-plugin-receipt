const CODE39: Record<string, string> = {
  0: "111221211",
  1: "211211112",
  2: "112211112",
  3: "212211111",
  4: "111221112",
  5: "211221111",
  6: "112221111",
  7: "111211212",
  8: "211211211",
  9: "112211211",
  A: "211112112",
  B: "112112112",
  C: "212112111",
  D: "111122112",
  E: "211122111",
  F: "112122111",
  G: "111112212",
  H: "211112211",
  I: "112112211",
  J: "111122211",
  K: "211111122",
  L: "112111122",
  M: "212111121",
  N: "111121122",
  O: "211121121",
  P: "112121121",
  Q: "111111222",
  R: "211111221",
  S: "112111221",
  T: "111121221",
  U: "221111112",
  V: "122111112",
  W: "222111111",
  X: "121121112",
  Y: "221121111",
  Z: "122121111",
  "-": "121111212",
  ".": "221111211",
  $: "121212111",
  "/": "121211121",
  "+": "121112121",
  "%": "111212121",
  " ": "122111211",
  "*": "121121211",
};

export function createBarcode(value: string): {
  value: string;
  encoded: string;
  bars: Array<{ x: number; width: number }>;
  width: number;
} {
  const readable =
    String(value)
      .toUpperCase()
      .replace(/[^A-Z0-9. -$/+%]/g, "-")
      .slice(0, 20) || "MAGPIE";
  const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%";
  let sum = 0;
  for (const character of readable) sum += Math.max(0, alphabet.indexOf(character));
  const checksum = alphabet[sum % alphabet.length];
  const encoded = `*${readable}${checksum}*`;
  const bars: Array<{ x: number; width: number }> = [];
  let cursor = 0;

  for (let charIndex = 0; charIndex < encoded.length; charIndex += 1) {
    const pattern = CODE39[encoded[charIndex]] ?? "";
    for (let index = 0; index < pattern.length; index += 1) {
      const width = pattern[index] === "2" ? 2.4 : 1;
      if (index % 2 === 0) bars.push({ x: cursor, width });
      cursor += width;
    }
    if (charIndex < encoded.length - 1) cursor += 1;
  }

  return { value: readable, encoded, bars, width: cursor };
}
