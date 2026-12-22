<template>
  <div>
    <div class="flex items-center justify-between mb-4">
      <div>
        <h2 class="text-2xl font-bold text-gray-900">
          <icon name="people" class="inline-block w-6" /> פורום עורכי סטנדר
        </h2>
        <p class="text-gray-600">דיונים על אופן העריכה בתוכנה</p>
      </div>
      <button @click="sync(false)" :disabled="!online || busy" class="px-4 py-2 font-bold text-green-700 bg-green-100 rounded-md shadow disabled:opacity-50">
        {{ busy ? 'מעדכן...' : 'עדכון מיידי (שליחה וקבלה)' }}
      </button>
    </div>
    <p v-if="change" class="mb-3 text-sm text-gray-700">יש תגובות שטרם נשלחו. לחץ על "עדכון מיידי" כדי לשלוח.</p>
    <selectable v-if="article" :title="title">
      <discussion :source="article.content" :title="title" :forum="true" @save="save" />
    </selectable>
  </div>
</template>

<script>
import { mapState } from 'vuex';
import Discussion from '../components/Discussion';
import Selectable from '../components/Selectable';
import { FORUM_TITLE } from '../helpers/talk';
import { saveLocal, syncPage } from '../helpers/pageEdit';

export default {
  name: 'Forum',
  components: { Discussion, Selectable },
  data() {
    return { title: FORUM_TITLE, article: null, change: null, busy: false };
  },
  computed: {
    ...mapState('App', ['online']),
  },
  methods: {
    async load() {
      const meta = this.$store.state.Articles.articles.find(a => a.title === this.title);
      const id = meta ? meta.id : 'new:' + this.title;
      this.article = meta
        ? await this.$store.dispatch('Articles/getArticle', id)
        : { id, title: this.title, content: '' };
      this.change = await this.$store.dispatch('Articles/getChange', id);
    },
    async save({ content, summary }) {
      await saveLocal(this.$store, this.article, this.title, content, summary);
      await this.load();
    },
    async sync(silent) {
      if (this.busy || !this.article) return;
      this.busy = true;
      try {
        await syncPage(this.$store, this.$wiki, this.title, this.article.id);
        await this.load();
      } catch (err) {
        console.error(err);
        if (!silent) window.alert('העדכון נכשל: ' + err.message);
      }
      this.busy = false;
    },
  },
  async mounted() {
    await this.load();
    if (this.online && !this.change) this.sync(true);
  },
};
</script>
