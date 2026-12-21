import Vue from 'vue';
import Vuex from 'vuex';

import { createPersistedState } from './vuex-electron';
import modules from './modules';

Vue.use(Vuex);

const store = new Vuex.Store({
  modules,
  plugins: [createPersistedState()],
  // מצב strict מאט מאוד כשיש הרבה דפים
  strict: false,
});

store.commit('Articles/MIGRATE');

export default store;
