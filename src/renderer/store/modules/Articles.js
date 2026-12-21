
import { talkTitle, isTalk } from '../../helpers/talk';

const electron = require('electron').remote;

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
};

const mutations = {
  // ARTICLES
  CREATE_ARTICLE(state, article) {
    state.articles.push(article);
  },

  UPDATE_ARTICLE(state, article) {
    const old = state.articles.find(a => String(a.id) === String(article.id));
    state.articles = [
      ...state.articles.filter(a => String(a.id) !== String(article.id)),
      { ...old, ...article }, // לא לאבד את שם הדף
    ];
  },

  DELETE_ARTICLE(state, id) {
    state.articles = state.articles.filter(
      a => String(a.id) !== String(id)
    );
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
    state.articles = state.articles.map(a =>
      String(a.id) === String(oldId) ? { ...a, id: newId } : a
    );
  },

  ADD_HISTORY(state, entries) {
    state.history = [...entries, ...(state.history || [])].slice(0, HISTORY_LIMIT);
  },

  CLEAR_HISTORY(state) {
    state.history = [];
  },

  SET_BEIT_MIDRASH(state, pages) {
    state.beitMidrash = pages;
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
    return state.articles.find(
      a => String(a.id) === String(id)
    );
  },

  async store({ state, commit }, article) {
    const existing = state.articles.find(
      a => String(a.id) === String(article.id)
    );

    if (existing) {
      return existing;
    }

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

  // דפי שיחה
  async downloadTalkPages({ state, dispatch }, { wiki, titles }) {
    const saved = new Set(state.articles.map(a => a.title));
    const wanted = titles
      .filter(title => title && !isTalk(title))
      .map(talkTitle)
      .filter(title => !saved.has(title));
    const pages = await wiki.getArticlesByTitles(wanted);
    for (const page of pages) {
      await dispatch('store', page);
    }
    return pages.length;
  },

  // בית המדרש
  async refreshBeitMidrash({ state, commit, dispatch }, wiki) {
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
    const saved = new Set(state.articles.map(a => String(a.id)));
    const missing = pages.filter(p => !saved.has(String(p.id))).map(p => p.id);

    for (const page of await wiki.getArticles(missing)) {
      await dispatch('store', page);
    }
    await dispatch('downloadTalkPages', { wiki, titles: pages.map(p => p.title) });
    commit('SET_BEIT_MIDRASH', pages);
    return pages.length;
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
