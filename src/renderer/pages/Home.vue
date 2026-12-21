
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

      if (!this.$wiki || typeof this.$wiki.getArticle !== 'function') {
        this.message = 'מנגנון קבלת הדפים מהאתר אינו זמין.';
        return;
      }

      const isFirstSync = !this.lastSuccessfulSyncAt;

      const endTimestamp = new Date()
        .toISOString()
        .replace(/\.\d{3}Z$/, 'Z');

      let startTimestamp = null;

      if (!isFirstSync) {
        startTimestamp = new Date(this.lastSuccessfulSyncAt)
          .toISOString()
          .replace(/\.\d{3}Z$/, 'Z');
      }

      this.message = '';

      this.progress = {
        active: true,
        label: isFirstSync
          ? 'בודק את כל הדפים השמורים מול האתר'
          : 'בודק שינויים באתר',
        currentTitle: 'מתחיל...',
        total: 0,
        done: 0,
      };

      let updated = 0;
      let protectedPages = 0;
      let failed = 0;

      try {
        let pagesToUpdate = [];

        if (isFirstSync) {
          pagesToUpdate = [
            ...new Set(
              this.articles.map(article => String(article.id))
            ),
          ];
        } else {
          if (typeof this.$wiki.getRecentChanges !== 'function') {
            throw new Error('מנגנון קבלת רשימת השינויים אינו זמין.');
          }

          const recentChanges = await this.$wiki.getRecentChanges(
            startTimestamp,
            endTimestamp
          );

          const changedPageIds = [
            ...new Set(
              recentChanges
                .map(change => change.pageid)
                .filter(id => id !== undefined && id !== null)
                .map(String)
            ),
          ];

          const localIds = new Set(
            this.articles.map(article => String(article.id))
          );

          pagesToUpdate = changedPageIds.filter(
            id => localIds.has(id)
          );
        }

        const localArticles = new Map(
          this.articles.map(article => [String(article.id), article])
        );

        this.progress.total = pagesToUpdate.length;

        if (!pagesToUpdate.length) {
          this.progress.currentTitle = 'לא נמצאו דפים לעדכון.';
        }

        for (const pageId of pagesToUpdate) {
          const article = localArticles.get(pageId);

          if (!article) {
            this.progress.done++;
            continue;
          }

          this.progress.currentTitle =
            article.title || `דף מספר ${pageId}`;

          const hasLocalChanges = this.changes.some(
            change => String(change.id) === pageId
          );

          if (hasLocalChanges) {
            protectedPages++;
            this.progress.done++;
            continue;
          }

          try {
            const result = await this.$wiki.getArticle(Number(pageId));

            if (result === undefined || result === null) {
              throw new Error('לא התקבל תוכן עדכני מהאתר');
            }

            if (result !== article.content) {
              this.$store.commit('Articles/UPDATE_ARTICLE', {
                ...article,
                content: result,
                updatedAt: endTimestamp,
              });

              updated++;
            }
          } catch (error) {
            failed++;
            console.error(
              `Failed updating page ${pageId}:`,
              error
            );
          }

          this.progress.done++;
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

      if (failed) {
        this.message =
          `העדכון לא הושלם במלואו. עודכנו ${updated} דפים, ` +
          `ויש ${failed} פעולות שנכשלו. הסנכרון ינסה לבדוק שוב.`;
      } else {
        this.message =
          `העדכון הסתיים. עודכנו ${updated} דפים.` +
          (isFirstSync
            ? ' בוצעה בדיקה ראשונית של הדפים השמורים.'
            : '') +
          (protectedPages
            ? ` דולגו ${protectedPages} דפים עם שינויים מקומיים. נקודת הסנכרון לא קודמה, והם ייבדקו שוב.`
            : '');
      }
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
