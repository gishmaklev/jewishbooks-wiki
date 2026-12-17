
module.exports = [
  { rex: /\'{3}(.+?)\'{3}/g, tmplt: '<strong>$1</strong>' }, // bold

  {
    rex: /\[{2}(.+?)\|(.+?)\]{2}/g,
    tmplt: function($0, $1, $2) {
      return $2 == '*' ? `<a href="${$1}">${$1}</a>` : `<a href="${$1}">${$2}</a>`;
    },
  }, // links with text

  { rex: /\{{2}מרכז\|(.+?)\}{2}\n/g, tmplt: '<center>$1</center>' }, // מרכז

  { rex: /\[{2}(.+?)(\|\*)?\]{2}/g, tmplt: '<a href="$1">$1</a>' }, // links

  { rex: /\{{2}ממ\|([^\}]+)\}{2}/g, tmplt: '<small>($1)</small>' }, // מראי מקומות

  { rex: /\{{2}הערה\|([^\}]+)\}{2}/g, tmplt: '<sup>*<span class="fn-popup">$1</span></sup>' }, // הערות

  {
    rex: /\{{2}גופן\|(\d)\|{2}(.+?)\}{2}/g,
    tmplt: function($0, $1, $2) {
      let fontSize = 0.5 * $1;
      return `<span style="font-size:${fontSize}em">${$2}</span>`;
    },
  }, // גופן
];
