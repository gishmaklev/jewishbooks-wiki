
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

    <!-- Conflict dialog -->
    <div
      v-if="conflictDialog.active"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-60"
    >
      <div class="w-full max-w-5xl max-h-screen overflow-y-auto bg-white rounded-lg shadow-xl p-6">
        <h2 class="text-xl font-bold text-gray-900">
          הדף השתנה באתר
        </h2>

        <p class="mt-2 text-gray-700">
          הדף <strong>{{ conflictDialog.title }}</strong>
          השתנה באתר מאז שהתחלת לערוך אותו, או שלא נשמר בקובץ תוכן מקורי להשוואה.
        </p>

        <div
          v-if="conflictDialog.reason"
          class="p-3 mt-4 text-sm text-yellow-900 bg-yellow-100 rounded"
        >
          {{ conflictDialog.reason }}
        </div>

        <div class="grid grid-cols-1 gap-4 mt-5 md:grid-cols-2">
          <div>
            <h3 class="mb-2 font-bold text-gray-800">
              התוכן העדכני באתר
            </h3>

            <p class="mb-2 text-sm text-gray-600">
              כאן תוכל לערוך את הגרסה העדכנית ולשלב בה את השינויים שלך.
            </p>

            <textarea
              v-model="conflictDialog.editedContent"
              class="w-full p-3 font-mono text-sm border border-gray-300 rounded"
              rows="18"
              dir="auto"
            ></textarea>
          </div>

          <div>
            <h3 class="mb-2 font-bold text-gray-800">
              התוכן שלך
            </h3>

            <p class="mb-2 text-sm text-gray-600">
              זהו התוכן שהמשתמש ערך. אפשר להעתיק ממנו קטעים ולשלב אותם בתוכן שמימין.
            </p>

            <pre
              class="w-full p-3 overflow-auto text-sm border border-gray-300 rounded bg-gray-50"
              style="height: 440px; white-space: pre-wrap; direction: auto;"
            >{{ conflictDialog.importedContent }}</pre>
          </div>
        </div>

        <div class="flex flex-wrap justify-end gap-2 mt-5">
          <button
            @click="resolveConflict('skip')"
            class="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-200 rounded hover:bg-gray-300"
          >
            דלג על הדף
          </button>

          <button
            @click="resolveConflict('overwrite')"
            class="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded hover:bg-red-500"
          >
            דרוס והעלה את התוכן מהקובץ
          </button>

          <button
            @click="resolveConflict('edit')"
            class="px-4 py-2 text-sm font-medium text-white bg-green-600 rounded hover:bg-green-500"
          >
            העלה את התוכן שערכתי כאן
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import contentStore from '../helpers/contentStore';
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

      conflictDialog: {
        active: false,
        title: '',
        reason: '',
        importedContent: '',
        editedContent: '',
        resolve: null,
      },
    };
  },

  computed: {
    ...mapState('App', ['auth', 'online']),
    ...mapState('Articles', ['articles', 'changes']),

    myChanges() {
      return this.changes.map(change => {
        const article = this.articles.find(a => a.id == change.id);
        return {
          ...change,
          article: article && { ...article, content: contentStore.read(article.id) },
        };
      });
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

            // התוכן המקורי שממנו התחילה העריכה.
            // הוא נדרש כדי לזהות התנגשויות מול האתר.
            baseContent:
              typeof change.baseContent === 'string'
                ? change.baseContent
                : null,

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

        const missingBase = exportData.changes.filter(
          change => typeof change.baseContent !== 'string'
        ).length;

        let message =
          'קובץ השינויים נוצר בהצלחה!\n\n' +
          'משתמש: ' + user.name + '\n' +
          'מספר דפים: ' + exportData.changes.length;

        if (missingBase) {
          message +=
            '\n\nשים לב: ל-' + missingBase +
            ' דפים אין תוכן מקורי להשוואה. בעת הייבוא תידרש החלטה ידנית לגביהם.';
        }

        message += '\n\nאפשר להעביר את הקובץ למנהל האתר.';

        window.alert(message);

      } catch (err) {
        console.error(err);
        window.alert('שגיאה בייצוא:\n' + err.message);
      }
    },

    // =====================================
    // CONFLICT DIALOG
    // =====================================

    askConflict(change, currentContent, reason) {
      return new Promise(resolve => {
        this.conflictDialog = {
          active: true,
          title: change.title,
          reason: reason || '',
          importedContent: change.content,
          editedContent:
            typeof currentContent === 'string'
              ? currentContent
              : '',
          resolve,
        };
      });
    },

    resolveConflict(decision) {
      const resolver = this.conflictDialog.resolve;

      const result = {
        decision,
        content: this.conflictDialog.editedContent,
      };

      this.conflictDialog.active = false;
      this.conflictDialog.resolve = null;

      if (resolver) {
        resolver(result);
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

        const confirmed = window.confirm(
          'נמצא קובץ שינויים.\n\n' +
          'שם המשתמש שביצע את העריכות: ' + data.user.name + '\n' +
          'מספר הדפים: ' + data.changes.length +
          '\n\nהשינויים יועלו תחת חשבון המשתמש המופיע בקובץ.' +
          '\n\nלפני העלאת כל דף תיבדק הגרסה העדכנית באתר.' +
          '\n\nהאם להמשיך?'
        );

        if (!confirmed) return;

        this.progress = {
          active: true,
          label: 'בודק ומעלה שינויים מיובאים',
          currentTitle: 'מתחבר לחשבון המשתמש...',
          total: data.changes.length,
          done: 0,
        };

        let uploaded = 0;
        let skipped = 0;
        let uploadError = null;

        try {
          // חיבור נפרד לחשבון המשתמש שבקובץ.
          // החיבור הרגיל של המנהל אינו משתנה.
          const importSession = await this.$wiki.createSession(
            data.user.name,
            data.user.password
          );

          if (
            !this.$wiki ||
            typeof this.$wiki.getArticle !== 'function'
          ) {
            throw new Error(
              'לא נמצאה אפשרות לקרוא את הגרסה העדכנית של הדפים מהאתר.'
            );
          }

          for (const change of data.changes) {
            this.progress.currentTitle = change.title;

            // קריאת התוכן העדכני מהאתר.
            let currentContent = await this.$wiki.getArticle(
              change.title
            );

            // דף חדש (למשל דף שיחה) שעדיין אינו קיים באתר
            if (currentContent === undefined && change.baseContent === '') {
              currentContent = '';
            }

            if (typeof currentContent !== 'string') {
              throw new Error(
                'לא ניתן לקרוא את תוכן הדף מהאתר: ' + change.title
              );
            }

            let contentToUpload = change.content;
            let shouldUpload = true;

            const hasBaseContent =
              typeof change.baseContent === 'string';

            const hasConflict =
              !hasBaseContent ||
              currentContent !== change.baseContent;

            if (hasConflict) {
              let reason;

              if (!hasBaseContent) {
                reason =
                  'בקובץ הזה לא נשמר התוכן המקורי של הדף. ' +
                  'לכן אי אפשר לדעת אם הדף השתנה באתר מאז תחילת העריכה. ' +
                  'בחר כיצד להמשיך.';
              } else {
                reason =
                  'התוכן באתר שונה מהתוכן המקורי שממנו התחילה העריכה. ' +
                  'כדי למנוע מחיקת שינויים של אחרים, ההעלאה נעצרה עד לבחירתך.';
              }

              const decision = await this.askConflict(
                change,
                currentContent,
                reason
              );

              if (decision.decision === 'skip') {
                shouldUpload = false;
                skipped++;
              } else if (decision.decision === 'overwrite') {
                contentToUpload = change.content;
              } else if (decision.decision === 'edit') {
                contentToUpload = decision.content;
              } else {
                shouldUpload = false;
                skipped++;
              }
            }

            if (shouldUpload) {
              await importSession.edit(
                change.title,
                contentToUpload,
                change.summary,
                false
              );

              uploaded++;
            }

            this.progress.done++;
          }

        } catch (err) {
          uploadError = err;
          console.error('Import upload error:', err);

        } finally {
          this.progress.active = false;
        }

        if (uploadError) {
          window.alert(
            'אירעה שגיאה בתהליך הייבוא.\n\n' +
            'דפים שהועלו בהצלחה: ' + uploaded +
            '\nדפים שדולגו: ' + skipped +
            '\nדפים שעובדו: ' + this.progress.done +
            ' מתוך ' + data.changes.length +
            '\n\nהשגיאה:\n' + uploadError.message +
            '\n\nיש לבדוק את הדפים שהועלו לפני ניסיון חוזר.'
          );
          return;
        }

        window.alert(
          'תהליך הייבוא הסתיים.\n\n' +
          'משתמש: ' + data.user.name +
          '\nדפים שהועלו: ' + uploaded +
          '\nדפים שדולגו: ' + skipped +
          '\nסה"כ דפים: ' + data.changes.length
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

          let content = change.article.content;

          if (await this.$wiki.hasConflict(change.title, change.baseContent)) {
            const current = await this.$wiki.getArticlesByTitles([change.title]);
            const decision = await this.askConflict(
              { title: change.title, content },
              current.length ? current[0].content : '',
              'הדף השתנה באתר מאז תחילת העריכה. שלב את השינויים או דלג.'
            );
            if (decision.decision === 'skip') {
              this.progress.done++;
              continue;
            }
            if (decision.decision === 'edit') content = decision.content;
          }

          const result = await this.$wiki.edit(change.title, content, change.summary, false);

          const newId =
            String(change.id).startsWith('new:') && result && result.pageid;
          this.$store.commit('Articles/UPDATE_ARTICLE', { id: change.id, content });
          if (newId) {
            this.$store.commit('Articles/REPLACE_ID', { oldId: change.id, newId });
          }

          await this.deleteChange({
            id: change.id,
            force: true,
          });

          this.progress.done++;
        }

        window.alert('ההעלאה הסתיימה.');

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
