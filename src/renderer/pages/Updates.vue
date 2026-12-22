<template>
  <div>
    <h2 class="text-2xl font-bold text-gray-900">
      <icon name="refresh" class="inline-block w-6" /> עדכונים
    </h2>

    <div class="flex flex-wrap mt-4">
      <button @click="update" :disabled="!online || job.active || !articles.length" class="px-4 py-2 mb-2 ml-2 text-white bg-green-600 rounded-md disabled:opacity-50">
        עדכון השינויים האחרונים
      </button>
      <button @click="tree" :disabled="!online || job.active" class="px-4 py-2 mb-2 ml-2 text-white bg-blue-600 rounded-md disabled:opacity-50">
        עדכון עץ קטגוריות
      </button>
      <button @click="templates" :disabled="!online || job.active" class="px-4 py-2 mb-2 ml-2 text-white bg-blue-600 rounded-md disabled:opacity-50">
        עדכון תבניות
      </button>
      <router-link to="/recent" class="px-4 py-2 mb-2 text-indigo-700 bg-indigo-100 rounded-md">לדף השינויים</router-link>
    </div>

    <h3 class="mt-6 text-xl font-bold">הורדת דפים</h3>
    <p class="text-gray-600">שמורים במחשב: {{ articles.length }} דפים</p>
    <label class="flex items-center mt-2 text-sm">
      <input type="checkbox" :checked="$store.state.Settings.skipTalk" @change="$store.commit('Settings/SET', { key: 'skipTalk', value: $event.target.checked })" class="ml-2 form-checkbox" />
      ללא דפי שיחה
    </label>
    <div class="flex flex-wrap mt-2">
      <button @click="downloadAll" :disabled="!online || job.active" class="px-4 py-2 mb-2 ml-2 text-sm text-white bg-indigo-600 rounded-md disabled:opacity-50">
        הורד את כל הספרים
      </button>
      <button @click="toggleCustom" class="px-4 py-2 mb-2 ml-2 text-sm text-indigo-700 bg-indigo-100 rounded-md">
        {{ custom ? 'בטל התאמה אישית' : 'קטגוריה מותאמת אישית' }}
      </button>
      <button v-if="custom" @click="downloadSelected" :disabled="!online || job.active || !selectedCount" class="px-4 py-2 mb-2 text-sm text-white bg-indigo-600 rounded-md disabled:opacity-50">
        הורד נבחרים ({{ selectedCount }})
      </button>
    </div>

    <tree-view
      :categories="$jewishBooks.categoryTree"
      :custom="custom"
      :selected="selected"
      :busy="job.active"
      :downloadable="true"
      @toggle="toggle"
      @download-category="downloadCategory"
      class="mt-4"
    />
  </div>
</template>

<script>
import { mapState } from 'vuex';
import TreeView from '../components/TreeView';
import { collectPages } from '../helpers/JewishBooks';
import { job, downloadPages, updatePages, updateCategoryTree, updateTemplates } from '../helpers/jobs';

export default {
  name: 'Updates',
  components: { TreeView },
  data() {
    return { job, custom: false, selected: {} };
  },
  computed: {
    ...mapState('Articles', ['articles']),
    ...mapState('App', ['online']),
    selectedCount() {
      return Object.keys(this.selected).length;
    },
  },
  methods: {
    update() {
      updatePages(this.$store, this.$wiki);
    },
    tree() {
      updateCategoryTree(this.$wiki);
    },
    templates() {
      updateTemplates(this.$wiki);
    },
    toggleCustom() {
      this.custom = !this.custom;
      this.selected = {};
    },
    toggle({ item, value }) {
      if (value) this.$set(this.selected, item.pageid, item);
      else this.$delete(this.selected, item.pageid);
    },
    download(items, label) {
      downloadPages(this.$store, this.$wiki, [...collectPages(items).keys()], label);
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
        this.download(this.$jewishBooks.categoryTree, 'מוריד את כל הספרים');
      }
    },
  },
};
</script>
