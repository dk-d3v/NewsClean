async () => {
  // Scroll down in steps so lazy slots load, then back to the top
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let y = 0; y < document.body.scrollHeight; y += 700) {
    window.scrollTo(0, y);
    await sleep(250);
  }
  await sleep(2000);
  window.scrollTo(0, 0);
  await sleep(500);

  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return (
      r.width > 0 &&
      r.height > 0 &&
      cs.visibility !== 'hidden' &&
      cs.display !== 'none' &&
      cs.opacity !== '0'
    );
  };
  const desc = (el) => {
    const r = el.getBoundingClientRect();
    return {
      tag: el.tagName,
      id: el.id.slice(0, 60),
      cls: String(el.className).slice(0, 80),
      size: `${Math.round(r.width)}x${Math.round(r.height)}`,
      top: Math.round(r.top + scrollY),
      parent: el.parentElement
        ? `${el.parentElement.tagName}#${el.parentElement.id}.${String(el.parentElement.className).slice(0, 50)}`
        : '',
    };
  };
  const adWord =
    /(^|[^a-z])(ad|ads|advert|reklam|banner|sponsor|dfp|gpt|masthead|adv|ilan)([^a-z]|$)|google_ads|adunit|ad-slot|adslot|reklam/i;

  // Visible frames other than video players
  const frames = [...document.querySelectorAll('iframe')]
    .filter(
      (f) =>
        visible(f) && f.getBoundingClientRect().width > 50 && f.getBoundingClientRect().height > 30,
    )
    .filter(
      (f) =>
        !/youtube\.com|youtube-nocookie|dailymotion|player\.|vimeo|twitter|instagram|facebook\.com\/plugins/.test(
          f.src,
        ),
    )
    .map((f) => ({ ...desc(f), src: (f.src || f.name || '').slice(0, 100) }));

  // Ad labels still visible
  const labels = [];
  for (const el of document.querySelectorAll('body *')) {
    if (el.children.length > 0) continue;
    const t = (el.textContent || '').trim();
    if (
      /^(reklam|advertisement|sponsorlu|sponsored|ilan|reklamı kapat|tanıtım)$/i.test(t) &&
      visible(el)
    )
      labels.push({ ...desc(el), text: t });
  }

  // Empty-looking boxes whose id or class suggests an ad slot
  const gaps = [];
  for (const el of document.querySelectorAll('div, section, aside, ins, figure')) {
    const name = `${el.id} ${el.className}`;
    if (!adWord.test(name) || !visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.height < 40 || r.width < 100) continue;
    const text = (el.innerText || '').trim();
    const media = el.querySelector('img, video, picture, a[href] img');
    if (text.length < 20 && !media) gaps.push({ ...desc(el), text });
  }
  // Keep only outermost gaps
  const outer = gaps.filter(
    (g, i) =>
      !gaps.some((o, j) => j !== i && o.top <= g.top && g.parent.includes(o.id || '@@') && o.id),
  );

  return {
    url: location.href,
    vw: innerWidth,
    height: document.body.scrollHeight,
    frames,
    labels: labels.slice(0, 20),
    gaps: outer.slice(0, 25),
  };
};
