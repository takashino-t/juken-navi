'use strict';
/* 受験ナビ（PWA）
 * 正本: Googleスプレッドシート（APP_CONFIG.SHEET_ID）。端末には表示用キャッシュと「送信待ち」だけを置く。
 * 書き込みは必ず送信待ちキューを経由し、成功するまで端末に残す（データを失わない）。
 */
const CFG = window.APP_CONFIG || {};
const SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
const API = 'https://sheets.googleapis.com/v4/spreadsheets/';
const LS = { cache: 'jn_cache', queue: 'jn_queue', meta: 'jn_meta', session: 'jn_session', exam: 'jn_exam', tab: 'jn_tab' };

/* ---------- シート定義（無ければ初回ログイン時に自動作成） ---------- */
const SHEETS = {
  'プロフィール': ['項目', '値', '更新日時'],
  '勉強記録': ['記録ID', '日付', '開始時刻', '分', '科目', '種別', 'メモ', '端末'],
  '変更履歴': ['日時', '操作', '対象', '内容', '端末'],
  'アドバイス': ['ID', '表示状況', 'テーマ', '本文', '出典タイトル', 'URL', 'チャンネル', '再生数', '公開日', '確認日', '判定理由', '対象時期'],
  'Claude提案': ['提案日', '大学', '学部', '学科', '方式', '提案理由', '出典URL', '状態', '回答日'],
  '要項データ': ['大学', '学部', '学科', '方式', '項目', '値', '注釈（原文）', '出典URL', '資料名', 'ページ', '要項PDF', '年度', '確認日', '確認者', '照合状態'],
  '比較表': null,
  '保存状況': ['最終バックアップ', 'バックアップURL', 'バックアップフォルダURL', '保持日数'],
  'Claude依頼': ['依頼ID', '依頼日時', '大学', '学部・方式', 'メモ', '状態', 'Claudeの回答', '完了日', '端末'],
  '手続き進捗': ['キー（大学｜学部｜学科｜方式）', '大学', '学部', '方式', '項目', '期限', '完了日', 'メモ', '端末']
};
const K = '要項データ!';
const KEY = `${K}A2:A&"｜"&${K}B2:B&"｜"&${K}C2:C&"｜"&${K}D2:D`;
const COMPARE_FORMULAS = [[
  '項目＼大学｜学部｜学科｜方式',
  `=IFERROR(TRANSPOSE(UNIQUE(FILTER(${KEY},${K}A2:A<>""))),"")`
], [
  `=IFERROR(UNIQUE(FILTER(${K}E2:E,${K}E2:E<>"")),"")`,
  `=IFERROR(MAKEARRAY(COUNTA(A2:A),COUNTA(B1:1),LAMBDA(r,c,IFERROR(TEXTJOIN(" / ",TRUE,FILTER(${K}F2:F&IF(${K}G2:G<>"","（注："&${K}G2:G&"）",""),${KEY}=INDEX(B1:1,c),${K}E2:E=INDEX(A2:A,r))),""))),"")`
]];

/* ---------- 選択肢 ---------- */
const SUBJECTS = ['英語', '現代文', '古文', '漢文', '日本史', '世界史', '地理', '公共', '政治・経済', '倫理', '数学IA', '数学IIBC', '情報', '小論文'];
const KYOTSU = ['英語R', '英語L', '国語', '数学IA', '数学IIBC', '歴史総合,日本史探究', '歴史総合,世界史探究', '地理総合,地理探究', '公共,倫理', '公共,政治・経済', '地理総合/歴史総合/公共', '物理基礎/化学基礎/生物基礎/地学基礎（2つ）', '情報I', '受験しない'];
const FIELDS = ['法', '経済', '商・経営', '文', '社会', '国際・外国語', '総合政策・情報', '教育', 'その他'];
const MOSHI = [ // 共通テストの試験時間（分）。模試タイマーの初期値。2027年度は要項で再確認
  ['英語R', 80], ['英語L', 60], ['国語', 90], ['数学IA', 70], ['数学IIBC', 70], ['地歴公民1科目', 60], ['地歴公民2科目', 130], ['情報I', 60], ['任意', 30]];
const NOISES = [['ブラウン', 'brown'], ['ピンク', 'pink'], ['ホワイト', 'white']];

/* ---------- 状態 ---------- */
const st = {
  token: null, tokenExp: 0, tokenClient: null, demo: !CFG.CLIENT_ID,
  data: load(LS.cache, { profile: {}, schools: [], study: [], advice: [], proposals: [], yoko: [], backup: [] }),
  queue: load(LS.queue, []),
  meta: load(LS.meta, { lastRead: null, lastWrite: null, lastError: null }),
  tab: localStorage.getItem(LS.tab) || 'home',
  onboard: 0, draft: null, noise: null
};
function load(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }
function save(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const nowStr = () => { const d = new Date(); return `${ymd(d)} ${hm(d)}:${pad(d.getSeconds())}`; };
const device = () => /iPad/.test(navigator.userAgent) ? 'iPad' : /iPhone/.test(navigator.userAgent) ? 'iPhone' : /Mac/.test(navigator.userAgent) ? 'Mac' : 'その他';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const wd = '日月火水木金土';
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2600); }
function serialToDate(v) { // シートの日付（シリアル値 or 文字列）→ Date
  if (v === '' || v == null) return null;
  if (typeof v === 'number') return new Date(Math.round((v - 25569) * 864e5) + new Date().getTimezoneOffset() * 6e4);
  const m = String(v).match(/(\d{4})[\/\-.年](\d{1,2})[\/\-.月](\d{1,2})/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
}
const md = d => d ? `${d.getMonth() + 1}/${d.getDate()}（${wd[d.getDay()]}）` : '';

/* ---------- 認証（Google Identity Services） ---------- */
function initAuth() {
  if (st.demo || !window.google?.accounts?.oauth2) return false;
  if (!st.tokenClient) st.tokenClient = google.accounts.oauth2.initTokenClient({
    client_id: CFG.CLIENT_ID, scope: SCOPE,
    callback: r => {
      if (r.error) { toast('ログインできませんでした'); return; }
      st.token = r.access_token; st.tokenExp = Date.now() + (r.expires_in - 60) * 1000;
      localStorage.setItem(LS.session, '1');
      syncAll();
    }
  });
  return true;
}
function signIn(silent) { if (!initAuth()) { toast('ログイン部品を読み込み中です。少し待って再度押してください'); return; } st.tokenClient.requestAccessToken({ prompt: silent ? '' : 'select_account' }); }
const authed = () => st.token && Date.now() < st.tokenExp;

/* ---------- Sheets API ---------- */
async function api(path, opt = {}) {
  const r = await fetch(API + CFG.SHEET_ID + path, { ...opt, headers: { Authorization: 'Bearer ' + st.token, 'Content-Type': 'application/json' } });
  if (!r.ok) { const t = await r.text(); throw new Error(r.status + ' ' + t.slice(0, 200)); }
  return r.json();
}
async function ensureSheets() {
  const meta = await api('?fields=sheets.properties(title,sheetId)');
  const have = new Set(meta.sheets.map(s => s.properties.title));
  const missing = Object.keys(SHEETS).filter(t => !have.has(t));
  if (!missing.length) return;
  const res = await api(':batchUpdate', { method: 'POST', body: JSON.stringify({ requests: missing.map(title => ({ addSheet: { properties: { title, gridProperties: { frozenRowCount: 1 } } } })) }) });
  const data = missing.map(t => t === '比較表' ? { range: '比較表!A1:B2', values: COMPARE_FORMULAS } : { range: `${t}!A1`, values: [SHEETS[t]] });
  await api('/values:batchUpdate', { method: 'POST', body: JSON.stringify({ valueInputOption: 'USER_ENTERED', data }) });
  const yid = res.replies.map(r => r.addSheet?.properties).find(p => p?.title === '要項データ')?.sheetId;
  if (yid != null) await api(':batchUpdate', { method: 'POST', body: JSON.stringify({ requests: [{ addConditionalFormatRule: { index: 0, rule: { ranges: [{ sheetId: yid, startRowIndex: 1, startColumnIndex: 0, endColumnIndex: 15 }], booleanRule: { condition: { type: 'CUSTOM_FORMULA', values: [{ userEnteredValue: `=AND($L2<>"",NOT(REGEXMATCH(TO_TEXT($L2),"${CFG.TARGET_YEAR}")))` }] }, format: { backgroundColor: { red: 0.99, green: 0.87, blue: 0.86 } } } } } }] }) });
}
async function readAll() {
  const ranges = ['受験校リスト!A6:Z205', 'プロフィール!A2:C50', '勉強記録!A2:H', 'アドバイス!A2:L', 'Claude提案!A2:I', '要項データ!A2:O', '保存状況!A2:D2', 'Claude依頼!A2:I', '手続き進捗!A2:I'];
  const q = ranges.map(r => 'ranges=' + encodeURIComponent(r)).join('&');
  const r = await api(`/values:batchGet?${q}&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER`);
  const v = i => r.valueRanges[i].values || [];
  const d = st.data;
  d.schools = v(0).map((x, i) => ({ row: i + 6, x })).filter(o => o.x[3]);
  d.profile = Object.fromEntries(v(1).filter(x => x[0]).map(x => [x[0], x[1] ?? '']));
  d.study = v(2).map(x => ({ id: x[0], date: x[1], start: x[2], min: +x[3] || 0, subj: x[4], kind: x[5], memo: x[6] }));
  d.advice = v(3).map(x => ({ id: x[0], show: x[1], theme: x[2], body: x[3], title: x[4], url: x[5], ch: x[6], views: x[7], pub: x[8], checked: x[9], why: x[10], when: x[11] }));
  d.proposals = v(4).map((x, i) => ({ row: i + 2, date: x[0], univ: x[1], fac: x[2], dep: x[3], way: x[4], why: x[5], url: x[6], state: x[7] || '未確認' }));
  d.yoko = v(5).map(x => ({ univ: x[0], fac: x[1], dep: x[2], way: x[3], item: x[4], val: x[5], note: x[6], url: x[7], doc: x[8], page: x[9], pdf: x[10], year: x[11], checked: x[12], who: x[13], state: x[14] }));
  d.backup = v(6)[0] || [];
  d.requests = v(7).map((x, i) => ({ row: i + 2, id: x[0], at: x[1], univ: x[2], fac: x[3], memo: x[4], state: x[5] || '未対応', answer: x[6], done: x[7] }));
  d.procs = v(8).map(x => ({ key: x[0], item: x[4], due: x[5], done: x[6] })).filter(o => o.key);
  save(LS.cache, d);
  st.meta.lastRead = nowStr(); save(LS.meta, st.meta);
}

/* ---------- 書き込み（送信待ちキュー：成功するまで端末に残す） ---------- */
function enqueue(op) {
  op.id = uid(); op.at = nowStr(); op.dev = device();
  if (!st.demo) { st.queue.push(op); save(LS.queue, st.queue); } // デモは端末内表示のみ
  applyLocal(op); render(); flush();
}
function applyLocal(op) { // 送信前でも画面に即反映
  const d = st.data;
  if (op.type === 'study') d.study.push(op.rec);
  if (op.type === 'request') (d.requests ||= []).push({ ...op.req, at: op.at, state: '送信待ち' });
  if (op.type === 'profile') d.profile = { ...op.profile };
  if (op.type === 'proposal') { const p = d.proposals.find(p => p.row === op.row); if (p) p.state = op.state; }
  if (op.type === 'proc') { d.procs ||= []; const o = d.procs.find(o => o.key === op.p.key && o.item === op.p.item); if (o) o.done = op.p.done; else d.procs.push({ ...op.p }); }
  if (op.type === 'status') { const o = d.schools.find(o => o.row === op.row); if (o) o.x[20] = op.state; }
  save(LS.cache, d);
}
let flushing = false;
async function flush() {
  if (flushing || st.demo || !st.queue.length || !navigator.onLine) return;
  if (!authed()) return;
  flushing = true;
  try {
    while (st.queue.length) {
      const op = st.queue[0];
      await send(op);
      await api('/values/' + encodeURIComponent('変更履歴!A1') + ':append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS', { method: 'POST', body: JSON.stringify({ values: [[op.at, op.type, op.target || '', op.summary || '', op.dev]] }) });
      st.queue.shift(); save(LS.queue, st.queue);
      st.meta.lastWrite = nowStr(); st.meta.lastError = null; save(LS.meta, st.meta);
    }
  } catch (e) { st.meta.lastError = nowStr() + ' ' + e.message; save(LS.meta, st.meta); }
  flushing = false; render();
}
async function send(op) {
  const app = (range, values) => api('/values/' + encodeURIComponent(range) + ':append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS', { method: 'POST', body: JSON.stringify({ values }) });
  const put = (range, values) => api('/values/' + encodeURIComponent(range) + '?valueInputOption=USER_ENTERED', { method: 'PUT', body: JSON.stringify({ values }) });
  if (op.type === 'request') { const r = op.req; return app('Claude依頼!A1', [[r.id, op.at, r.univ, r.fac, r.memo, '未対応', '', '', op.dev]]); }
  if (op.type === 'study') { const r = op.rec; return app('勉強記録!A1', [[r.id, r.date, r.start, r.min, r.subj, r.kind, r.memo, op.dev]]); }
  if (op.type === 'profile') {
    const rows = Object.entries(op.profile).map(([k, v]) => [k, v, op.at]);
    while (rows.length < 49) rows.push(['', '', '']); // 古い行を確実に上書き
    return put('プロフィール!A2:C50', rows);
  }
  if (op.type === 'status') return put(`受験校リスト!U${op.row}`, [[op.state]]);
  if (op.type === 'proc') {
    const q = op.p, r = await api('/values/' + encodeURIComponent('手続き進捗!A2:E'));
    const i = (r.values || []).findIndex(x => x[0] === q.key && x[4] === q.item);
    const row = [q.key, q.univ, q.fac, q.way, q.item, q.due || '', q.done || '', '', op.dev];
    return i >= 0 ? put(`手続き進捗!A${i + 2}:I${i + 2}`, [row]) : app('手続き進捗!A1', [row]);
  }
  if (op.type === 'proposal') {
    await put(`Claude提案!H${op.row}:I${op.row}`, [[op.state, op.at.slice(0, 10)]]);
    if (op.state === '採用') { // 受験校リストの空き行（大学名が空の最初の行）へ「検討中」で追加
      const r = await api('/values/' + encodeURIComponent('受験校リスト!D6:D205'));
      const vals = r.values || []; let i = vals.findIndex(x => !x[0]); if (i < 0) i = vals.length;
      if (i >= 200) throw new Error('受験校リストが満杯です');
      const row = 6 + i, p = op.p;
      await put(`受験校リスト!D${row}:G${row}`, [[p.univ, p.fac, p.dep, p.way]]);
      await put(`受験校リスト!U${row}`, [['検討中']]);
      await put(`受験校リスト!X${row}`, [['Claude提案から採用 ' + op.at.slice(0, 10)]]);
    }
  }
}
async function syncAll() {
  if (st.demo) return;
  if (!authed()) { render(); return; }
  try { await ensureSheets(); await flush(); await readAll(); toast('最新の状態に更新しました'); }
  catch (e) { st.meta.lastError = nowStr() + ' ' + e.message; save(LS.meta, st.meta); toast('更新に失敗しました（端末内の記録は保持されています）'); }
  render();
}
window.addEventListener('online', () => { if (authed()) flush(); });

/* ---------- 描画 ---------- */
function header(title, right = '') {
  const d = new Date();
  $('#top').innerHTML = `<div><p class="date">${d.getMonth() + 1}月${d.getDate()}日（${wd[d.getDay()]}）</p><h1>${esc(title)}</h1></div>${right}`;
}
function countTarget() { const p = st.data.profile; return { name: p.カウント名 || '共通テスト', date: p.カウント日 || CFG.EXAM_DATE }; }
function examCount() {
  const t = countTarget();
  const days = Math.ceil((new Date(String(t.date).slice(0, 10) + 'T00:00:00') - new Date(ymd(new Date()) + 'T00:00:00')) / 864e5);
  return days >= 0 && !isNaN(days) ? `<button class="count plain" onclick="go('settings')" aria-label="カウントダウンの設定"><p>${esc(t.name)}まで</p><b>${days}<span style="font-size:14px">日</span></b></button>` : '';
}
function render() {
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === st.tab));
  const needOnboard = (!st.data.profile['登録日'] && !localStorage.getItem('jn_viewer')) || st.editing;
  $('#tabs').style.display = needOnboard ? 'none' : '';
  if (!st.demo && !authed() && !localStorage.getItem(LS.session)) return renderLogin();
  if (needOnboard) return renderOnboard();
  $('#view').className = 'v-' + st.tab + (st.tab === 'cal' ? ' cal-' + calView : '');
  ({ home: renderHome, cal: renderCal, plan: renderPlan, find: renderFind, focus: renderFocus, settings: renderSettings })[st.tab]();
}
function syncBadge() {
  const q = st.queue.length;
  const cls = st.demo ? 'off' : q ? 'wait' : 'ok';
  const txt = st.demo ? 'デモ表示（保存されません）' : q ? `送信待ち ${q}件` : `保存済み ${st.meta.lastWrite || st.meta.lastRead || ''}`;
  const login = !st.demo && !authed() ? ` <button class="plain" onclick="signIn(true)">再接続</button>` : '';
  return `<p class="muted" style="margin:0"><span class="status-dot ${cls === 'ok' ? '' : cls}"></span>${esc(txt)}${login} <button class="plain" onclick="go('settings')">保存状況 ›</button></p>`;
}
function renderLogin() {
  header('受験ナビ');
  $('#tabs').style.display = 'none';
  $('#view').innerHTML = `<section class="card"><h2>はじめに</h2>
    <p>受験予定と勉強の記録は、Googleドライブの受験管理シートに保存します。端末を替えても、アプリを消しても記録は残ります。</p>
    <button onclick="signIn(false)">Googleでログイン</button>
    <p class="muted">家族で共有しているGoogleアカウントでログインしてください。</p></section>`;
}
/* 初回登録（6ステップ） */
function renderOnboard() {
  header('はじめの設定');
  const p = st.draft ||= load('jn_draft', null) || { 受講科目: [], 共テ科目: [], 志望系統: [], 志望校: '', 目標時間: '4' };
  save('jn_draft', p);
  const s = st.onboard, steps = `<div class="steps">${[0, 1, 2, 3, 4, 5].map(i => `<i class="${i <= s ? 'on' : ''}"></i>`).join('')}</div>`;
  const chips = (key, list) => `<div class="chips">${list.map(x => `<button type="button" class="chip ${p[key].includes(x) ? 'on' : ''}" data-k="${esc(key)}" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>`;
  const body = [
    `<h2>1. いま勉強している科目</h2><p class="muted">塾・学校で受講している科目をすべて選んでください。</p>${chips('受講科目', SUBJECTS)}`,
    `<h2>2. 共通テストで受ける科目</h2><p class="muted">未定なら、いま受ける予定のものを選んでください。後で変更できます。</p>${chips('共テ科目', KYOTSU)}`,
    `<h2>3. 興味のある学部系統</h2>${chips('志望系統', FIELDS)}`,
    `<h2>4. いま考えている志望校</h2><p class="muted">大学名・学部を1行に1つ。未定でも空欄でかまいません。</p><textarea rows="5" oninput="st.draft['志望校']=this.value" placeholder="例）○○大学 法学部">${esc(p.志望校)}</textarea>`,
    `<h2>5. 1日の勉強時間の目標</h2><select onchange="st.draft['目標時間']=this.value">${[2, 3, 4, 5, 6, 7, 8, 9, 10].map(h => `<option ${String(h) === p.目標時間 ? 'selected' : ''} value="${h}">${h}時間</option>`).join('')}</select>`,
    `<h2>6. 確認</h2>${['受講科目', '共テ科目', '志望系統'].map(k => `<p><b>${k}</b><br>${esc(p[k].join('、') || '未選択')}</p>`).join('')}<p><b>志望校</b><br>${esc(p.志望校 || '未入力').replace(/\n/g, '<br>')}</p><p><b>目標</b> 1日${esc(p.目標時間)}時間</p><p class="muted">「登録」でシートの「プロフィール」に保存し、変更履歴にも残ります。</p>`
  ][s];
  $('#view').innerHTML = `<section class="card">${steps}${body}<div style="display:flex;gap:8px;margin-top:16px">${st.editing && !s ? '<button class="ghost" onclick="st.editing=false;st.draft=null;render()">やめる</button>' : ''}${s ? '<button class="ghost" onclick="st.onboard--;render()">戻る</button>' : ''}<button type="button" style="flex:1" id="obNext">${s < 5 ? '次へ' : '登録'}</button></div></section>${st.editing ? '' : `<section class="card"><p class="muted" style="margin:0 0 8px">保護者の方：この設定は受験生本人が入力します。</p><button type="button" class="ghost" id="obViewer">保護者として見る（設定をスキップ）</button></section>`}`;
  $('#obNext').onclick = () => { if (s < 5) { st.onboard++; window.scrollTo(0, 0); render(); } else finishOnboard(); };
  const vb = $('#obViewer'); if (vb) vb.onclick = () => { localStorage.setItem('jn_viewer', '1'); st.draft = null; go('home'); toast('閲覧モードで表示しています（設定は本人が行います）'); };
  $('#view').querySelectorAll('.chip[data-k]').forEach(b => b.onclick = () => { const a = st.draft[b.dataset.k], v = b.dataset.v, i = a.indexOf(v); i < 0 ? a.push(v) : a.splice(i, 1); b.classList.toggle('on', i < 0); save('jn_draft', st.draft); });
}
function finishOnboard() {
  const p = st.draft, first = st.data.profile['登録日'] || ymd(new Date());
  const profile = { 受講科目: p.受講科目.join('、'), 共テ科目: p.共テ科目.join('、'), 志望系統: p.志望系統.join('、'), 志望校: p.志望校.trim().split('\n').filter(Boolean).join('、'), 目標時間: p.目標時間, 登録日: first, 更新日: ymd(new Date()) };
  enqueue({ type: 'profile', profile, target: 'プロフィール', summary: '初回登録・設定変更' });
  st.draft = null; localStorage.removeItem('jn_draft'); localStorage.removeItem('jn_viewer'); st.onboard = 0; st.editing = false; go('home'); toast(st.demo ? 'デモのため端末内のみに保存しました' : '登録しました');
}
function editProfile() {
  const p = st.data.profile, sp = k => (p[k] || '').split('、').filter(Boolean);
  st.draft = { 受講科目: sp('受講科目'), 共テ科目: sp('共テ科目'), 志望系統: sp('志望系統'), 志望校: (p.志望校 || '').split('、').join('\n'), 目標時間: String(p.目標時間 || 4) };
  st.editing = true; st.onboard = 0; render();
}
/* 予定の抽出（受験校リスト → 試験・出願締切・発表・手続） */
function events() {
  const ev = [];
  for (const { x } of st.data.schools) {
    if (x[20] === '辞退') continue;
    const name = `${x[3]} ${x[4] || ''}${x[6] ? '（' + x[6] + '）' : ''}`, tent = isTent(x);
    [[2, '試験', ''], [8, '出願締切', x[9] || ''], [10, '合格発表', ''], [11, '手続締切', '']].forEach(([c, k, sub]) => { const d = serialToDate(x[c]); if (d) ev.push({ d, k, name, sub, tent, x }); });
  }
  return ev.sort((a, b) => a.d - b.d);
}
function dkey(s) { return typeof s.date === 'number' ? ymd(serialToDate(s.date)) : String(s.date).slice(0, 10); }
function byDay() { const m = {}; for (const s of st.data.study) { const k = dkey(s); m[k] = (m[k] || 0) + s.min; } return m; }
function goalMin() { return (+st.data.profile.目標時間 || 4) * 60; }
function hmStr(m) { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return h ? `${h}時間${r ? r + '分' : ''}` : `${r}分`; }
function remainText(done, goal) { return done >= goal ? `今日の目標に到達${done > goal ? `（+${hmStr(done - goal)}）` : ''}` : `目標まであと${hmStr(goal - done)}`; }
function ring(done, goal) {
  const r = 52, c = 2 * Math.PI * r, f = Math.min(1, done / goal), over = done >= goal;
  return `<svg class="ring" viewBox="0 0 128 128" aria-hidden="true"><circle cx="64" cy="64" r="${r}" fill="none" stroke="var(--line)" stroke-width="12"/>
  <circle cx="64" cy="64" r="${r}" fill="none" stroke="${over ? 'var(--ok)' : 'var(--pri)'}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${c * f} ${c}" transform="rotate(-90 64 64)"/>
  <text x="64" y="62" text-anchor="middle" font-size="24" font-weight="700" fill="var(--ink)">${Math.round(f * 100)}%</text><text x="64" y="84" text-anchor="middle" font-size="12" fill="var(--sub)">目標比</text></svg>`;
}
/* 科目の色（科目ごとに固定） */
const SUBJ_COLORS = ['#3346D3', '#F97316', '#10B981', '#8B5CF6', '#EAB308', '#EC4899', '#0EA5E9', '#64748B', '#14B8A6', '#B45309', '#6366F1', '#DC2626', '#84CC16', '#A855F7'];
function subjColor(n) { const i = SUBJECTS.indexOf(n); if (i >= 0) return SUBJ_COLORS[i % SUBJ_COLORS.length]; let h = 0; for (const c of String(n)) h = (h * 31 + c.charCodeAt(0)) % 997; return SUBJ_COLORS[h % SUBJ_COLORS.length]; }
const hh = m => (m / 60).toFixed(1);

/* ---------- 山登り（1時間＝250m、全員同じ速さ） ---------- */
const RATE = 250;
// [名前, 標高, 稜線（左→右の[x,y]、0〜100、yは上が0）, 山肌の色, 雪線（0〜1、山頂からの割合。0は雪なし）]
const MOUNTAINS = [
  ['高尾山', 599, [[0, 100], [18, 72], [36, 50], [48, 40], [58, 42], [74, 62], [100, 100]], '#4F9A5E', 0],
  ['筑波山', 877, [[0, 100], [22, 60], [36, 34], [44, 30], [50, 44], [60, 26], [68, 30], [82, 64], [100, 100]], '#3F8C55', 0],
  ['丹沢・大山', 1252, [[0, 100], [26, 58], [42, 32], [50, 24], [58, 32], [76, 60], [100, 100]], '#3E7F56', 0],
  ['伯耆大山', 1729, [[0, 100], [16, 64], [30, 42], [40, 32], [46, 26], [54, 30], [62, 24], [70, 34], [84, 62], [100, 100]], '#56785A', 0],
  ['磐梯山', 1816, [[0, 100], [22, 56], [40, 28], [48, 22], [54, 26], [58, 40], [70, 46], [86, 66], [100, 100]], '#4E7656', 0],
  ['赤城山', 1828, [[0, 100], [14, 66], [28, 46], [38, 34], [46, 38], [56, 28], [64, 36], [78, 52], [100, 100]], '#5A7A4E', 0],
  ['石鎚山', 1982, [[0, 100], [24, 62], [38, 38], [46, 22], [52, 18], [58, 30], [74, 56], [100, 100]], '#607466', 0],
  ['浅間山', 2568, [[0, 100], [30, 44], [42, 28], [46, 25], [56, 25], [60, 28], [72, 44], [100, 100]], '#7A6650', 0],
  ['立山', 3003, [[0, 100], [16, 58], [30, 38], [42, 28], [50, 22], [58, 26], [70, 32], [84, 50], [100, 100]], '#6E7480', .25],
  ['乗鞍岳', 3026, [[0, 100], [18, 60], [34, 38], [46, 28], [52, 24], [60, 28], [76, 44], [100, 100]], '#727884', .22],
  ['槍ヶ岳', 3180, [[0, 100], [22, 62], [38, 42], [44, 34], [48, 12], [52, 12], [56, 34], [66, 44], [82, 64], [100, 100]], '#6A6F7A', .3],
  ['奥穂高岳', 3190, [[0, 100], [14, 62], [26, 40], [34, 44], [42, 24], [48, 28], [54, 20], [62, 30], [70, 26], [84, 52], [100, 100]], '#676C78', .3],
  ['北岳', 3193, [[0, 100], [24, 58], [40, 34], [50, 18], [56, 22], [66, 36], [84, 62], [100, 100]], '#6B717D', .3],
  ['富士山', 3776, [[0, 100], [20, 62], [34, 38], [43, 22], [47, 19], [53, 19], [57, 22], [66, 38], [80, 62], [100, 100]], '#3B4FB8', .38],
  ['キナバル山', 4095, [[0, 100], [18, 60], [28, 40], [34, 28], [40, 34], [46, 20], [52, 28], [58, 18], [64, 26], [72, 36], [86, 62], [100, 100]], '#4A5A5C', 0],
  ['モンブラン', 4806, [[0, 100], [16, 64], [30, 42], [42, 26], [50, 22], [58, 24], [70, 36], [86, 60], [100, 100]], '#8C97B0', .6],
  ['キリマンジャロ', 5895, [[0, 100], [22, 54], [36, 32], [42, 26], [58, 26], [64, 32], [78, 54], [100, 100]], '#7B6146', .12],
  ['デナリ', 6190, [[0, 100], [14, 66], [28, 44], [40, 28], [48, 16], [54, 20], [64, 30], [80, 52], [100, 100]], '#7F8AA3', .55],
  ['アコンカグア', 6961, [[0, 100], [26, 56], [40, 30], [48, 14], [54, 18], [62, 34], [80, 58], [100, 100]], '#806C5A', .25],
  ['エベレスト', 8849, [[0, 100], [18, 62], [32, 40], [42, 30], [50, 10], [56, 22], [64, 28], [78, 48], [100, 100]], '#4B5163', .45]];
function climb(totalMin) {
  let left = totalMin / 60, i = 0;
  while (i < 5000) { const h = MOUNTAINS[i % MOUNTAINS.length][1] / RATE; if (left < h) break; left -= h; i++; }
  const m = MOUNTAINS[i % MOUNTAINS.length], need = m[1] / RATE, f = left / need;
  return { i, round: Math.floor(i / MOUNTAINS.length) + 1, m, name: m[0], height: m[1], f, alt: Math.round(m[1] * f), stage: Math.floor(f * 10),
    toStage: ((Math.floor(f * 10) + 1) / 10 * need - left) * 60, toTop: (need - left) * 60 };
}
function ridgeXY(pts, f) { // 左の麓から山頂までの稜線上で、高さの割合 f の地点
  const topY = Math.min(...pts.map(p => p[1])), ti = pts.findIndex(p => p[1] === topY), target = 100 - (100 - topY) * f;
  for (let k = 0; k < ti; k++) { const [x1, y1] = pts[k], [x2, y2] = pts[k + 1]; if (y2 <= target && y1 >= target) { const t = y1 === y2 ? 0 : (y1 - target) / (y1 - y2); return [x1 + (x2 - x1) * t, target]; } }
  return pts[ti];
}
function mtnSVG(m, w, h, opt = {}) { // 実際の山容を単純化したシルエット
  const [name, ht, pts, col, snow] = m, id = 'm' + Math.abs([...name].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7));
  const P = pts.map(([x, y]) => `${x / 100 * w},${y / 100 * h}`).join(' ');
  const topY = Math.min(...pts.map(p => p[1])), sl = topY + (100 - topY) * snow;
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".85"/><stop offset="1" stop-color="${col}"/></linearGradient>
    <clipPath id="${id}c"><polygon points="${P}"/></clipPath></defs><polygon points="${P}" fill="url(#${id})"/>
    ${snow ? `<rect x="0" y="0" width="${w}" height="${sl / 100 * h}" fill="#fff" opacity=".92" clip-path="url(#${id}c)"/>` : ''}
    <polygon points="${pts.filter((p, k) => k <= pts.findIndex(q => q[1] === topY)).map(([x, y]) => `${x / 100 * w},${y / 100 * h}`).join(' ')} ${pts.find(p => p[1] === topY)[0] / 100 * w},${h}" fill="#000" opacity=".08"/>`;
}
function mountainCard(extraMin = 0) {
  const all = st.data.study.reduce((a, s) => a + s.min, 0) + extraMin, c = climb(all), b = climb(Math.max(0, all - todayMin() - extraMin));
  const W = 340, H = 190, [px, py] = ridgeXY(c.m[2], c.f), X = px / 100 * W, Y = py / 100 * H;
  const trail = c.m[2].slice(0, c.m[2].findIndex(p => p[1] <= py) + 0).map(([x, y]) => `${x / 100 * W},${y / 100 * H}`).join(' ');
  const done = [...Array(c.i)].map((_, k) => MOUNTAINS[k % MOUNTAINS.length]), todayTop = c.i - b.i;
  const range = done.slice(-8), maxH = Math.max(...range.map(m => m[1]), 1);
  return `<section class="card mtn"><h2>山登り <small>${esc(c.name)} ${c.height.toLocaleString()}m${c.round > 1 ? '・' + c.round + '周目' : ''}<button class="plain xs" onclick="localStorage.setItem('jn_mtn','0');render()">非表示</button></small></h2>
  <svg viewBox="0 0 ${W} ${H}" aria-label="${esc(c.name)} ${c.stage}合目"><rect width="${W}" height="${H}" rx="14" fill="var(--sky)"/>${mtnSVG(c.m, W, H)}
  <polyline points="${trail} ${X},${Y}" fill="none" stroke="#FB923C" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 6"/>
  <circle cx="${X}" cy="${Y}" r="8" fill="#FB923C" stroke="#fff" stroke-width="3"/><text x="${X + (px > 60 ? -14 : 14)}" y="${Y + 5}" text-anchor="${px > 60 ? 'end' : 'start'}" font-size="13" font-weight="700" fill="#fff" stroke="#0006" stroke-width="3" paint-order="stroke">${c.stage}合目 ${c.alt.toLocaleString()}m</text></svg>
  <div class="mstat"><div><small>次の${c.stage + 1 < 10 ? (c.stage + 1) + '合目' : '山頂'}まで</small><b>${hmStr(Math.max(1, Math.ceil(c.toStage)))}</b></div><div><small>山頂まで</small><b>${hmStr(Math.ceil(c.toTop))}</b></div><div><small>今日</small><b>${todayTop ? todayTop + '山登頂' : '+' + (c.stage - b.stage) + '合目'}</b></div></div>
  ${range.length ? `<div class="peaks-h">登頂した山 <b>${done.length}</b></div><svg class="range" viewBox="0 0 ${Math.max(range.length, 5) * 60} 84">${range.map((m, k) => { const hh = 20 + 44 * m[1] / maxH; return `<g transform="translate(${k * 60},${64 - hh})"><svg width="60" height="${hh}" viewBox="0 0 60 ${hh}" preserveAspectRatio="none">${mtnSVG(m, 60, hh)}</svg></g><text x="${k * 60 + 30}" y="78" text-anchor="middle" font-size="10.5" fill="var(--sub)">${esc(m[0])}</text>`; }).join('')}</svg>` : ''}</section>`;
}

/* ---------- 科目別の積み上げ（日・週・累計） ---------- */
let stackMode = localStorage.getItem('jn_stack') || 'day', stackSel = null;
function stackCard() {
  const t = today0(), goal = goalMin(), study = st.data.study;
  const subjects = [...new Set(study.map(s => s.subj))];
  let cols = [], goalLine = null, title = '';
  if (stackMode === 'week') {
    const mon = new Date(t); mon.setDate(t.getDate() - ((t.getDay() + 6) % 7));
    for (let w = 7; w >= 0; w--) { const a = new Date(mon); a.setDate(mon.getDate() - w * 7); const b = new Date(a); b.setDate(a.getDate() + 6); cols.push({ a: ymd(a), b: ymd(b), lab: `${a.getMonth() + 1}/${a.getDate()}`, full: `${md(a)}〜${md(b)}` }); }
    goalLine = goal * 7; title = '直近8週';
  } else {
    const n = stackMode === 'sum' ? 30 : 14;
    for (let k = n - 1; k >= 0; k--) { const d = new Date(t); d.setDate(t.getDate() - k); cols.push({ a: ymd(d), b: ymd(d), lab: k % (n > 14 ? 5 : 2) === 0 ? `${d.getMonth() + 1}/${d.getDate()}` : '', full: md(d), wd: wd[d.getDay()] }); }
    goalLine = stackMode === 'day' ? goal : null; title = stackMode === 'sum' ? '直近30日の累計' : '直近14日';
  }
  cols.forEach(c => { c.v = {}; study.forEach(s => { const k = dkey(s); if (k >= c.a && k <= c.b) c.v[s.subj] = (c.v[s.subj] || 0) + s.min; }); c.tot = Object.values(c.v).reduce((x, y) => x + y, 0); });
  if (stackMode === 'sum') { const acc = {}; const before = {}; study.forEach(s => { if (dkey(s) < cols[0].a) before[s.subj] = (before[s.subj] || 0) + s.min; }); Object.assign(acc, before); cols.forEach(c => { for (const k in c.v) acc[k] = (acc[k] || 0) + c.v[k]; c.v = { ...acc }; c.tot = Object.values(acc).reduce((x, y) => x + y, 0); }); }
  const W = 340, PW = 304, H = 150, max = Math.max(goalLine ? goalLine * 1.15 : 0, ...cols.map(c => c.tot), 60), y = v => H - v / max * H;
  const n = cols.length, bw = Math.max(6, PW / n * (stackMode === 'sum' ? .9 : .62)), step = PW / n;
  const order = subjects.sort((a, b) => cols.reduce((s, c) => s + (c.v[b] || 0), 0) - cols.reduce((s, c) => s + (c.v[a] || 0), 0));
  const sel = stackSel != null && stackSel < n ? stackSel : n - 1;
  const bars = cols.map((c, i) => { let acc = 0; const x = i * step + (step - bw) / 2;
    const segs = order.filter(k => c.v[k]).map(k => { const h = c.v[k] / max * H; acc += c.v[k]; return `<rect x="${x}" y="${y(acc)}" width="${bw}" height="${h}" fill="${subjColor(k)}"/>`; }).join('');
    return `<g class="bcol ${i === sel ? 'sel' : ''}" data-i="${i}"><rect x="${i * step}" y="0" width="${step}" height="${H + 18}" fill="transparent"/>${segs}${c.lab !== undefined ? `<text x="${x + bw / 2}" y="${H + 14}" text-anchor="middle" font-size="10" fill="${i === sel ? 'var(--ink)' : 'var(--sub)'}">${c.lab}</text>` : ''}</g>`; }).join('');
  const c = cols[sel], items = order.filter(k => c.v[k]);
  return `<section class="card"><h2>科目別の積み上げ <small>${title}</small></h2>
  <div class="seg sm">${[['day', '日'], ['week', '週'], ['sum', '累計']].map(([k, l]) => `<button class="${stackMode === k ? 'on' : ''}" onclick="stackMode='${k}';stackSel=null;localStorage.setItem('jn_stack','${k}');render()">${l}</button>`).join('')}</div>
  <svg viewBox="0 0 ${W} ${H + 20}" class="stack-svg" id="stackSvg">${goalLine ? `<line x1="0" x2="${PW}" y1="${y(goalLine)}" y2="${y(goalLine)}" stroke="var(--sub)" stroke-dasharray="4 4"/><text x="${PW + 4}" y="${y(goalLine) + 4}" font-size="10" fill="var(--sub)">${hh(goalLine)}h</text>` : ''}${bars}</svg>
  <div class="row"><b>${c.full}</b><b>${hmStr(c.tot)}</b></div>
  <div class="legend">${items.length ? items.map(k => `<span><i style="background:${subjColor(k)}"></i>${esc(k)} ${hh(c.v[k])}h</span>`).join('') : '<span>記録なし</span>'}</div>
</section>`;
}
function bindStack() { const s = $('#stackSvg'); if (s) s.querySelectorAll('.bcol').forEach(g => g.onclick = () => { stackSel = +g.dataset.i; render(); }); }
function todayMin() { const t = ymd(new Date()); return st.data.study.filter(s => String(s.date) === t || (typeof s.date === 'number' && ymd(serialToDate(s.date)) === t)).reduce((a, s) => a + s.min, 0); }

function renderHome() {
  header('今日', examCount());
  const today = new Date(ymd(new Date()) + 'T00:00:00');
  const up = events().filter(e => e.d >= today).slice(0, 5);
  const goal = (+st.data.profile.目標時間 || 4) * 60, done = todayMin();
  const adv = st.data.advice.filter(a => a.show === '表示');
  const a = adv.length ? adv[new Date().getDate() % adv.length] : null;
  const kindCls = k => k === '出願締切' || k === '手続締切' ? 'warn' : k === '試験' ? '' : 'gray';
  $('#view').innerHTML = `
  <section class="card"><h2>今日の勉強 <small>目標 ${goal / 60}時間</small></h2>
    <div class="today">${ring(done, goal)}<div><div class="big" style="text-align:left;margin:0">${Math.floor(done / 60)}<small style="font-size:16px">時間</small>${done % 60}<small style="font-size:16px">分</small></div>
    <p class="remain ${done >= goal ? 'ok' : ''}">${remainText(done, goal)}</p></div></div>
    <div style="display:flex;gap:8px;margin-top:12px"><button style="flex:1" onclick="go('focus')">${session() ? '計測中の画面へ' : '勉強を始める'}</button></div></section>
  ${localStorage.getItem('jn_mtn') === '1' ? mountainCard() : ''}${stackCard()}
  <section class="card"><h2>近い予定 <small><a href="#" onclick="go('cal');return false">すべて</a></small></h2>
    ${up.length ? up.map(e => evLine(e, true)).join('') : '<p class="muted">受験校リストに日程を入れると、ここに表示されます。</p>'}</section>
  ${a ? `<section class="card"><h2>${esc(a.theme || 'ヒント')} <small>確認済み ${esc(a.checked)}</small></h2><p style="margin:0 0 8px">${esc(a.body)}</p>
    <p class="src muted">出典：<a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.title)}</a>（${esc(a.ch)}${a.views ? '・再生' + esc(a.views) : ''}）</p></section>` : ''}
  <section class="card">${syncBadge()}</section>`;
  bindStack();
}
/* ---------- 受験校・手続き ---------- */
function isTent(x) { return !x[20] || x[20] === '検討中'; }
function skey(x) { return [x[3], x[4], x[5], x[6]].map(v => v || '').join('｜'); }
function today0() { return new Date(ymd(new Date()) + 'T00:00:00'); }
function daysTo(d) { return d ? Math.round((d - today0()) / 864e5) : null; }
function limTag(d, pre = '') { const n = daysTo(d); if (n == null) return ''; if (n < 0) return `<span class="lim past">${pre}${md(d)} 済</span>`; return `<span class="lim ${n <= 7 ? 'u' : n <= 14 ? 's' : ''}">${pre}${n === 0 ? '今日' : 'あと' + n + '日'}</span>`; }
function procList(x) {
  const D = c => serialToDate(x[c]), apply = D(8), exam = D(2), ann = D(10), proc = D(11), kind = x[9] ? `（${x[9]}）` : '';
  const before = (d, n) => { if (!d) return null; const t = new Date(d); t.setDate(t.getDate() - n); return t; };
  const kyotsu = x[1] === '共テ利用';
  return [['募集要項を入手', apply], ['出願登録', apply], ['検定料の支払い', apply], [`出願書類の提出${kind}`, apply],
    ...(kyotsu ? [] : [['受験票を印刷・確認', before(exam, 3)]]), ['合格発表を確認', ann], ['入学手続（合格した場合）', proc]].map(([item, due]) => ({ item, due }));
}
function procState(x) {
  const key = skey(x), list = procList(x), done = st.data.procs || [];
  list.forEach(p => { const o = done.find(o => o.key === key && o.item === p.item); p.done = o && o.done ? o.done : ''; });
  const n = list.filter(p => p.done).length, next = list.find(p => !p.done);
  return { key, list, n, next };
}
function toggleProc(i) {
  const o = st.data.schools.find(o => skey(o.x) === st.procOf); if (!o) return;
  const s = procState(o.x), p = s.list[i], x = o.x;
  enqueue({ type: 'proc', p: { key: s.key, univ: x[3], fac: x[4] || '', way: x[6] || '', item: p.item, due: p.due ? ymd(p.due) : '', done: p.done ? '' : ymd(new Date()) }, target: '手続き進捗', summary: `${x[3]} ${p.item} ${p.done ? '未完了に戻す' : '完了'}` });
}
function setDecided(row) { enqueue({ type: 'status', row, state: '確定', target: '受験校リスト', summary: `${row}行目を確定` }); toast('決定にしました'); }
function schoolName(x) { return `${x[3]} ${x[4] || ''}${x[5] ? ' ' + x[5] : ''}`; }

/* ---------- 塾提出A票（紙の様式を再現） ---------- */
const RANKS_A = [['MI', 72.5], ['M', 70], ['0', 67.5], ['1', 65], ['2', 62.5], ['3', 60], ['4', 57.5], ['5', 55], ['6', 52.5], ['7', 50], ['8', 47.5], ['9', 45], ['10', 42.5], ['11', 40], ['12', 37.5], ['13', 35], ['BF', -1e9]];
const A_SCALE = [[1, '', ''], [2, '90.0', '70'], [2, '80.0', '65'], [2, '70.0', '60'], [2, '60.0', '55'], [2, '50.0', '50'], [2, '40.0', '45'], [2, '30.0', '40'], [2, '<span class="vt">（共通テスト得点率）</span>', '<span class="vt">（偏差値）</span>']];
// [表示名, 共テで○にする登録値, 2次・一般で○にする登録値, 共テ欄が黒塗り]
const A_SUBJ1 = [['英語', [['英語', ['英語R'], ['英語']], ['リスニング', ['英語L'], []]]], ['数学', [['数Ⅰ', [], []], ['数ⅠA', ['数学IA'], ['数学IA']], ['数Ⅱ', [], []], ['数ⅡBC', ['数学IIBC'], ['数学IIBC']], ['数Ⅲ', [], [], 1]]],
  ['国語', [['現代文', ['国語'], ['現代文']], ['古文', ['国語'], ['古文']], ['漢文', ['国語'], ['漢文']]]], ['情報', [['情報Ⅰ', ['情報I'], ['情報']]]], ['その他', [['小論文', [], ['小論文'], 1], ['実技', [], [], 1]]]];
const A_SUBJ2 = [['理科', ['物理基礎', '化学基礎', '生物基礎', '地学基礎', '物理', '化学', '生物', '地学'].map(s => [s, [], []])],
  ['地歴公民', [['地理総合・地理探究', ['地理総合,地理探究'], ['地理']], ['歴史総合・日本史探究', ['歴史総合,日本史探究'], ['日本史']], ['歴史総合・世界史探究', ['歴史総合,世界史探究'], ['世界史']],
    ['地理総合/歴史総合/公共', ['地理総合/歴史総合/公共'], []], ['公共・倫理', ['公共,倫理'], ['倫理']], ['公共・政治・経済', ['公共,政治・経済'], ['政治・経済']]]]];
const A_CHECK = ['受験科目（国語の範囲、数学BCや Ⅲの範囲、理科（基礎）、歴史総合など）', '通うキャンパス（学年別で確認、通学時間の計算など）', '出願締切日（消印、当日必着など）', '受験日', '入学手続き締切日（一次〆切など）', '合格発表日', '出願条件（英語外部試験のスコアなど）', '取得可能な資格・免許'];
const A_INFO = [['adv', 'アドバイザー名'], ['kosha', '校舎名'], ['school', '出身・在籍高校名'], ['no', 'マナビス生番号'], ['tel', '電話番号（本人）'], ['name', '氏名'], ['tel2', '電話番号（保護者）']];
function aLoad() { try { return JSON.parse(st.data.profile['A票'] || '{}') || {}; } catch (e) { return {}; } }
function aKey(x) { return [x[3], x[4], x[5], x[6]].join('|'); }
function placeA() {
  const year = +CFG.TARGET_YEAR, start = new Date(year, 0, 24), end = new Date(year, 1, 28);
  const live = st.data.schools.filter(o => o.x[20] !== '辞退').map(o => o.x);
  const n = v => v === '' || v == null || isNaN(v) ? 999 : +v, dn = v => { const d = serialToDate(v); return d ? +d : 9e15; };
  const kyotsu = live.filter(x => x[1] === '共テ利用').sort((a, b) => dn(a[8]) - dn(b[8]) || n(a[15]) - n(b[15]));
  const other = live.filter(x => x[1] !== '共テ利用').sort((a, b) => dn(a[2]) - dn(b[2]) || n(a[15]) - n(b[15]));
  const by = {}, extra = [], k = d => `${d.getMonth()}-${d.getDate()}`;
  for (const x of other) {
    const d = serialToDate(x[2]);
    if (!d || d < start || d > new Date(year, 1, 28, 23)) { extra.push({ x, d }); continue; }
    (by[k(d)] ||= []).push(x);
  }
  const days = []; // 同じ日に複数あれば、その日の列を増やす
  for (const d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) { const l = by[k(d)] || []; days.push({ d: new Date(d), xs: l.length ? l : [null] }); }
  return { kyotsu, days, extra };
}
let aEdit = false;
function paperA() {
  const p = placeA(), K = Math.max(10, p.kyotsu.length), E = Math.max(2, p.extra.length), Y = +CFG.TARGET_YEAR, A = aLoad();
  const dd = v => { const d = serialToDate(v); return d ? `${d.getMonth() + 1}/${d.getDate()}` : ''; };
  const cols = [...Array(K)].map((_, i) => ({ kind: 'k', x: p.kyotsu[i] }))
    .concat(p.days.flatMap(g => g.xs.map((x, j) => ({ kind: 'd', d: g.d, x, first: j === 0, last: j === g.xs.length - 1, n: g.xs.length }))))
    .concat([...Array(E)].map((_, i) => ({ kind: 'e', ...(p.extra[i] || {}) })));
  const cc = c => [c.x && isTent(c.x) ? 'tentc' : '', c.kind === 'd' && c.n > 1 && !c.last ? 'same' : ''].join(' ');
  const dcls = d => d.getDay() === 0 ? ' sun' : d.getDay() === 6 ? ' sat' : '';
  const head = cols.map((c, i) => {
    if (c.kind === 'k') return i === 0 ? `<th class="kh" colspan="${K}">共通テスト利用入試<br>（私立大学）</th>` : '';
    if (c.kind === 'd') return c.first ? `<th class="dh${dcls(c.d)}"${c.n > 1 ? ` colspan="${c.n}"` : ''}>${c.d.getDate() === 1 ? `<i>${c.d.getMonth() + 1}/</i>` : ''}${c.d.getDate()}<br><small>${wd[c.d.getDay()]}</small></th>` : '';
    return `<th class="dh${c.d ? dcls(c.d) : ''}"><i>${c.d ? c.d.getMonth() + 1 : 3}/</i>${c.d ? `${c.d.getDate()}<br><small>${wd[c.d.getDay()]}</small>` : ''}</th>`;
  }).join('');
  const vt = s => `<span class="vt">${esc(s || '')}</span>`;
  const tds = f => cols.map(c => `<td class="${cc(c)}">${c.x ? f(c) : ''}</td>`).join('');
  const row = (label, f, cls = '', lc = '') => `<tr class="${cls}"><th class="rl ${lc}" colspan="4">${label}</th>${tds(f)}</tr>`;
  const score = x => { const v = x[12] !== '' && x[12] != null && +x[12] ? +x[12] : x[13] !== '' && x[13] != null && +x[13] ? (+x[13] + 50) / 2 : NaN; return isNaN(v) ? -1 : RANKS_A.findIndex(r => v >= r[1]); };
  const R = RANKS_A.length;
  const rcell = (c, ri) => {
    const s = score(c.x); if (s < 0) return '';
    const mk = c.x[1] === '共テ利用' ? '○' : '●', o = c.x[15] !== '' && c.x[15] != null ? `(${esc(c.x[15])})` : '';
    if (ri === s) return `<b class="mk">${mk}</b>${s === R - 1 && o ? `<small class="ord">${o}</small>` : ''}`;
    return ri === s + 1 && o ? `<small class="ord">${o}</small>` : '';
  };
  let sc = 0; const scaleAt = {}; A_SCALE.forEach(a => { scaleAt[sc] = a; sc += a[0]; });
  const rankRows = RANKS_A.map(([r], ri) => `<tr class="rk">${ri === 0 ? `<th class="rk0" rowspan="${R}"><span class="vt">↓難易度（ランク）・得点率↑</span></th>` : ''}${scaleAt[ri] ? `<th class="sc" rowspan="${scaleAt[ri][0]}">${scaleAt[ri][1]}</th><th class="sc" rowspan="${scaleAt[ri][0]}">${scaleAt[ri][2]}</th>` : ''}<th class="rn">${r}</th>${tds(c => rcell(c, ri))}</tr>`).join('');
  // 入力欄（編集モードで入力、それ以外は表示）
  const inp = (path, v, cls = '') => aEdit ? `<input class="ai ${cls}" data-a="${path}" value="${esc(v ?? '')}">` : esc(v ?? '');
  const H = A.haiten || {}, HL = H.labels || [], HC = H.cells || {};
  const subjRows = [...Array(12)].map((_, i) => `<tr class="sj">${i === 0 ? `<th class="rk0" rowspan="12"><span class="vt">入試科目（配点）</span></th>` : ''}<th class="sjn" colspan="3">${inp(`haiten.labels.${i}`, HL[i])}</th>${tds(c => inp(`haiten.cells.${aKey(c.x)}.${i}`, (HC[aKey(c.x)] || [])[i], 'n'))}</tr>`).join('');
  const judge = ['全統共通テスト', '全統記述'].map((t, i) => `<tr class="jd">${i === 0 ? `<th class="rk0" rowspan="2"><span class="vt">模試判定</span></th>` : ''}<th class="sjn" colspan="3">${t}</th>${tds(c => (c.x[1] === '共テ利用') === (i === 0) ? esc(c.x[14] || '') : '')}</tr>`).join('');
  // 学習科目：登録内容から自動で○、編集モードでタップして変更
  const prof = st.data.profile, kt = (prof.共テ科目 || '').split('、'), jk = (prof.受講科目 || '').split('、'), SO = A.subj || {};
  const on = (s, t) => { const o = SO[s[0]]; return o && o[t] != null ? !!o[t] : (t === 'k' ? s[1] : s[2]).some(v => (t === 'k' ? kt : jk).includes(v)); };
  const sc1 = (s, t) => t === 'k' && s[3] ? '<td class="bk"></td>' : `<td${aEdit ? ` class="tg" onclick="aToggle('${s[0]}','${t}',${on(s, t) ? 0 : 1})"` : ''}>${on(s, t) ? '○' : ''}</td>`;
  const stbl = groups => { const all = groups.flatMap(g => g[1]); return `<table class="ap-subj"><tr><th class="lb">教科</th>${groups.map(([g, l]) => `<th colspan="${l.length}">${g}</th>`).join('')}</tr><tr class="nm"><th class="lb"><span class="vt">科目</span></th>${all.map(s => `<td><span class="vt">${s[0]}</span></td>`).join('')}</tr><tr><th class="lb">共テ</th>${all.map(s => sc1(s, 'k')).join('')}</tr><tr><th class="lb">2次</th>${all.map(s => sc1(s, 'j')).join('')}</tr></table>`; };
  const EK = A.eiken || [], M = A.moshi || {};
  const moshi = (t, k, blk) => { const m = M[k] || {}; return `<tr><th colspan="3">${t}</th><th colspan="2">総合1</th><th colspan="2">総合2</th><th>得点率</th></tr><tr><td colspan="3">${inp(`moshi.${k}.kai`, m.kai)}</td><td colspan="2">${inp(`moshi.${k}.s1`, m.s1)}</td><td colspan="2">${inp(`moshi.${k}.s2`, m.s2)}</td><td${blk ? ' class="bk"' : ''}>${blk ? '' : inp(`moshi.${k}.rate`, m.rate)}</td></tr><tr><th>科目</th>${[...Array(7)].map((_, i) => `<td>${inp(`moshi.${k}.subj.${i}`, (m.subj || ['英語'])[i] ?? (i ? '' : '英語'))}</td>`).join('')}</tr><tr><th>偏差値</th>${[...Array(7)].map((_, i) => `<td>${inp(`moshi.${k}.dev.${i}`, (m.dev || [])[i])}</td>`).join('')}</tr>`; };
  const CK = A.chk || [];
  const left = `<div class="ap-left"><div class="ap-sec"><div class="ap-h c">学習科目に○をつけてください<br>※共通テスト科目、2次・一般試験科目の<br>両方を記入して下さい。</div>${stbl(A_SUBJ1)}${stbl(A_SUBJ2)}</div>
  <div class="ap-sec"><div class="ap-c">《英語外部資格スコア》</div><table class="ap-blank"><tr><th>英語外部資格名</th><th>取得年月日</th><th>合否</th><th>総合</th><th>R</th><th>L</th><th>W</th><th>S</th></tr>${[0, 1, 2].map(r => `<tr>${[...Array(8)].map((_, i) => `<td>${inp(`eiken.${r}.${i}`, (EK[r] || [])[i])}</td>`).join('')}</tr>`).join('')}</table>
  <div class="ap-c">《模試成績》</div><table class="ap-blank ap-ms">${moshi('全統共通テスト模試', 'k')}${moshi('全統記述模試', 'w', 1)}</table></div>
  <div class="ap-sec ap-chk"><div class="ap-c c">《提出前に必ずご確認下さい》</div><div class="ap-box"><p>“${Y}年度大学募集要項”にて、保護者様・生徒様の目で必ず直接ご確認の上、受験校をお選びください。確認し次第、下記の□に“チェックを入れ”、期日までにご提出ください。</p>${A_CHECK.map((t, i) => `<label class="ck"><input type="checkbox" data-a="chk.${i}" ${CK[i] ? 'checked' : ''} ${aEdit ? '' : 'disabled'}> ${t}</label>`).join('')}<p>上記項目を含め、全大学募集要項で全出願において確認いたしました。</p><div class="sg">生徒様署名</div><div class="sg">保護者様署名</div></div></div></div>`;
  const IF = A.info || {};
  const top = `<div class="ap-top"><div class="ap-tl"><div class="ap-yr"><b>${Y - 1}年度</b></div><div>（A票）</div><div class="ap-title">受験予定カレンダー①</div></div>
  <div class="ap-note">《記入上の注意》<br>★この受験予定カレンダーは下書き用です。<br>　受験大学・受験を検討している大学も全て記入してください。<br>★受験科目・受験日程、取得可能資格等に関しては、<br>　必ず受験大学のHP等でご自身で調べてご記入ください。</div>
  <div class="ap-tr"><div class="ap-due"><span class="ap-act">${aEdit ? `<button class="ghost sm" onclick="aCancel()">取消</button><button class="sm" onclick="aSave()">保存</button>` : `<button class="ghost sm" onclick="aEdit=true;render()">編集</button>`}</span>提出締切日：　12月　15日</div><div class="ap-info">${A_INFO.map(([k, n]) => `<label><small>${n}</small>${aEdit ? `<input class="ai" data-a="info.${k}" value="${esc(IF[k] || '')}">` : `<b>${esc(IF[k] || '')}</b>`}</label>`).join('')}</div></div></div>`;
  const N = cols.length;
  return `<section class="card apaper${aEdit ? ' editing' : ''}">${top}<div class="ap-body">${left}
  <div class="ap-grid"><table class="ap-t" style="--n:${N}"><colgroup><col style="width:20px"><col style="width:30px"><col style="width:24px"><col style="width:26px">${'<col>'.repeat(N)}</colgroup>
  <tr class="hd"><th class="rl blk" colspan="4"><span class="vt">試験日</span></th>${head}</tr>
  ${row('<span class="vt">大学名</span>', c => vt(c.x[3]), 'tall', 'blk')}${row('<span class="vt">学部</span>', c => vt(c.x[4]), 'tall', 'blk')}${row('<span class="vt">学科</span>', c => vt(c.x[5]), 'tall', 'blk')}${row('<span class="vt">方式</span>', c => vt(c.x[6]), 'mid', 'blk')}
  ${row('地方試験地', c => esc(c.x[7] || ''), 'small')}${row('出願締切日', c => dd(c.x[8]), 'small')}${row('合格発表日', c => dd(c.x[10]), 'small')}${row('入学手続締切日', c => dd(c.x[11]), 'small')}
  ${rankRows}${subjRows}${judge}</table></div></div></section>`;
}
let aDraft = null;
function aCollect() {
  const A = aDraft || aLoad();
  document.querySelectorAll('.apaper [data-a]').forEach(el => {
    const ks = el.dataset.a.split('.'); let o = A;
    ks.slice(0, -1).forEach((k, i) => { o = o[k] ||= (/^\d+$/.test(ks[i + 1]) && k !== 'cells' ? [] : {}); });
    o[ks[ks.length - 1]] = el.type === 'checkbox' ? (el.checked ? 1 : 0) : el.value.trim();
  });
  return A;
}
function aToggle(name, t, v) { const A = aCollect(); ((A.subj ||= {})[name] ||= {})[t] = v; aDraft = A; st.data.profile = { ...st.data.profile, 'A票': JSON.stringify(A) }; render(); }
function aCancel() { aEdit = false; if (aDraft) { aDraft = null; st.data = load(LS.cache, st.data); } render(); }
function aSave() {
  const A = aCollect(); aDraft = null; aEdit = false;
  enqueue({ type: 'profile', profile: { ...st.data.profile, 'A票': JSON.stringify(A), 更新日: ymd(new Date()) }, target: 'プロフィール', summary: '塾提出A票の入力内容を保存' });
  render();
}

/* ---------- カレンダー（月・週・行・A票） ---------- */
function evLine(e, withDate) { // 種別バッジ（幅をそろえて左寄せ）｜名前｜あと○日（右寄せ）
  return `<div class="evl ${withDate ? '' : 'nod'} ${e.tent ? 'tentrow' : ''}">${withDate ? `<span class="evd"><span>${e.d.getMonth() + 1}/</span><b>${e.d.getDate()}</b><small>${wd[e.d.getDay()]}</small></span>` : ''}<span class="badge kb ${e.k.includes('締切') ? 'warn' : e.k === '試験' ? '' : 'gray'} ${e.tent ? 'tentb' : ''}">${e.k}${e.tent ? '<small>仮</small>' : ''}</span><span class="evn">${esc(e.name)}${e.sub ? ` <span class="muted">${esc(e.sub)}</span>` : ''}</span><span class="evr">${limTag(e.d)}</span></div>`;
}
let calView = localStorage.getItem('jn_calview') || 'row', calM = null, calW = null;
function dayRow(x, ev, t0, showMonth) { // 1日＝1行。日付と1件目を上でそろえ、同じ日の予定は下に並べる
  const es = ev.filter(e => +e.d === +x), dw = x.getDay(), hol = dw === 0 ? 'sun' : dw === 6 ? 'sat' : '';
  return `<div class="wday ${+x === +t0 ? 'tdrow' : ''} ${es.length ? '' : 'empty'} ${dw === 1 ? 'mon' : ''}"><span class="wdn ${hol}">${showMonth || x.getDate() === 1 ? `<em>${x.getMonth() + 1}月</em>` : ''}<b>${x.getDate()}</b><small>${wd[dw]}</small></span><div class="wev">${es.map(e => evLine(e)).join('')}</div></div>`;
}
function renderCal() {
  header('カレンダー', examCount());
  const ev = events(), t0 = today0();
  const seg = `<div class="seg">${[['month', '月'], ['week', '週'], ['row', '予定一覧'], ['ahyo', '塾提出A票']].map(([k, n]) => `<button class="${calView === k ? 'on' : ''}" onclick="calView='${k}';localStorage.setItem('jn_calview','${k}');render()">${n}</button>`).join('')}</div>`;
  const badge = e => `<span class="badge ${e.k.includes('締切') ? 'warn' : e.k === '試験' ? '' : 'gray'}">${e.k}</span>${e.tent ? ' <span class="badge gray">仮</span>' : ''}`;
  const evRow = e => `<div class="row ${e.tent ? 'tentrow' : ''}" style="${e.d < t0 ? 'opacity:.45' : ''}"><div>${badge(e)} ${esc(e.name)} <span class="muted">${esc(e.sub)}</span></div><div style="text-align:right;white-space:nowrap"><b>${md(e.d)}</b><br>${limTag(e.d)}</div></div>`;
  const empty = '<section class="card"><p class="muted">まだ日程がありません。受験校リスト（シート）に入力すると表示されます。</p></section>';
  let body = '';
  if (!ev.length) body = empty;
  else if (calView === 'month') { // 月曜始まり。広い画面では日付の中に予定名を表示
    if (!calM) { const n = ev.find(e => e.d >= t0) || ev[ev.length - 1]; calM = new Date(n.d.getFullYear(), n.d.getMonth(), 1); }
    const y = calM.getFullYear(), m = calM.getMonth(), first = (new Date(y, m, 1).getDay() + 6) % 7, last = new Date(y, m + 1, 0).getDate();
    const inM = ev.filter(e => e.d.getFullYear() === y && e.d.getMonth() === m);
    let g = [...'月火水木金土日'].map((d, i) => `<div class="h ${i === 5 ? 'sat' : i === 6 ? 'sun' : ''}">${d}</div>`).join('') + '<div class="pad"></div>'.repeat(first);
    for (let d = 1; d <= last; d++) {
      const es = inM.filter(e => e.d.getDate() === d), dow = new Date(y, m, d).getDay(), isT = +new Date(y, m, d) === +t0;
      g += `<div class="mc ${isT ? 'td' : ''}"><span class="mn ${dow === 0 ? 'sun' : dow === 6 ? 'sat' : ''}">${d}</span>${es.slice(0, 3).map(e => `<span class="me ${e.k === '試験' ? 'k-ex' : e.k.includes('締切') ? 'k-dl' : 'k-ot'} ${e.tent ? 'tentb' : ''}"><i>${e.k === '試験' ? '試' : e.k === '出願締切' ? '出' : e.k === '合格発表' ? '発' : '手'}</i><em>${esc(e.x[3].replace(/大学$/, ''))}</em></span>`).join('')}${es.length > 3 ? `<span class="more">+${es.length - 3}</span>` : ''}</div>`;
    }
    body = `<section class="card mcard"><h2><button class="plain" onclick="calM=new Date(${y},${m - 1},1);render()">‹</button>${y}年${m + 1}月<button class="plain" onclick="calM=new Date(${y},${m + 1},1);render()">›</button></h2><div class="month">${g}</div></section>
      <section class="card mlist">${inM.length ? inM.map(e => evLine(e, true)).join('') : '<p class="muted">予定なし</p>'}</section>`;
  } else if (calView === 'week') { // 月曜始まりで日付を途切れさせずに連続表示
    const mon = new Date(t0); mon.setDate(t0.getDate() - ((t0.getDay() + 6) % 7));
    const lastD = ev.reduce((m, e) => e.d > m ? e.d : m, t0), end = new Date(Math.max(+lastD, +t0 + 27 * 864e5)); end.setDate(end.getDate() + (7 - end.getDay()) % 7);
    let rows = '', d = new Date(mon);
    while (d <= end) { rows += dayRow(new Date(d), ev, t0, +d === +mon); d.setDate(d.getDate() + 1); }
    body = `<section class="card daylist">${rows}</section>`;
  } else if (calView === 'row') { // 予定のある日だけ
    const days = [...new Set(ev.filter(e => e.d >= t0).map(e => +e.d))].sort((x, y) => x - y);
    let prevM = -1;
    body = days.length ? `<section class="card daylist">${days.map(v => { const d = new Date(v), first = d.getMonth() !== prevM; prevM = d.getMonth(); return dayRow(d, ev, t0, first); }).join('')}</section>` : empty;
  } else if (window.matchMedia('(min-width:768px)').matches) {
    body = paperA();
  } else {
    const cols = st.data.schools.filter(o => o.x[20] !== '辞退' && serialToDate(o.x[2])).map(o => ({ x: o.x, d: serialToDate(o.x[2]) })).sort((a, b) => a.d - b.d);
    const tc = c => isTent(c.x) ? ' class="tentc"' : '';
    body = cols.length ? `<section class="card"><div class="tbl"><table class="ahyo"><tr><th>試験日</th>${cols.map(c => `<th${tc(c)}>${md(c.d)}</th>`).join('')}</tr>
      <tr><th>大学</th>${cols.map(c => `<td${tc(c)}>${esc(c.x[3])}</td>`).join('')}</tr><tr><th>学部</th>${cols.map(c => `<td${tc(c)}>${esc(c.x[4] || '')}</td>`).join('')}</tr>
      <tr><th>学科</th>${cols.map(c => `<td${tc(c)}>${esc(c.x[5] || '')}</td>`).join('')}</tr><tr><th>方式</th>${cols.map(c => `<td${tc(c)}>${c.x[1] === '共テ利用' ? '○' : '●'} ${esc(c.x[6] || '')}</td>`).join('')}</tr>
      <tr><th>あと</th>${cols.map(c => `<td${tc(c)}>${limTag(c.d)}</td>`).join('')}</tr></table></div>
      <p class="muted"><a href="https://docs.google.com/spreadsheets/d/${CFG.SHEET_ID}/edit" target="_blank" rel="noopener">印刷用（A票・紙様式）</a></p></section>` : empty;
  }
  $('#view').innerHTML = seg + body;
}
let planView = 'list';
function renderPlan() {
  header('戦略', examCount());
  const tabs = `<div class="chips" style="margin-bottom:4px"><button class="chip ${planView === 'list' ? 'on' : ''}" onclick="planView='list';render()">受験校</button><button class="chip ${planView === 'cmp' ? 'on' : ''}" onclick="planView='cmp';render()">要項比較</button></div>`;
  if (planView === 'list' && st.procOf) {
    const o = st.data.schools.find(o => skey(o.x) === st.procOf);
    if (o) { const x = o.x, ps = procState(x), ex = serialToDate(x[2]), tent = isTent(x);
      $('#view').innerHTML = `<section class="card"><button class="plain" onclick="st.procOf=null;render()">‹ 受験校の一覧</button><h2 style="margin-top:6px">${esc(schoolName(x))} ${tent ? '<span class="badge gray">仮</span>' : '<span class="badge ok">決定</span>'}</h2>
        <div class="row"><span class="muted">${esc(x[1] || '')} ${esc(x[6] || '')}</span><span>試験 ${ex ? md(ex) : '未定'} ${ex ? limTag(ex) : ''}</span></div>
        ${tent ? `<button style="width:100%;margin-top:8px" onclick="setDecided(${o.row})">決定にする</button>` : ''}</section>
        <section class="card"><h2>手続き <small>${ps.n}／${ps.list.length} 完了</small></h2><div class="bar"><i style="width:${ps.n / ps.list.length * 100}%"></i></div>
        ${ps.list.map((p, i) => `<button class="chk ${p.done ? 'd' : ''}" onclick="toggleProc(${i})"><i>${p.done ? '✓' : ''}</i><span>${esc(p.item)}</span><span class="r">${p.done ? `<span class="muted">${esc(String(p.done).slice(5).replace('-', '/'))} 完了</span>` : p.due ? `${md(p.due)} ${limTag(p.due)}` : '<span class="muted">期限未入力</span>'}</span></button>`).join('')}
</section>`;
      return; }
    st.procOf = null;
  }
  if (planView === 'list') {
    const live = st.data.schools.filter(o => o.x[20] !== '辞退'), dec = live.filter(o => !isTent(o.x)), ten = live.filter(o => isTent(o.x));
    const card = o => { const x = o.x, tent = isTent(x), ps = procState(x), ex = serialToDate(x[2]);
      return `<section class="card ${tent ? 'tent' : ''}"><div onclick="st.procOf='${esc(skey(x))}';render()" style="cursor:pointer"><h2><span>${esc(schoolName(x))} ${tent ? '<span class="badge gray">仮</span>' : '<span class="badge ok">決定</span>'}</span><small>${tent ? '試験 ' + (ex ? md(ex) : '未定') : ps.n + '／' + ps.list.length + ' 完了'}</small></h2>
      ${tent ? `<div class="row"><span class="muted">${esc(x[1] || '')} ${esc(x[6] || '')}${x[16] ? '・' + esc(x[16]) : ''}</span>${ex ? limTag(ex) : ''}</div>` : `<div class="bar"><i style="width:${ps.n / ps.list.length * 100}%"></i></div><div class="row"><span>次：${ps.next ? esc(ps.next.item) : 'すべて完了'}</span>${ps.next && ps.next.due ? `<span>${md(ps.next.due)} ${limTag(ps.next.due)}</span>` : ''}</div>`}</div>
      ${tent ? `<button class="ghost" style="margin-top:6px" onclick="setDecided(${o.row})">決定にする</button>` : ''}</section>`; };
    $('#view').innerHTML = tabs + (live.length ? `<p class="muted" style="margin:0 4px">決定 ${dec.length}校／仮置き ${ten.length}校</p>` + dec.map(card).join('') + ten.map(card).join('') : '<section class="card"><p class="muted">受験校リストが空です。「発見」の提案から採用するか、シートに入力してください。</p></section>');
    return;
  }
  if (false) {
    const rows = st.data.schools.map(o => o.x);
    $('#view').innerHTML = tabs + `<section class="card"><h2>受験校 <small>${rows.length}校</small></h2>${rows.length ? rows.map(x => `<div class="row"><div><b>${esc(x[3])}</b> ${esc(x[4] || '')} ${esc(x[5] || '')}<br><span class="muted">${esc(x[1] || '')} ${esc(x[6] || '')}</span></div><div style="text-align:right">${x[16] ? `<span class="badge ${x[16] === '安全校' ? 'ok' : x[16] === '目標校' ? 'warn' : ''}">${esc(x[16])}</span>` : ''}<br><span class="muted">${esc(x[20] || '')}</span></div></div>`).join('') : '<p class="muted">受験校リストが空です。「発見」の提案から採用するか、シートに入力してください。</p>'}</section>`;
    return;
  }
  const y = st.data.yoko;
  if (!y.length) { $('#view').innerHTML = tabs + `<section class="card"><p class="muted">要項データはまだありません。「発見」から「この大学を調べて」と依頼すると、Claudeが公式の最新要項から出典付きで登録します。</p></section>`; return; }
  const kOf = r => [r.univ, r.fac, r.dep, r.way].join('｜');
  const cols = []; const seen = new Map();
  y.forEach(r => { const k = kOf(r); if (!seen.has(k)) { seen.set(k, { k, univ: r.univ, fac: r.fac, dep: r.dep, way: r.way, pdf: r.pdf, url: r.url, doc: r.doc, year: r.year, states: new Set() }); cols.push(seen.get(k)); } seen.get(k).states.add(r.state || '未照合'); });
  let sel = load('jn_cmp', []).filter(k => seen.has(k));
  const ORDER = ['出願期間', '試験日', '合格発表日', '入学手続締切日', '入学検定料', '試験科目・配点', '第1段階選抜'];
  const items = [...new Set(y.map(r => r.item))].sort((a, b) => ((ORDER.indexOf(a) + 1) || 99) - ((ORDER.indexOf(b) + 1) || 99));
  const univs = [...new Set(cols.map(c => c.univ))];
  const picker = `<section class="card"><h2>比べる学部・方式を選ぶ <small>${sel.length}件選択中</small></h2>${univs.map(u => `<p style="margin:10px 0 6px;font-weight:600">${esc(u)}</p><div class="chips">${cols.filter(c => c.univ === u).map(c => `<button type="button" class="chip ${sel.includes(c.k) ? 'on' : ''}" data-ck="${esc(c.k)}">${esc(c.fac)}${c.way ? '・' + esc(c.way) : ''}</button>`).join('')}</div>`).join('')}${sel.length ? '<button type="button" class="plain" id="cmpClear">選択をすべて外す</button>' : ''}</section>`;
  const pageLink = (r) => { const n = String(r.page || '').match(/\d+/); const base = r.pdf || r.url; return r.page ? `<a href="${esc(base)}${r.pdf && n ? '#page=' + n[0] : ''}" target="_blank" rel="noopener">p.${esc(r.page)}</a>` : ''; };
  const cell = (c, it) => y.filter(r => kOf(r) === c.k && r.item === it).map(r => {
    const old = r.year && !String(r.year).includes(CFG.TARGET_YEAR);
    return `<div>${esc(r.val)}</div>${r.note ? `<div class="note">注：${esc(r.note)}</div>` : ''}<div class="src">${pageLink(r)}${old ? ' <span class="badge bad">' + esc(r.year) + '（旧年度）</span>' : (r.state && r.state !== '照合済' && r.state !== '未照合') ? ' <span class="badge warn">' + esc(r.state) + '</span>' : ''}</div>`;
  }).join('<hr>') || '<span class="muted">—</span>';
  const chosen = sel.map(k => seen.get(k));
  const head = c => `<th><div>${esc(c.univ)}</div><div>${esc(c.fac)} ${esc(c.dep || '')}</div><div class="badge">${esc(c.way || '')}</div><div style="margin-top:6px;display:flex;flex-direction:column;gap:4px">${c.pdf ? `<a class="btn" style="padding:6px 8px;font-size:12px;text-align:center;text-decoration:none" href="${esc(c.pdf)}" target="_blank" rel="noopener">要項PDFを開く</a>` : ''}${c.url && c.url !== c.pdf ? `<a class="btn ghost" style="padding:6px 8px;font-size:12px;text-align:center;text-decoration:none" href="${esc(c.url)}" target="_blank" rel="noopener">公式ページ</a>` : ''}</div><div class="note">${esc(c.year || '')}年度・${esc([...c.states].join('/'))}</div></th>`;
  const table = chosen.length ? `<section class="card"><h2>比較 <small>${CFG.TARGET_YEAR}年度 公式要項から転載</small></h2><div class="tbl"><table><tr><th>項目</th>${chosen.map(head).join('')}</tr>${items.map(it => `<tr><th>${esc(it)}</th>${chosen.map(c => `<td>${cell(c, it)}</td>`).join('')}</tr>`).join('')}</table></div><p class="muted">「p.○」を押すと要項PDFの該当ページを開きます。出願前には必ず要項の原文で確認してください。</p></section>` : `<section class="card"><p class="muted" style="margin:0">上で学部・方式を選ぶと、ここに横並びで表示されます。</p></section>`;
  $('#view').innerHTML = tabs + table + picker;
  $('#view').querySelectorAll('.chip[data-ck]').forEach(b => b.onclick = () => { const k = b.dataset.ck, i = sel.indexOf(k); i < 0 ? sel.push(k) : sel.splice(i, 1); save('jn_cmp', sel); render(); });
  const cl = $('#cmpClear'); if (cl) cl.onclick = () => { save('jn_cmp', []); render(); };
}
function renderFind() {
  header('発見', examCount());
  const ps = st.data.proposals.slice().reverse();
  $('#view').innerHTML = `<section class="card"><h2>Claudeからの提案 <small>${ps.filter(p => p.state === '未確認').length}件 未確認</small></h2>
  ${ps.length ? ps.map(p => `<div class="row" style="align-items:flex-start"><div style="flex:1"><b>${esc(p.univ)}</b> ${esc(p.fac)} ${esc(p.dep)} <span class="badge">${esc(p.way)}</span><p style="margin:6px 0">${esc(p.why)}</p>${p.url ? `<a class="src" href="${esc(p.url)}" target="_blank" rel="noopener">公式の出典を開く</a>` : ''}</div>
    <div style="display:flex;flex-direction:column;gap:6px">${p.state === '未確認' ? `<button onclick="answer(${p.row},'採用')">採用</button><button class="ghost" onclick="answer(${p.row},'見送り')">見送り</button>` : `<span class="badge ${p.state === '採用' ? 'ok' : 'gray'}">${esc(p.state)}</span>`}</div></div>`).join('') : '<p class="muted">登録した科目・志望系統をもとに、Claudeが条件に合う大学・方式を探して出典付きで提案します。届くとここに表示されます。</p>'}</section>
  <section class="card"><h2>Claudeに調べてもらう</h2><p class="muted" style="margin-top:0">気になる大学を書いて送ると、Claudeが2027年度の公式要項を調べて「戦略 › 要項比較」で選べるようにします（通常1日以内）。</p>
    <label>大学名</label><input id="rqU" placeholder="例）○○大学">
    <label>学部・方式（わかれば）</label><input id="rqF" placeholder="例）法学部 一般選抜">
    <label>知りたいこと・メモ（任意）</label><input id="rqM" placeholder="例）日本史で受けられる方式があるか">
    <button type="button" id="rqSend" style="width:100%;margin-top:12px">この内容で調べてもらう</button>
    ${(st.data.requests || []).slice().reverse().slice(0, 10).map(r => `<div class="row" style="align-items:flex-start"><div style="flex:1"><b>${esc(r.univ)}</b> ${esc(r.fac || '')}${r.answer ? `<div class="note">${esc(r.answer)}</div>` : ''}</div><span class="badge ${r.state === '完了' ? 'ok' : r.state === '調査中' ? '' : 'warn'}">${esc(r.state)}</span></div>`).join('')}</section>
  <section class="card"><h2>あなたの条件</h2>${['受講科目', '共テ科目', '志望系統', '志望校'].map(k => `<p style="margin:6px 0"><span class="muted">${k}</span><br>${esc(st.data.profile[k] || '未登録')}</p>`).join('')}<button class="ghost" onclick="editProfile()">条件を変更</button></section>`;
  bindFind();
}
function bindFind() {
  const b = $('#rqSend'); if (!b) return;
  b.onclick = () => {
    const univ = $('#rqU').value.trim(); if (!univ) { toast('大学名を入れてください'); return; }
    enqueue({ type: 'request', req: { id: uid(), univ, fac: $('#rqF').value.trim(), memo: $('#rqM').value.trim() }, target: 'Claude依頼', summary: univ + 'の調査を依頼' });
    toast(st.demo ? 'デモのため送信されません' : 'Claudeへの依頼を送りました');
  };
}
function answer(row, state) { const p = st.data.proposals.find(p => p.row === row); enqueue({ type: 'proposal', row, state, p, target: 'Claude提案', summary: `${p.univ} ${p.fac} ${p.way} を${state}` }); toast(state === '採用' ? '受験校リストに「検討中」で追加します' : '見送りにしました'); }

/* 集中：勉強時間の記録・模試タイマー・集中音 */
function session() { return load('jn_run', null); }
function renderFocus() {
  header('集中', examCount());
  const run = session(), ex = load(LS.exam, null);
  const subs = (st.data.profile.受講科目 || SUBJECTS.join('、')).split('、').filter(Boolean);
  $('#view').innerHTML = `
  <section class="card"><h2>勉強時間の記録</h2>
    ${run ? `<p class="muted" style="text-align:center;margin:0">${esc(run.subj)}</p><div class="big" id="sw">--:--</div><p class="muted" id="live" style="text-align:center;margin:0 0 10px"></p><button style="width:100%" onclick="stopStudy()">終了して記録</button><button class="plain" style="width:100%" onclick="localStorage.removeItem('jn_run');render()">取り消す</button>`
    : `<label>科目</label><select id="subj">${subs.map(s => `<option>${esc(s)}</option>`).join('')}</select><button style="width:100%;margin-top:12px" onclick="startStudy()">スタート</button>`}
    <p class="muted">アプリを閉じても計測は続きます。終了時にシートの「勉強記録」へ保存します。</p></section>
  <section class="card"><h2>模試タイマー <small>共通テストの試験時間</small></h2>
    ${ex ? `<p class="muted" style="text-align:center;margin:0">${esc(ex.name)}</p><div class="big" id="cd">--:--</div><button class="ghost" style="width:100%" onclick="endExam()">終了</button>`
    : `<div class="grid2">${MOSHI.map(([n, m]) => `<button class="ghost" onclick="startExam('${n}',${m})">${n}<br><small>${m}分</small></button>`).join('')}</div>`}</section>
  <section class="card"><h2>集中音</h2><div class="chips">${NOISES.map(([n, k]) => `<button class="chip ${st.noise === k ? 'on' : ''}" onclick="toggleNoise('${k}')">${n}ノイズ</button>`).join('')}</div>
    <p class="muted">端末内で生成した音を再生します（通信量なし）。他のアプリに切り替えても再生を続けます。</p></section>
  <section class="card"><h2>今日 <small>${hmStr(todayMin())} ／ 目標 ${hmStr(goalMin())}</small></h2><div class="bar"><i style="width:${Math.min(100, todayMin() / goalMin() * 100)}%"></i></div>
    <p class="muted" style="margin:8px 0 0">${remainText(todayMin(), goalMin())}</p>
    <details><summary class="muted">記録の一覧（直近10件）</summary>${st.data.study.slice(-10).reverse().map(s => `<div class="row"><div>${esc(s.subj)} <span class="muted">${esc(s.kind)}</span></div><span>${md(new Date(dkey(s) + 'T00:00:00'))} ${s.min}分</span></div>`).join('') || '<p class="muted">まだ記録がありません。</p>'}</details></section>`;
  tick();
}
function startStudy() { save('jn_run', { subj: $('#subj').value, t: Date.now() }); wake(true); render(); }
function stopStudy() {
  const run = session(); if (!run) return;
  const min = Math.round((Date.now() - run.t) / 6e4); localStorage.removeItem('jn_run'); wake(false);
  if (min < 1) { toast('1分未満のため記録しませんでした'); return render(); }
  const s = new Date(run.t);
  enqueue({ type: 'study', rec: { id: uid(), date: ymd(s), start: hm(s), min, subj: run.subj, kind: '学習', memo: '' }, target: '勉強記録', summary: `${run.subj} ${min}分` });
  toast(`${run.subj} ${min}分を記録しました。${remainText(todayMin(), goalMin())}`);
}
function startExam(name, m) { save(LS.exam, { name, end: Date.now() + m * 6e4, m }); wake(true); render(); }
function endExam(done) {
  const ex = load(LS.exam, null); localStorage.removeItem(LS.exam); wake(false);
  if (ex && done) { beep(); enqueue({ type: 'study', rec: { id: uid(), date: ymd(new Date()), start: hm(new Date(ex.end - ex.m * 6e4)), min: ex.m, subj: ex.name, kind: '模試演習', memo: '' }, target: '勉強記録', summary: `模試 ${ex.name}` }); toast('時間です。模試演習として記録しました'); }
  render();
}
let tickH;
function tick() {
  clearTimeout(tickH);
  const run = session(), ex = load(LS.exam, null);
  const f = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 3600) ? Math.floor(s / 3600) + ':' : ''}${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`; };
  if (run && $('#sw')) { $('#sw').textContent = f(Date.now() - run.t); const d = todayMin() + Math.floor((Date.now() - run.t) / 6e4); if ($('#live')) { const c = climb(st.data.study.reduce((a, s) => a + s.min, 0) + Math.floor((Date.now() - run.t) / 6e4)); $('#live').textContent = `今日 ${hmStr(d)}・${remainText(d, goalMin())}` + (localStorage.getItem('jn_mtn') === '1' ? `｜${c.name} ${c.stage}合目（次まで${hmStr(Math.max(1, Math.ceil(c.toStage)))}）` : ''); } }
  if (ex && $('#cd')) { const left = ex.end - Date.now(); $('#cd').textContent = f(left); if (left <= 0) return endExam(true); }
  if ((run || ex) && st.tab === 'focus') tickH = setTimeout(tick, 500);
}
let wl;
async function wake(on) { try { if (on && navigator.wakeLock) wl = await navigator.wakeLock.request('screen'); else if (wl) { wl.release(); wl = null; } } catch { } }
function beep() { try { const c = new AudioContext(), o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; o.connect(g); g.connect(c.destination); g.gain.setValueAtTime(.3, c.currentTime); o.start(); o.stop(c.currentTime + 1.2); } catch { } navigator.vibrate?.(800); }
function noiseWav(kind) { // 30秒のノイズをWAVで生成し、<audio loop>で再生（iOSでもバックグラウンド再生しやすい方式）
  const sr = 22050, n = sr * 30, x = new Float32Array(n); let b = 0, b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === 'white') x[i] = w * .25;
    else if (kind === 'brown') { b = (b + .02 * w) / 1.02; x[i] = b * 3.2; }
    else { b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852; b3 = .8665 * b3 + w * .3104856; b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898; x[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .06; b6 = w * .115926; }
  }
  const fade = sr; for (let i = 0; i < fade; i++) { const t = i / fade; x[i] = x[i] * t + x[n - fade + i] * (1 - t); } // つなぎ目をなめらかに
  const len = n - fade, buf = new ArrayBuffer(44 + len * 2), v = new DataView(buf), s = (o, str) => [...str].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  s(0, 'RIFF'); v.setUint32(4, 36 + len * 2, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, len * 2, true);
  for (let i = 0; i < len; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 32767, true);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}
const noiseUrls = {};
function toggleNoise(k) {
  const a = $('#noise');
  if (st.noise === k) { a.pause(); st.noise = null; return render(); }
  a.src = noiseUrls[k] ||= noiseWav(k); a.play().catch(() => toast('再生できませんでした'));
  st.noise = k;
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: NOISES.find(n => n[1] === k)[0] + 'ノイズ', artist: '受験ナビ' });
  render();
}

/* 保存状況・設定 */
function renderSettings() {
  header('保存状況と設定');
  const b = st.data.backup, sheetUrl = `https://docs.google.com/spreadsheets/d/${CFG.SHEET_ID}/edit`;
  $('#view').innerHTML = `
  <section class="card"><h2>表示</h2><label class="sw"><span>ホームに山登りを表示</span><input type="checkbox" ${localStorage.getItem('jn_mtn') === '1' ? 'checked' : ''} onchange="localStorage.setItem('jn_mtn',this.checked?'1':'0')"></label></section>
  <section class="card"><h2>カウントダウンと目標</h2>
    <label>右上に表示する名前</label><input id="cdName" value="${esc(countTarget().name)}" placeholder="例：共通テスト／第一志望の試験">
    <label>日付</label><input id="cdDate" type="date" value="${esc(String(countTarget().date).slice(0, 10))}">
    <label>1日の勉強時間の目標</label><select id="cdGoal">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(h => `<option ${h === goalMin() / 60 ? 'selected' : ''} value="${h}">${h}時間</option>`).join('')}</select>
    <div style="display:flex;gap:8px;margin-top:12px"><button style="flex:1" onclick="saveCount()">保存</button><button class="ghost" onclick="$('#cdName').value='共通テスト';$('#cdDate').value=CFG.EXAM_DATE">共通テストに戻す</button></div></section>
  <section class="card"><h2>データの保存先</h2>
    <div class="row"><span>正本（Googleシート）</span><a href="${sheetUrl}" target="_blank" rel="noopener">開く</a></div>
    <div class="row"><span>最終読み込み</span><span>${esc(st.meta.lastRead || '—')}</span></div>
    <div class="row"><span>最終保存</span><span>${esc(st.meta.lastWrite || '—')}</span></div>
    <div class="row"><span>送信待ち</span><span>${st.queue.length ? `<span class="badge warn">${st.queue.length}件</span>` : '<span class="badge ok">なし</span>'}</span></div>
    ${st.meta.lastError ? `<div class="row"><span>直近のエラー</span><span class="muted" style="text-align:right">${esc(st.meta.lastError)}</span></div>` : ''}
    <p class="muted">送信待ちは端末内に保管され、通信が戻ると自動で送ります。記録は送信に成功するまで消えません。</p>
    <button class="ghost" onclick="authed()?syncAll():signIn(true)" ${st.demo ? 'disabled' : ''}>今すぐ同期</button></section>
  <section class="card"><h2>自動バックアップ</h2>
    <div class="row"><span>最終バックアップ</span><span>${b[0] ? esc(typeof b[0] === 'number' ? serialToDate(b[0]).toLocaleString('ja-JP') : b[0]) : '未設定'}</span></div>
    ${b[1] ? `<div class="row"><span>最新のコピー</span><a href="${esc(b[1])}" target="_blank" rel="noopener">開く</a></div>` : ''}
    ${b[2] ? `<div class="row"><span>バックアップフォルダ</span><a href="${esc(b[2])}" target="_blank" rel="noopener">開く</a></div>` : ''}
    <p class="muted">毎日のコピー（${esc(b[3] || 30)}日分）と毎週のExcel版を、Googleドライブの「受験管理/バックアップ」に自動保存します。シート自体にも版の履歴があります。</p></section>
  <section class="card"><h2>登録内容</h2>${['受講科目', '共テ科目', '志望系統', '志望校', '目標時間', '登録日', '更新日'].map(k => `<div class="row"><span class="muted">${k}</span><span style="text-align:right">${esc(st.data.profile[k] || '—')}</span></div>`).join('')}<button class="ghost" onclick="editProfile()">変更する</button></section>
  ${localStorage.getItem('jn_viewer') ? `<section class="card"><h2>保護者の閲覧モード</h2><p class="muted">「はじめの設定」を飛ばして表示しています。本人が設定するとその内容が表示されます。</p><button class="ghost" onclick="localStorage.removeItem('jn_viewer');render()">閲覧モードをやめる</button></section>` : ''}
  <section class="card"><button class="plain" onclick="go('home')">‹ ホームへ戻る</button></section>`;
}
function saveCount() {
  const name = $('#cdName').value.trim() || '共通テスト', date = $('#cdDate').value || CFG.EXAM_DATE, goal = $('#cdGoal').value;
  enqueue({ type: 'profile', profile: { ...st.data.profile, カウント名: name, カウント日: date, 目標時間: goal, 更新日: ymd(new Date()) }, target: 'プロフィール', summary: `カウントダウン・目標を変更（${name} ${date}／${goal}時間）` });
  toast('保存しました');
}
function go(t) { st.tab = t; localStorage.setItem(LS.tab, t); window.scrollTo(0, 0); render(); }
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => go(b.dataset.tab));

/* 起動 */
window.addEventListener('error', e => toast('エラー：' + (e.message || '不明') + '（この画面を撮って送ってください）'));
window.addEventListener('unhandledrejection', e => toast('エラー：' + (e.reason && e.reason.message || e.reason) + '（この画面を撮って送ってください）'));
if (st.demo && !st.data.schools.length && !st.data.profile.登録日) st.data = demoData();
function demoData() { // デモ表示用の架空データ（実在の大学・個人情報は含めない）
  const d = n => { const x = new Date(); x.setDate(x.getDate() + n); return ymd(x); };
  return {
    profile: {}, study: [], backup: [], procs: [],
    schools: [{ row: 6, x: ['', '共テ利用', '2027-01-16', 'サンプルA大学', '法学部', '', '共テ利用', '', d(10), '必着', d(45), d(55), '', '', '', 1, '実力相応校', '', '', '', '検討中'] },
      { row: 7, x: ['', '一般', d(70), 'サンプルB大学', '経済学部', '', '個別', '', d(30), 'Web完了', d(80), d(88), '', '', '', 2, '目標校', '', '', '', '検討中'] }],
    advice: [{ show: '表示', theme: '覚え方', body: '読み返すより、思い出す練習（小テスト・問題演習）の方が記憶に残りやすいとされます。今日の範囲を3問だけ自分で解いてみるのも一つの方法です。', title: 'Dunlosky et al. (2013) Psychological Science in the Public Interest', url: 'https://doi.org/10.1177/1529100612453266', ch: '学術論文', checked: '（デモ）' }],
    proposals: [{ row: 2, date: d(0), univ: 'サンプルC大学', fac: '文学部', dep: '', way: '共テ利用', why: '（デモ）登録した共テ科目で出願でき、試験日が他の予定と重ならない例です。', url: '', state: '未確認' }],
    yoko: [{ univ: 'サンプルA大学', fac: '法学部', dep: '', way: '共テ利用', item: '出願期間', val: '（デモ）1月上旬〜中旬', note: '（デモ）最終日は必着', url: '#', page: '3', year: '2027', state: '照合済' },
      { univ: 'サンプルB大学', fac: '経済学部', dep: '', way: '個別', item: '出願期間', val: '（デモ）1月中旬', note: '', url: '#', page: '5', year: '2026', state: '未照合' }]
  };
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
render();
window.addEventListener('load', () => { if (!st.demo && localStorage.getItem(LS.session)) { const t = setInterval(() => { if (window.google?.accounts?.oauth2) { clearInterval(t); initAuth(); } }, 300); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && st.tab === 'focus') tick(); });
