const assert = require("node:assert");
const { extract, ApprovalQueue } = require("./approval");

// 가상 문자
const message = {
  id: "문자1",
  text: "안녕하세요, 지난 회의 잘 마쳤습니다. 발표 자료는 금요일 오후 3시까지 보내주세요. 회의실 예약도 부탁드려요. 점심은 맛있었어요!",
};

const calendar = [];
const q = new ApprovalQueue((task) => calendar.push(task));
const drafts = extract(message);
assert.equal(drafts.length, 2);
const [a, b] = drafts.map((d) => q.propose(message, d).id);

// 원문에 없는 내용을 근거로 든 제안
assert(!q.propose(message, { title: "계약금 송금", due: "내일", quote: "내일 계약금을 보내주세요." }).ok);

assert(!q.execute(a).ok); // 승인 전 실행
assert(q.decide(a, 1, true).ok);
assert(q.edit(a, { due: "금요일 오전 11시" }).ok); // 승인 뒤 수정
assert(!q.execute(a).ok);
assert(!q.decide(a, 1, true).ok); // 예전 화면에서 승인
assert(q.decide(a, 2, true).ok);
assert(q.execute(a).ok);
assert(!q.execute(a).ok); // 두 번 누름

assert(!q.decide(b, 1, true).ok); // 기한 없음
assert(q.decide(b, 1, false).ok);
assert(!q.edit(b, { due: "내일" }).ok);

assert.deepEqual(calendar, [{ id: a, title: drafts[0].title, due: "금요일 오전 11시" }]);

for (const { ok, text } of q.log) console.log(`${ok ? "처리" : "막음"} | ${text}`);

// 실행 중 오류가 나면 다시 실행되지 않는지 확인
let calls = 0;
const broken = new ApprovalQueue(() => { calls += 1; throw new Error("응답 없음"); });
const c = broken.propose(message, drafts[0]).id;
broken.decide(c, 1, true);
console.log(`\n[오류 상황]\n막음 | ${broken.execute(c).text}`);
assert(!broken.execute(c).ok);
assert.equal(calls, 1);

console.log("\n검사 통과");
