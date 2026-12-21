// שמות מרחבי השם ודפי השיחה שלהם. אפשר להוסיף כאן מרחבים נוספים.
const NAMESPACES = {
  'אוצר': 'שיחת אוצר',
  'משתמש': 'שיחת משתמש',
  'קטגוריה': 'שיחת קטגוריה',
  'תבנית': 'שיחת תבנית',
  'קובץ': 'שיחת קובץ',
  'עזרה': 'שיחת עזרה',
};

const prefixOf = title => {
  const i = title.indexOf(':');
  return i === -1 ? '' : title.slice(0, i);
};

export const isTalk = title => {
  const prefix = prefixOf(title);
  return prefix === 'שיחה' || Object.keys(NAMESPACES).some(k => NAMESPACES[k] === prefix);
};

export const talkTitle = title => {
  if (isTalk(title)) return title;
  const prefix = prefixOf(title);
  return NAMESPACES[prefix]
    ? NAMESPACES[prefix] + title.slice(prefix.length)
    : 'שיחה:' + title;
};

export const subjectTitle = title => {
  if (!isTalk(title)) return title;
  const prefix = prefixOf(title);
  const rest = title.slice(prefix.length + 1);
  const ns = Object.keys(NAMESPACES).find(k => NAMESPACES[k] === prefix);
  return ns ? ns + ':' + rest : rest;
};

export const articleRoute = (title, id, edit) =>
  `/articles/${encodeURIComponent(title)}/${encodeURIComponent(id)}${edit ? '/edit' : ''}`;
