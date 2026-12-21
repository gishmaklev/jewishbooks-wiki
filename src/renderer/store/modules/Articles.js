
const electron = require('electron').remote;

const state = {
  articles: [],
  changes: [],

  // מועד הסנכרון המוצלח האחרון מול האתר
  lastSuccessfulSyncAt: null,
};

const mutations = {
  // ARTICLES
  CREATE_ARTICLE(state, article) {
    state.articles.push(article);
  },

  UPDATE_ARTICLE(state, article) {
    state.articles = [
      ...state.articles.filter(a => String(a.id) !== String(article.id)),
      article,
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
