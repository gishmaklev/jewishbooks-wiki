<template>
  <div>
    <div class="md:flex md:items-center md:justify-between">
      <div class="flex-1 min-w-0">
        <h2 class="text-2xl font-bold leading-7 text-gray-900 sm:text-3xl sm:leading-9">
          <icon name="home" class="inline-block w-6" />
          אוצר הספרים
        </h2>
        <p class="text-gray-600">שמורים במחשב: {{ articles.length }} דפים</p>
      </div>

      <div class="flex flex-wrap mt-4 mr-4">
        <button @click="downloadAll" :disabled="!online || job.active" class="px-4 py-2 mb-2 ml-2 text-sm text-white bg-indigo-600 rounded-md disabled:opacity-50">
          <icon name="download" class="inline-block w-5 ml-2" />הורד את כל הספרים
        </button>
        <button @click="toggleCustom" class="px-4 py-2 mb-2 ml-2 text-sm text-indigo-700 bg-indigo-100 rounded-md">
          {{ custom ? 'בטל התאמה אישית' : 'קטגוריה מותאמת אישית' }}
        </button>
        <button v-if="custom" @click="downloadSelected" :disabled="!online || job.active || !selectedCount" class="px-4 py-2 mb-2 ml-2 text-sm text-white bg-indigo-600 rounded-md disabled:opacity-50">
          הורד נבחרים ({{ selectedCount }})
        </button>
        <button @click="update" :disabled="!online || job.active || !articles.length" class="px-4 py-2 mb-2 text-sm text-white bg-green-600 rounded-md disabled:opacity-50">
          <icon name="refresh" class="inline-block w-5 ml-2" />עדכן דפים שהשתנו באתר
        </button>
      </div>
    </div>

    <router-link to="/recent" class="flex items-center justify-between p-4 mt-4 bg-white rounded shadow hover:bg-blue-50">
      <span class="text-lg font-bold text-gray-800">
        <icon name="bell" class="inline-block w-5 ml-2" />שינויים אחרונים
      </span>
      <span class="text-sm text-gray-600">{{ (history || []).length }} שינויים שהתקבלו</span>
    </router-link>

    <tree-view
      :categories="categories"
      :custom="custom"
      :selected="selected"
      :busy="job.active"
      @toggle="toggle"
      @download-category="downloadCategory"
      class="mt-6"
    />
  </div>
</template>

<script>
import { mapState } from 'vuex';
import TreeView from '../components/TreeView';
import { collectPages } from '../helpers/JewishBooks';
import { job, downloadPages, updatePages } from '../helpers/jobs';

export default {
  name: 'Home',
  components: { TreeView },
  data() {
    return {
      job,
      categories: this.$jewishBooks.categoryTree,
      custom: false,
      selected: {}, // pageid -> פריט מסומן
    };
  },
  computed: {
    ...mapState('Articles', ['articles', 'history']),
    ...mapState('App', ['online']),
    selectedCount() {
      return Object.keys(this.selected).length;
    },
  },
  methods: {
    toggleCustom() {
      this.custom = !this.custom;
      this.selected = {};
    },
    toggle({ item, value }) {
      if (value) this.$set(this.selected, item.pageid, item);
      else this.$delete(this.selected, item.pageid);
    },
    download(items, label) {
      const ids = [...collectPages(items).keys()];
      downloadPages(this.$store, this.$wiki, ids, label);
    },
    downloadCategory(category) {
      this.download([category], 'מוריד את ' + category.title.replace('קטגוריה:', ''));
    },
    downloadSelected() {
      this.download(Object.values(this.selected), 'מוריד את הנבחרים');
    },
    downloadAll() {
      const count = this.$jewishBooks.pages.length;
      if (window.confirm(`להוריד את כל ${count} הדפים? זה עשוי להימשך זמן רב ולתפוס מקום רב בדיסק.`)) {
        this.download(this.categories, 'מוריד את כל הספרים');
      }
    },
    update() {
      updatePages(this.$store, this.$wiki);
    },
  },
};
</script>
