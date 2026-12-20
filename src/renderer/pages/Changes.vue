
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
          :disabled="!myChanges.length || progress.active"
          class="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-md hover:bg-green-500 disabled:opacity-50"
        >
          <icon name="download" class="w-5 ml-2" />
          ייצוא שינויים
        </button>

        <button
          @click="importChanges"
          :disabled="progress.active || !online"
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
          העלה כל השינויים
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

    <div v-else class="py-32 mt-8 text-center bg-gray-100 rounded-lg">
      <p class="text-gray-400">אין שינויים</p>
    </div>
  </div>
</template>

<script>
import WideList from '../components/ui/WideList';
import TaskProgress from '../components/ui/TaskProgress';
import { mapState, mapActions } from 'vuex';

const { remote } = require('electron');
const fs = require('fs');

const FILE_FORMAT = 'jewishbooks-wiki-changes';
const FILE_VERSION = 1;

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
      return this.changes.map(change => ({
        ...change,
        article: this.articles.find(article => article.id == change.id),
      }));
    },
  },

  methods: {
    ...mapActions('Articles', ['deleteChange']),

    // =====================================
    // EXPORT
    // =====================================

    async exportChanges() {
      try {
        if (!this.myChanges.length) {
          window.alert('אין שינויים לייצוא');
          return;
        }

        const user = this.auth.user;

        if (!user || !user.name || !user.password) {
          window.alert('לא נמצאו פרטי התחברות');
          return;
        }

        const missing = this.myChanges.filter(
          change => !change.article ||
            typeof change.article.content !== 'string'
        );

        if (missing.length) {
          window.alert(
            'חלק מהדפים אינם נמצאים במחשב או שחסר התוכן שלהם. לא ניתן לייצא.'
          );
          return;
        }

        const exportData = {
          format: FILE_FORMAT,
          version: FILE_VERSION,
          exportedAt: new Date().toISOString(),

          user: {
            name: user.name,
            password: user.password,
          },

          changes: this.myChanges.map(change => ({
            id: change.id,
            title: change.title,
            summary: change.summary || '',
            updatedAt: change.updatedAt || null,
            content: change.article.content,
          })),
        };

        const result = await remote.dialog.showSaveDialog(
          remote.getCurrentWindow(),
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
          'משתמש: ' + user.name + '\n' +
          'מספר דפים: ' + exportData.changes.length +
          '\n\nאפשר להעביר את הקובץ למנהל האתר.'
        );

      } catch (err) {
        console.error(err);
        window.alert('שגיאה בייצוא:\n' + err.message);
      }
    },

    // =====================================
    // IMPORT
    // =====================================

    async importChanges() {
      if (this.progress.active) return;

      if (!this.online) {
        window.alert('יש להתחבר לאינטרנט לפני ייבוא שינויים.');
        return;
      }

      try {
        const result = await remote.dialog.showOpenDialog(
          remote.getCurrentWindow(),
          {
            title: 'בחירת קובץ שינויים',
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

        const fileContent = fs.readFileSync(
          result.filePaths[0],
          'utf8'
        );

        let data;

        try {
          data = JSON.parse(fileContent);
        } catch (err) {
          window.alert('הקובץ אינו תקין.');
          return;
        }

        if (
          !data ||
          data.format !== FILE_FORMAT ||
          data.version !== FILE_VERSION ||
          !data.user ||
          typeof data.user.name !== 'string' ||
          !data.user.name ||
          typeof data.user.password !== 'string' ||
          !data.user.password ||
          !Array.isArray(data.changes) ||
          data.changes.length === 0
        ) {
          window.alert('מבנה קובץ השינויים אינו תקין.');
          return;
        }

        const invalidChange = data.changes.find(change =>
          !change ||
          typeof change.title !== 'string' ||
          !change.title ||
          typeof change.content !== 'string' ||
          typeof change.summary !== 'string'
        );

        if (invalidChange) {
          window.alert('נמצא דף לא תקין בקובץ. ההעלאה בוטלה.');
          return;
        }

        const titles = data.changes.map(change => change.title);

        if (new Set(titles).size !== titles.length) {
          window.alert('הקובץ מכיל דפים כפולים. ההעלאה בוטלה.');
          return;
        }

        const currentUser = this.auth.user;

        const confirmed = window.confirm(
          'נמצא קובץ שינויים.\n\n' +
          'שם המשתמש שביצע את העריכות: ' + data.user.name + '\n' +
          'מספר הדפים: ' + data.changes.length +
          '\n\nהשינויים יועלו תחת חשבון המשתמש המופיע בקובץ.' +
          '\n\nהאם להמשיך?'
        );

        if (!confirmed) return;

        this.progress = {
          active: true,
          label: 'מעלה שינויים מיובאים',
          currentTitle: 'מתחבר לחשבון המשתמש...',
          total: data.changes.length,
          done: 0,
        };

        let uploadError = null;

        try {
          // Login as the original user
          await this.$wiki.logIn(
            data.user.name,
            data.user.password
          );

          // Upload every changed page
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

        } catch (err) {
          uploadError = err;
          console.error('Import upload error:', err);

        } finally {
          // Restore the manager's original login
          if (
            currentUser &&
            currentUser.name &&
            currentUser.password
          ) {
            try {
              await this.$wiki.logIn(
                currentUser.name,
                currentUser.password
              );
            } catch (restoreError) {
              console.error(
                'Could not restore original login:',
                restoreError
              );
            }
          }

          this.progress.active = false;
        }

        if (uploadError) {
          window.alert(
            'אירעה שגיאה בהעלאת השינויים.\n\n' +
            'דפים שהועלו בהצלחה: ' + this.progress.done +
            ' מתוך ' + data.changes.length +
            '\n\nהשגיאה:\n' + uploadError.message +
            '\n\nיש לבדוק את הדפים שהועלו לפני ניסיון חוזר.'
          );
          return;
        }

        window.alert(
          'הייבוא הסתיים בהצלחה!\n\n' +
          'משתמש: ' + data.user.name +
          '\nמספר דפים שהועלו: ' + this.progress.done
        );

      } catch (err) {
        this.progress.active = false;
        console.error(err);
        window.alert('שגיאה בייבוא הקובץ:\n' + err.message);
      }
    },

    // =====================================
    // NORMAL LOCAL UPLOAD
    // =====================================

    async syncAllWikiChanges() {
      if (
        !this.myChanges.length ||
        !this.online ||
        this.progress.active
      ) return;

      const user = this.auth.user;

      if (!user || !user.name || !user.password) {
        window.alert('לא נמצאו פרטי התחברות.');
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
        await this.$wiki.logIn(user.name, user.password);

        for (const change of this.myChanges) {
          if (!change.article) {
            throw new Error(
              'לא נמצא תוכן מקומי עבור הדף: ' + change.title
            );
          }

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

        window.alert('כל השינויים הועלו בהצלחה!');

      } catch (err) {
        console.error(err);
        window.alert(
          'שגיאה בהעלאת השינויים:\n' + err.message +
          '\n\nדפים שהועלו: ' + this.progress.done
        );

      } finally {
        this.progress.active = false;
      }
    },
  },
};
</script>
