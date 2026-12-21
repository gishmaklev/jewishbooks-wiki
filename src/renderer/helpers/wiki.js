
import util from 'util';
import Bot from 'nodemw';

/**
 * WikiAPI Class
 */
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

  edit = util.promisify(this.Bot.edit).bind(this.Bot);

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
      edit: util.promisify(bot.edit).bind(bot),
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
   * Get changes made on the wiki since a given timestamp.
   * Follows the API continuation token until all changes are received.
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
        rclimit: 'max',
      };

      if (continuation) {
        Object.assign(params, continuation);
      }

      const data = await new Promise((resolve, reject) => {
        this.Bot.api.call(params, (err, result) => {
          if (err) return reject(err);
          resolve(result);
        });
      });

      const changes =
        data && data.query && Array.isArray(data.query.recentchanges)
          ? data.query.recentchanges
          : [];

      allChanges.push(...changes);
      continuation = data && data.continue ? data.continue : null;
    } while (continuation);

    return allChanges;
  };

  /**
   * Get content of a page.
   * @param {string|number} title Page title or page ID.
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
