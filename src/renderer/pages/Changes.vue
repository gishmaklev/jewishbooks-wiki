
<template>
  <div>
    <div class="md:flex md:items-center md:justify-between">
      <div class="flex-1 min-w-0">
        <h2 class="text-2xl font-bold leading-7 text-gray-900 sm:text-3xl sm:leading-9 sm:truncate">
          <icon name="collection" class="inline-block w-6" />
          העריכות שלי
        </h2>
        <p class="text-gray-600">
          רשימת העריכות שלי שעדיין לא הועלו לאתר
        </p>
      </div>

      <div class="flex flex-wrap mt-4 mr-4 gap-2">
        <button
          @click="exportChanges"
          :disabled="!myChanges.length"
          class="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-md hover:bg-green-500 disabled:opacity-50"
        >
          <icon name="download" class="w-5 ml-2" />
          ייצוא שינויים
        </button>

        <button
          @click="importChanges"
          :disabled="progress.active"
          class="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-500 disabled:opacity-50"
        >
          <icon name="upload" class="w-5 ml-2" />
          ייבוא שינויים
        </button>

        <button
          @click="syncAllWikiChanges"
          :disabled="!online || !myChanges.length || progress.active"
          class="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-500 disabled:opacity-50"
        >
          <icon name="upload-cloud" class="w-5 ml-2" />
          העלה את השינויים שלי
        </button>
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

    <wide-list
      v-if="myChanges.length"
      class="mt-8"
      :items="myChanges"
      @delete="deleteChange"
    />

    <div
      v-else
      class="py-32 mt-8 text-center bg-gray-100 rounded-lg"
    >
      <p class="text-gray-400">אין שינויים</p>
    </div>
  </div>
</template>

<script>
import WideList from '../components/ui/WideList';
import TaskProgress from '../components/ui/TaskProgress';
import { mapState, mapActions } from 'vuex';

const fs = require('fs');
const electron = require('electron').remote;

const EXPORT_FORMAT = 'jewishbooks-wiki-changes';
const EXPORT_VERSION = 1;

export default {
  name: 'Changes',

  components: {
    WideList,
    TaskProgress,
  },

  data() {
    return {
      progress: {
        active: false,
        label: 'מעלה',
        currentTitle: '',
        total: 0,
        done: 0,
      },
    };
  },

  computed: {
    ...mapState('App', ['auth', 'online']),
    ...mapState('Articles', ['articles', 'changes']),

    myChanges() {
      return this.changes.map(c => ({
        ...c,
        article: this.articles.find(a => a.id == c.id),
      }));
    },
  },

  methods: {
    ...mapActions('Articles', ['deleteChange']),

    // ==========================================
    // EXPORT CHANGES
    // ==========================================

    async exportChanges() {
      try {
        if (!this.myChanges.length) {
          window.alert('אין שינויים לייצוא');
          return;
        }

        if (!this.auth.user || !this.auth.user.name || !this.auth.user.password) {
          window.alert('לא נמצאו פרטי התחברות');
          return;
        }

        const missingArticles = this.myChanges.filter(
          change => !change.article
        );

        if (missingArticles.length) {
          window.alert('חלק מהדפים אינם נמצאים במחשב. לא ניתן לייצא את כל השינויים.');
          return;
        }

        const exportData = {
          format: EXPORT_FORMAT,
          version: EXPORT_VERSION,
          exportedAt: new Date().toISOString(),

          user: {
            name: this.auth.user.name,
            password: this.auth.user.password,
          },

          changes: this.myChanges.map(change => ({
            id: change.id,
            title: change.title,
            summary: change.summary,
            updatedAt: change.updatedAt,
            content: change.article.content,
          })),
        };

        const result = await electron.dialog.showSaveDialog(
          electron.getCurrentWindow(),
          {
            title: 'ייצוא שינויים',
            defaultPath: 'jewishbooks-changes.json',
            filters: [
              {
                name: 'קובץ שינויים',
                extensions: ['json'],
              },
            ],
          }
        );

        if (result.canceled || !result.filePath) return;

        fs.writeFileSync(
          result.filePath,
          JSON.stringify(exportData, null, 2),
          'utf8'
        );

        window.alert(
          'קובץ השינויים נוצר בהצלחה!\n\n' +
          'מספר הדפים שיוצאו: ' + exportData.changes.length +
          '\n\nניתן להעביר את הקובץ למנהל האתר.'
        );

      } catch (err) {
        console.error(err);
        window.alert('שגיאה בייצוא השינויים:\n' + err.message);
      }
    },

    // ==========================================
    // IMPORT CHANGES
    // ==========================================

    async importChanges() {
      if (this.progress.active) return;

      try {
        const result = await electron.dialog.showOpenDialog(
          electron.getCurrentWindow(),
          {
            title: 'ייבוא קובץ שינויים',
            properties: ['openFile'],
            filters: [
              {
                name: 'קובץ שינויים',
                extensions: ['json'],
              },
            ],
          }
        );

        if (result.canceled || !result.filePaths.length) return;

        const filePath = result.filePaths[0];

        const fileContent = fs.readFileSync(filePath, 'utf8');

        let data;

        try {
          data = JSON.parse(fileContent);
        } catch (err) {
          window.alert('הקובץ אינו קובץ JSON תקין');
          return;
        }

        // Validate file structure

        if (
          !data ||
          data.format !== EXPORT_FORMAT ||
          data.version !== EXPORT_VERSION ||
          !data.user ||
          typeof data.user.name !== 'string' ||
          typeof data.user.password !== 'string' ||
          !Array.isArray(data.changes) ||
          !data.changes.length
        ) {
          window.alert('קובץ השינויים אינו תקין או שאינו נתמך');
          return;
        }

        const invalidChange = data.changes.find(change =>
          !change ||
          typeof change.title !== 'string' ||
          typeof change.content !== 'string' ||
          typeof change.summary !== 'string'
        );

        if (invalidChange) {
          window.alert('הקובץ מכיל שינוי שאינו תקין. ההעלאה בוטלה.');
          return;
        }

        const approved = window.confirm(
          'נמצא קובץ שינויים.\n\n' +
          'שם המשתמש: ' + data.user.name + '\n' +
          'מספר דפים: ' + data.changes.length + '\n\n' +
          'השינויים יועלו לאתר תחת החשבון של משתמש זה.\n\n' +
          'האם להמשיך?'
        );

        if (!approved) return;

        // Login using the credentials stored in the imported file

        this.progress = {
          active: true,
          label: 'מעלה שינויים',
          currentTitle: 'מתחבר לחשבון...',
          total: data.changes.length,
          done: 0,
        };

        try {
          await this.$wiki.logIn(
            data.user.name,
            data.user.password
          );

          for (const change of data.changes) {
            this.progress.currentTitle = change.title;

            await this.$wiki.edit(
              change.title,
              change.content,
              change.summary,
              false
            );

            this.progress.done++;
          }

          this.progress.active = false;

          window.alert(
            'הייבוא הסתיים בהצלחה!\n\n' +
            'שם המשתמש: ' + data.user.name + '\n' +
            'מספר דפים שהועלו: ' + data.changes.length
          );

        } catch (err) {
          console.error(err);

          this.progress.active = false;

          window.alert(
            'אירעה שגיאה במהלך העלאת השינויים.\n\n' +
            'דפים שהועלו בהצלחה: ' + this.progress.done + '\n' +
            'מתוך: ' + data.changes.length + '\n\n' +
            'השגיאה:\n' + err.message +
            '\n\nקובץ המקור לא נמחק. יש לבדוק אילו דפים כבר הועלו לפני ניסיון חוזר.'
          );
        }

      } catch (err) {
        console.error(err);
        this.progress.active = false;

        window.alert('שגיאה בייבוא הקובץ:\n' + err.message);
      }
    },

    // ==========================================
    // NORMAL UPLOAD OF LOCAL CHANGES
    // ==========================================

    async syncAllWikiChanges() {
      if (!this.myChanges.length || !this.online || this.progress.active) {
        return;
      }

      this.progress = {
        active: true,
        label: 'מעלה',
        currentTitle: 'מתחבר...',
        total: this.myChanges.length,
        done: 0,
      };

      try {
        await this.$wiki.logIn(
          this.auth.user.name,
          this.auth.user.password
        );

        for (const change of this.myChanges) {
          this.progress.currentTitle = change.title;

          await this.$wiki.edit(
            change.title,
            change.article.content,
            change.summary,
            false
          );

          await this.deleteChange({
            id: change.id,
            force: true,
          });

          this.progress.done++;
        }

        this.progress.active = false;

        window.alert('כל השינויים הועלו בהצלחה!');

      } catch (err) {
        console.error(err);

        this.progress.active = false;

        window.alert(
          'שגיאה בהעלאת השינויים:\n' + err.message
        );
      }
    },
  },
};
</script>
