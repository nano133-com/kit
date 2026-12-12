// One text for one token. `atob` (and Node's Buffer) decode base64 leniently: they drop the unused bits of the last character, and take "=" padding
// and the "+/" alphabet. So a signed token had several texts that decoded to the same signature, and each of them was valid. Nobody could make a token
// or change a claim with that, but a check that tells tokens apart by their text (a list of used ones) could be passed with another spelling. The
// checks that read a signature (the ticket's, the pending sign-in's) ask this first.

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/**
 * True when `text` is the one base64url spelling of its bytes, as an encoder writes it: only the base64url alphabet (no "=", no "+", no "/", no space),
 * a length that base64 can have, and 0 in the unused bits of the last character.
 */
export function oneSpelling(text: string): boolean {
  if (typeof text !== "string" || !/^[A-Za-z0-9_-]+$/.test(text)) return false;
  const rest = text.length % 4;
  if (rest === 1) return false;
  // 2 characters past a whole group hold 1 byte and 4 unused bits; 3 hold 2 bytes and 2 unused bits.
  const unused = rest === 2 ? 15 : rest === 3 ? 3 : 0;
  return (ALPHABET.indexOf(text[text.length - 1]) & unused) === 0;
}
