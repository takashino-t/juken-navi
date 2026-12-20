'use strict';
/* 受験ナビ（PWA）
 * 正本: Googleスプレッドシート（APP_CONFIG.SHEET_ID）。端末には表示用キャッシュと「送信待ち」だけを置く。
 * 書き込みは必ず送信待ちキューを経由し、成功するまで端末に残す（データを失わない）。
 */
const CFG = window.APP_CONFIG || {};
const APP_VERSION = '1.0.30', APP_RELEASED = '2026-12-20';
const CHANGELOG = [
  ['1.0.30', '2026-12-20', '共通テストの成績を使う方式に「出願方法」を追加：要項比較・受験校詳細に要項の記載（Web方式／チケット方式、書類郵送の締切が消印有効か必着か）、一覧比較に「出願方法」の列（共テ成績・書類郵送）、受験校の手続きに「共通テスト成績の提供手続」（Web方式は申込番号等の入力、チケット方式は成績請求チケットの印刷・貼付）を表示'],
  ['1.0.29', '2026-12-20', '一覧比較：前年の最低点の得点率が学科ごとに違うとき「66.3〜69.4%」のように幅で表示'],
  ['1.0.28', '2026-12-20', '一覧比較：前年の倍率が学科ごとに違うとき「3.0〜3.7倍」のように幅で表示'],
  ['1.0.27', '2026-12-20', 'Planに「一覧比較」を追加：1学部・1方式を1行にし、試験日・出願締切・発表・手続締切、位置づけ・模試判定、募集人員、河合塾ボーダー（偏差値・共テ得点率）、教科別の配点（英・国・数・地歴公・選択・他・共テ・計）、解答形式（マーク・記述）、英語外部試験、前年の倍率・最低点、数学の範囲、地方会場、検定料、要項の記載を同じ列幅で並べる。大学・学部・方式の列と見出しは固定、見出しを押すと並べ替え。要項比較にも募集人員・解答形式・数学の範囲・前年実績を表示'],
  ['1.0.26', '2026-12-19', 'Googleへのログインが切れてシートの最新を読み込めていないときは、どの画面でも上部に赤い帯で「いつの内容か」と「再接続して読み込む」ボタンを表示（古い内容のまま学部・方式が出ないことに気づけるように）。Plan の受験校一覧で、決定した大学のカードにも方式（例：大学入学共通テスト利用入学試験 前期日程 6科目方式）を表示'],
  ['1.0.25', '2026-12-14', '公開直後でも最新の版を確実に読み込むように。本人モードの設定画面にも「保護者の確認待ちのヒント」と「保護者モードで確認する」を表示'],
  ['1.0.24', '2026-12-14', 'ヒント：保護者が確認して承認したものだけを本人のTodayに表示（保護者のTodayに「確認待ち」）。新しいヒントを2件まで並べ、記事へのリンクと「くわしく」（手順）を開いて読めるように'],
  ['1.0.23', '2026-12-12', '要項比較の検索欄で日本語入力（漢字変換）が乱れる不具合を修正、ひらがな（例：めいじ）でも検索可。学部・方式の状態を「決定／候補／比較表だけ／選ばない」から自由に選び直せるように（要項比較の一覧・比較表の見出し・受験校・カレンダーの予定から同じ画面で変更）。候補・決定はカレンダーとA票にすぐ反映（保護者モードからも決定にできる）。追加直後に状態を変えると送信が止まる不具合、読み直しで送信待ちの変更が一時的に戻る不具合を修正。「A/B/C（2つ）」形式の科目条件を判定に対応'],
  ['1.0.22', '2026-12-11', '「決定」にした大学も外せるように（要項比較の一覧で押す、または受験校の詳細の「外す」）。決定は「候補に戻す」も選べる。外したものは要項比較の一覧に「外した」で残り、選べば候補に戻る'],
  ['1.0.21', '2026-12-11', '要項比較：候補から外した学部・方式が「比べる学部・方式を選ぶ」から見えなくなる不具合を修正（一度でも受験校リストに入れたもの・選んだものは絞り込みに関係なく常に表示、外したものは「外した」の印）。大学・学部・学科・方式の検索欄を追加。見つからないときは「Claudeに要項を調べてもらう」か「手入力で候補に追加」'],
  ['1.0.20', '2026-12-11', '起動時や画面の表示中に問題が起きても真っ白にならないよう、原因の表示と「開き直す」「キャッシュを消して開き直す」ボタンを出すように（記録は消えません）'],
  ['1.0.19', '2026-12-11', '受験校の詳細：要項欄に「公式ページ」（大学の公式サイト）と「Kei-Net」を別々のボタンで表示（公式ページのリンク先は鉛筆ボタンで変更可）／年度表示の誤判定を修正／右列の一番上に「当日のスケジュール」（時刻と項目を自由に追加、試験時間・乗換案内の資料も同じ欄に）／上部の校名・試験日の欄を2行に圧縮／Gmailを開くボタンと、手続きごとに関連メールのリンク（複数）を保存'],
  ['1.0.18', '2026-12-11', 'Plan：要項比較の並び替え（手動＝列見出しを長押しして左右へ移動／試験日順／大学ごと／学部系統ごと）。受験校の詳細に、手続きごとのメモ、試験会場・試験時間・手続きの資料（スクショや文字を貼り付けて保存）、要項の情報（科目・配点・要項PDF・公式ページ）を追加。iPad横画面は「要項｜手続き｜会場・時間」の3列'],
  ['1.0.17', '2026-12-11', '更新直後に画面のデザインが読み込めず文字だけの表示になることがある不具合を修正（読み込めていなければ自動で取り直し、直らなければ古いキャッシュを消して開き直す）'],
  ['1.0.16', '2026-12-11', '塾提出A票：受験校が増えても画面幅に縮めず、各列に読める幅を確保（大学名・学部・方式・日付を省略しない）。はみ出す分は記載欄だけ横スクロールし、左の項目列は固定'],
  ['1.0.15', '2026-12-11', '受験校リストの重複行（同じ大学・学部・学科・方式）を自動で「辞退」にし、カレンダーの重複予定も消えるように'],
  ['1.0.14', '2026-12-11', '右上の「共通テストまで」が異常な日数になる不具合を修正。受験校リストの同じ方式の重複行は1件にまとめて表示し、重複して追加されないように。保護者画面の勉強時間に今週の行を表示。保存済みの時刻を最新の読み込み・保存に'],
  ['1.0.13', '2026-12-07', '要項比較：受験校リストの候補・決定は常に選択中として表示（候補／決定の印つき）。候補をタップすると「候補から外す」'],
  ['1.0.12', '2026-12-07', 'A票：入試科目を「左に科目名・各大学に配点」に／得点率・偏差値の括弧を縦書き用に／横スクロールで項目列を固定。カレンダー：種類ごとに色分け（試験=青・太字、出願開始=黒、出願締切=赤、合格発表=緑、手続締切=オレンジ、候補も同じ色の点線）。設定：登録日・更新日を日付で表示。試験の「仮／決」ボタンで、決定した場合の全体を端末内で試せるように'],
  ['1.0.11', '2026-12-06', 'シートを読み込めていないときに空の画面を出さず、原因と「ログインし直す」ボタンを表示'],
  ['1.0.10', '2026-12-06', 'A票：縦書きの括弧・長音を縦書き用に／難易度と入試科目を要項データ（河合塾の予想ボーダー・試験科目）から自動記入'],
  ['1.0.9', '2026-12-06', '保護者モードからも要項比較の学部・方式を「候補」として受験校リストに登録できるように（決定は本人だけ）'],
  ['1.0.8', '2026-12-06', 'iPhoneでも塾提出A票を紙の様式どおりに表示（画面幅に縮小・ピンチで拡大）／要項比較で選んだ学部・方式をまとめて候補に追加'],
  ['1.0.6', '2026-12-06', 'ログインが切れていたら開いたときに自動で再接続（送信待ちを確実に保存）／記録のない端末が共有の勉強時間を上書きしない'],
  ['1.0.5', '2026-12-06', 'Googleログインを全環境でページ移動方式に統一（iPhoneで白紙になる不具合の修正）'],
  ['1.0.4', '2026-12-06', 'LINEから開いたときは自動でSafariに切り替え（アプリ内ブラウザはGoogleログイン不可）'],
  ['1.0.3', '2026-12-06', 'ホーム画面アプリでGoogleログインが白紙になる不具合を修正'],
  ['1.0.2', '2026-12-06', 'A票の上部を1行に圧縮（記入欄は「編集」時のみ表示）'],
  ['1.0.1', '2026-12-06', '保護者モードに「試しに置く」（保護者の端末だけ・本人のデータは変えない）／設定に「アドバイスの確認」（根拠を見て表示・非表示）／保護者のTodayにアドバイス'],
  ['1.0.0', '2026-12-06', '設定（歯車）と版表示・更新のお知らせ／要項比較から受験校に追加／勉強時間は本人だけの保存領域へ（共有範囲を選択）／模試タイマーを自由に登録／集中音に雨・焚き火・波・風・川／目標時間タイマーと集中モード／タブ名を英語に／保護者モード（深緑・本人に提案）／要項比較を志望系統・科目で絞り込み'],
  ['0.9', '2026-12-06', 'A票：同じ日の試験は列を追加・左欄などを編集入力']];
const SCOPE = 'https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.appdata';
const SCOPE_PRIV = 'https://www.googleapis.com/auth/drive.appdata';
const API = 'https://sheets.googleapis.com/v4/spreadsheets/';
const LS = { cache: 'jn_cache', queue: 'jn_queue', meta: 'jn_meta', session: 'jn_session', exam: 'jn_exam', tab: 'jn_tab' };
const REL = { cache: 'no-store' };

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
  '手続き進捗': ['キー（大学｜学部｜学科｜方式）', '大学', '学部', '方式', '項目', '期限', '完了日', 'メモ', '端末'],
  '共有_勉強時間': ['期間', '開始日', '分', '更新日時'],
  '要項資料': ['ID', 'キー（大学｜学部｜学科｜方式）', '区分', '種類', 'テキスト', '分割数', '登録日時', '端末', '状態', '画像サイズ', '画像データ（右へ分割して続く）']
};
const CLIP_COLS = 40, CLIP_CHUNK = 30000; // 画像はJPEGの文字データを1セル3万字以下に分けて保存（Excel書き出しでも切れない長さ）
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
const MOSHI = [ // 共通テストの試験時間（分）。模試タイマーの初期セット。2027年度は要項で再確認
  ['英語R', 80], ['英語L', 60], ['国語', 90], ['数学IA', 70], ['数学IIBC', 70], ['地歴公民1科目', 60], ['地歴公民2科目', 130], ['情報I', 60]];
const NOISES = [['雨', 'rain'], ['焚き火', 'fire'], ['波', 'wave'], ['風', 'wind'], ['川', 'river'], ['ブラウン', 'brown'], ['ピンク', 'pink'], ['ホワイト', 'white']];
const NOISE_IC = { rain: '<path d="M7 15a4 4 0 0 1 .5-8A5 5 0 0 1 17 8a3.5 3.5 0 0 1 0 7"/><path d="M8 18l-1 2M12 18l-1 2M16 18l-1 2"/>', fire: '<path d="M12 3c1 3 4 5 4 9a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 3 2 3-1-3 0-5 0-8z"/><path d="M5 21l14-3M5 18l14 3"/>', wave: '<path d="M3 10c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/>', wind: '<path d="M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7"/>', river: '<path d="M6 3c4 4-4 7 0 11s-2 7 0 7M14 3c4 4-4 7 0 11s-2 7 0 7"/>', brown: '<circle cx="12" cy="12" r="7"/><path d="M8 12h8"/>', pink: '<circle cx="12" cy="12" r="7"/><path d="M8 12c1.5-2 2.5 2 4 0s2.5 2 4 0"/>', white: '<circle cx="12" cy="12" r="7"/><path d="M7.5 12l1.5-2 1.5 4 1.5-5 1.5 6 1.5-4 1.5 2"/>' };
const TAB_TITLE = { home: 'Today', cal: 'Calendar', plan: 'Plan', find: 'Explore', focus: 'Focus', settings: 'Settings' };

/* ---------- 状態 ---------- */
const st = {
  token: null, tokenExp: 0, tokenClient: null, demo: !CFG.CLIENT_ID,
  data: load(LS.cache, { profile: {}, schools: [], study: [], advice: [], proposals: [], yoko: [], backup: [] }),
  queue: load(LS.queue, []),
  meta: load(LS.meta, { lastRead: null, lastWrite: null, lastError: null }),
  tab: localStorage.getItem(LS.tab) || 'home',
  onboard: 0, draft: null, noise: null,
  priv: load('jn_priv', { study: [], presets: [], presetsAt: '', share: 'week', shareAt: '', hideKyotsu: false }), // 本人だけの記録（本人のGoogleドライブのアプリ専用領域＋端末控え）
  privMeta: load('jn_priv_meta', { dirty: false, lastSave: null, lastLoad: null, error: null, fileId: null })
};
const viewer = () => !!localStorage.getItem('jn_viewer');
function trialList() { return load('jn_trial', []); }
function schoolsAll() { // 表示用：本人の受験校＋（保護者モードのとき）保護者の試し置き
  if (!viewer()) return st.data.schools;
  return st.data.schools.concat(trialList().map(t => { const x = []; x[1] = t.kubun; x[2] = t.exam; x[3] = '（試）' + t.univ; x[4] = t.fac; x[5] = t.dep; x[6] = t.way; x[8] = t.apply; x[10] = t.ann; x[11] = t.proc; x[16] = t.pos; x[20] = t.state; x.trial = t.k; return { row: 0, x }; }));
}
function trialAdd() {
  const k = st.regKey, [univ, fac, dep, way] = k.split('｜'), y = st.data.yoko.filter(r => [r.univ, r.fac, r.dep, r.way].join('｜') === k);
  const val = (item, last) => yDate((y.find(r => r.item === item) || {}).val, last);
  const kubun = /共通テスト利用|共テ/.test(way || '') ? '共テ利用' : /一般/.test(way || '') ? '一般' : '';
  const t = trialList().filter(t => t.k !== k); t.push({ k, univ, fac: fac || '', dep: dep || '', way: way || '', kubun, exam: val('試験日'), apply: val('出願期間', true), ann: val('合格発表日'), proc: val('入学手続締切日'), state: st.regDraft.state, pos: st.regDraft.pos });
  save('jn_trial', t); st.regKey = null; render(); toast('試しに置きました（この端末だけ・本人には見えません）');
}
function trialDel(k) { save('jn_trial', trialList().filter(t => t.k !== k)); st.procOf = null; render(); toast('試し置きを外しました'); }
function trialState(k, s) { const t = trialList(); const o = t.find(t => t.k === k); if (o) o.state = s; save('jn_trial', t); render(); }
const myStudy = () => viewer() ? [] : st.priv.study;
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
function fmtDay(v) { if (v === '' || v == null) return '—'; const d = serialToDate(v); return d ? `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日` : String(v); }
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
      st.privOK = google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE_PRIV);
      localStorage.setItem(LS.session, '1');
      syncAll();
    }
  });
  return true;
}
/* Googleログインはページ移動（リダイレクト）方式。ポップアップはiPhoneで白紙になるため使わない */
const standalone = () => !!(navigator.standalone || window.matchMedia?.('(display-mode: standalone)').matches);
const APP_URL = location.origin + location.pathname.replace(/index\.html$/, '');
/* LINE・Instagram等のアプリ内ブラウザはGoogleがログインを許可しないため、Safariへ誘導する */
const inApp = () => /\bLine\/|FBAN|FBAV|Instagram|MicroMessenger|KAKAOTALK/i.test(navigator.userAgent);
(() => { const q = new URLSearchParams(location.search);
  if (/\bLine\//i.test(navigator.userAgent) && !q.has('openExternalBrowser')) { q.set('openExternalBrowser', '1'); location.replace(location.pathname + '?' + q + location.hash); }
  else if (q.has('openExternalBrowser') && !inApp()) { q.delete('openExternalBrowser'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); } })();
function signInRedirect(silent, none) {
  const state = Math.random().toString(36).slice(2); localStorage.setItem('jn_oauth_state', state);
  const q = new URLSearchParams({ client_id: CFG.CLIENT_ID, redirect_uri: APP_URL, response_type: 'token', scope: SCOPE, include_granted_scopes: 'true', state });
  if (none) q.set('prompt', 'none'); else if (!silent) q.set('prompt', 'select_account');
  location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + q;
}
function takeRedirectToken() {
  if (!location.hash.includes('access_token=') && !location.hash.includes('error=')) return;
  const h = new URLSearchParams(location.hash.slice(1)); history.replaceState(null, '', location.pathname + location.search);
  const ok = h.get('state') && h.get('state') === localStorage.getItem('jn_oauth_state'); localStorage.removeItem('jn_oauth_state');
  if (!ok || h.get('error') || !h.get('access_token')) { setTimeout(() => toast(h.get('error') === 'interaction_required' || h.get('error') === 'login_required' ? '「再接続」を押してログインしてください' : 'ログインできませんでした'), 500); return; }
  st.token = h.get('access_token'); st.tokenExp = Date.now() + ((+h.get('expires_in') || 3600) - 60) * 1000;
  st.privOK = (h.get('scope') || '').split(' ').includes(SCOPE_PRIV);
  st.sheetOK = (h.get('scope') || '').split(' ').includes('https://www.googleapis.com/auth/spreadsheets');
  if (!st.sheetOK) { st.meta.lastError = nowStr() + ' Googleの画面でスプレッドシートへのアクセスが許可されていません'; save(LS.meta, st.meta); }
  localStorage.setItem(LS.session, '1'); st.afterRedirect = true;
}
function signIn(silent) { if (!st.demo) return signInRedirect(silent); /* 全環境でページ移動方式 */ if (!initAuth()) { toast('ログイン部品を読み込み中です。少し待って再度押してください'); return; } st.tokenClient.requestAccessToken({ prompt: silent ? '' : 'select_account', include_granted_scopes: true }); }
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
  const res = await api(':batchUpdate', { method: 'POST', body: JSON.stringify({ requests: missing.map(title => ({ addSheet: { properties: { title, gridProperties: { frozenRowCount: 1, ...(title === '要項資料' ? { columnCount: CLIP_COLS } : {}) } } } })) }) });
  const data = missing.map(t => t === '比較表' ? { range: '比較表!A1:B2', values: COMPARE_FORMULAS } : { range: `${t}!A1`, values: [SHEETS[t]] });
  await api('/values:batchUpdate', { method: 'POST', body: JSON.stringify({ valueInputOption: 'USER_ENTERED', data }) });
  const yid = res.replies.map(r => r.addSheet?.properties).find(p => p?.title === '要項データ')?.sheetId;
  if (yid != null) await api(':batchUpdate', { method: 'POST', body: JSON.stringify({ requests: [{ addConditionalFormatRule: { index: 0, rule: { ranges: [{ sheetId: yid, startRowIndex: 1, startColumnIndex: 0, endColumnIndex: 15 }], booleanRule: { condition: { type: 'CUSTOM_FORMULA', values: [{ userEnteredValue: `=AND($L2<>"",NOT(REGEXMATCH(TO_TEXT($L2),"${CFG.TARGET_YEAR}")))` }] }, format: { backgroundColor: { red: 0.99, green: 0.87, blue: 0.86 } } } } } }] }) });
}
async function readAll() {
  const ranges = ['受験校リスト!A6:Z205', 'プロフィール!A2:C50', '勉強記録!A2:H', 'アドバイス!A2:L', 'Claude提案!A2:I', '要項データ!A2:O', '保存状況!A2:D2', 'Claude依頼!A2:I', '手続き進捗!A2:I', '共有_勉強時間!A2:D400'];
  const q = ranges.map(r => 'ranges=' + encodeURIComponent(r)).join('&');
  const r = await api(`/values:batchGet?${q}&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER`);
  const v = i => r.valueRanges[i].values || [];
  const d = st.data;
  const all = v(0).map((x, i) => ({ row: i + 6, x })).filter(o => o.x[3]);
  d.schools = dedupeSchools(all); const dups = all.filter(o => !d.schools.includes(o) && o.x[20] !== '辞退'); d.dupRows = dups.map(o => o.row); d.dupX = Object.fromEntries(dups.map(o => [o.row, o.x]));
  d.profile = Object.fromEntries(v(1).filter(x => x[0]).map(x => [x[0], x[1] ?? '']));
  d.sheetStudy = v(2).map(x => ({ id: x[0], date: x[1], start: x[2], min: +x[3] || 0, subj: x[4], kind: x[5], memo: x[6] })).filter(x => x.id);
  d.study = [];
  d.advice = v(3).map((x, i) => ({ row: i + 2, id: x[0], show: x[1], theme: x[2], body: x[3], title: x[4], url: x[5], ch: x[6], views: x[7], pub: x[8], checked: x[9], why: x[10], when: x[11] }));
  d.proposals = v(4).map((x, i) => ({ row: i + 2, date: x[0], univ: x[1], fac: x[2], dep: x[3], way: x[4], why: x[5], url: x[6], state: x[7] || '未確認' }));
  d.yoko = v(5).map(x => ({ univ: x[0], fac: x[1], dep: x[2], way: x[3], item: x[4], val: x[5], note: x[6], url: x[7], doc: x[8], page: x[9], pdf: x[10], year: x[11], checked: x[12], who: x[13], state: x[14] }));
  d.backup = v(6)[0] || [];
  d.requests = v(7).map((x, i) => ({ row: i + 2, id: x[0], at: x[1], univ: x[2], fac: x[3], memo: x[4], state: x[5] || '未対応', answer: x[6], done: x[7] }));
  d.procs = v(8).map(x => ({ key: x[0], item: x[4], due: x[5], done: x[6], memo: x[7] || '' })).filter(o => o.key);
  d.shared = v(9).filter(x => x[1]).map(x => ({ kind: x[0], date: typeof x[1] === 'number' ? ymd(serialToDate(x[1])) : String(x[1]).slice(0, 10), min: +x[2] || 0 }));
  try { // 要項資料（会場・時間・手続きの貼り付け）。タブがまだ無い端末でも他の読み込みを止めない
    const c = await api('/values/' + encodeURIComponent('要項資料!A2:J'));
    d.clips = (c.values || []).map((x, i) => ({ row: i + 2, id: x[0], key: x[1], sec: x[2], kind: x[3], text: x[4] || '', n: +x[5] || 0, at: x[6], dev: x[7], state: x[8] || '', size: x[9] || '' })).filter(o => o.id && o.state !== '削除');
    for (const q of st.queue) if (q.type === 'clip' && !d.clips.some(o => o.id === q.c.id)) d.clips.push({ ...q.c, row: 0, at: q.at, dev: q.dev }); // 送信待ちも表示
  } catch (e) { d.clips ||= []; }
  for (const q of st.queue) if (q.type === 'status' || q.type === 'addSchool' || q.type === 'proc') applyLocal(q); // 送信待ちの変更は読み直しても消さない
  save(LS.cache, d);
  st.meta.lastRead = nowStr(); save(LS.meta, st.meta);
  autoDedupe();
}
function autoDedupe() { // 重複行（同じ大学｜学部｜学科｜方式で、残す行以外）は自動で「辞退」にする（カレンダーの重複予定もシート側で消える）
  if (st.demo) return;
  const ops = (st.data.dupRows || []).filter(row => !st.queue.some(q => q.type === 'dedupe' && q.row === row) && !(st.dedupeTried ||= new Set()).has(row + skey(st.data.dupX[row])));
  ops.forEach(row => st.dedupeTried.add(row + skey(st.data.dupX[row]))); // 同じ行は1回の起動につき1回だけ試す（行がずれていた場合の繰り返し防止）
  ops.forEach(row => { const x = (st.data.dupX || {})[row] || []; enqueue({ type: 'dedupe', row, key: skey(x), target: '受験校リスト', summary: `${row}行目 ${schoolName(x)} は重複のため辞退に（自動）` }, true); });
  if (ops.length) setTimeout(flush, 0);
}

/* ---------- 本人だけの記録：本人のGoogleドライブ「アプリ専用の保存領域」（家族のアカウントからは見えない） ---------- */
const PRIV_FILE = 'juken-navi-private.json', DRIVE = 'https://www.googleapis.com/drive/v3/files', UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
async function dapi(url, opt = {}) {
  const r = await fetch(url, { ...opt, headers: { Authorization: 'Bearer ' + st.token, ...(opt.headers || {}) } });
  if (!r.ok) { const t = await r.text(); throw new Error('Drive ' + r.status + ' ' + t.slice(0, 160)); }
  return r.status === 204 ? null : r.json();
}
function savePrivLocal() { save('jn_priv', st.priv); }
function privChanged() { st.priv.updated = nowStr(); savePrivLocal(); st.privMeta.dirty = true; save('jn_priv_meta', st.privMeta); pushShare(); syncPriv(); }
function mergePriv(remote) { // 記録はIDで合算（消えない）、登録・設定は新しい方を採用
  if (!remote) return;
  const ids = new Set(st.priv.study.map(s => s.id));
  for (const s of remote.study || []) if (!ids.has(s.id)) st.priv.study.push(s);
  st.priv.study.sort((a, b) => (dkey(a) + (a.start || '')).localeCompare(dkey(b) + (b.start || '')));
  if ((remote.presetsAt || '') > (st.priv.presetsAt || '')) { st.priv.presets = remote.presets || []; st.priv.presetsAt = remote.presetsAt; st.priv.hideKyotsu = !!remote.hideKyotsu; }
  if ((remote.shareAt || '') > (st.priv.shareAt || '')) { st.priv.share = remote.share || 'none'; st.priv.shareAt = remote.shareAt; }
  if (remote.imported) st.priv.imported = remote.imported;
}
let privBusy = false;
async function syncPriv() {
  if (st.demo || viewer() || !authed() || !st.privOK || privBusy || !navigator.onLine) return;
  privBusy = true;
  try {
    if (!st.privMeta.fileId) {
      const f = await dapi(`${DRIVE}?spaces=appDataFolder&q=${encodeURIComponent(`name='${PRIV_FILE}' and trashed=false`)}&fields=files(id)`);
      st.privMeta.fileId = f.files[0]?.id || null;
    }
    if (st.privMeta.fileId) { mergePriv(await dapi(`${DRIVE}/${st.privMeta.fileId}?alt=media`)); st.privMeta.lastLoad = nowStr(); }
    savePrivLocal();
    const body = JSON.stringify(st.priv);
    if (st.privMeta.fileId) await dapi(`${UPLOAD}/${st.privMeta.fileId}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body });
    else {
      const fd = new FormData();
      fd.append('metadata', new Blob([JSON.stringify({ name: PRIV_FILE, parents: ['appDataFolder'] })], { type: 'application/json' }));
      fd.append('file', new Blob([body], { type: 'application/json' }));
      st.privMeta.fileId = (await dapi(`${UPLOAD}?uploadType=multipart&fields=id`, { method: 'POST', body: fd })).id;
    }
    st.privMeta.dirty = false; st.privMeta.lastSave = nowStr(); st.privMeta.error = null;
  } catch (e) { st.privMeta.error = nowStr() + ' ' + e.message; }
  save('jn_priv_meta', st.privMeta); privBusy = false;
}
function shareRows() { // 本人が選んだ範囲だけを共有シートへ（科目・開始時刻・メモは出さない）
  const by = byDay(), mode = st.priv.share, rows = [];
  if (mode === 'day') Object.keys(by).sort().slice(-120).forEach(k => rows.push(['日', k, by[k], nowStr()]));
  if (mode === 'week') { const w = {}; for (const k in by) { const d = new Date(k + 'T00:00:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); const m = ymd(d); w[m] = (w[m] || 0) + by[k]; } Object.keys(w).sort().slice(-20).forEach(k => rows.push(['週', k, w[k], nowStr()])); }
  return rows;
}
function pushShare() {
  if (st.demo || viewer()) return;
  if (!myStudy().length && st.priv.share !== 'none') return; /* 記録のない端末（保護者の端末など）で本人の共有値を0に上書きしない */
  st.queue = st.queue.filter(o => o.type !== 'share'); save(LS.queue, st.queue);
  enqueue({ type: 'share', rows: shareRows(), target: '共有_勉強時間', summary: '共有する勉強時間を更新（' + ({ none: '共有しない', week: '週の合計', day: '日ごとの合計' })[st.priv.share] + '）' }, true);
}
function adviceSet(row, show) { const a = st.data.advice.find(a => a.row === row); if (!a || a.show === show) return; enqueue({ type: 'advice', row, show, target: 'アドバイス', summary: `${a.id || row} を${show}` }); }
const hintOpen = new Set();
function hintTog(k, on) { if (on) hintOpen.add(k); else hintOpen.delete(k); }
function advParts(a) { const s = String(a.body || ''), i = s.indexOf('【くわしく】'); return i < 0 ? { lead: s.trim(), more: '' } : { lead: s.slice(0, i).trim(), more: s.slice(i + 6).trim() }; }
function advLinkLabel(a) { const c = String(a.ch || ''); return /YouTube|動画/i.test(c) ? '動画を見る' : /論文/.test(c) ? '論文を見る' : '記事を読む'; }
function adviceView(a, foot = '') {
  const p = advParts(a);
  return `<section class="card hint"><h2>${esc(a.theme || 'ヒント')}</h2><p class="hint-body">${esc(p.lead)}</p>
    ${a.url ? `<a class="hint-link" href="${esc(a.url)}" target="_blank" rel="noopener"><span>${advLinkLabel(a)} ›</span><small>${esc(a.title || '')}${a.ch || a.pub ? '（' + [a.ch, a.views ? '再生' + a.views : '', a.pub].filter(Boolean).map(esc).join('・') + '）' : ''}</small></a>` : ''}
    ${p.more ? `<details class="hint-more" ${hintOpen.has('m' + a.row) ? 'open' : ''} ontoggle="hintTog('m${a.row}',this.open)"><summary>くわしく</summary><div class="hint-body">${esc(p.more)}</div></details>` : ''}${foot}</section>`;
}
function adviceShown() { return (st.data.advice || []).filter(a => a.show === '表示').sort((x, y) => (y.row || 0) - (x.row || 0)); }
function adviceHome() {
  const A = adviceShown(), first = A.slice(0, 2).reverse(), rest = A.slice(2);
  const pend = viewer() ? (st.data.advice || []).filter(a => a.show === '確認待ち') : [];
  return (pend.length ? `<section class="card"><h2>確認待ちのヒント <span class="badge warn">${pend.length}件</span></h2><button style="width:100%" onclick="openAdvCheck()">確認する</button></section>` : '')
    + first.map(a => adviceView(a)).join('')
    + (rest.length ? `<details class="card hint-rest" ${hintOpen.has('rest') ? 'open' : ''} ontoggle="hintTog('rest',this.open)"><summary>ほかのヒント（${rest.length}件）</summary>${rest.map(a => adviceView(a)).join('')}</details>` : '');
}
function openAdvCheck() { go('settings'); setTimeout(() => { const e = $('#advCheck'); if (e) e.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60); }
function toViewerCheck() { localStorage.setItem('jn_viewer', '1'); openAdvCheck(); toast('保護者モードに切り替えました'); }
function adviceCard() {
  if (!viewer()) { const n = (st.data.advice || []).filter(a => a.show === '確認待ち').length; return !n ? '' : `<section class="card"><h2>保護者の確認待ちのヒント <span class="badge warn">${n}件</span></h2><button class="ghost" style="width:100%" onclick="toViewerCheck()">保護者モードで確認する</button></section>`; }
  const A = st.data.advice || [], pend = A.filter(a => a.show === '確認待ち'), done = A.filter(a => a.show !== '確認待ち');
  const mark = a => a.show === '表示' ? '<span class="badge ok">表示中</span>' : '<span class="badge gray">' + esc(a.show || '未設定') + '</span>';
  return `<section class="card" id="advCheck"><h2>ヒントの確認 <small>確認待ち ${pend.length}件・表示中 ${A.filter(a => a.show === '表示').length}件</small></h2>
    ${pend.length ? pend.map(a => `<div class="adv-pend">${adviceView(a, `<p class="muted" style="margin:8px 0 0">判定理由：${esc(a.why || '—')}／確認日：${esc(a.checked || '—')}</p>
      <div style="display:flex;gap:8px;margin-top:10px"><button style="flex:1" onclick="adviceSet(${a.row},'表示')">承認して本人に表示</button><button class="ghost" onclick="adviceSet(${a.row},'非表示')">表示しない</button></div>`)}</div>`).join('') : ''}
    ${done.length ? done.map(a => `<details class="adv"><summary><span>${esc(a.theme || '')}</span>${mark(a)}</summary>
      ${adviceView(a, `<p class="muted" style="margin:8px 0 0">判定理由：${esc(a.why || '—')}／確認日：${esc(a.checked || '—')}</p>`)}
      <button class="ghost" style="width:100%;margin-top:8px" onclick="adviceSet(${a.row},'${a.show === '表示' ? '非表示' : '表示'}')">${a.show === '表示' ? '本人に表示しない' : '承認して本人に表示'}</button></details>`).join('') : ''}
    ${A.length ? '' : '<p class="muted">ヒントはまだありません。</p>'}</section>`;
}
function setShare(m) { st.priv.share = m; st.priv.shareAt = nowStr(); privChanged(); render(); toast(m === 'none' ? '勉強時間は自分だけに表示されます' : '選んだ範囲だけを家族と共有します'); }
function importSheetStudy() {
  const ids = new Set(st.priv.study.map(s => s.id)); let n = 0;
  for (const s of st.data.sheetStudy || []) if (!ids.has(s.id)) { st.priv.study.push({ ...s, date: dkey(s) }); n++; }
  st.priv.imported = nowStr(); privChanged(); render(); toast(`${n}件を自分だけの記録に取り込みました`);
}

/* ---------- 書き込み（送信待ちキュー：成功するまで端末に残す） ---------- */
function enqueue(op, quiet) {
  op.id = uid(); op.at = nowStr(); op.dev = device();
  if (!st.demo) { st.queue.push(op); save(LS.queue, st.queue); } // デモは端末内表示のみ
  applyLocal(op); if (!quiet) render(); flush();
}
function applyLocal(op) { // 送信前でも画面に即反映
  const d = st.data;
  if (op.type === 'request') (d.requests ||= []).push({ ...op.req, at: op.at, state: '送信待ち' });
  if (op.type === 'profile') d.profile = { ...op.profile };
  if (op.type === 'proposal') { const p = d.proposals.find(p => p.row === op.row); if (p) p.state = op.state; }
  if (op.type === 'advice') { const a = d.advice.find(a => a.row === op.row); if (a) a.show = op.show; }
  if (op.type === 'suggest') d.proposals.push({ row: 0, date: op.at.slice(0, 10), ...op.p, url: '', state: '未確認' });
  if (op.type === 'proc') { d.procs ||= []; const o = d.procs.find(o => o.key === op.p.key && o.item === op.p.item); if (o) { if (op.p.done !== undefined) o.done = op.p.done; if (op.p.memo !== undefined) o.memo = op.p.memo; } else d.procs.push({ ...op.p }); }
  if (op.type === 'clip') { d.clips ||= []; if (!d.clips.some(o => o.id === op.c.id)) d.clips.push({ ...op.c, row: 0, at: op.at, dev: op.dev }); }
  if (op.type === 'clipDel') d.clips = (d.clips || []).filter(o => o.id !== op.cid);
  if (op.type === 'status') { const o = findSchool(op.key, op.row); if (o) o.x[20] = op.state; }
  if (op.type === 'addSchool') { const a = op.s, k = [a.univ, a.fac, a.dep, a.way].map(v => v || '').join('｜');
    if (!d.schools.some(o => skey(o.x) === k && o.x[20] !== '辞退')) { const old = d.schools.find(o => skey(o.x) === k);
      if (old) old.x[20] = a.state; // 外した行があれば、その行を戻す（行を増やさない）
      else { const x = []; x[1] = a.kubun; x[2] = a.exam; x[3] = a.univ; x[4] = a.fac; x[5] = a.dep; x[6] = a.way; x[8] = a.apply; x[10] = a.ann; x[11] = a.proc; x[16] = a.pos; x[20] = a.state; d.schools.push({ row: 0, x }); } } }
  save(LS.cache, d);
}
let flushing = false;
async function flush() {
  if (flushing || st.demo || !st.queue.length || !navigator.onLine) return;
  if (!authed()) return;
  flushing = true;
  try {
    let reread = false;
    while (st.queue.length) {
      const op = st.queue[0];
      await send(op); if (op.type === 'addSchool' || op.type === 'dedupe') reread = true;
      await api('/values/' + encodeURIComponent('変更履歴!A1') + ':append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS', { method: 'POST', body: JSON.stringify({ values: [[op.at, op.type, op.target || '', op.summary || '', op.dev]] }) });
      st.queue.shift(); save(LS.queue, st.queue);
      st.meta.lastWrite = nowStr(); st.meta.lastError = null; save(LS.meta, st.meta);
    }
    if (reread) await readAll();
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
  if (op.type === 'status') { // 行番号ではなく「大学｜学部｜学科｜方式」でシートの行を確かめてから書く（追加直後・行ずれでも正しい行へ）
    let row = op.row;
    if (op.key) {
      const r = await api('/values/' + encodeURIComponent('受験校リスト!D6:U205')), vals = r.values || [];
      const k = i => { const x = vals[i] || []; return [x[0], x[1], x[2], x[3]].map(v => v || '').join('｜'); };
      if (!(row >= 6 && k(row - 6) === op.key)) { let i = vals.findIndex((x, i) => k(i) === op.key && x[17] !== '辞退'); if (i < 0) i = vals.findIndex((x, i) => k(i) === op.key); if (i < 0) return null; row = 6 + i; }
    }
    if (!(row >= 6)) return null;
    return put(`受験校リスト!U${row}`, [[op.state]]);
  }
  if (op.type === 'dedupe') { // 送信直前にその行がまだ同じ方式か確かめてから辞退にする（行がずれていたら何もしない）
    const r = await api('/values/' + encodeURIComponent(`受験校リスト!D${op.row}:U${op.row}`)), x = (r.values || [])[0] || [];
    if ([x[0], x[1], x[2], x[3]].map(v => v || '').join('｜') !== op.key || x[17] === '辞退') return null;
    return put(`受験校リスト!U${op.row}`, [['辞退']]);
  }
  if (op.type === 'advice') return put(`アドバイス!B${op.row}`, [[op.show]]);
  if (op.type === 'suggest') { const p = op.p; return app('Claude提案!A1', [[op.at.slice(0, 10), p.univ, p.fac, p.dep, p.way, p.why, '', '未確認', '']]); }
  if (op.type === 'share') {
    await api('/values/' + encodeURIComponent('共有_勉強時間!A2:D400') + ':clear', { method: 'POST', body: '{}' });
    return op.rows.length ? put('共有_勉強時間!A2', op.rows) : null;
  }
  if (op.type === 'addSchool') { // 受験校リストの空き行へ追加（要項の日付が読み取れた分も記入）
    const r = await api('/values/' + encodeURIComponent('受験校リスト!D6:U205'));
    const vals = r.values || [], a = op.s, k = [a.univ, a.fac, a.dep, a.way].map(v => v || '').join('｜');
    if (vals.some(x => x[0] && [x[0], x[1], x[2], x[3]].map(v => v || '').join('｜') === k && x[17] !== '辞退')) return null; // 同じ方式が既にある（別端末・二重送信）なら追加しない
    const out = vals.findIndex(x => x[0] && [x[0], x[1], x[2], x[3]].map(v => v || '').join('｜') === k); // 外した行があれば、その行の状態を戻す
    if (out >= 0) return put(`受験校リスト!U${6 + out}`, [[a.state]]);
    let i = vals.findIndex(x => !x[0]); if (i < 0) i = vals.length;
    if (i >= 200) throw new Error('受験校リストが満杯です');
    const row = 6 + i, data = [
      { range: `受験校リスト!D${row}:G${row}`, values: [[a.univ, a.fac, a.dep, a.way]] },
      { range: `受験校リスト!U${row}`, values: [[a.state]] },
      { range: `受験校リスト!X${row}`, values: [['要項比較から追加 ' + op.at.slice(0, 10)]] }];
    if (a.kubun) data.push({ range: `受験校リスト!B${row}`, values: [[a.kubun]] });
    if (a.exam) data.push({ range: `受験校リスト!C${row}`, values: [[a.exam]] });
    if (a.apply) data.push({ range: `受験校リスト!I${row}`, values: [[a.apply]] });
    if (a.ann) data.push({ range: `受験校リスト!K${row}`, values: [[a.ann]] });
    if (a.proc) data.push({ range: `受験校リスト!L${row}`, values: [[a.proc]] });
    if (a.pos) data.push({ range: `受験校リスト!Q${row}`, values: [[a.pos]] });
    return api('/values:batchUpdate', { method: 'POST', body: JSON.stringify({ valueInputOption: 'USER_ENTERED', data }) });
  }
  if (op.type === 'proc') {
    const q = op.p, r = await api('/values/' + encodeURIComponent('手続き進捗!A2:I'));
    const i = (r.values || []).findIndex(x => x[0] === q.key && x[4] === q.item), e = i >= 0 ? r.values[i] : [];
    // 変えた欄だけ書き換え、完了日とメモはもう一方を消さない
    const row = [q.key, q.univ, q.fac, q.way, q.item, q.due || e[5] || '', q.done !== undefined ? q.done || '' : e[6] || '', q.memo !== undefined ? q.memo : e[7] || '', op.dev];
    return i >= 0 ? put(`手続き進捗!A${i + 2}:I${i + 2}`, [row]) : app('手続き進捗!A1', [row]);
  }
  if (op.type === 'clip') { // 同じIDが既にあれば追加しない（送信が二重になっても1件）
    const r = await api('/values/' + encodeURIComponent('要項資料!A2:A'));
    if ((r.values || []).some(x => x[0] === op.c.id)) return null;
    const c = op.c, row = [c.id, c.key, c.sec, c.kind, c.text || '', 0, op.at, op.dev, '', c.size || ''];
    if (c.kind === '画像') {
      const data = await idbGet(c.id); if (!data) { st.meta.lastError = nowStr() + ' 画像の控えが端末に見つからないため送信を省略（' + c.id + '）'; return null; }
      for (let p = 0; p < data.length; p += CLIP_CHUNK) row.push(data.slice(p, p + CLIP_CHUNK));
      row[5] = row.length - 10;
    }
    return api('/values/' + encodeURIComponent('要項資料!A1') + ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS', { method: 'POST', body: JSON.stringify({ values: [row] }) }); // RAW＝「+」「=」で始まる文字も式として扱わず、そのまま保存
  }
  if (op.type === 'clipDel') { // 行は消さず「削除」の印だけ（復元できる）
    const r = await api('/values/' + encodeURIComponent('要項資料!A2:A')), i = (r.values || []).findIndex(x => x[0] === op.cid);
    return i >= 0 ? put(`要項資料!I${i + 2}`, [['削除']]) : null;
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
  st.loading = true; render();
  try { await ensureSheets(); await flush(); await readAll(); await syncPriv(); if (!viewer()) pushShare(); checkUpdate(); toast('最新の状態に更新しました'); }
  catch (e) { st.meta.lastError = nowStr() + ' ' + e.message; save(LS.meta, st.meta); toast('更新に失敗しました（端末内の記録は保持されています）'); }
  st.loading = false; render();
}
window.addEventListener('online', () => { if (authed()) flush(); });

/* ---------- 描画 ---------- */
const GEAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
function header(title, right = '') {
  const d = new Date();
  const gear = st.tab === 'settings' || st.noGear ? '' : `<button class="gear" onclick="go('settings')" aria-label="設定">${GEAR}</button>`;
  const upd = st.newVer ? `<div class="upd"><span>新しい版（v${esc(st.newVer.version)}）があります</span><button onclick="applyUpdate()">更新</button></div>` : '';
  $('#top').innerHTML = `<div class="tline"><div><p class="date">${d.getMonth() + 1}月${d.getDate()}日（${wd[d.getDay()]}）</p><h1>${esc(title)}</h1></div><div class="tright">${right}${gear}</div></div>${upd}${staleBar()}`;
}
/* シートから最新を読み込めていないとき（ログイン切れ・読み込み失敗）は、どの画面でも上部に必ず表示する。古い表示のまま気づかないことを防ぐ */
function staleBar() {
  if (st.demo || st.loading || !st.meta.lastRead) return '';
  const fail = st.meta.lastError && String(st.meta.lastError).slice(0, 19) > String(st.meta.lastRead).slice(0, 19);
  if (authed() && !fail) return '';
  const msg = !authed() ? 'Googleへのログインが切れているため、シートの最新の内容を読み込めていません' : 'シートの読み込みに失敗しました';
  return `<div class="upd stale"><span><b>${msg}</b><br>いま表示しているのは ${esc(st.meta.lastRead)} に読み込んだ内容です。その後に追加・変更された受験校や要項（学部・方式）は出ていません。</span><button onclick="${authed() ? 'syncAll()' : 'signIn()'}">${authed() ? '読み込み直す' : 'Googleに再接続して読み込む'}</button></div>`;
}
async function checkUpdate() { // 公開中の版と比べ、古ければお知らせ
  try { const r = await fetch('version.json?t=' + Date.now(), REL); if (!r.ok) return; const v = await r.json(); st.latest = v; st.latestAt = nowStr(); st.newVer = v.version !== APP_VERSION ? v : null; render(); } catch { }
}
async function applyUpdate() { try { const r = await navigator.serviceWorker?.getRegistration(); await r?.update(); } catch { } location.reload(); }
function countTarget() { // カウント日はシートで日付（シリアル値）に変わるため、必ず YYYY-MM-DD に直して使う
  const p = st.data.profile, d = serialToDate(p.カウント日) || serialToDate(CFG.EXAM_DATE);
  return { name: p.カウント名 || '共通テスト', date: ymd(d) };
}
function examCount() {
  const t = countTarget();
  const days = Math.round((new Date(t.date + 'T00:00:00') - today0()) / 864e5);
  return days >= 0 && !isNaN(days) ? `<button class="count plain" onclick="go('settings')" aria-label="カウントダウンの設定"><p>${esc(t.name)}まで</p><b>${days}<span style="font-size:14px">日</span></b></button>` : '';
}
/* 描画で例外が出ても真っ白にしない：原因の表示と復旧ボタンを出す（記録は端末とシートに残る） */
function logErr(m) { try { const a = load('jn_errs', []); a.push(nowStr() + ' v' + APP_VERSION + ' ' + String(m).slice(0, 300)); save('jn_errs', a.slice(-8)); localStorage.setItem('jn_lasterr', a[a.length - 1]); } catch { } }
function typing() { const a = document.activeElement; return !!a && ((a.tagName === 'INPUT' && !/^(button|checkbox|radio|range|file|submit)$/i.test(a.type)) || a.tagName === 'TEXTAREA' || a.isContentEditable); }
/* 文字の入力中に、通信の完了などで画面を描き直さない（入力欄が作り直されて文字が乱れるため）。入力欄を離れたら描き直す */
document.addEventListener('focusout', () => setTimeout(() => { if (st.bgPending && !typing()) { st.bgPending = false; render(); } }, 0));
function render() {
  if (!window.event && typing() && window.__jnOK) { st.bgPending = true; return; }
  try { renderMain(); if (st.stKey) { const v = $('#view'); if (v) v.insertAdjacentHTML('beforeend', stSheetHTML()); } window.__jnOK = true; }
  catch (e) {
    logErr((e && e.stack || e).toString().split('\n').slice(0, 3).join(' / '));
    const v = $('#view'); if (v) { v.className = ''; v.innerHTML = `<section class="card"><h2>画面を表示できませんでした</h2><p class="muted" style="word-break:break-all">${esc(e && e.message || e)}（${esc(st.tab)}）</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button onclick="st.tab='home';st.procOf=null;localStorage.setItem(LS.tab,'home');render()">Todayを開く</button><button class="ghost" onclick="location.reload()">開き直す</button><button class="ghost" onclick="jnReset()">キャッシュを消して開き直す</button></div><p class="muted">記録（送信待ちを含む）は消えません。この画面を撮って送ってください。</p></section>`; }
    window.__jnOK = true;
  }
}
function renderMain() {
  document.body.classList.toggle('pm', viewer());
  const pmb = $('#pmBar'); if (pmb) pmb.style.display = viewer() ? '' : 'none';
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === st.tab));
  const needOnboard = (!st.data.profile['登録日'] && !localStorage.getItem('jn_viewer')) || st.editing;
  $('#tabs').style.display = needOnboard ? 'none' : '';
  if (!st.demo && !authed() && !localStorage.getItem(LS.session)) return renderLogin();
  if (!st.demo && !st.meta.lastRead) return renderNotLoaded();
  if (needOnboard) return renderOnboard();
  st.noGear = false;
  $('#view').className = 'v-' + st.tab + (st.tab === 'cal' ? ' cal-' + calView : '') + (st.tab === 'plan' ? ' plan-' + planView : '');
  ({ home: renderHome, cal: renderCal, plan: renderPlan, find: renderFind, focus: renderFocus, settings: renderSettings })[st.tab]();
}
function syncBadge() {
  const q = st.queue.length;
  const cls = st.demo ? 'off' : q ? 'wait' : 'ok';
  const txt = st.demo ? 'デモ表示（保存されません）' : q ? `送信待ち ${q}件` : `保存済み ${[st.meta.lastWrite, st.meta.lastRead].filter(Boolean).sort().pop() || ''}`;
  const login = !st.demo && !authed() ? ` <button class="plain" onclick="signIn(true)">再接続</button>` : '';
  return `<p class="muted" style="margin:0"><span class="status-dot ${cls === 'ok' ? '' : cls}"></span>${esc(txt)}${login} <button class="plain" onclick="go('settings')">保存状況 ›</button></p>`;
}
function errText(e) {
  e = String(e || '');
  if (/許可されていません|insufficient|PERMISSION_DENIED|403/i.test(e)) return 'ログインしたGoogleアカウントに、受験管理シートを開く権限がないか、Googleの画面で「スプレッドシート」へのアクセスにチェックが入っていません。';
  if (/401|UNAUTHENTICATED/i.test(e)) return 'ログインの有効期限が切れています。';
  if (/404/.test(e)) return '受験管理シートが見つかりません。';
  if (/Failed to fetch|NetworkError/i.test(e)) return '通信できませんでした。';
  return e ? 'シートの読み込みでエラーが出ました。' : '';
}
function renderNotLoaded() { // シートを一度も読み込めていない端末では、空の画面を出さない
  st.noGear = true;
  header('受験ナビ');
  $('#tabs').style.display = 'none';
  const e = st.meta.lastError || '';
  $('#view').innerHTML = st.loading || (authed() && !e) ? `<section class="card"><h2>受験管理シートを読み込んでいます</h2><p class="muted">数秒で表示されます。</p></section>` : `<section class="card"><h2>受験管理シートを読み込めていません</h2>
    ${e ? `<p>${esc(errText(e))}</p><p class="muted" style="font-size:12px">${esc(e)}</p>` : `<p>ログインが切れています。</p>`}
    <button style="width:100%" onclick="signIn(false)">Googleでログインし直す</button>
    <p class="muted">アカウントの選択では、受験管理シートを共有している家族のアカウントを選んでください。権限の確認画面が出たら、すべての項目にチェックを入れて「続行」を押してください。</p>
    ${authed() ? '<button class="ghost" style="width:100%;margin-top:6px" onclick="syncAll()">もう一度読み込む</button>' : ''}</section>`;
}
function renderLogin() {
  st.noGear = true;
  header('受験ナビ');
  $('#tabs').style.display = 'none';
  $('#view').innerHTML = `<section class="card"><h2>はじめに</h2>
    <p>受験予定と勉強の記録は、Googleドライブの受験管理シートに保存します。端末を替えても、アプリを消しても記録は残ります。</p>
    ${inApp() ? `<p><b>LINEなどのアプリ内ではGoogleにログインできません。Safariで開いてください。</b></p>
    <a class="btn" href="${APP_URL}?openExternalBrowser=1" target="_blank" rel="noopener">Safariで開く</a>
    <button class="ghost" onclick="navigator.clipboard?.writeText('${APP_URL}').then(()=>toast('アドレスをコピーしました。Safariに貼り付けてください'))">アドレスをコピー</button>
    <p class="muted">開かないときは、右下の「︙」から「ブラウザで開く」を選んでください。</p>` : `<button onclick="signIn(false)">Googleでログイン</button>
    <p class="muted">家族で共有しているGoogleアカウントでログインしてください。</p>`}</section>`;
}
/* 初回登録（6ステップ） */
function renderOnboard() {
  st.noGear = true;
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
/* 種別ごとの色：試験=青（太字）／出願開始=黒→出願締切=赤／合格発表=緑／手続締切=オレンジ */
const KCLS = { 試験: 'k-ex', 出願開始: 'k-as', 出願締切: 'k-ad', 合格発表: 'k-an', 手続締切: 'k-pr' };
const kcls = k => KCLS[k] || 'k-ot';
const KICON = { 試験: '試', 出願開始: '出', 出願締切: '〆', 合格発表: '発', 手続締切: '手' };
function applyStart(x) { // 出願開始日：要項データの「出願期間」の最初の日付
  const r = yokoOf(x).find(r => r.item === '出願期間'); if (!r) return null;
  const t = String(r.val || ''), m = t.match(/(?:(\d{4})年)?\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/); if (!m) return null;
  const y = m[1] ? +m[1] : (+m[2] >= 4 ? +CFG.TARGET_YEAR - 1 : +CFG.TARGET_YEAR); const d = new Date(y, +m[2] - 1, +m[3]);
  const end = serialToDate(x[8]); return end && +d >= +end ? null : d;
}
/* 予定の抽出（受験校リスト → 試験・出願締切・発表・手続） */
function events() {
  const ev = [];
  for (const { x } of schoolsAll()) {
    if (x[20] === '辞退') continue;
    const name = `${x[3]} ${x[4] || ''}${x[6] ? '（' + x[6] + '）' : ''}`, tent = isTent(x);
    const as = applyStart(x); if (as) ev.push({ d: as, k: '出願開始', name, sub: '', tent, x });
    [[2, '試験', ''], [8, '出願締切', x[9] || ''], [10, '合格発表', ''], [11, '手続締切', '']].forEach(([c, k, sub]) => { const d = serialToDate(x[c]); if (d) ev.push({ d, k, name, sub, tent, x }); });
  }
  return ev.sort((a, b) => a.d - b.d);
}
function dkey(s) { return typeof s.date === 'number' ? ymd(serialToDate(s.date)) : String(s.date).slice(0, 10); }
function byDay() { const m = {}; for (const s of myStudy()) { const k = dkey(s); m[k] = (m[k] || 0) + s.min; } return m; }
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
  const all = myStudy().reduce((a, s) => a + s.min, 0) + extraMin, c = climb(all), b = climb(Math.max(0, all - todayMin() - extraMin));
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
  const t = today0(), goal = goalMin(), study = myStudy();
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
function todayMin() { const t = ymd(new Date()); return myStudy().filter(s => String(s.date) === t || (typeof s.date === 'number' && ymd(serialToDate(s.date)) === t)).reduce((a, s) => a + s.min, 0); }

function renderHome() {
  header(TAB_TITLE.home, examCount());
  const today = new Date(ymd(new Date()) + 'T00:00:00');
  const up = events().filter(e => e.d >= today).slice(0, 5);
  const goal = (+st.data.profile.目標時間 || 4) * 60, done = todayMin();
  const kindCls = k => k === '出願締切' || k === '手続締切' ? 'warn' : k === '試験' ? '' : 'gray';
  const sh0 = st.data.shared || [], shKind = sh0[0]?.kind, mon = new Date(today0()); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
  const cur = shKind === '週' ? ymd(mon) : ymd(today0()), sh = sh0.length && !sh0.some(r => r.date === cur) ? sh0.concat([{ kind: shKind, date: cur, min: 0 }]) : sh0;
  const sharedCard = !viewer() ? '' : sh.length ? `<section class="card"><h2>本人の勉強時間 <small>${shKind === '週' ? '週ごとの合計' : '日ごとの合計'}（本人が共有）</small></h2>${sh.slice(-8).reverse().map(r => `<div class="row"><span>${md(new Date(r.date + 'T00:00:00'))}${shKind === '週' ? '〜の週' : ''}</span><b>${hmStr(r.min)}</b></div>`).join('')}</section>` : '';
  $('#view').innerHTML = viewer() ? `${sharedCard}
  <section class="card"><h2>近い予定 <small><a href="#" onclick="go('cal');return false">すべて</a></small></h2>
    ${up.length ? up.map(e => evLine(e, true)).join('') : '<p class="muted">受験校リストに日程を入れると、ここに表示されます。</p>'}</section>
  ${adviceHome()}
  <section class="card">${syncBadge()}</section>` : `
  <section class="card"><h2>今日の勉強 <small>目標 ${goal / 60}時間</small></h2>
    <div class="today">${ring(done, goal)}<div><div class="big" style="text-align:left;margin:0">${Math.floor(done / 60)}<small style="font-size:16px">時間</small>${done % 60}<small style="font-size:16px">分</small></div>
    <p class="remain ${done >= goal ? 'ok' : ''}">${remainText(done, goal)}</p></div></div>
    <div style="display:flex;gap:8px;margin-top:12px"><button style="flex:1" onclick="go('focus')">${session() ? '計測中の画面へ' : '勉強を始める'}</button></div></section>
  ${localStorage.getItem('jn_mtn') === '1' ? mountainCard() : ''}${stackCard()}
  <section class="card"><h2>近い予定 <small><a href="#" onclick="go('cal');return false">すべて</a></small></h2>
    ${up.length ? up.map(e => evLine(e, true)).join('') : '<p class="muted">受験校リストに日程を入れると、ここに表示されます。</p>'}</section>
  ${adviceHome()}
  <section class="card">${syncBadge()}</section>`;
  bindStack();
}
/* ---------- 受験校・手続き ---------- */
function realTent(x) { return !x[20] || x[20] === '検討中'; }
/* 仮⇔決定の切り替え（この端末の表示だけ。シートの状態は変えない）：受けると決めた場合の全体のバランスを見るため */
let SIM = load('jn_sim', {});
function isTent(x) { const v = SIM[aKey(x)]; return v === 1 ? false : v === 0 ? true : realTent(x); }
function simToggle(k) { const o = schoolsAll().find(o => aKey(o.x) === k); if (!o) return; const want = isTent(o.x) ? 1 : 0; if ((want === 1) === !realTent(o.x)) delete SIM[k]; else SIM[k] = want; save('jn_sim', SIM); render(); }
function simReset() { SIM = {}; save('jn_sim', SIM); render(); }
const simN = () => Object.keys(SIM).filter(k => schoolsAll().some(o => aKey(o.x) === k)).length;
const simBtn = x => `<button class="simb ${isTent(x) ? '' : 'on'}" data-k="${esc(aKey(x))}" onclick="event.stopPropagation();simToggle(this.dataset.k)" aria-label="仮と決定の切り替え">${isTent(x) ? '仮' : '決'}</button>`;
function dedupeSchools(list) { // 同じ大学｜学部｜学科｜方式が複数行あっても表示は1件（決定＞候補＞辞退、同順位は上の行）
  const rank = x => x[20] === '辞退' ? 0 : realTent(x) ? 1 : 2, best = {};
  list.forEach(o => { const k = skey(o.x); if (!best[k] || rank(o.x) > rank(best[k].x)) best[k] = o; });
  return list.filter(o => best[skey(o.x)] === o);
}
function skey(x) { return [x[3], x[4], x[5], x[6]].map(v => v || '').join('｜'); }
/* 受験校リストの行を「大学｜学部｜学科｜方式」で探す（追加直後でシートの行番号がまだ無くても見つかる）。外していない行を優先 */
function findSchool(k, row) {
  const L = st.data.schools || [];
  if (row) { const o = L.find(o => o.row === row && (!k || skey(o.x) === k)); if (o) return o; }
  return k ? L.find(o => skey(o.x) === k && o.x[20] !== '辞退') || L.find(o => skey(o.x) === k) : null;
}
function today0() { return new Date(ymd(new Date()) + 'T00:00:00'); }
function daysTo(d) { return d ? Math.round((d - today0()) / 864e5) : null; }
function limTag(d, pre = '') { const n = daysTo(d); if (n == null) return ''; if (n < 0) return `<span class="lim past">${pre}${md(d)} 済</span>`; return `<span class="lim ${n <= 7 ? 'u' : n <= 14 ? 's' : ''}">${pre}${n === 0 ? '今日' : 'あと' + n + '日'}</span>`; }
function procList(x) {
  const D = c => serialToDate(x[c]), apply = D(8), exam = D(2), ann = D(10), proc = D(11), kind = x[9] ? `（${x[9]}）` : '';
  const before = (d, n) => { if (!d) return null; const t = new Date(d); t.setDate(t.getDate() - n); return t; };
  const kyotsu = x[1] === '共テ利用', awr = yokoOf(x).find(r => r.item === '出願方法'), aw = awOf(awr && awr.val);
  const awHint = aw.m === 'Web' ? 'Web方式：大学の出願サイトで共テ出願サイトの申込番号・ユーザID・パスワードを入力（チケット不要）' : aw.m === 'チケット' ? 'チケット方式：共テ出願サイトで成績請求チケットを発行・A4印刷し、志願票に貼って郵送' : '方式（Web方式／チケット方式）は要項で確認';
  const ktStep = awr || kyotsu || /共テ|共通テスト/.test(x[6] || '') ? [['共通テスト成績の提供手続', apply, awHint]] : [];
  return [['募集要項を入手', apply], ['出願登録', apply], ...ktStep, ['検定料の支払い', apply], [`出願書類の提出${kind}`, apply, aw.post ? '郵送：' + aw.post : ''],
    ...(kyotsu ? [] : [['受験票を印刷・確認', before(exam, 3)]]), ['合格発表を確認', ann], ['入学手続（合格した場合）', proc]].map(([item, due, hint]) => ({ item, due, hint: hint || '' }));
}
function procState(x) {
  const key = skey(x), list = procList(x), done = st.data.procs || [];
  list.forEach(p => { const o = done.find(o => o.key === key && o.item === p.item); p.done = o && o.done ? o.done : ''; p.memo = o && o.memo ? String(o.memo) : ''; });
  const n = list.filter(p => p.done).length, next = list.find(p => !p.done);
  return { key, list, n, next };
}
function toggleProc(i) {
  const o = schoolsAll().find(o => skey(o.x) === st.procOf); if (!o) return;
  if (o.x.trial) { toast('試し置きの手続きは記録しません'); return; }
  const s = procState(o.x), p = s.list[i], x = o.x;
  enqueue({ type: 'proc', p: { key: s.key, univ: x[3], fac: x[4] || '', way: x[6] || '', item: p.item, due: p.due ? ymd(p.due) : '', done: p.done ? '' : ymd(new Date()) }, target: '手続き進捗', summary: `${x[3]} ${p.item} ${p.done ? '未完了に戻す' : '完了'}` });
}
function setDecided(row) { const o = st.data.schools.find(o => o.row === row); enqueue({ type: 'status', row, key: o ? skey(o.x) : '', state: '確定', target: '受験校リスト', summary: `${o ? schoolName(o.x) : row + '行目'} を決定` }); toast('決定にしました'); }
function schoolName(x) { return `${x[3]} ${x[4] || ''}${x[5] ? ' ' + x[5] : ''}`; }
const trialBtns = x => x.trial ? `<div style="display:flex;gap:8px;margin-top:6px"><button class="ghost" style="flex:1" onclick="event.stopPropagation();trialState('${esc(x.trial)}','${isTent(x) ? '確定' : '検討中'}')">${isTent(x) ? '決定にしてみる' : '候補に戻す'}</button><button class="ghost" onclick="event.stopPropagation();trialDel('${esc(x.trial)}')">外す</button></div>` : '';

/* ---------- 塾提出A票（紙の様式を再現） ---------- */
const RANKS_A = [['MI', 72.5], ['M', 70], ['0', 67.5], ['1', 65], ['2', 62.5], ['3', 60], ['4', 57.5], ['5', 55], ['6', 52.5], ['7', 50], ['8', 47.5], ['9', 45], ['10', 42.5], ['11', 40], ['12', 37.5], ['13', 35], ['BF', -1e9]];
const A_SCALE = [[1, '', ''], [2, '90.0', '70'], [2, '80.0', '65'], [2, '70.0', '60'], [2, '60.0', '55'], [2, '50.0', '50'], [2, '40.0', '45'], [2, '30.0', '40'], [2, '<span class="vt">︵共通テスト得点率︶</span>', '<span class="vt">︵偏差値︶</span>']];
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
  const live = schoolsAll().filter(o => o.x[20] !== '辞退').map(o => o.x);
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
/* 縦書きで崩れる記号を縦書き用の字形に置き換える（括弧・長音など） */
const VMAP = { '（': '︵', '）': '︶', '(': '︵', ')': '︶', '「': '﹁', '」': '﹂', '【': '︻', '】': '︼', '［': '﹇', '］': '﹈', '[': '﹇', ']': '﹈', 'ー': '丨', '－': '丨', '-': '丨', '―': '丨', '〜': '≀', '～': '≀', '~': '≀', '：': '︰', ':': '︰', '、': '︑', '。': '︒' };
const vtext = s => String(s ?? '').replace(/[（）()「」【】［］\[\]ー－\-―〜～~：:、。]/g, ch => VMAP[ch] || ch);
/* 受験校の行に対応する要項データ（大学｜学部｜学科｜方式が一致するもの） */
/* 出願方法（共通テストの成績の出し方）：要項データの項目「出願方法」の文から Web方式／チケット方式 と郵送の締切の種類を読む */
const awOf = t => { t = String(t || ''); return { m: !t ? '' : /未確認/.test(t) ? '要確認' : /チケット方式：/.test(t) ? 'チケット' : /Web方式/.test(t) ? 'Web' : '要確認', post: (t.match(/郵送（([^）]*)）/) || [])[1] || '' }; };
const yokoOf = x => { const k = [x[3], x[4], x[5], x[6]].map(v => v || '').join('｜'); return (st.data.yoko || []).filter(r => [r.univ, r.fac, r.dep, r.way].map(v => v || '').join('｜') === k); };
const avgNum = t => { const n = String(t).match(/\d+(?:\.\d+)?/g); return n ? n.slice(0, 2).reduce((a, b) => a + +b, 0) / Math.min(2, n.length) : NaN; };
/* 難易度：受験校リストの偏差値・得点率が空なら、要項データ（河合塾の予想ボーダー）から補う */
function diffOf(x) {
  const has = v => v !== '' && v != null && !isNaN(+v) && +v;
  if (has(x[12])) return { dev: +x[12] }; if (has(x[13])) return { rate: +x[13] };
  const txt = yokoOf(x).map(r => (r.item || '') + ' ' + (r.val || '') + ' ' + (r.note || '')).join(' ');
  const d = txt.match(/ボーダー偏差値\s*([\d.]+(?:\s*[〜～~]\s*[\d.]+)?)/), r = txt.match(/ボーダー得点率\s*([\d.]+(?:\s*[〜～~]\s*[\d.]+)?)\s*%?/);
  return d ? { dev: avgNum(d[1]), auto: true } : r ? { rate: avgNum(r[1]), auto: true } : {};
}
/* 入試科目（配点）：要項データの「試験科目・配点」 */
/* 試験科目・配点の文から「科目→配点」を取り出す（例：英語150・国語100・数学か日本史100（計350）） */
function parseHaiten(t) {
  t = String(t || ''); if (!t) return null;
  const map = {}, tot = t.match(/計\s*(\d+)/);
  const s = t.replace(/（[^（）]*）|\([^()]*\)/g, '');
  if (/^共通テストのみ/.test(s)) { if (tot) map['共通テスト'] = +tot[1]; }
  else s.split(/[・、，,＋+／\/：:]/).forEach(tok => { const m = tok.trim().match(/^(.+?)\s*(\d+)$/); if (!m || /から|各|計/.test(m[1])) return; const l = m[1].replace(/か/g, '/'); if (l.length <= 8 && map[l] == null) map[l] = +m[2]; });
  if (tot) map[map['共通テスト'] != null && /2次|二次|個別/.test(s) ? '2次計' : '計'] = +tot[1];
  return Object.keys(map).length ? { map } : null;
}
const H_ORDER = ['共通テスト', '英語', '国語', '数学', '数学/日本史', '数学/国語', '日本史', '地歴公民', '総合問題', '小論文'];
function haitenLabels(list) { // 全大学の科目名を、よく使う順にまとめる（最大12行、最後は「計」）
  const seen = []; list.forEach(h => h && Object.keys(h.map).forEach(k => { if (!/計$/.test(k) && !seen.includes(k)) seen.push(k); }));
  const rk = k => { const i = H_ORDER.indexOf(k); return i < 0 ? 99 : i; };
  const ls = seen.sort((a, b) => rk(a) - rk(b) || seen.indexOf(a) - seen.indexOf(b)).slice(0, 10);
  ['2次計', '計'].forEach(t => { if (list.some(h => h && h.map[t] != null)) ls.push(t); });
  return ls;
}
const subjOf = x => { const r = yokoOf(x).find(r => r.item === '試験科目・配点' || r.item === '入試科目'); return r ? String(r.val || '') : ''; };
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
  const vt = s => `<span class="vt">${esc(vtext(s || ''))}</span>`;
  const tds = f => cols.map(c => `<td class="${cc(c)}">${c.x ? f(c) : ''}</td>`).join('');
  const row = (label, f, cls = '', lc = '') => `<tr class="${cls}"><th class="rl ${lc}" colspan="4">${label}</th>${tds(f)}</tr>`;
  const score = x => { const f = diffOf(x), v = f.dev ? f.dev : f.rate ? (f.rate + 50) / 2 : NaN; return isNaN(v) ? -1 : RANKS_A.findIndex(r => v >= r[1]); };
  const R = RANKS_A.length;
  const rcell = (c, ri) => {
    const s = score(c.x); if (s < 0) return '';
    const mk = c.x[1] === '共テ利用' ? '○' : '●', o = c.x[15] !== '' && c.x[15] != null ? `(${esc(c.x[15])})` : '';
    if (ri === s) return `<b class="mk">${mk}</b>${s === R - 1 && o ? `<small class="ord">${o}</small>` : ''}`;
    return ri === s + 1 && o ? `<small class="ord">${o}</small>` : '';
  };
  let sc = 0; const scaleAt = {}; A_SCALE.forEach(a => { scaleAt[sc] = a; sc += a[0]; });
  const rankRows = RANKS_A.map(([r], ri) => `<tr class="rk">${ri === 0 ? `<th class="rk0" rowspan="${R}"><span class="vt">${vtext('↓難易度（ランク）・得点率↑')}</span></th>` : ''}${scaleAt[ri] ? `<th class="sc sc1" rowspan="${scaleAt[ri][0]}">${scaleAt[ri][1]}</th><th class="sc sc2" rowspan="${scaleAt[ri][0]}">${scaleAt[ri][2]}</th>` : ''}<th class="rn">${r}</th>${tds(c => rcell(c, ri))}</tr>`).join('');
  // 入力欄（編集モードで入力、それ以外は表示）
  const inp = (path, v, cls = '') => aEdit ? `<input class="ai ${cls}" data-a="${path}" value="${esc(v ?? '')}">` : esc(v ?? '');
  const H = A.haiten || {}, HL = H.labels || [], HC = H.cells || {};
  const hz = c => c.x ? parseHaiten(subjOf(c.x)) : null;
  const autoL = haitenLabels(cols.map(hz)), manualL = HL.some(v => v), LBL = [...Array(12)].map((_, i) => manualL ? HL[i] || '' : autoL[i] || '');
  const hval = (c, i) => { const m = (HC[aKey(c.x)] || [])[i]; if (m !== '' && m != null) return m; const h = hz(c); return h && LBL[i] && h.map[LBL[i]] != null ? h.map[LBL[i]] : ''; };
  const subjRows = [...Array(12)].map((_, i) => `<tr class="sj">${i === 0 ? `<th class="rk0" rowspan="12"><span class="vt">${vtext('入試科目（配点）')}</span></th>` : ''}<th class="sjn" colspan="3">${inp(`haiten.labels.${i}`, LBL[i])}</th>${cols.map(c => `<td class="${cc(c)}">${c.x ? inp(`haiten.cells.${aKey(c.x)}.${i}`, hval(c, i), 'n') : ''}</td>`).join('')}</tr>`).join('');
  const judge = ['全統共通テスト', '全統記述'].map((t, i) => `<tr class="jd">${i === 0 ? `<th class="rk0" rowspan="2"><span class="vt">模試判定</span></th>` : ''}<th class="sjn" colspan="3">${t}</th>${tds(c => (c.x[1] === '共テ利用') === (i === 0) ? esc(c.x[14] || '') : '')}</tr>`).join('');
  // 学習科目：登録内容から自動で○、編集モードでタップして変更
  const prof = st.data.profile, kt = (prof.共テ科目 || '').split('、'), jk = (prof.受講科目 || '').split('、'), SO = A.subj || {};
  const on = (s, t) => { const o = SO[s[0]]; return o && o[t] != null ? !!o[t] : (t === 'k' ? s[1] : s[2]).some(v => (t === 'k' ? kt : jk).includes(v)); };
  const sc1 = (s, t) => t === 'k' && s[3] ? '<td class="bk"></td>' : `<td${aEdit ? ` class="tg" onclick="aToggle('${s[0]}','${t}',${on(s, t) ? 0 : 1})"` : ''}>${on(s, t) ? '○' : ''}</td>`;
  const stbl = groups => { const all = groups.flatMap(g => g[1]); return `<table class="ap-subj"><tr><th class="lb">教科</th>${groups.map(([g, l]) => `<th colspan="${l.length}">${g}</th>`).join('')}</tr><tr class="nm"><th class="lb"><span class="vt">科目</span></th>${all.map(s => `<td><span class="vt">${vtext(s[0])}</span></td>`).join('')}</tr><tr><th class="lb">共テ</th>${all.map(s => sc1(s, 'k')).join('')}</tr><tr><th class="lb">2次</th>${all.map(s => sc1(s, 'j')).join('')}</tr></table>`; };
  const EK = A.eiken || [], M = A.moshi || {};
  const moshi = (t, k, blk) => { const m = M[k] || {}; return `<tr><th colspan="3">${t}</th><th colspan="2">総合1</th><th colspan="2">総合2</th><th>得点率</th></tr><tr><td colspan="3">${inp(`moshi.${k}.kai`, m.kai)}</td><td colspan="2">${inp(`moshi.${k}.s1`, m.s1)}</td><td colspan="2">${inp(`moshi.${k}.s2`, m.s2)}</td><td${blk ? ' class="bk"' : ''}>${blk ? '' : inp(`moshi.${k}.rate`, m.rate)}</td></tr><tr><th>科目</th>${[...Array(7)].map((_, i) => `<td>${inp(`moshi.${k}.subj.${i}`, (m.subj || ['英語'])[i] ?? (i ? '' : '英語'))}</td>`).join('')}</tr><tr><th>偏差値</th>${[...Array(7)].map((_, i) => `<td>${inp(`moshi.${k}.dev.${i}`, (m.dev || [])[i])}</td>`).join('')}</tr>`; };
  const CK = A.chk || [];
  const left = `<div class="ap-left"><div class="ap-sec"><div class="ap-h c">学習科目に○をつけてください<br>※共通テスト科目、2次・一般試験科目の<br>両方を記入して下さい。</div>${stbl(A_SUBJ1)}${stbl(A_SUBJ2)}</div>
  <div class="ap-sec"><div class="ap-c">《英語外部資格スコア》</div><table class="ap-blank"><tr><th>英語外部資格名</th><th>取得年月日</th><th>合否</th><th>総合</th><th>R</th><th>L</th><th>W</th><th>S</th></tr>${[0, 1, 2].map(r => `<tr>${[...Array(8)].map((_, i) => `<td>${inp(`eiken.${r}.${i}`, (EK[r] || [])[i])}</td>`).join('')}</tr>`).join('')}</table>
  <div class="ap-c">《模試成績》</div><table class="ap-blank ap-ms">${moshi('全統共通テスト模試', 'k')}${moshi('全統記述模試', 'w', 1)}</table></div>
  <div class="ap-sec ap-chk"><div class="ap-c c">《提出前に必ずご確認下さい》</div><div class="ap-box"><p>“${Y}年度大学募集要項”にて、保護者様・生徒様の目で必ず直接ご確認の上、受験校をお選びください。確認し次第、下記の□に“チェックを入れ”、期日までにご提出ください。</p>${A_CHECK.map((t, i) => `<label class="ck"><input type="checkbox" data-a="chk.${i}" ${CK[i] ? 'checked' : ''} ${aEdit ? '' : 'disabled'}> ${t}</label>`).join('')}<p>上記項目を含め、全大学募集要項で全出願において確認いたしました。</p><div class="sg">生徒様署名</div><div class="sg">保護者様署名</div></div></div></div>`;
  const IF = A.info || {};
  const btns = aEdit ? `<button class="ghost sm" onclick="aCancel()">取消</button><button class="sm" onclick="aSave()">保存</button>` : `<button class="ghost sm" onclick="aEdit=true;render()">編集</button>`;
  const filled = A_INFO.filter(([k]) => IF[k]);
  const top = `<div class="ap-top${aEdit ? ' ed' : ''}"><div class="ap-tl"><b class="ap-yr">${Y - 1}年度</b><span>（A票）</span><b class="ap-title">受験予定カレンダー①</b></div>
  <div class="ap-note">★下書き用。受験を検討している大学も全て記入　★科目・日程・資格は必ず各大学HP等で確認</div>
  <div class="ap-due"><span class="ap-act">${btns}</span>提出締切日：12月15日</div>
  ${aEdit ? `<div class="ap-info">${A_INFO.map(([k, n]) => `<label><small>${n}</small><input class="ai" data-a="info.${k}" value="${esc(IF[k] || '')}"></label>`).join('')}</div>` : filled.length ? `<div class="ap-inl">${filled.map(([k, n]) => `<span><small>${n}</small>${esc(IF[k])}</span>`).join('')}</div>` : ''}</div>`;
  const N = cols.length, CW = cols.map(c => c.x ? 38 : 22), TW = 100 + CW.reduce((a, b) => a + b, 0); /* 受験校のある列は判読できる幅を確保し、はみ出す分は横スクロール */
  return `<section class="card apaper${aEdit ? ' editing' : ''}">${top}<div class="ap-body">${left}
  <div class="ap-grid"><table class="ap-t" style="--n:${N};width:${TW}px"><colgroup><col style="width:20px"><col style="width:30px"><col style="width:24px"><col style="width:26px">${CW.map(w => `<col style="width:${w}px">`).join('')}</colgroup>
  <tr class="hd"><th class="rl blk" colspan="4"><span class="vt">試験日</span></th>${head}</tr>
  ${row('<span class="vt">大学名</span>', c => `${aEdit ? '' : simBtn(c.x)}${vt(c.x[3])}`, 'tall', 'blk')}${row('<span class="vt">学部</span>', c => vt(c.x[4]), 'tall', 'blk')}${row('<span class="vt">学科</span>', c => vt(c.x[5]), 'tall', 'blk')}${row('<span class="vt">方式</span>', c => vt(c.x[6]), 'mid', 'blk')}
  ${row('地方試験地', c => esc(c.x[7] || ''), 'small wrap')}${row('出願締切日', c => dd(c.x[8]), 'small')}${row('合格発表日', c => dd(c.x[10]), 'small')}${row('入学手続締切日', c => dd(c.x[11]), 'small')}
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
  return `<div class="evl ${withDate ? '' : 'nod'} ${e.tent ? 'tentrow' : ''} ${kcls(e.k)}" ${e.x && !e.x.trial ? `data-sk="${esc(skey(e.x))}" onclick="openSt(this.dataset.sk)"` : ''}>${withDate ? `<span class="evd"><span>${e.d.getMonth() + 1}/</span><b>${e.d.getDate()}</b><small>${wd[e.d.getDay()]}</small></span>` : ''}<span class="badge kb ${kcls(e.k)} ${e.tent ? 'tentb' : ''}">${e.k}${e.tent ? '<small>仮</small>' : ''}</span><span class="evn">${esc(e.name)}${e.sub ? ` <span class="muted">${esc(e.sub)}</span>` : ''}</span><span class="evr">${e.k === '試験' ? simBtn(e.x) : ''}${limTag(e.d)}</span></div>`;
}
let calView = localStorage.getItem('jn_calview') || 'row', calM = null, calW = null;
function dayRow(x, ev, t0, showMonth) { // 1日＝1行。日付と1件目を上でそろえ、同じ日の予定は下に並べる
  const es = ev.filter(e => +e.d === +x), dw = x.getDay(), hol = dw === 0 ? 'sun' : dw === 6 ? 'sat' : '';
  return `<div class="wday ${+x === +t0 ? 'tdrow' : ''} ${es.length ? '' : 'empty'} ${dw === 1 ? 'mon' : ''}"><span class="wdn ${hol}">${showMonth || x.getDate() === 1 ? `<em>${x.getMonth() + 1}月</em>` : ''}<b>${x.getDate()}</b><small>${wd[dw]}</small></span><div class="wev">${es.map(e => evLine(e)).join('')}</div></div>`;
}
function renderCal() {
  header(TAB_TITLE.cal, examCount());
  const ev = events(), t0 = today0();
  const seg = `<div class="seg">${[['month', '月'], ['week', '週'], ['row', '予定一覧'], ['ahyo', '塾提出A票']].map(([k, n]) => `<button class="${calView === k ? 'on' : ''}" onclick="calView='${k}';localStorage.setItem('jn_calview','${k}');render()">${n}</button>`).join('')}</div>`;
  const badge = e => `<span class="badge kb ${kcls(e.k)} ${e.tent ? 'tentb' : ''}">${e.k}${e.tent ? '<small>仮</small>' : ''}</span>`;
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
      g += `<div class="mc ${isT ? 'td' : ''}"><span class="mn ${dow === 0 ? 'sun' : dow === 6 ? 'sat' : ''}">${d}</span>${es.slice(0, 3).map(e => `<span class="me ${kcls(e.k)} ${e.tent ? 'tentb' : ''}"><i>${KICON[e.k] || '・'}</i><em>${esc(e.x[3].replace(/大学$/, ''))}</em></span>`).join('')}${es.length > 3 ? `<span class="more">+${es.length - 3}</span>` : ''}</div>`;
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
  } else {
    body = `<div class="apscroll">${paperA()}</div>`; /* 表は縮小せず、記載欄だけ横スクロール */
  }
  const sn = simN(), simBar = sn ? `<div class="simbar"><span>仮⇔決定を${sn}件切り替えて表示中（この端末だけ）</span><button class="plain" onclick="simReset()">元に戻す</button></div>` : '';
  $('#view').innerHTML = seg + simBar + body;
  fitA();
}
/* v1.0.16 画面幅への縮小はやめ、A票の表だけを横スクロール（左の項目列は固定） */
function fitA() { const a = $('.apscroll .apaper'); if (!a) return; a.style.zoom = ''; const g = a.querySelector('.ap-grid'), sl = g ? g.scrollLeft : 0; if (g) g.scrollLeft = 0; if (g) a.querySelectorAll('.ap-t th.rl,.ap-t th.rk0,.ap-t th.sc,.ap-t th.rn,.ap-t th.sjn').forEach(th => { th.style.left = ''; th.style.position = 'static'; th.style.left = (th.getBoundingClientRect().left - g.getBoundingClientRect().left - g.clientLeft) + 'px'; th.style.position = ''; }); if (g) g.scrollLeft = sl; } /* 固定列の位置を実寸で合わせ、すき間から下の欄が透けないように */
addEventListener('resize', () => { if (st.tab === 'cal' && calView === 'ahyo') fitA(); });
/* ---------- 要項資料（会場・時間・手続きの貼り付け保存） ----------
 * 文字と画像はシート「要項資料」に保存（家族3人が同じ内容を見る・毎日の自動バックアップにも入る）。
 * 画像は送信前に端末のIndexedDBへ控えを置き、送信に成功するまで消さない。削除は「削除」の印だけ（行は残す）。 */
const CLIP_SECS = { 会場: '試験会場', 時間: '試験時間・乗換案内の資料', 手続き: '手続きの資料' };
const IMG = new Map();
let idbP = null;
function idb() { return idbP ||= new Promise((ok, ng) => { const r = indexedDB.open('juken-navi', 1); r.onupgradeneeded = () => r.result.createObjectStore('img'); r.onsuccess = () => ok(r.result); r.onerror = () => ng(r.error); }); }
async function idbGet(k) { if (IMG.has(k)) return IMG.get(k); try { const db = await idb(); return await new Promise((ok, ng) => { const q = db.transaction('img').objectStore('img').get(k); q.onsuccess = () => ok(q.result || null); q.onerror = () => ng(q.error); }); } catch { return null; } }
async function idbPut(k, v) { IMG.set(k, v); const db = await idb(); return new Promise((ok, ng) => { const t = db.transaction('img', 'readwrite'); t.objectStore('img').put(v, k); t.oncomplete = () => ok(); t.onerror = () => ng(t.error); }); }
const colName = n => { let s = ''; for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };
async function clipImg(c) {
  let d = await idbGet(c.id);
  if (!d && !st.demo && authed() && c.n) {
    const rd = async row => ((await api('/values/' + encodeURIComponent(`要項資料!A${row}:${colName(10 + c.n)}${row}`))).values || [])[0] || [];
    let x = c.row ? await rd(c.row) : [];
    if (x[0] !== c.id) { const r = await api('/values/' + encodeURIComponent('要項資料!A2:A')), i = (r.values || []).findIndex(v => v[0] === c.id); if (i < 0) return null; x = await rd(i + 2); }
    d = x.slice(10, 10 + c.n).join('');
    if (d) { IMG.set(c.id, d); idbPut(c.id, d).catch(() => { }); }
  }
  return d;
}
function hydrateClips() {
  document.querySelectorAll('img[data-cid]:not([src])').forEach(async im => {
    const c = (st.data.clips || []).find(c => c.id === im.dataset.cid); if (!c) return;
    try { const d = await clipImg(c); if (d) im.src = d; else im.closest('.cimg')?.classList.add('ng'); } catch { im.closest('.cimg')?.classList.add('ng'); }
  });
}
async function shrinkImg(file) { // 長辺1800px・JPEGに縮小（地図や要項の文字が読める大きさ）
  const url = URL.createObjectURL(file);
  try {
    const im = await new Promise((ok, ng) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ng(new Error('画像を読み込めませんでした')); i.src = url; });
    const w = im.naturalWidth, h = im.naturalHeight; let k = Math.min(1, 1800 / Math.max(w, h), Math.sqrt(3.2e6 / (w * h))), q = 0.85;
    for (let t = 0; t < 10; t++) {
      const cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k)), cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cw, ch); g.drawImage(im, 0, 0, cw, ch);
      const d = cv.toDataURL('image/jpeg', q);
      if (d.length <= (CLIP_COLS - 10) * CLIP_CHUNK) return { data: d, size: `${cw}x${ch}` };
      if (q > 0.66) q -= 0.1; else k *= 0.85;
    }
    throw new Error('画像が大きすぎます');
  } finally { URL.revokeObjectURL(url); }
}
async function addClipFiles(sec, files) {
  const key = st.procOf; let n = 0;
  for (const f of files) {
    if (!/^image\//.test(f.type)) continue;
    try { const { data, size } = await shrinkImg(f), id = uid(); await idbPut(id, data).catch(() => { }); enqueue({ type: 'clip', c: { id, key, sec, kind: '画像', text: '', size }, target: '要項資料', summary: `${key.split('｜').slice(0, 2).join(' ')} ${CLIP_SECS[sec]}に画像を追加` }, true); n++; }
    catch (e) { toast(e.message); }
  }
  if (n) { render(); toast(`${CLIP_SECS[sec]}に画像を${n}枚保存しました`); }
}
function addClipText(sec, text) {
  text = String(text || '').replace(/ /g, ' ').replace(/\n{3,}/g, '\n\n').trim(); if (!text) return false;
  const key = st.procOf;
  for (let p = 0; p < text.length; p += CLIP_CHUNK) enqueue({ type: 'clip', c: { id: uid(), key, sec, kind: 'テキスト', text: text.slice(p, p + CLIP_CHUNK), size: '' }, target: '要項資料', summary: `${key.split('｜').slice(0, 2).join(' ')} ${CLIP_SECS[sec]}に文字を追加` }, true);
  render(); toast(`${CLIP_SECS[sec]}に保存しました`); return true;
}
async function readClipboard(sec) { // 「クリップボードから」：コピーしたスクショ・文字をそのまま保存
  try {
    const items = await navigator.clipboard.read(), files = []; let text = '';
    for (const it of items) { const t = it.types.find(t => t.startsWith('image/')); if (t) files.push(new File([await it.getType(t)], 'clip', { type: t })); else if (it.types.includes('text/plain')) text += await (await it.getType('text/plain')).text(); }
    if (files.length) await addClipFiles(sec, files); else if (!addClipText(sec, text)) toast('クリップボードが空です');
  } catch (e) { toast('クリップボードを読めませんでした。下の枠を長押しして「ペースト」してください'); }
}
const linkify = t => esc(t).replace(/https?:\/\/[^\s<>"'）)]+/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`);
const clipMeta = c => `<span class="muted">${esc(String(c.at || '').slice(5, 16).replace('-', '/'))} ${esc(c.dev || '')}${c.row ? '' : ' <span class="badge warn">送信待ち</span>'}</span>`;
let clipOpen = load('jn_clipopen', {});
function toggleClip(sec) { clipOpen[sec] = !clipOpen[sec]; save('jn_clipopen', clipOpen); render(); }
function clipSec(key, sec) {
  const items = (st.data.clips || []).filter(c => c.key === key && c.sec === sec), open = !!clipOpen[sec];
  return `<div class="clip ${open ? 'open' : ''}"><button class="cliph" onclick="toggleClip('${sec}')"><b>${CLIP_SECS[sec]}</b><span class="cn">${items.length ? items.length + '件' : ''}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>
  ${open ? `<div class="clipb">${items.map(c => c.kind === '画像'
    ? `<figure class="cimg"><img data-cid="${esc(c.id)}" alt="${esc(CLIP_SECS[sec])}" onclick="viewImg(this)"><figcaption>${clipMeta(c)}<button class="plain" data-cdel="${esc(c.id)}">削除</button></figcaption></figure>`
    : `<div class="ctext"><div class="ct">${linkify(c.text)}</div><div class="cm">${clipMeta(c)}<button class="plain" data-cdel="${esc(c.id)}">削除</button></div></div>`).join('')}
    <div class="paste" contenteditable="true" role="textbox" aria-multiline="true" data-sec="${sec}" data-ph="スクショ・文字を貼り付け"></div>
    <div class="clipbtns"><button class="ghost" data-ctext="${sec}">文字を保存</button><label class="btn ghost">写真から<input type="file" accept="image/*" multiple hidden data-cfile="${sec}"></label>${navigator.clipboard && navigator.clipboard.read ? `<button class="ghost" data-cread="${sec}">クリップボードから</button>` : ''}</div></div>` : ''}</div>`;
}
function bindClips(root) {
  root.querySelectorAll('.paste').forEach(el => el.addEventListener('paste', e => { // 画像は貼った時点で保存。文字は枠に入れて「文字を保存」
    const cd = e.clipboardData; if (!cd) return;
    const files = [...(cd.files || [])].filter(f => /^image\//.test(f.type));
    if (!files.length) for (const it of cd.items || []) if (it.kind === 'file' && /^image\//.test(it.type)) { const f = it.getAsFile(); if (f) files.push(f); }
    e.preventDefault();
    if (files.length) { addClipFiles(el.dataset.sec, files); return; }
    const t = cd.getData('text/plain'); if (t) document.execCommand('insertText', false, t);
  }));
  root.querySelectorAll('[data-ctext]').forEach(b => b.onclick = () => { const el = root.querySelector(`.paste[data-sec="${b.dataset.ctext}"]`); if (!addClipText(b.dataset.ctext, el && el.innerText)) toast('枠に貼り付けてから押してください'); });
  root.querySelectorAll('[data-cfile]').forEach(i => i.onchange = () => { addClipFiles(i.dataset.cfile, [...i.files]); i.value = ''; });
  root.querySelectorAll('[data-cread]').forEach(b => b.onclick = () => readClipboard(b.dataset.cread));
  root.querySelectorAll('[data-cdel]').forEach(b => b.onclick = () => { st.delClip = b.dataset.cdel; render(); });
  hydrateClips();
}
function delClipSheet() {
  const c = st.delClip && (st.data.clips || []).find(c => c.id === st.delClip); if (!c) return '';
  return `<div class="sheet-bg" onclick="if(event.target===this){st.delClip=null;render()}"><section class="card sheet"><h2>${esc(CLIP_SECS[c.sec] || '資料')}<small>${c.kind === '画像' ? '画像' : '文字'}を削除</small></h2>
    ${c.kind === '画像' ? `<figure class="cimg"><img data-cid="${esc(c.id)}" alt=""></figure>` : `<div class="ctext"><div class="ct">${esc(c.text.slice(0, 300))}</div></div>`}
    <button style="width:100%;margin-top:10px;background:var(--bad)" onclick="delClip()">削除する</button><button class="plain" style="width:100%" onclick="st.delClip=null;render()">やめる</button></section></div>`;
}
function delClip() { const id = st.delClip; st.delClip = null; enqueue({ type: 'clipDel', cid: id, target: '要項資料', summary: `資料 ${id} を削除（シートの行は残す）` }); toast('削除しました'); }
function viewImg(im) { if (!im.src) return; const d = document.createElement('div'); d.className = 'lb'; d.innerHTML = `<button class="lbx" aria-label="閉じる">×</button><img src="${im.src}" alt="">`; d.onclick = e => { if (e.target === d || e.target.classList.contains('lbx')) d.remove(); }; document.body.appendChild(d); }

/* ---------- 手続きごとのメモ（シート「手続き進捗」のメモ欄） ---------- */
function memoSave(i) {
  const o = schoolsAll().find(o => skey(o.x) === st.procOf); if (!o) return;
  const s = procState(o.x), p = s.list[i], x = o.x, memo = ($('#pmText').value || '').trim();
  st.memoI = null;
  if (memo === (p.memo || '')) { render(); return; }
  enqueue({ type: 'proc', p: { key: s.key, univ: x[3], fac: x[4] || '', way: x[6] || '', item: p.item, due: p.due ? ymd(p.due) : '', memo }, target: '手続き進捗', summary: `${x[3]} ${p.item} のメモを${memo ? '保存' : '削除'}` });
  toast(memo ? 'メモを保存しました' : 'メモを消しました');
}
const PENCIL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>';

/* ---------- 要項の情報（要項比較と同じデータ） ---------- */
const YORDER = ['出願期間', '出願方法', '試験日', '合格発表日', '入学手続締切日', '募集人員', '入学検定料', '試験科目・配点', '解答形式', '数学の範囲', '英語外部試験', '難易度（河合塾）', '前年実績', '第1段階選抜'];
const yItems = rows => [...new Set(rows.map(r => r.item))].filter(it => it !== '必要科目（判定用）').sort((a, b) => ((YORDER.indexOf(a) + 1) || 99) - ((YORDER.indexOf(b) + 1) || 99));
const yPage = r => { const n = String(r.page || '').match(/\d+/); const base = r.pdf || r.url; return r.page ? `<a href="${esc(base)}${r.pdf && n ? '#page=' + n[0] : ''}" target="_blank" rel="noopener">p.${esc(String(r.page).replace(/^\s*p\.?\s*/i, ''))}</a>` : ''; };
/* 年度の判定：全角数字・「2027年度」などの書き方の違いを吸収し、4桁の年が対象年度より前のときだけ「前年度以前」と表示 */
const TY = () => +CFG.TARGET_YEAR || 2027;
const yearOf = v => { const m = String(v ?? '').replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248)).match(/20\d\d/g); return m ? Math.max(...m.map(Number)) : null; };
const isOldYear = v => { const y = yearOf(v); return !!y && y < TY(); };
const yCell = rs => rs.map(r => {
  const old = isOldYear(r.year);
  return `<div>${esc(r.val)}</div>${r.note ? `<div class="note">注：${esc(r.note)}</div>` : ''}<div class="src">${yPage(r)}${old ? ' <span class="badge bad">' + yearOf(r.year) + '年度の要項（' + TY() + '年度ではない）</span>' : (r.state && r.state !== '照合済' && r.state !== '未照合') ? ' <span class="badge warn">' + esc(r.state) + '</span>' : ''}</div>`;
}).join('<hr>') || '<span class="muted">—</span>';
/* 大学の公式サイト（入試情報）。アプリ内で「公式ページ」のリンク先を変更すると、そちらを優先（シート「要項資料」に保存） */
const OFFICIAL = { '上智大学': 'https://adm.sophia.ac.jp/', '青山学院大学': 'https://www.aoyama.ac.jp/', '立教大学': 'https://www.rikkyo.ac.jp/admissions/', '中央大学': 'https://www.chuo-u.ac.jp/', '法政大学': 'https://nyushi.hosei.ac.jp/', '明治大学': 'https://www.meiji.ac.jp/exam/', '明治学院大学': 'https://www.meijigakuin.ac.jp/admission/', '学習院大学': 'https://www.univ.gakushuin.ac.jp/admissions/', '成蹊大学': 'https://www.seikei.ac.jp/', '成城大学': 'https://www.seijo.ac.jp/', '武蔵大学': 'https://www.musashi.ac.jp/', '東洋大学': 'https://www.toyo.ac.jp/nyushi/', '國學院大學': 'https://www.kokugakuin.ac.jp/', '獨協大学': 'https://www.dokkyo.ac.jp/', '日本大学': 'https://www.nihon-u.ac.jp/', '駒澤大学': 'https://www.komazawa-u.ac.jp/', '専修大学': 'https://www.senshu-u.ac.jp/', '早稲田大学': 'https://www.waseda.jp/inst/admission/', '慶應義塾大学': 'https://www.keio.ac.jp/ja/admissions/', '一橋大学': 'https://www.hit-u.ac.jp/', '神戸大学': 'https://www.kobe-u.ac.jp/', '横浜国立大学': 'https://www.ynu.ac.jp/', '千葉大学': 'https://www.chiba-u.ac.jp/', '東京都立大学': 'https://www.tmu.ac.jp/', '埼玉大学': 'https://www.saitama-u.ac.jp/', '横浜市立大学': 'https://www.yokohama-cu.ac.jp/' };
const AGG = /keinet|benesse|obunsha|passnavi|toshin|yozemi|stepup/i;
const latestClip = (key, sec) => (st.data.clips || []).filter(c => c.key === key && c.sec === sec).sort((a, b) => String(b.at).localeCompare(String(a.at)))[0];
function univLinks(univ, rows) {
  const pdf = (rows.find(r => r.pdf) || {}).pdf || '', kei = (rows.find(r => /keinet/i.test(r.url || '')) || {}).url || '';
  const own = latestClip(univ, '公式URL'), src = (rows.find(r => r.url && r.url !== '#' && r.url !== pdf && !AGG.test(r.url)) || {}).url;
  return { pdf, kei, off: (own && own.text) || src || OFFICIAL[univ] || '', ownClip: own };
}
const linkBtns = (L, cls = '') => `${L.pdf ? `<a class="btn ${cls}" href="${esc(L.pdf)}" target="_blank" rel="noopener">要項PDF</a>` : ''}${L.off ? `<a class="btn ghost ${cls}" href="${esc(L.off)}" target="_blank" rel="noopener">公式ページ</a>` : ''}${L.kei ? `<a class="btn ghost kei ${cls}" href="${esc(L.kei)}" target="_blank" rel="noopener">Kei-Net</a>` : ''}`;
function saveOfficial(univ) {
  const v = ($('#offUrl').value || '').trim(); st.offEdit = false;
  if (v && !/^https?:\/\//.test(v)) { toast('https:// から始まるアドレスを貼り付けてください'); render(); return; }
  const cur = latestClip(univ, '公式URL');
  if (cur) enqueue({ type: 'clipDel', cid: cur.id, target: '要項資料', summary: `${univ} 公式ページのリンクを差し替え` }, true);
  if (v) enqueue({ type: 'clip', c: { id: uid(), key: univ, sec: '公式URL', kind: 'リンク', text: v, size: '' }, target: '要項資料', summary: `${univ} 公式ページのリンクを登録` }, true);
  render(); toast(v ? '公式ページのリンクを保存しました' : '公式ページのリンクを元に戻しました');
}
function yokoCard(key) {
  const rows = (st.data.yoko || []).filter(r => [r.univ, r.fac, r.dep, r.way].join('｜') === key), univ = key.split('｜')[0], L = univLinks(univ, rows), btns = linkBtns(L);
  const edit = st.offEdit ? `<div class="offedit"><input id="offUrl" inputmode="url" placeholder="公式ページのアドレス（https://…）" value="${esc(L.ownClip ? L.ownClip.text : '')}"><div><button onclick="saveOfficial('${esc(univ)}')">保存</button><button class="plain" onclick="st.offEdit=false;render()">やめる</button></div></div>` : '';
  const yrs = [...new Set(rows.map(r => yearOf(r.year)).filter(Boolean))].join('・');
  return `<section class="card ycard"><h2>要項 <small>${rows[0] ? (yrs ? yrs + '年度・' : '') + esc([...new Set(rows.map(r => r.state || '未照合'))].join('/')) : ''}</small></h2><div class="ybtns">${btns}<button class="pmb" onclick="st.offEdit=!st.offEdit;render()" aria-label="公式ページのリンクを変更">${PENCIL}</button></div>${edit}
    ${rows.length ? yItems(rows).map(it => `<div class="yi"><span class="yl">${esc(it)}</span><div>${yCell(rows.filter(r => r.item === it))}</div></div>`).join('') : '<p class="muted" style="margin:0">要項データはまだありません。</p>'}</section>`;
}
/* ---------- Gmail：開くボタンと、手続きごとのメールのリンク（シート「要項資料」区分=メール） ---------- */
const GMAIL = 'https://mail.google.com/mail/u/0/#inbox';
const MAIL_IC = '<svg class="mi" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5"/></svg>';
const gmailSearch = q => 'https://mail.google.com/mail/u/0/#search/' + encodeURIComponent(q);
const parseJ = t => { try { return JSON.parse(t) || {}; } catch { return {}; } };
const mailsOf = (key, item) => (st.data.clips || []).filter(c => c.key === key && c.sec === 'メール').map(c => ({ ...parseJ(c.text), id: c.id, row: c.row })).filter(m => m.url && (item == null || m.item === item));
function addMail(i) {
  const o = schoolsAll().find(o => skey(o.x) === st.procOf); if (!o) return;
  const p = procState(o.x).list[i], v = ($('#mlUrl').value || '').trim(), name = ($('#mlName').value || '').trim();
  if (!v) { toast('Gmailのリンクか、検索する言葉を入れてください'); return; }
  const isUrl = /^https?:\/\//.test(v), url = isUrl ? v : gmailSearch(v), label = name || (isUrl ? 'メール' : '検索：' + v);
  enqueue({ type: 'clip', c: { id: uid(), key: st.procOf, sec: 'メール', kind: 'リンク', text: JSON.stringify({ item: p.item, label, url }), size: '' }, target: '要項資料', summary: `${o.x[3]} ${p.item} にメールのリンクを追加` }, true);
  st.memoNoFocus = true; render(); toast('メールのリンクを保存しました');
}
function delMail(id) { st.memoNoFocus = true; enqueue({ type: 'clipDel', cid: id, target: '要項資料', summary: 'メールのリンクを削除' }, true); render(); toast('リンクを外しました'); }
const mailChips = (list, edit) => list.length ? `<div class="mails">${list.map(m => `<span class="mail"><a href="${esc(m.url)}" target="_blank" rel="noopener">${MAIL_IC}${esc(m.label || 'メール')}</a>${edit ? `<button class="plain" onclick="delMail('${esc(m.id)}')" aria-label="外す">×</button>` : ''}</span>`).join('')}</div>` : '';

/* ---------- 当日のスケジュール（時刻＋項目。区分=当日） ---------- */
const daySched = key => (st.data.clips || []).filter(c => c.key === key && c.sec === '当日').map(c => ({ ...parseJ(c.text), id: c.id, row: c.row })).filter(e => e.label || e.t).sort((a, b) => String(a.t || '99').localeCompare(String(b.t || '99')));
function saveSched(oldId) {
  const t = ($('#sdT').value || '').trim(), label = ($('#sdL').value || '').trim();
  if (!label) { toast('項目を入れてください'); return; }
  const key = st.procOf;
  if (oldId) enqueue({ type: 'clipDel', cid: oldId, target: '要項資料', summary: '当日のスケジュールを修正（古い行）' }, true);
  enqueue({ type: 'clip', c: { id: uid(), key, sec: '当日', kind: '予定', text: JSON.stringify({ t, label }), size: '' }, target: '要項資料', summary: `${key.split('｜')[0]} 当日 ${t} ${label}` }, true);
  st.sdEdit = null; render(); toast('保存しました');
}
function delSched(id) { st.sdEdit = null; enqueue({ type: 'clipDel', cid: id, target: '要項資料', summary: '当日のスケジュールを削除' }, true); render(); }
function schedCard(key, ex) {
  const list = daySched(key), ed = st.sdEdit, cur = ed && ed !== 'new' ? list.find(e => e.id === ed) : null;
  const form = e => `<div class="sdform"><input id="sdT" type="time" value="${esc(e ? e.t || '' : '')}"><input id="sdL" placeholder="例）○○駅発 ○○行き" value="${esc(e ? e.label || '' : '')}"><div><button onclick="saveSched(${e ? `'${esc(e.id)}'` : ''})">保存</button>${e ? `<button class="plain del" onclick="delSched('${esc(e.id)}')">削除</button>` : ''}<button class="plain" onclick="st.sdEdit=null;render()">やめる</button></div></div>`;
  return `<section class="card sched"><h2>当日のスケジュール <small>${ex ? md(ex) : ''}</small></h2>
    ${list.map(e => ed === e.id ? form(cur) : `<button class="sdrow" onclick="st.sdEdit='${esc(e.id)}';render()"><b>${esc(e.t || '—')}</b><span>${linkify(e.label || '')}</span>${e.row ? '' : '<span class="badge warn">送信待ち</span>'}</button>`).join('')}
    ${ed === 'new' ? form(null) : `<button class="ghost sdadd" onclick="st.sdEdit='new';render()">＋ 時刻と項目を追加</button>`}
    ${clipSec(key, '時間')}</section>`;
}

function renderPlanDetail(o) {
  const x = o.x, ps = procState(x), ex = serialToDate(x[2]), tent = realTent(x), k = skey(x), trial = !!x.trial;
  $('#view').classList.add('plan-det');
  const procCard = `<section class="card"><h2>手続き <small>${ps.n}／${ps.list.length} 完了</small></h2><div class="bar"><i style="width:${ps.n / ps.list.length * 100}%"></i></div>
    ${ps.list.map((p, i) => { const ml = trial ? [] : mailsOf(k, p.item), open = st.memoI === i; return `<div class="pw"><div class="prow"><button class="chk ${p.done ? 'd' : ''}" onclick="toggleProc(${i})"><i>${p.done ? '✓' : ''}</i><span>${esc(p.item)}${p.hint ? `<small class="phint">${esc(p.hint)}</small>` : ''}</span><span class="r">${p.done ? `<span class="muted">${esc(String(p.done).slice(5).replace('-', '/'))} 完了</span>` : p.due ? `${md(p.due)} ${limTag(p.due)}` : '<span class="muted">期限未入力</span>'}</span></button>${trial ? '' : `<button class="pmb ${p.memo || ml.length ? 'has' : ''}" onclick="st.memoI=${open ? 'null' : i};render()" aria-label="メモとメール">${PENCIL}</button>`}</div>
      ${open ? `<div class="pmedit"><textarea id="pmText" rows="3" placeholder="メモ">${esc(p.memo || '')}</textarea><div><button onclick="memoSave(${i})">メモを保存</button><button class="plain" onclick="st.memoI=null;render()">閉じる</button></div>
        <div class="mledit"><b>${MAIL_IC}関連メール</b>${mailChips(ml, true)}<input id="mlUrl" inputmode="url" placeholder="Gmailのリンク、または検索する言葉"><input id="mlName" placeholder="名前（例：出願完了メール）"><div><button class="ghost" onclick="addMail(${i})">メールを追加</button><a class="btn ghost" href="${esc(gmailSearch(x[3] || ''))}" target="_blank" rel="noopener">Gmailで探す</a></div></div></div>`
      : `${p.memo ? `<div class="pmemo" onclick="st.memoI=${i};render()">${linkify(p.memo)}</div>` : ''}${ml.length ? `<div class="pml">${mailChips(ml)}</div>` : ''}`}</div>`; }).join('')}
    ${trial ? '' : clipSec(k, '手続き')}</section>`;
  const sub = [x[1], x[6], x[16]].filter(Boolean).map(esc).join('・');
  $('#view').innerHTML = `<section class="card dhead"><div class="dh1"><button class="back" onclick="st.procOf=null;st.memoI=null;st.sdEdit=null;render()" aria-label="受験校の一覧へ">‹</button><h2>${esc(schoolName(x))}</h2>${tent ? '<span class="badge gray">仮</span>' : '<span class="badge ok">決定</span>'}<span class="dex">試験 <b>${ex ? md(ex) : '未定'}</b> ${ex ? limTag(ex) : ''}</span></div>
    <div class="dh2"><span class="muted">${sub}</span><span class="dhb">${trial ? '' : `<a class="btn ghost" href="${esc(gmailSearch(x[3] || ''))}" target="_blank" rel="noopener">${MAIL_IC}Gmail</a>`}${tent && !trial ? `<button onclick="setDecided(${o.row})">決定にする</button>` : ''}${!trial ? `<button class="ghost" data-sk="${esc(k)}" onclick="openSt(this.dataset.sk)">状態を変える</button>` : ''}</span></div>${trialBtns(x)}</section>
    <div class="dgrid"><div class="dy">${yokoCard(trial ? k.replace(/^（試）/, '') : k)}</div><div class="dp">${procCard}</div><div class="dv">${trial ? '' : schedCard(k, ex) + `<section class="card">${clipSec(k, '会場')}</section>`}</div></div>${delClipSheet()}`;
  bindClips($('#view'));
  const ta = $('#pmText'); if (ta && !st.memoNoFocus) ta.focus(); st.memoNoFocus = false;
  const sd = $('#sdL'); if (sd && !sd.value) sd.focus();
}

/* ---------- 要項比較の並び替え ---------- */
const CSORT = [['manual', '手動（長押しで移動）'], ['date', '試験日順'], ['univ', '大学ごと'], ['field', '学部系統ごと']];
const FIELD_GROUPS = [['商・経営系', /商|経営|会計|マネジメント|ビジネス/], ['経済系', /経済/], ['法・政治系', /法|政治/], ['政策・情報系', /政策|情報/], ['国際・外国語系', /国際|外国語|グローバル/], ['社会系', /社会/], ['文・人文系', /文|人間/], ['教育系', /教育/]];
const fieldOf = c => (FIELD_GROUPS.find(([, re]) => re.test((c.fac || '') + (c.dep || ''))) || ['その他'])[0];
function sortCols(list, sel) {
  const mode = localStorage.getItem('jn_csort') || 'manual', order = load('jn_corder', []);
  const ix = k => { const i = order.indexOf(k); return i < 0 ? 1e6 + sel.indexOf(k) : i; };
  const byDate = (a, b) => a.date.localeCompare(b.date) || ix(a.k) - ix(b.k);
  if (mode === 'manual') return { mode, cols: list.slice().sort((a, b) => ix(a.k) - ix(b.k)) };
  if (mode === 'date') return { mode, cols: list.slice().sort(byDate) };
  const g = c => mode === 'univ' ? c.univ : fieldOf(c), first = {};
  list.forEach(c => { if (!(g(c) in first) || c.date < first[g(c)]) first[g(c)] = c.date; });
  const gi = c => mode === 'field' ? ((FIELD_GROUPS.findIndex(f => f[0] === g(c)) + 1) || 99) : 0;
  const cols = list.slice().sort((a, b) => gi(a) - gi(b) || first[g(a)].localeCompare(first[g(b)]) || g(a).localeCompare(g(b)) || byDate(a, b));
  const groups = []; cols.forEach(c => { const n = g(c), l = groups[groups.length - 1]; if (l && l.n === n) l.c++; else groups.push({ n, c: 1 }); });
  return { mode, cols, groups };
}
function setCsort(v) { localStorage.setItem('jn_csort', v); if (v === 'manual' && !load('jn_corder', []).length) save('jn_corder', [...document.querySelectorAll('.tbl tr.hd>th[data-col]')].map(h => h.dataset.col)); render(); }
function bindColDrag(box) { // 列見出しを長押し→左右にドラッグで並べ替え（iPad・iPhone・PC）
  const tbl = box && box.querySelector('table'); if (!tbl) return;
  let tm = null, drag = null, sx = 0, sy = 0, lx = 0, raf = 0, block = false;
  const heads = () => [...tbl.querySelectorAll('tr.hd>th[data-col]')];
  const rows = () => [...tbl.rows].filter(r => !r.classList.contains('grp'));
  const mark = on => { const i = heads().findIndex(h => h.dataset.col === drag.k); rows().forEach(r => r.children[i + 1]?.classList.toggle('dcol', on)); };
  const over = x => {
    const hs = heads(), from = hs.findIndex(h => h.dataset.col === drag.k);
    const to = hs.findIndex(h => { const r = h.getBoundingClientRect(); return x >= r.left && x < r.right; });
    if (to < 0 || to === from) return;
    const r = hs[to].getBoundingClientRect(), mid = r.left + r.width / 2;
    if ((to > from && x < mid) || (to < from && x > mid)) return;
    rows().forEach(row => { const c = row.children[from + 1], t = row.children[to + 1]; if (c && t) to > from ? t.after(c) : t.before(c); });
  };
  const begin = th => {
    tm = null; drag = { k: th.dataset.col };
    if ((localStorage.getItem('jn_csort') || 'manual') !== 'manual') { tbl.querySelector('tr.grp')?.remove(); localStorage.setItem('jn_csort', 'manual'); const s = $('#csort'); if (s) s.value = 'manual'; }
    box.classList.add('dragging'); mark(true); navigator.vibrate?.(15);
    const loop = () => { if (!drag) return; const r = box.getBoundingClientRect(); if (lx < r.left + 56) box.scrollLeft -= 12; else if (lx > r.right - 56) box.scrollLeft += 12; over(lx); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
  };
  const end = () => {
    clearTimeout(tm); tm = null; removeEventListener('mousemove', mm); removeEventListener('mouseup', end);
    if (!drag) return; cancelAnimationFrame(raf); mark(false); box.classList.remove('dragging');
    save('jn_corder', heads().map(h => h.dataset.col)); drag = null; block = true; setTimeout(() => { block = false; render(); }, 80);
  };
  const down = (x, y, t) => { const th = t.closest && t.closest('tr.hd>th[data-col]'); if (!th) return; sx = lx = x; sy = y; clearTimeout(tm); tm = setTimeout(() => begin(th), 380); };
  const move = (x, y, e) => { lx = x; if (drag) { e.preventDefault(); return; } if (tm && Math.hypot(x - sx, y - sy) > 8) { clearTimeout(tm); tm = null; } };
  const mm = e => move(e.clientX, e.clientY, e);
  tbl.addEventListener('touchstart', e => { if (e.touches.length === 1) down(e.touches[0].clientX, e.touches[0].clientY, e.target); else { clearTimeout(tm); tm = null; } }, { passive: true });
  tbl.addEventListener('touchmove', e => move(e.touches[0].clientX, e.touches[0].clientY, e), { passive: false });
  tbl.addEventListener('touchend', end); tbl.addEventListener('touchcancel', end);
  tbl.addEventListener('mousedown', e => { if (e.button !== 0 || e.sourceCapabilities?.firesTouchEvents) return; down(e.clientX, e.clientY, e.target); addEventListener('mousemove', mm); addEventListener('mouseup', end); });
  tbl.addEventListener('click', e => { if (block || drag) { e.preventDefault(); e.stopPropagation(); } }, true);
  tbl.addEventListener('contextmenu', e => { if (drag || tm) e.preventDefault(); });
  tbl.addEventListener('dragstart', e => e.preventDefault());
}
let planView = 'list';
function renderPlan() {
  header(TAB_TITLE.plan, examCount());
  const tabs = `<div class="chips" style="margin-bottom:4px"><button class="chip ${planView === 'list' ? 'on' : ''}" onclick="planView='list';render()">受験校</button><button class="chip ${planView === 'tbl' ? 'on' : ''}" onclick="planView='tbl';render()">一覧比較</button><button class="chip ${planView === 'cmp' ? 'on' : ''}" onclick="planView='cmp';render()">要項比較</button><a class="chip gm" href="${GMAIL}" target="_blank" rel="noopener">${MAIL_IC}Gmail</a></div>`;
  if (planView === 'list' && st.procOf) {
    const o = schoolsAll().find(o => skey(o.x) === st.procOf);
    if (o) { renderPlanDetail(o); return; }
    st.procOf = null;
  }
  if (planView === 'tbl') { renderTbl(tabs); return; }
  if (planView === 'list') {
    const live = schoolsAll().filter(o => o.x[20] !== '辞退'), dec = live.filter(o => !isTent(o.x)), ten = live.filter(o => isTent(o.x));
    const card = o => { const x = o.x, tent = realTent(x), ps = procState(x), ex = serialToDate(x[2]);
      return `<section class="card ${tent ? 'tent' : ''}"><div onclick="st.procOf='${esc(skey(x))}';render()" style="cursor:pointer"><h2><span>${esc(schoolName(x))} ${tent ? '<span class="badge gray">仮</span>' : '<span class="badge ok">決定</span>'}</span><small>${tent ? '試験 ' + (ex ? md(ex) : '未定') : ps.n + '／' + ps.list.length + ' 完了'}</small></h2>
      ${tent ? `<div class="row"><span class="muted">${esc(x[1] || '')} ${esc(x[6] || '')}${x[16] ? '・' + esc(x[16]) : ''}</span>${ex ? limTag(ex) : ''}</div>` : `<div class="row"><span class="muted">${esc(x[1] || '')} ${esc(x[6] || '')}${x[16] ? '・' + esc(x[16]) : ''}</span><span class="muted">試験 ${ex ? md(ex) : '未定'}</span></div><div class="bar"><i style="width:${ps.n / ps.list.length * 100}%"></i></div><div class="row"><span>次：${ps.next ? esc(ps.next.item) : 'すべて完了'}</span>${ps.next && ps.next.due ? `<span>${md(ps.next.due)} ${limTag(ps.next.due)}</span>` : ''}</div>`}</div>
      ${x.trial ? '' : `<button class="ghost" style="margin-top:6px" data-sk="${esc(skey(x))}" onclick="openSt(this.dataset.sk)">状態を変える</button>`}${trialBtns(x)}</section>`; };
    $('#view').innerHTML = tabs + (live.length ? `<p class="muted" style="margin:0 4px">決定 ${dec.length}校／仮置き ${ten.length}校${viewer() && trialList().length ? `（うち「（試）」は保護者の試し置き ${trialList().length}校・この端末だけ）` : ''}</p>` + dec.map(card).join('') + ten.map(card).join('') : '<section class="card"><p class="muted">受験校リストが空です。「Explore」の提案から採用するか、シートに入力してください。</p></section>');
    return;
  }
  if (false) {
    const rows = st.data.schools.map(o => o.x);
    $('#view').innerHTML = tabs + `<section class="card"><h2>受験校 <small>${rows.length}校</small></h2>${rows.length ? rows.map(x => `<div class="row"><div><b>${esc(x[3])}</b> ${esc(x[4] || '')} ${esc(x[5] || '')}<br><span class="muted">${esc(x[1] || '')} ${esc(x[6] || '')}</span></div><div style="text-align:right">${x[16] ? `<span class="badge ${x[16] === '安全校' ? 'ok' : x[16] === '目標校' ? 'warn' : ''}">${esc(x[16])}</span>` : ''}<br><span class="muted">${esc(x[20] || '')}</span></div></div>`).join('') : '<p class="muted">受験校リストが空です。「Explore」の提案から採用するか、シートに入力してください。</p>'}</section>`;
    return;
  }
  const y = st.data.yoko;
  if (!y.length) { $('#view').innerHTML = tabs + `<section class="card"><p class="muted">要項データはまだありません。「Explore」から「この大学を調べて」と依頼すると、Claudeが公式の最新要項から出典付きで登録します。</p></section>`; return; }
  const kOf = r => [r.univ, r.fac, r.dep, r.way].join('｜');
  const cols = []; const seen = new Map();
  y.forEach(r => { const k = kOf(r); if (!seen.has(k)) { seen.set(k, { k, univ: r.univ, fac: r.fac, dep: r.dep, way: r.way, pdf: r.pdf, url: r.url, doc: r.doc, year: r.year, states: new Set() }); cols.push(seen.get(k)); } seen.get(k).states.add(r.state || '未照合'); });
  /* 受験校リストに入っている学部・方式（候補・決定）は、常に「選択中」として扱う */
  const live = st.data.schools.filter(o => o.x[20] !== '辞退'), regK = live.map(o => skey(o.x)).filter(k => seen.has(k));
  let sel = [...new Set(regK.concat(load('jn_cmp', []).filter(k => seen.has(k))))];
  const items = yItems(y);
  const JUDGE = '必要科目（判定用）', FIELD_RE = { '法': /法/, '経済': /経済/, '商・経営': /商|経営/, '文': /文/, '社会': /社会/, '国際・外国語': /国際|外国語|グローバル/, '総合政策・情報': /政策|情報/, '教育': /教育/ };
  const myFields = String(st.data.profile.志望系統 || '').split('、').filter(f => FIELD_RE[f]);
  const mySubj = new Set(String((st.data.profile.共テ科目 || '') + '、' + (st.data.profile.受講科目 || '')).split('、').map(x => x.trim()).filter(Boolean));
  cols.forEach(c => {
    c.field = !myFields.length || myFields.some(f => FIELD_RE[f].test(c.fac + (c.dep || '')));
    const j = y.find(r => kOf(r) === c.k && r.item === JUDGE); // 例）英語R＋英語L＋国語、歴史総合,日本史探究｜歴史総合,世界史探究（「、」で区切った各グループのどれか1つを満たせばよい）
    c.subj = j ? String(j.val).split('、').every(g => g.split('｜').some(a => a.split('＋').every(t => subjOK(t.trim(), mySubj)))) : null;
  });
  const flt = localStorage.getItem('jn_cflt') || 'field';
  /* 一度でも受験校リストに入れた学部・方式（外したものも含む）と、この端末で一度でも選んだものは、絞り込みに関係なく必ず表示（消えない） */
  const everK = new Set(st.data.schools.map(o => skey(o.x)).concat(load('jn_cmp_ever', [])).concat(sel));
  save('jn_cmp_ever', [...new Set(load('jn_cmp_ever', []).concat(sel))]);
  const pickBody = () => {
    const cq = String(st.cq || '').trim(), cqs = cq.split(/[\s　]+/).map(srchNorm).filter(Boolean);
    const shown = cq ? cols.filter(c => cqs.every(w => srchHay(c).includes(w))) : cols.filter(c => everK.has(c.k) || flt === 'all' || (flt === 'field' ? c.field : c.subj));
    const univs = [...new Set(shown.map(c => c.univ))];
    return `${cq ? `<p class="muted" style="margin:6px 2px">${shown.length}件</p>` : ''}<div class="seg" ${cq ? 'style="display:none"' : ''}>${[['field', '志望系統'], ['subj', '科目で受験可'], ['all', 'すべて']].map(([k, l]) => `<button class="${flt === k ? 'on' : ''}" onclick="localStorage.setItem('jn_cflt','${k}');render()">${l}</button>`).join('')}</div>${cq && !univs.length ? `<p class="muted">要項データに「${esc(cq)}」は見つかりません。</p>` : ''}${cq ? `<div class="cfind"><button type="button" class="ghost" onclick="reqFromSearch()">Claudeに要項を調べてもらう</button><button type="button" class="ghost" onclick="st.manual={univ:'',fac:'',dep:'',way:''};render()">手入力で候補に追加</button></div>` : ''}${!cq && !univs.length ? `<p class="muted">${flt === 'subj' ? '科目の判定データがある学部・方式から探します。まだ判定データがありません。' : '該当する学部・方式がありません。'}</p>` : ''}${univs.map(u => `<p style="margin:10px 0 6px;font-weight:600">${esc(u)}</p><div class="chips">${shown.filter(c => c.univ === u).map(c => { const ks = kState(c.k), lab = KST_CHIP[ks]; return `<button type="button" class="chip ${ks === 'dec' || ks === 'tent' || ks === 'cmp' ? 'on' : ''} ${ks === 'dec' || ks === 'tent' ? 'reg' : ''} ks-${ks}" data-ck="${esc(c.k)}">${esc(c.fac)}${c.dep ? ' ' + esc(c.dep) : ''}${c.way ? '・' + esc(c.way) : ''}${lab ? ` <span class="cst">${lab}</span>` : ''}${c.subj && !c.field ? ' <span class="badge find">科目で受験可</span>' : ''}</button>`; }).join('')}</div>`).join('')}`;
  };
  const picker = `<section class="card"><h2>比べる学部・方式を選ぶ <small>${sel.length}件選択中</small></h2><div class="csearch"><input id="cq" type="search" enterkeyhint="search" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="大学・学部・方式で検索（例：明治 共通テスト／めいじ）" value="${esc(st.cq || '')}"></div><div id="cpl">${pickBody()}</div>${bulkN(sel) ? `<button type="button" class="ghost" style="margin-top:10px" onclick="bulkAdd()">比較中の${bulkN(sel)}件を候補にする</button>` : ''}</section>`;
  const cell = (c, it) => yCell(y.filter(r => kOf(r) === c.k && r.item === it));
  cols.forEach(c => { c.date = yDate((y.find(r => kOf(r) === c.k && r.item === '試験日') || {}).val) || '9999'; });
  const srt = sortCols(sel.map(k => seen.get(k)), sel), chosen = srt.cols;
  const regd = k => st.data.schools.find(o => skey(o.x) === k);
  const regBtn = c => { const ks = kState(c.k); return `<button class="ghost stb ks-${ks}" data-sk="${esc(c.k)}" onclick="openSt(this.dataset.sk)">${KST_LABEL[ks]} ▾</button>` + (viewer() && ks !== 'dec' && ks !== 'tent' ? `<button class="ghost" style="margin-top:6px;padding:6px 8px;font-size:12px;width:100%" data-sug="${esc(c.k)}">本人に提案</button>` : ''); };
  const head = c => `<th data-col="${esc(c.k)}"><div>${esc(c.univ)}</div><div>${esc(c.fac)} ${esc(c.dep || '')}</div><div class="badge">${esc(c.way || '')}</div><div style="margin-top:6px;display:flex;flex-direction:column;gap:4px">${linkBtns(univLinks(c.univ, y.filter(r => kOf(r) === c.k)), 'hb')}</div><div class="note">${esc(yearOf(c.year) || '')}年度・${esc([...c.states].join('/'))}</div>${regBtn(c)}</th>`;
  const sortSel = `<select id="csort" class="mini" aria-label="並び順" onchange="setCsort(this.value)">${CSORT.map(([k, l]) => `<option value="${k}" ${srt.mode === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  const grpRow = srt.groups ? `<tr class="grp"><th></th>${srt.groups.map(g => `<th colspan="${g.c}">${esc(g.n)}</th>`).join('')}</tr>` : '';
  const table = chosen.length ? `<section class="card cmpcard"><h2>比較 <span class="srt"><small>${CFG.TARGET_YEAR}年度要項</small>${sortSel}</span></h2><div class="tbl"><table>${grpRow}<tr class="hd"><th>項目</th>${chosen.map(head).join('')}</tr>${items.map(it => `<tr><th>${esc(it)}</th>${chosen.map(c => `<td>${cell(c, it)}</td>`).join('')}</tr>`).join('')}</table></div><p class="muted">「p.○」を押すと要項PDFの該当ページを開きます。出願前には必ず要項の原文で確認してください。</p></section>` : `<section class="card"><p class="muted" style="margin:0">上で学部・方式を選ぶと、ここに横並びで表示されます。</p></section>`;
  const rk = st.regKey && seen.get(st.regKey), rs = st.regDraft ||= { state: '検討中', pos: '' };
  const regSheet = rk ? `<div class="sheet-bg" onclick="if(event.target===this){st.regKey=null;render()}"><section class="card sheet"><h2>${esc(rk.univ)} ${esc(rk.fac)} ${esc(rk.dep || '')} ${esc(rk.way || '')}<small>${viewer() ? '候補に追加' : '受験校に追加'}</small></h2>
    ${[['検討中', '候補（仮）', 'カレンダーに点線で表示。あとで決定にできます'], ['確定', '決定', '手続きチェックが始まり、Googleカレンダーにも反映されます']].map(([v, l, d]) => `<button class="opt ${rs.state === v ? 'on' : ''}" onclick="st.regDraft.state='${v}';render()"><i></i><span><b>${l}</b><br><span class="muted">${d}</span></span></button>`).join('')}
    <label>位置づけ（任意）</label><div class="chips">${['挑戦校', '目標校', '実力相応校', '安全校'].map(p => `<button class="chip ${rs.pos === p ? 'on' : ''}" onclick="st.regDraft.pos=st.regDraft.pos==='${p}'?'':'${p}';render()">${p}</button>`).join('')}</div>
    <p class="muted">${viewer() ? '受験校リストに「候補」として登録し、本人のアプリとシートのA票にも表示されます。決定にできるのは本人だけです。' : '試験日・出願締切・合格発表・手続締切は、要項データから読み取れた分を記入します。'}</p>
    <button style="width:100%;margin-top:4px" onclick="addSchool()">${viewer() ? '候補に追加する' : '追加する'}</button><button class="plain" style="width:100%" onclick="st.regKey=null;render()">やめる</button></section></div>` : '';
  const sk = st.sugKey && seen.get(st.sugKey);
  const sugSheet = sk ? `<div class="sheet-bg" onclick="if(event.target===this){st.sugKey=null;render()}"><section class="card sheet"><h2>${esc(sk.univ)} ${esc(sk.fac)} ${esc(sk.dep || '')} ${esc(sk.way || '')}<small>本人に提案</small></h2>
    <label for="sugMemo">本人へのひとこと（任意）</label><input id="sugMemo" placeholder="例）日本史で受けられるので一度見てみて">
    <p class="muted">本人の「Explore」に「保護者から」として届きます。追加するかどうかは本人が決めます。</p>
    <button style="width:100%;margin-top:4px" onclick="sendSuggest()">本人に提案する</button><button class="plain" style="width:100%" onclick="st.sugKey=null;render()">やめる</button></section></div>` : '';
  const mn = st.manual;
  const manSheet = mn ? `<div class="sheet-bg" onclick="if(event.target===this){st.manual=null;render()}"><section class="card sheet"><h2>手入力で候補に追加<small>要項データなし</small></h2>
    ${[['univ', '大学名', '例）○○大学'], ['fac', '学部', '例）商学部'], ['dep', '学科（任意）', '例）商学科'], ['way', '方式', '例）一般選抜 個別日程']].map(([k, l, ph]) => `<label>${l}</label><input id="mn_${k}" placeholder="${ph}" value="${esc(mn[k] || '')}">`).join('')}
    <p class="muted">受験校リストに「候補」で登録します。日程は受験校の詳細やシートで入力でき、要項はClaudeに調べてもらうと比較表に並びます。</p>
    <button style="width:100%;margin-top:4px" onclick="manualAdd()">候補に追加する</button><button class="plain" style="width:100%" onclick="st.manual=null;render()">やめる</button></section></div>` : '';
  $('#view').innerHTML = tabs + table + picker + regSheet + sugSheet + manSheet;
  const bindPick = () => $('#view').querySelectorAll('#cpl .chip[data-ck]').forEach(b => b.onclick = () => openSt(b.dataset.ck));
  const qi = $('#cq'); if (qi) { // 入力中は検索欄を作り直さない（日本語の変換中に画面を描き直すと入力が壊れるため、一覧だけ差し替える）
    let comp = false; const upd = () => { st.cq = qi.value; const box = $('#cpl'); if (box) { box.innerHTML = pickBody(); bindPick(); } };
    qi.addEventListener('compositionstart', () => { comp = true; });
    qi.addEventListener('compositionend', () => { comp = false; upd(); });
    qi.addEventListener('input', e => { if (comp || e.isComposing) return; upd(); });
  }
  if (mn && !mn.univ) { const f = $('#mn_univ'); if (f && cq) f.value = cq.split(/[\s　]+/)[0] || ''; }
  $('#view').querySelectorAll('[data-sug]').forEach(b => b.onclick = () => { st.sugKey = b.dataset.sug; render(); });
  $('#view').querySelectorAll('[data-reg]').forEach(b => b.onclick = () => { st.regKey = b.dataset.reg; st.regDraft = { state: '検討中', pos: '' }; render(); });
  bindPick();
  bindColDrag($('#view .cmpcard .tbl'));
}
/* 一覧比較：1方式＝1行。列幅をそろえ、重要項目（状態・日程・募集・ボーダー・教科別配点・解答形式・英語外部試験・前年実績・検定料）を横に並べる */
const z2h = t => String(t ?? '').replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248));
const shortUniv = u => String(u || '').replace(/(大学|大學)$/, '');
const shortWay = w => String(w || '').replace(/大学入学共通テスト利用入学試験/, '共テ利用').replace(/入学試験/g, '').replace(/\s+/g, ' ').trim();
const SUBJ_AB = [['日本史', '日'], ['世界史', '世'], ['地理', '地'], ['政治・経済', '政経'], ['公民', '公'], ['数学', '数'], ['国語', '国'], ['英語', '英'], ['理科', '理'], ['情報', '情'], ['地歴', '地歴']];
const subjAb = t => SUBJ_AB.reduce((s, [a, b]) => s.split(a).join(b), String(t || '')).replace(/から/, '');
/* 「試験科目・配点」（または「配点内訳」）の文を、英・国・数・地歴公・選択・他・共テ・計 の列に振り分ける。配点が書かれていない科目は「○」 */
function haiCols(t) {
  t = z2h(t); const out = {}, add = (c, v, lab) => { const o = out[c] ||= { v: 0, n: 0, mark: false, lab: [] }; if (v == null) o.mark = true; else { o.v += v; o.n++; } if (lab) o.lab.push(lab); };
  if (!t.trim()) return out;
  const tot = t.match(/計\s*(\d+)/), ktOnly = /^共通テストのみ/.test(t);
  let head = '', body = t; const ci = t.search(/[：:]/); if (ci >= 0) { head = t.slice(0, ci); body = t.slice(ci + 1); }
  const both = !ktOnly && /共通テスト/.test(head + (ci < 0 ? t : '')) && /2次|二次|個別/.test(head + (ci < 0 ? t : ''));
  if (both) { const m = head.match(/共通テスト\s*(\d{3,})/); add('kt', m ? +m[1] : null); }
  body.replace(/（[^（）]*）|\([^()]*\)/g, '').split(/[・、＋+，]/).forEach(tok => {
    tok = tok.trim(); if (!tok || /^計/.test(tok)) return;
    const m = tok.match(/^(.*?)\s*(\d+)\s*点?$/); let name = (m ? m[1] : tok).replace(/各\s*$/, '').trim(), v = m ? +m[2] : null;
    const k = tok.match(/(\d)科目/); if (v != null && /各/.test(tok) && k) v *= +k[1];
    if (!name || /^(共通テストのみ|個別)\s*計?$/.test(name)) return;
    if (/共通テスト|共テ/.test(name)) { if (!ktOnly) add('kt', v); return; }
    if (/資格|検定|スコア/.test(name)) { if (v != null) add('eng', v, '資格'); return; }
    if (/から|か|\/|／|選択|いずれか/.test(name)) return add('sel', v, subjAb(name.replace(/から\s*(\d)\s*科目/, ' 中$1').replace(/から/, '').replace(/か/g, '/')));
    if (/英|外国語/.test(name)) return add('eng', v);
    if (/国語|現代文|古文/.test(name)) return add('jpn', v);
    if (/数/.test(name)) return add('math', v);
    if (/日本史|世界史|地理|地歴|公民|政経|政治|倫理|歴史/.test(name)) return add('geo', v, subjAb(name));
    add('oth', v, name);
  });
  if (tot) out.tot = { v: +tot[1], n: 1, lab: [] };
  else { const cs = Object.values(out); if (cs.length && cs.every(o => !o.mark && o.n)) out.tot = { v: cs.reduce((a, o) => a + o.v, 0), n: 1, lab: [], calc: true }; }
  out.mode = ktOnly ? '共テのみ' : both ? '共テ＋個別' : '個別';
  return out;
}
const rangeOf = (t, re) => { const m = z2h(t).match(re); return m ? m[1].replace(/\s/g, '').replace(/[〜～~]/, '〜') : ''; };
function tblRow(c, y) {
  const rs = y.filter(r => [r.univ, r.fac, r.dep, r.way].join('｜') === c.k), it = n => rs.find(r => r.item === n), v = n => String((it(n) || {}).val ?? '').trim();
  const o = findSchool(c.k), x = o ? o.x : [];
  const subj = v('配点内訳') || v('試験科目・配点') || String(x[17] || '');
  const h = haiCols(subj), bt = rs.filter(r => r.item === '難易度（河合塾）' || r.item === '試験科目・配点').map(r => r.val + ' ' + (r.note || '')).join(' ');
  const dev = rangeOf(bt, /ボーダー偏差値\s*([\d.]+(?:\s*[〜～~]\s*[\d.]+)?)/), rate = rangeOf(bt, /得点率\s*([\d.]+(?:\s*[〜～~]\s*[\d.]+)?)/);
  const sd = (val, last, sx) => { const d = yDate(val, last); if (d && d !== '9999') return d; const s = serialToDate(sx); return s ? ymd(s) : ''; };
  const past = v('前年実績'), bai = rangeOf(past, /([\d.]+(?:\s*[〜～~]\s*[\d.]+)?)\s*倍/), low = rangeOf(past, /([\d.]+(?:\s*[〜～~]\s*[\d.]+)?)\s*[%％]/);
  const engT = v('英語外部試験') || (/出願要件|必須/.test(bt + subj) && /英語資格|英語外部|英検|TEAP|スコア/.test(bt + subj) ? '必須' : '');
  const fee = z2h(v('入学検定料') || x[19] || '').match(/\d{1,3}(?:,\d{3})+|\d{4,6}/);
  const exT = v('試験日');
  return { ...c, st: kState(c.k), ex: sd(exT, false, x[2]), exMulti: /[〜～~]|、/.test(exT), ad: sd(v('出願期間'), true, x[8]), an: sd(v('合格発表日'), false, x[10]), pr: sd(v('入学手続締切日'), false, x[11]),
    cap: z2h(v('募集人員')).replace(/名$/, ''), mrange: v('数学の範囲'), pos: String(x[16] || ''), judge: String(x[14] || ''), local: String(x[7] || '') || v('地方試験'), dev, rate, h, subj, form: v('解答形式') || (h.mode === '共テのみ' ? '共テ（マーク）' : ''), eng: engT, bai, low, past, fee: fee ? fee[0].replace(/^(\d+)(\d{3})$/, '$1,$2') : '', aw: awOf(v('出願方法')), states: c.states };
}
const TSORT = [['ex', '試験日順'], ['univ', '大学順'], ['dev', 'ボーダー順'], ['tot', '配点（計）順'], ['cap', '募集人員順']];
const TFLT = [['mine', '決定・候補'], ['cmp', '＋比較中'], ['field', '志望系統'], ['all', 'すべて']];
function renderTbl(tabs) {
  const y = st.data.yoko || [], kOf = r => [r.univ, r.fac, r.dep, r.way].join('｜'), seen = new Map();
  y.forEach(r => { const k = kOf(r); if (!seen.has(k)) seen.set(k, { k, univ: r.univ, fac: r.fac, dep: r.dep, way: r.way, states: new Set() }); seen.get(k).states.add(r.state || '未照合'); });
  st.data.schools.forEach(o => { const k = skey(o.x); if (!seen.has(k)) seen.set(k, { k, univ: o.x[3], fac: o.x[4], dep: o.x[5], way: o.x[6], states: new Set(['要項データなし']) }); });
  const flt = localStorage.getItem('jn_tflt') || 'cmp', srt = localStorage.getItem('jn_tsort') || 'ex', dir = +(localStorage.getItem('jn_tdir') || 1);
  const myFields = String(st.data.profile.志望系統 || '').split('、').filter(Boolean);
  const fieldOK = c => !myFields.length || myFields.some(f => (f === '商・経営' ? /商|経営/ : f === '国際・外国語' ? /国際|外国語|グローバル/ : f === '総合政策・情報' ? /政策|情報/ : new RegExp(f)).test((c.fac || '') + (c.dep || '')));
  const cq = String(st.tq || '').trim(), cqs = cq.split(/[\s　]+/).map(srchNorm).filter(Boolean);
  const all = [...seen.values()].map(c => tblRow(c, y));
  const rows = all.filter(r => cqs.length ? cqs.every(w => srchHay(r).includes(w)) : flt === 'all' ? true : flt === 'field' ? fieldOK(r) || r.st === 'dec' || r.st === 'tent' : flt === 'cmp' ? ['dec', 'tent', 'cmp'].includes(r.st) : ['dec', 'tent'].includes(r.st));
  const num = t => { const a = avgNum(t); return isNaN(a) ? null : a; };
  const key = r => srt === 'univ' ? r.univ + '｜' + (r.ex || '9999') : srt === 'dev' ? num(r.dev) ?? (num(r.rate) != null ? num(r.rate) - 30 : null) : srt === 'tot' ? (r.h.tot ? r.h.tot.v + (r.h.mode === '共テ＋個別' && r.h.kt ? r.h.kt.v : 0) : null) : srt === 'cap' ? num(r.cap) : (r.ex || null);
  rows.sort((a, b) => { const ka = key(a), kb = key(b); if (ka == null && kb == null) return (a.ex || '9').localeCompare(b.ex || '9'); if (ka == null) return 1; if (kb == null) return -1; const c = typeof ka === 'number' ? ka - kb : String(ka).localeCompare(String(kb)); return (c || (a.ex || '9').localeCompare(b.ex || '9') || a.univ.localeCompare(b.univ)) * (srt === 'univ' ? 1 : dir); });
  const dm = d => { if (!d) return '<span class="nd">—</span>'; const t = new Date(d + 'T00:00:00'); return `${t.getMonth() + 1}/${t.getDate()}<small>${wd[t.getDay()]}</small>`; };
  const hc = (r, k) => { const o = r.h[k]; if (!o) return '<span class="nd">—</span>'; const val = o.n ? (o.mark ? o.v + '+' : o.v) : '○'; return `${val}${o.lab.length ? `<small>${esc(o.lab.join('・'))}</small>` : ''}${o.calc ? '<small>合計</small>' : ''}`; };
  const T = (s, cls = '') => s ? `<span class="${cls}">${esc(s)}</span>` : '<span class="nd">—</span>';
  const COLS = [ // [キー, 見出し, グループ, 並べ替えキー, セル]
    ['st', '状態', '', null, r => r.st === 'dec' ? '<b class="tk dec">決定</b>' : r.st === 'tent' ? '<b class="tk tent">候補</b>' : r.st === 'cmp' ? '<b class="tk cmp">比較</b>' : '<span class="nd">—</span>'],
    ['ex', '試験', '日程', 'ex', r => dm(r.ex) + (r.exMulti ? '<small>ほか</small>' : '')], ['ad', '出願〆', '日程', null, r => dm(r.ad)], ['an', '発表', '日程', null, r => dm(r.an)], ['pr', '手続〆', '日程', null, r => dm(r.pr)],
    ['aw', '共テ成績', '出願方法', null, r => r.aw.m ? `<b class="tk aw${r.aw.m === 'Web' ? '' : r.aw.m === 'チケット' ? ' tkt' : ' unk'}">${r.aw.m === 'Web' ? 'Web連携' : r.aw.m}</b>` : '<span class="nd">—</span>'], ['post', '書類郵送', '出願方法', null, r => T(r.aw.post)],
    ['pos', '位置づけ', '本人', null, r => T(r.pos)], ['judge', '模試判定', '本人', null, r => T(r.judge, 'b')],
    ['cap', '募集', '', 'cap', r => T(r.cap)],
    ['dev', '偏差値', '河合塾ボーダー', 'dev', r => T(r.dev, 'b')], ['rate', '共テ%', '河合塾ボーダー', null, r => T(r.rate ? r.rate + '%' : '', 'b')],
    ['eng', '英', '配点', null, r => hc(r, 'eng')], ['jpn', '国', '配点', null, r => hc(r, 'jpn')], ['math', '数', '配点', null, r => hc(r, 'math')], ['geo', '地歴公', '配点', null, r => hc(r, 'geo')], ['sel', '選択', '配点', null, r => hc(r, 'sel')], ['oth', '他', '配点', null, r => hc(r, 'oth')], ['kt', '共テ', '配点', null, r => r.h.mode === '共テのみ' ? '<b class="tk kt">のみ</b>' : hc(r, 'kt')], ['tot', '計', '配点', 'tot', r => r.h.tot ? (r.h.mode === '共テ＋個別' && r.h.kt && r.h.kt.n ? `<b>${r.h.kt.v + r.h.tot.v}</b><small>2次${r.h.tot.v}</small>` : `<b>${r.h.tot.v}</b>${r.h.tot.calc ? '<small>合計</small>' : ''}`) : '<span class="nd">—</span>'],
    ['form', '解答形式', '', null, r => T(r.form)], ['engx', '英語外部', '', null, r => T(r.eng)],
    ['bai', '倍率', '前年実績', null, r => T(r.bai ? r.bai + '倍' : '')], ['low', '最低点', '前年実績', null, r => T(r.low ? r.low + '%' : '')],
    ['mr', '数学の範囲', '', null, r => T(r.mrange)], ['local', '地方会場', '', null, r => T(r.local)],
    ['fee', '検定料', '', null, r => T(r.fee)], ['src', '試験科目・配点（要項の記載）', '', null, r => `<div class="raw">${esc(r.subj) || '<span class="nd">—</span>'}</div>${r.past ? `<div class="raw sub">前年：${esc(r.past)}</div>` : ''}<div class="raw sub">${esc([...r.states].join('/'))}</div>`]];
  const groups = []; COLS.forEach(c => { const g = groups[groups.length - 1]; if (g && g.n === c[2] && c[2]) g.c++; else groups.push({ n: c[2], c: 1 }); });
  const arrow = k => srt === k ? (srt === 'univ' ? '' : dir > 0 ? ' ▲' : ' ▼') : '';
  const head = `<thead><tr class="g1"><th class="fx" rowspan="2"><button class="plain th" data-ts="univ">大学・学部・方式${srt === 'univ' ? ' ▲' : ''}</button></th>${groups.map(g => `<th colspan="${g.c}" class="${g.n ? 'gh' : 'gh0'}">${esc(g.n)}</th>`).join('')}</tr><tr class="g2">${COLS.map(c => `<th class="c-${c[0]}">${c[3] ? `<button class="plain th" data-ts="${c[3]}">${c[1]}${arrow(c[3])}</button>` : c[1]}</th>`).join('')}</tr></thead>`;
  let prevU = '';
  const body = rows.map(r => { const nu = srt === 'univ' && prevU && prevU !== r.univ; prevU = r.univ;
    return `<tr class="${r.st}${nu ? ' nu' : ''}"><th class="fx" data-k="${esc(r.k)}"><b>${esc(shortUniv(r.univ))}</b> ${esc(r.fac || '')}${r.dep ? `<small>${esc(r.dep)}</small>` : ''}<small class="w">${esc(shortWay(r.way))}</small></th>${COLS.map(c => `<td class="c-${c[0]}">${c[4](r)}</td>`).join('')}</tr>`; }).join('');
  const ctl = `<section class="card ltctl"><div class="csearch"><input id="tq" type="search" enterkeyhint="search" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="大学・学部・方式で絞り込み（例：明治 商）" value="${esc(st.tq || '')}"></div>
    <div class="ltbar"><div class="seg">${TFLT.map(([k, l]) => `<button class="${flt === k ? 'on' : ''}" data-tf="${k}">${l}</button>`).join('')}</div><select id="tsort" class="mini" aria-label="並び順">${TSORT.map(([k, l]) => `<option value="${k}" ${srt === k ? 'selected' : ''}>${l}</option>`).join('')}</select><span class="muted">${rows.length}件</span></div></section>`;
  $('#view').innerHTML = tabs + ctl + `<section class="card ltcard">${rows.length ? `<div class="ltbl"><table>${head}<tbody>${body}</tbody></table></div>` : `<p class="muted" style="margin:0">${cq ? `「${esc(cq)}」に当てはまる学部・方式はありません。` : '当てはまる学部・方式はありません。「すべて」に切り替えると要項データの全方式が並びます。'}</p>`}</section>`;
  const v = $('#view');
  v.querySelectorAll('[data-tf]').forEach(b => b.onclick = () => { localStorage.setItem('jn_tflt', b.dataset.tf); render(); });
  v.querySelectorAll('[data-ts]').forEach(b => b.onclick = () => { const k = b.dataset.ts; if (srt === k) localStorage.setItem('jn_tdir', String(-dir)); else { localStorage.setItem('jn_tsort', k); localStorage.setItem('jn_tdir', k === 'dev' || k === 'tot' || k === 'cap' ? '-1' : '1'); } render(); });
  const ts = $('#tsort'); if (ts) ts.onchange = () => { localStorage.setItem('jn_tsort', ts.value); localStorage.setItem('jn_tdir', /dev|tot|cap/.test(ts.value) ? '-1' : '1'); render(); };
  v.querySelectorAll('.ltbl th.fx[data-k]').forEach(t => t.onclick = () => openSt(t.dataset.k));
  const qi = $('#tq'); if (qi) { let comp = false, tm = 0; const upd = () => { st.tq = qi.value; clearTimeout(tm); tm = setTimeout(() => { const pos = qi.selectionStart; render(); const n = $('#tq'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch { } } }, 250); };
    qi.addEventListener('compositionstart', () => { comp = true; }); qi.addEventListener('compositionend', () => { comp = false; upd(); }); qi.addEventListener('input', e => { if (comp || e.isComposing) return; upd(); }); }
}
function manualAdd() {
  const g = k => ($('#mn_' + k).value || '').trim(), m = { univ: g('univ'), fac: g('fac'), dep: g('dep'), way: g('way') };
  if (!m.univ || !m.fac) { toast('大学名と学部を入れてください'); return; }
  const k = [m.univ, m.fac, m.dep, m.way].join('｜');
  if (st.data.schools.some(o => skey(o.x) === k && o.x[20] !== '辞退')) { toast('すでに受験校リストにあります'); return; }
  const old = st.data.schools.find(o => skey(o.x) === k && o.x[20] === '辞退');
  st.manual = null;
  applyK(k, 'tent'); render(); toast(old ? '候補に戻しました' : '候補に追加しました');
}
const YOMI = { '一橋': 'ひとつばし', '上智': 'じょうち', '中央': 'ちゅうおう', '千葉': 'ちば', '國學院': 'こくがくいん 国学院', '埼玉': 'さいたま', '学習院': 'がくしゅういん', '専修': 'せんしゅう', '慶應': 'けいおう 慶応 けいおうぎじゅく', '成城': 'せいじょう', '成蹊': 'せいけい', '日本大': 'にほんだい にちだい', '早稲田': 'わせだ そうだい', '明治': 'めいじ', '明治学院': 'めいじがくいん めいがく', '都立': 'とうきょうとりつ とりつ', '東洋': 'とうよう', '横浜国立': 'よこはまこくりつ よここく', '横浜市立': 'よこはましりつ よこいち', '武蔵': 'むさし', '法政': 'ほうせい', '獨協': 'どっきょう 独協', '神戸': 'こうべ', '立教': 'りっきょう', '青山学院': 'あおやまがくいん あおがく', '駒澤': 'こまざわ 駒沢', '商': 'しょう', '経済': 'けいざい', '経営': 'けいえい', '法学': 'ほうがく', '文学': 'ぶんがく', '政治': 'せいじ', '国際': 'こくさい', '情報': 'じょうほう', '共通テスト': 'きょうつうてすと 共テ きょうてす', '共テ': 'きょうてす 共通テスト きょうつうてすと', '一般': 'いっぱん', '全学部': 'ぜんがくぶ', '後期': 'こうき', '前期': 'ぜんき' };
function subjOK(t, my) { // 「A/B/C（2つ）」は、並んだ科目から2つ以上受けていればよい（理科基礎のように、その表記そのものが科目名のときはそのまま）
  if (my.has(t)) return true; const m = t.match(/^(.+)（(\d)つ）$/); if (!m) return false;
  return [...my].filter(x => ('/' + m[1] + '/').includes('/' + x + '/')).length >= +m[2]; // 理科基礎のように「/」を含む科目名もそのまま数える
}
function srchNorm(t) { return String(t || '').normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96)).replace(/[\s　・,，、]/g, ''); }
function srchHay(c) { const t = c.univ + c.fac + (c.dep || '') + (c.way || ''); return c._hay ||= srchNorm(t + Object.entries(YOMI).filter(([k]) => t.includes(k)).map(([, v]) => v).join('')); }
function reqFromSearch() { const q = String(st.cq || '').trim().split(/[\s　]+/); go('find'); setTimeout(() => { const u = $('#rqU'), f = $('#rqF'); if (u) u.value = q[0] || ''; if (f) f.value = q.slice(1).join(' '); }, 50); }
function yDate(v, last) { // 要項の日付表記（2027-02-14／2/14／2月14日 など）→ 'YYYY-MM-DD'。期間は最後の日
  const t = String(v || '').replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248)).replace(/(\d)\s+(?=[年月日\/])|([年月\/])\s+(?=\d)/g, '$1$2'), all = [];
  t.replace(/(?:(\d{4})[\/\-.年])?(\d{1,2})[\/月](\d{1,2})日?/g, (m, y, mo, d) => { all.push([y, +mo, +d]); return m; });
  if (!all.length) return '';
  const [y, mo, d] = last ? all[all.length - 1] : all[0]; if (mo < 1 || mo > 12 || d < 1 || d > 31) return '';
  const Y = y ? +y : (mo >= 4 ? +CFG.TARGET_YEAR - 1 : +CFG.TARGET_YEAR);
  return `${Y}-${pad(mo)}-${pad(d)}`;
}
function sendSuggest() {
  const [univ, fac, dep, way] = st.sugKey.split('｜'), memo = $('#sugMemo').value.trim();
  enqueue({ type: 'suggest', p: { univ, fac: fac || '', dep: dep || '', way: way || '', why: '【保護者から】' + (memo || '要項比較から提案') }, target: 'Claude提案', summary: `保護者から ${univ} ${fac || ''} ${way || ''} を提案` });
  st.sugKey = null; render(); toast('本人に提案しました');
}
/* 要項比較で選んだ学部・方式を、まとめて「候補（検討中）」で受験校リストへ（保護者モードは端末内の試し置き） */
function bulkTargets(sel) { return sel.filter(k => !st.data.schools.some(o => skey(o.x) === k && o.x[20] !== '辞退')); }
/* 学部・方式の状態：決定／候補／比較表だけ／選ばない（外した）。どの状態からでも、どの状態へも同じ操作で移れる（保護者モードでも同じ） */
const KST_LABEL = { dec: '決定', tent: '候補', cmp: '比較表だけ', out: '外した', none: '選んでいない' };
const KST_CHIP = { dec: '決定', tent: '候補', cmp: '比較中', out: '外した', none: '' };
function kState(k) {
  const o = findSchool(k);
  if (o && o.x[20] !== '辞退') return realTent(o.x) ? 'tent' : 'dec';
  if (load('jn_cmp', []).includes(k)) return 'cmp';
  return o || load('jn_cmp_ever', []).includes(k) ? 'out' : 'none';
}
function openSt(k) { st.stKey = k; render(); }
function stSheetHTML() {
  const k = st.stKey; if (!k) return '';
  const [univ, fac, dep, way] = k.split('｜'), cur = kState(k), now = cur === 'out' ? 'none' : cur;
  const opts = [['dec', '決定', 'カレンダー・A票・手続きチェック'], ['tent', '候補', 'カレンダー・A票に点線'], ['cmp', '比較表だけ', 'カレンダーには出さない'], ['none', '選ばない', '一覧には「外した」で残る']];
  return `<div class="sheet-bg" onclick="if(event.target===this){st.stKey=null;render()}"><section class="card sheet"><h2>${esc(univ)} ${esc(fac || '')}${dep ? ' ' + esc(dep) : ''}<small>${esc(way || '')}</small></h2>
    ${opts.map(([v, l, d]) => { return `<button class="opt ${now === v ? 'on' : ''}" data-v="${v}" onclick="setKState(st.stKey,this.dataset.v)"><i></i><span><b>${l}</b><br><span class="muted">${d}</span></span></button>`; }).join('')}
    <button class="plain" style="width:100%;margin-top:6px" onclick="st.stKey=null;render()">閉じる</button></section></div>`;
}
/* 状態を変える本体（描画・通知なし）。受験校リストの行は増やさず、外した行があればそれを戻す */
function applyK(k, t) {
  const o = findSchool(k), live = o && o.x[20] !== '辞退', [univ, fac, dep, way] = k.split('｜'), name = `${univ} ${fac || ''} ${way || ''}`.trim(), who = viewer() ? '（保護者）' : '';
  const cmp = load('jn_cmp', []).filter(x => x !== k); if (t === 'cmp') cmp.push(k); save('jn_cmp', cmp);
  save('jn_cmp_ever', [...new Set(load('jn_cmp_ever', []).concat(k))]);
  if (t === 'dec' || t === 'tent') {
    const state = t === 'dec' ? '確定' : '検討中';
    if (o && live && (t === 'dec') === !realTent(o.x)) { /* すでにその状態 */ }
    else if (o) enqueue({ type: 'status', row: o.row, key: k, state, target: '受験校リスト', summary: `${name} を${t === 'dec' ? '決定' : '候補'}に${who}` }, true);
    else addSchool(k, state, '', true);
  } else if (live) enqueue({ type: 'status', row: o.row, key: k, state: '辞退', target: '受験校リスト', summary: `${name} を${t === 'cmp' ? '比較表だけ' : '選ばない'}に${who}` }, true);
  if (o) { delete SIM[aKey(o.x)]; save('jn_sim', SIM); }
  if ((t === 'cmp' || t === 'none') && st.procOf === k) st.procOf = null;
}
function setKState(k, t) {
  st.stKey = null; if (!k) { render(); return; }
  applyK(k, t); render();
  toast({ dec: '決定にしました', tent: '候補にしました（カレンダー・A票に点線）', cmp: '比較表だけに表示します', none: '外しました（一覧には残ります）' }[t]);
}
function bulkN(sel) { return bulkTargets(sel).length; }
function bulkAdd() {
  const ks = bulkTargets(load('jn_cmp', [])); if (!ks.length) return;
  ks.forEach(k => applyK(k, 'tent'));
  render(); toast(`${ks.length}件を候補にしました。カレンダーとA票に点線で表示されます`);
}
function addSchool(key, state0, pos0, quiet) {
  const K = key || st.regKey, state1 = state0 || (st.regDraft || {}).state || '検討中', pos = pos0 != null ? pos0 : (st.regDraft || {}).pos || '';
  const [univ, fac, dep, way] = K.split('｜'), y = st.data.yoko.filter(r => [r.univ, r.fac, r.dep, r.way].join('｜') === K);
  const val = (item, last) => yDate((y.find(r => r.item === item) || {}).val, last);
  const kubun = /共通テスト利用|共テ/.test(way || '') ? '共テ利用' : /一般/.test(way || '') ? '一般' : '';
  const s = { univ, fac: fac || '', dep: dep || '', way: way || '', kubun, exam: val('試験日'), apply: val('出願期間', true), ann: val('合格発表日'), proc: val('入学手続締切日'), state: state1, pos };
  enqueue({ type: 'addSchool', s, target: '受験校リスト', summary: `${univ} ${fac || ''} ${way || ''} を${s.state === '確定' ? '決定' : '候補'}で追加${viewer() ? '（保護者）' : ''}` }, quiet);
  st.regKey = null; if (quiet) return; render(); toast(`受験校に「${s.state === '確定' ? '決定' : '候補'}」で追加しました`);
}
function renderFind() {
  header(TAB_TITLE.find, examCount());
  const ps = st.data.proposals.slice().reverse();
  $('#view').innerHTML = `<section class="card"><h2>Claudeからの提案 <small>${ps.filter(p => p.state === '未確認').length}件 未確認</small></h2>
  ${ps.length ? ps.map(p => { const fromP = String(p.why || '').startsWith('【保護者から】'); return `<div class="row" style="align-items:flex-start"><div style="flex:1"><b>${esc(p.univ)}</b> ${esc(p.fac)} ${esc(p.dep)} <span class="badge">${esc(p.way)}</span>${fromP ? ' <span class="badge pmb">保護者から</span>' : ''}<p style="margin:6px 0">${esc(fromP ? String(p.why).slice(7) : p.why)}</p>${p.url ? `<a class="src" href="${esc(p.url)}" target="_blank" rel="noopener">公式の出典を開く</a>` : ''}</div>
    <div style="display:flex;flex-direction:column;gap:6px">${p.state === '未確認' && !viewer() && p.row ? `<button onclick="answer(${p.row},'採用')">採用</button><button class="ghost" onclick="answer(${p.row},'見送り')">見送り</button>` : `<span class="badge ${p.state === '採用' ? 'ok' : 'gray'}">${esc(p.state)}</span>`}</div></div>`; }).join('') : '<p class="muted">登録した科目・志望系統をもとに、Claudeが条件に合う大学・方式を探して出典付きで提案します。届くとここに表示されます。</p>'}</section>
  <section class="card"><h2>Claudeに調べてもらう</h2><p class="muted" style="margin-top:0">気になる大学を書いて送ると、Claudeが2027年度の公式要項を調べて「Plan › 要項比較」で選べるようにします（通常1日以内）。</p>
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

/* Focus：勉強時間の記録（カウントアップ／目標時間）・集中モード・模試タイマー・集中音 */
function session() { return load('jn_run', null); }
const runElapsed = r => r ? ((r.pAt || Date.now()) - r.t - (r.paused || 0)) : 0; // 一時停止を除いた経過ms
let focusMode = localStorage.getItem('jn_fmode') || 'up', focusGoal = +(localStorage.getItem('jn_fgoal') || 60);
function renderFocus() {
  header(TAB_TITLE.focus, examCount());
  const run = session(), ex = load(LS.exam, null);
  const subs = (st.data.profile.受講科目 || SUBJECTS.join('、')).split('、').filter(Boolean);
  const goals = [25, 45, 60, 90], free = !goals.includes(focusGoal);
  const mine = st.priv.presets || [];
  $('#view').innerHTML = `
  <section class="card"><h2>勉強時間の記録</h2>
    ${run ? `<p class="muted" style="text-align:center;margin:0">${esc(run.subj)}${run.goal ? `・目標 ${run.goal}分` : ''}${run.pAt ? '・一時停止中' : ''}</p><div class="big" id="sw">--:--</div><p class="muted" id="live" style="text-align:center;margin:0 0 10px"></p>
      <button style="width:100%" onclick="openFocus()">集中モードで表示</button>
      <div style="display:flex;gap:8px;margin-top:8px"><button class="ghost" style="flex:1" onclick="pauseStudy()">${run.pAt ? '再開' : '一時停止'}</button><button class="ghost" style="flex:1" onclick="stopStudy()">終了して記録</button></div>
      <button class="plain" style="width:100%" onclick="cancelStudy()">取り消す</button>`
    : `<div class="seg">${[['up', 'カウントアップ'], ['down', '目標時間']].map(([k, l]) => `<button class="${focusMode === k ? 'on' : ''}" onclick="focusMode='${k}';localStorage.setItem('jn_fmode','${k}');render()">${l}</button>`).join('')}</div>
      <label>科目</label><select id="subj">${subs.map(s => `<option>${esc(s)}</option>`).join('')}</select>
      ${focusMode === 'down' ? `<label>時間</label><div class="chips">${goals.map(g => `<button class="chip ${focusGoal === g ? 'on' : ''}" onclick="setGoal(${g})">${g}分</button>`).join('')}<span class="chip ${free ? 'on' : ''}" style="display:flex;align-items:center;gap:4px;padding:4px 10px"><input type="number" inputmode="numeric" min="1" max="300" value="${free ? focusGoal : ''}" placeholder="自由" aria-label="時間（分）" style="width:64px;padding:4px 6px;border:0;background:transparent;color:inherit" onchange="setGoal(+this.value)">分</span></div>` : ''}
      <label>集中モードの背景</label><div class="scenes">${Object.keys(SCENES).map(k => `<button type="button" class="${sceneKey() === k ? 'on' : ''}" onclick="setScene('${k}')" aria-label="${SCENES[k][0]}">${sceneSvg(k)}<span>${SCENES[k][0]}</span></button>`).join('')}<button type="button" class="own ${sceneKey() === 'own' ? 'on' : ''}" onclick="pickPhoto()" aria-label="自分の写真">${ownPhoto() ? `<img src="${ownPhoto()}" alt=""><span>自分の写真</span>` : '<em>＋自分の写真</em>'}</button></div>
      <input type="file" id="ownPhoto" accept="image/*" style="display:none" onchange="setPhoto(this.files[0])">
      <button style="width:100%;margin-top:12px" onclick="startStudy()">スタート</button>`}
    <p class="muted">アプリを閉じても計測は続きます。記録は自分だけの保存領域に保存し、家族には「共有する範囲」で選んだ分だけが見えます。</p></section>
  <section class="card"><h2>模試タイマー <button class="plain" style="font-size:14px;font-weight:700" onclick="toggleExForm()">＋追加</button></h2>
    ${ex ? `<p class="muted" style="text-align:center;margin:0">${esc(ex.name)}（${ex.m}分）</p><div class="big" id="cd">--:--</div><button class="ghost" style="width:100%" onclick="endExam()">終了</button>` : `
    <div id="exForm" style="display:${st.exForm ? 'block' : 'none'};margin-bottom:10px">
      <label for="exName">タイトル</label><input id="exName" placeholder="例）明治 世界史 60分演習" value="${esc(st.exEdit != null ? mine[st.exEdit]?.name || '' : '')}">
      <label for="exMin">時間（分）</label><input id="exMin" type="number" inputmode="numeric" min="1" max="300" value="${st.exEdit != null ? mine[st.exEdit]?.min || 60 : 60}">
      <div style="display:flex;gap:8px;margin-top:10px"><button style="flex:1" onclick="savePreset()">${st.exEdit != null ? '保存' : '登録'}</button><button class="ghost" onclick="oncePreset()">今回だけ使う</button>${st.exEdit != null ? `<button class="ghost" onclick="delPreset()">削除</button>` : ''}</div></div>
    ${mine.length ? `<p class="muted" style="margin:0 0 6px">自分で登録（長押しで編集）</p><div class="grid2">${mine.map((p, i) => `<button class="ghost preset" data-pi="${i}">${esc(p.name)}<br><small>${p.min}分</small></button>`).join('')}</div>` : ''}
    ${st.priv.hideKyotsu ? '' : `<p class="muted" style="margin:10px 0 6px">共通テスト</p><div class="grid2">${MOSHI.map(([n, m]) => `<button class="ghost" onclick="startExam('${n}',${m})">${n}<br><small>${m}分</small></button>`).join('')}</div>`}
    <button class="plain" style="width:100%;margin-top:4px" onclick="st.priv.hideKyotsu=!st.priv.hideKyotsu;st.priv.presetsAt=nowStr();privChanged();render()">共通テストの初期セットを${st.priv.hideKyotsu ? '表示' : '隠す'}</button>`}</section>
  <section class="card"><h2>集中音</h2><div class="snd">${NOISES.map(([n, k]) => `<button class="${st.noise === k ? 'on' : ''}" onclick="toggleNoise('${k}')"><svg viewBox="0 0 24 24" aria-hidden="true">${NOISE_IC[k]}</svg>${n}</button>`).join('')}</div>
    <div class="vol"><span class="muted">音量</span><input type="range" min="0" max="100" value="${noiseVol()}" aria-label="音量" oninput="setVol(this.value)"></div>
    <label>自動で止める</label><div class="chips">${[0, 30, 60, 90].map(m => `<button class="chip ${noiseSleep === m ? 'on' : ''}" onclick="setSleep(${m})">${m ? m + '分' : 'しない'}</button>`).join('')}</div>
    <p class="muted">アプリ内で作った音です（通信・広告なし）。ホーム画面のアプリでは、画面ロック後に止まることがあります。</p>
    <button class="ghost" style="width:100%" onclick="st.iosHow=!st.iosHow;render()">iPhoneの環境音を使う</button>
    ${st.iosHow ? `<ol class="muted" style="margin:10px 0 0;padding-left:1.3em;line-height:1.7"><li>設定 › アクセシビリティ › オーディオとビジュアル › バックグラウンドサウンド で音を選ぶ</li><li>設定 › コントロールセンター に「聴覚」を追加</li><li>以後は画面右上から下へスワイプし、耳のアイコンでオン／オフ</li></ol>` : ''}</section>
  ${viewer() ? '' : `<section class="card"><h2>今日 <small>${hmStr(todayMin())} ／ 目標 ${hmStr(goalMin())}</small></h2><div class="bar"><i style="width:${Math.min(100, todayMin() / goalMin() * 100)}%"></i></div>
    <p class="muted" style="margin:8px 0 0">${remainText(todayMin(), goalMin())}</p>
    <details><summary class="muted">記録の一覧（直近10件）</summary>${myStudy().slice(-10).reverse().map(s => `<div class="row"><div>${esc(s.subj)} <span class="muted">${esc(s.kind)}</span></div><span>${md(new Date(dkey(s) + 'T00:00:00'))} ${s.min}分</span></div>`).join('') || '<p class="muted">まだ記録がありません。</p>'}</details></section>`}`;
  $('#view').querySelectorAll('.preset[data-pi]').forEach(b => { let h; const i = +b.dataset.pi;
    b.onpointerdown = () => { h = setTimeout(() => { h = null; st.exEdit = i; st.exForm = true; render(); }, 600); };
    b.onpointerup = () => { if (h) { clearTimeout(h); const p = st.priv.presets[i]; startExam(p.name, p.min); } };
    b.onpointerleave = () => clearTimeout(h); b.oncontextmenu = e => e.preventDefault(); });
  tick();
}
function setGoal(m) { if (!(m > 0)) return; focusGoal = Math.min(300, Math.round(m)); localStorage.setItem('jn_fgoal', focusGoal); render(); }
function startStudy() { save('jn_run', { subj: $('#subj').value, t: Date.now(), paused: 0, goal: focusMode === 'down' ? focusGoal : null }); wake(true); openFocus(); render(); }
function pauseStudy() { const r = session(); if (!r) return; if (r.pAt) { r.paused += Date.now() - r.pAt; r.pAt = null; } else r.pAt = Date.now(); save('jn_run', r); render(); drawFocus(); }
function cancelStudy() { localStorage.removeItem('jn_run'); closeFocus(); wake(false); render(); }
function stopStudy(done) {
  const run = session(); if (!run) return;
  let min = Math.round(runElapsed(run) / 6e4); if (run.goal) min = Math.min(min, run.goal);
  localStorage.removeItem('jn_run'); wake(false); closeFocus();
  if (done) chime();
  if (min < 1) { toast('1分未満のため記録しませんでした'); return render(); }
  const s = new Date(run.t);
  st.priv.study.push({ id: uid(), date: ymd(s), start: hm(s), min, subj: run.subj, kind: run.goal ? '学習（目標時間）' : '学習', memo: '', dev: device() });
  privChanged(); render();
  toast(`${done ? '目標時間です。' : ''}${run.subj} ${min}分を記録しました。${remainText(todayMin(), goalMin())}`);
}
/* 模試タイマーの登録（自分だけの記録） */
function toggleExForm() { st.exForm = !st.exForm; st.exEdit = null; render(); }
function exInput() { const name = $('#exName').value.trim(), min = Math.round(+$('#exMin').value); if (!(min > 0 && min <= 300)) { toast('時間は1〜300分で入れてください'); return null; } return { name, min }; }
function savePreset() { const p = exInput(); if (!p) return; if (!p.name) { toast('タイトルを入れてください'); return; } const a = st.priv.presets ||= []; if (st.exEdit != null) a[st.exEdit] = { ...a[st.exEdit], ...p }; else a.push({ id: uid(), ...p }); st.priv.presetsAt = nowStr(); st.exForm = false; st.exEdit = null; privChanged(); render(); toast('登録しました'); }
function delPreset() { st.priv.presets.splice(st.exEdit, 1); st.priv.presetsAt = nowStr(); st.exForm = false; st.exEdit = null; privChanged(); render(); }
function oncePreset() { const p = exInput(); if (!p) return; st.exForm = false; st.exEdit = null; startExam(p.name || '演習', p.min); }
function startExam(name, m) { save(LS.exam, { name, end: Date.now() + m * 6e4, m }); wake(true); render(); }
function endExam(done) {
  const ex = load(LS.exam, null); localStorage.removeItem(LS.exam); wake(false);
  if (ex && done) { beep(); st.priv.study.push({ id: uid(), date: ymd(new Date()), start: hm(new Date(ex.end - ex.m * 6e4)), min: ex.m, subj: ex.name, kind: '模試演習', memo: '', dev: device() }); privChanged(); toast('時間です。模試演習として記録しました'); }
  render();
}
const fmt = ms => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 3600) ? Math.floor(s / 3600) + ':' : ''}${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`; };
let tickH;
function tick() {
  clearTimeout(tickH);
  const run = session(), ex = load(LS.exam, null);
  if (run) {
    const e = runElapsed(run);
    if (run.goal && e >= run.goal * 6e4) return stopStudy(true);
    if ($('#sw')) $('#sw').textContent = run.goal ? fmt(run.goal * 6e4 - e) : fmt(e);
    const d = todayMin() + Math.floor(e / 6e4);
    if ($('#live')) { const c = climb(myStudy().reduce((a, s) => a + s.min, 0) + Math.floor(e / 6e4)); $('#live').textContent = `今日 ${hmStr(d)}・${remainText(d, goalMin())}` + (localStorage.getItem('jn_mtn') === '1' ? `｜${c.name} ${c.stage}合目` : ''); }
    drawFocus();
  }
  if (ex && $('#cd')) { const left = ex.end - Date.now(); $('#cd').textContent = fmt(left); if (left <= 0) return endExam(true); }
  if ((run || ex) && (st.tab === 'focus' || st.focusOn)) tickH = setTimeout(tick, 250);
}
let wl;
async function wake(on) { try { if (on && navigator.wakeLock) wl = await navigator.wakeLock.request('screen'); else if (wl) { wl.release(); wl = null; } } catch { } }
function beep() { try { const c = new AudioContext(), o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; o.connect(g); g.connect(c.destination); g.gain.setValueAtTime(.3, c.currentTime); o.start(); o.stop(c.currentTime + 1.2); } catch { } navigator.vibrate?.(800); }
function chime() { try { const c = new AudioContext(); [660, 880].forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(c.destination); const t = c.currentTime + i * .35; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.25, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + 1.6); o.start(t); o.stop(t + 1.7); }); } catch { } navigator.vibrate?.(300); }

/* 集中モード（全画面）：背景・大きな数字・小さな時刻・12時起点の輪
   カウントアップ＝時計回りに増える（1周60分）／目標時間＝設定時間を1周として満タンから反時計回りに減る */
const SCENES = {
  night: ['夜の山', '<defs><linearGradient id="sc1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1330"/><stop offset=".7" stop-color="#2b3a6b"/><stop offset="1" stop-color="#5a5f8a"/></linearGradient></defs><rect width="400" height="800" fill="url(#sc1)"/><g fill="#fff">' + Array.from({ length: 60 }, (_, i) => `<circle cx="${(i * 67) % 400}" cy="${(i * 131) % 420}" r="${i % 5 ? .8 : 1.4}" opacity="${.4 + (i % 3) * .2}"/>`).join('') + '</g><circle cx="300" cy="150" r="26" fill="#f4f1e4" opacity=".9"/><path d="M0 560L90 470 150 520 240 410 320 500 400 450V800H0z" fill="#1c2547"/><path d="M0 640L70 590 160 630 260 560 340 610 400 590V800H0z" fill="#121a36"/><path d="M0 720L120 680 220 710 320 670 400 690V800H0z" fill="#0a1026"/>'],
  dawn: ['朝の湖', '<defs><linearGradient id="sc2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7f8fb8"/><stop offset=".45" stop-color="#e9b9a0"/><stop offset=".55" stop-color="#f3d2b3"/><stop offset="1" stop-color="#6d7fa6"/></linearGradient></defs><rect width="400" height="800" fill="url(#sc2)"/><circle cx="200" cy="420" r="38" fill="#fff4e0" opacity=".85"/><path d="M0 430L80 380 150 410 230 350 300 400 400 370V450H0z" fill="#5d6587"/><rect y="450" width="400" height="350" fill="#7d8fb5" opacity=".75"/><g stroke="#fff" opacity=".35">' + Array.from({ length: 14 }, (_, i) => `<line x1="${150 + (i % 3) * 15}" x2="${250 - (i % 4) * 12}" y1="${470 + i * 16}" y2="${470 + i * 16}"/>`).join('') + '</g>'],
  rain: ['雨の窓', '<defs><linearGradient id="sc3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2d3b45"/><stop offset="1" stop-color="#4e6170"/></linearGradient><filter id="scb"><feGaussianBlur stdDeviation="14"/></filter></defs><rect width="400" height="800" fill="url(#sc3)"/><g filter="url(#scb)"><circle cx="90" cy="520" r="40" fill="#e8b46a" opacity=".55"/><circle cx="300" cy="460" r="30" fill="#f2d28c" opacity=".45"/><circle cx="220" cy="600" r="50" fill="#9fb7c9" opacity=".35"/><rect x="0" y="640" width="400" height="160" fill="#1c262e"/></g><g fill="#dfe9f2" opacity=".5">' + Array.from({ length: 70 }, (_, i) => `<ellipse cx="${(i * 53) % 400}" cy="${(i * 97) % 800}" rx="${1 + i % 3}" ry="${1.6 + i % 4}"/>`).join('') + '</g>'],
  forest: ['森', '<defs><linearGradient id="sc4" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe0cf"/><stop offset="1" stop-color="#4c6b55"/></linearGradient></defs><rect width="400" height="800" fill="url(#sc4)"/>' + [['#7d9b84', .6, 520], ['#4f7059', .8, 600], ['#2c4636', 1, 700]].map(([c, s, y]) => `<g fill="${c}">` + Array.from({ length: 7 }, (_, i) => { const x = i * 66 - 20 + (y % 40); return `<path d="M${x} ${y}l${30 * s} ${-170 * s} ${30 * s} ${170 * s}z"/><rect x="${x + 27 * s}" y="${y}" width="${6 * s}" height="200"/>`; }).join('') + '</g>').join('')],
  plain: ['無地', '<rect width="400" height="800" fill="#16181d"/><circle cx="200" cy="360" r="260" fill="#232733"/>']
};
const sceneKey = () => localStorage.getItem('jn_scene') || 'night';
const ownPhoto = () => localStorage.getItem('jn_photo');
const sceneSvg = k => `<svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${SCENES[k][1]}</svg>`;
function setScene(k) { localStorage.setItem('jn_scene', k); render(); }
function pickPhoto() { if (ownPhoto()) { setScene('own'); return; } $('#ownPhoto').click(); }
function setPhoto(f) { // 端末内だけに保存（縮小して保存）
  if (!f) return; const img = new Image(), u = URL.createObjectURL(f);
  img.onload = () => { const k = Math.min(1, 1200 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    try { localStorage.setItem('jn_photo', c.toDataURL('image/jpeg', .8)); localStorage.setItem('jn_scene', 'own'); } catch { toast('写真が大きすぎて保存できませんでした'); } URL.revokeObjectURL(u); render(); };
  img.src = u;
}
function openFocus() {
  const run = session(); if (!run) return;
  let f = $('#focusView');
  if (!f) { f = document.createElement('div'); f.id = 'focusView'; document.body.appendChild(f); }
  const k = sceneKey(), bg = k === 'own' && ownPhoto() ? `<img src="${ownPhoto()}" alt="">` : sceneSvg(k === 'own' ? 'night' : k);
  f.innerHTML = `<div class="fbg">${bg}</div><div class="fshade"></div><div class="fclock" id="fClock"></div>
    <div class="fmid"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="92" fill="none" stroke="#ffffff2a" stroke-width="3"/><circle id="fArc" cx="100" cy="100" r="92" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" transform="rotate(-90 100 100)"/><circle id="fDot" r="5" fill="#fff"/></svg>
    <div class="fnum"><b id="fNum"></b><span id="fSub"></span></div></div>
    <div class="fctl"><button onclick="pauseStudy()" id="fPause"></button><button onclick="stopStudy()">終了して記録</button><button onclick="closeFocus()">閉じる</button></div>`;
  f.className = 'on'; st.focusOn = true; quietLater();
  f.onclick = e => { if (!e.target.closest('button')) { f.classList.remove('quiet'); quietLater(); } };
  document.documentElement.requestFullscreen?.().catch(() => { });
  drawFocus(); tick();
}
let quietH; function quietLater() { clearTimeout(quietH); quietH = setTimeout(() => $('#focusView')?.classList.add('quiet'), 3000); }
function closeFocus() { const f = $('#focusView'); if (f) f.className = ''; st.focusOn = false; if (document.fullscreenElement) document.exitFullscreen?.().catch(() => { }); }
function drawFocus() {
  const run = session(); if (!st.focusOn || !run || !$('#fArc')) return;
  const C = 2 * Math.PI * 92, e = runElapsed(run) / 1000, now = new Date();
  let frac, disp;
  if (run.goal) { const tot = run.goal * 60; disp = Math.max(0, tot - e); frac = disp / tot; } // 満タンから、先端が反時計回りに12時へ戻る
  else { disp = e; frac = (e % 3600) / 3600; } // 12時から時計回りに増える（1周60分）
  $('#fClock').textContent = hm(now);
  const s = Math.round(disp); $('#fNum').textContent = (s >= 3600 ? Math.floor(s / 3600) + ':' : '') + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60);
  $('#fSub').textContent = `${run.subj}・${run.goal ? '残り' : '経過'}${run.pAt ? '（一時停止中）' : ''}`;
  $('#fArc').setAttribute('stroke-dasharray', `${(frac * C).toFixed(2)} ${C.toFixed(2)}`);
  const ang = -Math.PI / 2 + frac * 2 * Math.PI, d = $('#fDot'); d.setAttribute('cx', 100 + 92 * Math.cos(ang)); d.setAttribute('cy', 100 + 92 * Math.sin(ang)); d.style.display = frac > .002 ? '' : 'none';
  $('#fPause').textContent = run.pAt ? '再開' : '一時停止';
}

/* 集中音：端末内で計算して作る（録音ファイル・通信・広告なし）。<audio loop>で再生 */
function noiseWav(kind) {
  const SR = 22050, n = SR * 24, x = new Float32Array(n); let b = 0, b0 = 0, b1 = 0, b2 = 0, lp = 0, lp2 = 0, hp = 0, pv = 0, e = 0, ef = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 2 - 1, t = i / SR; b = (b + .02 * w) / 1.02; b0 = .99765 * b0 + w * .099; b1 = .963 * b1 + w * .2965; b2 = .57 * b2 + w * 1.0527; const pk = (b0 + b1 + b2 + w * .1848) * .11;
    if (kind === 'white') x[i] = w * .22; else if (kind === 'brown') x[i] = b * 3.2; else if (kind === 'pink') x[i] = pk * .6;
    else if (kind === 'rain') { hp = .97 * (hp + w - pv); pv = w; lp = lp + .35 * (hp - lp); if (Math.random() < .0009) e = .5 + Math.random() * .6; e *= .9965; lp2 = lp2 + .5 * (w * e - lp2); x[i] = lp * .22 + pk * .18 + lp2 * .5; }
    else if (kind === 'fire') { if (Math.random() < .00035) ef = .6 + Math.random() * .7; if (Math.random() < .004 && ef < .08) ef = .12 * Math.random(); ef *= .985; hp = .9 * (hp + w - pv); pv = w; x[i] = b * 2.2 * (.8 + .2 * Math.sin(t * 1.3)) + hp * ef * .9 + pk * .05; }
    else if (kind === 'wave') { const env = Math.pow(.5 + .5 * Math.sin(2 * Math.PI * t / 8 - 1.6), 2.2); lp = lp + (.05 + .25 * env) * (w - lp); x[i] = lp * (.15 + .85 * env) * .9 + b * .6; }
    else if (kind === 'wind') { const env = .55 + .3 * Math.sin(2 * Math.PI * t / 12) + .15 * Math.sin(2 * Math.PI * t / 4 + 1); lp = lp + .02 * env * (w - lp); lp2 = lp2 + .08 * (lp - lp2); x[i] = lp2 * 6 * env + b * .8; }
    else if (kind === 'river') { lp = lp + .25 * (w - lp); hp = .92 * (hp + lp - pv); pv = lp; x[i] = hp * .5 * (.85 + .15 * Math.sin(t * 7.1 + Math.sin(t * 2.3))) + pk * .25; }
  }
  const fade = SR; for (let i = 0; i < fade; i++) { const a = i / fade; x[i] = x[i] * a + x[n - fade + i] * (1 - a); } // つなぎ目をなめらかに
  const len = n - fade, buf = new ArrayBuffer(44 + len * 2), v = new DataView(buf), s = (o, str) => [...str].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  s(0, 'RIFF'); v.setUint32(4, 36 + len * 2, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, SR, true); v.setUint32(28, SR * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, len * 2, true);
  for (let i = 0; i < len; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 32767, true);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}
const noiseUrls = {};
const noiseVol = () => +(localStorage.getItem('jn_vol') || 70);
function setVol(v) { localStorage.setItem('jn_vol', v); $('#noise').volume = v / 100; }
let noiseSleep = 0, sleepH;
function setSleep(m) { noiseSleep = m; clearTimeout(sleepH); if (m && st.noise) sleepH = setTimeout(() => { $('#noise').pause(); st.noise = null; render(); }, m * 6e4); render(); }
function toggleNoise(k) {
  const a = $('#noise');
  if (st.noise === k) { a.pause(); st.noise = null; clearTimeout(sleepH); return render(); }
  a.src = noiseUrls[k] ||= noiseWav(k); a.volume = noiseVol() / 100; a.play().catch(() => toast('再生できませんでした'));
  st.noise = k; setSleep(noiseSleep);
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: NOISES.find(n => n[1] === k)[0], artist: '受験ナビ' });
  render();
}

/* 設定（歯車）：アプリ情報・保存状況・共有範囲・表示・カウントダウン・バックアップ・登録内容 */
function renderSettings() {
  header(TAB_TITLE.settings);
  const b = st.data.backup, sheetUrl = `https://docs.google.com/spreadsheets/d/${CFG.SHEET_ID}/edit`, pm = st.privMeta, v = st.latest;
  const latest = !v ? '<span class="muted">確認中</span>' : st.newVer ? `<span class="badge warn">v${esc(v.version)} が公開中</span>` : '<span class="badge ok">最新です</span>';
  const shareSeg = [['none', '共有しない'], ['week', '週の合計だけ'], ['day', '日ごと']];
  const sheetN = (st.data.sheetStudy || []).length;
  $('#view').innerHTML = `
  <section class="card"><h2>アプリ情報</h2>
    <div class="row"><span>バージョン</span><b>v${APP_VERSION}</b></div>
    <div class="row"><span>この版の公開日</span><span>${md(new Date(APP_RELEASED + 'T00:00:00'))}</span></div>
    <div class="row"><span>公開中の最新版</span><span>${latest}</span></div>
    ${st.newVer ? '<button style="width:100%;margin-top:6px" onclick="applyUpdate()">最新版に更新</button>' : ''}
    <details><summary class="muted">更新履歴</summary>${CHANGELOG.map(([ver, d, t]) => `<div class="row" style="align-items:flex-start"><b style="white-space:nowrap">v${ver}</b><span style="flex:1;font-size:13px">${esc(t)}<br><span class="muted">${esc(d)}</span></span></div>`).join('')}</details></section>
  ${viewer() ? '' : `<section class="card"><h2>家族と共有する範囲</h2>
    <p class="muted" style="margin:0 0 8px">勉強時間・模試タイマーの登録は、あなたのGoogleドライブの「アプリ専用の保存領域」に保存され、家族のアカウントからは見えません。</p>
    <label>勉強時間</label><div class="seg">${shareSeg.map(([k, l]) => `<button class="${st.priv.share === k ? 'on' : ''}" onclick="setShare('${k}')">${l}</button>`).join('')}</div>
    <p class="muted">${({ none: '家族には表示されません。', week: '家族には「週ごとの合計時間」だけが表示されます。科目・時刻・メモは見えません。', day: '家族には「日ごとの合計時間」だけが表示されます。科目・時刻・メモは見えません。' })[st.priv.share]}</p>
</section>
  <section class="card"><h2>自分だけの記録</h2>
    <div class="row"><span>保存先</span><span>Googleドライブ（アプリ専用の保存領域）</span></div>
    <div class="row"><span>最終保存</span><span>${esc(pm.lastSave || '—')}</span></div>
    <div class="row"><span>状態</span><span>${!st.privOK && authed() ? '<span class="badge warn">許可が必要</span>' : pm.dirty ? '<span class="badge warn">送信待ち</span>' : '<span class="badge ok">保存済み</span>'}</span></div>
    ${pm.error ? `<div class="row"><span>直近のエラー</span><span class="muted" style="text-align:right">${esc(pm.error)}</span></div>` : ''}
    ${!st.privOK && authed() ? '<button style="width:100%" onclick="signIn(false)">保存の許可を追加する</button><p class="muted">Googleの画面で「アプリ専用の保存領域」へのアクセスを許可してください。許可するまでは端末内に保管されます。</p>' : ''}
    ${sheetN && !st.priv.imported ? `<button class="ghost" style="width:100%;margin-top:6px" onclick="importSheetStudy()">共有シートにある勉強記録（${sheetN}件）を取り込む</button><p class="muted">取り込んでも共有シート側の記録はそのまま残ります。</p>` : ''}</section>`}
  <section class="card"><h2>共有データ（Googleシート）</h2>
    <div class="row"><span>正本</span><a href="${sheetUrl}" target="_blank" rel="noopener">開く</a></div>
    <div class="row"><span>最終読み込み</span><span>${esc(st.meta.lastRead || '—')}</span></div>
    <div class="row"><span>最終保存</span><span>${esc(st.meta.lastWrite || '—')}</span></div>
    ${(st.data.dupRows || []).length ? `<div class="row"><span>受験校リストの重複行</span><span><span class="badge warn">${st.data.dupRows.join('・')}行目</span></span></div>` : ''}
    <div class="row"><span>送信待ち</span><span>${st.queue.length ? `<span class="badge warn">${st.queue.length}件</span>` : '<span class="badge ok">なし</span>'}</span></div>
    ${st.meta.lastError ? `<div class="row"><span>直近のエラー</span><span class="muted" style="text-align:right">${esc(st.meta.lastError)}</span></div>` : ''}
    <p class="muted">送信待ちは端末内に保管され、通信が戻ると自動で送ります。記録は送信に成功するまで消えません。</p>
    <button class="ghost" onclick="authed()?syncAll():signIn(true)" ${st.demo ? 'disabled' : ''}>今すぐ同期</button></section>
  <section class="card"><h2>表示</h2><label class="sw"><span>Todayに山登りを表示</span><input type="checkbox" ${localStorage.getItem('jn_mtn') === '1' ? 'checked' : ''} onchange="localStorage.setItem('jn_mtn',this.checked?'1':'0')"></label></section>
  <section class="card"><h2>カウントダウンと目標</h2>
    <label>右上に表示する名前</label><input id="cdName" value="${esc(countTarget().name)}" placeholder="例：共通テスト／第一志望の試験">
    <label>日付</label><input id="cdDate" type="date" value="${esc(countTarget().date)}">
    <label>1日の勉強時間の目標</label><select id="cdGoal">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(h => `<option ${h === goalMin() / 60 ? 'selected' : ''} value="${h}">${h}時間</option>`).join('')}</select>
    <div style="display:flex;gap:8px;margin-top:12px"><button style="flex:1" onclick="saveCount()">保存</button><button class="ghost" onclick="$('#cdName').value='共通テスト';$('#cdDate').value=CFG.EXAM_DATE">共通テストに戻す</button></div></section>
  <section class="card"><h2>自動バックアップ <small>共有データ</small></h2>
    <div class="row"><span>最終バックアップ</span><span>${b[0] ? esc(typeof b[0] === 'number' ? serialToDate(b[0]).toLocaleString('ja-JP') : b[0]) : '未設定'}</span></div>
    ${b[1] ? `<div class="row"><span>最新のコピー</span><a href="${esc(b[1])}" target="_blank" rel="noopener">開く</a></div>` : ''}
    ${b[2] ? `<div class="row"><span>バックアップフォルダ</span><a href="${esc(b[2])}" target="_blank" rel="noopener">開く</a></div>` : ''}
    <p class="muted">毎日のコピー（${esc(b[3] || 30)}日分）と毎週のExcel版を、Googleドライブの「受験管理/バックアップ」に自動保存します。</p></section>
  <section class="card"><h2>登録内容</h2>${['受講科目', '共テ科目', '志望系統', '志望校', '目標時間', '登録日', '更新日'].map(k => `<div class="row"><span class="muted">${k}</span><span style="text-align:right">${esc(k === '登録日' || k === '更新日' ? fmtDay(st.data.profile[k]) : st.data.profile[k] || '—')}</span></div>`).join('')}<button class="ghost" onclick="editProfile()">変更する</button></section>
  ${adviceCard()}
  ${viewer() ? `<section class="card"><h2>保護者モード</h2><p class="muted">本人の受験校（候補・決定）は変更できません。見つけた学部は「本人に提案」で届けます。本人の勉強時間は、本人が共有を選んだ範囲（初期値：週の合計）だけ表示されます。</p><button class="ghost" onclick="localStorage.removeItem('jn_viewer');render()">保護者モードをやめる</button></section>` : ''}
  <section class="card"><button class="plain" onclick="go('home')">‹ Todayへ戻る</button></section>`;
}
function saveCount() {
  const name = $('#cdName').value.trim() || '共通テスト', date = $('#cdDate').value || CFG.EXAM_DATE, goal = $('#cdGoal').value;
  enqueue({ type: 'profile', profile: { ...st.data.profile, カウント名: name, カウント日: date, 目標時間: goal, 更新日: ymd(new Date()) }, target: 'プロフィール', summary: `カウントダウン・目標を変更（${name} ${date}／${goal}時間）` });
  toast('保存しました');
}
function go(t) { st.tab = t; localStorage.setItem(LS.tab, t); window.scrollTo(0, 0); render(); }
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => go(b.dataset.tab));

/* 起動 */
window.addEventListener('error', e => { logErr((e.message || '不明') + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno); toast('エラー：' + (e.message || '不明') + '（この画面を撮って送ってください）'); });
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
takeRedirectToken();
render();
checkUpdate();
/* 画面のデザイン（styles.css）が読み込めていないときは自動で取り直す。直らなければキャッシュを消して1回だけ開き直す */
const cssOK = () => getComputedStyle(document.documentElement).getPropertyValue('--css-ok').trim() === '1';
async function healCSS(n = 0) {
  if (cssOK()) { sessionStorage.removeItem('jn_cssfix'); return; }
  try {
    const r = await fetch('styles.css?r=' + Date.now(), { cache: 'no-store' }), t = r.ok ? await r.text() : '';
    if (t.includes('--css-ok')) { let el = document.getElementById('cssFix'); if (!el) { el = document.createElement('style'); el.id = 'cssFix'; document.head.appendChild(el); } el.textContent = t; if (cssOK()) return; }
  } catch { }
  if (n < 3) return setTimeout(() => healCSS(n + 1), 1500 * (n + 1));
  if (sessionStorage.getItem('jn_cssfix')) return;
  sessionStorage.setItem('jn_cssfix', '1');
  try { for (const k of await caches.keys()) await caches.delete(k); for (const g of (await navigator.serviceWorker?.getRegistrations()) || []) await g.unregister(); } catch { }
  location.reload();
}
healCSS(); addEventListener('load', () => healCSS()); document.addEventListener('visibilitychange', () => { if (!document.hidden) healCSS(); });
if (session() && st.tab !== "focus") tick();
/* ログインが切れていたら、開いたときに自動で再接続（10分に1回まで。同意済みなら画面操作なしで戻る） */
function autoReauth() {
  if (st.demo || authed() || !localStorage.getItem(LS.session) || !navigator.onLine || inApp()) return;
  const last = +localStorage.getItem('jn_autoauth') || 0; if (Date.now() - last < 600000) return;
  localStorage.setItem('jn_autoauth', String(Date.now())); signInRedirect(true, true);
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') autoReauth(); });
window.addEventListener('load', () => { if (st.afterRedirect) { st.afterRedirect = false; syncAll(); } else setTimeout(autoReauth, 800); if (!st.demo && localStorage.getItem(LS.session)) { const t = setInterval(() => { if (window.google?.accounts?.oauth2) { clearInterval(t); initAuth(); } }, 300); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (st.tab === 'focus' || st.focusOn || session()) tick(); checkUpdate(); } });
