<template>
  <div>
    <div class="flex items-center justify-between">
      <div>
        <h2 class="text-2xl font-bold text-gray-900">
          <icon name="users" class="inline-block w-6" /> בית מדרש
        </h2>
        <p class="text-gray-600">הורדו {{ downloaded }} מתוך {{ (beitMidrash || []).length }} דפים</p>
      </div>
      <button
        @click="refresh"
        :disabled="!online || job.active"
        class="px-4 py-2 text-white bg-indigo-600 rounded disabled:opacity-50"
      >
        {{ job.active ? 'הורדה פעילה...' : 'הורד / עדכן' }}
      </button>
    </div>

    <label class="flex items-center mt-2 text-sm">
      <input type="checkbox" :checked="$store.state.Settings.skipTalk" @change="$store.commit('Settings/SET', { key: 'skipTalk', value: $event.target.checked })" class="ml-2 form-checkbox" />
      ללא דפי שיחה
    </label>

    <div class="grid grid-cols-2 gap-4 mt-4 md:grid-cols-5">
      <button
        v-for="name in cubes"
        :key="name"
        @click="openCube(name, $event)"
        class="h-32 text-xl font-bold text-gray-800 bg-white border-t-4 border-indigo-500 rounded-lg shadow hover:bg-blue-50"
      >
        {{ name }}
      </button>
    </div>

    <input v-model="filter" class="w-full mt-4 form-input" placeholder="סינון לפי שם" />

    <ul class="mt-4 bg-white rounded shadow">
      <li v-for="page in pages" :key="page.id" class="border-b border-gray-300">
        <router-link :to="route(page)" class="block p-3 font-bold text-gray-800 hover:bg-blue-50">
          {{ page.title }}
        </router-link>
      </li>
    </ul>
    <p v-if="!pages.length" class="py-20 text-center text-gray-500">אין דפים להצגה</p>
  </div>
</template>

<script>
import { mapState } from 'vuex';
import { articleRoute, BEIT_MIDRASH_PREFIX } from '../helpers/talk';
import openPage from '../helpers/openPage';
import { job, downloadBeitMidrash } from '../helpers/jobs';

export default {
  name: 'BeitMidrash',
  data() {
    return { job, filter: '', cubes: ['פרשת שבוע', 'תלמוד בבלי', 'מועדים', 'הלכה', 'שונות'] };
  },
  computed: {
    ...mapState('App', ['online']),
    ...mapState('Articles', ['beitMidrash', 'articles']),
    downloaded() {
      const saved = new Set(this.articles.map(a => String(a.id)));
      return (this.beitMidrash || []).filter(p => saved.has(String(p.id))).length;
    },
    pages() {
      return (this.beitMidrash || []).filter(p => p.title.includes(this.filter));
    },
  },
  methods: {
    route(page) {
      return articleRoute(page.title, page.id);
    },
    openCube(name, e) {
      openPage(this, BEIT_MIDRASH_PREFIX + '/' + name, e.ctrlKey);
    },
    refresh() {
      downloadBeitMidrash(this.$store, this.$wiki);
    },
  },
};
</script>
