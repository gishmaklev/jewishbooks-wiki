<template>
  <div>
    <div class="flex flex-wrap items-center justify-between">
      <div>
        <h2 class="text-2xl font-bold text-gray-900 sm:text-3xl">
          <icon name="home" class="inline-block w-6" />
          אוצר הספרים
        </h2>
        <p class="text-gray-600">שמורים במחשב: {{ articles.length }} דפים</p>
      </div>
      <form class="flex mt-2" @submit.prevent="create">
        <input v-model="newTitle" class="w-64 ml-2 form-input" placeholder="שם הדף החדש" />
        <button class="px-4 py-2 text-sm text-white bg-indigo-600 rounded-md">+ יצירת דף חדש</button>
      </form>
    </div>

    <quick-open />

    <router-link to="/recent" class="flex items-center justify-between p-4 mt-4 bg-white rounded shadow hover:bg-blue-50">
      <span class="text-lg font-bold text-gray-800">
        <icon name="bell" class="inline-block w-5 ml-2" />שינויים אחרונים
      </span>
      <span class="text-sm text-gray-600">{{ (history || []).length }} שינויים שהתקבלו</span>
    </router-link>

    <tree-view :categories="$jewishBooks.categoryTree" class="mt-6" />
  </div>
</template>

<script>
import { mapState } from 'vuex';
import TreeView from '../components/TreeView';
import QuickOpen from '../components/QuickOpen';
import openPage from '../helpers/openPage';

export default {
  name: 'Home',
  components: { TreeView, QuickOpen },
  data() {
    return { newTitle: '' };
  },
  computed: {
    ...mapState('Articles', ['articles', 'history']),
  },
  methods: {
    create() {
      const title = this.newTitle.trim().replace(/_/g, ' ').replace(/\s+/g, ' ');
      if (!title) return;
      if (/[[\]{}|#<>]/.test(title)) return window.alert('שם הדף מכיל תו שאינו מותר.');
      this.newTitle = '';
      openPage(this, title);
    },
  },
};
</script>
