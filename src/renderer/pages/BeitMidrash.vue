<template>
  <div>
    <div class="flex items-center justify-between">
      <div>
        <h2 class="text-2xl font-bold text-gray-900">
          <icon name="users" class="inline-block w-6" /> בית מדרש
        </h2>
        <p class="text-gray-600">חידושים ודיונים</p>
      </div>
      <button
        @click="refresh"
        :disabled="!online || loading"
        class="px-4 py-2 text-white bg-indigo-600 rounded disabled:opacity-50"
      >
        {{ loading ? 'מוריד...' : 'הורד / עדכן' }}
      </button>
    </div>

    <p v-if="message" class="mt-3 text-sm text-gray-600">{{ message }}</p>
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
import { articleRoute } from '../helpers/talk';

export default {
  name: 'BeitMidrash',
  data() {
    return { loading: false, message: '', filter: '' };
  },
  computed: {
    ...mapState('App', ['online']),
    ...mapState('Articles', ['beitMidrash']),
    pages() {
      return (this.beitMidrash || []).filter(p => p.title.includes(this.filter));
    },
  },
  methods: {
    route(page) {
      return articleRoute(page.title, page.id);
    },
    async refresh() {
      this.loading = true;
      this.message = '';
      try {
        const count = await this.$store.dispatch('Articles/refreshBeitMidrash', this.$wiki);
        this.message = count ? `נמצאו ${count} דפים.` : 'לא נמצאו דפים בקטגוריית בית מדרש.';
      } catch (err) {
        console.error(err);
        this.message = 'ההורדה נכשלה: ' + err.message;
      }
      this.loading = false;
    },
  },
};
</script>
