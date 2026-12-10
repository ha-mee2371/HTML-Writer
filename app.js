'use strict';
/* HTMLで記事を書きたいっ！
   入力した内容は外部に送信しない。下書きは、このブラウザの中だけに1つ残す。 */
const STORE = 'html-article-maker', LOOK = STORE + '-color10';
const DESKS = [['白','#f4f5f5'],['黒','#24272b'],['くすみ赤','#e3b9b9'],['くすみオレンジ','#eaccb4'],['くすみ黄色','#eadfb5'],['くすみ黄緑','#d5dfb8'],['くすみ緑','#b9d3c0'],['くすみ水色','#cfe3ec'],['くすみ青','#b7c6df'],['くすみ紫','#cfc2de']];
const PAPERS = [['白','#ffffff','#f1f5f8'],['クリーム','#fffaeb','#f7efd9'],['黒','#24272b','#343a42']]   /* 名前、窓の中、入力側の地の色 */;

/* 「プレビュー」の窓の中（見るためだけ。保存するHTMLには入らない） */
const viewCss = (paper, soft, dark) => `
:root { color-scheme: ${dark ? 'dark' : 'light'}; --t: ${dark ? '#fff' : '#111'}; --l: ${dark ? '#9aabc0' : '#3d4a5c'}; }
* { box-sizing: border-box; }
html { background: ${paper}; scrollbar-color: #8c9bb0 transparent; }
body { max-width: 720px; margin: 0 auto; padding: 26px 28px 60vh; color: var(--t); font: 16px/1.85 "Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic",Meiryo,sans-serif; overflow-wrap: anywhere; }
h1 { margin: 0 0 24px; font-size: 25px; line-height: 1.45; }
h2 { margin: 36px 0 10px; font-size: 20px; line-height: 1.5; }
h3 { margin: 26px 0 8px; font-size: 17px; line-height: 1.5; }
p, ul, ol { margin: 0 0 18px; } ul, ol { padding-left: 24px; }
a { color: inherit; }
dl { margin: 0 0 22px; } dt { margin-top: 10px; font-weight: 700; } dd { margin: 0; padding-left: 18px; }
hr { margin: 32px 0; border: 0; border-top: 2px solid var(--l); }
code { padding: 1px 5px; border-radius: 4px; background: ${soft}; font-family: Consolas, Menlo, monospace; font-size: .92em; }
pre { margin: 20px 0; padding: 12px 14px; border: 2px solid var(--l); border-radius: 6px; background: ${soft}; overflow-x: auto; overflow-wrap: normal; line-height: 1.6; } pre code { padding: 0; background: none; }
figure, .pictures, .table, .qa-list { margin: 20px 0; }
.picture { text-align: center; } .picture img { max-width: 100%; height: auto; } .picture figcaption { font-size: 14px; }
.pictures { display: flex; flex-wrap: wrap; gap: 16px; } .pictures .picture { flex: 1 1 140px; margin: 0; }
.table { overflow-x: auto; } table { width: 100%; border-collapse: collapse; line-height: 1.6; }
th, td { min-width: 80px; padding: 6px 10px; border: 1.5px solid var(--l); text-align: left; vertical-align: top; } th { background: ${soft}; }
.qa { margin-bottom: 10px; border: 2px solid var(--l); border-radius: 6px; }
.qa summary { position: relative; padding: 8px 36px; list-style: none; font-weight: 700; cursor: pointer; } .qa summary::-webkit-details-marker { display: none; }
.qa summary::before, .qa-body::before { content: "Q."; position: absolute; left: 12px; font-weight: 700; }
.qa summary::after { content: "＋"; position: absolute; top: 8px; right: 12px; } .qa[open] summary::after { content: "−"; }
.qa-body { position: relative; padding: 8px 12px 8px 36px; border-top: 2px solid var(--l); } .qa-body::before { content: "A."; }
.callout { margin: 20px 0; padding: 12px 16px; border: 2px solid var(--l); border-left-width: 7px; border-radius: 6px; }
.quote blockquote { margin: 0; padding: 12px 16px; border-radius: 6px; background: ${soft}; } .quote figcaption { margin-top: 4px; font-size: 14px; text-align: right; }
.noimg { padding: 28px 12px; border: 2px dashed var(--l); border-radius: 6px; font-size: 13px; }
.cur { outline: 2px solid ${dark ? '#a893d8' : '#b9a5e2'}; outline-offset: 5px; border-radius: 3px; }
.ph { color: ${dark ? '#a9b3bf' : '#68727d'}; }
.w { display: contents; } .w > * { scroll-margin: 20px; }`;

const TYPES = { h2:'見出し', h3:'小見出し', p:'本文', dl:'用語集', qa:'一問一答', table:'表', img:'画像', list:'リスト', code:'コード', box:'囲み', quote:'引用', hr:'区切り線', raw:'非対応' };
const HINT = { h2:'見出し', h3:'小見出し', p:'本文。改行はそのまま反映されます', list:'1行に1つずつ書く', code:'コマンドやコード', box:'目立たせたい文章', quote:'引用する文章' };
const $ = (id) => document.getElementById(id);
const esc = (s) => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const make = (t) => ({ t, text:'', ...((t==='dl' || t==='qa') && { rows:[{ a:'', b:'' }] }), ...(t==='table' && { side:false, cells:[0,1,2].map(() => [0,1,2].map(() => ({ v:'' }))) }), ...(t==='quote' && { from:'', url:'' }), ...(t==='img' && { pics:[] }) });
const blank = () => ({ title:'', file:'', tab:'', h1:true, hr:true, html:' lang="ja"', body:'', blocks:[make('h2'), make('p')] });
let S = blank(), active = null;

/* ========== 文章 → HTML ========== */
function inline(s) {
  const re = /`([^`\n]+)`|\*\*([\s\S]+?)\*\*|\[([^\]\n]+)\]\(((?:https?:\/\/|mailto:)[^\s)]*)\)|==(?=\S)([\s\S]*?\S)==/g;
  let out = '', last = 0, m;
  while ((m = re.exec(s))) {
    out += esc(s.slice(last, m.index));
    if (m[1] !== undefined) out += `<code>${esc(m[1])}</code>`;
    else if (m[5] !== undefined) out += `<mark>${inline(m[5])}</mark>`;
    else if (m[2] !== undefined) out += `<strong>${inline(m[2])}</strong>`;
    else out += `<a href="${esc(m[4])}" target="_blank" rel="noopener noreferrer">${inline(m[3])}</a>`;
    last = re.lastIndex;
  }
  return out + esc(s.slice(last));
}
const lines = (s, br) => inline(s.trim()).replace(/\n/g, br);
let forPreview = false;   // 見た目の確認では軽いURL、保存するときは画像そのものを使う
function figure(p, pad) {
  const cap = p.cap.trim();
  return `${pad}<figure class="picture">\n${pad}    ${forPreview && !p.view ? `<div class="noimg">画像：${esc(p.src || '')}</div>` : `<img src="${forPreview ? p.view : srcOf(p)}" alt="${esc(p.alt.trim() || cap)}">`}\n` +
    (cap ? `${pad}    <figcaption>${inline(cap)}</figcaption>\n` : '') + `${pad}</figure>`;
}
const filled = (b) => b.rows.filter((x) => x.a.trim() || x.b.trim());
// 見た目の確認に出す前に、ページの動きや見た目を変えるタグを外す
function safe(s) {
  const d = new DOMParser().parseFromString(s, 'text/html');
  d.querySelectorAll('script,style,link,meta,base,title,iframe,frame,object,embed,form,template').forEach((x) => x.remove());
  return d.body.innerHTML;
}
function toHtml(b) {
  const I = '    ', br = '<br>\n    ';
  if (b.t === 'hr') return I + '<hr>';
  if (b.t === 'dl') {
    const r = b.rows.filter((x) => x.a.trim() || x.b.trim());
    return r.length ? `${I}<dl>\n${r.map((x) => [x.a.trim() && `${I}${I}<dt>${lines(x.a,'<br>')}</dt>`, x.b.trim() && `${I}${I}<dd>${lines(x.b,'<br>')}</dd>`].filter(Boolean).join('\n')).join('\n')}\n${I}</dl>` : '';
  }
  if (b.t === 'qa') {
    const r = filled(b);
    return r.length ? `${I}<div class="qa-list">\n${r.map((x) => `${I}${I}<details class="qa">\n${I}${I}${I}<summary>${lines(x.a.trim() ? x.a : '答えを見る','<br>')}</summary>\n` +
      (x.b.trim() ? `${I}${I}${I}<div class="qa-body">${lines(x.b,'<br>')}</div>\n` : '') + `${I}${I}</details>`).join('\n')}\n${I}</div>` : '';
  }
  if (b.t === 'table') {
    const has = (row) => row.some((c) => c.v.trim()), [top, ...rest] = b.cells, body = rest.filter(has);
    if (!has(top) && !body.length) return '';
    const tr = (row, head) => `${I}${I}${I}<tr>${row.map((c, i) => { const g = head || (b.side && i === 0) ? 'th' : 'td'; return `<${g}>${lines(c.v,'<br>')}</${g}>`; }).join('')}</tr>\n`;
    return `${I}<div class="table"><table>\n` + (has(top) ? `${I}${I}<thead>\n${tr(top, true)}${I}${I}</thead>\n` : '') +
      (body.length ? `${I}${I}<tbody>\n${body.map((x) => tr(x)).join('')}${I}${I}</tbody>\n` : '') + `${I}</table></div>`;
  }
  if (b.t === 'img') {
    if (!b.pics.length) return '';
    return b.pics.length === 1 ? figure(b.pics[0], I) : `${I}<div class="pictures">\n${b.pics.map((p) => figure(p, I + I)).join('\n')}\n${I}</div>`;
  }
  if (!b.text.trim()) return '';
  if (b.t === 'h2' || b.t === 'h3') return `${I}<${b.t}>${lines(b.text, '<br>')}</${b.t}>`;
  if (b.t === 'p') return `${I}<p>${lines(b.text, br)}</p>`;
  if (b.t === 'box') return `${I}<div class="callout">${lines(b.text, br)}</div>`;
  if (b.t === 'quote') {
    const u = b.url.trim(), n = b.from.trim(), ok = /^https?:\/\/\S+$/.test(u);
    const cap = ok ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(n || u)}</a>` : esc([n, u].filter(Boolean).join(' '));
    return `${I}<figure class="quote">\n${I}${I}<blockquote>${lines(b.text, br)}</blockquote>\n${cap ? `${I}${I}<figcaption>出典：${cap}</figcaption>\n` : ''}${I}</figure>`;
  }
  if (b.t === 'code') return `${I}<pre><code>${esc(b.text.replace(/^\n+|\s+$/g, ''))}</code></pre>`;
  if (b.t === 'list') {
    const tag = b.num ? 'ol' : 'ul';
    return `${I}<${tag}>\n${b.text.split('\n').filter((x) => x.trim()).map((x) => `${I}${I}<li>${inline(x.trim())}</li>`).join('\n')}\n${I}</${tag}>`;
  }
  return b.t === 'raw' ? I + (forPreview ? safe(b.text) : b.text.trim()) : '';
}
/* ========== HTMLの設定（はじめは画像の場所だけ入っている。自由に書ける） ========== */
const SET0 = { head:'', top:'', img:'../images/{ファイル名}/' };
let Z = { ...SET0 };
const ZKEY = STORE + '-setting';
try { const z = JSON.parse(localStorage.getItem(ZKEY)); if (z) Object.keys(SET0).forEach((k) => { if (typeof z[k] === 'string') Z[k] = z[k]; }); } catch (e) { /* はじめの設定のまま */ }
const own = () => Object.keys(SET0).some((k) => Z[k] !== SET0[k]);
const clean = (s) => s.normalize('NFKC').trim().replace(/\.html?$/i, '').replace(/[\\/:*?"<>|#%\u0000-\u001f]/g, '_').replace(/\s+/g, '_').replace(/^\.+|\.+$/g, '').slice(0, 60);
const fileName = () => clean(S.file) || clean(S.title) || 'article';
// 画像の場所が空なら、画像そのものをHTMLに入れる
const imgDir = () => { const d = Z.img.trim(); return d && d.replace(/\{ファイル名\}/g, fileName()).replace(/\/?$/, '/'); };
let shortImg = false;   // HTMLを画面に出すときは、画像の長い文字を短い目印にする
const srcOf = (p) => p.src ? esc(p.src) : shortImg && !(imgDir() && p.name) ? `（画像:${p.id} 長いので省略）` : imgDir() && p.name ? esc(imgDir() + p.name.replace(/%/g, '%25').replace(/#/g, '%23').replace(/\?/g, '%3F')) : p.data;

// 見た目の確認用の名前を、note_style.css の名前に置きかえる（書いた文章の < や " は変換済みなので影響しない）
function forBlog(b) {
  let x = toHtml(b);
  if (b.t === 'raw') return x;
  if (b.t === 'img') x = x.replace(/class="pictures"/g, 'class="image-group"').replace(/class="picture"/g, 'class="blog-figure"').replace(/(<img src="[^"]*" alt="[^"]*")>/g, '$1 class="blog-image">').replace(/<figcaption>/g, '<figcaption class="image-caption">');
  if (b.t === 'table') x = x.replace('<div class="table"><table>', '<div class="table-wrap"><table class="note-table">');
  return b.t === 'code' ? x : x.replace(/<code>/g, '<code class="inline">');
}
const indent = (s) => s.trim() ? s.trim().split(/\r?\n/).map((l) => '    ' + l + '\n').join('') : '';
const IMGCSS = '<style>img { max-width: 100%; height: auto; }</style>';
function fullHtml() {
  const t = esc(S.title.trim()), inside = S.blocks.some((b) => b.t === 'img' && b.pics.some((p) => !p.src && !(imgDir() && p.name)));
  return `<!DOCTYPE html>
<html${S.html}>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${esc(S.tab.trim()) || t}</title>
${inside ? `    ${IMGCSS}\n` : ''}${indent(Z.head)}</head>
<body${S.body}>

${Z.top.trim() ? indent(Z.top) + '\n' : ''}${S.h1 ? `    <h1>${t}</h1>\n${S.hr ? '    <hr>\n' : ''}` : ''}${S.blocks.map((b) => { const x = forBlog(b); return x && (/^h[2r]$/.test(b.t) ? '\n' : '') + x + '\n'; }).join('')}
</body>
</html>
`;
}

/* ========== HTML → 左の窓 ========== */
const parse = (s) => new DOMParser().parseFromString(s, 'text/html');
function unline(node) {
  let s = '';
  node.childNodes.forEach((n) => {
    if (n.nodeType === 3) s += n.data.replace(/[ \t\r\n]+/g, ' ');
    else if (n.nodeType !== 1) return;
    else if (n.tagName === 'BR') s += '\n';
    else if (n.tagName === 'STRONG' || n.tagName === 'B') s += `**${unline(n)}**`;
    else if (n.tagName === 'MARK') s += `==${unline(n)}==`;
    else if (n.tagName === 'CODE') s += '`' + n.textContent + '`';
    else if (n.tagName === 'A') s += `[${unline(n)}](${n.getAttribute('href')})`;
  });
  return s.replace(/ *\n */g, '\n');
}
// 窓にしてからHTMLに戻したとき、元と同じになるか比べるための文字
function sig(n) {
  if (n.nodeType === 3) return n.data.replace(/[ \t\r\n]+/g, ' ');
  if (n.nodeType === 8) return `<!--${n.data}-->`;
  if (n.nodeType !== 1) return '';
  const t = n.tagName === 'B' ? 'STRONG' : n.tagName, free = { A:['target','rel'], CODE:['class'] }[t] || [];
  const at = [...n.attributes].filter((a) => !free.includes(a.name)).map((a) => ` ${a.name}=${a.value}`).sort().join('');
  return `<${t}${at}>${t === 'PRE' ? n.innerHTML.replace(/^\n+|\s+(?=<\/code>$)/g, '') : [...n.childNodes].map(sig).join('')}</${t}>`;
}
const norm = (n) => sig(n).replace(/ *(<\/?(?:BR|P|DL|DT|DD|LI|UL|OL|H2|H3|DIV|FIGURE|FIGCAPTION|IMG|HR|TABLE|THEAD|TBODY|TR|TH|TD|DETAILS|SUMMARY|BLOCKQUOTE)\b[^>]*>) */g, '$1');
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2);
function toPic(f, olds) {
  const im = f.querySelector('img'), cp = f.querySelector('figcaption');
  if (!im) return null;
  const src = im.getAttribute('src') || '', cap = cp ? unline(cp).trim() : '', alt = im.getAttribute('alt') || '';
  const old = olds.find((p) => p.data === src || (!p.src && imgDir() && p.name && parse(`<img src="${srcOf(p)}">`).images[0].getAttribute('src') === src));
  const p = { id:newId(), cap, alt:alt === cap ? '' : alt };
  if (old) return { ...old, cap:p.cap, alt:p.alt };
  if (/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/.test(src)) {
    try { p.data = src; p.view = URL.createObjectURL(toBlob(src)); imgDb('readwrite', (s) => s.put(src, p.id)).catch(() => { broken = true; }); return p; } catch (e) { /* 壊れた画像は、場所の文字として扱う */ }
  }
  p.src = src;
  return p;
}
function toBlock(el, olds) {
  const T = el.tagName;
  if (T === 'HR') return make('hr');
  if (T === 'H2' || T === 'H3' || T === 'P') return { t:T.toLowerCase(), text:unline(el).trim() };
  if (T === 'PRE') return { t:'code', text:el.textContent };
  if (T === 'UL' || T === 'OL') return { t:'list', num:T === 'OL', text:[...el.children].map((l) => unline(l).trim()).join('\n') };
  if (T === 'DL') {
    const rows = [];
    [...el.children].forEach((x) => { const v = unline(x).trim(), l = rows[rows.length - 1]; if (x.tagName === 'DT') rows.push({ a:v, b:'' }); else if (l && !l.b) l.b = v; else rows.push({ a:'', b:v }); });
    return rows.length ? { t:'dl', text:'', rows } : null;
  }
  if (el.matches('.qa-list')) return el.children.length ? { t:'qa', text:'', rows:[...el.children].map((d) => { const q = d.querySelector('summary'), a = d.querySelector('.qa-body'); return { a:q ? unline(q).trim() : '', b:a ? unline(a).trim() : '' }; }) } : null;
  if (el.matches('.table-wrap')) {
    const cells = [...el.querySelectorAll('tr')].map((x) => [...x.children].map((y) => ({ v:unline(y).trim() })));
    if (!cells.length || !cells[0].length || cells.some((x) => x.length !== cells[0].length)) return null;
    if (!el.querySelector('thead')) cells.unshift(cells[0].map(() => ({ v:'' })));
    if (cells.length < 2) cells.push(cells[0].map(() => ({ v:'' })));
    return { t:'table', text:'', side:!!el.querySelector('tbody th'), cells };
  }
  if (el.matches('.quote')) {
    const q = el.querySelector('blockquote'), f = el.querySelector('figcaption'), a = f && f.querySelector('a');
    return q && { t:'quote', text:unline(q).trim(), from:f ? f.textContent.trim().replace(/^出典：/, '') : '', url:a ? a.getAttribute('href') : '' };
  }
  if (el.matches('.callout')) return { t:'box', text:unline(el).trim() };
  if (el.matches('.blog-figure, .image-group')) {
    const pics = (el.matches('.image-group') ? [...el.children] : [el]).map((f) => toPic(f, olds));
    return pics.length && pics.every(Boolean) ? { t:'img', text:'', pics } : null;
  }
  return null;
}
// タグの閉じ忘れなどを探す。なければ null
const VOID = /^(?:area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i;
function findError(s) {
  const at = (i) => s.slice(0, i).split('\n').length, st = [], re = /<!--|<!doctype[^>]*>|<(\/?)([a-z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'"<>])*)>|</gi;
  let m;
  while ((m = re.exec(s))) {
    if (m[0] === '<!--') { const e = s.indexOf('-->', m.index); if (e < 0) return [at(m.index), '<!-- が閉じていません']; re.lastIndex = e + 3; continue; }
    if (m[0] === '<') return [at(m.index), 'タグが途中で切れています（文字として使うときは &lt; と書きます）'];
    if (!m[2]) continue;
    const n = m[2].toLowerCase();
    if (m[1]) {
      const o = st.pop();
      if (!o) return [at(m.index), `</${n}> に対応する <${n}> がありません`];
      if (o[0] !== n) return [o[1], `<${o[0]}> が閉じていません`];
    } else if (!VOID.test(n) && !/\/$/.test(m[3])) {
      if (/^(?:script|style|textarea|title)$/.test(n)) {
        const e = new RegExp(`</${n}\\s*>`, 'gi'); e.lastIndex = re.lastIndex;
        if (!e.exec(s)) return [at(m.index), `<${n}> が閉じていません`];
        re.lastIndex = e.lastIndex;
      } else st.push([n, at(m.index)]);
    }
  }
  return st.length ? [st[st.length - 1][1], `<${st[st.length - 1][0]}> が閉じていません`] : null;
}
const dedent = (s) => {
  const l = s.replace(/\t/g, '    ').split(/\r?\n/).filter((x) => x.trim()), k = Math.min(...l.map((x) => /^ */.exec(x)[0].length));
  return l.map((x) => x.slice(k).trimEnd()).join('\n');
};
const blockKey = (b) => JSON.stringify(b, (k, v) => ['fold','data','view'].includes(k) || (k === 'id' && v) ? undefined : v);
let tieTitle = false, pasted = false;
function fromHtml(s) {
  tieTitle = false;
  const olds = S.blocks.flatMap((b) => b.pics || []);
  s = s.replace(/（画像:(\w+) 長いので省略）/g, (m, id) => (olds.find((p) => p.id === id) || {}).data || m);   // 短くした画像を元に戻す
  const d = parse(s), whole = /<html[\s>]|<body[\s>]|<head[\s>]/i.test(s);
  const N = { ...S, blocks:[] };
  let nodes = [...d.body.childNodes].filter((n) => n.nodeType === 1 || n.nodeType === 8 || (n.nodeType === 3 && n.data.trim()));
  const src = (n) => n.nodeType === 1 ? n.outerHTML : n.nodeType === 8 ? `<!--${n.data}-->` : esc(n.data.trim());
  const hi = nodes.findIndex((n) => n.tagName === 'H1' && !n.attributes.length && !n.children.length);
  let top = null;
  if (hi >= 0) {
    N.title = nodes[hi].textContent.replace(/\s+/g, ' ').trim(); N.h1 = true; N.hr = !!nodes[hi + 1] && nodes[hi + 1].tagName === 'HR' && !nodes[hi + 1].attributes.length;
    top = nodes.slice(0, hi).map(src).join('\n'); nodes = nodes.slice(hi + 1 + (N.hr ? 1 : 0));
  } else if (whole) { N.h1 = N.hr = false; N.title = d.title.trim(); top = ''; }
  if (whole) {
    const hd = /<head[^>]*>([\s\S]*?)<\/head>/i.exec(s);
    N.html = (/<html([^>]*)>/i.exec(s) || [0, ' lang="ja"'])[1]; N.body = (/<body([^>]*)>/i.exec(s) || [0, ''])[1];
    const dt = d.title.trim().replace(/\s+/g, ' ');
    tieTitle = !pasted && hi >= 0 && !S.tab && dt === S.title.replace(/\s+/g, ' ') && dt !== N.title;   // 同じだった <h1> だけを直した
    N.tab = !tieTitle && d.title.trim() && d.title.trim() !== N.title ? d.title.trim() : '';
    if (hd) Z.head = dedent(hd[1].replace(/<meta\s+charset=[^>]*>/i, '').replace(/<meta\s+name=["']viewport["'][^>]*width=device-width[^>]*>/i, '').replace(/<title[^>]*>[\s\S]*?<\/title>/i, '').replace(IMGCSS, ''));
  }
  if (top !== null && (whole || top)) Z.top = top;
  nodes.forEach((n) => {
    let b = n.nodeType === 1 ? toBlock(n, olds) : null;
    if (b) {
      const empty = /^(?:h2|h3|p)$/.test(b.t) && !n.childNodes.length && !n.attributes.length, r = parse(forBlog(b)).body.firstElementChild;
      if (!empty && !(r && norm(r) === norm(n))) b = null;
    }
    N.blocks.push(b || { t:'raw', text:src(n) });
  });
  if (!N.blocks.length) N.blocks.push(make('p'));
  // 変わっていない窓は、そのまま使う
  const O = S.blocks, B = N.blocks, same = (x, y) => blockKey(x) === blockKey(y), els = [...$('blocks').children];
  let a = 0, z = 0;
  while (a < O.length && a < B.length && same(O[a], B[a])) { B[a] = O[a]; a++; }
  while (z < O.length - a && z < B.length - a && same(O[O.length - 1 - z], B[B.length - 1 - z])) { B[B.length - 1 - z] = O[O.length - 1 - z]; z++; }
  els.slice(a, O.length - z).forEach((e) => e.remove());
  S = N;
  const ref = $('blocks').children[a] || null;
  B.slice(a, B.length - z).forEach((b) => { const e = drawBlock(b); $('blocks').insertBefore(e, ref); e.querySelectorAll('textarea').forEach(grow); });
  if (!B.includes(active)) active = null;
  mark(); $('title').value = S.title; drawTab(); keepSetting(true);
}

/* ========== 下書き（文章は localStorage、画像は IndexedDB） ========== */
let saveT, pvT, toastT, broken = false, codeLock = false;   // codeLock：右のHTMLを書いている間は、右を書き直さない
const idb = new Promise((ok, ng) => {
  const q = indexedDB.open(STORE, 1);
  q.onupgradeneeded = () => q.result.createObjectStore('img');
  q.onsuccess = () => ok(q.result); q.onerror = () => ng(q.error);
});
idb.catch(() => {});
const imgDb = async (mode, fn) => {
  const tx = (await idb).transaction('img', mode), q = fn(tx.objectStore('img'));
  return new Promise((ok, ng) => { tx.oncomplete = () => ok(q && q.result); tx.onerror = tx.onabort = () => ng(tx.error); });
};
const written = () => !!S.title || !!S.file || S.blocks.some((b) => b.t !== 'hr' && toHtml(b));
function status() {
  $('saved').textContent = broken ? '下書きを残せません。閉じる前にHTMLを保存してください' : '';
}
// 押した結果は、コピーボタンのすぐ左に出す（左に空きがない画面では、すぐ下）
let sayT;
function say(msg) {
  const e = $('say'), a = $('reset').getBoundingClientRect(), b = $('copy').getBoundingClientRect(), left = a.top === b.top && b.left - a.right > 240;
  $('toast').hidden = true;
  e.textContent = msg; e.hidden = false;
  e.style.maxWidth = left ? b.left - a.right - 28 + 'px' : 'calc(100vw - 24px)';
  e.style.right = Math.max(12, innerWidth - (left ? b.left - 12 : b.right)) + 'px';
  e.style.top = left ? b.top + b.height / 2 - e.offsetHeight / 2 + 'px' : b.bottom + 8 + 'px';
  e.classList.remove('go'); void e.offsetWidth; e.classList.add('go');
  clearTimeout(sayT); sayT = setTimeout(() => { e.hidden = true; }, 5000);
}
function store() {
  clearTimeout(saveT); saveT = 0;
  try {
    if (written()) localStorage.setItem(STORE, JSON.stringify(S, (k, v) => k === 'data' || k === 'view' ? undefined : v));
    else localStorage.removeItem(STORE);
  } catch (e) { broken = true; }
  status();
}
function changed() {
  codeLock = false;
  clearTimeout(saveT); saveT = setTimeout(store, 400);
  clearTimeout(pvT); pvT = setTimeout(preview, 200);
}
addEventListener('pagehide', () => { if (saveT) store(); });
addEventListener('beforeunload', (e) => { if (broken && written()) e.preventDefault(); });
const toBlob = (data) => {
  const [a, b] = data.split(','), bin = atob(b), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new Blob([u], { type:/^data:([^;]+)/.exec(a)[1] });
};
async function restore() {
  let j;
  try { j = JSON.parse(localStorage.getItem(STORE)); } catch (e) { broken = true; }
  if (!j || !Array.isArray(j.blocks)) return;
  const pics = j.blocks.flatMap((b) => b.pics || []);
  let lost = 0;
  for (const p of pics) {
    if (p.src !== undefined) continue;
    try { p.data = await imgDb('readonly', (s) => s.get(p.id)); } catch (e) { /* 画像なしとして続ける */ }
    if (p.data) p.view = URL.createObjectURL(toBlob(p.data)); else lost++;
  }
  j.blocks.forEach((b) => { if (b.pics) b.pics = b.pics.filter((p) => p.data || p.src !== undefined); });
  S = { ...blank(), ...j };
  if (lost) toast(`下書きの画像のうち${lost}枚は残っていませんでした。もう一度選んでください`);
  const keep = new Set(pics.map((p) => p.id));
  imgDb('readwrite', (s) => { const q = s.getAllKeys(); q.onsuccess = () => q.result.forEach((k) => { if (!keep.has(k)) s.delete(k); }); }).catch(() => {});
}
function toast(msg, undo) {
  const t = $('toast'), b = t.querySelector('button');
  t.querySelector('span').textContent = msg; b.hidden = !undo; t.hidden = false;
  b.onclick = () => { t.hidden = true; undo(); };
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, undo ? 10000 : 7000);
}
const snapshot = () => { const j = JSON.stringify(S); return () => { S = JSON.parse(j); drawAll(); changed(); }; };

/* ========== 見た目の確認 ========== */
const pv = $('pv');
function setupPreview() {
  const d = pv.contentDocument;
  d.open();
  d.write('<!DOCTYPE html><html lang="ja"><head><meta charset="UTF-8"><style id="css"></style></head><body></body></html>');
  d.close();
  d.addEventListener('click', (e) => {
    if (!e.target.closest('summary') || e.target.closest('a')) e.preventDefault();
    const w = e.target.closest('.w');
    if (!w) {
      if (!e.target.closest('h1') || codeErr) return;
      showTab(false); if (document.body.classList.contains('big-p')) big(false);
      putLeft($('titleWin'), pv.getBoundingClientRect().top + e.clientY); $('title').focus({ preventScroll:true }); return;
    }
    const el = $('blocks').children[+w.dataset.i]; if (!el) return;
    showTab(false); if (document.body.classList.contains('big-p')) big(false);
    let f = el.querySelector('textarea, input');
    el.unfold();
    const b = S.blocks[+w.dataset.i], dt = e.target.closest('dt, dd, summary, .qa-body'), td = e.target.closest('th, td');
    if (dt && b.t === 'dl') {
      const same = [...w.querySelectorAll(dt.tagName)], isT = dt.tagName === 'DT';
      const fs = [...el.querySelectorAll(isT ? '.t' : '.d')].filter((x) => x.value.trim());
      f = fs[same.indexOf(dt)] || f;
    } else if (dt && b.t === 'qa') {
      const r = filled(b)[[...w.querySelectorAll('details')].indexOf(dt.closest('details'))];
      f = el.querySelectorAll(dt.tagName === 'SUMMARY' ? '.t' : '.d')[b.rows.indexOf(r)] || f;
    } else if (td && b.t === 'table') {
      const has = (x) => x.some((c) => c.v.trim()), rows = b.cells.filter(has);
      const y = b.cells.indexOf(rows[[...w.querySelectorAll('tr')].indexOf(td.parentNode)]);
      f = el.querySelectorAll('textarea')[y * b.cells[0].length + td.cellIndex] || f;
    }
    putLeft(f || el, pv.getBoundingClientRect().top + e.clientY);
    if (f) f.focus({ preventScroll:true });
  });
}
// 「プレビュー」の窓を、HTMLの表示に切り替える
let codeOn = false;
// 色分け。変わったところだけ塗り直すので、長い記事でも重くならない
let painted = [];
function colorTag(x) {
  const el = (k, s) => h('i', { className:k, textContent:s });
  if (x.startsWith('<!--')) return el('c', x);
  if (/^<!/.test(x)) return el('d', x);
  const m = /^(<\/?)([\w:-]+)([\s\S]*?)(\/?>)$/.exec(x), out = h('span', {});
  if (!m) return document.createTextNode(x);
  out.append(el('b', m[1]), el('t', m[2]));
  m[3].split(/("[^"]*"|'[^']*'|[^\s"'=]+)/).forEach((s, i, all) => {
    if (!s) return;
    if (i % 2 === 0) out.append(s);
    else out.append(el(/^["']/.test(s) || /=\s*$/.test(all[i - 1]) ? 'v' : 'a', s));
  });
  out.append(el('b', m[4]));
  return out;
}
function paintCode() {
  const s = $('codeT').value + '\n ', box = $('code');
  const t = s.split(/(<!--[\s\S]*?-->|<[!/a-z](?:"[^"]*"|'[^']*'|[^'"<>])*>|&(?:#\w+|\w+);)/i).filter(Boolean), old = painted;
  let a = 0, z = 0;
  while (a < t.length && a < old.length && t[a] === old[a]) a++;
  while (z < t.length - a && z < old.length - a && t[t.length - 1 - z] === old[old.length - 1 - z]) z++;
  if (box.childNodes.length !== old.length) { a = z = 0; box.replaceChildren(); }
  else for (let n = old.length - a - z; n > 0; n--) box.childNodes[a].remove();
  const f = document.createDocumentFragment();
  t.slice(a, t.length - z).forEach((x) => f.append(x[0] === '<' && x.length > 1 ? colorTag(x) : /^&.+;$/.test(x) ? h('i', { className:'e', textContent:x }) : document.createTextNode(x)));
  box.insertBefore(f, box.childNodes[a] || null);
  painted = t;
}
function shownHtml() { shortImg = true; try { return fullHtml(); } finally { shortImg = false; } }
function drawCode() {
  if (!codeOn || codeLock) return;
  const s = shownHtml();
  if ($('codeT').value !== s) $('codeT').value = s;
  paintCode();
}
let codeT = 0, codeErr = null;
function showError(e) {
  codeErr = e; $('codeErr').hidden = !e;
  if (e) $('codeErr').firstElementChild.textContent = `${e[0]}行目：${e[1]}。直すと左に反映されます`;
  ['titleWin','setWin','blocks','palette'].forEach((id) => { $(id).inert = !!e; });
}
// 右で書いたHTMLを、左の窓に入れる
function applyCode() {
  clearTimeout(codeT); codeT = 0;
  const s = $('codeT').value, e = s.trim() ? findError(s) : [1, 'HTMLが空です'];
  showError(e); if (e) return false;
  fromHtml(s);
  clearTimeout(saveT); saveT = setTimeout(store, 400); clearTimeout(pvT); preview(); if (tieTitle) fixTitle(); syncLeft();
  return true;
}
// <h1> に合わせて、HTMLの <title> も書きかえる（カーソルの位置と Ctrl+Z はそのまま）
function fixTitle() {
  const t = $('codeT'), m = /(<title[^>]*>)([\s\S]*?)<\/title>/i.exec(t.value), n = esc(S.title);
  if (!m || document.activeElement !== t) { codeLock = false; drawCode(); return; }
  const a = m.index + m[1].length, i = t.selectionStart, e = t.selectionEnd, d = i > a ? n.length - m[2].length : 0, y = $('codeW').scrollTop;
  t.setSelectionRange(a, a + m[2].length);
  if (!(n ? document.execCommand('insertText', false, n) : document.execCommand('delete'))) t.setRangeText(n, a, a + m[2].length);
  t.setSelectionRange(i + d, e + d); $('codeW').scrollTop = y;
  clearTimeout(codeT); codeT = 0; paintCode();
}
const codeSnap = () => { const s = JSON.stringify(S), z = { ...Z }; return () => { S = JSON.parse(s); Z = z; drawAll(); keepSetting(); changed(); }; };
$('codeT').oninput = () => { codeLock = true; clearTimeout(pvT); paintCode(); clearTimeout(codeT); codeT = setTimeout(later, 450); };
// 日本語の変換中は、確定するまで待つ
let composing = false;
function later() { if (composing) codeT = setTimeout(later, 300); else applyCode(); }
$('codeT').addEventListener('compositionstart', () => { composing = true; });
$('codeT').addEventListener('compositionend', () => { composing = false; });
$('codeT').onblur = () => { if (codeT) applyCode(); };
$('codeT').onpaste = (e) => {
  const s = e.clipboardData.getData('text/plain'); if (!/<!doctype html|<html[\s>]/i.test(s)) return;
  // ページ全体のHTMLを貼ったときは、丸ごと入れかえる
  e.preventDefault();
  const undo = codeSnap(); codeLock = true;
  $('codeT').value = s.replace(/\r\n?/g, '\n').replace(/^\s+/, ''); $('codeT').setSelectionRange(0, 0); $('codeW').scrollTop = 0; paintCode();
  pasted = true; const ok = applyCode(); pasted = false;
  const n = S.blocks.filter((b) => b.t === 'raw').length;
  if (ok) toast('貼ったHTMLを左の窓に入れました' + (n ? `\n非対応のところが${n}か所あります（HTMLのまま残しています）` : ''), undo);
};
$('codeBack').onclick = () => { codeLock = false; showError(null); drawCode(); };
// 左の「HTMLのまま」の窓から、右の同じ場所へ
function findInCode(b) {
  showCode(true); showTab(true);
  const t = $('codeT'), v = t.value, key = b.text.trim().split('\n')[0];
  let n = S.blocks.filter((x) => x.t === 'raw' && x.text.trim().split('\n')[0] === key).indexOf(b), i = -1;
  do { i = v.indexOf(key, i + 1); } while (n-- > 0 && i >= 0);
  t.focus({ preventScroll:true }); if (i < 0) return;
  t.setSelectionRange(i, i + key.length);
  const r = document.createRange(), w = document.createTreeWalker($('code'), 4); let c = 0, x;
  while ((x = w.nextNode())) { if (c + x.length > i) { r.setStart(x, i - c); r.setEnd(x, Math.min(x.length, i - c + 1)); break; } c += x.length; }
  $('codeW').scrollTop += r.getBoundingClientRect().top - $('codeW').getBoundingClientRect().top - 80;
}
function showCode(v) {
  codeOn = v; if (!v && codeT) applyCode();
  $('codeW').hidden = !v; pv.hidden = v;
  $('pvH').textContent = v ? 'HTML（編集可能）' : 'プレビュー'; $('codeB').setAttribute('aria-pressed', v);
  $('codeB').title = v ? 'プレビューを見る' : 'HTMLを見る'; $('codeB').setAttribute('aria-label', 'HTMLを見る');
  drawCode();
  if (here && $('edit0').offsetParent) syncRight(); else if (here) syncRight(160 + $('codeB').getBoundingClientRect().bottom);
}
const opened = new WeakSet();   // 見た目の画面で開いている一問一答
function preview() {
  const d = pv.contentDocument;
  drawCode();
  const css = viewCss(PAPERS[look[1]][1], PAPERS[look[1]][2], PAPERS[look[1]][0] === '黒'), st = d.getElementById('css');
  if (st.textContent !== css) st.textContent = css;
  forPreview = true;
  d.body.innerHTML = (S.h1 ? `<h1>${esc(S.title.trim()) || '<span class="ph">タイトル</span>'}</h1>` : '') +
    S.blocks.map((b, i) => `<div class="w" data-i="${i}">${toHtml(b)}</div>`).join('');
  forPreview = false;
  S.blocks.forEach((b, i) => {
    if (b.t === 'qa') {
      const rs = filled(b);
      d.querySelectorAll(`.w[data-i="${i}"] details`).forEach((x, k) => {
        x.open = opened.has(rs[k]);
        x.ontoggle = () => { if (x.isConnected) opened[x.open ? 'add' : 'delete'](rs[k]); };
      });
    }
  });
  if (here && here.isConnected) syncRight($('edit0').offsetParent ? undefined : 160 + $('codeB').getBoundingClientRect().bottom);
}
/* ========== 左右の位置合わせ（書いているところを、左右で同じ高さにする） ========== */
let here = null, syncT = 0;   // here：最後に書いていた左の欄
const mirror = document.createElement('div');
mirror.style.cssText = 'position:fixed;left:-9999px;top:0;visibility:hidden;white-space:pre-wrap;overflow-wrap:break-word;height:auto';
// 入力欄の中の、カーソルの高さ（画面の上からの距離）
function caretY(t) {
  const r = t.getBoundingClientRect();
  if (t.tagName !== 'TEXTAREA') return r.top + r.height / 2;
  const s = getComputedStyle(t), m = h('span', { textContent:'.' });
  ['fontFamily','fontSize','fontWeight','lineHeight','letterSpacing','paddingTop','paddingLeft','paddingRight','boxSizing'].forEach((k) => { mirror.style[k] = s[k]; });
  mirror.style.width = t.clientWidth + 'px';
  mirror.replaceChildren(t.value.slice(0, t.selectionStart), m); document.body.append(mirror);
  const y = m.offsetTop + m.offsetHeight / 2; mirror.remove();
  return r.top + t.clientTop + y - t.scrollTop;
}
// 左の欄が、ブロックの中の何番目の部品（または何行目）か
function partOf(b, el, f) {
  const row = f.closest('.row'), n = (list, i, ok) => Math.max(0, list.slice(0, i + 1).filter(ok).length - 1);
  if (row && b.rows) {
    const i = [...el.querySelectorAll('.row')].indexOf(row), q = b.t === 'qa', first = f.classList.contains('t');
    if (q) return first ? { sel:'summary', re:/<summary/g, k:n(b.rows, i, (x) => x.a.trim() || x.b.trim()) } : { sel:'.qa-body', re:/<div class="qa-body/g, k:n(b.rows, i, (x) => x.b.trim()) };
    return first || !b.rows[i].b.trim() ? { sel:'dt', re:/<dt/g, k:n(b.rows, i, (x) => x.a.trim()) } : { sel:'dd', re:/<dd/g, k:n(b.rows, i, (x) => x.b.trim()) };
  }
  if (b.cells) return { sel:'tr', re:/<tr/g, k:n(b.cells, +f.dataset.y || 0, (x) => x.some((y) => y.v.trim())) };
  if (b.pics) { const p = f.closest('.pic'); return { sel:'.picture', re:/<figure/g, k:p ? [...el.querySelectorAll('.pic')].indexOf(p) : 0 }; }
  if (f.tagName !== 'TEXTAREA') return { sel:'figcaption', re:/<figcaption/g, k:0 };
  const v = f.value, lead = v.length - v.trimStart().length, pre = v.slice(lead, Math.max(lead, f.selectionStart)).split('\n'), all = v.trim().split('\n'), k = Math.min(pre.length, all.length) - 1;
  if (b.t === 'list') return { sel:'li', re:/<li/g, k:n(all, k, (x) => x.trim()) };
  return { line:k, lines:all.length, part:all[k] ? Math.min(1, pre[pre.length - 1].length / all[k].length) : 0 };
}
// HTMLの中で、左の窓それぞれに当たる部分の [始まり, 終わり]
function codeRanges(s) {
  const re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<(\/?)([a-z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'"<>])*)>/gi, body = /<body[^>]*>/i.exec(s), out = [];
  let depth = 0, from = body ? body.index + body[0].length : 0, start = 0, m;
  const text = (a, b) => { const x = s.slice(a, b); if (x.trim()) out.push([a + x.length - x.trimStart().length, a + x.trimEnd().length]); };
  re.lastIndex = from;
  while ((m = re.exec(s))) {
    const e = re.lastIndex, n = (m[2] || '').toLowerCase();
    if (m[1]) { if (!depth) { text(from, m.index); from = s.length; break; } if (!--depth) { out.push([start, e]); from = e; } continue; }
    if (!depth) text(from, m.index);
    if (!n || VOID.test(n) || /\/$/.test(m[3])) { if (!depth) { if (!/^<!doctype/i.test(m[0])) out.push([m.index, e]); from = e; } continue; }
    if (/^(?:script|style|textarea|title)$/.test(n)) {
      const z = new RegExp(`</${n}\\s*>`, 'gi'); z.lastIndex = e; z.exec(s); const q = z.lastIndex || s.length;
      if (!depth) { out.push([m.index, q]); from = q; } re.lastIndex = q; continue;
    }
    if (!depth++) start = m.index;
  }
  if (!depth && from < s.length) text(from, s.length);
  const i = out.findIndex(([a, b]) => /^<h1>[^<]*<\/h1>$/.test(s.slice(a, b)));
  const rest = out.slice(i + 1); if (i >= 0 && S.hr) rest.shift();
  return { title:i >= 0 ? out[i] : null, list:rest };
}
const codeBlocks = () => codeLock ? S.blocks : S.blocks.filter((b) => toHtml(b));
// HTMLの i 文字目の高さ（#codeI の上からの距離）
function codeY(i) {
  let k = 0, c = 0;
  while (k < painted.length - 1 && c + painted[k].length <= i) c += painted[k++].length;
  const r = document.createRange(), w = document.createTreeWalker($('code').childNodes[k], 4); let x = $('code').childNodes[k];
  if (x.nodeType !== 3) while ((x = w.nextNode()) && c + x.length <= i) c += x.length;
  if (!x) return 0;
  r.setStart(x, Math.min(x.length - 1, i - c)); r.setEnd(x, Math.min(x.length, i - c + 1));
  const q = [...r.getClientRects()].pop() || r.getBoundingClientRect();
  return q.top + q.height / 2 - $('codeI').getBoundingClientRect().top;
}
function band(r) {
  const e = $('codeCur'); e.hidden = !r; if (!r) return;
  const a = codeY(r[0]), b = codeY(Math.max(r[0], r[1] - 1));
  e.style.top = a - 13 + 'px'; e.style.height = b - a + 26 + 'px';
}
// ブロックの中で、i 文字目が入っている部品（用語1つ、表の1行など）だけの範囲
function small(s, r, i) {
  const m = [...s.slice(r[0], i + 24).matchAll(/<(dt|dd|li|tr|summary|figure|div)(?: class="(?:qa-body|blog-figure)")?>/g)].filter((x) => r[0] + x.index <= i && x.index > 0).pop();
  if (!m) return r;
  const a = r[0] + m.index, z = s.indexOf(`</${m[1]}>`, a) + m[1].length + 3;
  return z > i && z <= r[1] ? [a, z] : r;
}
const nth = (s, re, k) => { let m, i = 0; re.lastIndex = 0; while ((m = re.exec(s))) if (i++ === k) return m.index; return 0; };
function unmark() { pv.contentDocument.querySelectorAll('.cur').forEach((x) => x.classList.remove('cur')); $('codeCur').hidden = true; }
// 左 → 右
function syncRight(y) {
  if (codeErr || !here || !here.isConnected || document.activeElement === $('codeT')) return;
  const el = here.closest('#blocks > .block'), title = $('titleWin').contains(here);
  unmark(); if (!el && !title) return;
  const pane = codeOn ? $('codeW') : pv, top = pane.getBoundingClientRect().top;
  if (y === undefined) y = caretY(here);
  y = Math.max(40, Math.min(y - top, pane.clientHeight - 40));
  const i = title ? -1 : [...$('blocks').children].indexOf(el), b = S.blocks[i];
  if (codeOn) {
    const s = $('codeT').value, R = codeRanges(s), r = title ? R.title : R.list[codeBlocks().indexOf(b)];
    if (!r) return;
    let at = r[0];
    if (!title) {
      const p = partOf(b, el, here), t = s.slice(r[0], r[1]);
      if (p.re) at += nth(t, p.re, p.k);
      else if (p.lines > 1 || p.part) {
        const cuts = [0]; for (const m of t.matchAll(b.t === 'code' || b.t === 'raw' ? /\n/g : /<br\s*\/?>\s*/g)) cuts.push(m.index + m[0].length);
        const k = Math.min(p.line, cuts.length - 1); at += Math.floor(cuts[k] + p.part * ((cuts[k + 1] || t.length) - 1 - cuts[k]));
      }
    }
    at = Math.min(at, r[1] - 1); band(title ? r : small(s, r, at)); pane.scrollTop = codeY(at) - y;
    return;
  }
  const d = pv.contentDocument, w = title ? null : d.querySelector(`.w[data-i="${i}"]`), box = title ? d.querySelector('h1') : w && w.firstElementChild;
  if (!box) return;
  let t = box, q = null;
  if (!title) {
    const p = partOf(b, el, here);
    if (p.sel) t = w.querySelectorAll(p.sel)[p.k] || box;
    else {
      const a = w.querySelector('blockquote') || box, br = b.t === 'code' || b.t === 'raw' ? [] : [...a.querySelectorAll('br')], rg = d.createRange(); rg.selectNodeContents(a);
      if (br[p.line - 1]) rg.setStartAfter(br[p.line - 1]);
      if (br[p.line]) rg.setEndBefore(br[p.line]);
      q = rg.getBoundingClientRect(); if (!q.height) q = a.getBoundingClientRect();
      const f = br.length || p.lines === 1 ? p.part : (p.line + .5) / p.lines, lh = Math.min(30, q.height);
      q = { top:q.top + f * (q.height - lh), height:lh };
    }
  }
  if (!q) { q = t.getBoundingClientRect(); q = { top:q.top, height:Math.min(34, q.height) }; }
  t.classList.add('cur');
  d.documentElement.scrollTop += q.top + q.height / 2 - y;
}
const syncSoon = () => { cancelAnimationFrame(syncT); syncT = requestAnimationFrame(() => syncRight()); };
['focusin','keyup','mouseup','input'].forEach((k) => document.querySelector('.edit').addEventListener(k, (e) => {
  if (e.target.matches('#blocks textarea, #blocks input[type=text], #title')) { here = e.target; syncSoon(); }
}));
// 左を、y の高さにそろえる
function putLeft(x, y) {
  const s = document.querySelector('.scroll'), r = s.getBoundingClientRect();
  s.scrollTop += x.getBoundingClientRect().top + 18 - Math.max(r.top + 30, Math.min(y, r.bottom - 60));
}
// 右のHTML → 左
function syncLeft() {
  if (codeErr || !codeOn || document.activeElement !== $('codeT')) return;
  const s = $('codeT').value, i = $('codeT').selectionStart, R = codeRanges(s), y = $('codeI').getBoundingClientRect().top + codeY(i);
  const k = R.list.findIndex(([a, b]) => i >= a && i <= b), b = k < 0 ? null : codeBlocks()[k], el = b && $('blocks').children[S.blocks.indexOf(b)];
  if (!el) {
    band(null); active = null; mark();
    const line = [s.lastIndexOf('\n', i - 1) + 1, (s.indexOf('\n', i) + 1 || s.length + 1) - 1], tt = /<title[^>]*>[\s\S]*?<\/title>/i.exec(s), hd = /<head[^>]*>([\s\S]*?)<\/head>/i.exec(s), bd = /<body[^>]*>/i.exec(s);
    const inT = (R.title && i >= R.title[0] && i <= R.title[1]) || (tt && i >= tt.index && i <= tt.index + tt[0].length);
    const inS = !inT && ((hd && i > hd.index + 5 && i < hd.index + hd[0].length - 6) || (bd && R.title && i > bd.index + bd[0].length && i < R.title[0])) && s.slice(...line).trim() && !/<meta (?:charset|name="viewport")/i.test(s.slice(...line));
    if (!inT && !inS) return;
    const win = $(inT ? 'titleWin' : 'setWin');
    band(line); putLeft(win, y); win.classList.add('on');
    return;
  }
  active = b; mark(); band(small(s, R.list[k], i));
  let t = el;
  const pre = s.slice(R.list[k][0], i), cnt = (re) => (pre.match(re) || []).length;
  if (!b.fold) {
    if (b.rows) { const q = b.t === 'qa', n = cnt(q ? /<details/g : /<dt/g); if (n) { const r = b.rows.filter((x) => q ? x.a.trim() || x.b.trim() : x.a.trim())[n - 1]; t = el.querySelectorAll('.row')[b.rows.indexOf(r)] || el; } }
    else if (b.pics) t = el.querySelectorAll('.pic')[Math.max(0, cnt(/<figure/g) - 1)] || el;
    else if (b.cells) { const n = cnt(/<tr/g), r = b.cells.filter((x) => x.some((z) => z.v.trim()))[n - 1]; if (r) t = el.querySelector(`[data-y="${b.cells.indexOf(r)}"]`) || el; }
  }
  putLeft(t, y);
}
['keyup','mouseup'].forEach((k) => $('codeT').addEventListener(k, () => { if (!codeT) requestAnimationFrame(syncLeft); }));

/* ========== 入力欄 ========== */
const AUTO = CSS.supports('field-sizing', 'content');
const grow = (t) => { if (!AUTO && t.isConnected && t.offsetParent) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; } };
const h = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
function area(obj, key, label, cls) {
  const t = h('textarea', { value:obj[key], rows:1, placeholder:label, className:cls || '' });
  t.setAttribute('aria-label', label);
  t.oninput = () => { obj[key] = t.value; grow(t); changed(); };
  return t;
}
const ime = (e) => e.isComposing || e.keyCode === 229;   // 変換を確定するEnterでは動かさない
const btn = (text, fn, cls, label) => { const b = h('button', { type:'button', textContent:text, className:cls || 'mini', onclick:fn }); if (label) { b.title = label; b.setAttribute('aria-label', label); } return b; };

let lastField = null;
function wrap(kind) {
  const t = lastField; if (!t || !t.isConnected) return;
  const s = t.selectionStart, e = t.selectionEnd, sel = t.value.slice(s, e);
  if (!sel.trim()) { t.focus(); toast('先に、文章の中で変えたいところを選んでください'); return; }
  const url = /^https?:\/\/\S+$/.test(sel.trim()) ? sel.trim() : 'https://';
  const out = kind === 'b' ? `**${sel}**` : kind === 'm' ? `==${sel}==` : kind === 'c' ? '`' + sel + '`' : `[${sel}](${url})`;
  t.focus();
  if (!document.execCommand('insertText', false, out)) { t.setRangeText(out, s, e, 'end'); t.dispatchEvent(new Event('input')); }
  if (kind === 'a') t.setSelectionRange(s + sel.length + 3, s + out.length - 1);
}

function drawBlock(b) {
  const el = h('div', { className:'block', tabIndex:-1 });
  el.dataset.t = b.t;
  const head = h('div', { className:'head' }, h('b', { textContent:TYPES[b.t] }));
  // 窓をたたむ（中身はそのまま。帯に書き出しだけ出す）
  const peek = h('span', { className:'peek' }); head.append(peek);
  const foldBtn = btn('−', () => { b.fold = !b.fold; fold(b.fold); changed(); }, 'wb', 'たたむ');
  const fold = (v) => {
    el.classList.toggle('fold', v);
    peek.textContent = v ? (b.rows ? b.rows.map((x) => x.a) : b.cells ? b.cells.flat().map((x) => x.v) : b.pics ? [b.pics.length + '枚'] : [b.text]).filter(Boolean).join('、').replace(/\s+/g, ' ').slice(0, 80) : '';
    foldBtn.textContent = v ? '□' : '−'; foldBtn.title = v ? '開く' : 'たたむ'; foldBtn.setAttribute('aria-label', foldBtn.title);
    if (!v) el.querySelectorAll('textarea').forEach(grow);
  };
  el.unfold = () => { if (b.fold) { b.fold = false; fold(false); changed(); } };
  if (['p','dl','qa','table','list','box','quote'].includes(b.t)) {
    [['太字','b'],['マーカー','m'],['コード','c'],['リンク','a']].forEach(([n, k]) => {
      const x = btn(n, () => { if (!el.contains(lastField)) lastField = el.querySelector('textarea'); wrap(k); });
      x.onmousedown = (e) => e.preventDefault();
      head.append(x);
    });
    head.append(h('span', { className:'sep' }));
  }
  head.append(btn('↑', () => move(b, -1), 'wb', '上へ動かす'), btn('↓', () => move(b, 1), 'wb', '下へ動かす'),
    ...(b.t === 'hr' ? [] : [foldBtn]),
    btn('×', () => {
      const undo = snapshot(), i = S.blocks.indexOf(b);
      S.blocks.splice(i, 1); el.remove();
      active = S.blocks[Math.max(0, i - 1)] || null; mark(); changed();
      toast(`「${TYPES[b.t]}」を削除しました`, undo);
    }, 'wb', `${TYPES[b.t]}を削除`));
  el.append(head);
  fold(!!b.fold);
  el.addEventListener('focusin', (e) => {
    if (e.target.tagName === 'TEXTAREA') lastField = e.target;
    if (active !== b) { active = b; mark(); }
  });
  el.addEventListener('mousedown', () => { active = b; mark(); });

  if (b.t === 'dl' || b.t === 'qa') drawTerms(b, el);
  else if (b.t === 'table') drawTable(b, el);
  else if (b.t === 'img') drawPics(b, el);
  else if (b.t === 'raw') drawRaw(b, el);
  else if (b.t !== 'hr') {
    const t = area(b, 'text', HINT[b.t]);
    el.append(t);
    if (b.t === 'h2' || b.t === 'h3') t.onkeydown = (e) => {
      if (e.key !== 'Enter' || ime(e)) return;
      e.preventDefault();
      const n = S.blocks[S.blocks.indexOf(b) + 1];
      if (n && !n.fold && n.t !== 'h2' && n.t !== 'h3' && el.nextElementSibling.querySelector('textarea')) el.nextElementSibling.querySelector('textarea').focus();
      else addBlock('p', b);
    };
    if (b.t === 'list') {
      const c = h('input', { type:'checkbox', checked:!!b.num, onchange:() => { b.num = c.checked; changed(); } });
      el.append(h('label', { className:'check' }, c, '番号をつける'));
    }
    if (b.t === 'quote') {
      const field = (key, label) => { const i = h('input', { type:'text', value:b[key], placeholder:label }); i.setAttribute('aria-label', label); i.oninput = () => { b[key] = i.value; changed(); }; return i; };
      el.append(h('div', { className:'src' }, field('from', '出典（本やサイトの名前）'), field('url', '出典のURL（あれば）')));
    }
  }
  return el;
}

// 対応していないHTML。そのまま出して、その場で直せるようにする
const KNOWN = /^(?:H2|H3|P|BR|STRONG|B|MARK|CODE|A|DL|DT|DD|UL|OL|LI|PRE|HR|IMG|FIGURE|FIGCAPTION|BLOCKQUOTE|TABLE|THEAD|TBODY|TR|TH|TD|DETAILS|SUMMARY|DIV)$/;
const badRaw = new WeakSet();   // 直している途中で、まだタグが閉じていない窓
function why(s) {
  const t = [...new Set([...parse(s).querySelectorAll('body *, head *')].map((x) => x.tagName).filter((x) => !KNOWN.test(x)))].slice(0, 4);
  return t.length ? `対応していないタグ：${t.map((x) => `<${x.toLowerCase()}>`).join(' ')}` : /^\s*<!--/.test(s) ? 'HTMLのコメント（記事には出ません）' : 'テンプレと書き方が違うHTML';
}
function drawRaw(b, el) {
  const msg = h('p', { className:'rawmsg', textContent:why(b.text) }), t = h('textarea', { value:b.text, rows:1, spellcheck:false });
  t.setAttribute('aria-label', '対応していないHTML');
  t.oninput = () => {
    grow(t);
    const e = findError(t.value);
    msg.classList.toggle('ng', !!e);
    if (e) { badRaw.add(b); msg.textContent = `${e[0]}行目：${e[1]}。直すと反映されます`; return; }
    badRaw.delete(b); b.text = t.value; msg.textContent = why(b.text); changed();
  };
  el.append(msg, t, btn('右のHTMLで見る', () => findInCode(b), 'btn'));
}
function drawTerms(b, el) {
  const qa = b.t === 'qa', A = qa ? '問題' : '用語', B = qa ? '答え' : '意味';
  const box = h('div', {});
  const rowEl = (r) => {
    const a = area(r, 'a', A, 't'), d = area(r, 'b', B, 'd');
    if (qa) d.onfocus = () => { if (!opened.has(r)) { opened.add(r); preview(); } };
    const row = h('div', { className:'row' }, a, d, btn('×', () => {
      const undo = snapshot();
      b.rows.splice(b.rows.indexOf(r), 1); row.remove();
      if (!b.rows.length) addRow();
      changed();
      if (r.a || r.b) toast(`${A}を削除しました`, undo);
    }, 'x', `この${A}を削除`));
    a.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !ime(e)) { e.preventDefault(); d.focus(); } };
    d.onkeydown = (e) => {
      if (e.key !== 'Enter' || e.shiftKey || ime(e)) return;
      e.preventDefault();
      const n = b.rows[b.rows.indexOf(r) + 1];
      if (n && !n.a && !n.b) row.nextElementSibling.querySelector('.t').focus();
      else addRow(r, row);
    };
    return row;
  };
  const addRow = (after, afterEl) => {
    const r = { a:'', b:'' }, e = rowEl(r);
    if (after) { b.rows.splice(b.rows.indexOf(after) + 1, 0, r); afterEl.after(e); } else { b.rows.push(r); box.append(e); }
    e.querySelector('.t').focus(); e.scrollIntoView({ block:'nearest' });
  };
  box.append(...b.rows.map(rowEl));
  el.append(box, btn(`＋ ${A}を追加`, () => addRow()), btn('まとめて貼り付け', () => {
    $('bulkText').value = '';
    $('bulkH').textContent = `${A}をまとめて貼り付け`;
    $('bulkP').textContent = `1行に1つ、「${A}：${B}」の形で貼り付けてください。Excelの2列をコピーしたものも使えます。`;
    $('bulkText').placeholder = qa ? 'IPアドレスを自動で割り当てるのは？：DHCP\nホスト名をIPアドレスに変換するのは？：DNS' : 'DNS：ホスト名をIPアドレスに変換する仕組み\nARP：IPアドレスからMACアドレスを調べる';
    $('bulk').showModal();
    $('bulkOk').onclick = () => {
      const add = $('bulkText').value.split(/\r?\n/).filter((x) => x.trim()).map((x) => {
        const m = /^([^\t]*)\t+(.*)$/.exec(x.trim()) || /^(.*?)\s*(?:：|:(?!\/\/))\s*(.*)$/.exec(x.trim());
        return m ? { a:m[1].trim(), b:m[2].trim() } : { a:x.trim(), b:'' };
      });
      $('bulk').close();
      if (!add.length) return;
      const undo = snapshot();
      b.rows = b.rows.filter((r) => r.a || r.b).concat(add);
      box.replaceChildren(...b.rows.map(rowEl)); box.querySelectorAll('textarea').forEach(grow);
      changed();
      const no = add.filter((r) => !r.b).length;
      toast(`${add.length}個の${A}を追加しました` + (no ? `\n「：」がなかった${no}行は、${A}だけ入れています` : ''), undo);
    };
  }), h('p', { className:'note', textContent:'Enterで次の欄へ進みます。欄の中で改行するときは Shift + Enter。' }));
}

// Excelやスプレッドシートのコピーを、行と列に分ける
function splitCells(s) {
  const rows = [[]]; let cur = '', q = false;
  s = s.replace(/\r\n?/g, '\n').replace(/\n$/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c !== '"') cur += c; else if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; }
    else if (c === '"' && !cur) q = true;
    else if (c === '\t' || c === '\n') { rows[rows.length - 1].push(cur); cur = ''; if (c === '\n') rows.push([]); }
    else cur += c;
  }
  rows[rows.length - 1].push(cur);
  return rows;
}
function drawTable(b, el) {
  const box = h('div', { className:'grid' });
  const go = (y, x) => { const t = box.querySelector(`[data-y="${y}"][data-x="${x}"]`); if (t) { t.focus(); t.scrollIntoView({ block:'nearest', inline:'nearest' }); } };
  const addRow = () => { b.cells.push(b.cells[0].map(() => ({ v:'' }))); draw(); changed(); go(b.cells.length - 1, 0); };
  const cut = (what, fn) => { const undo = snapshot(); fn(); draw(); changed(); toast(`${what}を削除しました`, undo); };
  const draw = () => {
    const W = b.cells[0].length, kids = [];
    box.style.gridTemplateColumns = `repeat(${W}, minmax(120px, 1fr)) 30px`;
    b.cells.forEach((row, y) => {
      row.forEach((c, x) => {
        const t = area(c, 'v', y === 0 ? `列の見出し${x + 1}` : '', y === 0 || (b.side && x === 0) ? 'hd' : '');
        t.setAttribute('aria-label', y === 0 ? `列の見出し${x + 1}` : `${y}行目の${x + 1}列目`);
        t.dataset.y = y; t.dataset.x = x;
        t.onkeydown = (e) => {
          if (e.key !== 'Enter' || e.shiftKey || ime(e)) return;
          e.preventDefault();
          if (x + 1 < W) go(y, x + 1); else if (y + 1 < b.cells.length) go(y + 1, 0); else addRow();
        };
        t.onpaste = (e) => {
          const s = e.clipboardData.getData('text/plain'); if (!s.includes('\t')) return;
          e.preventDefault();
          const undo = snapshot(), p = splitCells(s), w = Math.max(W, x + Math.max(...p.map((r) => r.length)));
          while (b.cells.length < y + p.length) b.cells.push([]);
          b.cells.forEach((r) => { while (r.length < w) r.push({ v:'' }); });
          p.forEach((r, i) => r.forEach((v, j) => { b.cells[y + i][x + j].v = v; }));
          draw(); changed(); go(y, x); toast('表に貼り付けました', undo);
        };
        kids.push(t);
      });
      kids.push(y === 0 ? h('span', {}) : btn('×', () => cut('行', () => { b.cells.splice(y, 1); if (b.cells.length < 2) b.cells.push(b.cells[0].map(() => ({ v:'' }))); }), 'x', `${y}行目を削除`));
    });
    if (W > 1) for (let x = 0; x < W; x++) kids.push(btn('× 列を削除', () => cut('列', () => b.cells.forEach((r) => r.splice(x, 1))), 'mini del', `${x + 1}列目を削除`));
    box.replaceChildren(...kids); box.querySelectorAll('textarea').forEach(grow);
  };
  draw();
  const c = h('input', { type:'checkbox', checked:b.side, onchange:() => { b.side = c.checked; draw(); changed(); } });
  el.append(h('div', { className:'gridwrap' }, box), btn('＋ 行を追加', addRow), btn('＋ 列を追加', () => { b.cells.forEach((r) => r.push({ v:'' })); draw(); changed(); go(0, b.cells[0].length - 1); }),
    h('label', { className:'check' }, c, '左の列も見出しにする'),
    h('p', { className:'note', textContent:'Enterで次のマスへ進みます。Excelの表は、コピーしてマスに貼り付ければそのまま入ります。' }));
}

// 画像を縮めて、位置情報などを取り除く（描き直すと画像以外の情報は残らない）
async function shrink(f) {
  const u = URL.createObjectURL(f);
  try {
    const im = new Image(); im.src = u; await im.decode();
    const W = im.naturalWidth || 800, H = im.naturalHeight || 600, k = Math.min(1, 1200 / Math.max(W, H)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(W * k)); c.height = Math.max(1, Math.round(H * k));
    const g = c.getContext('2d');
    g.drawImage(im, 0, 0, c.width, c.height);
    const webp = c.toDataURL('image/webp', .85);
    if (webp.startsWith('data:image/webp')) return webp;
    g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', .85);
  } finally { URL.revokeObjectURL(u); }
}
async function addPics(b, files) {
  const bad = [];
  for (const f of files) {
    const p = { id:Date.now().toString(36) + Math.random().toString(36).slice(2), name:f.name, cap:'', alt:'' };
    try { p.data = await shrink(f); p.view = URL.createObjectURL(toBlob(p.data)); } catch (e) { bad.push(f.name); continue; }
    if (!S.blocks.includes(b)) return;   // 読み込み中に削除・リセットされた
    b.pics.push(p);
    try { await imgDb('readwrite', (s) => s.put(p.data, p.id)); } catch (e) { broken = true; }
  }
  if (!S.blocks.includes(b)) return;
  redraw(b); changed();
  if (bad.length) toast(`このブラウザで開けない画像です：${bad.join('、')}\nJPEGかPNGに変換してから選んでください`);
}
function pickPics(b) {
  const i = $('pickImg'); i.value = '';
  i.onchange = () => addPics(b, [...i.files]);
  i.click();
}
function drawPics(b, el) {
  b.pics.forEach((p) => {
    const th = p.view ? h('img', { className:'th', alt:'', src:p.view }) : h('div', { className:'th noth', textContent:(p.src || '').split('/').pop().slice(0, 40), title:p.src || '' });
    const field = (key, label) => { const i = h('input', { type:'text', value:p[key], placeholder:label }); i.setAttribute('aria-label', label); i.oninput = () => { p[key] = i.value; changed(); }; return i; };
    el.append(h('div', { className:'pic' }, th,
      h('div', { className:'fs' }, field('cap', '画像の下に出す文字'), field('alt', '画像の説明（空なら上と同じ）')),
      btn('×', () => { const undo = snapshot(); b.pics.splice(b.pics.indexOf(p), 1); redraw(b); changed(); toast('画像を外しました', undo); }, 'x', 'この画像を外す')));
  });
  el.append(btn(b.pics.length ? '＋ 画像を追加' : '画像を選ぶ', () => pickPics(b), 'btn'),
    h('p', { className:'note', textContent:'2枚以上入れると横に並びます。' }));
}

/* ========== ブロックの出し入れ ========== */
const elOf = (b) => $('blocks').children[S.blocks.indexOf(b)];
function mark() {
  $('titleWin').classList.remove('on'); $('setWin').classList.remove('on');
  [...$('blocks').children].forEach((e, i) => e.classList.toggle('on', S.blocks[i] === active)); }
function redraw(b) { const o = elOf(b); if (o) { o.replaceWith(drawBlock(b)); mark(); } }
function addBlock(t, after, top) {
  const b = make(t), i = after ? S.blocks.indexOf(after) : -1, at = top ? 0 : i < 0 ? S.blocks.length : i + 1;
  S.blocks.splice(at, 0, b);
  const el = drawBlock(b);
  $('blocks').insertBefore(el, $('blocks').children[at] || null);
  active = b; mark(); changed();
  el.scrollIntoView({ block:'center' });
  const f = el.querySelector('textarea'); (f || el).focus({ preventScroll:true });
  return b;
}
function move(b, d) {
  const i = S.blocks.indexOf(b), j = i + d;
  if (j < 0 || j >= S.blocks.length) return;
  const el = elOf(b), other = $('blocks').children[j];
  S.blocks.splice(i, 1); S.blocks.splice(j, 0, b);
  // 隣のほうを動かして、押したボタンのフォーカスを保つ
  if (d < 0) el.after(other); else el.before(other);
  active = b; mark(); changed(); el.scrollIntoView({ block:'nearest' });
}
function drawTab() { $('tabRow').hidden = !S.tab; if ($('tab') !== document.activeElement) $('tab').value = S.tab; }
function drawAll() {
  codeLock = false; showError(null);
  $('title').value = S.title; $('file').value = S.file; drawTab(); setting();
  active = null; lastField = null;
  $('blocks').replaceChildren(...S.blocks.map(drawBlock));
  if (!AUTO) document.querySelectorAll('#blocks textarea').forEach(grow);
  preview();
}

/* ========== 上のボタンと設定欄 ========== */
$('title').oninput = () => { S.title = $('title').value.trim(); changed(); };
$('tab').oninput = () => { S.tab = $('tab').value.trim(); changed(); };
$('file').oninput = () => { S.file = $('file').value.trim(); changed(); };
$('file').onchange = () => { S.file = $('file').value = clean($('file').value); changed(); };
const AREAS = { head:'zHead', top:'zTop', img:'zImg' };
function setting() {
  Object.entries(AREAS).forEach(([k, id]) => { if ($(id) !== document.activeElement) $(id).value = Z[k]; grow($(id)); });
  $('setPeek').textContent = Z.head.trim() || Z.top.trim() ? '設定あり' : '';
}
const keepSetting = (fromCode) => { try { own() ? localStorage.setItem(ZKEY, JSON.stringify(Z)) : localStorage.removeItem(ZKEY); } catch (e) { /* 残せなくても、今回は使える */ } setting(); if (fromCode !== true) { codeLock = false; drawCode(); } };
Object.entries(AREAS).forEach(([k, id]) => { $(id).oninput = () => { Z[k] = $(id).value; keepSetting(); }; });
$('zEmpty').onclick = () => { const old = { ...Z }; Z = { head:'', top:'', img:'' }; keepSetting(); toast('設定を空にしました。画像はHTMLの中に入ります', () => { Z = old; keepSetting(); }); };
$('setFold').onclick = () => {
  const v = $('setWin').classList.toggle('fold');
  $('setFold').textContent = v ? '□' : '−'; $('setFold').title = v ? '開く' : 'たたむ'; $('setFold').setAttribute('aria-label', $('setFold').title); setting();
};
$('setWin').addEventListener('focusin', () => { active = null; mark(); });
$('title').onkeydown = (e) => { if (e.key === 'Enter' && !ime(e)) { e.preventDefault(); const t = document.querySelector('#blocks textarea'); if (t) t.focus(); } };
function ready() {
  if (codeT) applyCode();
  if (codeErr) { showCode(true); say('先に、HTMLのエラーを直してください'); return false; }
  if (S.blocks.some((b) => badRaw.has(b))) { say('先に、「非対応」の窓のHTMLを直してください'); return false; }
  if (!S.h1) return true;
  if (S.title) return true;
  showTab(false); if (document.body.classList.contains('big-p')) big(false); $('title').focus(); say('タイトルを入れてください');
  return false;
}
$('save').onclick = () => {
  if (!ready()) return;
  const name = fileName(), dir = S.blocks.some((b) => b.t === 'img' && b.pics.some((p) => srcOf(p) !== p.data)) && imgDir();
  const u = URL.createObjectURL(new Blob([fullHtml()], { type:'text/html' }));
  h('a', { href:u, download:name + '.html' }).click();
  setTimeout(() => URL.revokeObjectURL(u), 10000);
  say(`${name}.html を保存しました` + (dir ? `\n画像は自分で ${dir} に置いてください` : ''));
};
// ブラウザに止められたときは、昔ながらの方法でもう一度コピーする。それもだめなら、中身を見せて手でコピーしてもらう
function oldCopy(text) {
  const t = h('textarea', { value:text, readOnly:true }), back = document.activeElement;
  t.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;field-sizing:fixed';
  document.body.append(t); t.select(); t.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) { /* 使えないブラウザ */ }
  t.remove(); if (back) back.focus({ preventScroll:true });
  return ok;
}
$('copy').onclick = async () => {
  if (!ready()) return;
  const text = fullHtml();
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { ok = oldCopy(text); }
  if (ok) { say('クリップボードにコピーしました'); return; }
  $('copyText').value = text; $('copyBox').showModal(); $('copyText').select();
};
const pop = (v) => { $('pop').hidden = !v; $('help').setAttribute('aria-expanded', v); if (v) $('popX').focus(); };
$('help').onclick = () => pop($('pop').hidden);
$('popX').onclick = () => { pop(false); $('help').focus(); };
addEventListener('mousedown', (e) => { if (!$('pop').hidden && !e.target.closest('#pop, #help')) pop(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('pop').hidden) { pop(false); $('help').focus(); } });
$('reset').onclick = () => $('resetBox').showModal();
$('resetOk').onclick = async () => {
  $('resetBox').close(); $('toast').hidden = true;
  S.blocks.forEach((b) => (b.pics || []).forEach((p) => URL.revokeObjectURL(p.view)));
  S = blank(); broken = false; clearTimeout(pvT);
  store(); drawAll(); showTab(false);
  document.querySelector('.scroll').scrollTop = 0; $('title').focus();
  try { await imgDb('readwrite', (s) => s.clear()); } catch (e) { /* もともと残せていない */ }
};
document.querySelectorAll('dialog').forEach((d) => {
  d.querySelectorAll('[data-close]').forEach((x) => { x.onclick = () => d.close(); });
  let out = false;   // 外側を押したら閉じる（文字を選んでいて外に出たときは閉じない）
  d.onmousedown = (e) => { out = e.target === d && d.id !== 'bulk'; const q = d.getBoundingClientRect(); if (e.clientX > q.left && e.clientX < q.right && e.clientY > q.top && e.clientY < q.bottom) out = false; };
  d.onclick = (e) => { if (out && e.target === d) d.close(); };
});
function showTab(p) { document.body.classList.toggle('show-pv', p); $('tabP').setAttribute('aria-pressed', p); $('tabE').setAttribute('aria-pressed', !p); }
$('tabE').onclick = () => showTab(false);
$('tabP').onclick = () => { showTab(true); preview(); };
Object.keys(TYPES).filter((t) => t !== 'raw').forEach((t) => {
  $('palette').append(btn(TYPES[t], () => { const b = addBlock(t, active, $('titleWin').contains(document.activeElement) || $('setWin').contains(document.activeElement)); if (t === 'img') pickPics(b); }, 'btn t-' + t));
});
$('palette').addEventListener('mousedown', (e) => e.preventDefault());   // 押しても、選んでいる窓を忘れない
addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || ime(e) || document.querySelector('dialog[open]')) return;
  if (e.key === 's') { e.preventDefault(); $('save').click(); }
  if (e.key === 'b' && document.activeElement === lastField && lastField) { e.preventDefault(); wrap('b'); }
});
// ファイルのドラッグ＆ドロップ
addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); });
addEventListener('drop', (e) => {
  const fs = [...e.dataTransfer.files]; if (!fs.length) return;
  e.preventDefault();
  if (document.querySelector('dialog[open]')) return;
  const im = fs.filter((f) => f.type.startsWith('image/')); if (!im.length) return;
  const on = e.target.closest && e.target.closest('.block[data-t=img]');
  addPics(on ? S.blocks[[...$('blocks').children].indexOf(on)] : addBlock('img', active), im);
});

/* ========== 背景と紙の色（リセットしても残す） ========== */
let look = [7, 0];
try { const l = JSON.parse(localStorage.getItem(LOOK)); if (l && DESKS[l[0]] && PAPERS[l[1]]) look = l; } catch (e) { /* 初めて */ }
function paint() {
  const r = document.documentElement.style, d = DESKS[look[0]], p = PAPERS[look[1]];
  r.setProperty('--desk', d[1]); r.setProperty('--ui', d[0] === '黒' ? '#f2f2f2' : '#26313f'); r.setProperty('--in', p[1]); r.setProperty('--soft', p[2]); document.documentElement.classList.toggle('dark-in', p[0] === '黒'); 
  [['deskC', 0], ['paperC', 1]].forEach(([id, n]) => [...$(id).children].forEach((x, i) => x.setAttribute('aria-pressed', i === look[n])));
}
[['deskC', 0, DESKS], ['paperC', 1, PAPERS]].forEach(([id, n, list]) => list.forEach((c, i) => {
  const x = btn('', () => { look[n] = i; paint(); preview(); try { localStorage.setItem(LOOK, JSON.stringify(look)); } catch (e) { /* 色は残らなくてもよい */ } }, 'dot', c[0]);
  x.style.background = c[1]; $(id).append(x);
}));

/* ========== 「プレビュー」の窓を大きくする・戻す ========== */
const big = (v) => {
  document.body.classList.toggle('big-p', v);
  $('maxP').textContent = v ? '❐' : '□'; $('maxP').title = v ? '元の大きさに戻す' : '大きくする'; $('maxP').setAttribute('aria-label', $('maxP').title);
};
$('maxP').onclick = () => big(!document.body.classList.contains('big-p'));
big(false);
$('codeB').onclick = () => showCode(!codeOn);
showCode(false);
$('titleWin').addEventListener('focusin', () => { active = null; mark(); });
paint();
setupPreview();
restore().finally(() => { drawAll(); status(); });
