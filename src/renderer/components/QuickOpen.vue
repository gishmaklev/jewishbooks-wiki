<template>
  <div class="p-4 mt-4 bg-white rounded shadow">
    <form class="flex" @submit.prevent="submit">
      <input
        v-model="query"
        class="flex-1 ml-2 form-input"
        placeholder="פתיחת מקור במהירות, למשל: רשי בראשית א"
        @keydown.down.prevent="move(1)"
        @keydown.up.prevent="move(-1)"
        @keydown.esc="query = ''"
      />
      <button class="px-4 py-2 text-white bg-indigo-600 rounded-md">פתח</button>
    </form>
    <ul v-if="results.length" class="mt-2">
      <li v-for="(item, i) in results" :key="item.title">
        <button
          class="block w-full p-1 text-right rounded"
          :class="i === selected ? 'bg-blue-100 font-bold' : ''"
          @click="open(item.title, $event)"
        >
          {{ item.title }}
        </button>
      </li>
    </ul>
    <p v-else-if="query.trim()" class="mt-2 text-sm text-gray-600">לא נמצא דף מתאים.</p>
  </div>
</template>

<script>
import { buildIndex, findTitles } from '../helpers/quickOpen';
import openPage from '../helpers/openPage';

let cache = {};

export default {
  name: 'QuickOpen',
  data() {
    return { query: '', selected: 0 };
  },
  computed: {
    results() {
      if (!this.query.trim()) return [];
      return findTitles(this.index(), this.query);
    },
  },
  watch: {
    query() {
      this.selected = 0;
    },
  },
  methods: {
    index() {
      const { pages } = this.$jewishBooks;
      const { articles } = this.$store.state.Articles;
      if (cache.pages !== pages || cache.articles !== articles) {
        const titles = pages.map(p => p.title).concat(articles.map(a => a.title));
        cache = { pages, articles, index: buildIndex(titles) };
      }
      return cache.index;
    },
    move(step) {
      const count = this.results.length;
      if (count) this.selected = (this.selected + step + count) % count;
    },
    submit(e) {
      const item = this.results[this.selected];
      if (item) this.open(item.title, e);
    },
    open(title, e) {
      this.query = '';
      openPage(this, title, e.ctrlKey);
    },
  },
};
</script>
