
module.exports = [
  // הדגשה
  { rex: /\'{3}(.+?)\'{3}/g, tmplt: '<strong>$1</strong>' },

  // קישורים עם טקסט
  {
    rex: /\[{2}(.+?)\|(.+?)\]{2}/g,
    tmplt: function($0, $1, $2) {
      return $2 == '*'
        ? `<a href="${$1}">${$1}</a>`
        : `<a href="${$1}">${$2}</a>`;
    },
  },

  // מרכז
  { rex: /\{{2}מרכז\|(.+?)\}{2}\n/g, tmplt: '<center>$1</center>' },

  // קישורים רגילים
  { rex: /\[{2}(.+?)(\|\*)?\]{2}/g, tmplt: '<a href="$1">$1</a>' },

  // מראי מקומות
  { rex: /\{{2}ממ\|([^\}]+)\}{2}/g, tmplt: '<small>($1)</small>' },

  // הערות
  { rex: /\{{2}הערה\|([^\}]+)\}{2}/g, tmplt: '<sup>*<span class="fn-popup">$1</span></sup>' },

  // גופן
  {
    rex: /\{{2}גופן\|(\d)\|{2}(.+?)\}{2}/g,
    tmplt: function($0, $1, $2) {
      let fontSize = 0.5 * $1;
      return `<span style="font-size:${fontSize}em">${$2}</span>`;
    },
  },

  // עוגן
  {
    rex: /\{{2}עוגן\|([^{}|]+)(?:\|([^{}]*))?\}{2}/g,
    tmplt: function($0, $1, $2) {
      return `<span id="${$1}" class="citation">${$2 || ''}</span>`;
    },
  },

  // עוגן1
  {
    rex: /\{{2}עוגן1\|([^{}|]+)\}{2}/g,
    tmplt: '<span id="$1" class="citation">$1</span>',
  },
];
