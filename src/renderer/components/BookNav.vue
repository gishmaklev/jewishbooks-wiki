<template>
  <div v-if="nav" class="mb-3 text-sm bg-white rounded-lg shadow">
    <div class="flex flex-wrap items-center justify-between p-2">
      <button :disabled="!nav.previous" @click="open(nav.previous, $event)" class="font-bold text-blue-700 disabled:opacity-25">
        → הקודם
      </button>
      <div>
        <span v-for="(part, i) in nav.parents" :key="part.title">
          <span v-if="i"> / </span>
          <button class="text-blue-700" @click="open(part.title, $event)">{{ part.name }}</button>
        </span>
        <button v-if="!compact && nav.pages.length > 1" class="px-2 mr-3 text-xs text-indigo-700 bg-indigo-100 rounded" @click="toggle">
          {{ shown ? 'הסתר' : nav.daf ? 'כל הדפים' : 'כל הפרקים והדפים' }}
        </button>
      </div>
      <button :disabled="!nav.next" @click="open(nav.next, $event)" class="font-bold text-blue-700 disabled:opacity-25">
        הבא ←
      </button>
    </div>
    <div v-if="!compact && shown && nav.pages.length > 1" class="flex flex-wrap justify-center p-2 overflow-y-auto border-t border-gray-300" style="max-height: 9rem">
      <button
        v-for="page in nav.pages"
        :key="page.title"
        class="px-2 rounded"
        :class="page.title === title ? 'bg-indigo-600 text-white font-bold' : 'text-blue-700 hover:bg-indigo-100'"
        @click="open(page.title, $event)"
      >
        {{ page.label }}
      </button>
    </div>
  </div>
</template>

<script>
import { navigation } from '../helpers/books';
import openPage from '../helpers/openPage';

export default {
  name: 'BookNav',
  props: ['title', 'compact'],
  data() {
    return { shown: true };
  },
  computed: {
    nav() {
      const titles = this.$jewishBooks.pages
        .map(p => p.title)
        .concat(this.$store.state.Articles.articles.map(a => a.title || ''));
      return navigation(this.title, titles);
    },
  },
  methods: {
    toggle() {
      this.shown = !this.shown;
    },
    open(title, e) {
      openPage(this, title, e.ctrlKey);
    },
  },
};
</script>
