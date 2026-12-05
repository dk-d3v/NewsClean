/**
 * Applies the user's hide rules on the sites that have some (ADR-0007). Registered at
 * document_start only for those sites. No imports, so it stays small. Every rule is
 * added on its own, so one bad selector cannot disable the others, and the whole script
 * is wrapped so a failure can never affect the page.
 */
void (async () => {
  try {
    // The rules for this host and each parent site: a rule for sozcu.com.tr also
    // applies on www.sozcu.com.tr and m.sozcu.com.tr
    const host = location.hostname.toLowerCase().replace(/^www\./, '');
    const labels = host.split('.');
    const keys: string[] = [];
    for (let i = 0; i <= labels.length - 2; i++) keys.push(`hide:${labels.slice(i).join('.')}`);
    const stored = await chrome.storage.local.get(keys);
    const selectors: string[] = [];
    for (const key of keys) {
      const rules: unknown = stored[key];
      if (!Array.isArray(rules)) continue;
      for (const rule of rules as { selector?: unknown }[]) {
        if (typeof rule.selector === 'string') selectors.push(rule.selector);
      }
    }
    if (selectors.length === 0) return;
    const style = document.createElement('style');
    style.dataset.newsclean = 'user-hide';
    (document.head ?? document.documentElement).append(style);
    const sheet = style.sheet;
    if (!sheet) return;
    for (const selector of selectors) {
      try {
        sheet.insertRule(`${selector} { display: none !important; }`, sheet.cssRules.length);
      } catch {
        // A selector this browser cannot parse is skipped; the others still apply
      }
    }
  } catch {
    // Never let this script disturb the page
  }
})();
