// The pad check's second wall against passkeys (no-passkey.js is the first): navigator.credentials.create and .get refuse, and count each call. A
// script that drives the page can check that the count stays 0, so the first wall is the one that refused.
//
// The wall is on CredentialsContainer.prototype: WebKit (Safari, and every browser on iOS and iPadOS) can drop the navigator.credentials object and
// make a new one, and a wall on that object goes with it. It is on the object too, over anything that was put there before this file ran.
//
// It is a module of its own, and it imports nothing: no-passkey.js imports it before the sign-in's passkey code, so the wall is up before that code
// and every other module of the page runs.

let asked = 0;

/** How often anything asked navigator.credentials.create or .get. */
export const askedCount = () => asked;

async function wall() {
  asked++;
  throw new DOMException("The pad check makes no passkey.", "NotAllowedError");
}

for (const on of [globalThis.CredentialsContainer?.prototype, globalThis.navigator?.credentials]) {
  if (on) for (const name of ["create", "get"]) Object.defineProperty(on, name, { configurable: true, value: wall });
}
