
<template>
  <div>
    <div class="md:flex md:items-center md:justify-between">
      <div class="flex-1 min-w-0">
        <h2 class="text-2xl font-bold leading-7 text-gray-900 sm:text-3xl sm:leading-9 sm:truncate">
          <icon name="home" class="inline-block w-6" />
          עץ קטגוריות ראשי
        </h2>
        <p class="text-gray-600">
          {{ online ? 'סמן קטגוריות שברצונך להוריד למחשב שלך' : 'תפריט של כל הקטגוריות' }}
        </p>
      </div>

      <div class="flex flex-wrap mt-4 mr-4">
        <span class="mr-3 mb-2 rounded-md shadow-sm">
          <button
            @click="downloadSelectedCategoryPages"
            :disabled="!online || !hasSelectedCategories || progress.active"
            :class="[
              online && hasSelectedCategories && !progress.active
                ? 'bg-indigo-600 hover:bg-indigo-500'
                : 'bg-indigo-100',
            ]"
            class="inline-flex items-center px-4 py-2 text-sm font-medium leading-5 text-white border border-transparent rounded-md"
          >
            <icon name="download" class="w-5 ml-2" />
            הורד
          </button>
        </span>

        <span class="mb-2 rounded-md shadow-sm">
          <button
            @click="updateChangedPages"
            :disabled="!online || progress.active || !articles.length"
            :class="[
              online && !progress.active && articles.length
                ? 'bg-green-600 hover:bg-green-500'
                : 'bg-green-100',
            ]"
            class="inline-flex items-center px-4 py-2 text-sm font-medium leading-5 text-white border border-transparent rounded-md"
          >
            <icon name="refresh-cw" class="w-5 ml-2" />
            עדכן דפים שהשתנו באתר
          </button>
        </span>
      </div>
    </div>

    <task-progress
      v-if="progress.active"
      :label="progress.label"
      :currentTitle="progress.currentTitle"
      :total="progress.total"
      :done="progress.done"
      class="mt-4"
    />

    <p v-if="message" class="mt-3 text-sm text-gray-600">
      {{ message }}
    </p>

    <router-link to="/recent" class="flex items-center justify-between p-4 mt-4 bg-white rounded shadow hover:bg-blue-50">
      <span class="text-lg font-bold text-gray-800">
        <icon name="bell" class="inline-block w-5 ml-2" />שינויים אחרונים
      </span>
      <span class="text-sm text-gray-600">{{ (history || []).length }} שינויים שהתקבלו</span>
    </router-link>

    <tree-view
      :categories="categories"
      @download-category="downloadCategory"
      @check="checkCategory"
      :busy="progress.active"
      class="mt-6"
    />
  </div>
</template>

<script>
import { mapState, mapActions } from 'vuex';
import TaskProgress from '../components/ui/TaskProgress';
import TreeView from '../components/TreeView';
import { isTalk, subjectTitle } from '../helpers/talk';

const DOWNLOAD_BATCH_SIZE = 50;

export default {
  name: 'Home',

  components: {
    TreeView,
    TaskProgress,
  },

  data() {
    return {
      categories: this.$jewishBooks.categoryTree,

      progress: {
        active: false,
        label: 'מוריד',
        currentTitle: '',
        total: 0,
        done: 0,
      },

      message: '',
    };
  },

  computed: {
    ...mapState('Articles', [
      'articles',
      'changes',
      'lastSuccessfulSyncAt',
      'history',
      'beitMidrash',
      'talkBackfillDone',
    ]),
    ...mapState('App', ['online']),

    hasSelectedCategories() {
      return this.categories.some(cat => cat.selected);
    },
  },

  methods: {
    ...mapActions('Articles', [
      'store',
      'setLastSuccessfulSync',
      'downloadTalkPages',
      'refreshBeitMidrash',
    ]),

    downloadCategory(category) {
      this.downloadCategoryPages([category]);
    },

    downloadSelectedCategoryPages() {
      const categories = this.categories.filter(cat => cat.selected);
      this.downloadCategoryPages(categories);
    },

    async downloadCategoryPages(categories) {
      if (this.progress.active || !this.online) return;

      if (
        !this.$wiki ||
        typeof this.$wiki.getArticles !== 'function'
      ) {
        this.message =
          'מנגנון ההורדה הקבוצתית אינו זמין. בדוק שקובץ wiki.js עודכן.';
        return;
      }

      const pageIds = [
        ...new Set(
          categories
            .reduce(flat, [])
            .filter(item => item.type === 'page')
            .map(item => item.pageid)
            .filter(id => id !== undefined && id !== null)
            .map(String)
        ),
      ];

      const savedIds = new Set(
        this.articles.map(article => String(article.id))
      );

      const pagesToDownload = pageIds.filter(
        pageId => !savedIds.has(pageId)
      );

      const skipped = pageIds.length - pagesToDownload.length;

      if (!pagesToDownload.length) {
        this.message = skipped
          ? `כל ${skipped} הדפים כבר שמורים במחשב.`
          : 'לא נמצאו דפים להורדה.';
        return;
      }

      this.message = '';

      this.progress = {
        active: true,
        label: 'מוריד דפים בקבוצות',
        currentTitle: 'מתחיל...',
        total: pagesToDownload.length,
        done: 0,
      };

      let downloaded = 0;
      let failed = 0;
      let failedBatches = 0;

      try {
        for (
          let index = 0;
          index < pagesToDownload.length;
          index += DOWNLOAD_BATCH_SIZE
        ) {
          const batch = pagesToDownload.slice(
            index,
            index + DOWNLOAD_BATCH_SIZE
          );

          this.progress.currentTitle =
            `מוריד קבוצה ${Math.floor(index / DOWNLOAD_BATCH_SIZE) + 1}`;

          try {
            const pages = await this.$wiki.getArticles(batch);

            const receivedPages = new Map(
              pages.map(page => [String(page.id), page])
            );

            for (const pageId of batch) {
              const page = receivedPages.get(String(pageId));

              if (!page || page.content === undefined || page.content === null) {
                failed++;
                this.progress.done++;
                continue;
              }

              try {
                // בדיקה חוזרת כדי למנוע שמירה כפולה.
                if (
                  this.articles.some(
                    article => String(article.id) === String(pageId)
                  )
                ) {
                  this.progress.done++;
                  continue;
                }

                await this.store({
                  id: page.id,
                  title: page.title,
                  content: page.content,
                });

                downloaded++;
              } catch (error) {
                failed++;
                console.error(
                  `Failed saving page ${pageId}:`,
                  error
                );
              }

              this.progress.done++;
            }
            await this.downloadTalkPages({
              wiki: this.$wiki,
              titles: pages.map(page => page.title),
            });
          } catch (error) {
            failed += batch.length;
            failedBatches++;
            this.progress.done += batch.length;

            console.error(
              `Failed downloading batch starting at ${index}:`,
              error
            );
          }
        }
      } finally {
        this.progress.active = false;
      }

      this.message =
        `ההורדה הסתיימה. הורדו ${downloaded} דפים.` +
        (skipped ? ` דולגו ${skipped} דפים שכבר שמורים.` : '') +
        (failed ? ` לא הצלחנו להוריד או לשמור ${failed} דפים.` : '') +
        (failedBatches
          ? ` מספר קבוצות נכשלו: ${failedBatches}.`
          : '');
    },

    async updateChangedPages() {
      if (this.progress.active || !this.online) return;

      const isFirstSync = !this.lastSuccessfulSyncAt;
      const toStamp = date => date.toISOString().replace(/\.\d{3}Z$/, 'Z');
      const endTimestamp = toStamp(new Date());

      this.message = '';
      this.progress = {
        active: true,
        label: 'בודק שינויים באתר',
        currentTitle: 'מתחיל...',
        total: 0,
        done: 0,
      };

      let updated = 0;
      let added = 0;
      let protectedPages = 0;
      let failed = 0;

      try {
        const recentChanges = isFirstSync
          ? []
          : await this.$wiki.getRecentChanges(
              toStamp(new Date(this.lastSuccessfulSyncAt)),
              endTimestamp
            );

        const editsById = new Map();
        recentChanges.forEach(change => {
          const id = String(change.pageid);
          if (!editsById.has(id)) editsById.set(id, []);
          editsById.get(id).unshift({
            user: change.user,
            timestamp: change.timestamp,
            comment: change.comment,
            diff: change.newlen - change.oldlen,
            bot: change.bot !== undefined,
            isNew: change.new !== undefined,
          });
        });

        const localArticles = new Map(this.articles.map(a => [String(a.id), a]));
        const localTitles = new Set(this.articles.map(a => a.title));

        // דפי שיחה חדשים של דפים שכבר שמורים
        const newTalkIds = recentChanges
          .filter(
            c =>
              c.title &&
              isTalk(c.title) &&
              localTitles.has(subjectTitle(c.title)) &&
              !localArticles.has(String(c.pageid))
          )
          .map(c => String(c.pageid));

        const ids = isFirstSync
          ? [...localArticles.keys()]
          : [...editsById.keys()].filter(id => localArticles.has(id));
        const wanted = [...new Set(ids.concat(newTalkIds))].filter(id => /^\d+$/.test(id));

        this.progress.total = wanted.length;

        for (let i = 0; i < wanted.length; i += DOWNLOAD_BATCH_SIZE) {
          const batch = wanted.slice(i, i + DOWNLOAD_BATCH_SIZE);
          const entries = [];
          this.progress.currentTitle = `מעדכן קבוצה ${i / DOWNLOAD_BATCH_SIZE + 1}`;

          try {
            for (const page of await this.$wiki.getArticles(batch)) {
              const id = String(page.id);
              const article = localArticles.get(id);

              if (article && this.changes.some(c => String(c.id) === id)) {
                protectedPages++;
                continue;
              }
              if (article && article.content === page.content) continue;

              if (article) {
                this.$store.commit('Articles/UPDATE_ARTICLE', {
                  id: article.id,
                  title: page.title,
                  content: page.content,
                  updatedAt: endTimestamp,
                });
                updated++;
              } else {
                await this.store(page);
                added++;
              }

              entries.push({
                key: id + '@' + endTimestamp,
                id: page.id,
                title: page.title,
                syncedAt: endTimestamp,
                oldContent: article ? article.content : '',
                newContent: page.content,
                edits: editsById.get(id) || [],
              });
            }
          } catch (error) {
            failed += batch.length;
            console.error('Failed updating batch', error);
          }

          if (entries.length) this.$store.commit('Articles/ADD_HISTORY', entries);
          this.progress.done += batch.length;
        }

        if (!this.talkBackfillDone) {
          this.progress.currentTitle = 'מוריד דפי שיחה (פעם אחת)';
          // דפים שנשמרו בעבר בלי שם מקבלים את שמם מהאתר
          const unnamed = this.articles.filter(a => !a.title && /^\d+$/.test(String(a.id)));
          for (const page of await this.$wiki.getArticles(unnamed.map(a => a.id))) {
            this.$store.commit('Articles/UPDATE_ARTICLE', {
              id: localArticles.get(String(page.id)).id,
              title: page.title,
            });
          }
          added += await this.downloadTalkPages({
            wiki: this.$wiki,
            titles: this.articles.map(a => a.title),
          });
          this.$store.commit('Articles/SET_TALK_BACKFILL_DONE');
        }

        if ((this.beitMidrash || []).length) {
          this.progress.currentTitle = 'מעדכן את בית המדרש';
          await this.refreshBeitMidrash(this.$wiki);
        }

        if (failed === 0 && protectedPages === 0) {
          await this.setLastSuccessfulSync(endTimestamp);
        }
      } catch (error) {
        failed++;
        console.error('Failed checking wiki changes:', error);
      } finally {
        this.progress.active = false;
      }

      this.message =
        (failed ? 'העדכון לא הושלם במלואו, והסנכרון ינסה שוב. ' : 'העדכון הסתיים. ') +
        `עודכנו ${updated} דפים, נוספו ${added} דפים.` +
        (protectedPages ? ` דולגו ${protectedPages} דפים עם שינויים מקומיים.` : '');
    },

    checkCategory(e) {
      this.$set(this.categories[e.i], 'selected', e.value);
    },
  },

  async mounted() {},
};

function flat(result, item) {
  const current = {};

  Object.keys(item).forEach(key => {
    if (key !== 'subcats') {
      current[key] = item[key];
    }
  });

  result.push(current);

  if (Array.isArray(item.subcats)) {
    return item.subcats.reduce(flat, result);
  }

  return result;
}
</script>
