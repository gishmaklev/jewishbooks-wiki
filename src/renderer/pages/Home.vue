
<template>
  <div>
    <div class="md:flex md:items-center md:justify-between">
      <div class="flex-1 min-w-0">
        <h2 class="text-2xl font-bold leading-7 text-gray-900 sm:text-3xl sm:leading-9 sm:truncate">
          <icon name="home" class="inline-block w-6" />
          עץ קטגוריות ראשי
        </h2>
        <p class="text-gray-600">{{ online ? 'סמן קטגוריות שברצונך להוריד למחשב שלך' : 'תפריט של כל הקטגוריות' }}</p>
      </div>
      <div class="flex mt-4 mr-4">
        <span class="mr-3 rounded-md shadow-sm">
          <button
            @click="downloadSelectedCategoryPages"
            :disabled="!online || !hasSelectedCategories || progress.active"
            :class="[
              online && hasSelectedCategories && !progress.active
                ? 'bg-indigo-600 hover:bg-indigo-500 focus:outline-none focus:shadow-outline-indigo focus:border-indigo-700 active:bg-indigo-700'
                : 'bg-indigo-100',
            ]"
            class="inline-flex items-center px-4 py-2 text-sm font-medium leading-5 text-white transition duration-150 ease-in-out border border-transparent rounded-md"
          >
            <icon name="download" class="w-5 ml-2" />
            הורד
          </button>
        </span>
      </div>
    </div>

    <task-progress
      v-if="progress.active"
      label="מוריד"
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
        currentTitle: '',
        total: 0,
        done: 0,
      },

      message: '',
    };
  },

  computed: {
    ...mapState('Articles', ['articles']),
    ...mapState('App', ['online']),

    hasSelectedCategories() {
      return this.categories.some(cat => cat.selected);
    },
  },

  methods: {
    ...mapActions('Articles', ['store']),

    downloadCategory(category) {
      this.downloadCategoryPages([category]);
    },

    downloadSelectedCategoryPages() {
      const categories = this.categories.filter(cat => cat.selected);
      this.downloadCategoryPages(categories);
    },

    async downloadCategoryPages(categories) {
      if (this.progress.active || !this.online) return;

      // איסוף כל הדפים מהקטגוריות שנבחרו
      const pageIds = [
        ...new Set(
          categories
            .reduce(flat, [])
            .filter(item => item.type === 'page')
            .map(item => item.pageid)
            .filter(id => id !== undefined && id !== null)
        ),
      ];

      // בדיקה אילו דפים כבר שמורים במחשב
      const savedIds = new Set(
        this.articles.map(article => String(article.id))
      );

      // הורדת דפים חדשים בלבד
      const pagesToDownload = pageIds.filter(
        pageId => !savedIds.has(String(pageId))
      );

      const skipped = pageIds.length - pagesToDownload.length;

      if (pagesToDownload.length === 0) {
        this.message = skipped
          ? `כל ${skipped} הדפים כבר שמורים במחשב. לא נדרשה הורדה.`
          : 'לא נמצאו דפים להורדה.';
        return;
      }

      this.message = '';

      this.progress = {
        active: true,
        currentTitle: 'מתחיל...',
        total: pagesToDownload.length,
        done: 0,
      };

      let downloaded = 0;
      let failed = 0;

      try {
        for (const pageId of pagesToDownload) {
          const page = this.$jewishBooks.pages.find(
            item => String(item.pageid) === String(pageId)
          );

          this.progress.currentTitle = page
            ? page.title
            : `דף מספר ${pageId}`;

          try {
            // בדיקה נוספת לפני הפנייה לאתר
            const alreadySaved = this.articles.some(
              article => String(article.id) === String(pageId)
            );

            if (alreadySaved) {
              this.progress.done++;
              continue;
            }

            const pageContent = await this.$wiki.getArticle(pageId);

            if (pageContent === undefined || pageContent === null) {
              throw new Error('לא התקבל תוכן מהאתר');
            }

            await this.store({
              id: pageId,
              content: pageContent,
            });

            downloaded++;
          } catch (error) {
            failed++;
            console.error(`Failed downloading page ${pageId}:`, error);
          }

          this.progress.done++;
        }
      } finally {
        this.progress.active = false;
      }

      this.message =
        `ההורדה הסתיימה. הורדו ${downloaded} דפים.` +
        (skipped ? ` דולגו ${skipped} דפים שכבר שמורים.` : '') +
        (failed ? ` ההורדה נכשלה עבור ${failed} דפים.` : '');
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
