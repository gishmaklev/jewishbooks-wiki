import { articleRoute, isDiscussionTitle } from './talk';
import follow from './follow';

// פותח דף לפי שמו: מהמחשב, מהאתר, ואם אינו קיים - ליצירה
export default async function openPage(vm, title, newTab) {
  const go = path => follow(vm, path, newTab);
  const { articles } = vm.$store.state.Articles;
  const local = articles.find(a => a.title === title);
  if (local) return go(articleRoute(title, local.id));

  const known = vm.$jewishBooks.pages.find(p => p.title === title);
  if (known && articles.some(a => String(a.id) === String(known.pageid))) {
    return go(articleRoute(title, known.pageid));
  }

  if (vm.$store.state.App.online) {
    try {
      const pages = await vm.$wiki.getArticlesByTitles([title]);
      if (pages.length) {
        await vm.$store.dispatch('Articles/store', {
          id: pages[0].id,
          title,
          content: pages[0].content,
        });
        vm.$store
          .dispatch('Articles/downloadTalkPages', { wiki: vm.$wiki, titles: [title] })
          .catch(console.error);
        return go(articleRoute(title, pages[0].id));
      }
    } catch (err) {
      console.error(err);
      return window.alert('לא ניתן היה לבדוק את הדף באתר.');
    }
  }
  // בדף דיון מוסיפים הערה מתוך התצוגה; דף רגיל נפתח לעריכה
  go(articleRoute(title, 'new:' + title, !isDiscussionTitle(title)));
}
