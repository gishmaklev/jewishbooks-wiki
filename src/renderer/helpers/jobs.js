// הורדות ועדכונים שרצים ברקע, גם כשעוברים בין דפים
import Vue from 'vue';
import contentStore from './contentStore';
import { isTalk, subjectTitle } from './talk';
import JewishBooks from './JewishBooks';
import { downloadTemplates, hasAll } from './templates';

const BATCH = 50;
const PARALLEL = 4;

export const job = Vue.observable({
  active: false,
  cancelled: false,
  label: '',
  done: 0,
  total: 0,
  message: '',
});

async function retry(fn, attempts = 3) {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (err) {
      if (i === attempts) throw err;
      await new Promise(resolve => setTimeout(resolve, 1500 * i));
    }
  }
}

// כמה קבוצות במקביל
async function inBatches(ids, handle) {
  let next = 0;
  let failed = 0;
  const worker = async () => {
    while (next < ids.length && !job.cancelled) {
      const batch = ids.slice(next, next + BATCH);
      next += BATCH;
      try {
        await retry(() => handle(batch));
      } catch (err) {
        console.error(err);
        failed += batch.length;
      }
      job.done += batch.length;
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  return failed;
}

async function run(label, work) {
  if (job.active) {
    window.alert('כבר רצה הורדה ברקע. אפשר להמתין או לעצור אותה.');
    return;
  }
  Object.assign(job, { active: true, cancelled: false, label, done: 0, total: 0, message: '' });
  try {
    job.message = await work();
  } catch (err) {
    console.error(err);
    job.message = 'הפעולה נכשלה: ' + err.message;
  }
  job.active = false;
}

async function fetchMissing(store, wiki, ids) {
  const saved = new Set(store.state.Articles.articles.map(a => String(a.id)));
  const missing = [...new Set(ids.map(String))].filter(id => !saved.has(id));
  job.total = missing.length;
  job.done = 0;

  let added = 0;
  const failed = await inBatches(missing, async batch => {
    const pages = await wiki.getArticles(batch);
    store.commit('Articles/ADD_ARTICLES', pages);
    await store.dispatch('Articles/downloadTalkPages', { wiki, titles: pages.map(p => p.title) });
    added += pages.length;
  });
  return { added, failed, skipped: ids.length - missing.length };
}

const summary = ({ added, failed, skipped }) =>
  (job.cancelled ? 'ההורדה נעצרה. ' : 'ההורדה הסתיימה. ') +
  `הורדו ${added} דפים.` +
  (skipped ? ` ${skipped} כבר היו שמורים.` : '') +
  (failed ? ` ${failed} נכשלו - לחיצה נוספת תנסה אותם שוב.` : '');

const progress = (done, total) => Object.assign(job, { done, total });

async function templatesStep(wiki, always) {
  if (job.cancelled || (!always && hasAll())) return 0;
  job.label = 'מוריד תבניות';
  return downloadTemplates(wiki, progress);
}

export function downloadPages(store, wiki, ids, label = 'מוריד דפים') {
  return run(label, async () => {
    await templatesStep(wiki, false);
    job.label = label;
    return summary(await fetchMissing(store, wiki, ids));
  });
}

export function updateTemplates(wiki) {
  return run('מוריד תבניות', async () => `עודכנו ${await templatesStep(wiki, true)} תבניות.`);
}

const ROOT_CATEGORY = 'קטגוריה:עץ קטגוריות ראשי';

export function updateCategoryTree(wiki) {
  return run('מעדכן את עץ הקטגוריות', async () => {
    const members = new Map();
    const queue = [ROOT_CATEGORY];
    const queued = new Set(queue);
    let next = 0;

    // שלב א: איסוף כל הקטגוריות, כמה במקביל
    while (next < queue.length && !job.cancelled) {
      const batch = queue.slice(next, next + 6);
      next += batch.length;
      await Promise.all(
        batch.map(async title => {
          const list = await retry(() => wiki.getSubcategories(title));
          members.set(title, list || []);
          (list || []).forEach(item => {
            if (item.type === 'subcat' && !queued.has(item.title)) {
              queued.add(item.title);
              queue.push(item.title);
            }
          });
        })
      );
      progress(next, queue.length);
    }
    if (job.cancelled) return 'עדכון העץ נעצר. העץ הקודם נשאר.';

    // שלב ב: הרכבת העץ, תוך עצירה בקטגוריות מעגליות
    const assemble = (title, parents) =>
      (members.get(title) || []).map(item => {
        if (item.type !== 'subcat') return { ...item };
        const loop = parents.has(item.title);
        return { ...item, subcats: loop ? [] : assemble(item.title, new Set(parents).add(item.title)) };
      });
    const tree = assemble(ROOT_CATEGORY, new Set([ROOT_CATEGORY]));
    if (!tree.length) throw new Error('התקבל עץ ריק, העץ הקודם נשאר.');

    JewishBooks.setTree(tree);
    return `עץ הקטגוריות עודכן: ${JewishBooks.pages.length} דפים.`;
  });
}

export function downloadBeitMidrash(store, wiki) {
  return run('מוריד את בית המדרש', async () => {
    const pages = await store.dispatch('Articles/listBeitMidrash', wiki);
    if (!pages.length) return 'לא נמצאו דפים בקטגוריית בית מדרש.';
    const result = await fetchMissing(store, wiki, pages.map(p => p.id));
    await store.dispatch('Articles/downloadTalkPages', { wiki, titles: pages.map(p => p.title) });
    return summary(result);
  });
}

// רשימת הדפים שהמשתמש המחובר ערך
export async function refreshMyPages(store, wiki) {
  const { user } = store.state.App.auth;
  if (!user || !user.name) return;
  const titles = await wiki.getUserPages(user.name.split('@')[0]);
  store.commit('Articles/SET_MY_PAGES', titles);
}

export function updatePages(store, wiki) {
  return run('מעדכן שינויים מהאתר', async () => {
    const state = () => store.state.Articles;
    const since = state().lastSuccessfulSyncAt;
    const stamp = date => date.toISOString().replace(/\.\d{3}Z$/, 'Z');
    const now = stamp(new Date());

    await templatesStep(wiki, true);
    job.label = 'מעדכן שינויים מהאתר';
    progress(0, 0);

    const changes = since ? await wiki.getRecentChanges(stamp(new Date(since)), now) : [];
    const edits = new Map();
    changes.forEach(c => {
      const id = String(c.pageid);
      if (!edits.has(id)) edits.set(id, []);
      edits.get(id).unshift({
        user: c.user,
        timestamp: c.timestamp,
        comment: c.comment,
        diff: c.newlen - c.oldlen,
        bot: c.bot !== undefined,
        isNew: c.new !== undefined,
      });
    });

    const local = new Map(state().articles.map(a => [String(a.id), a]));
    const titles = new Set(state().articles.map(a => a.title));
    const skipTalk = store.state.Settings.skipTalk;
    const newTalk = changes
      .filter(c => !skipTalk && c.title && isTalk(c.title) && titles.has(subjectTitle(c.title)))
      .map(c => String(c.pageid));
    const ids = since ? [...edits.keys()].filter(id => local.has(id)) : [...local.keys()];
    const wanted = [...new Set(ids.concat(newTalk))].filter(id => /^\d+$/.test(id));

    job.total = wanted.length;
    const changedLocally = new Set(state().changes.map(c => String(c.id)));
    let updated = 0;
    let added = 0;
    let protectedPages = 0;

    const failed = await inBatches(wanted, async batch => {
      const entries = [];
      const fresh = [];
      for (const page of await wiki.getArticles(batch)) {
        const id = String(page.id);
        const article = local.get(id);
        let oldContent = '';

        if (article) {
          if (changedLocally.has(id)) {
            protectedPages++;
            continue;
          }
          oldContent = contentStore.read(article.id) || '';
          if (oldContent === page.content && article.title) continue;
          store.commit('Articles/UPDATE_ARTICLE', {
            id: article.id,
            title: page.title,
            content: page.content,
            updatedAt: now,
          });
          if (oldContent === page.content) continue;
          updated++;
        } else {
          fresh.push(page);
          added++;
        }

        entries.push({
          key: id + '@' + now,
          id: page.id,
          title: page.title,
          syncedAt: now,
          oldContent,
          newContent: page.content,
          lastUser: page.user,
          lastTime: page.timestamp,
          edits: edits.get(id) || [],
        });
      }
      if (fresh.length) store.commit('Articles/ADD_ARTICLES', fresh);
      if (entries.length) store.commit('Articles/ADD_HISTORY', entries);
    });

    if (!state().talkBackfillDone && !skipTalk && !job.cancelled) {
      job.label = 'מוריד דפי שיחה';
      // דפים שנשמרו בגרסאות קודמות בלי שם
      const unnamed = state().articles.filter(a => !a.title && /^\d+$/.test(String(a.id)));
      await inBatches(unnamed.map(a => a.id), async batch => {
        for (const page of await wiki.getArticles(batch)) {
          const old = unnamed.find(a => String(a.id) === String(page.id));
          store.commit('Articles/UPDATE_ARTICLE', { id: old.id, title: page.title });
        }
      });
      added += await store.dispatch('Articles/downloadTalkPages', {
        wiki,
        titles: state().articles.map(a => a.title),
      });
      store.commit('Articles/SET_TALK_BACKFILL_DONE');
    }

    if ((state().beitMidrash || []).length && !job.cancelled) {
      job.label = 'מעדכן את בית המדרש';
      const pages = await store.dispatch('Articles/listBeitMidrash', wiki);
      await fetchMissing(store, wiki, pages.map(p => p.id));
    }

    try {
      await refreshMyPages(store, wiki);
    } catch (err) {
      console.error(err);
    }

    if (!failed && !protectedPages && !job.cancelled) {
      store.commit('Articles/SET_LAST_SUCCESSFUL_SYNC', now);
    }

    return (
      (failed || job.cancelled ? 'העדכון לא הושלם. ' : 'העדכון הסתיים. ') +
      `עודכנו ${updated} דפים, נוספו ${added} דפים.` +
      (protectedPages ? ` דולגו ${protectedPages} דפים עם שינויים מקומיים.` : '')
    );
  });
}
