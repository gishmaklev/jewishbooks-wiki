
import { talkTitle, isTalk } from '../../helpers/talk';
import contentStore from '../../helpers/contentStore';

const electron = require('electron').remote;

// שומר את התוכן בקובץ ומחזיר רק את פרטי הדף
function meta(article) {
  const { content, ...rest } = article;
  if (content !== undefined && content !== null) contentStore.write(rest.id, content);
  return rest;
}

const historyKey = key => 'history:' + key;

const HISTORY_LIMIT = 300;
const BEIT_MIDRASH_CATEGORIES = ['קטגוריה:בית מדרש', 'קטגוריה:בית המדרש'];

const state = {
  articles: [],
  changes: [],

  // מועד הסנכרון המוצלח האחרון מול האתר
  lastSuccessfulSyncAt: null,

  // שינויים שהתקבלו מהאתר בעדכונים
  history: [],

  // דפי בית המדרש: { id, title }
  beitMidrash: [],

  // האם כבר הורדו דפי השיחה של הדפים שנשמרו בעבר
  talkBackfillDone: false,

  // דפים שהמשתמש הנוכחי ערך באתר
  myPages: [],
};

const mutations = {
  // ARTICLES
  CREATE_ARTICLE(state, article) {
    state.articles = Object.freeze([...state.articles, Object.freeze(meta(article))]);
  },

  ADD_ARTICLES(state, pages) {
    const ids = new Set(state.articles.map(a => String(a.id)));
    const added = [];
    const now = new Date().toISOString();
    pages.forEach(({ id, title, content }) => {
      if (ids.has(String(id))) return;
      ids.add(String(id));
      added.push(Object.freeze(meta({ id, title, content, downloadedAt: now })));
    });
    state.articles = Object.freeze([...state.articles, ...added]);
  },

  UPDATE_ARTICLE(state, article) {
    const next = state.articles.slice();
    const i = next.findIndex(a => String(a.id) === String(article.id));
    const updated = Object.freeze({ ...(next[i] || {}), ...meta(article) });
    if (i === -1) next.push(updated);
    else next[i] = updated;
    state.articles = Object.freeze(next);
  },

  DELETE_ARTICLE(state, id) {
    contentStore.remove(id);
    state.articles = Object.freeze(state.articles.filter(a => String(a.id) !== String(id)));
  },

  // העברת נתונים מהמבנה הישן, שבו התוכן נשמר יחד עם כל המאגר
  MIGRATE(state) {
    if (state.articles.some(a => a.content !== undefined)) {
      state.articles = state.articles.map(a => meta(a));
    }
    state.articles = Object.freeze(state.articles.map(a => Object.freeze(a)));
    state.history = (state.history || []).map(entry => {
      if (entry.newContent === undefined) return entry;
      const { oldContent, newContent, ...rest } = entry;
      contentStore.write(historyKey(rest.key), JSON.stringify({ oldContent, newContent }));
      return { ...rest, size: newContent.length - oldContent.length };
    });
  },

  // CHANGES
  UPDATE_OR_CREATE_CHANGE(state, change) {
    state.changes = [
      ...state.changes.filter(c => String(c.id) !== String(change.id)),
      change,
    ];
  },

  DELETE_CHANGE(state, id) {
    state.changes = state.changes.filter(
      c => String(c.id) !== String(id)
    );
  },

  // דף חדש שהועלה לאתר מקבל מזהה אמיתי
  REPLACE_ID(state, { oldId, newId }) {
    contentStore.write(newId, contentStore.read(oldId));
    contentStore.remove(oldId);
    state.articles = Object.freeze(
      state.articles.map(a =>
        String(a.id) === String(oldId) ? Object.freeze({ ...a, id: newId }) : a
      )
    );
  },

  ADD_HISTORY(state, entries) {
    const added = entries.map(({ oldContent, newContent, ...rest }) => {
      contentStore.write(historyKey(rest.key), JSON.stringify({ oldContent, newContent }));
      return { ...rest, size: newContent.length - oldContent.length };
    });
    const all = [...added, ...(state.history || [])];
    all.slice(HISTORY_LIMIT).forEach(e => contentStore.remove(historyKey(e.key)));
    state.history = all.slice(0, HISTORY_LIMIT);
  },

  CLEAR_HISTORY(state) {
    (state.history || []).forEach(e => contentStore.remove(historyKey(e.key)));
    state.history = [];
  },

  SET_BEIT_MIDRASH(state, pages) {
    state.beitMidrash = pages;
  },

  SET_MY_PAGES(state, titles) {
    state.myPages = Object.freeze(titles);
  },

  SET_TALK_BACKFILL_DONE(state) {
    state.talkBackfillDone = true;
  },

  // SYNC
  SET_LAST_SUCCESSFUL_SYNC(state, timestamp) {
    state.lastSuccessfulSyncAt = timestamp;
  },
};

const actions = {
  // ARTICLES
  getArticle: ({ state }, id) => {
    const article = state.articles.find(a => String(a.id) === String(id));
    return article && { ...article, content: contentStore.read(article.id) || '' };
  },

  async store({ state, commit }, article) {
    const existing = state.articles.find(a => String(a.id) === String(article.id));
    if (existing) return existing;

    const articleToStore = {
      ...article,
      downloadedAt: article.downloadedAt || new Date().toISOString(),
    };
    commit('CREATE_ARTICLE', articleToStore);
    return articleToStore;
  },

  update({ commit }, { article, change }) {
    commit('UPDATE_OR_CREATE_CHANGE', change);
    commit('UPDATE_ARTICLE', article);
  },

  destroy({ commit }, id) {
    electron.dialog
      .showMessageBox(electron.getCurrentWindow(), {
        type: 'warning',
        buttons: ['Cancel', 'Delete'],
        defaultId: 0,
        title: 'מחק עמוד',
        message: 'האם אתה בטוח שברצונך למחוק עמוד זה מהמחשב שלך?',
        detail: 'תוכל תמיד להוריד את העמוד שוב.',
      })
      .then(({ response }) => {
        if (response === 1) {
          commit('DELETE_ARTICLE', id);
        }
      })
      .catch(e => console.log({ e }));
  },

  // CHANGES
  getChange: ({ state }, id) => {
    return state.changes.find(
      a => String(a.id) === String(id)
    );
  },

  deleteChange: ({ commit }, { id, force }) => {
    if (
      force ||
      window.confirm('האם אתה רוצה למחוק את השינויים לעמוד זה?')
    ) {
      commit('DELETE_CHANGE', id);
    }
  },

  // דפי שיחה: מורידים רק את אלה שקיימים באתר
  async downloadTalkPages({ state, commit, rootState }, { wiki, titles }) {
    if (rootState.Settings.skipTalk) return 0;
    const existing = await wiki.getTalkIndex();
    const saved = new Set(state.articles.map(a => a.title));
    const wanted = titles
      .filter(title => title && !isTalk(title))
      .map(talkTitle)
      .filter(title => existing.has(title) && !saved.has(title));
    if (!wanted.length) return 0;
    const pages = await wiki.getArticlesByTitles(wanted);
    commit('ADD_ARTICLES', pages);
    return pages.length;
  },

  async listBeitMidrash({ commit }, wiki) {
    const visited = new Set();
    const members = new Map();
    const queue = [...BEIT_MIDRASH_CATEGORIES];

    while (queue.length) {
      const category = queue.shift();
      if (visited.has(category)) continue;
      visited.add(category);

      const list = await wiki.getPagesInCategory(category);
      (list || []).forEach(item => {
        if (Number(item.ns) === 14) queue.push(item.title);
        else members.set(String(item.pageid), { id: item.pageid, title: item.title });
      });
    }

    const pages = [...members.values()];
    commit('SET_BEIT_MIDRASH', pages);
    return pages;
  },

  // SYNC
  setLastSuccessfulSync({ commit }, timestamp) {
    commit('SET_LAST_SUCCESSFUL_SYNC', timestamp);
  },
};

export default {
  namespaced: true,
  state,
  mutations,
  actions,
};
