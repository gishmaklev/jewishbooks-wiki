<template>
  <div class="flex items-stretch h-screen" dir="rtl">
    <div class="flex flex-col items-center px-2 py-4 overflow-y-auto bg-gray-900 draggable keep-dark">
      <logo class="flex-shrink-0 w-16" />
      <nav class="my-8 space-y-6">
        <router-link
          v-for="link in links"
          :key="link.to.name"
          :title="link.label"
          :to="link.to"
          exact-active-class="text-teal-400 bg-teal-900 no-drag shadow-outline-teal hover:bg-teal-800"
          class="block relative p-1.5 bg-gray-800 text-gray-200 shadow-outline-gray rounded-full hover:bg-gray-700 transition"
        >
          <icon :name="link.icon" class="w-6" />
          <span
            v-if="link.count"
            style="top: 3px; right: 3px;"
            class="absolute px-1.5 text-xs font-semibold text-gray-700 transform translate-x-1/2 -translate-y-1/2 bg-gray-100 rounded-full"
          >
            {{ link.count }}
          </span>
        </router-link>
      </nav>
    </div>
    <div class="flex flex-col flex-1 overflow-hidden bg-white">
      <!-- TOP BAR -->
      <nav class="bg-gray-800 border-b border-gray-700 draggable keep-dark">
        <div class="mx-auto max-w-7xl sm:px-6 lg:px-8">
          <div class="flex items-center justify-end h-16 px-4 sm:px-0">
            <div class="flex ml-auto text-2xl text-gray-300 no-drag">
              <button @click="go(-1)" :disabled="!canGo(-1)" title="חזרה אחורה" class="px-3 disabled:opacity-25">→</button>
              <button @click="go(1)" :disabled="!canGo(1)" title="קדימה" class="px-3 disabled:opacity-25">←</button>
            </div>
            <div class="w-3 h-3 ml-4 rounded-full" :class="online ? 'bg-green-400' : 'bg-orange-400'"></div>
            <div class="flex items-center">
              <button
                @click="searchIsOpen = !searchIsOpen"
                class="p-1 text-gray-400 border-2 border-transparent rounded-full focus:outline-none hover:text-white focus:focus:outline-none focus:text-white focus:bg-gray-700"
                aria-label="Search"
              >
                <svg class="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"
                    clip-rule="evenodd"
                    fill-rule="evenodd"
                  />
                </svg>
              </button>

              <!-- Profile dropdown -->
              <user-avatar />
            </div>
          </div>
        </div>
      </nav>

      <tab-bar />
      <job-bar />
      <text-tools />

      <main class="flex-1 overflow-auto bg-gray-200">
        <div class="px-4 px-5 py-6 pb-12 mx-auto max-w-7xl sm:px-6 lg:px-8">
          <slot />
        </div>
      </main>
    </div>
    <search :is-open.sync="searchIsOpen" />
  </div>
</template>

<script>
import Logo from '../components/Logo';
import Search from '../components/ui/Search';
import UserAvatar from '../components/ui/UserAvatar';
import TabBar from '../components/ui/TabBar';
import JobBar from '../components/ui/JobBar';
import TextTools from '../components/ui/TextTools';
import { initTabs, openTab, go, canGo } from '../helpers/tabs';
import follow from '../helpers/follow';
import { mapState, mapActions } from 'vuex';

export default {
  components: { Logo, Search, UserAvatar, TabBar, JobBar, TextTools },
  data() {
    return {
      searchIsOpen: false,
    };
  },
  computed: {
    ...mapState('App', ['online']),
    ...mapState('Articles', ['changes']),
    links() {
      return [
        {
          to: { name: 'home' },
          label: 'בית',
          icon: 'home',
        },
        {
          to: { name: 'search' },
          label: 'חיפוש',
          icon: 'search',
        },
        {
          to: { name: 'changes' },
          label: 'העריכות שלי',
          icon: 'collection',
          count: this.changes.length,
        },
        {
          to: { name: 'recent' },
          label: 'שינויים אחרונים',
          icon: 'bell',
        },
        {
          to: { name: 'beit-midrash' },
          label: 'בית מדרש',
          icon: 'users',
        },
        {
          to: { name: 'forum' },
          label: 'פורום עורכי סטנדר',
          icon: 'people',
        },
        {
          to: { name: 'updates' },
          label: 'עדכונים',
          icon: 'refresh',
        },
        {
          to: { name: 'settings' },
          label: 'הגדרות',
          icon: 'cog',
        },
      ];
    },
  },
  methods: {
    ...mapActions('App', ['goOnline', 'goOffline']),
    go,
    canGo,
    monitorOnlineStatus() {
      navigator.onLine ? this.goOnline() : this.goOffline();
    },
  },
  mounted() {
    window.addEventListener('online', this.monitorOnlineStatus);
    window.addEventListener('offline', this.monitorOnlineStatus);
    window.addEventListener('open-search', () => (this.searchIsOpen = true));
    this.monitorOnlineStatus();
    initTabs(this.$router);

    // קישורים לדפים נפתחים לפי ההגדרות; Ctrl או גלגלת - תמיד בלשונית חדשה
    this.linkHandler = e => {
      const middle = e.type === 'auxclick';
      if (middle && e.button !== 1) return;
      const link = e.target.closest && e.target.closest('a[href^="#/"]');
      if (!link || link.classList.contains('same-tab')) return;
      const path = link.getAttribute('href').slice(1);
      const newTab = middle || e.ctrlKey || e.metaKey;
      const article = path.startsWith('/articles/');
      if (!newTab && (!article || this.$store.state.Settings.linkMode === 'same')) return;
      e.preventDefault();
      e.stopPropagation();
      if (article) follow(this, path, newTab);
      else openTab(path);
    };
    // מקש המחיקה (Backspace) חוזר אחורה, חוץ מאשר בזמן הקלדה
    this.keyHandler = e => {
      const el = e.target;
      const typing = el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
      if (e.key === 'Backspace' && !typing) {
        e.preventDefault();
        go(-1);
      }
    };
    this.back = () => go(-1);
    this.forward = () => go(1);
    document.addEventListener('click', this.linkHandler, true);
    document.addEventListener('auxclick', this.linkHandler, true);
    document.addEventListener('keydown', this.keyHandler);
    window.addEventListener('nav-back', this.back);
    window.addEventListener('nav-forward', this.forward);
  },
  beforeDestroy() {
    document.removeEventListener('click', this.linkHandler, true);
    document.removeEventListener('auxclick', this.linkHandler, true);
    document.removeEventListener('keydown', this.keyHandler);
    window.removeEventListener('nav-back', this.back);
    window.removeEventListener('nav-forward', this.forward);
  },
};
</script>

<style>
.draggable {
  -webkit-user-select: none;
  -webkit-app-region: drag;
}
.no-drag {
  -webkit-user-select: auto;
  -webkit-app-region: no-drag;
}
</style>
