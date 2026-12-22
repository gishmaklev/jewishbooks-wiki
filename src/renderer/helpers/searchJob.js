// הרצת החיפוש על הדפים השמורים, בלי לתקוע את התוכנה
import Vue from 'vue';
import contentStore from './contentStore';
import { compile, searchText, preview, isEmpty, toQuery } from './textSearch';
import { isTalk } from './talk';

const MAX_RESULTS = 500;
const CHUNK = 40;

// נשמר גם כשעוברים לדף אחר וחוזרים
export const search = Vue.observable({
  query: '',
  options: {
    mode: 'simple',
    kind: 'words',
    prefixes: true,
    inflections: true,
    spelling: true,
    similar: false,
    partial: false,
    ordered: false,
    distance: null,
    exclude: '',
    scope: '',
    content: true,
    titles: true,
    talk: false,
  },
  running: false,
  done: 0,
  total: 0,
  results: [],
  message: '',
  wide: false, // תוצאות מורחבות
  sort: 'relevance',
  highlight: '', // החיפוש שהניב את התוצאות
});

const HISTORY_KEY = 'search-history';

export function history() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
  } catch (err) {
    return [];
  }
}

function remember(query) {
  try {
    const list = [query].concat(history().filter(q => q !== query)).slice(0, 8);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
  } catch (err) {
    console.error(err);
  }
}

let run = 0;

export function stopSearch() {
  run++;
  search.running = false;
}

export async function startSearch(articles) {
  const current = ++run;
  const options = { ...search.options };
  if (options.mode === 'simple') Object.assign(options, { content: true, titles: true, talk: false });
  const compiled = compile(search.query, options);
  if (isEmpty(compiled)) return;
  search.highlight = toQuery(search.query, options);
  remember(search.query);

  const scope = options.scope.trim();
  const list = articles.filter(
    a =>
      a.title &&
      (options.talk || !isTalk(a.title)) &&
      (!scope || a.title === scope || a.title.startsWith(scope + '/') || a.title.includes('/' + scope + '/'))
  );
  Object.assign(search, { running: true, done: 0, total: list.length, results: [], message: '' });

  const found = [];
  for (let i = 0; i < list.length && found.length < MAX_RESULTS; i += CHUNK) {
    const chunk = list.slice(i, i + CHUNK);
    const results = await Promise.all(
      chunk.map(async article => {
        const inTitle = options.titles && (options.kind === 'words' || options.mode === 'simple') &&
          searchText(article.title, compiled);
        const content = options.content && (await contentStore.readAsync(article.id));
        const inContent = content && searchText(content, compiled);
        if (!inTitle && !inContent) return null;
        return {
          id: article.id,
          title: article.title,
          inTitle: !!inTitle,
          count: inContent ? inContent.count : 0,
          lines: inContent ? inContent.lines : preview(content || (await contentStore.readAsync(article.id))),
        };
      })
    );
    if (current !== run) return; // החיפוש נעצר או התחלף
    found.push(...results.filter(Boolean));
    search.done = Math.min(i + CHUNK, list.length);
    search.results = Object.freeze(
      found.slice().sort((a, b) => b.inTitle - a.inTitle || b.count - a.count)
    );
    await new Promise(resolve => setTimeout(resolve, 0));
  }

  search.running = false;
  search.message = found.length
    ? `נמצאו ${found.length} דפים${found.length >= MAX_RESULTS ? ' (הוצגו הראשונים, כדאי לצמצם)' : ''}.`
    : 'לא נמצאו תוצאות.';
}
