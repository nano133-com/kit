// The pad check never makes a passkey and never uses one, on any address. On GitHub Pages and through a tunnel the page has a real https domain
// (on Pages one shared by every Pages site of the organisation), and there a passkey could be made for real and added to the visitor's keychain or
// password manager. So:
//
// - The import map gives the kit's sign-in this file in place of "@nano133/signin/passkey". It is the real module, but makePasskey, firstUse and
//   openPasskey refuse at once with the passkey fault "unsupported". They never reach navigator.credentials.
// - A second wall, passkey-wall.js: navigator.credentials.create and .get refuse too, and count each call.
//
// A module runs after the modules that it imports, in their order. This file imports passkey-wall.js first, and pad-check.js imports this file
// first, so the second wall is up before the sign-in's passkey code and any other kit code runs.

import { askedCount } from "./passkey-wall.js";
import { PasskeyError } from "./signin/dist/passkey.js";

export * from "./signin/dist/passkey.js";

let refused = 0;

/** How often the sign-in's passkey path was refused here, and how often anything asked navigator.credentials (it must stay 0). */
export const passkeyCounts = () => ({ refused, asked: askedCount() });

function refuse() {
  refused++;
  return new PasskeyError("unsupported");
}

export async function makePasskey() {
  throw refuse();
}

export async function firstUse() {
  throw refuse();
}

export async function openPasskey() {
  throw refuse();
}
