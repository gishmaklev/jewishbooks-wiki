// ניווט בתוך ספרים ואיתור מפרשים לפי שמות הדפים
const VALUES = { א: 1, ב: 2, ג: 3, ד: 4, ה: 5, ו: 6, ז: 7, ח: 8, ט: 9, י: 10, כ: 20, ך: 20, ל: 30, מ: 40, ם: 40, נ: 50, ן: 50, ס: 60, ע: 70, פ: 80, ף: 80, צ: 90, ץ: 90, ק: 100, ר: 200, ש: 300, ת: 400 };

// ערך של מספר עברי, או null אם זו מילה רגילה
export function gematria(text) {
  const letters = text.replace(/["'״׳.: ]/g, '');
  if (!letters || letters.length > 4) return null;
  let total = 0;
  let last = Infinity;
  for (let i = 0; i < letters.length; i++) {
    const value = VALUES[letters[i]];
    if (!value) return null;
    const special = (letters.slice(i) === 'טו' || letters.slice(i) === 'טז') && last >= 10;
    if (special) return total + (letters[i + 1] === 'ו' ? 15 : 16);
    if (value > last || (value === last && value !== 400)) return null;
    total += value;
    last = value;
  }
  return total;
}

export function compareTitles(a, b) {
  const x = a.split('/');
  const y = b.split('/');
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    if (x[i] === y[i]) continue;
    const n = gematria(x[i]);
    const m = gematria(y[i]);
    if (n !== null && m !== null && n !== m) return n - m;
    return x[i].localeCompare(y[i], 'he');
  }
  return x.length - y.length;
}

const SIDES = { א: '.', ב: ':' }; // עמוד א' ועמוד ב'

export function navigation(title, titles) {
  const parts = title.split('/');
  const n = parts.length;
  if (n < 2) return null;
  // דף ועמוד: כל המסכת נחשבת רצף אחד
  const daf = n >= 3 && !!SIDES[parts[n - 1]] && gematria(parts[n - 2]) !== null &&
    (n >= 4 || parts[0] === 'בבלי');
  const depth = daf ? n - 2 : n - 1;
  const prefix = parts.slice(0, depth).join('/') + '/';
  // הספר הרחב, למעבר מסוף פרק לפרק הבא
  const book = parts.slice(0, Math.max(2, n - 2)).join('/') + '/';

  const wide = new Set([title]);
  titles.forEach(t => {
    if (!t.startsWith(book) && !t.startsWith(prefix)) return;
    const p = t.split('/');
    if (p.length !== n || (daf && !SIDES[p[n - 1]])) return;
    wide.add(t);
  });
  const all = [...wide].sort(compareTitles);
  const group = all.filter(t => t.startsWith(prefix));
  const i = group.indexOf(title);

  // עוברים לקבוצה סמוכה רק כשההבדל הוא במספר פרק, ולא בשם ספר
  const neighbour = step => {
    if (group[i + step]) return group[i + step];
    const other = all[all.indexOf(title) + step];
    if (!other || daf) return null;
    const p = other.split('/');
    const differs = parts.findIndex((part, k) => part !== p[k]);
    return gematria(parts[differs]) !== null && gematria(p[differs]) !== null ? other : null;
  };

  return {
    parents: parts.slice(0, -1).map((name, k) => ({ name, title: parts.slice(0, k + 1).join('/') })),
    previous: neighbour(-1),
    next: neighbour(1),
    daf,
    pages: group.map(t => {
      const p = t.split('/');
      return { title: t, label: daf ? p[n - 2] + SIDES[p[n - 1]] : p[n - 1] };
    }),
  };
}

const BASES = ['תנ"ך', 'בבלי'];
const OTHER_WORKS = ['משנה', 'תוספתא', 'ירושלמי'];

export function commentaries(title, titles) {
  const parts = title.split('/');
  if (!BASES.includes(parts[0]) || parts.length < 2) return [];
  const base = parts[0];
  const suffix = '/' + parts.slice(1).join('/');
  const found = new Map();
  titles.forEach(t => {
    if (t === title || !t.endsWith(suffix)) return;
    const prefix = t.slice(0, -suffix.length);
    const first = prefix.split('/')[0];
    if (BASES.includes(first) || OTHER_WORKS.includes(first)) return;
    if (BASES.some(b => b !== base && prefix.endsWith('/' + b))) return;
    found.set(t, { title: t, name: prefix.endsWith('/' + base) ? prefix.slice(0, -base.length - 1) : prefix });
  });
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name, 'he'));
}
