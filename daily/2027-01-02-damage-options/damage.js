// 단순화한 데미지 식으로 "옵션 하나를 더하면 몇 % 세지는가"를 비교한다.
// 백분율은 모두 사람이 읽는 숫자(30 = 30%)로 받는다.

const product = (list) => list.reduce((acc, v) => acc * v, 1);

// 방어율 무시: 더하지 않고, 남은 방어율에 차례로 곱한다.
function combineIgnore(ignores) {
  return (1 - product(ignores.map((v) => 1 - v / 100))) * 100;
}

// 최종 데미지: 항목끼리 곱한다.
function combineFinal(finals) {
  return (product(finals.map((v) => 1 + v / 100)) - 1) * 100;
}

// 공격력 100을 기준으로 한 평균 데미지의 각 배율
function factors(build, bossDefense) {
  const crit = Math.min(build.critRate, 100) / 100;
  const remain = (bossDefense / 100) * (1 - combineIgnore(build.ignores) / 100);
  return {
    공격력: 1 + build.attack / 100,
    데미지: 1 + (build.damage + build.boss) / 100, // 데미지와 보스 데미지는 합산
    크리티컬: 1 + crit * (build.critDamage / 100),
    최종데미지: 1 + combineFinal(build.finals) / 100,
    방어율: Math.max(0, 1 - remain), // 음수 데미지는 없다
  };
}

const damage = (build, bossDefense) => product(Object.values(factors(build, bossDefense)));

// 옵션을 더한 새 빌드를 만든다. 배열 항목은 뒤에 붙이고 숫자는 더한다.
function withOption(build, key, value) {
  const old = build[key];
  if (old === undefined) throw new Error(`알 수 없는 옵션: ${key}`);
  return { ...build, [key]: Array.isArray(old) ? [...old, value] : old + value };
}

// 상승률이 큰 순서로 정렬. 기존 데미지가 0이면 비율을 낼 수 없어 null로 둔다.
function rankOptions(build, bossDefense, options) {
  const base = damage(build, bossDefense);
  return options
    .map(({ name, key, value }) => {
      const next = damage(withOption(build, key, value), bossDefense);
      return { name, gain: base > 0 ? (next / base - 1) * 100 : null };
    })
    .sort((a, b) => (b.gain ?? 0) - (a.gain ?? 0));
}

module.exports = { combineIgnore, combineFinal, factors, damage, withOption, rankOptions };

if (require.main === module) {
  // 가상의 캐릭터와 옵션
  const build = {
    attack: 60, damage: 50, boss: 150,
    critRate: 100, critDamage: 60,
    finals: [20, 10], ignores: [40, 30, 30],
  };
  const options = [
    { name: "공격력 +12%", key: "attack", value: 12 },
    { name: "보스 데미지 +40%", key: "boss", value: 40 },
    { name: "크리티컬 데미지 +8%", key: "critDamage", value: 8 },
    { name: "최종 데미지 +10%", key: "finals", value: 10 },
    { name: "방어율 무시 +40%", key: "ignores", value: 40 },
  ];
  console.log(`방어율 무시 40+30+30 → ${combineIgnore(build.ignores).toFixed(1)}%`);
  console.log(`최종 데미지 20+10 → ${combineFinal(build.finals).toFixed(1)}%`);
  for (const defense of [50, 300]) {
    console.log(`\n[보스 방어율 ${defense}%] 방어율 배율 ${factors(build, defense).방어율.toFixed(3)}`);
    for (const { name, gain } of rankOptions(build, defense, options)) {
      console.log(`  ${name}: ${gain === null ? "계산 불가(현재 데미지 0)" : `+${gain.toFixed(1)}%`}`);
    }
  }
}
