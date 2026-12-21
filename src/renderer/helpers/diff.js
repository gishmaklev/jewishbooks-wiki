// השוואת טקסטים (שורות, ובתוך שורה - מילים)
function diffTokens(a, b) {
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const x = a.slice(start, endA);
  const y = b.slice(start, endB);
  const out = a.slice(0, start).map(v => ({ type: 'same', value: v }));

  if (x.length * y.length > 4000000) {
    x.forEach(v => out.push({ type: 'del', value: v }));
    y.forEach(v => out.push({ type: 'add', value: v }));
  } else {
    const t = [];
    for (let i = 0; i <= x.length; i++) t.push(new Int32Array(y.length + 1));
    for (let i = x.length - 1; i >= 0; i--) {
      for (let j = y.length - 1; j >= 0; j--) {
        t[i][j] = x[i] === y[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < x.length || j < y.length) {
      if (i < x.length && j < y.length && x[i] === y[j]) {
        out.push({ type: 'same', value: x[i] });
        i++;
        j++;
      } else if (i < x.length && (j >= y.length || t[i + 1][j] >= t[i][j + 1])) {
        out.push({ type: 'del', value: x[i++] });
      } else {
        out.push({ type: 'add', value: y[j++] });
      }
    }
  }
  return out.concat(a.slice(endA).map(v => ({ type: 'same', value: v })));
}

const words = line => line.split(/(\s+)/).filter(Boolean);

// מחזיר שורות להצגה: { left: [חלקים], right: [חלקים] } או { gap: true }
export default function diffRows(oldText, newText, context = 2) {
  const ops = diffTokens((oldText || '').split(/\r?\n/), (newText || '').split(/\r?\n/));
  const rows = [];
  let dels = [];
  let adds = [];

  const flush = () => {
    for (let i = 0; i < Math.max(dels.length, adds.length); i++) {
      const parts = diffTokens(words(dels[i] || ''), words(adds[i] || ''));
      rows.push({
        changed: true,
        left: i < dels.length ? parts.filter(p => p.type !== 'add') : null,
        right: i < adds.length ? parts.filter(p => p.type !== 'del') : null,
      });
    }
    dels = [];
    adds = [];
  };

  ops.forEach(op => {
    if (op.type === 'del') dels.push(op.value);
    else if (op.type === 'add') adds.push(op.value);
    else {
      flush();
      const part = [{ type: 'same', value: op.value }];
      rows.push({ changed: false, left: part, right: part });
    }
  });
  flush();

  const keep = rows.map((row, i) =>
    rows.slice(Math.max(0, i - context), i + context + 1).some(r => r.changed)
  );
  const result = [];
  rows.forEach((row, i) => {
    if (keep[i]) result.push(row);
    else if (!result.length || !result[result.length - 1].gap) result.push({ gap: true });
  });
  return result;
}
