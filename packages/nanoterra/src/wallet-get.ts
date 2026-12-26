// Where a player without Berry Wallet gets it, by the device: the link of the sign-in sheet and of the pay sheet.

const BERRY_GET = {
  ios: "https://apps.apple.com/us/app/berry-wallet-secure-nano/id6746388849",
  android: "https://play.google.com/store/apps/details?id=me.berry.wallet",
  desktop: "https://www.berrywallet.org/",
};

export function berryGet(): string {
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return BERRY_GET.ios;
  return /Android/.test(ua) ? BERRY_GET.android : BERRY_GET.desktop;
}
