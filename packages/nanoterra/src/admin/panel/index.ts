// "@nano133/nanoterra/admin/panel": the admin page of a game, drawn in the browser into one element. Plain DOM, no framework, no Three.js.
//
//   import { mountAdmin } from "@nano133/nanoterra/admin/panel";
//   import "@nano133/nanoterra/admin/style.css";
//   mountAdmin(document.getElementById("admin")!, { looks, signIn, signOut });
//
// The server part is "@nano133/nanoterra/admin" (the guard and the handler): it must not load this one.

export { mountAdmin } from "./mount.js";
export type { AdminCard, MountedAdmin, MountOptions } from "./mount.js";
export { ApiError, createApi } from "./api.js";
export type { Api } from "./api.js";
export { gameCard } from "./gameCard.js";
export { legalCard } from "./legalCard.js";
export type { LegalCard } from "./legalCard.js";
export { playsDiff, playsJson, playsPrompt, roundsView } from "./rounds.js";
export type { RoundsView } from "./rounds.js";
export { BODY_COLOURS, lookPicture, previewPicture, shelfFilter, shelfSort, shelfView } from "./shelf.js";
export { DEFAULT_LOGINS_NOTE, signinsCard } from "./signins.js";
export type { ShelfData, ShelfFilter, ShelfSort } from "./shelf.js";
export { orderMatches, ordersView } from "./orders.js";
export type { OrderFilter, OrdersView } from "./orders.js";
export { bestSellers } from "./overview.js";
export type { BestSeller } from "./overview.js";
export { PLAYERS_PAGE, playerFilter, playerMatches, playerSort, playersView } from "./players.js";
export type { PlayerFilter, PlayerSort } from "./players.js";
export { unmatchedCard } from "./unmatched.js";
export type { UnmatchedCard } from "./unmatched.js";
export { TABS, tabBar } from "./tabs.js";
export type { TabBar, TabId } from "./tabs.js";
// The themes (the ten, the owner's own, the main key): everything ./theme.ts exports.
export * from "./theme.js";
export { icon } from "./icons.js";
export type { IconName } from "./icons.js";
export { ADMIN_ICONS, adminIcon } from "./adminIcons.js";
export type { AdminIconName } from "./adminIcons.js";
// The pieces of the panel, for a card of the game's own (`cards`) that should look like the rest: the block key, the copy key, and the shared parts.
export { copyKey } from "./dom.js";
export { key, cell, chevron, confirmStep, copyBox, copyIconKey, dangerKey, filterKeys, fold, listRow, panel, rowFold, searchField, selectBox, sortControl, sortRows, stateTag, switchKey, tip } from "./ui.js";
export type { KeyOptions, KeyVariant, ConfirmOptions, ConfirmStep, CopyBoxOptions, FilterKey, FilterKeys, Fold, FoldOptions, Panel, PanelOptions, SortControl, SortDir, SortField, SwitchKey, TagKind } from "./ui.js";
export { date, day, dayTime, exactXno, padXno, rawXno, time, timeAgo, usd, xno } from "./format.js";
export type { Clock } from "./format.js";
export type { GameHub, GateState, GateView, PanelCtx, TabView } from "./context.js";
export { aiPrompt, centsOf, changeText, ownedIds, shelfStats, soldText } from "./shelfData.js";
export type { LookStats, ShelfOrder, ShelfPlayer } from "./shelfData.js";
// The Settings tab's short words (titles, tips, keys), so a game's test can pin them.
export { COLOUR_WORDS, DETAILS_WORDS, EDITOR_WORDS, MAINTENANCE_ROW, ROUNDS_WORDS, SIGNINS_WORDS, SWITCH_WORDS, THEME_WORDS } from "./settingsWords.js";
