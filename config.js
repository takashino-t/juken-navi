// 設定ファイル。CLIENT_ID は Google Cloud で作るOAuthクライアントID（準備手順 STEP 2）を貼り付ける。
// 空のままなら「デモ表示」だけ動き、シートへは書き込まない。
window.APP_CONFIG = {
  CLIENT_ID: "757621727481-mdldgrkb90vnrfscad6c3t22vi6nh8pj.apps.googleusercontent.com",
  SHEET_ID: "1xtFQXpV55SSH_o8h_gBapVwNIAankx79Xzx5oyREygE",
  EXAM_DATE: "2027-01-16",       // 共通テスト初日
  TARGET_YEAR: "2027"            // 要項データでこの年度以外を赤表示
};
