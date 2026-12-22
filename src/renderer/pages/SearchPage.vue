<template>
  <div>
    <h2 class="text-2xl font-bold text-gray-900">
      <icon name="search" class="inline-block w-6" /> חיפוש
    </h2>
    <p class="text-gray-600">החיפוש פועל על {{ articles.length }} הדפים השמורים במחשב</p>

    <div class="flex mt-4">
      <button
        v-for="mode in modes"
        :key="mode.value"
        @click="s.options.mode = mode.value"
        class="px-4 py-2 ml-2 rounded-t"
        :class="s.options.mode === mode.value ? 'bg-white font-bold' : 'bg-gray-300'"
      >
        {{ mode.label }}
      </button>
    </div>

    <form class="p-4 bg-white rounded shadow" @submit.prevent="start">
      <div class="flex">
        <input v-model="s.query" class="flex-1 ml-2 form-input" :placeholder="placeholder" />
        <button class="px-5 py-2 text-white bg-indigo-600 rounded-md">חפש</button>
        <button v-if="s.running" type="button" @click="stop" class="px-3 mr-2 text-red-600">עצור</button>
      </div>

      <div v-if="recent.length" class="flex flex-wrap items-center mt-2 text-xs text-gray-600">
        חיפושים אחרונים:
        <button v-for="q in recent" :key="q" type="button" class="px-2 mr-2 bg-gray-200 rounded-full" @click="s.query = q; start()">{{ q }}</button>
      </div>

      <div v-if="s.options.mode === 'advanced'" class="mt-4 text-sm">
        <label class="block mb-3">
          סוג החיפוש
          <select v-model="s.options.kind" class="mr-1 form-select">
            <option value="words">מילים</option>
            <option value="acronym">ראשי תיבות</option>
            <option value="finals">סופי תיבות</option>
            <option value="gematria">גימטריה</option>
          </select>
        </label>
        <p v-if="s.options.kind === 'acronym'" class="text-gray-600">כתוב אותיות, ויימצאו מילים רצופות שמתחילות בהן.</p>
        <p v-if="s.options.kind === 'finals'" class="text-gray-600">כתוב אותיות, ויימצאו מילים רצופות שמסתיימות בהן.</p>
        <p v-if="s.options.kind === 'gematria'" class="text-gray-600">כתוב מספר או מילה, ויימצאו מילים או צירופים בעלי אותו ערך.</p>
        <div v-if="s.options.kind === 'words'">
        <p class="mb-2 text-gray-600">
          כל מילה מופרדת ברווח. <b>א|ב</b> = אחת מהן, <b>*</b> = כל רצף אותיות, <b>?</b> = אות אחת.
        </p>
        <div class="flex flex-wrap">
          <label v-for="o in checks" :key="o.key" class="mb-2 ml-5">
            <input type="checkbox" v-model="s.options[o.key]" class="ml-1 form-checkbox" />{{ o.label }}
          </label>
        </div>
        <div class="flex flex-wrap items-center mt-2">
          <label class="mb-2 ml-4">
            מרחק בין המילים
            <select v-model="s.options.distance" class="mr-1 form-select">
              <option v-for="d in distances" :key="d.label" :value="d.value">{{ d.label }}</option>
            </select>
          </label>
          <label class="mb-2 ml-4">
            <input type="checkbox" v-model="s.options.ordered" :disabled="s.options.distance === null" class="ml-1 form-checkbox" />לפי הסדר שכתבתי
          </label>
          <label class="mb-2">
            בלי המילים
            <input v-model="s.options.exclude" class="mr-1 form-input" />
          </label>
        </div>
        </div>
      </div>

      <div class="flex flex-wrap items-center mt-3 text-sm">
        <label class="ml-4">
          רק בספר
          <input v-model="s.options.scope" list="books" class="mr-1 form-input" placeholder="הכל" />
          <datalist id="books">
            <option v-for="book in books" :key="book" :value="book" />
          </datalist>
        </label>
        <label v-if="s.options.mode === 'advanced'" class="ml-4"><input type="checkbox" v-model="s.options.content" class="ml-1 form-checkbox" />בתוכן הדפים</label>
        <label v-if="s.options.mode === 'advanced'" class="ml-4"><input type="checkbox" v-model="s.options.titles" class="ml-1 form-checkbox" />בשמות הדפים</label>
        <label v-if="s.options.mode === 'advanced'"><input type="checkbox" v-model="s.options.talk" class="ml-1 form-checkbox" />גם בדפי שיחה</label>
      </div>
    </form>

    <p v-if="s.running" class="mt-3">מחפש: {{ s.done }} מתוך {{ s.total }} דפים, נמצאו {{ s.results.length }}</p>
    <p v-else-if="s.message" class="mt-3">{{ s.message }}</p>

    <div v-if="s.results.length" class="flex flex-wrap items-center mt-3 text-sm">
      <button class="px-3 py-1 rounded-r" :class="s.wide ? 'bg-gray-300' : 'bg-indigo-600 text-white'" @click="s.wide = false">תוצאה מצומצמת</button>
      <button class="px-3 py-1 ml-4 rounded-l" :class="s.wide ? 'bg-indigo-600 text-white' : 'bg-gray-300'" @click="s.wide = true">תוצאה מורחבת</button>
      <label class="ml-4">
        מיון
        <select v-model="s.sort" class="mr-1 form-select">
          <option value="relevance">לפי התאמה</option>
          <option value="name">לפי שם הדף</option>
        </select>
      </label>
      <button class="text-indigo-700" @click="copyList">{{ copied ? 'הרשימה הועתקה' : 'העתק רשימת מקורות' }}</button>
    </div>

    <div v-for="result in shown" :key="result.id" class="p-3 mt-2 bg-white rounded shadow">
      <div class="flex items-center justify-between">
        <div class="min-w-0">
          <button class="text-lg font-bold text-blue-700" @click="openResult(result)">{{ result.title }}</button>
          <span v-if="result.count" class="mr-2 text-sm text-gray-500">{{ result.count }} מופעים</span>
        </div>
        <button class="flex-shrink-0 px-3 py-1 text-sm text-indigo-700 bg-indigo-100 rounded" @click="openResult(result)">פתח בדף נפרד</button>
      </div>
      <p v-for="(line, i) in result.lines.slice(0, s.wide ? 5 : 2)" :key="i" class="text-gray-800 truncate">
        <span v-for="(word, j) in line" :key="j"><mark v-if="word.hit">{{ word.text }}</mark><template v-else>{{ word.text }}</template>{{ ' ' }}</span>
      </p>
    </div>
    <button v-if="s.results.length > limit" @click="limit += 50" class="mt-3 text-blue-700">הצג עוד</button>
  </div>
</template>

<script>
import { clipboard } from 'electron';
import { search, startSearch, stopSearch, history } from '../helpers/searchJob';
import { articleRoute } from '../helpers/talk';
import { compareTitles } from '../helpers/books';
import { openTab } from '../helpers/tabs';

export default {
  name: 'SearchPage',
  data() {
    return {
      s: search,
      limit: 50,
      recent: history(),
      copied: false,
      modes: [
        { value: 'simple', label: 'חיפוש פשוט' },
        { value: 'advanced', label: 'חיפוש מתקדם' },
      ],
      checks: [
        { key: 'prefixes', label: 'קידומות (ו, ה, ב, ל, מ, ש...)' },
        { key: 'inflections', label: 'הטיות (יחיד ורבים, כינויים)' },
        { key: 'spelling', label: 'כתיב מלא וחסר' },
        { key: 'similar', label: 'מילים דומות (הבדל של אות)' },
        { key: 'partial', label: 'גם חלק ממילה' },
      ],
      distances: [
        { value: null, label: 'בכל הדף' },
        { value: 0, label: 'צמודות' },
        { value: 2, label: 'עד 2 מילים' },
        { value: 5, label: 'עד 5 מילים' },
        { value: 10, label: 'עד 10 מילים' },
        { value: 30, label: 'עד 30 מילים' },
      ],
    };
  },
  computed: {
    articles() {
      return this.$store.state.Articles.articles;
    },
    books() {
      return [...new Set(this.articles.map(a => (a.title || '').split('/')[0]))].filter(Boolean).slice(0, 500);
    },
    sorted() {
      if (this.s.sort !== 'name') return this.s.results;
      return this.s.results.slice().sort((a, b) => compareTitles(a.title, b.title));
    },
    shown() {
      return this.sorted.slice(0, this.limit);
    },
    placeholder() {
      if (this.s.options.mode === 'simple') return 'כתוב מילה או משפט';
      const map = { acronym: 'האותיות, למשל: אבג', finals: 'האותיות', gematria: 'מספר או מילה' };
      return map[this.s.options.kind] || 'המילים לחיפוש, מופרדות ברווח';
    },
  },
  methods: {
    start() {
      this.limit = 50;
      this.copied = false;
      startSearch(this.articles);
      this.recent = history();
    },
    stop() {
      stopSearch();
    },
    openResult(result) {
      const { route } = this.$router.resolve({
        path: articleRoute(result.title, result.id),
        query: { hl: this.s.highlight },
      });
      openTab(route.fullPath);
    },
    copyList() {
      clipboard.writeText(this.sorted.map(r => r.title).join('\r\n'));
      this.copied = true;
    },
  },
};
</script>
