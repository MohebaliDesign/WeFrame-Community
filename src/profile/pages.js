/* Lays any amount of writing over as many paper sheets as it needs.
   `blocks` is a list of elements. One with data-flow holds paragraphs that may continue on the next sheet. */
export function paginate(blocks, makeSheet, host) {
  const sheets = [];
  let page, body;
  const add = () => { page = makeSheet(sheets.length); host.append(page); body = page.querySelector('.write'); sheets.push(page); };
  const full = () => body.scrollHeight > body.clientHeight + 1;
  add();
  for (const block of blocks) {
    body.append(block);
    if (!full()) continue;
    if (!block.dataset.flow) {
      // does not fit: it starts the next sheet, unless it is alone on this one
      if (body.children.length > 1) { block.remove(); add(); body.append(block); }
      continue;
    }
    let rest = block, guard = 0;
    while (full() && guard++ < 24) {
      const next = cut(rest, full);
      if (!next) { if (body.children.length === 1) break; rest.remove(); add(); body.append(rest); continue; }
      add();
      body.append(next);
      rest = next;
    }
  }
  sheets.forEach(s => s.remove());
  return sheets;
}

/* Keeps in `block` what fits and returns a copy holding the rest, or null when not even three words fit. */
function cut(block, full) {
  const flow = block.querySelector('.flow'), paras = [...flow.children], rest = block.cloneNode(true), restFlow = rest.querySelector('.flow');
  rest.querySelector('h3')?.classList.add('sr');
  restFlow.replaceChildren();
  while (paras.length) {
    const p = paras[paras.length - 1], text = p.textContent;
    p.remove();
    if (!full()) {
      // this paragraph is the one that crosses the edge: find the last word that still fits
      flow.append(p);
      const words = text.split(/(?<=\s)/);
      let lo = 0, hi = words.length;
      while (lo < hi) { const m = (lo + hi + 1) >> 1; p.textContent = words.slice(0, m).join(''); if (full()) hi = m - 1; else lo = m; }
      if (lo < 3) { p.remove(); restFlow.prepend(line(text)); } else { p.textContent = words.slice(0, lo).join(''); const more = words.slice(lo).join(''); if (more.trim()) restFlow.prepend(line(more)); }
      break;
    }
    restFlow.prepend(line(text));
    paras.pop();
  }
  if (!flow.children.length) { flow.replaceChildren(...restFlow.children); rest.querySelector('h3')?.classList.remove('sr'); return null; }
  return rest;
}
const line = t => { const p = document.createElement('p'); p.textContent = t; return p; };
