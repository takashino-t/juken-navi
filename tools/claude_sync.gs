/**
 * Claude連携（正本シートの Apps Script に「Claude連携」という名前で追加する）
 * 1) A票（紙様式）: 受験校リストから、紙のA票と同じ並び（共テ利用10列＋1/25〜2/28の日付固定列＋3月以降）で自動作成
 *    - 同じ日に2つ以上ある場合は、紙のルールどおり近くの空き日程の列に入れ、「実施日」の行に本当の日付を表示
 *    - 難易度はランク（MI・M・0〜7）の行に ○（共テ利用）/●（個別）と（志望順位）を表示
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
const RANKS = [['MI', 72.5], ['M', 70], ['0', 67.5], ['1', 65], ['2', 62.5], ['3', 60], ['4', 57.5], ['5', 55], ['6', 52.5], ['7', 50], ['8以下', -1e9]];
function rankIndex(v) { if (v === '' || v == null || isNaN(v) || v === 0) return -1; for (let i = 0; i < RANKS.length; i++) if (v >= RANKS[i][1]) return i; return RANKS.length - 1; }

/** 純粋関数：受験校リストの行 → 列への配置（テスト可能） */
function placeExams(rows, year) {
  const start = new Date(year, 0, 25), days = 35; // 1/25〜2/28
  const dayIdx = d => Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - start) / 864e5);
  const live = rows.filter(r => r[3] && r[20] !== '辞退');
  const kyotsu = live.filter(r => r[1] === '共テ利用').sort((a, b) => (dateNum(a[8]) - dateNum(b[8])) || (num(a[15]) - num(b[15])));
  const other = live.filter(r => r[1] !== '共テ利用').sort((a, b) => (dateNum(a[2]) - dateNum(b[2])) || (num(a[15]) - num(b[15])));
  const slots = new Array(days).fill(null), extra = [];
  for (const r of other) {
    const d = r[2] instanceof Date ? r[2] : null, i = d ? dayIdx(d) : -1;
    if (i < 0 || i >= days) { extra.push({ r, shifted: false }); continue; }
    let j = -1;
    for (let k = i; k < days; k++) if (!slots[k]) { j = k; break; }
    if (j < 0) for (let k = i - 1; k >= 0; k--) if (!slots[k]) { j = k; break; }
    if (j < 0) extra.push({ r, shifted: true }); else slots[j] = { r, shifted: j !== i };
  }
  return { kyotsu, slots, extra, start, days };
}
function num(v) { return v === '' || v == null || isNaN(v) ? 999 : Number(v); }
function dateNum(v) { return v instanceof Date ? v.getTime() : 9e15; }
function md(v) { return v instanceof Date ? (v.getMonth() + 1) + '/' + v.getDate() : (v || ''); }

function buildPaperA() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const src = ss.getSheetByName('受験校リスト');
  const rows = src.getRange(6, 1, 200, 26).getValues();
  const hash = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(rows)));
  const props = PropertiesService.getDocumentProperties();
  let sh = ss.getSheetByName(PAPER_SHEET);
  if (sh && props.getProperty('paperHash') === hash) return; // 変更なし
  const year = 2027;
  const p = placeExams(rows, year);
  const K = Math.max(10, p.kyotsu.length), E = Math.max(4, p.extra.length);
  const C0 = 4, D0 = C0 + K, X0 = D0 + p.days, NC = X0 + E - 1; // 列番号（1始まり）
  const R0 = 14, NR = R0 + RANKS.length - 1; // ランク開始行・最終行
  if (!sh) sh = ss.insertSheet(PAPER_SHEET, 2);
  if (sh.getMaxColumns() < NC) sh.insertColumnsAfter(sh.getMaxColumns(), NC - sh.getMaxColumns());
  if (sh.getMaxRows() < NR) sh.insertRowsAfter(sh.getMaxRows(), NR - sh.getMaxRows());
  sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).breakApart(); sh.clear();

  const v = []; for (let r = 0; r < NR; r++) v.push(new Array(NC).fill(''));
  const set = (r, c, x) => { v[r - 1][c - 1] = x; };
  set(1, 1, '2027年度（A票）受験予定カレンダー ── 紙様式（自動作成）');
  set(2, 1, '※この表は「受験校リスト」から自動で作られます（直接入力しない）。最終更新 ' + Utilities.formatDate(new Date(), 'Asia/Tokyo', 'M/d HH:mm') + '　※入試日程・科目は各大学の2027年度募集要項で確認');
  set(1, D0 + 20, '提出締切日：12月15日（火）');
  const labels = { 3: '試験日', 4: '実施日（ずらした場合）', 5: '大学名', 6: '学部', 7: '学科', 8: '方式', 9: '地方試験地', 10: '出願締切日', 11: '合格発表日', 12: '入学手続締切日' };
  Object.keys(labels).forEach(r => set(+r, 1, labels[r]));
  set(13, 1, '得点率'); set(13, 2, '偏差値'); set(13, 3, 'ランク'); set(13, C0, '難易度（ランク）　○＝共テ利用　●＝個別　（ ）＝志望順位');
  RANKS.forEach((rk, i) => { const r = R0 + i; set(r, 3, rk[0]); if (rk[1] > 0) { set(r, 2, rk[1].toFixed(1)); set(r, 1, (rk[1] * 2 - 50).toFixed(0) + '%'); } });
  set(3, C0, '共通テスト利用入試（私立大学）');
  const wd = '日月火水木金土';
  for (let i = 0; i < p.days; i++) { const d = new Date(p.start.getTime() + i * 864e5); set(3, D0 + i, (d.getDate() === 1 || i === 0 ? (d.getMonth() + 1) + '/' : '') + d.getDate() + '\n' + wd[d.getDay()]); }
  set(3, X0, '3月以降・その他');
  const fill = (c, r, shifted) => {
    set(5, c, r[3]); set(6, c, r[4]); set(7, c, r[5]); set(8, c, r[6]); set(9, c, r[7]);
    set(10, c, md(r[8]) + (r[9] ? '\n' + String(r[9]).replace('消印有効', '消印').replace('Web完了', 'Web') : ''));
    set(11, c, md(r[10])); set(12, c, md(r[11]));
    if (shifted || c >= X0) set(4, c, md(r[2]));
    const ri = rankIndex(Number(r[24]));
    if (ri >= 0) set(R0 + ri, c, (r[1] === '共テ利用' ? '○' : '●') + (r[15] !== '' && r[15] != null ? '(' + r[15] + ')' : ''));
  };
  p.kyotsu.forEach((r, i) => fill(C0 + i, r, false));
  p.slots.forEach((s, i) => { if (s) fill(D0 + i, s.r, s.shifted); });
  p.extra.forEach((s, i) => fill(X0 + i, s.r, s.shifted));
  sh.getRange(1, 1, NR, NC).setValues(v);

  // 体裁
  const all = sh.getRange(3, 1, NR - 2, NC);
  all.setBorder(true, true, true, true, true, true, '#000000', SpreadsheetApp.BorderStyle.SOLID).setFontSize(9).setHorizontalAlignment('center').setVerticalAlignment('middle').setWrap(true);
  sh.getRange(1, 1).setFontSize(14).setFontWeight('bold');
  sh.getRange(2, 1).setFontSize(9).setFontColor('#C00000');
  sh.getRange(1, D0 + 20).setFontWeight('bold');
  for (let r = 3; r <= 12; r++) sh.getRange(r, 1, 1, 3).merge();
  sh.getRange(3, 1, 10, 3).setBackground('#000000').setFontColor('#FFFFFF').setFontWeight('bold');
  sh.getRange(9, 1, 4, 3).setBackground('#F2F2F2').setFontColor('#000000');
  sh.getRange(13, 1, 1, NC).setBackground('#000000').setFontColor('#FFFFFF').setFontWeight('bold');
  sh.getRange(13, C0, 1, NC - C0 + 1).merge().setHorizontalAlignment('left');
  sh.getRange(R0, 1, RANKS.length, 3).setBackground('#F2F2F2').setFontColor('#000000');
  sh.getRange(3, C0, 1, K).merge().setFontWeight('bold').setBackground('#DDEBF7');
  sh.getRange(3, X0, 1, E).merge().setBackground('#F2F2F2');
  sh.getRange(5, C0, 4, NC - C0 + 1).setVerticalText(true).setVerticalAlignment('top');
  sh.getRange(R0, C0, RANKS.length, NC - C0 + 1).setFontSize(10).setFontWeight('bold');
  sh.getRange(4, C0, 1, NC - C0 + 1).setFontColor('#C00000');
  for (let i = 0; i < p.days; i++) { const d = new Date(p.start.getTime() + i * 864e5), c = sh.getRange(3, D0 + i); if (d.getDay() === 0) c.setFontColor('#C00000'); if (d.getDay() === 6) c.setFontColor('#0070C0'); }
  sh.setColumnWidths(1, 2, 38); sh.setColumnWidth(3, 40); sh.setColumnWidths(C0, NC - C0 + 1, 24);
  sh.setRowHeight(3, 32); sh.setRowHeights(5, 1, 110); sh.setRowHeights(6, 1, 80); sh.setRowHeights(7, 1, 90); sh.setRowHeights(8, 1, 80); sh.setRowHeights(10, 1, 30);
  sh.setFrozenRows(3); sh.setFrozenColumns(3);
  sh.getRange(1, D0, NR, 1).setBorder(null, true, null, null, null, null, '#000000', SpreadsheetApp.BorderStyle.SOLID_THICK);
  props.setProperty('paperHash', hash);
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
  sh.clear(); sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).breakApart();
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
  sh.setFrozenRows(H.length); sh.setFrozenColumns(1);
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
