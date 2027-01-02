const assert = require("node:assert/strict");
const { combineIgnore, combineFinal, damage, withOption, rankOptions } = require("./damage.js");

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
const plain = { attack: 0, damage: 0, boss: 0, critRate: 0, critDamage: 50, finals: [], ignores: [] };

near(combineIgnore([]), 0);
near(combineIgnore([50, 50]), 75);
near(combineIgnore([30, 40]), combineIgnore([40, 30])); // 순서 무관
near(combineIgnore([100, 20]), 100);
near(combineFinal([20, 10]), 32);
near(damage(plain, 0), 1);
near(damage(plain, 100), 0);
near(damage(plain, 300), 0); // 음수로 내려가지 않음
near(damage({ ...plain, ignores: [50] }, 100), 0.5);
near(damage({ ...plain, damage: 20, boss: 30 }, 0), 1.5); // 합산
near(damage({ ...plain, critRate: 150 }, 0), 1.5); // 확률은 100%까지만
assert.equal(rankOptions(plain, 300, [{ name: "a", key: "boss", value: 10 }])[0].gain, null);
withOption(plain, "finals", 10);
assert.deepEqual(plain.finals, []); // 원본 유지
assert.throws(() => withOption(plain, "luck", 1));
console.log("모든 확인 통과");
