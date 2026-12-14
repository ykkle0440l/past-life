// 전생 체험 결과 통계 (읽을거리 '전생 결과 292만 번 돌려 봤어요'에 쓴 숫자)
// 실행: node _build/stats_pastlife.js
// 사이트와 똑같은 코드(assets/site.js 의 hash·rng·pick, past-life/index.html 의 buildLife)로
// 흔한 성 10개 × 흔한 이름 20개 = 200명, 1970.1.1 ~ 2009.12.31 생일 14,610일을 모두 넣어 결과를 셉니다.
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const site = fs.readFileSync(path.join(ROOT, 'assets/site.js'), 'utf8');
const page = fs.readFileSync(path.join(ROOT, 'past-life/index.html'), 'utf8');

function fnSource(src, name) {
  const start = src.indexOf('function ' + name + '(');
  if (start < 0) throw new Error('없는 함수: ' + name);
  let depth = 0, i = src.indexOf('{', start);
  for (; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}' && --depth === 0) break;
  }
  return src.slice(start, i + 1);
}
function arraySource(src, name) {
  const key = 'var ' + name + ' = ';
  const start = src.indexOf(key) + key.length;
  let depth = 0, quote = null, esc = false, i = start;
  for (; i < src.length; i++) {
    const ch = src[i];
    if (quote) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === quote) quote = null; }
    else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '[') depth++;
    else if (ch === ']' && --depth === 0) break;
  }
  return src.slice(start, i + 1);
}

const code = [
  fnSource(site, 'hash'), fnSource(site, 'rng'), fnSource(site, 'pick'),
  'var S = { rng: rng, pick: pick };',
  ...['LIVES', 'ANIMALS', 'TRAITS', 'ENDINGS', 'ANIMAL_ENDINGS', 'BONDS', 'COLORS', 'RARITY']
    .filter(n => page.includes('var ' + n + ' = '))
    .map(n => 'var ' + n + ' = ' + arraySource(page, n) + ';'),
  ...['rarity'].filter(n => page.includes('function ' + n + '(')).map(n => fnSource(page, n)),
  fnSource(page, 'buildLife'),
  'module.exports = { hash: hash, buildLife: buildLife, LIVES: LIVES, ANIMALS: ANIMALS };'
].join('\n');
const m = { exports: {} };
new Function('module', code)(m);
const { hash, buildLife, LIVES, ANIMALS } = m.exports;

const SURNAMES = ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임'];
const GIVEN = ['민준', '서연', '지훈', '지우', '서준', '하은', '도윤', '수빈', '현우', '지민',
  '예린', '은지', '성민', '영희', '철수', '지영', '민수', '수진', '정훈', '혜진'];
const names = [];
for (const s of SURNAMES) for (const g of GIVEN) names.push(s + g);

const days = [];
for (let d = new Date(Date.UTC(1970, 0, 1)); d <= new Date(Date.UTC(2009, 11, 31)); d.setUTCDate(d.getUTCDate() + 1)) {
  days.push(d.toISOString().slice(0, 10));
}

const byTitle = new Map(), byEra = new Map(), rareText = new Map();
let total = 0, animals = 0;
// 이름 하나를 두고 한 해(2000년) 생일 366일을 바꿔 넣었을 때 나오는 전생 가짓수
const yearSpread = [];
for (const name of names) {
  const seen = new Set();
  for (const day of days) {
    const life = buildLife(hash(name + '|' + day));
    total++;
    if (life.isAnimal) animals++;
    byTitle.set(life.title, (byTitle.get(life.title) || 0) + 1);
    const eraKey = life.isAnimal ? '동물' : life.era;
    byEra.set(eraKey, (byEra.get(eraKey) || 0) + 1);
    if (!rareText.has(life.title)) rareText.set(life.title, new Set());
    rareText.get(life.title).add(life.rare);
    if (day.startsWith('2000-')) seen.add(life.title);
  }
  yearSpread.push(seen.size);
}

const pct = n => (n / total * 100).toFixed(2) + '%';
const titles = [...byTitle.entries()].sort((a, b) => b[1] - a[1]);
const expect = {};
for (const l of LIVES) for (const r of l.roles) expect[r.t] = 0.9 / LIVES.length / l.roles.length;
for (const a of ANIMALS) expect[a.t] = 0.1 / ANIMALS.length;

const out = {
  people: names.length, days: days.length, total, kinds: byTitle.size,
  animals: { n: animals, pct: pct(animals) },
  eras: [...byEra.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ era: k, n, pct: pct(n) })),
  titles: titles.map(([t, n]) => ({ title: t, n, pct: pct(n), expect: (expect[t] * 100).toFixed(2) + '%',
    rare: [...rareText.get(t)].sort() })),
  yearSpread: { min: Math.min(...yearSpread), max: Math.max(...yearSpread),
    avg: (yearSpread.reduce((a, b) => a + b, 0) / yearSpread.length).toFixed(1) }
};
const json = JSON.stringify(out, null, 1);
if (process.argv.includes('--json')) process.stdout.write(json);
else {
  console.log(`사람 ${out.people}명 × 생일 ${out.days}일 = 결과 ${total.toLocaleString()}개, 나온 전생 ${out.kinds}가지`);
  console.log(`동물 전생 ${animals.toLocaleString()}번 (${out.animals.pct})`);
  console.log('시대별:', out.eras.map(e => `${e.era} ${e.pct}`).join(', '));
  console.log('전생별 (많은 순):');
  for (const t of out.titles) console.log(`  ${t.title}  ${t.n.toLocaleString()}번  ${t.pct} (이론 ${t.expect})  희귀도 표시: ${t.rare.join(' / ')}`);
  console.log(`이름 하나에 2000년 생일 366일을 넣으면 나오는 전생 가짓수: 최소 ${out.yearSpread.min}, 최대 ${out.yearSpread.max}, 평균 ${out.yearSpread.avg}`);
}
