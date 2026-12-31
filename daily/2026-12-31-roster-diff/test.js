// Code.gs의 순수 로직만 Node에서 확인한다. 데이터는 모두 가상이다.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, 'Code.gs'), 'utf8'), ctx);
const compare = (a, b) => JSON.parse(JSON.stringify(ctx.compareRosters(a, b)));

const before = [
  ['번호', '별명', '반', '상태'],
  ['A01', '하늘', '월요일', '신청'],
  ['A02', '바다', '화요일', '신청'],
  ['A03', '구름', '월요일', '신청'],
  ['A04', '나무', '화요일', '신청'],
];
const after = [
  ['번호', '반', '별명', '상태'], // 열 순서가 달라도 된다
  ['Ａ01 ', '월요일', ' 하늘', '신청'], // 전각 문자와 공백만 다름
  ['A02', '수요일', '바다', ''],
  ['', '', '', ''],
  ['A04', '화요일', '나무', '신청'],
  ['A04', '화요일', '나무', '취소'],
  ['A05', '월요일', '별', '신청'],
  ['', '월요일', '달', '신청'],
];

const result = compare(before, after);
result.forEach((r) => console.log(r.map((c) => c || '-').join(' | ')));

assert.deepStrictEqual(result, [
  ['확인 필요', '', '신규 8행: 번호 없음'],
  ['확인 필요', 'A04', '신규 5, 6행: 번호 중복'],
  ['변경', 'A02', '반: 화요일 → 수요일 / 상태: 신청 → (빈칸)'],
  ['추가', 'A05', '신규 7행'],
  ['빠짐', 'A03', '기존 4행'],
]);
assert.deepStrictEqual(compare(before, before), []);
assert.throws(() => compare([['별명']], after), /'번호' 열이 없습니다/);
assert.throws(() => compare([['번호', '반', '반']], after), /제목이 겹칩니다/);
console.log('검사 통과');
