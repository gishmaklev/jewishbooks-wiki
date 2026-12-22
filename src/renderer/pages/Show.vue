<template>
  <div class="py-4">
    <div class="flex flex-wrap items-center justify-between">
      <div>
        <h1 class="text-3xl font-black text-gray-800">
          <icon name="template" class="inline-block w-6" />
          {{ title }}
        </h1>
        <p v-if="change" class="text-sm text-gray-600">
          יש שינוי שטרם הועלה ({{ new Date(change.updatedAt).toLocaleDateString() }}): {{ change.summary }}
        </p>
      </div>
      <div class="flex items-center">
        <button v-if="isDiscussion && online" @click="syncNow" :disabled="busy" class="p-2 ml-2 font-bold text-green-700 bg-green-100 rounded-md shadow disabled:opacity-50">
          <icon name="refresh" class="inline-block w-5 ml-1" />{{ busy ? 'מעדכן...' : 'עדכון מיידי' }}
        </button>
        <router-link :to="editRoute" class="flex items-center p-2 ml-2 font-bold text-blue-500 bg-blue-100 rounded-md shadow same-tab">
          <icon name="pencil" class="inline-block w-5 ml-2" />
          <span>ערוך</span>
        </router-link>
        <button v-if="loaded" @click="destroy(article.id)">
          <icon name="trash" class="inline-block w-5 text-red-500" />
        </button>
      </div>
    </div>

    <section class="mt-6">
      <talk-tabs :title="title" />
      <book-nav :title="title" />

      <div class="flex items-start">
        <div class="flex-1 min-w-0" :class="scrollClass">
          <selectable v-if="!!wikitext || (isDiscussion && loaded)" :key="title" :title="title" :highlight="highlight">
            <discussion v-if="isDiscussion" :key="id" :source="wikitext" :title="title" @save="saveReply" />
            <div v-else class="bg-white rounded shadow">
              <vue-wikitext :source="wikitext" :title="title" class="w-full p-8" />
            </div>
          </selectable>
          <div v-else class="text-center text-gray-500 my-36">
            <p>דף זה לא שמור במחשב שלך</p>
            <button v-if="online" @click="downloadArticle" class="p-2 mt-4 text-center text-blue-500">
              <icon name="download" class="block w-8 h-8 mx-auto" />
              <p>הורד עכשיו</p>
            </button>
          </div>
          <book-nav v-if="!!wikitext" :title="title" :compact="true" class="mt-3" />
        </div>

        <div v-if="selected.length" class="w-2/5 mr-3 overflow-y-auto" style="max-height: 75vh">
          <commentary v-for="item in selected" :key="item.title" :item="item" @close="remove(item.name)" />
        </div>

        <aside v-if="commentators.length" class="flex-shrink-0 w-44 mr-3 overflow-hidden text-sm bg-white border border-gray-300 rounded-lg shadow">
          <div class="flex items-center justify-between px-3 py-2 bg-indigo-100 border-b border-gray-300">
            <b class="text-gray-800">מפרשים</b>
            <button class="text-xs text-indigo-700" @click="multi = !multi">
              {{ multi ? 'סיום' : 'בחירה מרובה' }}
            </button>
          </div>
          <ul class="overflow-y-auto" style="max-height: 68vh">
            <li v-for="c in commentators" :key="c.title" class="border-b border-gray-200">
              <label v-if="multi" class="flex items-center px-3 py-2 cursor-pointer">
                <input type="checkbox" class="ml-2 form-checkbox" :checked="chosen.includes(c.name)" @change="toggle(c.name)" />
                {{ c.name }}
              </label>
              <button
                v-else
                class="block w-full px-3 py-2 text-right border-r-4 hover:bg-indigo-100"
                :class="chosen.includes(c.name) ? 'border-indigo-500 bg-indigo-100 font-bold' : 'border-transparent'"
                @click="only(c.name)"
              >
                {{ c.name }}
              </button>
            </li>
          </ul>
        </aside>
      </div>
    </section>
  </div>
</template>

<script>
import VueWikitext from '../components/VueWikitext';
import TalkTabs from '../components/TalkTabs';
import Discussion from '../components/Discussion';
import BookNav from '../components/BookNav';
import Commentary from '../components/Commentary';
import Selectable from '../components/Selectable';
import { fromQuery } from '../helpers/textSearch';
import { isDiscussionTitle, articleRoute } from '../helpers/talk';
import { commentaries } from '../helpers/books';
import { saveLocal, syncPage } from '../helpers/pageEdit';
import { mapState, mapActions } from 'vuex';

export default {
  name: 'Show',
  components: { VueWikitext, TalkTabs, Discussion, BookNav, Commentary, Selectable },
  data() {
    return {
      article: {},
      wikitext: '',
      loaded: false,
      busy: false,
      change: undefined,
      multi: false,
    };
  },
  computed: {
    ...mapState('Articles', ['articles']),
    ...mapState('App', ['online']),
    title() {
      return this.$route.params.title;
    },
    id() {
      const id = this.$route.params.id;
      return /^\d+$/.test(id) ? Number(id) : id;
    },
    isDiscussion() {
      return isDiscussionTitle(this.title);
    },
    editRoute() {
      return articleRoute(this.title, this.id, true);
    },
    commentators() {
      const titles = this.$jewishBooks.pages.map(p => p.title).concat(this.articles.map(a => a.title || ''));
      return commentaries(this.title, titles);
    },
    chosen() {
      return this.$store.state.Settings.commentators || [];
    },
    selected() {
      return this.commentators.filter(c => this.chosen.includes(c.name));
    },
    // הדגשת תוצאה כשנכנסים מדף החיפוש
    highlight() {
      return fromQuery(this.$route.query.hl);
    },
    scrollClass() {
      return this.selected.length ? 'overflow-y-auto commentary-main' : '';
    },
  },
  methods: {
    ...mapActions('Articles', ['getArticle', 'getChange', 'destroy']),
    setChosen(value) {
      this.$store.commit('Settings/SET', { key: 'commentators', value });
    },
    only(name) {
      const same = this.chosen.length === 1 && this.chosen[0] === name;
      this.setChosen(same ? [] : [name]);
    },
    remove(name) {
      this.setChosen(this.chosen.filter(n => n !== name));
    },
    toggle(name) {
      const value = this.chosen.includes(name)
        ? this.chosen.filter(n => n !== name)
        : [...this.chosen, name];
      this.setChosen(value);
    },
    async showArticle() {
      const id = this.id;
      let article = await this.getArticle(id);
      if (!article && String(id).startsWith('new:')) article = { id, title: this.title, content: '' };
      if (id !== this.id) return;

      this.loaded = !!article;
      this.article = article || {};
      this.wikitext = article ? article.content : '';
      this.change = article ? await this.getChange(article.id) : undefined;
    },
    async downloadArticle() {
      const [page] = await this.$wiki.getArticlesByTitles([this.title]);
      if (!page) return window.alert('הדף אינו קיים באתר.');
      await this.$store.dispatch('Articles/store', { id: this.id, title: this.title, content: page.content });
      await this.$store.dispatch('Articles/downloadTalkPages', { wiki: this.$wiki, titles: [this.title] });
      this.showArticle();
    },
    // שמירת תגובה מקומית
    async saveReply({ content, summary }) {
      await saveLocal(this.$store, this.article, this.title, content, summary);
      await this.showArticle();
    },
    async syncNow(silent) {
      if (this.busy) return;
      this.busy = true;
      const { title, id } = this;
      try {
        const newId = await syncPage(this.$store, this.$wiki, title, id);
        if (title === this.title && id === this.id) {
          if (newId !== id) this.$router.replace(articleRoute(title, newId));
          await this.showArticle();
        }
      } catch (err) {
        console.error(err);
        if (silent !== true) window.alert('העדכון נכשל: ' + err.message);
      }
      this.busy = false;
    },
    async open() {
      await this.showArticle();
      // דף דיון ללא שינוי מקומי מתרענן אוטומטית
      if (this.isDiscussion && this.online && this.loaded && !this.change) this.syncNow(true);
    },
  },
  watch: {
    $route(to) {
      if (to.name === 'show-article') this.open();
    },
  },
  mounted() {
    this.open();
  },
};
</script>

<style>
.commentary-main {
  max-height: 75vh;
}
</style>
