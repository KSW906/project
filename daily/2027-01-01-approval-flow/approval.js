// 문자에서 뽑은 할 일을 "제안 → 승인 → 실행"으로 넘기는 승인 흐름.
// 승인은 제안의 특정 버전에만 유효하고, 같은 제안은 한 번만 실행된다.

const ASK = /(해 ?주세요|부탁(드려요|드립니다|해요)|보내 ?주세요|까지 ?(제출|회신))/;
const WHEN = /(\d{1,2}월 ?\d{1,2}일|오늘|내일|모레|[월화수목금토일]요일)( ?(오전|오후)? ?\d{1,2}시)?/;

// 규칙 기반 추출. 실제 서비스라면 이 함수만 AI 호출로 바꾼다.
function extract(message) {
  return message.text
    .split(/(?<=[.!?])\s+|\n/)
    .map((s) => s.trim())
    .filter((s) => ASK.test(s))
    .map((s) => ({ title: s.replace(/[.!?]+$/, ""), due: s.match(WHEN)?.[0] ?? null, quote: s }));
}

class ApprovalQueue {
  constructor(run) {
    this.run = run; // 승인된 내용을 실제로 처리하는 함수
    this.items = new Map();
    this.log = [];
  }

  // 근거 문장이 원문에 없으면(지어낸 할 일이면) 대기열에 넣지 않는다.
  propose(message, draft) {
    if (!draft.quote || !message.text.includes(draft.quote)) {
      return this.#result(false, `${message.id} 제안 거부: 근거 문장이 원문에 없음`);
    }
    const id = `T${this.items.size + 1}`;
    const { title, due = null, quote } = draft;
    this.items.set(id, { id, title, due, quote, from: message.id, version: 1, state: "대기" });
    return this.#result(true, `${id} v1 제안: ${title} (기한: ${due ?? "확인 필요"})`, id);
  }

  // 내용을 고치면 버전이 오르고, 이미 받은 승인은 풀린다.
  edit(id, { title, due }) {
    const item = this.#get(id);
    if (item.state !== "대기" && item.state !== "승인") {
      return this.#result(false, `${id} 수정 불가: ${item.state} 상태`);
    }
    const wasApproved = item.state === "승인";
    if (title !== undefined) item.title = title;
    if (due !== undefined) item.due = due;
    item.version += 1;
    item.state = "대기";
    return this.#result(true, `${id} v${item.version} 수정${wasApproved ? ", 기존 승인 취소" : ""}`);
  }

  // 화면에서 본 버전을 함께 받아, 그 사이 바뀐 내용을 모르고 승인하는 일을 막는다.
  decide(id, seenVersion, approve) {
    const item = this.#get(id);
    const name = approve ? "승인" : "거절";
    if (item.state !== "대기") return this.#result(false, `${id} ${name} 불가: ${item.state} 상태`);
    if (item.version !== seenVersion) {
      return this.#result(false, `${id} ${name} 불가: 본 내용은 v${seenVersion}, 현재는 v${item.version}`);
    }
    if (approve && !item.due) return this.#result(false, `${id} 승인 불가: 기한을 먼저 정해야 함`);
    item.state = name;
    return this.#result(true, `${id} v${item.version} ${name}`);
  }

  execute(id) {
    const item = this.#get(id);
    if (item.state !== "승인") return this.#result(false, `${id} 실행 불가: ${item.state} 상태`);
    item.state = "실행 중"; // 처리 도중 다시 눌러도 두 번 실행되지 않게 먼저 바꾼다.
    try {
      this.run({ id, title: item.title, due: item.due });
      item.state = "완료";
      return this.#result(true, `${id} v${item.version} 실행 완료`);
    } catch (e) {
      // 실제로 처리됐는지 알 수 없으므로 자동 재시도하지 않는다.
      item.state = "결과 확인 필요";
      return this.#result(false, `${id} 실행 오류: ${e.message} → 결과 확인 필요`);
    }
  }

  #get(id) {
    const item = this.items.get(id);
    if (!item) throw new Error(`없는 제안: ${id}`);
    return item;
  }

  #result(ok, text, id) {
    this.log.push({ ok, text });
    return { ok, text, id };
  }
}

module.exports = { extract, ApprovalQueue };
