<template>
  <div>
    <h2 class="text-2xl font-bold text-gray-900">
      <icon name="bell" class="inline-block w-6" /> שינויים אחרונים
    </h2>
    <p class="text-gray-600">השינויים שהתקבלו בעדכונים מהאתר</p>

    <div class="flex mt-3">
      <button class="px-4 py-2 rounded-r" :class="mine ? 'bg-gray-300' : 'bg-indigo-600 text-white'" @click="mine = false">כל העורכים</button>
      <button class="px-4 py-2 rounded-l" :class="mine ? 'bg-indigo-600 text-white' : 'bg-gray-300'" @click="showMine">דפים שערכתי</button>
    </div>
    <p v-if="mine" class="mt-2 text-sm text-gray-600">{{ notice }}</p>

    <div class="flex items-center justify-between mt-3">
      <label><input type="checkbox" v-model="hideBots" class="ml-2 form-checkbox" />הסתר עריכות בוטים</label>
      <button v-if="(history || []).length" @click="clear" class="text-sm text-red-600">נקה רשימה</button>
    </div>

    <div v-if="!days.length" class="py-32 mt-6 text-center text-gray-500 bg-gray-100 rounded-lg">אין שינויים להצגה</div>

    <div v-for="day in days" :key="day.date" class="mt-6">
      <h3 class="mb-2 font-bold text-gray-800">{{ day.date }}</h3>
      <div v-for="item in day.items" :key="item.key" class="mb-2 bg-white rounded shadow">
        <div class="flex items-center justify-between p-3">
          <div>
            <router-link :to="route(item)" class="font-bold text-blue-700">{{ item.title }}</router-link>
            <span class="mr-2 text-sm" :class="size(item) >= 0 ? 'text-green-600' : 'text-red-600'" dir="ltr">
              ({{ size(item) >= 0 ? '+' : '' }}{{ size(item) }} תווים)
            </span>
            <div v-if="editor(item)" class="text-sm text-gray-700">
              עודכן על ידי
              <button class="font-bold text-blue-700" @click="userTalk(editor(item), $event)">{{ editor(item) }}</button>
            </div>
          </div>
          <button @click="toggle(item.key)" class="px-3 py-1 text-sm text-indigo-700 bg-indigo-100 rounded">
            {{ open === item.key ? 'סגור' : 'השוואה' }}
          </button>
        </div>
        <ul class="px-3 pb-2 text-sm text-gray-600">
          <li v-for="(edit, i) in item.edits" :key="i">
            {{ time(edit.timestamp) }} ·
            <button class="font-bold text-blue-700" @click="userTalk(edit.user, $event)">{{ edit.user }}</button>
            (<button class="text-blue-700" @click="userTalk(edit.user, $event)">שיחה</button>)
            <span v-if="edit.isNew" class="font-bold">· חדש</span>
            <span v-if="edit.bot">· בוט</span>
            <span dir="ltr">({{ edit.diff > 0 ? '+' : '' }}{{ edit.diff }})</span>
            <span v-if="edit.comment">· {{ edit.comment }}</span>
          </li>
          <li v-if="!item.edits.length && item.lastUser">
            עורך אחרון:
            <button class="font-bold text-blue-700" @click="userTalk(item.lastUser, $event)">{{ item.lastUser }}</button>
            (<button class="text-blue-700" @click="userTalk(item.lastUser, $event)">שיחה</button>)
          </li>
        </ul>
        <table v-if="open === item.key" class="w-full text-sm border-t table-fixed">
          <tr><th class="p-1">לפני העדכון</th><th class="p-1">אחרי העדכון</th></tr>
          <tr v-for="(row, i) in rows" :key="i">
            <td v-if="row.gap" colspan="2" class="text-center text-gray-400">⋯</td>
            <template v-else>
              <td class="p-1 align-top border" :class="{ 'bg-yellow-100': row.changed && row.left }">
                <span v-for="(p, j) in row.left || []" :key="j" :class="{ 'bg-yellow-400': p.type === 'del' }">{{ p.value }}</span>
              </td>
              <td class="p-1 align-top border" :class="{ 'bg-blue-100': row.changed && row.right }">
                <span v-for="(p, j) in row.right || []" :key="j" :class="{ 'bg-blue-300': p.type === 'add' }">{{ p.value }}</span>
              </td>
            </template>
          </tr>
        </table>
      </div>
    </div>
  </div>
</template>

<script>
import { mapState } from 'vuex';
import openPage from '../helpers/openPage';
import contentStore from '../helpers/contentStore';
import diffRows from '../helpers/diff';
import { articleRoute } from '../helpers/talk';
import { refreshMyPages } from '../helpers/jobs';

export default {
  name: 'RecentChanges',
  data() {
    return { open: null, hideBots: true, mine: false, notice: '' };
  },
  computed: {
    ...mapState('Articles', ['history', 'myPages']),
    ...mapState('App', ['online']),
    visible() {
      const own = new Set(this.myPages || []);
      return (this.history || []).filter(
        item =>
          (!this.mine || own.has(item.title)) &&
          (!this.hideBots || !item.edits.length || item.edits.some(e => !e.bot))
      );
    },
    days() {
      const groups = [];
      this.visible.forEach(item => {
        const last = item.edits.length ? item.edits[0].timestamp : item.syncedAt;
        const date = new Date(last).toLocaleDateString('he-IL');
        let group = groups.find(g => g.date === date);
        if (!group) {
          group = { date, time: new Date(last).getTime(), items: [] };
          groups.push(group);
        }
        group.items.push(item);
      });
      return groups.sort((a, b) => b.time - a.time);
    },
    rows() {
      const item = (this.history || []).find(h => h.key === this.open);
      if (!item) return [];
      const saved = contentStore.read('history:' + item.key);
      if (!saved) return [];
      const { oldContent, newContent } = JSON.parse(saved);
      return diffRows(oldContent, newContent, Infinity); // כל הדף
    },
  },
  methods: {
    editor(item) {
      const names = [...new Set(item.edits.map(e => e.user).filter(Boolean))];
      return names.length ? names[0] : item.lastUser;
    },
    async showMine() {
      this.mine = true;
      if (!this.online) {
        this.notice = 'אין חיבור - מוצג לפי הרשימה שנשמרה.';
        return;
      }
      this.notice = 'בודק אילו דפים ערכת...';
      try {
        await refreshMyPages(this.$store, this.$wiki);
        this.notice = `ערכת באתר ${(this.myPages || []).length} דפים. מוצגים השינויים בהם מתוך הדפים השמורים במחשב.`;
      } catch (err) {
        console.error(err);
        this.notice = 'לא ניתן היה לקבל את רשימת העריכות שלך.';
      }
    },
    route(item) {
      return articleRoute(item.title, item.id);
    },
    size(item) {
      return item.size || 0;
    },
    time(timestamp) {
      return new Date(timestamp).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
    },
    userTalk(user, event) {
      openPage(this, 'שיחת משתמש:' + user, event.ctrlKey);
    },
    toggle(key) {
      this.open = this.open === key ? null : key;
    },
    clear() {
      if (window.confirm('לנקות את רשימת השינויים?')) this.$store.commit('Articles/CLEAR_HISTORY');
    },
  },
};
</script>
