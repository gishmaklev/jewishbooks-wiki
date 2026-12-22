
<template>
  <div class="py-8">
    <div class="flex items-center justify-between space-x-2">
      <div>
        <h1 class="text-3xl font-black text-gray-800">
          <icon name="template" class="inline-block w-6" />
          עריכת: {{ title }}
        </h1>
        <p v-if="change">
          <span class="text-sm">
            <span class="text-gray-500">עריכה אחרונה:</span>
            <span>{{ new Date(change.updatedAt).toLocaleDateString() }}</span>
          </span>
          <span class="mr-4">{{ change.summary }}</span>
        </p>
      </div>
      <div class="relative flex">
        <router-link
          :to="backRoute"
          class="same-tab flex items-center p-2 ml-2 text-red-500 transition bg-red-100 rounded-md shadow hover:bg-red-200"
        >
          <span>חזור</span>
        </router-link>
        <button
          @click="summary.show = true"
          class="flex items-center p-2 ml-2 text-green-500 transition bg-green-100 rounded-md shadow hover:bg-green-200"
        >
          <icon name="save" class="inline-block w-5 ml-2" />
          <span>שמור שינויים</span>
        </button>
        <div v-if="summary.show" class="absolute z-20 w-64 p-2 font-semibold rounded shadow-xl bg-gray-80 top-11">
          <h4>אנא הזן סיכום עריכה:</h4>
          <textarea
            type="text"
            v-model="summary.message"
            class="w-full form-input"
            placeholder="אנא רשום כאן סיכום עריכה"
          ></textarea>
          <div class="flex items-center justify-end mt-2">
            <button @click="cancelChanges" class="px-2 ml-2 text-indigo-600 bg-indigo-100 rounded">בטל</button>
            <button @click="saveChangesLocal" class="px-2 text-white bg-indigo-700 rounded">שמור</button>
          </div>
        </div>
        <button
          v-if="online"
          @click="syncWikiArticle"
          class="flex items-center p-2 text-blue-500 transition bg-blue-100 rounded-md shadow hover:bg-blue-200"
        >
          <icon name="refresh" class="inline-block w-5 ml-2" />
          <span>סנכרן שינויים</span>
        </button>
      </div>
    </div>

    <section class="mt-12 wiki">
      <talk-tabs :title="title" />
      <div v-if="loaded" class="flex flex-wrap mb-4 text-xs text-gray-700 bg-white rounded shadow">
        <button v-for="a in actions" :key="a.label" class="px-3 py-2 hover:bg-gray-200" @mousedown.prevent @click="a.run">
          {{ a.label }}
        </button>
      </div>
      <div v-if="loaded" class="relative flex items-stretch">
        <span
          class="absolute top-0 right-0 px-3 mr-2 text-sm font-semibold leading-5 text-green-600 transform -translate-y-1/2 bg-green-100 border-2 border-green-700 rounded-full"
        >
          עריכה
        </span>
        <textarea
          ref="editor"
          v-model="wikitext"
          class="w-full min-h-screen p-4 pt-6 ml-4 bg-white form-input focus:outline-none"
        ></textarea>
        <div class="relative w-full min-h-screen p-4 pt-6 bg-white rounded">
          <span
            class="absolute top-0 right-0 px-3 mr-2 text-sm font-semibold leading-5 text-blue-600 transform -translate-y-1/2 bg-blue-100 border-2 border-blue-700 rounded-full"
          >
            תצוגה
          </span>
          <vue-wikitext :source="wikitext" :title="title" />
        </div>
      </div>
      <div v-else-if="!!error" v-html="error" class="my-16 text-sm text-center text-red-500"></div>
      <div v-else class="text-center text-gray-400 my-36">דף זה לא שמור במחשב שלך</div>
    </section>
  </div>
</template>

<script>
import VueWikitext from '../components/VueWikitext';
// טקסט שעדיין לא נשמר, כדי שלא יאבד במעבר בין לשוניות
const drafts = {};

import TalkTabs from '../components/TalkTabs';
import { clipboard } from 'electron';
import { articleRoute } from '../helpers/talk';
import { mapState, mapActions } from 'vuex';

export default {
  name: 'Edit',
  components: { VueWikitext, TalkTabs },
  data() {
    return {
      article: {},
      wikitext: '',
      loaded: false,
      error: '',
      change: undefined,
      actions: [
        { label: 'גזור', run: () => this.command('cut') },
        { label: 'העתק', run: () => this.command('copy') },
        { label: 'הדבק', run: () => this.insert(clipboard.readText()) },
        { label: 'בטל', run: () => this.command('undo') },
        { label: 'בצע שוב', run: () => this.command('redo') },
        { label: 'מודגש', run: () => this.wrap("'''", "'''") },
        { label: 'קישור לדף', run: () => this.wrap('[[', ']]') },
        { label: 'כותרת', run: () => this.wrap('== ', ' ==') },
        { label: 'הערת שוליים', run: () => this.wrap('<ref>', '</ref>') },
        { label: 'הערה נסתרת', run: () => this.wrap('<!-- ', ' -->') },
        { label: 'חתימה', run: () => this.insert('~~~~') },
      ],
      summary: {
        show: false,
        message: '',
      },
    };
  },
  computed: {
    ...mapState('Articles', ['articles']),
    ...mapState('App', ['online', 'auth']),
    title() {
      return this.$route.params.title;
    },
    backRoute() {
      // לדף חדש שעדיין לא נשמר אין תצוגה - חוזרים לדף התוכן
      const saved = this.articles.some(a => String(a.id) === String(this.article.id));
      return saved ? articleRoute(this.title, this.article.id) : '/';
    },
  },
  methods: {
    command(name) {
      this.$refs.editor.focus();
      document.execCommand(name);
    },
    // insertText שומר על אפשרות הביטול
    insert(text) {
      if (!text) return;
      this.$refs.editor.focus();
      document.execCommand('insertText', false, text);
    },
    wrap(before, after) {
      const el = this.$refs.editor;
      el.focus();
      const start = el.selectionStart;
      const chosen = el.value.slice(start, el.selectionEnd);
      this.insert(before + chosen + after);
      if (!chosen) el.setSelectionRange(start + before.length, start + before.length);
    },
    open(link) {
      this.$electron.shell.openExternal(link);
    },
    ...mapActions('Articles', ['getArticle', 'getChange', 'deleteChange', 'update']),

    async showArticle() {
      const id = this.$route.params.id;
      let article = await this.getArticle(id);

      if (!article && String(id).startsWith('new:')) {
        article = { id, title: this.title, content: '' };
      }

      this.loaded = !!article;
      this.change = undefined;
      this.summary.message = '';
      this.wikitext = '';

      if (article) {
        this.article = article;
        this.wikitext =
          drafts[article.id] !== undefined ? drafts[article.id] : article.content;
        this.refreshChange();
      }
    },

    async refreshChange() {
      let change = await this.getChange(this.article.id);

      if (change) {
        this.change = change;
        this.summary.message = this.change.summary;
      } else {
        this.change = undefined;
      }
    },

    async saveChangesLocal() {
      if (!this.summary.message) {
        this.summary.show = true; // חובה לכתוב סיכום עריכה
        return false;
      }

      this.summary.show = false;

      // Preserve the original content from before the first local edit.
      // On later edits, keep the same original base content.
      const baseContent = this.change &&
        typeof this.change.baseContent === 'string'
          ? this.change.baseContent
          : this.article.content;

      this.update({
        article: {
          id: this.article.id,
          title: this.title,
          content: this.wikitext,
        },
        change: {
          title: this.title,
          id: this.article.id,
          summary: this.summary.message,
          updatedAt: new Date(),
          baseContent: baseContent,
        },
      });

      delete drafts[this.article.id];
      this.article = await this.getArticle(this.article.id);
      await this.refreshChange();
      return true;
    },

    cancelChanges() {
      this.summary.show = false;
    },

    async syncWikiArticle() {
      if (!(await this.saveChangesLocal())) return;

      try {
        const loginResult = await this.$wiki.logIn(
          this.auth.user.name,
          this.auth.user.password
        );

        if (await this.$wiki.hasConflict(this.title, this.change.baseContent)) {
          window.alert('הדף השתנה באתר. העלה אותו דרך "העריכות שלי" כדי לשלב את השינויים.');
          return;
        }

        const editResult = await this.$wiki.edit(
          this.title,
          this.wikitext,
          this.summary.message,
          false
        );

        await this.deleteChange({
          id: this.change.id,
          force: true,
        });

        if (String(this.article.id).startsWith('new:') && editResult && editResult.pageid) {
          this.$store.commit('Articles/REPLACE_ID', { oldId: this.article.id, newId: editResult.pageid });
          this.$router.replace(articleRoute(this.title, editResult.pageid));
        }

        this.refreshChange();

        console.log({ loginResult, editResult });
        window.alert('העמוד נשמר בהצלחה!');
      } catch (err) {
        console.error(err);
        window.alert('שגיאה בשמירת העמוד: ' + err.message);
      }
    },
  },

  watch: {
    wikitext(value) {
      if (!this.loaded || !this.article.id) return;
      if (value === this.article.content) delete drafts[this.article.id];
      else drafts[this.article.id] = value;
    },
    $route(to, from) {
      this.showArticle();
    },
  },

  async mounted() {
    this.showArticle();
  },
};
</script>
