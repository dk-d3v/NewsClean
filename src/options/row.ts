/** A list row's leading part: a site's first letter in a circle, then the given content. */
export function rowMain(site: string, ...content: (Node | string)[]): HTMLSpanElement {
  const main = document.createElement('span');
  main.className = 'row-main';
  const avatar = document.createElement('span');
  avatar.className = 'avatar';
  avatar.setAttribute('aria-hidden', 'true');
  avatar.textContent = site.replace(/^www\./, '').charAt(0);
  main.append(avatar, ...content);
  return main;
}

/** Sets one of the summary counts at the top of the page. */
export function setCount(id: string, value: number): void {
  const el = document.getElementById(id);
  if (el) el.textContent = value.toLocaleString(document.documentElement.lang || undefined);
}
