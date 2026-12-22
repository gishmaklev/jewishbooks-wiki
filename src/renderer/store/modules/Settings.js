const state = {
  fontFamily: 'SBLhebrew',
  fontSize: 20,
  theme: 'light', // light | dark
  linkMode: 'same', // same | newFocus | newBackground
  commentators: [], // מפרשים שנבחרו
  skipTalk: false, // הורדה בלי דפי שיחה
};

const mutations = {
  SET(state, { key, value }) {
    state[key] = value;
  },
};

export default {
  namespaced: true,
  state,
  mutations,
};
