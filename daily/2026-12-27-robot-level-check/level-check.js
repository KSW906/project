// 로봇 명령 퍼즐의 레벨 검사기
// 1) 깰 수 있는 레벨인지, 최소 명령은 몇 개인지 BFS로 찾고
// 2) 그 답을 "반복" 블록으로 묶으면 몇 블록이 되는지 계산한다.
// 지도: S 시작(오른쪽을 봄), G 도착, * 보석(모두 모아야 함), # 벽, . 빈칸

const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // 동, 남, 서, 북
const NAMES = { F: "앞으로", L: "왼쪽 돌기", R: "오른쪽 돌기" };

function parse(rows) {
  if (rows.some((r) => r.length !== rows[0].length)) throw new Error("줄 길이가 서로 다릅니다");
  const found = { S: [], G: [], "*": [] };
  rows.forEach((row, y) => [...row].forEach((c, x) => {
    if (!"SG*#.".includes(c)) throw new Error(`모르는 칸: ${c}`);
    if (found[c]) found[c].push([x, y]);
  }));
  if (found.S.length !== 1 || found.G.length !== 1) throw new Error("S와 G는 하나씩 있어야 합니다");
  return { rows, start: found.S[0], goal: found.G[0], gems: found["*"] };
}

// 명령 하나를 실행한 새 상태를 돌려준다. 벽이나 바깥이면 null.
function step(level, s, cmd) {
  if (cmd === "L") return { ...s, dir: (s.dir + 3) % 4 };
  if (cmd === "R") return { ...s, dir: (s.dir + 1) % 4 };
  const x = s.x + DIRS[s.dir][0], y = s.y + DIRS[s.dir][1];
  const cell = level.rows[y]?.[x];
  if (cell === undefined || cell === "#") return null;
  const i = level.gems.findIndex(([gx, gy]) => gx === x && gy === y);
  return { x, y, dir: s.dir, got: i < 0 ? s.got : s.got | (1 << i) };
}

const startState = (level) => ({ x: level.start[0], y: level.start[1], dir: 0, got: 0 });
const isClear = (level, s) =>
  s.x === level.goal[0] && s.y === level.goal[1] && s.got === (1 << level.gems.length) - 1;

// 같은 칸이라도 방향이나 모은 보석이 다르면 다른 상태로 본다.
function solve(level) {
  const key = (s) => `${s.x},${s.y},${s.dir},${s.got}`;
  const queue = [{ s: startState(level), path: "" }];
  const seen = new Set([key(queue[0].s)]);
  for (let i = 0; i < queue.length; i++) {
    const { s, path } = queue[i];
    if (isClear(level, s)) return path;
    for (const cmd of "FLR") {
      const next = step(level, s, cmd);
      if (!next || seen.has(key(next))) continue;
      seen.add(key(next));
      queue.push({ s: next, path: path + cmd });
    }
  }
  return null;
}

// 구간 DP: 명령 1개 = 1블록, 반복 = 1블록 + 안쪽 블록 수
function compress(cmds, memo = new Map()) {
  if (memo.has(cmds)) return memo.get(cmds);
  let best = { blocks: cmds.length, text: [...cmds].join(" ") };
  const consider = (c) => { if (c.blocks < best.blocks) best = c; };
  for (let i = 1; i < cmds.length; i++) {
    const a = compress(cmds.slice(0, i), memo), b = compress(cmds.slice(i), memo);
    consider({ blocks: a.blocks + b.blocks, text: `${a.text} ${b.text}` });
    if (cmds.length % i === 0 && cmds.slice(0, i).repeat(cmds.length / i) === cmds) {
      consider({ blocks: a.blocks + 1, text: `${cmds.length / i}번[${a.text}]` });
    }
  }
  memo.set(cmds, best);
  return best;
}

function run(level, cmds) {
  let s = startState(level);
  for (const c of cmds) if (!(s = step(level, s, c))) return false;
  return isClear(level, s);
}

module.exports = { parse, step, solve, compress, run };

if (require.main === module) {
  const levels = {
    "직선": ["S....G"],
    "계단": ["S.###", "#..##", "##..#", "###.G"],
    "보석 줍기": ["S..*", ".##.", "*..G"],
    "막힌 길": ["S.#G", "..#."],
  };
  console.log(Object.entries(NAMES).map(([k, v]) => `${k}=${v}`).join(", "));
  for (const [name, rows] of Object.entries(levels)) {
    const level = parse(rows), answer = solve(level);
    if (answer === null) { console.log(`\n[${name}] 깰 수 없음`); continue; }
    const c = compress(answer);
    console.log(`\n[${name}] 최소 명령 ${answer.length}개: ${answer} (재실행 ${run(level, answer) ? "성공" : "실패"})`);
    console.log(`  반복 사용 ${c.blocks}블록: ${c.text}`);
  }
}
