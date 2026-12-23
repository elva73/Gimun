// 사용자가 준 참고 화면 두 개로 계산 결과를 확인합니다.  실행: node tests/samples.test.js
const assert = require('assert');
const H = require('../js/hongguk.js');
const today = { y: 2026, m: 12, d: 18 };
let fails = 0;
function check(name, fn) { try { fn(); console.log('ok  ', name); } catch (e) { fails++; console.log('FAIL', name, '\n     ', e.message); } }
const P = n => ({ 坎: 1, 坤: 2, 震: 3, 巽: 4, 中: 5, 乾: 6, 兌: 7, 艮: 8, 離: 9 })[n];

// 기본.png : 陰女 1975-07-02 10:30
const a = H.compute({ gender: 'F', calendar: 'solar', y: 1975, m: 7, d: 2, h: 10, mi: 30, today, juMethod: 'zhirun' });
// Screenshot_20261218_151039 : 坤命 1973-05-04 21:00
const b = H.compute({ gender: 'F', calendar: 'solar', y: 1973, m: 5, d: 4, h: 21, mi: 0, today, juMethod: 'zhirun' });

check('사주 A', () => assert.deepStrictEqual(a.pillars, { year: '乙卯', month: '壬午', day: '己酉', hour: '己巳' }));
check('사주 B', () => assert.deepStrictEqual(b.pillars, { year: '癸丑', month: '丙辰', day: '庚子', hour: '丙戌' }));
check('음력 A', () => assert.deepStrictEqual([a.lunar.year, a.lunar.month, a.lunar.day], [1975, 5, 23]));
check('음력 B', () => assert.deepStrictEqual([b.lunar.year, b.lunar.month, b.lunar.day], [1973, 4, 2]));
check('국 A 小暑 上元 陰八局', () => assert.deepStrictEqual([a.ju.term, a.ju.yuan, a.ju.yang, a.ju.num], ['小暑', '上元', false, 8]));
check('국 B 立夏 中元 陽一局', () => assert.deepStrictEqual([b.ju.term, b.ju.yuan, b.ju.yang, b.ju.num], ['立夏', '中元', true, 1]));
check('대운수 A=2, B=1', () => assert.deepStrictEqual([a.daeun.su, b.daeun.su], [2, 1]));
check('대운 A 순행 癸未', () => assert.strictEqual(a.daeun.list[0].gz, '癸未'));
check('대운 B 순행 丁巳', () => assert.strictEqual(b.daeun.list[0].gz, '丁巳'));
check('나이 B 54세 (53세 7개월)', () => assert.deepStrictEqual([b.age.korean, b.age.fullYears, b.age.fullMonths], [54, 53, 7]));

const exp = {
  A: { 巽: [1, 3, '孫'], 離: [6, 8, '孫'], 坤: [3, 1, '兄'], 震: [2, 2, '財'], 中: [5, 9, '父'], 兌: [8, 6, '世'], 艮: [7, 7, '財'], 坎: [4, 10, '鬼'], 乾: [9, 5, '官'] },
  B: { 巽: [1, 5, '孫'], 離: [6, 10, '孫'], 坤: [3, 3, '父'], 震: [2, 4, '財'], 中: [5, 1, '官'], 兌: [8, 8, '父'], 艮: [7, 9, '財'], 坎: [4, 2, '世'], 乾: [9, 7, '兄'] }
};
for (const [k, r] of [['A', a], ['B', b]]) {
  check('홍국수·육친 ' + k, () => {
    for (const [n, [hv, ea, lq]] of Object.entries(exp[k])) {
      const p = r.palaces[P(n)];
      assert.deepStrictEqual([p.heaven, p.earth, p.liuqinEarth], [hv, ea, lq], n);
    }
  });
}
check('천반 육친 B (작은 글씨)', () => {
  const e = { 巽: '官', 離: '鬼', 坤: '父', 震: '兄', 兌: '父', 艮: '兄', 坎: '財', 乾: '財' };
  for (const [n, v] of Object.entries(e)) assert.strictEqual(b.palaces[P(n)].liuqinHeaven, v, n);
});
const luckA = { 巽: [[68, 68], [29, 31]], 離: [[78, 83], [14, 21]], 坤: [[71, 73], [26, 26]], 震: [[69, 70], [27, 28]], 中: [[63, 67], [32, 40]], 兌: [[46, 53], [1, 6]], 艮: [[84, 90], [7, 13]], 坎: [[74, 77], [22, 25]], 乾: [[54, 62], [41, 45]] };
const luckB = { 巽: [[85, 85], [10, 14]], 離: [[50, 55], [40, 45]], 坤: [[88, 90], [3, 5]], 震: [[86, 87], [6, 9]], 中: [[80, 84], [15, 15]], 兌: [[63, 70], [23, 30]], 艮: [[56, 62], [31, 39]], 坎: [[46, 49], [1, 2]], 乾: [[71, 79], [16, 22]] };
for (const [k, r, L] of [['A', a, luckA], ['B', b, luckB]]) {
  check('궁별 대운 ' + k, () => {
    for (const [n, [[h1, h2], [e1, e2]]] of Object.entries(L)) {
      const p = r.palaces[P(n)];
      assert.deepStrictEqual([p.luckHeaven.from, p.luckHeaven.to, p.luckEarth.from, p.luckEarth.to], [h1, h2, e1, e2], n);
    }
  });
}
const smallA = { 巽: [8, 14, 23, 32, 41, 50, 59, 68, 74], 離: [3, 18, 27, 36, 45, 54, 63, 78, 87], 坤: [1, 16, 25, 34, 43, 52, 61, 76, 85], 震: [9, 15, 24, 33, 42, 51, 60, 69, 75], 中: [7, 13, 22, 31, 40, 49, 58, 67, 73], 兌: [5, 11, 20, 29, 38, 47, 56, 65, 71], 艮: [4, 10, 19, 28, 37, 46, 55, 64, 70], 坎: [2, 17, 26, 35, 44, 53, 62, 77, 86], 乾: [6, 12, 21, 30, 39, 48, 57, 66, 72] };
const smallB = { 巽: [9, 15, 24, 33, 42, 51, 60, 69, 75], 離: [5, 20, 29, 38, 47, 56, 65, 80, 89], 坤: [7, 13, 22, 31, 40, 49, 58, 67, 73], 震: [8, 14, 23, 32, 41, 50, 59, 68, 74], 中: [1, 10, 16, 25, 34, 43, 52, 61, 70], 兌: [3, 18, 27, 36, 45, 54, 63, 78, 87], 艮: [4, 19, 28, 37, 46, 55, 64, 79, 88], 坎: [6, 12, 21, 30, 39, 48, 57, 66, 72], 乾: [2, 11, 17, 26, 35, 44, 53, 62, 71] };
for (const [k, r, S] of [['A', a, smallA], ['B', b, smallB]]) {
  check('소운 ' + k, () => {
    for (const [n, ages] of Object.entries(S)) assert.deepStrictEqual(r.palaces[P(n)].smallAges.slice(0, 9), ages, n);
  });
}
check('기의 B 천/지반', () => {
  const e = { 巽: '乙辛', 離: '己乙', 坤: '丁己', 震: '辛庚', 兌: '癸丁', 艮: '庚丙', 坎: '丙戊', 乾: '戊癸' };
  for (const [n, v] of Object.entries(e)) { const p = b.palaces[P(n)]; assert.strictEqual(p.heavenStem + p.earthStem, v, n); }
});
check('기의 A 천/지반', () => {
  const e = { 巽: '己壬', 離: '庚乙', 坤: '丙丁', 震: '丁癸', 兌: '戊己', 艮: '乙戊', 坎: '壬丙', 乾: '癸庚' };
  for (const [n, v] of Object.entries(e)) { const p = a.palaces[P(n)]; assert.strictEqual(p.heavenStem + p.earthStem, v, n); }
});
check('구성 B', () => {
  const e = { 巽: '英', 離: '芮', 坤: '柱', 震: '輔', 兌: '心', 艮: '沖', 坎: '任', 乾: '蓬' };
  for (const [n, v] of Object.entries(e)) assert.strictEqual(b.palaces[P(n)].star, v, n);
});
check('구성·팔신·연국팔문 A', () => {
  const e = { 巽: '柱六合傷', 離: '心太陰杜', 坤: '蓬騰蛇景', 震: '芮白虎生', 兌: '任直符死', 艮: '英玄武休', 坎: '輔九地開', 乾: '沖九天驚' };
  for (const [n, v] of Object.entries(e)) { const p = a.palaces[P(n)]; assert.strictEqual(p.star + p.god + p.door, v, n); }
});
for (const [k, r, e] of [['A', a, { 巽: '休', 離: '開', 坤: '杜', 震: '景', 兌: '生', 艮: '傷', 坎: '驚', 乾: '死' }],
  ['B', b, { 巽: '開', 離: '休', 坤: '景', 震: '杜', 兌: '驚', 艮: '死', 坎: '生', 乾: '傷' }]]) {
  check('홍국 팔문 ' + k, () => { for (const [n, v] of Object.entries(e)) assert.strictEqual(r.palaces[P(n)].hongDoor, v, n); });
}
check('태을구성 A', () => {
  const e = { 巽: '太陰', 離: '軒轅', 坤: '太乙', 震: '天乙', 中: '咸池', 兌: '天符', 艮: '招搖', 坎: '攝提', 乾: '靑龍' };
  for (const [n, v] of Object.entries(e)) assert.strictEqual(a.palaces[P(n)].taieul, v, n);
});
check('팔신 B', () => {
  const e = { 巽: '太陰', 離: '六合', 坤: '勾陳', 震: '騰蛇', 兌: '朱雀', 艮: '直符', 坎: '九天', 乾: '九地' };
  for (const [n, v] of Object.entries(e)) assert.strictEqual(b.palaces[P(n)].god, v, n);
});
for (const [k, r, e] of [['A', a, { 巽: '福德', 離: '歸魂', 坤: '遊魂', 震: '生氣', 兌: '天宜', 艮: '禍害', 坎: '絶體', 乾: '絶命' }],
  ['B', b, { 巽: '生氣', 離: '絶體', 坤: '絶命', 震: '福德', 兌: '禍害', 艮: '天宜', 坎: '歸魂', 乾: '遊魂' }]]) {
  check('생기 ' + k, () => { for (const [n, v] of Object.entries(e)) assert.strictEqual(r.palaces[P(n)].taiyi, v, n); });
}
check('간지 위치 표시 A (日時干 兌, 月干 巽, 年干 離)', () => {
  const g = p => a.palaces[P(p)].markers.filter(m => m.kind === 'gan').map(m => m.label).join('');
  assert.deepStrictEqual([g('兌'), g('巽'), g('離')], ['日時', '月', '年']);
});
check('통기 관계 정의', () => {
  assert.strictEqual(H.relation(1, 8), '眞生');  // 양水 → 음木
  assert.strictEqual(H.relation(1, 3), '假生');  // 양水 → 양木
  assert.strictEqual(H.relation(1, 7), '眞剋');  // 양水 → 양火
  assert.strictEqual(H.relation(1, 2), '假剋');  // 양水 → 음火
});
check('중궁 격국: A 和局, B 戰局 (참고 화면)', () => assert.deepStrictEqual([a.geju.name, b.geju.name], ['和局', '戰局']));
check('중궁 격국 규칙', () => {
  assert.strictEqual(H.geju(9, 3).name, '沖局');
  assert.strictEqual(H.geju(5, 10).name, '刑局');
  assert.strictEqual(H.geju(3, 2).name, '刑局');
  assert.strictEqual(H.geju(6, 1).name, '元局');
  assert.strictEqual(H.geju(7, 7).name, '沖局');
  assert.strictEqual(H.geju(5, 9).name, '和局');
  assert.strictEqual(H.geju(1, 5).name, '戰局');
  assert.strictEqual(H.geju(3, 5).name, '戰局'); // 지반 5 예외
  assert.strictEqual(H.geju(7, 5).name, '元局');
});
// 통기도 동처 사례 (사용자가 준 문서): 동처와 중궁의 수만 올라감
check('통기도 동처 사례 1 (庚辰 戊寅 己亥 戊辰)', () => {
  const r = H.compute({ gender: 'M', calendar: 'solar', y: 2000, m: 2, d: 11, h: 8, mi: 0, today, juMethod: 'zhirun' });
  assert.deepStrictEqual(Object.values(r.pillars).join(''), '庚辰戊寅己亥戊辰');
  const t = H.tonggi(r, 'earth');
  assert.deepStrictEqual(t.visible, [P('巽'), P('中'), P('乾'), P('艮')].sort((x, y) => x - y));
  const pair = n => [r.palaces[P(n)].heaven, r.palaces[P(n)].earth, r.palaces[P(n)].liuqinEarth];
  assert.deepStrictEqual([pair('巽'), pair('艮'), pair('乾')], [[1, 1, '父'], [7, 5, '財'], [9, 3, '世']]);
});
check('통기도 동처 사례 2 (己酉 戊辰 辛酉 己亥)', () => {
  const r = H.compute({ gender: 'M', calendar: 'solar', y: 1969, m: 4, d: 16, h: 22, mi: 0, today, juMethod: 'zhirun' });
  assert.deepStrictEqual(Object.values(r.pillars).join(''), '己酉戊辰辛酉己亥');
  assert.deepStrictEqual([r.palaces[P('兌')].earth, r.palaces[P('兌')].liuqinEarth, r.palaces[5].earth, r.palaces[5].liuqinEarth], [8, '世', 1, '父']);
  assert.deepStrictEqual(H.tonggi(r, 'earth').visible, [P('巽'), P('中'), P('乾'), P('兌')].sort((x, y) => x - y));
});
// 참고 화면 C : 陽男 2000-02-11 08:36 (양둔, 남자)
const c = H.compute({ gender: 'M', calendar: 'solar', y: 2000, m: 2, d: 11, h: 8, mi: 36, today, juMethod: 'zhirun' });
check('C 국·대운수·중궁 격국', () => assert.deepStrictEqual([c.ju.term, c.ju.yuan, c.ju.yang, c.ju.num, c.daeun.su, c.daeun.list[0].gz, c.geju.name], ['立春', '中元', true, 5, 8, '己卯', '沖局']));
check('C 9궁 (구성 팔신 연국문 태을 생기 홍국문)', () => {
  const e = { 巽: '輔九地景咸池遊魂休', 離: '英九天死軒轅天宜生', 坤: '芮直符驚天符福德死', 震: '沖朱雀杜靑龍絶命景', 兌: '柱騰蛇開太乙歸魂開', 艮: '任勾陳傷攝提絶體驚', 坎: '蓬六合生招搖禍害傷', 乾: '心太陰休天乙生氣杜', 中: '太陰' };
  for (const [n, v] of Object.entries(e)) { const p = c.palaces[P(n)]; assert.strictEqual(p.star + p.god + p.door + p.taieul + p.taiyi + p.hongDoor, v, n); }
});
check('C 궁별 대운 (남자)', () => {
  const e = { 巽: [60, 60, 38, 38], 離: [70, 75, 13, 18], 坤: [63, 65, 27, 35], 震: [61, 62, 36, 37], 中: [55, 59, 39, 45], 兌: [83, 90, 4, 7], 艮: [76, 82, 8, 12], 坎: [66, 69, 19, 26], 乾: [46, 54, 1, 3] };
  for (const [n, v] of Object.entries(e)) { const p = c.palaces[P(n)]; assert.deepStrictEqual([p.luckHeaven.from, p.luckHeaven.to, p.luckEarth.from, p.luckEarth.to], v, n); }
});
check('C 소운 (남자)', () => {
  const e = { 巽: [2, 11, 20, 29, 38, 53, 62, 71, 80], 離: [7, 16, 25, 34, 43, 49, 58, 67, 76], 震: [1, 10, 19, 28, 37, 52, 61, 70, 79], 中: [3, 12, 21, 30, 39, 45, 54, 63, 72], 兌: [5, 14, 23, 32, 41, 47, 56, 65, 74], 艮: [6, 15, 24, 33, 42, 48, 57, 66, 75], 坎: [8, 17, 26, 35, 44, 50, 59, 68, 77], 乾: [4, 13, 22, 31, 40, 46, 55, 64, 73] };
  for (const [n, v] of Object.entries(e)) assert.deepStrictEqual(c.palaces[P(n)].smallAges.slice(0, 9), v, n);
});
check('강약 OXO 확인값 (2000-02-11 08:36, 2015-09-27 06:30, 1973-05-04 21:00)', () => {
  const ox = (y, m, d, h, mi, band, pal) => {
    const r = H.compute({ gender: 'M', calendar: 'solar', y, m, d, h, mi, today: { y: 2026, m: 12, d: 21 } });
    return H.tonggi(r, band, true).marks[P(pal)].map(v => v ? 'O' : 'X').join('');
  };
  assert.strictEqual(ox(2000, 2, 11, 8, 36, 'earth', '乾'), 'OXO');
  assert.strictEqual(ox(2000, 2, 11, 8, 36, 'earth', '巽'), 'OXX'); // 木월령에 水는 설기
  // 2015 중궁은 6·2 라 四·九 의 ②는 X (전에 받은 값 OOO 는 이 규칙으로 바뀜)
  for (const [band, pal, v] of [['earth', '坤', 'OXO'], ['heaven', '坤', 'OXO'], ['earth', '兌', 'OXO'], ['heaven', '兌', 'OXO'], ['earth', '離', 'XXO'], ['earth', '中', 'XXX'], ['heaven', '震', 'OXX'], ['earth', '震', 'XXX'], ['heaven', '中', 'XXO'], ['heaven', '離', 'OXX']])
    assert.strictEqual(ox(2015, 9, 27, 6, 30, band, pal), v, band + pal);
  // 1973: 사용자가 알려 준 값. ②는 중궁 두 숫자와 모두 비교 (사용자가 고른 규칙). 그래서 坎 천반 四는 XXO
  for (const [band, pal, v] of [['earth', '坎', 'XXX'], ['earth', '乾', 'XXX'], ['heaven', '震', 'OXX'], ['heaven', '艮', 'OXX'],
    ['earth', '巽', 'OXO'], ['heaven', '中', 'OXO'], ['earth', '艮', 'XXO'], ['heaven', '乾', 'XXO'], ['heaven', '坎', 'XXO'], ['earth', '中', 'XXX'], ['heaven', '巽', 'XXX']])
    assert.strictEqual(ox(1973, 5, 4, 21, 0, band, pal), v, '1973 ' + band + pal);
});
// 사용자가 준 월령 표와 사례
check('월령 (사례와 환절기 경계)', () => {
  const s = (y, m, d) => H.compute({ gender: 'M', calendar: 'solar', y, m, d, h: 12, mi: 0, today }).wolryeong;
  for (const [y, m, d, e] of [[2000, 2, 11, '木'], [2017, 3, 10, '木'], [1966, 6, 25, '火'], [2014, 9, 4, '金'], [1989, 10, 27, '土'],
    [2026, 2, 3, '土'], [2026, 2, 4, '木'], [2026, 4, 16, '木'], [2026, 4, 17, '土'], [2026, 5, 4, '土'], [2026, 5, 5, '火'],
    [2026, 7, 19, '火'], [2026, 7, 20, '土'], [2026, 8, 6, '土'], [2026, 8, 7, '金'], [2026, 10, 19, '金'], [2026, 10, 20, '土'],
    [2026, 11, 6, '土'], [2026, 11, 7, '水'], [2026, 1, 16, '水'], [2026, 1, 17, '土']])
    assert.strictEqual(s(y, m, d), e, [y, m, d].join('-'));
});
check('월령 득령은 旺·相뿐', () => {
  const win = { 木: '木火', 火: '火土', 土: '土金', 金: '金水', 水: '水木' };
  for (const k of Object.keys(win)) assert.strictEqual([...'木火土金水'].filter(e => '旺相'.includes(H.wangxiang(e, k))).sort().join(''), [...win[k]].sort().join(''), k);
});
// 1주차 수업자료 명반 네 장: 궁|歲 신살|日 신살|그 밖의 표시|십이운성
[
  [[2017, 3, 10, 14], '巽生歸庚沖辛天23||華|總空|胎養 離傷德辛輔乙直28|劫年|馬|六儀擊刑|胞 坤驚宜乙英己蛇21|馬|亡||死墓 震死體丙任庚地22||||生 兌休魂己芮丁陰26||年||病 艮開命戊蓬丙雀27|華|劫|日祿|浴帶 坎杜氣癸心戊陳20||||冠 乾景害丁柱癸合25||||旺衰 中|||天乙|'],
  [[1966, 6, 25, 4], '巽驚體癸柱乙天28|||六儀擊刑|胎養 離死氣丁心辛地23|亡|馬||胞 坤生害庚蓬己武21||華||死墓 震傷歸己芮戊直20|劫年|||生 兌開命壬任癸虎25||||病 艮休魂辛英壬蛇24|||空天乙|浴帶 坎景德乙輔庚陰22||年|空|冠 乾杜宜戊沖丁合26|馬華|劫||旺衰 中||亡|天馬|'],
  [[2014, 9, 4, 8], '巽杜害丙英辛蛇23|||天乙|死墓 離傷命癸芮丙直27||||病 坤驚體戊柱癸天25|||空|旺衰 震開宜辛輔壬陰24|馬年|馬年||胞 兌景氣己心戊地20|||空|冠 艮死德壬沖乙合28||||胎養 坎生魂乙任丁虎26|||天馬|生 乾休歸丁蓬己武21|亡華|亡華|日祿|浴帶 中|劫|劫||'],
  [[1989, 10, 27, 8], '巽死歸癸心丙蛇27||華|六儀擊刑|胎養 離景德己蓬庚直22|劫年|馬||胞 坤休宜辛任戊天20|馬|亡||死墓 震生體壬柱乙陰28||||生 兌驚魂乙沖壬地24||年||病 艮開命戊芮辛合23|華|劫|空|浴帶 坎杜氣庚英己虎21|||空天馬|冠 乾傷害丙輔癸武25||||旺衰 中||||'],
  // 1993-09-17 인시: 사용자가 올린 전반 복음국 화면 (陰遁 白露 中元 三局)
  [[1993, 9, 17, 4], '巽杜魂乙輔乙武28|||總空|帶冠 離傷宜辛英辛虎23|馬年|馬年|六儀擊刑|旺 坤驚德己芮己合21|亡|亡|天馬六儀擊刑|衰病 震開命戊沖戊地20|||六儀擊刑|浴 兌景歸癸柱癸陰25|||日祿|死 艮死體壬任壬天24|華|華||生養 坎生害庚蓬庚直22||||胎 乾休氣丁心丁蛇26|劫|劫||墓胞 中|||天乙|'],
].forEach(([[y, m, d, h], chart]) => check('수업자료 명반 ' + y + ' 아홉 궁 글자', () => {
  const r = H.compute({ gender: 'F', calendar: 'solar', y, m, d, h, mi: 0, today: { y: 2025, m: 9, d: 1 }, juMethod: 'zhirun' });
  for (const want of chart.split(' ')) {
    const p = P(want[0]), c = r.palaces[p], s = r.signs[p];
    let yr = 0;
    for (let q = 2020; q <= 2028; q++) if (H.smallLuckPalace(q - y + 1, r.smallLuck) === p) yr = q - 2000;
    const main = p === 5 ? '' : c.hongDoor + H.TAIYI_SHORT[c.taiyi] + c.heavenStem + c.star + c.earthStem + (c.god === '直符' ? '直' : c.god.slice(-1)) + yr;
    assert.strictEqual([want[0] + main, s.year, s.day, s.extra.join('') + (s.gyeokhyeong ? '六儀擊刑' : ''), s.stages].join('|'), want);
  }
}));
// 다른 프로그램 화면의 신살 (1975 여, 2000 남): 歲·日 신살과 日祿·天馬 위치
check('신살 1975·2000 화면', () => {
  const at = (r, k) => Object.fromEntries(Object.keys(r.signs).filter(p => r.signs[p][k]).map(p => [p, r.signs[p][k]]));
  assert.deepStrictEqual([at(a, 'year'), at(a, 'day')], [{ 1: '年', 2: '華', 3: '馬', 4: '亡', 5: '劫' }, { 4: '劫', 5: '亡', 7: '馬', 8: '華', 9: '年' }]);
  assert.deepStrictEqual([at(c, 'year'), at(c, 'day')], [{ 4: '華', 6: '馬', 7: '年', 9: '亡' }, { 1: '年', 2: '劫華', 6: '亡' }]);
  const has = (r, x) => Object.keys(r.signs).filter(p => r.signs[p].extra.includes(x)).join('');
  assert.deepStrictEqual([has(a, '日祿'), has(a, '天馬'), has(c, '日祿'), has(c, '天馬')], ['8', '4', '5', '5']);
});
check('십이운성·六儀擊刑 1973 화면', () => {
  const e = { 巽: '旺衰', 離: '冠', 坤: '浴帶', 震: '病', 兌: '生', 艮: '死墓', 坎: '胞', 乾: '胎養' };
  for (const [n, v] of Object.entries(e)) { assert.strictEqual(b.signs[P(n)].stages, v, n); assert.strictEqual(b.signs[P(n)].gyeokhyeong, n === '艮', n); }
});
check('십이운성 世 五·十: 五 寅 순행, 十 酉 역행', () => {
  const seen = {};
  for (let d = 1; d <= 60 && !(seen[5] && seen[10]); d++) {
    const r = H.compute({ gender: 'F', calendar: 'solar', y: 2015, m: 1 + Math.floor(d / 28), d: 1 + d % 28, h: 12, mi: 0, today });
    if (r.shiNum !== 5 && r.shiNum !== 10) continue;
    seen[r.shiNum] = true;
    const st = n => r.signs[P(n)].stages;
    assert.deepStrictEqual([st('艮'), st('兌'), st('離')], r.shiNum === 5 ? ['生養', '死', '旺'] : ['死墓', '生', '冠'], '世 ' + r.shiNum);
  }
  assert.ok(seen[5] && seen[10]);
});
check('천을귀인 대조표·복성·천덕·년주 공망·鬼假', () => {
  const mk = (y, m, d, h) => H.compute({ gender: 'F', calendar: 'solar', y, m, d, h, mi: 0, today });
  const at = (r, x) => Object.keys(r.signs).filter(p => r.signs[p].gwiin.includes(x)).join('');
  // 1973-05-04 술시: 癸丑년 丙辰월 庚子일. 일간 庚 → 丑·未, 연간 癸 → 卯·巳, 복성 午, 천덕 壬(중궁 기의), 년주 공망 寅卯
  const r = mk(1973, 5, 4, 21);
  assert.deepStrictEqual([r.pillars.year, r.pillars.month, r.pillars.day], ['癸丑', '丙辰', '庚子']);
  assert.deepStrictEqual(['日乙', '歲乙', '福星', '天德', '歲空'].map(x => at(r, x)), ['28', '34', '9', '5', '38']);
  const day = H.cheoneulList(r)[0].places;
  assert.deepStrictEqual(day.map(x => [x.zhi, x.palace, x.weak.join(''), x.strong.join('')]), [['丑', 8, '', ''], ['未', 2, '', '父']]);
  const gui = q => Object.keys(q.signs).filter(p => q.signs[p].guiga).join('');
  assert.deepStrictEqual([mk(2017, 3, 10, 14), mk(1966, 6, 25, 4), mk(2014, 9, 4, 8), mk(1989, 10, 27, 8)].map(gui), ['', '9', '', '']);
});
check('伏吟과 1993-09-17 국 (陰遁 白露 中元 三局)', () => {
  const mk = (y, m, d, h, mi) => H.compute({ gender: 'M', calendar: 'solar', y, m, d, h, mi, today });
  const fu = (r, k) => Object.keys(r.signs).filter(p => r.signs[p].fuyin[k]).join('');
  const r = mk(1993, 9, 17, 4, 0);
  assert.deepStrictEqual([r.ju.yang, r.ju.term, r.ju.yuan, r.ju.num, r.fuyinAll, fu(r, 'stem'), fu(r, 'num')], [false, '白露', '中元', 3, true, '12346789', '']);
  const s = mk(2000, 2, 11, 8, 36), t = mk(1973, 5, 4, 21, 0);
  assert.deepStrictEqual([s.fuyinAll, fu(s, 'num'), t.fuyinAll, fu(t, 'stem'), fu(t, 'num')], [true, '49', false, '', '27']);
});
check('대운·소운 통기도 (1973-05-04 21:00)', () => {
  const at = (age, which) => {
    const d = H.luckTonggi(b, age, which || 'both');
    return [d.band, d.incoming.map(i => i.label + H.PALACE[i.from] + i.num + i.sector + d.marks[i.palace].map(v => v ? 'O' : 'X').join('') + '/' + d.struck[i.sector].map(o => o.num).join(',')).join(' ')];
  };
  const soun = age => H.smallLuckPalace(age, b.smallLuck);
  for (const age of [1, 20, 41, 45, 46, 54, 75, 90]) {
    const d = H.luckTonggi(b, age, 'both'), band = age <= 45 ? 'earth' : 'heaven';
    assert.strictEqual(d.band, band);
    assert.strictEqual(d.incoming[0].from, H.palaceLuckAt(b, age).palace);
    assert.strictEqual(d.incoming[d.incoming.length - 1].from, soun(age));
    for (const i of d.incoming) {
      assert.strictEqual(i.num, b.palaces[i.from][i.label === '小運' ? 'earth' : band]);
      assert.ok(d.sectors[i.sector].includes(i));
      if (i.sector === '世') { // 世 칸은 원래 수를 지우지 않고 더함
        assert.deepStrictEqual(d.struck['世'], []);
        assert.strictEqual(d.sectors['世'].length, H.tonggi(b, band, false, true).sectors['世'].length + d.incoming.filter(x => x.sector === '世').length);
        continue;
      }
      // 들어온 칸의 원래 수는 모두 선을 긋고, 我(내 지반수)만 남음
      assert.ok(d.sectors[i.sector].every(o => o.luck || o.self));
      const natal = H.tonggi(b, band, false, true).sectors[i.sector].filter(o => !o.self).map(o => o.num);
      assert.deepStrictEqual(d.struck[i.sector].map(o => o.num), natal);
    }
  }
  assert.deepStrictEqual(at(41, 'daeun'), ['earth', '大運離10孫OXO/5']);
  assert.deepStrictEqual(at(55, 'soun'), ['heaven', '小運艮9財XXO/4,9']); // 사용자 확인: 55세 소운은 8 간궁 지반 九
  assert.deepStrictEqual(at(54, 'daeun'), ['heaven', '大運離6官XXX/1']);
});
check('음력에 없는 날짜는 계산하지 않음', () => {
  const lunar = (y, m, d, leapMonth) => H.compute({ gender: 'F', calendar: 'lunar', leapMonth, y, m, d, h: 9, mi: 0, today, juMethod: 'zhirun' }).solar;
  assert.deepStrictEqual([lunar(1990, 2, 30).m, lunar(1990, 2, 30).d], [3, 26]);
  assert.throws(() => lunar(1989, 2, 30), /음력에 없는/);
  assert.throws(() => lunar(1990, 2, 1, true), /음력에 없는/); // 1990년 윤달은 5월
  assert.deepStrictEqual([lunar(1990, 5, 1, true).m, lunar(1990, 5, 1, true).d], [6, 23]);
});
check('언어: 네 언어의 줄과 {0} 자리가 모두 있음', () => {
  const I = require('../js/i18n.js'), holes = s => (s.match(/\{\d\}/g) || []).sort().join();
  for (const r of I.ROWS) {
    assert.ok(r.length === 4 && r.every(Boolean), r[0]);
    for (const s of r) assert.strictEqual(holes(s), holes(r[0]), r[0]);
    for (const s of r.slice(1)) assert.ok(!/[가-힣]/.test(s), s);
  }
  assert.strictEqual(new Set(I.ROWS.map(r => r[0])).size, I.ROWS.length);
  for (const n of H.RULE_NOTES) assert.ok(I.has(n.text), n.text);
  // 코드와 index.html 에서 쓰는 한국어가 모두 표에 있음
  const fs = require('fs'), path = require('path'), src = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  for (const f of ['js/app.js', 'js/tonggi.js']) {
    for (const m of src(f).replace(/^\s*\/\/.*$|\/\*[^]*?\*\/|\/\/ .*$/gm, '').matchAll(/'([^'\n]*[가-힣][^'\n]*)'/g)) assert.ok(I.has(m[1]), f + ': ' + m[1]);
  }
  const body = src('index.html').split('<body>')[1].replace(/<div class="seg lang-seg"[^]*?<\/div>/, '');
  for (const m of body.matchAll(/>([^<]*[가-힣][^<]*)</g)) { const k = m[1].trim().replace(/\s+/g, ' '); assert.ok(I.has(k), k); }
});
console.log(fails ? `\n${fails}개 실패` : '\n모두 통과');
process.exit(fails ? 1 : 0);
