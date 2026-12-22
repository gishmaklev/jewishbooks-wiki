// העתקה מרובה: קטעים שסומנו בדף אחד או בכמה דפים
import Vue from 'vue';

export const collector = Vue.observable({
  on: false,
  pages: {}, // שם הדף -> [{ start, end, text }]
  order: [], // סדר הוספת הדפים
  version: 0,
  message: '',
});

// סימון שחופף לסימון קודם מבטל אותו; אחרת מוסיף קטע חדש
export function toggleInterval(list, piece) {
  const rest = list.filter(p => p.end <= piece.start || p.start >= piece.end);
  if (rest.length !== list.length) return rest;
  return rest.concat(piece).sort((a, b) => a.start - b.start);
}

export function togglePiece(title, piece) {
  const list = toggleInterval(collector.pages[title] || [], piece);
  Vue.set(collector.pages, title, list);
  collector.order = collector.order.filter(t => t !== title || list.length);
  if (list.length && !collector.order.includes(title)) collector.order.push(title);
  collector.version++;
}

export const count = () =>
  collector.order.reduce((sum, title) => sum + collector.pages[title].length, 0);

export function clearAll() {
  collector.pages = {};
  collector.order = [];
  collector.version++;
}

const tidy = text => text.replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
const escape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// טקסט ו-HTML להדבקה (למשל בוורד), עם שם הדף לפני כל קטע
export function format(pieces) {
  return {
    text: pieces.map(p => `מתוך: ${p.title}\r\n${tidy(p.text).replace(/\n/g, '\r\n')}`).join('\r\n\r\n'),
    html: pieces
      .map(
        p =>
          `<p dir="rtl" style="text-align:right"><b>מתוך: ${escape(p.title)}</b><br>${escape(tidy(p.text)).replace(/\n/g, '<br>')}</p>`
      )
      .join(''),
  };
}

export const allPieces = () =>
  [].concat(
    ...collector.order.map(title => collector.pages[title].map(p => ({ title, text: p.text })))
  );
