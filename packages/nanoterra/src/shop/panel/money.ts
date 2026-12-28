// The two lines of a pay sheet that are the kit's own, because a player's money depends on them: the trust line and the test stamp. A game never writes them.
// It names its language (`lang` of `mountShop` and `payPanel`), and the kit's own translation shows. Any other language reads English.

import { TRUST_LINE } from "./words.js";

/** `stamp`: its two lines. */
export type MoneyLines = { trust: string; stamp: readonly [string, string] };

const LINES = {
  en: { trust: TRUST_LINE, stamp: ["TEST MODE:", "DO NOT PAY"] },
  es: { trust: "Se paga directo al creador. Sin comisión de red.", stamp: ["MODO DE PRUEBA:", "NO PAGUES"] },
  pt: { trust: "Pago direto a quem criou o jogo. Sem taxa de rede.", stamp: ["MODO DE TESTE:", "NÃO PAGUE"] },
  zh: { trust: "直接付给创作者，没有网络手续费。", stamp: ["测试模式：", "请勿付款"] },
  ja: { trust: "クリエイターに直接支払われます。ネットワーク手数料はありません。", stamp: ["テストモード：", "支払わないでください"] },
  ru: { trust: "Оплата идет прямо автору. Без комиссии сети.", stamp: ["ТЕСТОВЫЙ РЕЖИМ:", "НЕ ПЛАТИТЕ"] },
} satisfies Record<string, MoneyLines>;

/**
 * The lines for a language tag: "es-419", "pt-BR", "zh-Hans", "ja", "ru" and their relations ("es-ES", "pt-PT", "zh-CN"). Chinese in traditional
 * characters ("zh-Hant", "zh-TW", "zh-HK") reads English: the kit's Chinese is simplified. No tag, or any other language: English.
 * Each call gives a copy, so a game's code cannot change the lines that a sheet shows.
 */
export function moneyLines(lang?: string): MoneyLines {
  const { trust, stamp } = linesOf(lang);
  return { trust, stamp: [stamp[0], stamp[1]] };
}

function linesOf(lang?: string): MoneyLines {
  const tag = String(lang ?? "").toLowerCase();
  const first = tag.split(/[-_]/)[0]!;
  if (first === "zh" && (tag.includes("hant") || (!tag.includes("hans") && /[-_](tw|hk|mo)(?![a-z])/.test(tag)))) return LINES.en;
  return Object.prototype.hasOwnProperty.call(LINES, first) ? LINES[first as keyof typeof LINES] : LINES.en;
}
