// מנוע החיפוש בתוכן הדפים
const MARKS = /[\u0591-\u05BD\u05BF-\u05C7]/g; // ניקוד וטעמים
const FINALS = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };

export const normalizeWord = word =>
  word
    .replace(MARKS, '')
    .replace(/["'״׳]/g, '')
    .replace(/[ךםןףץ]/g, c => FINALS[c])
    .toLowerCase();

// הסרת סימני ויקי כדי לחפש רק בטקסט הנקרא
export function plainText(source) {
  return (source || '')
    .replace(/<!--[\s\S]*?(-->|$)/g, ' ')
    .replace(/\[\[(?:[^[\]|]*\|)?([^[\]]*)\]\]/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\{\{[^{}|]*\|?|\}\}|'{2,}|={2,}|\{\||\|\}|\|-|[|[\]]/g, ' ');
}

const WORD = /[א-ת\u0591-\u05BD\u05BF-\u05C7a-zA-Z0-9"'״׳*?]+/g;

export function tokenize(text) {
  const original = text.match(WORD) || [];
  const words = [];
  const shown = [];
  original.forEach(word => {
    const normal = normalizeWord(word).replace(/[*?]/g, '');
    if (!normal) return;
    words.push(normal);
    shown.push(word);
  });
  return { words, shown };
}

const PREFIX = '(?:ו?(?:כש|מש|לכש|ש|ד|א)?(?:מה|וה|[בכלמ])?ה?)';
const SUFFIXES = ['ה', 'ת', 'ימ', 'ינ', 'ות', 'י', 'ו', 'כ', 'מ', 'נ', 'כמ', 'כנ', 'המ', 'הנ', 'נו', 'יו', 'יה', 'יכ', 'ינו', 'יהמ', 'יהנ', 'יכמ', 'תי', 'תמ', 'תו', 'תה', 'ותיו', 'ותיה', 'ותיהמ'];
const SUFFIX = `(?:${SUFFIXES.join('|')})?`;

// כתיב מלא/חסר: התעלמות מ-ו' ו-י' שאינן בתחילת המילה
const skeleton = word => word.charAt(0) + word.slice(1).replace(/[וי]/g, '');

// האם שתי מילים נבדלות באות אחת לכל היותר
function close(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let errors = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++errors > 1) return false;
    if (a.length >= b.length) i++;
    if (b.length >= a.length) j++;
  }
  return errors + (a.length - i) + (b.length - j) <= 1;
}

// פונקציה שבודקת האם מילה בדף מתאימה למילה שחיפשו. a|b = אחת מהן
export function matcher(term, options = {}) {
  const tests = term.split('|').filter(Boolean).map(raw => {
    const word = normalizeWord(raw);
    if (/[*?]/.test(word)) {
      const pattern = word
        .replace(/[^א-תa-z0-9*?]/g, '')
        .replace(/\*/g, '[א-תa-z0-9]*')
        .replace(/\?/g, '[א-תa-z0-9]');
      const regex = new RegExp(`^${pattern}$`);
      return w => regex.test(w);
    }
    const list = [w => w === word];
    if (options.partial) list.push(w => w.includes(word));
    if (options.prefixes || options.inflections) {
      let stem = word;
      let suffix = '';
      if (options.inflections) {
        if (word.length >= 4) stem = word.replace(/(ימ|ינ|ות|ה)$/, '');
        suffix = SUFFIX;
      }
      const regex = new RegExp(`^${PREFIX}${stem}${suffix}$`);
      list.push(w => regex.test(w));
    }
    if (options.spelling && word.length >= 3) {
      const base = skeleton(word);
      list.push(w => skeleton(w) === base);
    }
    if (options.similar && word.length >= 4) list.push(w => close(w, word));
    return w => list.some(test => test(w));
  });

  const cache = new Map();
  return w => {
    let result = cache.get(w);
    if (result === undefined) {
      result = tests.some(test => test(w));
      cache.set(w, result);
    }
    return result;
  };
}

const VALUES = { א: 1, ב: 2, ג: 3, ד: 4, ה: 5, ו: 6, ז: 7, ח: 8, ט: 9, י: 10, כ: 20, ל: 30, מ: 40, נ: 50, ס: 60, ע: 70, פ: 80, צ: 90, ק: 100, ר: 200, ש: 300, ת: 400 };

export const gematriaValue = word => word.split('').reduce((sum, c) => sum + (VALUES[c] || 0), 0);

export function compile(query, options) {
  const base = { terms: [], excluded: [], options };
  if (options.mode === 'simple') return { ...base, phrase: tokenize(query).words };

  const kind = options.kind || 'words';
  if (kind === 'acronym' || kind === 'finals') {
    const letters = normalizeWord(query).replace(/[^א-ת]/g, '').split('');
    return { ...base, letters: letters.length > 1 ? letters : [], last: kind === 'finals' };
  }
  if (kind === 'gematria') {
    const number = /^\s*\d+\s*$/.test(query) ? Number(query) : gematriaValue(tokenize(query).words.join(''));
    return { ...base, number };
  }

  const split = text => text.trim().split(/\s+/).filter(Boolean);
  return {
    ...base,
    terms: split(query).map(term => matcher(term, options)),
    excluded: split(options.exclude || '').map(term => matcher(term, options)),
  };
}

export const isEmpty = c =>
  !((c.phrase && c.phrase.length) || (c.letters && c.letters.length) || c.number || c.terms.length);

// מקומות המילים המתאימות לראשי תיבות, סופי תיבות או גימטריה
function sequences(words, { letters, last, number }) {
  const hits = new Set();
  for (let i = 0; i < words.length; i++) {
    if (letters) {
      const ok = letters.every((letter, k) => {
        const word = words[i + k];
        const normal = FINALS[letter] || letter;
        return word && word[last ? word.length - 1 : 0] === normal;
      });
      if (ok) letters.forEach((l, k) => hits.add(i + k));
    } else {
      let sum = 0;
      for (let k = i; k < words.length && k < i + 7; k++) {
        const value = gematriaValue(words[k]);
        if (!value) break;
        sum += value;
        if (sum >= number) {
          if (sum === number) for (let j = i; j <= k; j++) hits.add(j);
          break;
        }
      }
    }
  }
  return hits.size ? [...hits].sort((a, b) => a - b) : null;
}

// מקומות בטקסט המוצג שיש להדגיש
export function hitIntervals(text, compiled) {
  const tokens = [];
  const words = [];
  const regex = new RegExp(WORD.source, 'g');
  let match;
  while ((match = regex.exec(text))) {
    const normal = normalizeWord(match[0]).replace(/[*?]/g, '');
    if (!normal) continue;
    words.push(normal);
    tokens.push({ start: match.index, end: match.index + match[0].length });
  }
  return (locate(words, compiled) || []).map(i => tokens[i]);
}

// החיפוש עובר בכתובת הדף, כדי שיודגש גם בלשונית חדשה
export const toQuery = (query, options) => JSON.stringify({ q: query, o: options });

export function fromQuery(value) {
  if (!value) return null;
  try {
    const { q, o } = JSON.parse(value);
    return compile(q, o);
  } catch (err) {
    return null;
  }
}

// מחזיר את מקומות המילים שנמצאו, או null
function locate(words, compiled) {
  const { phrase, terms, excluded, options } = compiled;
  if (compiled.letters || compiled.number) {
    const needed = compiled.number || compiled.letters.length;
    return needed ? sequences(words, compiled) : null;
  }

  if (phrase) {
    if (!phrase.length) return null;
    const hits = [];
    const last = phrase.length - 1;
    for (let i = 0; i + last < words.length; i++) {
      // המילה הראשונה והאחרונה יכולות להיות חלק ממילה
      const ok = phrase.every((part, k) => {
        const word = words[i + k];
        if (last === 0) return word.includes(part);
        if (k === 0) return word.endsWith(part);
        if (k === last) return word.startsWith(part);
        return word === part;
      });
      if (ok) for (let k = 0; k <= last; k++) hits.push(i + k);
    }
    return hits.length ? hits : null;
  }

  if (!terms.length || excluded.some(test => words.some(test))) return null;
  const positions = terms.map(test => {
    const found = [];
    words.forEach((w, i) => test(w) && found.push(i));
    return found;
  });
  if (positions.some(p => !p.length)) return null;

  const gap = options.distance; // מספר המילים המרבי שבין מילה למילה. null = בכל הדף
  if (gap === null || gap === undefined || terms.length === 1) return [].concat(...positions);

  const hits = new Set();
  if (options.ordered) {
    const follow = (term, previous, chain) => {
      if (term === positions.length) return chain;
      for (const p of positions[term]) {
        if (p <= previous) continue;
        if (p - previous - 1 > gap) break;
        const result = follow(term + 1, p, chain.concat(p));
        if (result) return result;
      }
      return null;
    };
    positions[0].forEach(start => {
      const chain = follow(1, start, [start]);
      if (chain) chain.forEach(p => hits.add(p));
    });
  } else {
    // חלון שמכיל את כל המילים, בלי חשיבות לסדר
    const size = terms.length + gap * (terms.length - 1);
    positions[0].forEach(anchor => {
      const used = new Set([anchor]);
      let low = anchor;
      let high = anchor;
      for (let t = 1; t < positions.length; t++) {
        let best = null;
        positions[t].forEach(p => {
          if (used.has(p) || Math.max(high, p) - Math.min(low, p) + 1 > size) return;
          if (best === null || Math.abs(p - anchor) < Math.abs(best - anchor)) best = p;
        });
        if (best === null) return;
        used.add(best);
        low = Math.min(low, best);
        high = Math.max(high, best);
      }
      used.forEach(p => hits.add(p));
    });
  }
  return hits.size ? [...hits].sort((a, b) => a - b) : null;
}

const LINE = 12; // מילים בשורה
const LINES = 5;

export function searchText(source, compiled) {
  const { words, shown } = tokenize(plainText(source));
  const hits = locate(words, compiled);
  if (!hits) return null;

  const marked = new Set(hits);
  const starts = [];
  let end = -1;
  for (const hit of hits) {
    if (hit <= end) continue;
    const start = Math.max(0, hit - 4, end + 1);
    starts.push(start);
    end = start + LINE - 1;
    if (starts.length === LINES) break;
  }
  // כשיש מעט מופעים, משלימים בשורות ההמשך
  for (let next = end + 1; starts.length < LINES && next < words.length; next += LINE) starts.push(next);

  const lines = starts.map(start =>
    shown.slice(start, start + LINE).map((text, i) => ({ text, hit: marked.has(start + i) }))
  );
  return { count: hits.length, lines };
}

export const preview = source => {
  const { shown } = tokenize(plainText(source).slice(0, 2000));
  const lines = [];
  for (let i = 0; i < shown.length && lines.length < LINES; i += LINE) {
    lines.push(shown.slice(i, i + LINE).map(text => ({ text, hit: false })));
  }
  return lines;
};
