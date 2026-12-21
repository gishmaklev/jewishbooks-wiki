
import util from 'util';
import Bot from 'nodemw';

const EDIT_SUMMARY_SUFFIX = "הועלה על ידי משתמשי 'סטנדר'";
const MAX_EDIT_SUMMARY_LENGTH = 255;
const ARTICLES_BATCH_SIZE = 50;

/**
 * מוסיף תקציר קבוע לכל עריכה שמבוצעת דרך סטנדר.
 */
function createEditMethod(bot) {
  const originalEdit = util.promisify(bot.edit).bind(bot);

  return (title, content, summary, minor) => {
    const originalSummary =
      summary === undefined || summary === null
        ? ''
        : String(summary).trim();

    let finalSummary;

    if (originalSummary.includes(EDIT_SUMMARY_SUFFIX)) {
      finalSummary = originalSummary;
    } else if (originalSummary) {
      const separator = ' - ';
      const availableLength =
        MAX_EDIT_SUMMARY_LENGTH -
        separator.length -
        EDIT_SUMMARY_SUFFIX.length;

      const shortenedSummary = originalSummary
        .slice(0, availableLength)
        .trim();

      finalSummary =
        shortenedSummary + separator + EDIT_SUMMARY_SUFFIX;
    } else {
      finalSummary = EDIT_SUMMARY_SUFFIX;
    }

    return originalEdit(title, content, finalSummary, minor);
  };
}

export default class wikiAPI {
  API_LIMIT = 5000;

  Bot = new Bot({
    protocol: 'https',
    server: 'wiki.jewishbooks.org.il',
    path: '/mediawiki',
    port: 443,
    debug: true,
  });

  logIn = util.promisify(this.Bot.logIn).bind(this.Bot);

  edit = createEditMethod(this.Bot);

  createSession = async (username, password) => {
    const bot = new Bot({
      protocol: 'https',
      server: 'wiki.jewishbooks.org.il',
      path: '/mediawiki',
      port: 443,
      debug: true,
    });

    await util.promisify(bot.logIn).bind(bot)(username, password);

    return {
      edit: createEditMethod(bot),
    };
  };

  getAllTalkPages = util.promisify(callback => {
    this.Bot.log('Getting all talk pages...');
    this.Bot.getAll(
      {
        action: 'query',
        list: 'allpages',
        apfilterredir: 'nonredirects',
        apnamespace: 1,
        aplimit: this.API_LIMIT,
      },
      'allpages',
      callback
    );
  });

  getSubcategories = util.promisify((catTitle, callback) => {
    this.Bot.log('Getting category tree...');
    this.Bot.getAll(
      {
        action: 'query',
        list: 'categorymembers',
        cmtitle: catTitle,
        cmprop: 'ids|title|type',
        cmlimit: this.API_LIMIT,
      },
      'categorymembers',
      callback
    );
  });

  getPagesInCategory = util.promisify((category, callback) => {
    this.Bot.log(`Getting pages from ${category}...`);
    this.Bot.getAll(
      {
        action: 'query',
        list: 'categorymembers',
        cmtitle: category,
        cmlimit: this.API_LIMIT,
      },
      'categorymembers',
      callback
    );
  });

  /**
   * קבלת כל השינויים באתר מאז תאריך מסוים.
   */
  getRecentChanges = async (startTimestamp, endTimestamp) => {
    const allChanges = [];
    let continuation = null;

    do {
      const params = {
        action: 'query',
        list: 'recentchanges',
        rcprop: 'title|timestamp|ids|sizes|flags',
        rcstart: startTimestamp,
        rcend: endTimestamp,
        rcdir: 'newer',
        rcshow: '!bot',
        rclimit: 'max',
      };

      if (continuation) {
        Object.assign(params, continuation);
      }

      const response = await new Promise((resolve, reject) => {
        this.Bot.api.call(params, (err, info, next) => {
          if (err) {
            reject(err);
            return;
          }

          resolve({ info, next });
        });
      });

      const changes =
        response.info &&
        Array.isArray(response.info.recentchanges)
          ? response.info.recentchanges
          : [];

      allChanges.push(...changes);
      continuation = response.next || null;
    } while (continuation);

    return allChanges;
  };

  /**
   * קבלת תוכן של מספר דפים בפנייה אחת.
   *
   * MediaWiki מאפשר לקבל עד 50 מזהי דפים בפנייה
   * למשתמשים רגילים. הפונקציה מחלקת אוטומטית
   * רשימה גדולה לקבוצות של 50.
   *
   * התוצאה היא מערך של:
   * { id, title, content }
   */
  getArticles = async pageIds => {
    if (!Array.isArray(pageIds) || pageIds.length === 0) {
      return [];
    }

    const uniqueIds = [
      ...new Set(
        pageIds
          .filter(id => id !== undefined && id !== null)
          .map(id => String(id))
      ),
    ];

    const results = [];

    for (
      let index = 0;
      index < uniqueIds.length;
      index += ARTICLES_BATCH_SIZE
    ) {
      const batch = uniqueIds.slice(
        index,
        index + ARTICLES_BATCH_SIZE
      );

      const params = {
        action: 'query',
        prop: 'revisions',
        pageids: batch.join('|'),
        rvprop: 'ids|content',
        rvslots: 'main',
      };

      const response = await new Promise((resolve, reject) => {
        this.Bot.api.call(params, (err, info) => {
          if (err) {
            reject(err);
            return;
          }

          resolve(info);
        });
      });

      const pages = response && response.pages
        ? response.pages
        : {};

      Object.keys(pages).forEach(key => {
        const page = pages[key];

        if (!page || !page.revisions || !page.revisions.length) {
          return;
        }

        const revision = page.revisions[0];

        let content;

        if (revision.slots && revision.slots.main) {
          content = revision.slots.main['*'];
        } else {
          content = revision['*'];
        }

        if (content === undefined || content === null) {
          return;
        }

        results.push({
          id: page.pageid,
          title: page.title,
          content,
        });
      });
    }

    return results;
  };

  /**
   * קבלת תוכן של דף בודד.
   */
  getArticle = util.promisify((title, callback) => {
    const params = {
      action: 'query',
      prop: 'revisions',
      rvprop: 'ids|content',
    };

    if (typeof title === 'number') {
      this.Bot.log(`Getting content of article #${title}...`);
      params.pageids = title;
    } else {
      this.Bot.log(`Getting content of ${title}...`);
      params.titles = title;
    }

    this.Bot.api.call(params, (err, data) => {
      if (err) {
        callback(err);
        return;
      }

      const page = this.getFirstItem(data.pages);
      const revision = page.revisions && page.revisions.shift();
      const content = revision && revision['*'];
      const redirectInfo =
        (data.redirects && data.redirects.shift()) || undefined;

      callback(null, content, redirectInfo);
    });
  });

  getFirstItem(obj) {
    const key = Object.keys(obj).shift();
    return obj[key];
  }
}
