/**
 * Claude連携（正本シートの Apps Script に「Claude連携」という名前で追加する）
 * 1) A票（紙様式）: 塾の紙のA票を全体再現。左欄（学習科目・英語外部資格・模試成績・確認欄）と右上の記入欄はアプリの「編集」で入れた内容、
 *    右の日程表は受験校リストから（共テ利用10列＋1/24〜2/28＋3月以降2列）自動作成
 *    - 同じ日に2つ以上ある場合は、その日の列を増やして並べる（日付見出しは結合）
 *    - 難易度はランク（MI・M・0〜13・BF）の行に ○（共テ利用）/●（個別）、1行下に（志望順位）。下段に入試科目（配点）12行・模試判定2行
 * 2) Claudeが Drive「受験管理/Claude連携」に置いたデータ（要項データ・アドバイス・Claude提案）をシートへ取り込む
 * 3) 比較表: 要項データを「列＝大学・学部・学科・方式、行＝項目」に並べ替え、リンクは列ごとに1回だけ表示
 * 初回だけ installSyncTrigger を実行（以後15分ごとに自動）。すぐ反映したいときは syncNow を実行。
 */
const SYNC_FOLDER_ID = '1o5tekO1TFhSYZZpgwUkdpvkI_sZHCDVw'; // Drive「受験管理/Claude連携」
const PAPER_SHEET = 'A票（紙様式）';

function installSyncTrigger() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'syncNow').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('syncNow').timeBased().everyMinutes(15).create();
  PropertiesService.getDocumentProperties().deleteProperty('paperHash');
  PropertiesService.getDocumentProperties().deleteProperty('cmpHash');
  PropertiesService.getDocumentProperties().deleteProperty('calHash');
  syncNow();
}

function syncNow() {
  const lock = LockService.getDocumentLock();
  if (!lock.tryLock(30000)) return;
  try { importClaudeData(); buildPaperA(); buildCompareSheet(); syncCalendarAuto(); } finally { lock.releaseLock(); }
}

/* ---------------- A票（紙様式） ---------------- */
// 塾の紙のA票と同じ並び：共テ利用10列＋1/24〜2/28（同じ日に複数あれば列を追加）＋3月以降2列、ランクは MI・M・0〜13・BF
const RANKS = [['MI', 72.5], ['M', 70], ['0', 67.5], ['1', 65], ['2', 62.5], ['3', 60], ['4', 57.5], ['5', 55], ['6', 52.5], ['7', 50], ['8', 47.5], ['9', 45], ['10', 42.5], ['11', 40], ['12', 37.5], ['13', 35], ['BF', -1e9]];
const SCALE = [[1, '', ''], [2, '90.0', '70'], [2, '80.0', '65'], [2, '70.0', '60'], [2, '60.0', '55'], [2, '50.0', '50'], [2, '40.0', '45'], [2, '30.0', '40'], [2, '︵共通テスト得点率︶', '︵偏差値︶']];
function rankScore(r) {
  const y = Number(r[24]); if (r[24] !== '' && !isNaN(y) && y) return y;
  if (r[12] !== '' && !isNaN(r[12]) && Number(r[12])) return Number(r[12]);
  if (r[13] !== '' && !isNaN(r[13]) && Number(r[13])) return (Number(r[13]) + 50) / 2; // 得点率90%＝偏差値70相当
  return -1;
}
/** 縦書きで崩れる記号（括弧・長音など）を縦書き用の字形に置き換える */
function VT(t) {
  const m = { '（': '︵', '）': '︶', '(': '︵', ')': '︶', '「': '﹁', '」': '﹂', '【': '︻', '】': '︼', '［': '﹇', '］': '﹈', '[': '﹇', ']': '﹈', 'ー': '丨', '－': '丨', '-': '丨', '―': '丨', '〜': '≀', '～': '≀', '~': '≀', '：': '︰', ':': '︰', '、': '︑', '。': '︒' };
  return String(t == null ? '' : t).replace(/[（）()「」【】［］\[\]ー－\-―〜～~：:、。]/g, function (ch) { return m[ch] || ch; });
}
/** 要項データ（Kei-Net等）から、受験校リストで空欄の難易度（偏差値・得点率）と入試科目を補う */
function readYoko(ss) {
  const sh = ss.getSheetByName('要項データ'); const map = {};
  if (!sh || sh.getLastRow() < 2) return map;
  sh.getRange(2, 1, sh.getLastRow() - 1, 7).getValues().forEach(function (r) { const k = [r[0], r[1], r[2], r[3]].join('|'); (map[k] = map[k] || []).push(r); });
  return map;
}
function avgNum(t) { const n = String(t).match(/\d+(?:\.\d+)?/g); if (!n) return NaN; const a = n.slice(0, 2); return a.reduce(function (x, y) { return x + Number(y); }, 0) / a.length; }
function enrichRow(r, ym) {
  const ys = ym[[r[3], r[4], r[5], r[6]].join('|')] || [], x = r.slice();
  const txt = ys.map(function (y) { return y[4] + ' ' + y[5] + ' ' + y[6]; }).join(' ');
  if ((x[12] === '' || x[12] == null) && (x[13] === '' || x[13] == null)) {
    const d = txt.match(/ボーダー偏差値\s*([\d.]+(?:\s*[〜～~]\s*[\d.]+)?)/), q = txt.match(/ボーダー得点率\s*([\d.]+(?:\s*[〜～~]\s*[\d.]+)?)/);
    if (d) x[12] = avgNum(d[1]); else if (q) x[13] = avgNum(q[1]);
  }
  const sj = ys.filter(function (y) { return y[4] === '試験科目・配点' || y[4] === '入試科目'; })[0];
  x.subj = sj ? String(sj[5]) : '';
  return x;
}
/** 試験科目・配点の文から「科目→配点」を取り出す（アプリと同じ規則） */
function parseHaiten(t) {
  t = String(t || ''); if (!t) return null;
  const map = {}, tot = t.match(/計\s*(\d+)/);
  const s = t.replace(/（[^（）]*）|\([^()]*\)/g, '');
  if (/^共通テストのみ/.test(s)) { if (tot) map['共通テスト'] = +tot[1]; }
  else s.split(/[・、，,＋+／\/：:]/).forEach(tok => { const m = tok.trim().match(/^(.+?)\s*(\d+)$/); if (!m || /から|各|計/.test(m[1])) return; const l = m[1].replace(/か/g, '/'); if (l.length <= 8 && map[l] == null) map[l] = +m[2]; });
  if (tot) map[map['共通テスト'] != null && /2次|二次|個別/.test(s) ? '2次計' : '計'] = +tot[1];
  return Object.keys(map).length ? map : null;
}
const H_ORDER = ['共通テスト', '英語', '国語', '数学', '数学/日本史', '数学/国語', '日本史', '地歴公民', '総合問題', '小論文'];
function haitenLabels(list) {
  const seen = []; list.forEach(h => h && Object.keys(h).forEach(k => { if (!/計$/.test(k) && seen.indexOf(k) < 0) seen.push(k); }));
  const rk = k => { const i = H_ORDER.indexOf(k); return i < 0 ? 99 : i; };
  const ls = seen.slice().sort((a, b) => rk(a) - rk(b) || seen.indexOf(a) - seen.indexOf(b)).slice(0, 10);
  ['2次計', '計'].forEach(t => { if (list.some(h => h && h[t] != null)) ls.push(t); });
  return ls;
}
function rankIndex(v) { if (v < 0) return -1; for (let i = 0; i < RANKS.length; i++) if (v >= RANKS[i][1]) return i; return RANKS.length - 1; }

/** 純粋関数：受験校リストの行 → 列への配置（同じ日に複数あれば、その日の列を増やす） */
function placeExams(rows, year) {
  const start = new Date(year, 0, 24), end = new Date(year, 1, 28, 23), key = d => d.getMonth() + '-' + d.getDate();
  const live = rows.filter(r => r[3] && r[20] !== '辞退');
  const kyotsu = live.filter(r => r[1] === '共テ利用').sort((a, b) => (dateNum(a[8]) - dateNum(b[8])) || (num(a[15]) - num(b[15])));
  const other = live.filter(r => r[1] !== '共テ利用').sort((a, b) => (dateNum(a[2]) - dateNum(b[2])) || (num(a[15]) - num(b[15])));
  const by = {}, extra = [];
  for (const r of other) {
    const d = r[2] instanceof Date ? r[2] : null;
    if (!d || d < start || d > end) { extra.push({ r, d }); continue; }
    (by[key(d)] = by[key(d)] || []).push(r);
  }
  const slots = [];
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const l = by[key(d)] || [null];
    l.forEach((r, j) => slots.push({ d: new Date(d), r, first: j === 0, n: l.length }));
  }
  return { kyotsu, slots, extra };
}
function num(v) { return v === '' || v == null || isNaN(v) ? 999 : Number(v); }
function dateNum(v) { return v instanceof Date ? v.getTime() : 9e15; }
function md(v) { return v instanceof Date ? (v.getMonth() + 1) + '/' + v.getDate() : (v || ''); }

// 左側（学習科目・英語外部資格・模試成績・確認欄）と右上の記入欄もアプリの「編集」で入れた内容（プロフィールの「A票」）から表として再現
const A_SUBJ1 = [['英語', [['英語', ['英語R'], ['英語']], ['リスニング', ['英語L'], []]]], ['数学', [['数Ⅰ', [], []], ['数ⅠA', ['数学IA'], ['数学IA']], ['数Ⅱ', [], []], ['数ⅡBC', ['数学IIBC'], ['数学IIBC']], ['数Ⅲ', [], [], 1]]],
  ['国語', [['現代文', ['国語'], ['現代文']], ['古文', ['国語'], ['古文']], ['漢文', ['国語'], ['漢文']]]], ['情報', [['情報Ⅰ', ['情報I'], ['情報']]]], ['その他', [['小論文', [], ['小論文'], 1], ['実技', [], [], 1]]]];
const A_SUBJ2 = [['理科', ['物理基礎', '化学基礎', '生物基礎', '地学基礎', '物理', '化学', '生物', '地学'].map(s => [s, [], []])],
  ['地歴公民', [['地理総合・地理探究', ['地理総合,地理探究'], ['地理']], ['歴史総合・日本史探究', ['歴史総合,日本史探究'], ['日本史']], ['歴史総合・世界史探究', ['歴史総合,世界史探究'], ['世界史']],
    ['地理総合/歴史総合/公共', ['地理総合/歴史総合/公共'], []], ['公共・倫理', ['公共,倫理'], ['倫理']], ['公共・政治・経済', ['公共,政治・経済'], ['政治・経済']]]]];
const A_CHECK = ['受験科目（国語の範囲、数学BCや Ⅲの範囲、理科（基礎）、歴史総合など）', '通うキャンパス（学年別で確認、通学時間の計算など）', '出願締切日（消印、当日必着など）', '受験日', '入学手続き締切日（一次〆切など）', '合格発表日', '出願条件（英語外部試験のスコアなど）', '取得可能な資格・免許'];
const A_INFO = [['adv', 'アドバイザー名'], ['kosha', '校舎名'], ['school', '出身・在籍高校名'], ['no', 'マナビス生番号'], ['tel', '電話番号（本人）'], ['name', '氏名'], ['tel2', '電話番号（保護者）']];

function readProfile(ss) {
  const sh = ss.getSheetByName('プロフィール'); if (!sh || sh.getLastRow() < 2) return {};
  const o = {}; sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(r => { if (r[0]) o[r[0]] = r[1]; }); return o;
}

function buildPaperA() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const src = ss.getSheetByName('受験校リスト');
  const ym = readYoko(ss);
  const rows = src.getRange(6, 1, 200, 26).getValues().map(function (r) { return r[3] ? enrichRow(r, ym) : r; });
  const prof = readProfile(ss);
  const hash = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, 'v9' + JSON.stringify(rows.map(function (r) { return r.concat([r.subj || '']); })) + JSON.stringify(prof)));
  const props = PropertiesService.getDocumentProperties();
  let sh = ss.getSheetByName(PAPER_SHEET);
  if (sh && props.getProperty('paperHash') === hash) return; // 変更なし
  let A = {}; try { A = JSON.parse(prof['A票'] || '{}') || {}; } catch (e) { A = {}; }
  const year = 2027, wd = '日月火水木金土';
  const p = placeExams(rows, year);
  // 列：左欄 1〜15、すき間 16、表の見出し 17〜20、表の本体 21〜
  const LW = 15, G0 = 17, K = Math.max(10, p.kyotsu.length), S = p.slots.length, E = Math.max(2, p.extra.length);
  const C0 = G0 + 4, D0 = C0 + K, X0 = D0 + S, NC = X0 + E - 1;
  // 行：見出し 5、大学名〜方式は各4行（方式は3行）、日付4行、ランク17行、入試科目12行、模試判定2行
  const HR = 5, RU = 6, FR = [[RU, 4, '大学名', 3], [RU + 4, 4, '学部', 4], [RU + 8, 4, '学科', 5], [RU + 12, 3, '方式', 6]];
  const RD = RU + 15, R0 = RD + 4, RS = R0 + RANKS.length, RJ = RS + 12, NR = Math.max(RJ + 1, 48);
  if (!sh) sh = ss.insertSheet(PAPER_SHEET, 2);
  if (sh.getMaxColumns() < NC) sh.insertColumnsAfter(sh.getMaxColumns(), NC - sh.getMaxColumns());
  if (sh.getMaxRows() < NR) sh.insertRowsAfter(sh.getMaxRows(), NR - sh.getMaxRows());
  sh.setFrozenRows(0); sh.setFrozenColumns(0); // 先に固定を解除（固定境界をまたぐ結合エラー防止）
  sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).breakApart(); sh.clear(); sh.clearConditionalFormatRules();

  const v = []; for (let r = 0; r < NR; r++) v.push(new Array(NC).fill(''));
  const set = (r, c, x) => { v[r - 1][c - 1] = x == null ? '' : x; };
  const merges = [], blacks = [], boxes = [];
  const M = (r, c, h, w) => { if (h > 1 || w > 1) merges.push([r, c, h, w]); };

  // ---- 上部 ----
  set(1, 1, (year - 1) + '年度　（A票）　受験予定カレンダー①'); M(1, 1, 2, LW);
  set(3, 1, '最終更新 ' + Utilities.formatDate(new Date(), 'Asia/Tokyo', 'M/d HH:mm') + (rows.some(r => r[3] && (!r[20] || r[20] === '検討中')) ? '　薄紫の列＝候補（検討中）' : ''));
  set(1, G0, '《記入上の注意》★この受験予定カレンダーは下書き用です。受験大学・受験を検討している大学も全て記入してください。');
  set(2, G0, '★受験科目・受験日程、取得可能資格等に関しては、必ず受験大学のHP等でご自身で調べてご記入ください。');
  const IF = A.info || {}, IC = NC - 15; // 右上の記入欄（7項目：2組×4行）
  set(1, IC - 8, '提出締切日：　12月　15日'); M(1, IC - 8, 1, 7);
  A_INFO.forEach(([k, n], i) => { const r = 1 + Math.floor(i / 2), c = IC + (i % 2) * 8; set(r, c, n); M(r, c, 1, 3); set(r, c + 3, IF[k] || ''); M(r, c + 3, 1, 5); });
  boxes.push([1, IC, 4, 16]);

  // ---- 左欄：学習科目 ----
  set(HR, 1, '学習科目に○をつけてください\n※共通テスト科目、2次・一般試験科目の両方を記入して下さい。'); M(HR, 1, 1, LW); blacks.push([HR, 1, 1, LW]);
  const kt = String(prof['共テ科目'] || '').split('、'), jk = String(prof['受講科目'] || '').split('、'), SO = A.subj || {};
  const on = (s, t) => { const o = SO[s[0]]; return o && o[t] != null ? !!o[t] : (t === 'k' ? s[1] : s[2]).some(x => (t === 'k' ? kt : jk).indexOf(x) >= 0); };
  const subjTable = (r, groups, labW) => {
    set(r, 1, '教科'); M(r, 1, 1, labW); set(r + 1, 1, '科目'); M(r + 1, 1, 4, labW); set(r + 5, 1, '共テ'); M(r + 5, 1, 1, labW); set(r + 6, 1, '2次'); M(r + 6, 1, 1, labW);
    let c = 1 + labW;
    groups.forEach(([g, l]) => {
      set(r, c, g); M(r, c, 1, l.length);
      l.forEach(s => { set(r + 1, c, VT(s[0])); M(r + 1, c, 4, 1); if (s[3]) blacks.push([r + 5, c, 1, 1]); else set(r + 5, c, on(s, 'k') ? '○' : ''); set(r + 6, c, on(s, 'j') ? '○' : ''); c++; });
    });
    boxes.push([r, 1, 7, LW]);
    return r + 7;
  };
  let lr = subjTable(RU, A_SUBJ1, 2); lr = subjTable(lr + 1, A_SUBJ2, 1);
  const subjNameRows = [RU + 1, RU + 9];

  // ---- 左欄：英語外部資格スコア ----
  const EK = A.eiken || [], EW = [3, 2, 2, 2, 2, 2, 1, 1], EH = ['英語外部資格名', '取得年月日', '合否', '総合', 'R', 'L', 'W', 'S'];
  const ER = lr; set(ER, 1, '《英語外部資格スコア》'); M(ER, 1, 1, LW);
  const rowW = (r, ws, vals) => { let c = 1; ws.forEach((w, i) => { set(r, c, vals[i]); M(r, c, 1, w); c += w; }); };
  rowW(ER + 1, EW, EH); for (let i = 0; i < 3; i++) rowW(ER + 2 + i, EW, EW.map((_, j) => (EK[i] || [])[j] || ''));
  boxes.push([ER + 1, 1, 4, LW]);

  // ---- 左欄：模試成績 ----
  const MR = ER + 5, MO = A.moshi || {}; set(MR, 1, '《模試成績》'); M(MR, 1, 1, LW);
  [['全統共通テスト模試', 'k', 0], ['全統記述模試', 'w', 1]].forEach(([t, k, blk], j) => {
    const r = MR + 1 + j * 4, m = MO[k] || {};
    rowW(r, [5, 4, 4, 2], [t, '総合1', '総合2', '得点率']);
    rowW(r + 1, [5, 4, 4, 2], [m.kai || '', m.s1 || '', m.s2 || '', blk ? '' : (m.rate || '')]); if (blk) blacks.push([r + 1, 14, 1, 2]);
    const sj = m.subj || ['英語'], dv = m.dev || [];
    rowW(r + 2, [1, 2, 2, 2, 2, 2, 2, 2], ['科目'].concat([0, 1, 2, 3, 4, 5, 6].map(i => sj[i] != null ? sj[i] : (i ? '' : '英語'))));
    rowW(r + 3, [1, 2, 2, 2, 2, 2, 2, 2], ['偏差値'].concat([0, 1, 2, 3, 4, 5, 6].map(i => dv[i] || '')));
    boxes.push([r, 1, 4, LW]);
  });

  // ---- 左欄：確認欄 ----
  const CR = MR + 9, CK = A.chk || [];
  set(CR, 1, '《提出前に必ずご確認下さい》'); M(CR, 1, 1, LW);
  set(CR + 1, 1, '“' + year + '年度大学募集要項”にて、保護者様・生徒様の目で必ず直接ご確認の上、受験校をお選びください。確認し次第、下記の□に“チェックを入れ”、期日までにご提出ください。'); M(CR + 1, 1, 2, LW);
  A_CHECK.forEach((t, i) => { set(CR + 3 + i, 1, CK[i] ? '☑' : '□'); set(CR + 3 + i, 2, t); M(CR + 3 + i, 2, 1, LW - 1); });
  const SR = CR + 3 + A_CHECK.length;
  set(SR, 1, '上記項目を含め、全大学募集要項で全出願において確認いたしました。'); M(SR, 1, 1, LW);
  set(SR + 1, 1, '生徒様署名'); M(SR + 1, 1, 1, LW); set(SR + 2, 1, '保護者様署名'); M(SR + 2, 1, 1, LW);
  boxes.push([CR + 1, 1, SR + 3 - (CR + 1), LW]);
  const LAST = SR + 2;
  if (sh.getMaxRows() < LAST) sh.insertRowsAfter(sh.getMaxRows(), LAST - sh.getMaxRows());
  while (v.length < LAST) v.push(new Array(NC).fill(''));

  // ---- 右：日程表 ----
  set(HR, G0, '試験日'); M(HR, G0, 1, 4);
  FR.forEach(([r, h, t]) => { set(r, G0, t); M(r, G0, h, 4); });
  const autoSubj = [];
  ['地方試験地', '出願締切日', '合格発表日', '入学手続締切日'].forEach((t, i) => { set(RD + i, G0, t); M(RD + i, G0, 1, 4); });
  set(R0, G0, VT('↓難易度（ランク）・得点率↑')); M(R0, G0, RANKS.length, 1);
  let sr = R0; SCALE.forEach(s => { set(sr, G0 + 1, s[1]); set(sr, G0 + 2, s[2]); if (s[0] > 1) { M(sr, G0 + 1, s[0], 1); M(sr, G0 + 2, s[0], 1); } sr += s[0]; });
  RANKS.forEach((rk, i) => set(R0 + i, G0 + 3, rk[0]));
  const HT = A.haiten || {}, HL = HT.labels || [], HC = HT.cells || {};
  set(RS, G0, VT('入試科目（配点）')); M(RS, G0, 12, 1);
  const autoL = haitenLabels(rows.filter(r => r[3] && r[20] !== '辞退').map(r => parseHaiten(r.subj))), manualL = HL.some(h => h);
  const LBL = []; for (let i = 0; i < 12; i++) LBL.push(manualL ? HL[i] || '' : autoL[i] || '');
  for (let i = 0; i < 12; i++) { set(RS + i, G0 + 1, LBL[i]); M(RS + i, G0 + 1, 1, 3); }
  set(RJ, G0, '模試判定'); M(RJ, G0, 2, 1); set(RJ, G0 + 1, '全統共通テスト'); M(RJ, G0 + 1, 1, 3); set(RJ + 1, G0 + 1, '全統記述'); M(RJ + 1, G0 + 1, 1, 3);
  set(HR, C0, '共通テスト利用入試（私立大学）'); M(HR, C0, 1, K);
  p.slots.forEach((s, i) => { if (s.first) { set(HR, D0 + i, (s.d.getDate() === 1 ? (s.d.getMonth() + 1) + '/' : '') + s.d.getDate() + '\n' + wd[s.d.getDay()]); if (s.n > 1) M(HR, D0 + i, 1, s.n); } });
  for (let i = 0; i < E; i++) { const d = p.extra[i] && p.extra[i].d; set(HR, X0 + i, d ? (d.getMonth() + 1) + '/' + d.getDate() + '\n' + wd[d.getDay()] : '3/'); }
  const fill = (c, r) => {
    FR.forEach(([rr, h, t, col]) => set(rr, c, VT(r[col])));
    set(RD, c, r[7]); set(RD + 1, c, md(r[8])); set(RD + 2, c, md(r[10])); set(RD + 3, c, md(r[11]));
    const ri = rankIndex(rankScore(r));
    if (ri >= 0) {
      set(R0 + ri, c, r[1] === '共テ利用' ? '○' : '●');
      if (r[15] !== '' && r[15] != null) { if (ri < RANKS.length - 1) set(R0 + ri + 1, c, '(' + r[15] + ')'); else set(R0 + ri, c, v[R0 + ri - 1][c - 1] + '(' + r[15] + ')'); }
    }
    const hc = HC[[r[3], r[4], r[5], r[6]].join('|')] || [];
    const hz = parseHaiten(r.subj);
    for (let i = 0; i < 12; i++) { if (hc[i] !== '' && hc[i] != null) set(RS + i, c, hc[i]); else if (hz && LBL[i] && hz[LBL[i]] != null) set(RS + i, c, hz[LBL[i]]); }
    set(r[1] === '共テ利用' ? RJ : RJ + 1, c, r[14] || '');
  };
  p.kyotsu.forEach((r, i) => fill(C0 + i, r));
  p.slots.forEach((s, i) => { if (s.r) fill(D0 + i, s.r); });
  p.extra.forEach((s, i) => fill(X0 + i, s.r));
  sh.getRange(1, 1, v.length, NC).setValues(v);

  // ---- 体裁 ----
  const black = '#000000', white = '#FFFFFF', SOLID = SpreadsheetApp.BorderStyle.SOLID, MED = SpreadsheetApp.BorderStyle.SOLID_MEDIUM;
  sh.getRange(1, 1, v.length, NC).setFontSize(9).setVerticalAlignment('middle').setWrap(true);
  sh.getRange(HR, G0, RJ + 2 - HR, NC - G0 + 1).setBorder(true, true, true, true, true, true, black, SOLID).setHorizontalAlignment('center');
  boxes.forEach(([r, c, h, w]) => sh.getRange(r, c, h, w).setBorder(true, true, true, true, true, true, black, SOLID).setHorizontalAlignment('center'));
  sh.getRange(1, IC, 4, 16).setBorder(true, true, true, true, false, true, black, SOLID).setHorizontalAlignment('left').setFontSize(8);
  merges.forEach(([r, c, h, w]) => sh.getRange(r, c, h, w).merge());
  sh.getRange(1, 1).setFontSize(16).setFontWeight('bold').setVerticalAlignment('bottom'); sh.getRange(3, 1).setFontSize(8).setFontColor('#808080');
  sh.getRange(1, G0, 2, 1).setFontSize(8).setWrap(false); sh.getRange(1, IC - 8).setFontWeight('bold').setHorizontalAlignment('right');
  blacks.forEach(([r, c, h, w]) => sh.getRange(r, c, h, w).setBackground(black).setFontColor(white).setFontWeight('bold'));
  sh.getRange(HR, 1, 1, LW).setFontSize(8);
  [ER, MR, CR].forEach(r => sh.getRange(r, 1).setHorizontalAlignment('left').setFontWeight('bold'));
  sh.getRange(CR, 1).setHorizontalAlignment('center');
  sh.getRange(CR + 1, 1, SR + 3 - (CR + 1), LW).setHorizontalAlignment('left').setFontSize(8);
  sh.getRange(CR + 3, 1, A_CHECK.length, 1).setHorizontalAlignment('center').setFontSize(11);
  subjNameRows.forEach(r => sh.getRange(r, 1, 4, LW).setVerticalText(true).setFontSize(7).setVerticalAlignment('top'));
  sh.getRange(HR, G0, FR[3][0] + 3 - HR, 4).setBackground(black).setFontColor(white).setFontWeight('bold').setVerticalText(true);
  sh.getRange(HR, G0).setVerticalText(false);
  sh.getRange(R0, G0, RANKS.length, 1).setVerticalText(true);
  sh.getRange(R0 + RANKS.length - 2, G0 + 1, 2, 2).setVerticalText(true).setFontSize(7);
  sh.getRange(RS, G0, 12, 1).setVerticalText(true); sh.getRange(RJ, G0, 2, 1).setVerticalText(true);
  sh.getRange(HR, C0).setFontWeight('bold');
  sh.getRange(RU, C0, 15, NC - C0 + 1).setVerticalText(true).setVerticalAlignment('top');
  sh.getRange(R0, C0, RANKS.length, NC - C0 + 1).setFontSize(10);
  FR.forEach(([r, h]) => sh.getRange(r, C0, h, NC - C0 + 1).mergeVertically());
  p.slots.forEach((s, i) => { if (!s.first) return; const c = sh.getRange(HR, D0 + i); if (s.d.getDay() === 0) c.setFontColor('#C00000'); else if (s.d.getDay() === 6) c.setFontColor('#0070C0'); });
  sh.setColumnWidths(1, LW, 22); sh.setColumnWidth(16, 12);
  sh.setColumnWidth(G0, 22); sh.setColumnWidths(G0 + 1, 2, 34); sh.setColumnWidth(G0 + 3, 26); sh.setColumnWidths(C0, NC - C0 + 1, 22);
  sh.setRowHeights(1, 4, 20); sh.setRowHeight(HR, 44); sh.setRowHeights(RU, 15, 27); sh.setRowHeights(RD, v.length - RD + 1, 18);
  sh.getRange(HR, G0 + 3, RJ + 2 - HR, 1).setBorder(null, null, null, true, null, null, black, MED);
  [R0, RS, RJ].forEach(r => sh.getRange(r, G0, 1, NC - G0 + 1).setBorder(true, null, null, null, null, null, black, MED));
  // 候補（状態が空欄・検討中）の列は薄い紫地＋灰色文字で、決定と見分けられるようにする
  const tentR = r => r && (!r[20] || r[20] === '検討中');
  const tcols = [];
  p.kyotsu.forEach((r, i) => { if (tentR(r)) tcols.push(C0 + i); });
  p.slots.forEach((s, i) => { if (tentR(s.r)) tcols.push(D0 + i); });
  p.extra.forEach((e, i) => { if (tentR(e.r)) tcols.push(X0 + i); });
  tcols.forEach(c => sh.getRange(RU, c, RJ + 2 - RU, 1).setBackground('#ECEAF8').setFontColor('#6B6B8A'));
  safeFreeze(sh, HR, 0);
  props.setProperty('paperHash', hash);
}

/** 固定行・列を設定する。固定の境界をまたぐ結合セルがあれば先に解除し、それでも失敗したら固定なしで続行（同期全体は止めない） */
function safeFreeze(sh, rows, cols) {
  const all = sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).getMergedRanges();
  all.forEach(m => {
    const r1 = m.getRow(), r2 = m.getLastRow(), c1 = m.getColumn(), c2 = m.getLastColumn();
    if ((rows > 0 && r1 <= rows && r2 > rows) || (cols > 0 && c1 <= cols && c2 > cols)) m.breakApart();
  });
  try { sh.setFrozenRows(rows); } catch (e) { console.warn('行の固定をスキップ: ' + e.message); }
  try { sh.setFrozenColumns(cols); } catch (e) { console.warn('列の固定をスキップ: ' + e.message); }
}

/* ---------------- Claudeからのデータ取り込み ---------------- */
// ファイル形式（JSON）: {"sheet":"要項データ","mode":"upsert|append|replace","keyCols":[0,1,2,3,4],"rows":[[...],...]}
function importClaudeData() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const folder = DriveApp.getFolderById(SYNC_FOLDER_ID);
  const files = folder.getFiles(), todo = [];
  while (files.hasNext()) { const f = files.next(); if (/\.json$/i.test(f.getName()) && f.getName().indexOf('済_') !== 0) todo.push(f); }
  todo.sort((a, b) => a.getName() < b.getName() ? -1 : 1);
  const log = ss.getSheetByName('変更履歴');
  for (const f of todo) {
    let msg;
    try {
      const d = JSON.parse(f.getBlob().getDataAsString('UTF-8'));
      const sh = ss.getSheetByName(d.sheet); if (!sh) throw new Error('シートがありません: ' + d.sheet);
      const w = sh.getLastColumn(), rows = (d.rows || []).map(r => { const x = r.slice(0, w).map(c => c == null ? '' : c); while (x.length < w) x.push(''); return x; });
      const last = sh.getLastRow();
      let cur = last > 1 ? sh.getRange(2, 1, last - 1, w).getValues() : [];
      if (d.mode === 'replace') cur = rows;
      else if (d.mode === 'upsert') {
        const kc = d.keyCols || [0], key = r => kc.map(i => String(r[i]).trim()).join('｜');
        const pos = new Map(cur.map((r, i) => [key(r), i]));
        rows.forEach(r => { const k = key(r); if (pos.has(k)) cur[pos.get(k)] = r; else { pos.set(k, cur.length); cur.push(r); } });
      } else cur = cur.concat(rows);
      if (last > 1) sh.getRange(2, 1, last - 1, w).clearContent();
      if (cur.length) sh.getRange(2, 1, cur.length, w).setNumberFormat('@').setValues(cur.map(r => r.map(c => String(c))));
      msg = `${rows.length}件（${d.mode}）`;
      f.setName('済_' + f.getName());
    } catch (e) { msg = 'エラー: ' + e.message; }
    if (log) log.appendRow([Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd HH:mm:ss'), 'Claude取込', f.getName(), msg, 'Claude']);
  }
}

/* ---------------- 比較表（要項データの並べ替え表示） ---------------- */
function buildCompareSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const src = ss.getSheetByName('要項データ'); if (!src) return;
  const last = src.getLastRow();
  const data = last > 1 ? src.getRange(2, 1, last - 1, 15).getDisplayValues().filter(r => r[0]) : [];
  const hash = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(data)));
  const props = PropertiesService.getDocumentProperties();
  let sh = ss.getSheetByName('比較表');
  if (sh && props.getProperty('cmpHash') === hash) return;
  if (!sh) sh = ss.insertSheet('比較表');
  const ORDER = ['出願期間', '試験日', '合格発表日', '入学手続締切日', '入学検定料', '試験科目・配点', '第1段階選抜'];
  const cols = [], idx = new Map(), items = [];
  data.forEach(r => {
    const k = r.slice(0, 4).join('｜');
    if (!idx.has(k)) { idx.set(k, cols.length); cols.push({ h: r.slice(0, 4), pdf: r[10], url: r[7], doc: r[8], year: r[11], states: new Set(), cells: {} }); }
    const c = cols[idx.get(k)]; c.states.add(r[14] || '未照合');
    if (items.indexOf(r[4]) < 0) items.push(r[4]);
    const txt = r[5] + (r[6] ? '\n注：' + r[6] : '') + (r[9] ? '\n（p.' + r[9] + '）' : '');
    c.cells[r[4]] = c.cells[r[4]] ? c.cells[r[4]] + '\n―\n' + txt : txt;
  });
  items.sort((a, b) => ((ORDER.indexOf(a) + 1) || 99) - ((ORDER.indexOf(b) + 1) || 99));
  const H = ['大学', '学部', '学科', '方式', '年度', '要項PDF', '公式ページ', '照合状態'];
  const nr = H.length + items.length, nc = cols.length + 1;
  sh.setFrozenRows(0); sh.setFrozenColumns(0);
  sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).breakApart(); sh.clear();
  if (!cols.length) { sh.getRange(1, 1).setValue('要項データが入ると、ここに大学・学部・方式ごとの列で並びます。'); props.setProperty('cmpHash', hash); return; }
  if (sh.getMaxColumns() < nc) sh.insertColumnsAfter(sh.getMaxColumns(), nc - sh.getMaxColumns());
  if (sh.getMaxRows() < nr) sh.insertRowsAfter(sh.getMaxRows(), nr - sh.getMaxRows());
  const link = (u, t) => u ? '=HYPERLINK("' + String(u).replace(/"/g, '%22') + '","' + t + '")' : '';
  const v = H.map((h, i) => [h].concat(cols.map(c => i < 4 ? c.h[i] : i === 4 ? c.year : i === 5 ? link(c.pdf, '要項PDFを開く') : i === 6 ? (c.url && c.url !== c.pdf ? link(c.url, '公式ページを開く') : '') : [...c.states].join('／'))));
  items.forEach(it => v.push([it].concat(cols.map(c => c.cells[it] || ''))));
  sh.getRange(1, 1, nr, nc).setNumberFormat('@');
  sh.getRange(1, 1, nr, nc).setValues(v);
  sh.getRange(6, 2, 2, nc - 1).setNumberFormat('General');
  sh.getRange(6, 2, 2, nc - 1).setFormulas(v.slice(5, 7).map(r => r.slice(1)));
  sh.getRange(1, 1, nr, nc).setWrap(true).setVerticalAlignment('top').setFontSize(10).setBorder(true, true, true, true, true, true, '#BBBBBB', SpreadsheetApp.BorderStyle.SOLID);
  sh.getRange(1, 1, nr, 1).setBackground('#000000').setFontColor('#FFFFFF').setFontWeight('bold');
  sh.getRange(1, 2, 4, nc - 1).setBackground('#DDEBF7').setFontWeight('bold');
  sh.getRange(5, 2, 4, nc - 1).setBackground('#F2F2F2');
  sh.setColumnWidth(1, 110); sh.setColumnWidths(2, nc - 1, 200);
  safeFreeze(sh, H.length, 1);
  cols.forEach((c, i) => { if (c.year && String(c.year).indexOf('2027') < 0) sh.getRange(5, i + 2).setBackground('#FCDEDB'); if ([...c.states].some(s => s.indexOf('要照合') === 0)) sh.getRange(8, i + 2).setBackground('#FDEEE3'); });
  props.setProperty('cmpHash', hash);
}


/* ---------------- Googleカレンダー自動反映（受験校リスト → 共有カレンダー「受験予定（亜朗）」） ----------------
 * 15分ごとの syncNow から呼ばれ、受験校リストの日付・状態が変わったときだけ作り直す。
 * 状態「検討中」（空欄含む）は「（仮）」付き、「辞退」は削除。W列に予定IDを保存（手動メニュー版と共通）。 */
const CAL_NAME_AUTO = '受験予定（亜朗）';
function syncCalendarAuto() {
  const sh = SpreadsheetApp.getActive().getSheetByName('受験校リスト'); if (!sh) return;
  const last = sh.getLastRow(); if (last < 6) return;
  const v = sh.getRange(6, 1, last - 5, 26).getValues();
  const sig = JSON.stringify(v.map(r => [r[1], r[2], r[3], r[4], r[5], r[6], r[8], r[9], r[10], r[11], r[20]].map(x => x instanceof Date ? x.getTime() : x)));
  const props = PropertiesService.getDocumentProperties(), hash = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, sig, Utilities.Charset.UTF_8));
  if (props.getProperty('calHash') === hash) return;
  const found = CalendarApp.getCalendarsByName(CAL_NAME_AUTO);
  const cal = found.length ? found[0] : CalendarApp.createCalendar(CAL_NAME_AUTO, { color: CalendarApp.Color.ORANGE });
  const kinds = [[2, '試験'], [8, '出願締切'], [10, '合格発表'], [11, '手続締切']];
  v.forEach((r, i) => {
    const row = 6 + i;
    String(r[22] || '').split(',').filter(String).forEach(id => { try { const e = cal.getEventById(id); if (e) e.deleteEvent(); } catch (err) {} });
    if (!r[3] || r[20] === '辞退') { if (r[22]) sh.getRange(row, 23).setValue(''); return; }
    const tent = !r[20] || r[20] === '検討中';
    const label = (tent ? '（仮）' : '') + [r[3], r[4], r[5], r[6]].filter(String).join(' ');
    const desc = `状態：${r[20] || '検討中'}／区分：${r[1]}／締切種別：${r[9]}\n※必ず${new Date().getFullYear() + (new Date().getMonth() >= 3 ? 1 : 0)}年度の募集要項で確認すること\n受験ナビ https://takashino-t.github.io/juken-navi/`;
    const ids = [];
    kinds.forEach(([c, k]) => {
      const d = r[c];
      if (d instanceof Date) {
        const ev = cal.createAllDayEvent(`【${k}】${label}`, d, { description: desc });
        if (!tent && k === '出願締切') { ev.addPopupReminder(60 * 24 * 7); ev.addPopupReminder(60 * 24 * 2); }
        if (!tent && k === '手続締切') ev.addPopupReminder(60 * 24 * 3);
        ids.push(ev.getId());
      }
    });
    sh.getRange(row, 23).setValue(ids.join(','));
  });
  props.setProperty('calHash', hash);
}
