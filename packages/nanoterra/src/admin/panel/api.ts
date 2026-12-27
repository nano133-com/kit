// Calls to the game's own server. Cookies stay on this site; nothing goes to another server.

import type { AdminSummary, SentBy } from "../store.js";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public body: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

/**
 * The words of a call that got no answer in the server's words: no connection ("Failed to fetch", "Load failed"), or an error page that is not the
 * server's JSON (a proxy's 502). One sentence of the kit's, with status 0: a game that translates has one thing to translate.
 */
export const NO_ANSWER = "The server did not answer. Try again.";
/** An error with the server's own words in it: they, and their status, are what a sheet's `refusal` word gets. */
export const saidByServer = (e: unknown): e is ApiError => e instanceof ApiError && typeof e.body.error === "string";
/** The words of any other fault: NO_ANSWER for a call with no answer; an error of the game's own (its person check) keeps its words. */
export const faultText = (e: Error): string => (e instanceof ApiError || ["TypeError", "AbortError", "TimeoutError"].includes(e.name) ? NO_ANSWER : e.message);

export type Api = {
  get<T>(path: string): Promise<T>;
  post<T>(path: string, body?: unknown): Promise<T>;
};

/** The calls of the admin: `base` is where the routes are ("/api/admin"), `send` is `fetch` (a test gives its own). */
export function createApi(base: string, send: typeof fetch = (...a) => fetch(...a)): Api {
  async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await send(`${base}${path}`, { credentials: "same-origin", ...init, headers: { "Content-Type": "application/json", ...(init.headers ?? {}) } });
    const text = await res.text();
    let body: Record<string, unknown> = {};
    try {
      const v: unknown = text ? JSON.parse(text) : {};
      if (v && typeof v === "object") body = v as Record<string, unknown>;
    } catch {
      body = {};
    }
    if (!res.ok) throw new ApiError(res.status, typeof body.error === "string" ? body.error : `The server answered ${res.status}. Try again.`, body);
    return body as T;
  }
  return {
    get: (path) => call(path),
    post: (path, body = {}) => call(path, { method: "POST", body: JSON.stringify(body) }),
  };
}

/** What `POST {base}/sendback` answers: the payment's state as it is now, and the whole summary with it (the totals changed). */
export type SendBackAnswer = { id: string; sent: boolean; sentAt: number | null; sentBy: SentBy | null; summary: AdminSummary };

/**
 * "I sent it" (`sent: true`) and its Undo (`sent: false`) for one payment to send back: `id` is the `orderId` of an item of the summary's `late` or
 * `sendBack`. Only when the summary says `canSendBack`. A function of its own, not a method of `Api`: the other panels that call `createApi` (the sign-in,
 * the shop, the friends) do not carry it.
 */
export const sendBack = (api: Api, id: string, sent: boolean): Promise<SendBackAnswer> => api.post<SendBackAnswer>("/sendback", { id, sent });
