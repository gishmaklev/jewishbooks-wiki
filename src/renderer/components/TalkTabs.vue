<template>
  <div class="flex mb-4 border-b border-gray-400">
    <button
      v-for="tab in tabs"
      :key="tab.title"
      @click="go(tab.title)"
      class="px-4 py-2 font-bold focus:outline-none"
      :class="tab.title === title ? 'border-b-2 border-brand text-gray-900' : 'text-blue-600'"
    >
      {{ tab.label }}
    </button>
  </div>
</template>

<script>
import { talkTitle, subjectTitle, articleRoute } from '../helpers/talk';

export default {
  name: 'TalkTabs',
  props: ['title'],
  computed: {
    tabs() {
      return [
        { label: 'דף תוכן', title: subjectTitle(this.title) },
        { label: 'שיחה', title: talkTitle(this.title) },
      ];
    },
  },
  methods: {
    async go(title) {
      if (title === this.title) return;
      const { articles, beitMidrash } = this.$store.state.Articles;
      const local = articles.find(a => a.title === title);
      if (local) return this.$router.push(articleRoute(title, local.id));

      // דף שנשמר בלי שם (גרסאות קודמות) - מאתרים לפי המזהה
      const known = this.$jewishBooks.pages
        .concat((beitMidrash || []).map(p => ({ title: p.title, pageid: p.id })))
        .find(p => p.title === title);
      if (known && articles.some(a => String(a.id) === String(known.pageid))) {
        return this.$router.push(articleRoute(title, known.pageid));
      }

      if (this.$store.state.App.online) {
        try {
          const pages = await this.$wiki.getArticlesByTitles([title]);
          if (pages.length) {
            await this.$store.dispatch('Articles/store', pages[0]);
            return this.$router.push(articleRoute(title, pages[0].id));
          }
        } catch (err) {
          console.error(err);
          window.alert('לא ניתן היה לבדוק את הדף באתר.');
          return;
        }
      }
      // הדף עדיין לא קיים - פתיחה לעריכה
      this.$router.push(articleRoute(title, 'new:' + title, true));
    },
  },
};
</script>
