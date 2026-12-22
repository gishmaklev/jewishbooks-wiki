// איתור דף לפי כתיבה מקוצרת, למשל: "רשי בראשית א" -> רש"י/בראשית/א
const ALIASES = {
  שוע: 'שולחן ערוך',
  אוח: 'אורח חיים',
  יוד: 'יורה דעה',
  חומ: 'חושן משפט',
  אהעז: 'אבן העזר',
  אהע: 'אבן העזר',
};

const clean = text => text.replace(/[\u0591-\u05BD\u05BF-\u05C7"'״׳]/g, '');

export const titleWords = title => clean(title).split(/[\/\s,_()־-]+/).filter(Boolean);

export function queryWords(query) {
  // "ב." = דף ב עמוד א, "ב:" = דף ב עמוד ב
  const text = query.trim().replace(/([א-ת])\.(?=\s|$)/g, '$1 א').replace(/([א-ת]):(?=\s|$)/g, '$1 ב');
  return [].concat(
    ...titleWords(text).map(word => (ALIASES[word] ? ALIASES[word].split(' ') : [word]))
  );
}

export const buildIndex = titles =>
  [...new Set(titles.filter(Boolean))].map(title => ({ title, words: titleWords(title) }));

// ניקוד נמוך = התאמה טובה יותר. null = לא מתאים
function score(words, query) {
  if (query.length > words.length) return null;
  // המילה האחרונה חייבת להיות סוף שם הדף
  if (words[words.length - 1] !== query[query.length - 1]) return null;

  let at = words.length - 2;
  let skipped = 0;
  for (let q = query.length - 2; q >= 0; q--) {
    while (at >= 0 && words[at] !== query[q]) {
      at--;
      skipped++;
    }
    if (at < 0) return null;
    at--;
  }
  // דילוג בתחילת השם (למשל על "בבלי") עדיף על פני דף של מפרש
  return skipped * 10 + (at + 1) * 15;
}

export function findTitles(index, query, limit = 12) {
  const words = queryWords(query);
  if (!words.length) return [];
  const found = [];
  index.forEach(item => {
    const value = score(item.words, words);
    if (value !== null) found.push({ title: item.title, score: value });
  });
  return found
    .sort((a, b) => a.score - b.score || a.title.length - b.title.length)
    .slice(0, limit);
}
