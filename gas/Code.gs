// 【設定手順】
// 1. Googleドライブで対象スプレッドシートを開く
// 2. URLから SPREADSHEET_ID をコピー
//    例: https://docs.google.com/spreadsheets/d/★ここ★/edit
// 3. GASエディタ「プロジェクトの設定」→スクリプトプロパティに追加:
//    SPREADSHEET_ID = コピーしたID
//    GAS_SECRET     = 任意の文字列（英数字推奨）
// 4. setup()を手動実行
// 5. デプロイ → 新しいデプロイ → Webアプリ
//    実行者: 自分 / アクセス: 全員

// --- 定数 ---
const SHEET_ROUTINE     = "固定ルーティン";
const SHEET_HISTORY     = "実行履歴";
const SHEET_SCHEDULE    = "週間予定";
const SHEET_EVENT       = "月の行事";
const SHEET_MEMBER      = "メンバー";
const SHEET_MEMBER_TIME = "個別目安時間";
const SHEET_MEMO        = "メモ";
const SHEET_STAMP       = "スタンプ";
const SHEET_SCHEDULE_HIDDEN = "週間予定の非表示";
const SHEET_SCHEDULE_OVERRIDE = "週間予定の例外";
const SECRET = PropertiesService.getScriptProperties().getProperty("GAS_SECRET");
// 実行履歴: 当日・前日のみ保持。二日前以前の行は自動削除（JST暦日差 >= 2）
const HISTORY_RETENTION_CALENDAR_DAYS = 2;

// 週間予定・非表示シートの日付セルを YYYY-MM-DD に統一
function scheduleCellToYmd(val) {
  if (val === "" || val == null) return "";
  if (val instanceof Date) {
    var y = val.getFullYear();
    var m = String(val.getMonth() + 1).padStart(2, "0");
    var d = String(val.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + d;
  }
  var s = String(val).trim();
  if (s.indexOf("T") >= 0) s = s.split("T")[0];
  if (s.indexOf(" ") >= 0) s = s.split(" ")[0];
  return s;
}

// 月の行事シートの日付列（Date は getFullYear 等だとスクリプト TZ で暦日がずれるため JST で統一）
function eventDateCellToYmd(val) {
  if (val === "" || val == null) return "";
  if (val instanceof Date) {
    return Utilities.formatDate(val, "Asia/Tokyo", "yyyy-MM-dd");
  }
  var s = String(val).trim();
  if (s.indexOf("T") >= 0) return s.split("T")[0].substring(0, 10);
  if (s.indexOf(" ") >= 0) s = s.split(" ")[0];
  return s;
}

// 月の行事用：その日だけ週間予定を隠す行を追加するシート（初回書き込み時に自動作成）
function ensureScheduleHiddenSheet(ss) {
  var sh = ss.getSheetByName(SHEET_SCHEDULE_HIDDEN);
  if (!sh) {
    sh = ss.insertSheet(SHEET_SCHEDULE_HIDDEN);
    sh.appendRow(["ID", "日付", "予定ID"]);
  }
  return sh;
}

function ensureScheduleOverrideSheet(ss) {
  var sh = ss.getSheetByName(SHEET_SCHEDULE_OVERRIDE);
  if (!sh) {
    sh = ss.insertSheet(SHEET_SCHEDULE_OVERRIDE);
    sh.appendRow(["ID", "日付", "予定ID", "休み", "開始時間", "終了時間"]);
  }
  return sh;
}

function parseOverrideBoolCell(val) {
  if (val === true) return true;
  var s = String(val).trim().toUpperCase();
  return s === "TRUE" || s === "1" || s === "YES" || s === "はい" || s === "休み";
}

// 時刻のみのセルは Date として読まれるため HH:mm に統一（String(Date) は分かりにくい）
function cellTimeToHhMm(val) {
  if (val === "" || val == null) return "";
  if (val instanceof Date) {
    const h = val.getHours().toString().padStart(2, "0");
    const m = val.getMinutes().toString().padStart(2, "0");
    return h + ":" + m;
  }
  return String(val);
}

// 対象メンバーID列（カンマ区切り）→ 配列（空＝全員表示）
function parseAssignedMemberIdsCell(val) {
  if (val === "" || val == null) return [];
  return String(val).split(/[,，\s]+/).map(function(x) { return x.trim(); }).filter(Boolean);
}

// リクエスト body の assignedMemberIds をシート用の1セル文字列へ
function formatAssignedMemberIdsForSheet(body) {
  if (!body || body.assignedMemberIds == null) return "";
  if (Array.isArray(body.assignedMemberIds)) {
    return body.assignedMemberIds.filter(Boolean).map(String).join(",");
  }
  return String(body.assignedMemberIds || "");
}

// 表示区分（日本語・スプレッドシートと同一）
function normalizeAudienceCell(val) {
  var s = String(val || "").trim();
  if (s === "子ども共通" || s === "大人共通" || s === "個別" || s === "家族全員") return s;
  return "家族全員";
}

function formatAudienceForSheet(body) {
  if (!body || body.audience == null || body.audience === "") return "子ども共通";
  return normalizeAudienceCell(body.audience);
}

// 旧6列シート: 区分列なしのときは子ども共通（初期タスクは子ども向け）
function parseAudienceFromRow(row) {
  var cell = row[6];
  if (cell !== "" && cell != null && String(cell).trim() !== "") {
    return normalizeAudienceCell(cell);
  }
  return "子ども共通";
}

// --- 通番採番関数 ---
// prefix: "Sc" / "Ev" / "Mb" / "Hi" / "Rt" / "Mt"
function generateId(prefix, sheet) {
  // lastRow = 現在の最終行（ヘッダー含む）→ 次のデータ通番に使う
  const count = sheet.getLastRow();
  const num = String(count).padStart(5, "0");
  return prefix + "-" + num;
}

// 【ヘッダー更新手順】
// 1. updateHeaders() を手動実行
// 2. 各シートのヘッダー行が更新される
// 3. データ行は保持されたままであることを確認
// ※ メモ・スタンプシートが存在しない場合は自動作成される

// 【フォルダ作成場所の指定手順】
// 1. Googleドライブで作成先フォルダを開く
// 2. URLからフォルダIDをコピー
//    例: https://drive.google.com/drive/folders/★ここ★
// 3. GASエディタ「プロジェクトの設定」→スクリプトプロパティに追加:
//    DRIVE_PARENT_FOLDER_ID = コピーしたID
// 4. setup()を手動実行
// ※未設定の場合はマイドライブのルートに作成されます

// --- 初回セットアップ（手動実行） ---
function setup() {
  const ss = getSpreadsheet();
  updateHeaders();

  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty("DRIVE_FOLDER_ID")) {

    // 作成先フォルダを取得（指定なければルート）
    const parentId = props.getProperty("DRIVE_PARENT_FOLDER_ID");
    const parentFolder = parentId
      ? DriveApp.getFolderById(parentId)
      : DriveApp.getRootFolder();

    // FamilyRoutineフォルダ作成
    const parent = parentFolder.createFolder("FamilyRoutine");
    const child  = parent.createFolder("行事添付ファイル");
    props.setProperty("DRIVE_FOLDER_ID", child.getId());
    Logger.log("Driveフォルダ作成完了: " + child.getId());
    Logger.log("作成場所: " + parentFolder.getName());
  }

  Logger.log("セットアップ完了: " + ss.getUrl());
}

// 手動実行用。全シートのヘッダー行のみ更新（データ行は触らない）
function updateHeaders() {
  const ss = getSpreadsheet();

  setHeaderIfExists(ss, SHEET_ROUTINE,
    ["ID", "カテゴリ", "タスク名", "表示順", "目安時間"]);

  setHeaderIfExists(ss, SHEET_HISTORY,
    ["日付", "ルーティンID", "完了", "メンバーID"]);

  setHeaderIfExists(ss, SHEET_SCHEDULE,
    ["ID", "種別", "曜日", "日付", "タスク名",
     "開始時間", "終了時間", "メモ", "担当者", "添付ID", "添付ファイル名"]);

  setHeaderIfExists(ss, SHEET_EVENT,
    ["ID", "日付", "種類", "タイトル", "メモ", "担当者", "開始時間", "添付ID", "添付ファイル名"]);

  setHeaderIfExists(ss, SHEET_MEMBER,
    ["ID", "名前", "アイコン色", "並び順", "役割"]);

  setHeaderIfExists(ss, SHEET_MEMBER_TIME,
    ["ID", "メンバーID", "ルーティンID", "目安時間"]);

  ensureSheet(ss, SHEET_MEMO,
    ["ID", "対象種別", "対象ID", "日付", "内容", "添付ID", "添付名"]);

  ensureSheet(ss, SHEET_STAMP,
    ["日付", "メンバーID", "カテゴリ", "アイコン名", "カラー"]);

  ensureSheet(ss, SHEET_SCHEDULE_OVERRIDE,
    ["ID", "日付", "予定ID", "休み", "開始時間", "終了時間"]);

  Logger.log("ヘッダー更新完了");
}

// 既存シートのヘッダー行のみ更新（データ行は触らない）
function setHeaderIfExists(ss, sheetName, headers) {
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    Logger.log(sheetName + ": シートが見つかりません（スキップ）");
    return;
  }
  sheet.getRange(1, 1, 1, headers.length)
    .setValues([headers]);
  Logger.log(sheetName + ": ヘッダー更新完了");
}

// シートが存在しなければ新規作成・存在すればヘッダーのみ更新
function ensureSheet(ss, sheetName, headers) {
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    Logger.log(sheetName + ": 新規作成");
  }
  sheet.getRange(1, 1, 1, headers.length)
    .setValues([headers]);
  Logger.log(sheetName + ": ヘッダー更新完了");
}

// --- シート初期化＋初期データ投入 ---
function initSheets(ss) {
  // デフォルトシートをリネームして固定ルーティンに使う
  const defaultSheet = ss.getSheets()[0];
  defaultSheet.setName(SHEET_ROUTINE);
  setupRoutineSheet(defaultSheet);

  // 残り4シートを追加
  setupHistorySheet(ss.insertSheet(SHEET_HISTORY));
  setupScheduleSheet(ss.insertSheet(SHEET_SCHEDULE));
  setupEventSheet(ss.insertSheet(SHEET_EVENT));
  setupMemberTimeSheet(ss.insertSheet(SHEET_MEMBER_TIME));
}

function setupRoutineSheet(sheet) {
  sheet.appendRow(["ID", "カテゴリ", "タスク名", "表示順", "目安時間", "対象メンバーID", "表示区分"]);

  const rows = [
    ["routine-朝-1",   "朝", "着替える",                     1, "7:00", "", "子ども共通"],
    ["routine-朝-2",   "朝", "着替えをたたむ",               2, "7:05", "", "子ども共通"],
    ["routine-朝-3",   "朝", "片付ける",                     3, "7:10", "", "子ども共通"],
    ["routine-朝-4",   "朝", "ご飯を食べる",                 4, "7:20", "", "子ども共通"],
    ["routine-朝-5",   "朝", "歯みがき・顔を洗う・髪を整える", 5, "7:40", "", "子ども共通"],
    ["routine-朝-6",   "朝", "登校準備・忘れ物確認",         6, "7:50", "", "子ども共通"],
    ["routine-朝-7",   "朝", "朝学習",                       7, "8:00", "", "子ども共通"],
    ["routine-朝-8",   "朝", "洗濯物を片付ける",             8, "8:15", "", "子ども共通"],
    ["routine-朝-9",   "朝", "机まわりの整理整頓",           9, "8:20", "", "子ども共通"],
    ["routine-帰宅後-1",  "帰宅後", "手洗い・うがい",                        1, "16:00", "", "子ども共通"],
    ["routine-帰宅後-2",  "帰宅後", "連絡帳・プリントを出す",                2, "16:10", "", "子ども共通"],
    ["routine-帰宅後-3",  "帰宅後", "時間割を確認する",                      3, "16:20", "", "子ども共通"],
    ["routine-帰宅後-4",  "帰宅後", "荷物を棚に納める",                      4, "16:30", "", "子ども共通"],
    ["routine-帰宅後-5",  "帰宅後", "宿題",                                  5, "16:40", "", "子ども共通"],
    ["routine-帰宅後-6",  "帰宅後", "家庭学習",                              6, "17:00", "", "子ども共通"],
    ["routine-帰宅後-7",  "帰宅後", "机まわりの整理整頓",                    7, "17:30", "", "子ども共通"],
    ["routine-帰宅後-8",  "帰宅後", "お風呂",                                8, "18:00", "", "子ども共通"],
    ["routine-帰宅後-9",  "帰宅後", "ご飯を食べる",                          9, "19:00", "", "子ども共通"],
    ["routine-帰宅後-10", "帰宅後", "歯磨き",                               10, "20:00", "", "子ども共通"],
    ["routine-帰宅後-11", "帰宅後", "片付け",                               11, "20:10", "", "子ども共通"],
    ["routine-帰宅後-12", "帰宅後", "翌日の準備・確認",                     12, "20:20", "", "子ども共通"],
    ["routine-帰宅後-13", "帰宅後", "トイレ",                               13, "20:30", "", "子ども共通"],
    ["routine-帰宅後-14", "帰宅後", "就寝",                                 14, "21:00", "", "子ども共通"],
  ];
  rows.forEach(function(row) { sheet.appendRow(row); });
}

function setupHistorySheet(sheet) {
  sheet.appendRow(["日付", "ルーティンID", "完了", "メンバーID"]);
}

// 実行履歴の日付セル（Date / 文字列）を YYYY-MM-DD に統一（暦日は日本時間）
function historyDateToYmd(val) {
  if (val === "" || val == null) return "";
  if (val instanceof Date) {
    return Utilities.formatDate(val, "Asia/Tokyo", "yyyy-MM-dd");
  }
  var s = String(val).trim();
  if (s.indexOf("T") >= 0) s = s.split("T")[0];
  if (s.indexOf(" ") >= 0) s = s.split(" ")[0];
  return s;
}

// YYYY-MM-DD 同士の暦日差（later - earlier）。正午UTC基準でサマータイム境界を避ける
function calendarDaysBetweenYmd(earlierYmd, laterYmd) {
  var p1 = String(earlierYmd).split("-");
  var p2 = String(laterYmd).split("-");
  if (p1.length !== 3 || p2.length !== 3) return 0;
  var t1 = Date.UTC(Number(p1[0]), Number(p1[1]) - 1, Number(p1[2]), 12, 0, 0);
  var t2 = Date.UTC(Number(p2[0]), Number(p2[1]) - 1, Number(p2[2]), 12, 0, 0);
  return Math.floor((t2 - t1) / (86400000));
}

// 履歴の古い行削除は1日1回まで（ホーム表示のたびに全行スキャンしない）
function pruneExecutionHistoryIfNeeded() {
  var todayYmd = Utilities.formatDate(new Date(), "Asia/Tokyo", "yyyy-MM-dd");
  var cache = CacheService.getScriptCache();
  var key = "history_pruned_" + todayYmd;
  if (cache.get(key)) return;
  pruneOldExecutionHistory();
  cache.put(key, "1", 43200);
}

// 実行履歴: 二日前以前の行を削除（当日・前日のみ残す。長期保管しない）
function pruneOldExecutionHistory() {
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_HISTORY);
  if (!sheet) return;
  var rows = sheet.getDataRange().getValues();
  if (rows.length <= 1) return;
  var todayYmd = Utilities.formatDate(new Date(), "Asia/Tokyo", "yyyy-MM-dd");
  var i;
  for (i = rows.length - 1; i >= 1; i--) {
    var rowYmd = historyDateToYmd(rows[i][0]);
    if (!rowYmd) continue;
    if (calendarDaysBetweenYmd(rowYmd, todayYmd) >= HISTORY_RETENTION_CALENDAR_DAYS) {
      sheet.deleteRow(i + 1);
    }
  }
}

// 完了セル（真偽・文字列）を真偽に統一
function normalizeHistoryCompleted(val) {
  if (val === true) return true;
  if (val === false || val === "" || val == null) return false;
  var s = String(val).trim().toUpperCase();
  return s === "TRUE" || s === "1" || s === "YES" || s === "完了" || s === "はい";
}

function setupScheduleSheet(sheet) {
  sheet.appendRow(["ID", "種別", "曜日", "日付", "タスク名", "開始時間", "終了時間", "メモ"]);
}

function setupEventSheet(sheet) {
  sheet.appendRow(["ID", "日付", "種類", "タイトル", "メモ", "メンバー", "開始時間"]);
}

function setupMemberTimeSheet(sheet) {
  sheet.appendRow(["ID", "メンバーID", "ルーティンID", "目安時間"]);
}

// 旧データ「歯みがき・片付け・翌日の準備・確認」を3タスクへ移行（既存シート向け）
function migrateLegacyNightRoutineSplit(sheet) {
  var OLD_NAME = "歯みがき・片付け・翌日の準備・確認";
  var NEW_NAMES = ["歯磨き", "片付け", "翌日の準備・確認"];

  var rows = sheet.getDataRange().getValues();
  if (rows.length <= 1) return;

  var oldIndex = -1;
  var hasAnyNew = false;
  for (var i = 1; i < rows.length; i++) {
    var category = String(rows[i][1] || "");
    var taskName = String(rows[i][2] || "");
    if (category !== "帰宅後") continue;
    if (taskName === OLD_NAME) oldIndex = i;
    if (NEW_NAMES.indexOf(taskName) >= 0) hasAnyNew = true;
  }
  // 旧タスクが存在しない、または既に新タスクがある場合は何もしない
  if (oldIndex < 0 || hasAnyNew) return;

  var oldRow = rows[oldIndex];
  var baseOrder = Number(oldRow[3]) || 10;
  var assignedMemberIds = oldRow[5] != null ? oldRow[5] : "";
  var audience = oldRow[6] != null && String(oldRow[6]).trim() !== "" ? oldRow[6] : "子ども共通";

  // 既存の帰宅後タスク（旧タスクより後ろ）を2つ後ろへずらす
  for (var r = 1; r < rows.length; r++) {
    var rowCategory = String(rows[r][1] || "");
    if (rowCategory !== "帰宅後") continue;
    var orderVal = Number(rows[r][3]) || 0;
    if (orderVal > baseOrder) {
      sheet.getRange(r + 1, 4).setValue(orderVal + 2);
    }
  }

  // 旧タスク行を「歯磨き」に変更（IDは引き継ぐ）
  sheet.getRange(oldIndex + 1, 3).setValue("歯磨き");
  sheet.getRange(oldIndex + 1, 4).setValue(baseOrder);
  sheet.getRange(oldIndex + 1, 5).setValue("20:00");

  // 残り2タスクを追加
  var id1 = generateId("Rt", sheet);
  sheet.appendRow([id1, "帰宅後", "片付け", baseOrder + 1, "20:10", assignedMemberIds, audience]);
  var id2 = generateId("Rt", sheet);
  sheet.appendRow([id2, "帰宅後", "翌日の準備・確認", baseOrder + 2, "20:20", assignedMemberIds, audience]);
}

function mapRoutineRows(rows) {
  return rows.slice(1).map(function(row) {
    return {
      id: String(row[0]),
      category: String(row[1]),
      taskName: String(row[2]),
      order: Number(row[3]),
      estimatedTime: cellTimeToHhMm(row[4]),
      assignedMemberIds: parseAssignedMemberIdsCell(row[5]),
      audience: parseAudienceFromRow(row)
    };
  });
}

function mapMemberRows(rows) {
  return rows.slice(1).map(function(row) {
    return {
      id:    String(row[0]),
      name:  String(row[1]),
      color: String(row[2]),
      order: Number(row[3]),
      role:  String(row[4]) || "child"
    };
  });
}

function filterHistoryRows(rows, date, memberId) {
  return rows.slice(1)
    .filter(function(r) {
      if (historyDateToYmd(r[0]) !== date) return false;
      if (memberId && memberId !== "") {
        var rowM = r[3] != null && r[3] !== "" ? String(r[3]).trim() : "";
        if (rowM !== "" && rowM !== memberId) return false;
      }
      return true;
    })
    .map(function(r) {
      return {
        date:      historyDateToYmd(r[0]),
        routineId: String(r[1]),
        completed: normalizeHistoryCompleted(r[2]),
        memberId:  r[3] != null && r[3] !== "" ? String(r[3]).trim() : ""
      };
    });
}

function filterMemberTimeRows(rows, memberId) {
  return rows.slice(1)
    .filter(function(r) {
      if (memberId && String(r[1]) !== memberId) return false;
      return true;
    })
    .map(function(r) {
      return {
        id:            String(r[0]),
        memberId:      String(r[1]),
        routineId:     String(r[2]),
        estimatedTime: cellTimeToHhMm(r[3])
      };
    });
}

function pickDefaultMemberId(members) {
  var sorted = members.slice().sort(function(a, b) {
    return (a.order || 0) - (b.order || 0);
  });
  for (var i = 0; i < sorted.length; i++) {
    if (sorted[i].role === "child") return sorted[i].id;
  }
  return sorted.length > 0 ? sorted[0].id : "";
}

function memoEntryFromRow(r) {
  return {
    id:             String(r[0]),
    targetType:     String(r[1]),
    targetId:       String(r[2]),
    date:           String(r[3]),
    content:        String(r[4]),
    attachmentId:   String(r[5] || ""),
    attachmentName: String(r[6] || "")
  };
}

// 週/月メモ: 同一 targetId の複数行から本文・添付をマージ
function mergeBucketMemoFromRows(rows, targetType, targetId, bucketDate) {
  var canonical = null;
  var mergedContent = "";
  var mergedAttachId = "";
  var mergedAttachName = "";
  var mergedId = "";
  for (var i = 1; i < rows.length; i++) {
    if (targetType && String(rows[i][1]) !== targetType) continue;
    if (String(rows[i][2]) !== targetId) continue;
    var isCanonical = String(rows[i][3]) === bucketDate;
    var row = memoEntryFromRow(rows[i]);
    if (isCanonical) {
      canonical = row;
      mergedId = row.id;
    }
    var c = String(row.content || "").trim();
    if (c && (isCanonical || !mergedContent)) {
      mergedContent = row.content;
    }
    var a = String(row.attachmentId || "").trim();
    if (a && (isCanonical || !mergedAttachId)) {
      mergedAttachId = row.attachmentId;
      mergedAttachName = row.attachmentName;
    }
  }
  if (!canonical && !mergedContent && !mergedAttachId) return null;
  return {
    id:             mergedId || (canonical ? canonical.id : ""),
    targetType:     targetType,
    targetId:       targetId,
    date:           bucketDate,
    content:        mergedContent || (canonical ? canonical.content : ""),
    attachmentId:   mergedAttachId || (canonical ? canonical.attachmentId : ""),
    attachmentName: mergedAttachName || (canonical ? canonical.attachmentName : "")
  };
}

// 週/月メモを1行に統合（重複行は削除）
function consolidateBucketMemo(sheet, targetType, targetId, bucketDate, opts) {
  opts = opts || {};
  var rows = sheet.getDataRange().getValues();
  var merged = mergeBucketMemoFromRows(rows, targetType, targetId, bucketDate);
  var keepContent = opts.hasOwnProperty("content")
    ? opts.content
    : (merged ? merged.content : "");
  var keepAttachId = opts.hasOwnProperty("attachmentId")
    ? opts.attachmentId
    : (merged ? merged.attachmentId : "");
  var keepAttachName = opts.hasOwnProperty("attachmentName")
    ? opts.attachmentName
    : (merged ? merged.attachmentName : "");

  var matchIndices = [];
  var canonicalIdx = -1;
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][1]) !== targetType || String(rows[i][2]) !== targetId) continue;
    matchIndices.push(i);
    if (String(rows[i][3]) === bucketDate) canonicalIdx = i;
  }

  var hasData = (keepContent && String(keepContent).trim() !== "") ||
    (keepAttachId && String(keepAttachId).trim() !== "");

  if (!hasData) {
    for (var d = matchIndices.length - 1; d >= 0; d--) {
      sheet.deleteRow(matchIndices[d] + 1);
    }
    return;
  }

  if (canonicalIdx >= 0) {
    sheet.getRange(canonicalIdx + 1, 4).setValue(bucketDate);
    sheet.getRange(canonicalIdx + 1, 5).setValue(keepContent || "");
    sheet.getRange(canonicalIdx + 1, 6).setValue(keepAttachId || "");
    sheet.getRange(canonicalIdx + 1, 7).setValue(keepAttachName || "");
  } else if (matchIndices.length > 0) {
    canonicalIdx = matchIndices[0];
    sheet.getRange(canonicalIdx + 1, 4).setValue(bucketDate);
    sheet.getRange(canonicalIdx + 1, 5).setValue(keepContent || "");
    sheet.getRange(canonicalIdx + 1, 6).setValue(keepAttachId || "");
    sheet.getRange(canonicalIdx + 1, 7).setValue(keepAttachName || "");
  } else {
    var id = generateId("Mm", sheet);
    sheet.appendRow([
      id, targetType, targetId, bucketDate,
      keepContent || "", keepAttachId || "", keepAttachName || ""
    ]);
    return;
  }

  var toDelete = [];
  for (var j = 0; j < matchIndices.length; j++) {
    if (matchIndices[j] !== canonicalIdx) toDelete.push(matchIndices[j]);
  }
  toDelete.sort(function(a, b) { return b - a; });
  for (var k = 0; k < toDelete.length; k++) {
    sheet.deleteRow(toDelete[k] + 1);
  }
}

// --- GETリクエスト処理 ---
function doGet(e) {
  if (!checkSecret(e.parameter.secret)) {
    return jsonResponse({ error: "unauthorized" });
  }

  const action = e.parameter.action;

  if (action === "getHomeBootstrap") {
    var date = e.parameter.date || "";
    var ss = getSpreadsheet();
    var members = mapMemberRows(ss.getSheetByName(SHEET_MEMBER).getDataRange().getValues());
    var routines = mapRoutineRows(ss.getSheetByName(SHEET_ROUTINE).getDataRange().getValues());
    var defaultMemberId = pickDefaultMemberId(members);
    var history = [];
    var memberTimes = [];
    if (date && defaultMemberId) {
      pruneExecutionHistoryIfNeeded();
      var historyRows = ss.getSheetByName(SHEET_HISTORY).getDataRange().getValues();
      history = filterHistoryRows(historyRows, date, defaultMemberId);
      var mtRows = ss.getSheetByName(SHEET_MEMBER_TIME).getDataRange().getValues();
      memberTimes = filterMemberTimeRows(mtRows, defaultMemberId);
    }
    return jsonResponse({
      routines: routines,
      members: members,
      history: history,
      defaultMemberId: defaultMemberId,
      memberTimes: memberTimes
    });
  }

  if (action === "getRoutines") {
    const sheet = getSpreadsheet().getSheetByName(SHEET_ROUTINE);
    migrateLegacyNightRoutineSplit(sheet);
    const rows  = sheet.getDataRange().getValues();
    // ヘッダー行を除いてオブジェクト変換
    // estimatedTimeはSpreadsheetが日付型で読む場合があるため文字列に変換
    const data = rows.slice(1).map(function(row) {
      return {
        id: String(row[0]),
        category: String(row[1]),
        taskName: String(row[2]),
        order: Number(row[3]),
        estimatedTime: cellTimeToHhMm(row[4]),
        assignedMemberIds: parseAssignedMemberIdsCell(row[5]),
        audience: parseAudienceFromRow(row)
      };
    });
    return jsonResponse(data);
  }

  if (action === "getHistory") {
    const date     = e.parameter.date;     // "YYYY-MM-DD"
    const memberId = e.parameter.memberId; // オプション: メンバーIDでフィルタ
    pruneExecutionHistoryIfNeeded();
    const sheet    = getSpreadsheet().getSheetByName(SHEET_HISTORY);
    const rows     = sheet.getDataRange().getValues();
    const data     = filterHistoryRows(rows, date, memberId);
    return jsonResponse(data);
  }

  if (action === "getSchedule") {
    const sheet = getSpreadsheet().getSheetByName(SHEET_SCHEDULE);
    const rows  = sheet.getDataRange().getValues();
    // 日付・時刻列はSpreadsheetがDate型で読む場合があるため文字列に変換
    const data = rows.slice(1).map(function(row) {
      function toTimeStr(val) {
        if (!val || val === "") return "";
        if (val instanceof Date) {
          const h = val.getHours().toString().padStart(2, "0");
          const m = val.getMinutes().toString().padStart(2, "0");
          return h + ":" + m;
        }
        return String(val);
      }
      function toDateStr(val) {
        if (!val || val === "") return "";
        if (val instanceof Date) {
          const y = val.getFullYear();
          const m = String(val.getMonth() + 1).padStart(2, "0");
          const d = String(val.getDate()).padStart(2, "0");
          return y + "-" + m + "-" + d;
        }
        return String(val);
      }
      return {
        id:         String(row[0]),
        repeatType: String(row[1]),
        dayOfWeek:  String(row[2]),
        date:       toDateStr(row[3]),
        taskName:   String(row[4]),
        startTime:  toTimeStr(row[5]),
        endTime:    toTimeStr(row[6]),
        memo:       String(row[7]) || "",
        person:     String(row[8]) || "",
        attachmentId:   row[9]  != null && row[9]  !== "" ? String(row[9])  : "",
        attachmentName: row[10] != null && row[10] !== "" ? String(row[10]) : ""
      };
    });
    return jsonResponse(data);
  }

  if (action === "getEvents") {
    const month = e.parameter.month; // "YYYY-MM"
    const sheet = getSpreadsheet().getSheetByName(SHEET_EVENT);
    const rows  = sheet.getDataRange().getValues();
    const data = rows.slice(1)
      .filter(function(row) {
        if (!row[0] || row[0] === "") return false;
        const dateStr = eventDateCellToYmd(row[1]);
        if (!month) return true;
        return dateStr.indexOf(month) === 0;
      })
      .map(function(row) {
        const dateStr = eventDateCellToYmd(row[1]);
        return {
          id:     String(row[0]),
          date:   dateStr,
          type:   String(row[2]),
          title:  String(row[3]),
          memo:   String(row[4]) || "",
          person: String(row[5]) || "",
          startTime: cellTimeToHhMm(row[6]),
          attachmentId:   row[7] != null && row[7] !== "" ? String(row[7]) : "",
          attachmentName: row[8] != null && row[8] !== "" ? String(row[8]) : ""
        };
      });
    return jsonResponse(data);
  }

  if (action === "getMembers") {
    const sheet = getSpreadsheet().getSheetByName(SHEET_MEMBER);
    const rows  = sheet.getDataRange().getValues();
    const data  = rows.slice(1).map(function(row) {
      return {
        id:    String(row[0]),
        name:  String(row[1]),
        color: String(row[2]),
        order: Number(row[3]),
        role:  String(row[4]) || "child"
      };
    });
    return jsonResponse(data);
  }

  if (action === "getScheduleHidden") {
    const month = e.parameter.month || "";
    const ss = getSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_SCHEDULE_HIDDEN);
    if (!sheet) return jsonResponse([]);
    const rows = sheet.getDataRange().getValues();
    const data = rows.slice(1)
      .filter(function(row) {
        if (!row[0] || row[0] === "") return false;
        const dateStr = scheduleCellToYmd(row[1]);
        if (month && month !== "") {
          return dateStr.indexOf(month) === 0;
        }
        return true;
      })
      .map(function(row) {
        return {
          id: String(row[0]),
          date: scheduleCellToYmd(row[1]),
          scheduleId: String(row[2])
        };
      });
    return jsonResponse(data);
  }

  if (action === "getScheduleOverrides") {
    const month = e.parameter.month || "";
    const ss = getSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_SCHEDULE_OVERRIDE);
    if (!sheet) return jsonResponse([]);
    const rows = sheet.getDataRange().getValues();
    const data = rows.slice(1)
      .filter(function(row) {
        if (!row[0] || row[0] === "") return false;
        const dateStr = scheduleCellToYmd(row[1]);
        if (month && month !== "") {
          return dateStr.indexOf(month) === 0;
        }
        return true;
      })
      .map(function(row) {
        return {
          id: String(row[0]),
          date: scheduleCellToYmd(row[1]),
          scheduleId: String(row[2]),
          cancelled: parseOverrideBoolCell(row[3]),
          startTime: cellTimeToHhMm(row[4]),
          endTime: cellTimeToHhMm(row[5])
        };
      });
    return jsonResponse(data);
  }

  if (action === "getMemberTimes") {
    const sheet    = getSpreadsheet().getSheetByName(SHEET_MEMBER_TIME);
    const rows     = sheet.getDataRange().getValues();
    const memberId = e.parameter.memberId || "";
    const data     = rows.slice(1)
      .filter(function(r) {
        if (memberId && String(r[1]) !== memberId) return false;
        return true;
      })
      .map(function(r) {
        return {
          id:            String(r[0]),
          memberId:      String(r[1]),
          routineId:     String(r[2]),
          estimatedTime: cellTimeToHhMm(r[3])
        };
      });
    return jsonResponse(data);
  }

  if (action === "getMemos") {
    const sheet      = getSpreadsheet().getSheetByName(SHEET_MEMO);
    const rows       = sheet.getDataRange().getValues();
    const targetType = e.parameter.targetType || "";
    const targetId   = e.parameter.targetId   || "";
    const date       = e.parameter.date       || "";
    // 毎週の週間予定: 予定IDで1件共有（旧データは日付違いでも拾う）
    if (targetType === "schedule" && targetId && date === "__recurring__") {
      var picked = null;
      var fallback = null;
      for (var mi = 1; mi < rows.length; mi++) {
        if (String(rows[mi][1]) !== "schedule" || String(rows[mi][2]) !== targetId) continue;
        var row = {
          id:             String(rows[mi][0]),
          targetType:     String(rows[mi][1]),
          targetId:       String(rows[mi][2]),
          date:           String(rows[mi][3]),
          content:        String(rows[mi][4]),
          attachmentId:   String(rows[mi][5] || ""),
          attachmentName: String(rows[mi][6] || "")
        };
        if (String(rows[mi][3]) === "__recurring__") {
          picked = row;
          break;
        }
        if (!fallback && row.content && String(row.content).trim() !== "") {
          fallback = row;
        }
      }
      var useRow = picked || fallback;
      return jsonResponse(useRow ? [useRow] : []);
    }
    // 今週のメモ（week-2026-W21）: 複数行あれば本文・添付をマージ
    if (targetId && String(targetId).indexOf("week-") === 0) {
      var useWeek = mergeBucketMemoFromRows(rows, targetType, targetId, "__week__");
      return jsonResponse(useWeek ? [useWeek] : []);
    }
    // 今月のメモ（month-2026-05）: 複数行あれば本文・添付をマージ
    if (targetId && String(targetId).indexOf("month-") === 0) {
      var useMonth = mergeBucketMemoFromRows(rows, targetType, targetId, "__month__");
      return jsonResponse(useMonth ? [useMonth] : []);
    }
    const data = rows.slice(1)
      .filter(function(r) {
        if (targetType && String(r[1]) !== targetType) return false;
        if (targetId   && String(r[2]) !== targetId)   return false;
        if (date       && String(r[3]) !== date)        return false;
        return true;
      })
      .map(function(r) {
        return {
          id:             String(r[0]),
          targetType:     String(r[1]),
          targetId:       String(r[2]),
          date:           String(r[3]),
          content:        String(r[4]),
          attachmentId:   String(r[5] || ""),
          attachmentName: String(r[6] || "")
        };
      });
    return jsonResponse(data);
  }

  if (action === "getStamps") {
    const sheet    = getSpreadsheet().getSheetByName(SHEET_STAMP);
    const rows     = sheet.getDataRange().getValues();
    const memberId = e.parameter.memberId || "";
    const date     = e.parameter.date     || "";
    const data = rows.slice(1)
      .filter(function(r) {
        if (memberId && String(r[1]) !== memberId) return false;
        if (date     && String(r[0]) !== date)     return false;
        return true;
      })
      .map(function(r) {
        return {
          date:     String(r[0]),
          memberId: String(r[1]),
          category: String(r[2]),
          iconName: String(r[3]),
          color:    String(r[4])
        };
      });
    return jsonResponse(data);
  }

  if (action === "getAttachmentUrl") {
    const fileId = e.parameter.fileId || "";
    if (!fileId) return jsonResponse({ error: "no fileId" });
    try {
      const file = DriveApp.getFileById(fileId);
      file.setSharing(
        DriveApp.Access.ANYONE_WITH_LINK,
        DriveApp.Permission.VIEW
      );
      return jsonResponse({
        url:      file.getDownloadUrl(),
        name:     file.getName(),
        mimeType: file.getMimeType()
      });
    } catch(err) {
      return jsonResponse({ error: String(err) });
    }
  }

  return jsonResponse({ error: "unknown action" });
}

// 実行履歴の更新対象行（1始まり行番号）。メンバー一致を優先し、なければ旧データ（メンバーID空）
function findHistoryRowIndex(rows, targetDate, targetRid, memberId) {
  var mi = memberId ? String(memberId).trim() : "";
  var i;
  if (mi !== "") {
    for (i = 1; i < rows.length; i++) {
      if (historyDateToYmd(rows[i][0]) !== targetDate) continue;
      if (String(rows[i][1]) !== targetRid) continue;
      var rowM = rows[i][3] != null && rows[i][3] !== "" ? String(rows[i][3]).trim() : "";
      if (rowM === mi) return i;
    }
    for (i = 1; i < rows.length; i++) {
      if (historyDateToYmd(rows[i][0]) !== targetDate) continue;
      if (String(rows[i][1]) !== targetRid) continue;
      var rowM2 = rows[i][3] != null && rows[i][3] !== "" ? String(rows[i][3]).trim() : "";
      if (rowM2 === "") return i;
    }
  } else {
    for (i = 1; i < rows.length; i++) {
      if (historyDateToYmd(rows[i][0]) !== targetDate) continue;
      if (String(rows[i][1]) !== targetRid) continue;
      var rowM3 = rows[i][3] != null && rows[i][3] !== "" ? String(rows[i][3]).trim() : "";
      if (rowM3 === "") return i;
    }
  }
  return -1;
}

// --- POSTリクエスト処理 ---
function doPost(e) {
  const body = JSON.parse(e.postData.contents);

  if (!checkSecret(body.secret)) {
    return jsonResponse({ error: "unauthorized" });
  }

  const action = body.action;
  const ss = getSpreadsheet();

  if (action === "saveHistory") {
    // 同日+同ルーティンIDで上書き。メンバーID一致を優先し、なければ旧データ（メンバーID空）を更新してD列に移行
    pruneOldExecutionHistory();
    const sheet    = ss.getSheetByName(SHEET_HISTORY);
    const rows     = sheet.getDataRange().getValues();
    const memberId = body.memberId ? String(body.memberId).trim() : "";
    var targetDate = historyDateToYmd(body.date);
    var targetRid  = String(body.routineId);
    var idx = findHistoryRowIndex(rows, targetDate, targetRid, memberId);
    if (idx >= 0) {
      var rowM = rows[idx][3] != null && rows[idx][3] !== "" ? String(rows[idx][3]).trim() : "";
      sheet.getRange(idx + 1, 3).setValue(body.completed);
      if (rowM === "" && memberId !== "") {
        sheet.getRange(idx + 1, 4).setValue(memberId);
      }
    } else {
      sheet.appendRow([body.date, body.routineId, body.completed, memberId]);
    }
    return jsonResponse({ success: true });
  }

  if (action === "addSchedule") {
    const sheet = ss.getSheetByName(SHEET_SCHEDULE);
    const id    = generateId("Sc", sheet);
    sheet.appendRow([
      id,
      body.repeatType,
      body.dayOfWeek  || "",
      body.date       || "",
      body.taskName,
      body.startTime,
      body.endTime    || "",
      body.memo       || "",
      body.person     || ""
    ]);
    return jsonResponse({ success: true, id: id });
  }

  if (action === "updateSchedule") {
    const sheet = ss.getSheetByName(SHEET_SCHEDULE);
    const rows  = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (rows[i][0] === body.id) {
        sheet.getRange(i + 1, 1, 1, 9).setValues([[
          body.id,
          body.repeatType,
          body.dayOfWeek  || "",
          body.date       || "",
          body.taskName,
          body.startTime,
          body.endTime    || "",
          body.memo       || "",
          body.person     || ""
        ]]);
        return jsonResponse({ success: true });
      }
    }
    return jsonResponse({ error: "not found" });
  }

  if (action === "addEvent") {
    const sheet = ss.getSheetByName(SHEET_EVENT);
    const id    = generateId("Ev", sheet);
    sheet.appendRow([
      id,
      body.date,
      body.type,
      body.title,
      body.memo || "",
      body.person || "",
      body.startTime != null && body.startTime !== "" ? cellTimeToHhMm(body.startTime) : ""
    ]);
    return jsonResponse({ success: true, id: id });
  }

  if (action === "updateEvent") {
    const sheet = ss.getSheetByName(SHEET_EVENT);
    const rows  = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (rows[i][0] === body.id) {
        sheet.getRange(i + 1, 1, 1, 7).setValues([[
          body.id,
          body.date,
          body.type,
          body.title,
          body.memo || "",
          body.person || "",
          body.startTime != null && body.startTime !== "" ? cellTimeToHhMm(body.startTime) : ""
        ]]);
        return jsonResponse({ success: true });
      }
    }
    return jsonResponse({ error: "not found" });
  }

  if (action === "deleteSchedule") {
    deleteRowById(ss.getSheetByName(SHEET_SCHEDULE), body.id);
    return jsonResponse({ success: true });
  }

  if (action === "deleteEvent") {
    deleteRowById(ss.getSheetByName(SHEET_EVENT), body.id);
    return jsonResponse({ success: true });
  }

  if (action === "addMember") {
    const sheet = ss.getSheetByName(SHEET_MEMBER);
    const id    = generateId("Mb", sheet);
    sheet.appendRow([id, body.name, body.color, body.order, body.role || "child"]);
    return jsonResponse({ success: true });
  }

  if (action === "updateMember") {
    const sheet = ss.getSheetByName(SHEET_MEMBER);
    const rows  = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (rows[i][0] === body.id) {
        sheet.getRange(i + 1, 1, 1, 5).setValues([[body.id, body.name, body.color, body.order, body.role || "child"]]);
        return jsonResponse({ success: true });
      }
    }
    return jsonResponse({ error: "not found" });
  }

  if (action === "deleteMember") {
    deleteRowById(ss.getSheetByName(SHEET_MEMBER), body.id);
    return jsonResponse({ success: true });
  }

  if (action === "addRoutine") {
    const sheet = ss.getSheetByName(SHEET_ROUTINE);
    const id    = generateId("Rt", sheet);
    sheet.appendRow([
      id,
      body.category,
      body.taskName,
      Number(body.order),
      body.estimatedTime || "",
      formatAssignedMemberIdsForSheet(body),
      formatAudienceForSheet(body)
    ]);
    return jsonResponse({ success: true, id: id });
  }

  if (action === "updateRoutine") {
    const sheet = ss.getSheetByName(SHEET_ROUTINE);
    const rows  = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      // String().trim()で型・空白の差異を吸収してIDを比較
      if (String(rows[i][0]).trim() === String(body.id).trim()) {
        sheet.getRange(i + 1, 1, 1, 7).setValues([[
          body.id,
          body.category,
          body.taskName,
          Number(body.order),
          body.estimatedTime || "",
          formatAssignedMemberIdsForSheet(body),
          formatAudienceForSheet(body)
        ]]);
        return jsonResponse({ success: true });
      }
    }
    return jsonResponse({ error: "not found: " + body.id });
  }

  if (action === "setMemberTime") {
    const sheet  = ss.getSheetByName(SHEET_MEMBER_TIME);
    const rows   = sheet.getDataRange().getValues();
    let updated  = false;
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][1]) === body.memberId &&
          String(rows[i][2]) === body.routineId) {
        sheet.getRange(i + 1, 4).setValue(body.estimatedTime);
        updated = true;
        break;
      }
    }
    if (!updated) {
      const id = generateId("Mt", sheet);
      sheet.appendRow([id, body.memberId, body.routineId, body.estimatedTime]);
    }
    return jsonResponse({ success: true });
  }

  if (action === "deleteMemberTime") {
    const sheet = ss.getSheetByName(SHEET_MEMBER_TIME);
    const rows  = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][1]) === body.memberId &&
          String(rows[i][2]) === body.routineId) {
        sheet.deleteRow(i + 1);
        return jsonResponse({ success: true });
      }
    }
    return jsonResponse({ error: "not found" });
  }

  if (action === "addScheduleHidden") {
    const sheet = ensureScheduleHiddenSheet(ss);
    const rows = sheet.getDataRange().getValues();
    const dateStr = scheduleCellToYmd(body.date);
    const sid = String(body.scheduleId || "").trim();
    if (!dateStr || !sid) {
      return jsonResponse({ error: "date and scheduleId required" });
    }
    for (let i = 1; i < rows.length; i++) {
      if (scheduleCellToYmd(rows[i][1]) === dateStr && String(rows[i][2]) === sid) {
        return jsonResponse({ success: true, id: String(rows[i][0]), duplicate: true });
      }
    }
    const id = generateId("Hd", sheet);
    sheet.appendRow([id, dateStr, sid]);
    return jsonResponse({ success: true, id: id });
  }

  if (action === "deleteScheduleHidden") {
    const sheet = ss.getSheetByName(SHEET_SCHEDULE_HIDDEN);
    if (!sheet) return jsonResponse({ error: "not found" });
    deleteRowById(sheet, body.id);
    return jsonResponse({ success: true });
  }

  if (action === "upsertScheduleOverride") {
    const sheet = ensureScheduleOverrideSheet(ss);
    const rows = sheet.getDataRange().getValues();
    const dateStr = scheduleCellToYmd(body.date);
    const sid = String(body.scheduleId || "").trim();
    if (!dateStr || !sid) {
      return jsonResponse({ error: "date and scheduleId required" });
    }
    const cancelled = body.cancelled === true || body.cancelled === "true";
    const startTime = body.startTime != null && body.startTime !== ""
      ? cellTimeToHhMm(body.startTime) : "";
    const endTime = body.endTime != null && body.endTime !== ""
      ? cellTimeToHhMm(body.endTime) : "";
    var found = -1;
    for (let i = 1; i < rows.length; i++) {
      if (scheduleCellToYmd(rows[i][1]) === dateStr && String(rows[i][2]) === sid) {
        found = i;
        break;
      }
    }
    if (!cancelled && startTime === "" && endTime === "") {
      if (found >= 0) sheet.deleteRow(found + 1);
      return jsonResponse({ success: true, cleared: true });
    }
    if (found >= 0) {
      sheet.getRange(found + 1, 1, 1, 6).setValues([[
        rows[found][0],
        dateStr,
        sid,
        cancelled,
        startTime,
        endTime
      ]]);
      return jsonResponse({ success: true, id: String(rows[found][0]) });
    }
    const id = generateId("Ov", sheet);
    sheet.appendRow([id, dateStr, sid, cancelled, startTime, endTime]);
    return jsonResponse({ success: true, id: id });
  }

  if (action === "deleteScheduleOverride") {
    const sheet = ss.getSheetByName(SHEET_SCHEDULE_OVERRIDE);
    if (!sheet) return jsonResponse({ error: "not found" });
    deleteRowById(sheet, body.id);
    return jsonResponse({ success: true });
  }

  if (action === "saveMemo") {
    const sheet = ss.getSheetByName(SHEET_MEMO);
    const rows  = sheet.getDataRange().getValues();
    if (body.targetType === "schedule" && body.date === "__recurring__") {
      var foundRow = -1;
      for (var si = 1; si < rows.length; si++) {
        if (String(rows[si][1]) === "schedule" && String(rows[si][2]) === body.targetId) {
          foundRow = si;
          break;
        }
      }
      if (foundRow >= 0) {
        if (!body.content || body.content === "") {
          sheet.deleteRow(foundRow + 1);
        } else {
          sheet.getRange(foundRow + 1, 4).setValue("__recurring__");
          sheet.getRange(foundRow + 1, 5).setValue(body.content);
        }
        return jsonResponse({ success: true });
      }
      if (body.content && body.content !== "") {
        const id = generateId("Mm", sheet);
        sheet.appendRow([
          id, body.targetType, body.targetId,
          "__recurring__", body.content
        ]);
      }
      return jsonResponse({ success: true });
    }
    if (body.targetType === "schedule" && body.date === "__week__") {
      consolidateBucketMemo(sheet, "schedule", body.targetId, "__week__", {
        content: body.content || ""
      });
      return jsonResponse({ success: true });
    }
    if (body.targetType === "event" && body.date === "__month__") {
      consolidateBucketMemo(sheet, "event", body.targetId, "__month__", {
        content: body.content || ""
      });
      return jsonResponse({ success: true });
    }
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][1]) === body.targetType &&
          String(rows[i][2]) === body.targetId   &&
          String(rows[i][3]) === body.date) {
        if (!body.content || body.content === "") {
          sheet.deleteRow(i + 1);
        } else {
          sheet.getRange(i + 1, 5).setValue(body.content);
        }
        return jsonResponse({ success: true });
      }
    }
    if (body.content && body.content !== "") {
      const id = generateId("Mm", sheet);
      sheet.appendRow([
        id, body.targetType, body.targetId,
        body.date, body.content
      ]);
    }
    return jsonResponse({ success: true });
  }

  if (action === "saveStamp") {
    const sheet = ss.getSheetByName(SHEET_STAMP);
    const rows  = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]) === body.date     &&
          String(rows[i][1]) === body.memberId &&
          String(rows[i][2]) === body.category) {
        sheet.getRange(i + 1, 1, 1, 5).setValues([[
          body.date, body.memberId, body.category,
          body.iconName, body.color
        ]]);
        return jsonResponse({ success: true });
      }
    }
    sheet.appendRow([
      body.date, body.memberId, body.category,
      body.iconName, body.color
    ]);
    return jsonResponse({ success: true });
  }

  if (action === "uploadAttachment") {
    const props    = PropertiesService.getScriptProperties();
    const folderId = props.getProperty("DRIVE_FOLDER_ID");
    if (!folderId) return jsonResponse({ error: "folder not found" });
    const folder = DriveApp.getFolderById(folderId);
    const blob   = Utilities.newBlob(
      Utilities.base64Decode(body.base64),
      body.mimeType,
      body.fileName
    );
    const file = folder.createFile(blob);
    file.setSharing(
      DriveApp.Access.ANYONE_WITH_LINK,
      DriveApp.Permission.VIEW
    );
    return jsonResponse({
      success: true,
      fileId:  file.getId(),
      url:     file.getDownloadUrl()
    });
  }

  if (action === "deleteAttachment") {
    try {
      const file = DriveApp.getFileById(body.fileId);
      file.setTrashed(true);
      return jsonResponse({ success: true });
    } catch(err) {
      return jsonResponse({ error: String(err) });
    }
  }

  if (action === "updateEventAttachment") {
    const sheet = ss.getSheetByName(SHEET_EVENT);
    const rows  = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]) === body.id) {
        sheet.getRange(i + 1, 8).setValue(body.attachmentId   || "");
        sheet.getRange(i + 1, 9).setValue(body.attachmentName || "");
        return jsonResponse({ success: true });
      }
    }
    return jsonResponse({ error: "not found" });
  }

  if (action === "updateScheduleAttachment") {
    const sheet = ss.getSheetByName(SHEET_SCHEDULE);
    const rows  = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]) === body.id) {
        sheet.getRange(i + 1, 10).setValue(body.attachmentId   || "");
        sheet.getRange(i + 1, 11).setValue(body.attachmentName || "");
        return jsonResponse({ success: true });
      }
    }
    return jsonResponse({ error: "not found" });
  }

  if (action === "updateMemoAttachment") {
    const targetType = body.memoTargetType || body.targetType || "";
    const targetId   = body.targetId || "";
    const date       = body.date || "";
    const sheet      = ss.getSheetByName(SHEET_MEMO);

    if (date === "__week__" || date === "__month__") {
      consolidateBucketMemo(sheet, targetType, targetId, date, {
        attachmentId:   body.attachmentId   || "",
        attachmentName: body.attachmentName || ""
      });
      return jsonResponse({ success: true });
    }

    const rows = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][1]) === targetType &&
          String(rows[i][2]) === targetId   &&
          String(rows[i][3]) === date) {
        sheet.getRange(i + 1, 6).setValue(body.attachmentId   || "");
        sheet.getRange(i + 1, 7).setValue(body.attachmentName || "");
        return jsonResponse({ success: true });
      }
    }
    if (body.attachmentId) {
      const id = generateId("Mm", sheet);
      sheet.appendRow([
        id, targetType, targetId, date, "",
        body.attachmentId, body.attachmentName || ""
      ]);
    }
    return jsonResponse({ success: true });
  }

  return jsonResponse({ error: "unknown action" });
}

// --- 共通: Spreadsheet取得 ---
function getSpreadsheet() {
  const id = PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");
  return SpreadsheetApp.openById(id);
}

// --- 共通: JSONレスポンス生成 ---
function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

// --- 共通: 認証チェック ---
function checkSecret(secret) {
  return SECRET !== null && secret === SECRET;
}

// --- 共通: IDで行削除 ---
function deleteRowById(sheet, id) {
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (rows[i][0] === id) {
      sheet.deleteRow(i + 1);
      return;
    }
  }
}

// --- 日次: 実行履歴の古い行削除のみ（二日前以前） ---
// 週間予定・固定ルーティン・メモ等は自動削除しない（重くなったら手動で判断）
// 【初回設定手順】
// 1. setDailyTrigger()を手動実行
// 2. GASエディタ左メニュー「トリガー」で確認
// ※毎日午前3時に実行（実行履歴は getHistory / saveHistory でも都度削除）
// ※関数名 deleteOldSingleSchedules は既存トリガー互換のため据え置き
function deleteOldSingleSchedules() {
  pruneOldExecutionHistory();
  Logger.log("実行履歴の古い行削除（日次）完了: " + new Date());
}

// --- 日次トリガー設定（手動実行） ---
function setDailyTrigger() {
  // 既存トリガー削除
  ScriptApp.getProjectTriggers().forEach(function(t) {
    if (t.getHandlerFunction() === "deleteOldSingleSchedules") {
      ScriptApp.deleteTrigger(t);
    }
  });
  // 毎日午前3時に実行
  ScriptApp.newTrigger("deleteOldSingleSchedules")
    .timeBased()
    .everyDays(1)
    .atHour(3)
    .create();
  Logger.log("トリガー設定完了");
}

// --- IDマイグレーション（既存データを新採番形式に一括更新） ---
// 【実行手順】
// 1. migrateAllIds() を手動実行
// 2. 各シートのID列が Rt-00001 / Sc-00001 形式になっているか確認
function migrateAllIds() {
  const ss = getSpreadsheet();

  // 固定ルーティン: 旧ID→新IDマッピング作成しながら更新
  const routineMap = migrateSheetIdsWithMap(
    ss.getSheetByName(SHEET_ROUTINE), "Rt"
  );

  // 実行履歴: B列のルーティンIDを新IDに置換
  migrateHistoryRoutineIds(
    ss.getSheetByName(SHEET_HISTORY), routineMap
  );

  // 週間予定・月の行事・メンバー: ID列のみ更新
  migrateSheetIdsWithMap(ss.getSheetByName(SHEET_SCHEDULE), "Sc");
  migrateSheetIdsWithMap(ss.getSheetByName(SHEET_EVENT),    "Ev");
  migrateSheetIdsWithMap(ss.getSheetByName(SHEET_MEMBER),   "Mb");

  Logger.log("全IDマイグレーション完了");
}

function migrateSheetIdsWithMap(sheet, prefix) {
  const rows = sheet.getDataRange().getValues();
  const idMap = {};

  for (let i = 1; i < rows.length; i++) {
    const oldId = String(rows[i][0]);
    const newId = prefix + "-" + String(i).padStart(5, "0");
    idMap[oldId] = newId;
    sheet.getRange(i + 1, 1).setValue(newId);
  }

  Logger.log(prefix + ": " + (rows.length - 1) + "件更新");
  return idMap;
}

function migrateHistoryRoutineIds(sheet, routineMap) {
  const rows = sheet.getDataRange().getValues();
  let count = 0;

  for (let i = 1; i < rows.length; i++) {
    const oldId = String(rows[i][1]);
    const newId = routineMap[oldId];
    if (newId) {
      sheet.getRange(i + 1, 2).setValue(newId);
      count++;
    }
  }

  Logger.log("実行履歴ルーティンID更新: " + count + "件");
}
