/**
 * '기존' 시트와 '신규' 시트를 비교해 '비교결과' 시트에 적는다.
 * 두 시트의 첫 행은 제목이고, KEY 열로 같은 사람을 찾는다.
 */
var KEY = '번호';

function clean(value) {
  return String(value === null || value === undefined ? '' : value)
    .normalize('NFKC').replace(/\s+/g, ' ').trim();
}

// 2차원 배열 -> { headers, rows: [{ line, data }] }. 빈 행은 건너뛴다.
function toTable(values) {
  var headers = (values[0] || []).map(clean);
  if (headers.indexOf(KEY) < 0) throw new Error("'" + KEY + "' 열이 없습니다.");
  headers.forEach(function (h, i) {
    if (h && headers.indexOf(h) !== i) throw new Error("제목이 겹칩니다: " + h);
  });
  var rows = [];
  values.slice(1).forEach(function (cells, i) {
    if (cells.every(function (c) { return clean(c) === ''; })) return;
    var data = {};
    headers.forEach(function (h, col) { if (h) data[h] = clean(cells[col]); });
    rows.push({ line: i + 2, data: data });
  });
  return { headers: headers.filter(Boolean), rows: rows };
}

// 번호가 비었거나 겹치는 행은 어느 쪽이 맞는지 알 수 없으므로 '확인 필요'로 뺀다.
function indexByKey(table, sheetName, result) {
  var groups = new Map();
  table.rows.forEach(function (row) {
    var key = row.data[KEY];
    if (!key) {
      result.push(['확인 필요', '', sheetName + ' ' + row.line + '행: ' + KEY + ' 없음']);
      return;
    }
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  });
  groups.forEach(function (rows, key) {
    if (rows.length < 2) return;
    var lines = rows.map(function (r) { return r.line; }).join(', ');
    result.push(['확인 필요', key, sheetName + ' ' + lines + '행: ' + KEY + ' 중복']);
  });
  return groups;
}

function compareRosters(oldValues, newValues) {
  var before = toTable(oldValues);
  var after = toTable(newValues);
  var result = [];
  var oldMap = indexByKey(before, '기존', result);
  var newMap = indexByKey(after, '신규', result);
  var shared = before.headers.filter(function (h) {
    return h !== KEY && after.headers.indexOf(h) >= 0;
  });

  newMap.forEach(function (rows, key) {
    var oldRows = oldMap.get(key);
    if (rows.length > 1 || (oldRows && oldRows.length > 1)) return;
    if (!oldRows) {
      result.push(['추가', key, '신규 ' + rows[0].line + '행']);
      return;
    }
    var changes = shared.filter(function (h) {
      return oldRows[0].data[h] !== rows[0].data[h];
    }).map(function (h) {
      return h + ': ' + (oldRows[0].data[h] || '(빈칸)') + ' → ' + (rows[0].data[h] || '(빈칸)');
    });
    if (changes.length) result.push(['변경', key, changes.join(' / ')]);
  });
  oldMap.forEach(function (rows, key) {
    if (rows.length === 1 && !newMap.has(key)) {
      result.push(['빠짐', key, '기존 ' + rows[0].line + '행']);
    }
  });
  return result;
}

// ---- 아래는 구글 시트 안에서만 동작한다 ----
function onOpen() {
  SpreadsheetApp.getUi().createMenu('명단 도구')
    .addItem('기존/신규 비교', 'runCompare').addToUi();
}

function runCompare() {
  var book = SpreadsheetApp.getActiveSpreadsheet();
  var values = ['기존', '신규'].map(function (name) {
    var sheet = book.getSheetByName(name);
    if (!sheet) throw new Error("'" + name + "' 시트가 없습니다.");
    return sheet.getDataRange().getDisplayValues(); // 화면에 보이는 글자 그대로 비교
  });
  var output = [['구분', KEY, '내용']].concat(compareRosters(values[0], values[1]));
  var target = book.getSheetByName('비교결과') || book.insertSheet('비교결과');
  target.clearContents();
  target.getRange(1, 1, output.length, 3).setNumberFormat('@').setValues(output);
}
