<template>
  <div class="mb-4 bg-white rounded shadow">
    <div class="flex items-center justify-between px-3 py-1 bg-gray-100 border-b border-gray-300">
      <b>{{ item.name }}</b>
      <div class="text-sm">
        <button @click="edit" :disabled="!article" class="text-blue-700 disabled:opacity-25">ערוך</button>
        <button @click="$emit('close')" class="mr-3 text-gray-500" title="סגור">✕</button>
      </div>
    </div>
    <selectable v-if="article" :title="item.title">
      <vue-wikitext :source="article.content" :title="item.title" class="p-3" />
    </selectable>
    <p v-else class="p-3 text-sm text-gray-600">{{ message }}</p>
  </div>
</template>

<script>
import VueWikitext from './VueWikitext';
import Selectable from './Selectable';
import { openTab } from '../helpers/tabs';
import { articleRoute } from '../helpers/talk';

export default {
  name: 'Commentary',
  components: { VueWikitext, Selectable },
  props: ['item'],
  data() {
    return { article: null, message: 'טוען...' };
  },
  methods: {
    async load() {
      const store = this.$store;
      const { title } = this.item;
      let meta = store.state.Articles.articles.find(a => a.title === title);
      try {
        if (!meta && store.state.App.online) {
          const [page] = await this.$wiki.getArticlesByTitles([title]);
          if (page) {
            meta = await store.dispatch('Articles/store', { id: page.id, title, content: page.content });
            store.dispatch('Articles/downloadTalkPages', { wiki: this.$wiki, titles: [title] }).catch(console.error);
          }
        }
        this.article = meta ? await store.dispatch('Articles/getArticle', meta.id) : null;
        this.message = 'הדף אינו שמור במחשב ואינו זמין כעת.';
      } catch (err) {
        console.error(err);
        this.message = 'לא ניתן היה להוריד את הדף.';
      }
    },
    edit() {
      openTab(articleRoute(this.item.title, this.article.id, true));
    },
  },
  mounted() {
    this.load();
  },
};
</script>
