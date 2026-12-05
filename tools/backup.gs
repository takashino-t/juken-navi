/**
 * 受験管理シートの自動バックアップ（正本シートの「拡張機能 > Apps Script」に貼り付けて使う）
 * - 毎日: シートのコピーを「受験管理/バックアップ」へ保存（30日より古いコピーはゴミ箱へ。ゴミ箱でさらに30日復元可）
 * - 毎週日曜: Excel(xlsx)版も保存（Google以外でも開ける控え）
 * - 結果をシート「保存状況」に書き、アプリの「保存状況」画面に表示する
 * 初回だけ installTriggers を実行して権限を許可する。
 */
const BACKUP_FOLDER_NAME = 'バックアップ';
const PARENT_FOLDER_ID = '1EqMhwH450g9ykPiCNZbEA_WFqbZcSbM7'; // Drive「受験管理」フォルダ
const KEEP_DAYS = 30;

function installTriggers() {
  ScriptApp.getProjectTriggers().filter(t => ['dailyBackup', 'weeklyXlsx'].includes(t.getHandlerFunction())).forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('dailyBackup').timeBased().everyDays(1).atHour(3).create();
  ScriptApp.newTrigger('weeklyXlsx').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(4).create();
  dailyBackup(); // 動作確認を兼ねて1回実行
}

function backupFolder_() {
  const parent = DriveApp.getFolderById(PARENT_FOLDER_ID);
  const it = parent.getFoldersByName(BACKUP_FOLDER_NAME);
  return it.hasNext() ? it.next() : parent.createFolder(BACKUP_FOLDER_NAME);
}

function dailyBackup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const folder = backupFolder_();
  const stamp = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyyMMdd_HHmm');
  const copy = DriveApp.getFileById(ss.getId()).makeCopy('正本バックアップ_' + stamp, folder);
  // 古いコピーの整理（スプレッドシート形式のコピーのみ対象。xlsxは残す）
  const limit = Date.now() - KEEP_DAYS * 864e5;
  const files = folder.getFilesByType(MimeType.GOOGLE_SHEETS);
  while (files.hasNext()) { const f = files.next(); if (f.getName().indexOf('正本バックアップ_') === 0 && f.getDateCreated().getTime() < limit) f.setTrashed(true); }
  writeStatus_(copy.getUrl(), folder.getUrl());
}

function weeklyXlsx() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const url = 'https://docs.google.com/spreadsheets/d/' + ss.getId() + '/export?format=xlsx';
  const blob = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } }).getBlob();
  const stamp = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyyMMdd');
  backupFolder_().createFile(blob.setName('正本_週次_' + stamp + '.xlsx'));
}

function writeStatus_(copyUrl, folderUrl) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName('保存状況') || ss.insertSheet('保存状況');
  sh.getRange(1, 1, 1, 4).setValues([['最終バックアップ', 'バックアップURL', 'バックアップフォルダURL', '保持日数']]);
  sh.getRange(2, 1, 1, 4).setValues([[new Date(), copyUrl, folderUrl, KEEP_DAYS]]);
}
