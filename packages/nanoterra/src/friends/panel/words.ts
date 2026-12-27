// Every word that the Friends key and panel show of their own, in plain English. A game gives `words` to `mountFriends` with the keys it wants to change, in
// its own words or language; the rest stay these. A text with a value in it is a function of that value: each is a whole message.
//
// The "nanoterra" mode shows Nanoterra's own window inside the panel: its words are Nanoterra's. The game's words cover the key, the heading and the
// question before a join.

import { PAD_BACK_WORD } from "../../input/glyph.js";

export type FriendsWords = {
  /** The key's word, the panel's heading and the window's name. */
  title: string;
  /** The key's name for a screen reader, with the badge's numbers (both 0: no badge). */
  keyName: (requests: number, online: number) => string;
  close: string;
  /** On the line that says what B does on a controller. */
  back: string;
  cancel: string;
  join: string;
  /** Before a join from the Nanoterra window. */
  leaveQuestion: string;
  // ---- the game's own list (mode "own") ----
  /** The name field. */
  nameField: string;
  add: string;
  showOnline: string;
  /** The groups' headings, with the number of players in each. */
  requestsGroup: (n: number) => string;
  friendsGroup: (n: number) => string;
  sentGroup: (n: number) => string;
  blockedGroup: (n: number) => string;
  empty: string;
  accept: string;
  decline: string;
  invite: string;
  remove: string;
  block: string;
  /** The key that takes back a request that the player sent. */
  withdraw: string;
  unblock: string;
  /** After an action, with the other player's name. */
  accepted: (name: string) => string;
  invited: (name: string) => string;
  asked: (name: string) => string;
  removeQuestion: (name: string) => string;
  blockQuestion: (name: string) => string;
  /** The line under a player's name. `onlineAt`: the player is online, and `line` is where they are or what waits. */
  online: string;
  offline: string;
  onlineAt: (line: string) => string;
  wantsToBeFriends: string;
  sent: string;
  blocked: string;
  invitesYou: (where: string) => string;
  /** The words of a refusal: the server's own (`text`, in English) and its HTTP status. Default: the server's words. */
  refusal: (text: string, status: number) => string;
  noAnswer: string;
};

export const FRIENDS_WORDS: FriendsWords = {
  title: "Friends",
  keyName: (requests, online) => ["Friends", requests > 0 ? `${requests} ${requests === 1 ? "request" : "requests"}` : "", online > 0 ? `${online} online` : ""].filter(Boolean).join(", "),
  close: "Close friends",
  back: PAD_BACK_WORD,
  cancel: "Cancel",
  join: "Join",
  leaveQuestion: "Leave this game to join your friend?",
  nameField: "A player's name",
  add: "Add",
  showOnline: "Show friends when I am online",
  requestsGroup: (n) => `Requests (${n})`,
  friendsGroup: (n) => `Friends (${n})`,
  sentGroup: (n) => `Sent (${n})`,
  blockedGroup: (n) => `Blocked (${n})`,
  empty: "No friends yet. Add a player by their name.",
  accept: "Accept",
  decline: "Decline",
  invite: "Invite",
  remove: "Remove",
  block: "Block",
  withdraw: "Cancel",
  unblock: "Unblock",
  accepted: (name) => `${name} is your friend now.`,
  invited: (name) => `Invited ${name}.`,
  asked: (name) => `Asked ${name}.`,
  removeQuestion: (name) => `Remove ${name} from your friends?`,
  blockQuestion: (name) => `Block ${name}? They will not see you or be able to ask you again.`,
  online: "Online",
  offline: "Offline",
  onlineAt: (line) => `Online · ${line}`,
  wantsToBeFriends: "Wants to be friends",
  sent: "Asked",
  blocked: "Blocked",
  invitesYou: (where) => `Invites you: ${where}`,
  refusal: (text) => text,
  noAnswer: "The game's server did not answer. Try again.",
};
