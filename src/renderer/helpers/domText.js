// עבודה על הטקסט המוצג: מיקומים, סימון והסרת סימון.
// נוגעים רק בתוכן הוויקי (vueWikitext), כדי לא להפריע לשאר המסך
const SKIP = '.fn-popup, sup, button, textarea, input, select';

export function textNodes(root) {
  const areas = root.classList.contains('vueWikitext')
    ? [root]
    : Array.from(root.querySelectorAll('.vueWikitext'));
  const nodes = [];
  areas.forEach(area => {
    const walker = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (!node.parentElement.closest(SKIP)) nodes.push(node);
    }
  });
  return nodes;
}

const BLOCKS = 'p, div, li, td, th, h1, h2, h3, h4, h5, h6, dd, dt, blockquote, pre, tr, table, ul, ol';

// הטקסט המלא והמיקום של כל חלק בו. בין פסקאות מוסיפים ירידת שורה
export function layout(root) {
  let text = '';
  let block = null;
  const parts = textNodes(root).map(node => {
    const current = node.parentElement.closest(BLOCKS);
    if (block && current !== block && !/\s$/.test(text)) text += '\n';
    block = current;
    const start = text.length;
    text += node.nodeValue;
    return { node, start };
  });
  return { parts, text };
}

// תחילת וסוף הסימון של המשתמש, כמיקום בתוך הטקסט
export function selectionPiece(root, range) {
  const { parts, text } = layout(root);
  let start = null;
  let end = null;
  parts.forEach(({ node, start: offset }) => {
    if (!range.intersectsNode(node)) return;
    const from = node === range.startContainer ? range.startOffset : 0;
    const to = node === range.endContainer ? range.endOffset : node.nodeValue.length;
    if (to > from) {
      if (start === null) start = offset + from;
      end = offset + to;
    }
  });
  if (start === null) return null;
  const chosen = text.slice(start, end);
  return chosen.trim() ? { start, end, text: chosen } : null;
}

export function mark(root, intervals, className) {
  if (!intervals.length) return;
  layout(root).parts.forEach(({ node, start }) => {
    const length = node.nodeValue.length;
    intervals
      .map(i => [Math.max(0, i.start - start), Math.min(length, i.end - start)])
      .filter(([a, b]) => b > a)
      .sort((a, b) => b[0] - a[0]) // מהסוף, כדי שהמיקומים לא יזוזו
      .forEach(([from, to]) => {
        if (to < node.nodeValue.length) node.splitText(to);
        const part = from ? node.splitText(from) : node;
        if (!part.nodeValue.trim()) return;
        const wrapper = document.createElement('mark');
        wrapper.className = className;
        part.parentNode.insertBefore(wrapper, part);
        wrapper.appendChild(part);
      });
  });
}
export function unmark(root) {
  root.querySelectorAll('mark.collected, mark.search-hit').forEach(el => {
    const parent = el.parentNode;
    while (el.firstChild) parent.insertBefore(el.firstChild, el);
    parent.removeChild(el);
    parent.normalize();
  });
}
