const IN_APP = /FBAN|FBAV|FB_IAB|FBIOS|Instagram|musical_ly|Bytedance|TikTok|LinkedInApp|Snapchat|\bLine\/|; wv\)/i;

/**
 * O link foi aberto DENTRO de um aplicativo (Instagram, Facebook, TikTok…)?
 * Ali o Google recusa o login ("403 disallowed_useragent"). Portado de
 * fsalamoni/pickleball (src/core/domain/inAppBrowser.js).
 */
export function isInAppBrowser(userAgent = globalThis.navigator?.userAgent) {
  return IN_APP.test(String(userAgent || ''));
}
