import { createHash } from "node:crypto";
import { WalletRefused, type RequestCheck, type RequestStore } from "./requests.js";
import { SigninError } from "./signature.js";

// NanChat: this package signs nobody in with it (since 0.5.4). Do not offer it.
//
// The names stay, so that a site that imports them still builds. Nothing here starts a request, reads an answer or checks
// a signature: a start is refused, an answer is refused, and a check says "expired", also for a request that an older
// version started or signed. Take the NanChat choice and its routes out of the site, and offer Berry Wallet and Nautilus.

export type NanchatOptions = {
  /** The site's host exactly as people see it ("example.com"). */
  host: string;
  store: RequestStore;
  ttlMs?: number;
  now?: () => number;
};

export type NanchatStart = { id: string; link: string; expiresAt: number };

const REFUSAL = "NanChat sign-in is turned off. Use Berry Wallet or Nautilus.";

/** The prefix of the text that NanChat signs. */
export const NANCHAT_PREFIX = "Signed Message: ";

/** @deprecated Always throws: this package makes no text for NanChat to sign. */
export const nanchatMessage = (_host: string, _nonce: string): string => {
  throw new Error(REFUSAL);
};

/** @deprecated A hash of a nonce, as the older versions keyed their requests. */
export const nanchatKey = (nonce: string) => createHash("sha256").update(nonce).digest("hex");

/** @deprecated Always throws: this package makes no link to NanChat. */
export function nanchatLink(_message: string, _url: string): string {
  throw new Error(REFUSAL);
}

/** @deprecated Always null: no posted message is a sign-in. */
export function nanchatNonce(_host: string, _message: unknown): string | null {
  return null;
}

/** @deprecated Always refused (SigninError, status 410): no request is made and no link. */
export async function startNanchat(_o: NanchatOptions, _p: { starter: string; answerUrl: string }): Promise<NanchatStart> {
  throw new SigninError(410, REFUSAL);
}

/** @deprecated Always refused (WalletRefused): no signature is read and nobody is signed in. */
export async function answerNanchat(_o: NanchatOptions, _body: Record<string, unknown>): Promise<string> {
  throw new WalletRefused(REFUSAL);
}

/** @deprecated Always `{ status: "expired" }`: a request that an older version signed is not delivered either. */
export async function checkNanchat(_o: Pick<NanchatOptions, "store" | "now"> & { deliverMs?: number }, _id: string, _starter?: string): Promise<RequestCheck> {
  return { status: "expired" };
}

/** @deprecated The body of a NanChat answer route's reply: always a refusal. */
export function nanchatReply(_host: string, refusal: string = REFUSAL) {
  return { ok: false, error: `NOT signed in: ${refusal}`, message: undefined as string | undefined };
}
