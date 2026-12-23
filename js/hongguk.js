/*
 * 홍국기문(洪局奇門) 명반 계산 엔진
 *
 * 브라우저에서는 js/vendor/lunar.js, js/vendor/korean-lunar-calendar.min.js 를 먼저 불러오고,
 * Node 에서는 require 로 같은 라이브러리를 씁니다 (테스트용).
 *
 * 규칙 출처: 사용자가 기준으로 준 두 화면(기본.png, Screenshot_20261218_151039_F.jpg)에서
 * 역산해 두 화면 모두와 일치하는 것을 확인한 규칙만 "확인됨"으로 둡니다.
 * 아직 확인되지 않은 규칙은 RULE_NOTES 에 "확인 필요"로 적어 두었습니다.
 */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    var L = require('lunar-javascript');
    var K = require('korean-lunar-calendar');
    module.exports = factory(L.Solar, L.Lunar, K.default || K);
  } else {
    root.Hongguk = factory(root.Solar, root.Lunar, root.KoreanLunarCalendar);
  }
})(this, function (Solar, Lunar, KoreanLunarCalendar) {
  'use strict';

  // ---------------------------------------------------------------- 기본 표
  var GAN = '甲乙丙丁戊己庚辛壬癸';
  var ZHI = '子丑寅卯辰巳午未申酉戌亥';
  var HANNUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  var ZHI_KO = '자축인묘진사오미신유술해';
  var GAN_KO = '갑을병정무기경신임계';

  // 낙서 구궁: 번호 -> 궁 이름
  var PALACE = { 1: '坎', 2: '坤', 3: '震', 4: '巽', 5: '中', 6: '乾', 7: '兌', 8: '艮', 9: '離' };
  // 화면 배치 (위에서 아래, 왼쪽에서 오른쪽)
  var GRID = [[4, 9, 2], [3, 5, 7], [8, 1, 6]];
  // 시계 방향 8궁 고리 (坎 艮 震 巽 離 坤 兌 乾)
  var RING = [1, 8, 3, 4, 9, 2, 7, 6];
  // 지지 -> 궁
  var ZHI_PALACE = { '子': 1, '丑': 8, '寅': 8, '卯': 3, '辰': 4, '巳': 4, '午': 9, '未': 2, '申': 2, '酉': 7, '戌': 6, '亥': 6 };
  // 괘상 (아래효, 가운데효, 윗효) 1=양효
  var TRIGRAM = { 2: [0, 0, 0], 8: [0, 0, 1], 1: [0, 1, 0], 4: [0, 1, 1], 3: [1, 0, 0], 9: [1, 0, 1], 7: [1, 1, 0], 6: [1, 1, 1] };

  // 오행: 홍국수(하도수) 1·6 水, 2·7 火, 3·8 木, 4·9 金, 5·10 土
  var ELEM = ['水', '火', '木', '金', '土'];
  function elemOf(n) { return ELEM[(n - 1) % 5]; }
  function elemIdx(n) { return (n - 1) % 5; }
  function isYang(n) { return n % 2 === 1; }
  // 상생 순서: 水→木→火→土→金→水
  var GEN_ORDER = ['水', '木', '火', '土', '金'];
  function genIdx(e) { return GEN_ORDER.indexOf(e); }
  function generates(a, b) { return (genIdx(a) + 1) % 5 === genIdx(b); }
  function controls(a, b) { return (genIdx(a) + 2) % 5 === genIdx(b); }

  function mod10(v) { return ((v - 1) % 10 + 10) % 10 + 1; }
  function mod9(v) { var r = v % 9; return r === 0 ? 9 : r; }
  function ganNum(g) { return GAN.indexOf(g) + 1; }
  function zhiNum(z) { return ZHI.indexOf(z) + 1; }

  // ---------------------------------------------------------------- 육친
  // 세(世)의 지반수를 기준으로 다른 수와의 관계
  function liuqin(self, other) {
    var a = elemOf(self), b = elemOf(other);
    if (a === b) return '兄';
    if (generates(a, b)) return '孫';
    if (controls(a, b)) return '財';
    if (controls(b, a)) return isYang(self) !== isYang(other) ? '官' : '鬼';
    return '父';
  }
  // 통기도에서 쓰는 다섯 칸 (鬼는 官 칸에 들어감)
  function liuqinSector(self, other) {
    var l = liuqin(self, other);
    return l === '鬼' ? '官' : (l === '兄' ? '世' : l);
  }

  // 두 수 사이의 생극 관계 (a 가 b 에게)
  // 진생: 양이 음을 생하거나 음이 양을 생 / 가생: 같은 음양끼리 생
  // 진극: 같은 음양끼리 극 / 가극: 양이 음을, 음이 양을 극
  function relation(a, b) {
    var ea = elemOf(a), eb = elemOf(b);
    var same = isYang(a) === isYang(b);
    if (generates(ea, eb)) return same ? '假生' : '眞生';
    if (controls(ea, eb)) return same ? '眞剋' : '假剋';
    return null;
  }

  // ---------------------------------------------------------------- 시간 처리
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function addMinutes(dt, min) {
    var d = new Date(Date.UTC(dt.y, dt.m - 1, dt.d, dt.h, dt.mi) + min * 60000);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes() };
  }
  function dayNumber(y, m, d) { return Math.floor(Date.UTC(y, m - 1, d) / 86400000); }
  function ymdOfDayNumber(n) {
    var d = new Date(n * 86400000);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
  }
  // 1954-03-21 ~ 1961-08-09 한국 표준시는 UTC+8:30
  function koreaOffset(y, m, d) {
    var n = dayNumber(y, m, d);
    if (n >= dayNumber(1954, 3, 21) && n < dayNumber(1961, 8, 10)) return 510;
    return 540;
  }
  // 날짜의 60갑자 번호 (甲子 = 0). 1949-10-01 이 甲子일
  function dayCycle(y, m, d) {
    return ((dayNumber(y, m, d) - dayNumber(1949, 10, 1)) % 60 + 60) % 60;
  }
  function cycleName(i) { return GAN[i % 10] + ZHI[i % 12]; }
  function cycleIndex(gz) {
    var g = GAN.indexOf(gz[0]), z = ZHI.indexOf(gz[1]);
    for (var i = 0; i < 60; i++) if (i % 10 === g && i % 12 === z) return i;
    return -1;
  }

  // ---------------------------------------------------------------- 절기
  var JQ_NAMES = ['冬至', '小寒', '大寒', '立春', '雨水', '驚蟄', '春分', '清明', '穀雨', '立夏', '小滿', '芒種',
    '夏至', '小暑', '大暑', '立秋', '處暑', '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪'];
  var JQ_ALIAS = {
    DONG_ZHI: '冬至', XIAO_HAN: '小寒', DA_HAN: '大寒', LI_CHUN: '立春', YU_SHUI: '雨水', JING_ZHE: '驚蟄', DA_XUE: '大雪',
    '惊蛰': '驚蟄', '谷雨': '穀雨', '小满': '小滿', '芒种': '芒種', '处暑': '處暑'
  };
  // 절기별 상·중·하원 국수
  var JU_TABLE = {
    '冬至': [1, 7, 4], '小寒': [2, 8, 5], '大寒': [3, 9, 6], '立春': [8, 5, 2], '雨水': [9, 6, 3], '驚蟄': [1, 7, 4],
    '春分': [3, 9, 6], '清明': [4, 1, 7], '穀雨': [5, 2, 8], '立夏': [4, 1, 7], '小滿': [5, 2, 8], '芒種': [6, 3, 9],
    '夏至': [9, 3, 6], '小暑': [8, 2, 5], '大暑': [7, 1, 4], '立秋': [2, 5, 8], '處暑': [1, 4, 7], '白露': [9, 3, 6],
    '秋分': [7, 1, 4], '寒露': [6, 9, 3], '霜降': [5, 8, 2], '立冬': [6, 9, 3], '小雪': [5, 8, 2], '大雪': [4, 7, 1]
  };
  function isYangDun(term) { var i = JQ_NAMES.indexOf(term); return i < 12; }

  var jqCache = {};
  // 해당 연도 전후의 절기 목록 (한국 시간, 시각 오름차순)
  function solarTerms(fromYear, toYear) {
    var key = fromYear + '-' + toYear;
    if (jqCache[key]) return jqCache[key];
    var seen = {}, list = [];
    for (var y = fromYear; y <= toYear; y++) {
      var t = Lunar.fromYmd(y, 6, 1).getJieQiTable();
      for (var k in t) {
        var name = JQ_ALIAS[k] || k;
        if (JQ_NAMES.indexOf(name) < 0) continue;
        var s = t[k];
        // lunar-javascript 는 베이징 시간(UTC+8) 기준
        var ms = Date.UTC(s.getYear(), s.getMonth() - 1, s.getDay(), s.getHour(), s.getMinute(), s.getSecond()) - 8 * 3600000;
        var id = name + Math.round(ms / 86400000);
        if (seen[id]) continue;
        seen[id] = true;
        var kst = new Date(ms + 9 * 3600000);
        list.push({ name: name, utc: ms, dayNo: dayNumber(kst.getUTCFullYear(), kst.getUTCMonth() + 1, kst.getUTCDate()) });
      }
    }
    list.sort(function (a, b) { return a.utc - b.utc; });
    jqCache[key] = list;
    return list;
  }

  // 원(元): 부두(甲·己일)의 지지가 子午卯酉 상원, 寅申巳亥 중원, 辰戌丑未 하원
  function yuanOfDay(cyc) {
    var head = cyc - (cyc % 5); // 가장 가까운 甲 또는 己 일
    var z = ZHI[head % 12];
    if ('子午卯酉'.indexOf(z) >= 0) return 0;
    if ('寅申巳亥'.indexOf(z) >= 0) return 1;
    return 2;
  }

  // 置閏法(초신접기): 상원 부두일마다 15일 단위로 절기를 배정하고,
  // 芒種·大雪 에서 초신이 9일 이상이면 같은 절기를 한 번 더(윤국) 씁니다.
  function juZhirun(dayNo, year) {
    var terms = solarTerms(year - 9, year + 1);
    // 시작점: 9년 전 근처의 상원 부두일
    var start = terms[0].dayNo + 20;
    var c0 = ((start - dayNumber(1949, 10, 1)) % 60 + 60) % 60;
    start += (15 - (c0 % 15)) % 15; // 甲子·己卯·甲午·己酉 일로 맞춤
    // 시작 블록 절기: 시작일과 가장 가까운 절기
    var ti = 0, best = 1e9;
    for (var i = 0; i < terms.length; i++) {
      var dd = Math.abs(terms[i].dayNo - start);
      if (dd < best) { best = dd; ti = i; }
    }
    var U = start, leapNext = false, isLeap = false;
    while (U + 15 <= dayNo) {
      var cur = terms[ti];
      var chao = cur.dayNo - U; // 초신 일수 (+ 이면 부두가 절기보다 앞섬)
      if (!isLeap && (cur.name === '芒種' || cur.name === '大雪') && chao >= 9) {
        leapNext = true;
      }
      U += 15;
      if (leapNext) { leapNext = false; isLeap = true; }
      else { ti++; isLeap = false; }
    }
    return { term: terms[ti].name, leap: isLeap, chaoshen: terms[ti].dayNo - U };
  }

  // 拆補法: 그 시각의 절기 + 부두의 원
  function juChaibu(utcMs, year) {
    var terms = solarTerms(year - 1, year + 1), name = null;
    for (var i = 0; i < terms.length; i++) if (terms[i].utc <= utcMs) name = terms[i].name;
    return { term: name, leap: false };
  }

  // ---------------------------------------------------------------- 연국 기문 (기의, 구성, 팔신, 시가팔문)
  var QIYI = '戊己庚辛壬癸丁丙乙';
  var STAR_BASE = { 1: '蓬', 2: '芮', 3: '沖', 4: '輔', 5: '禽', 6: '心', 7: '柱', 8: '任', 9: '英' };
  var DOOR_BASE = { 1: '休', 8: '生', 3: '傷', 4: '杜', 9: '景', 2: '死', 7: '驚', 6: '開' };
  var DOOR_ORDER = '休生傷杜景死驚開';
  var XUN_STEM = ['戊', '己', '庚', '辛', '壬', '癸']; // 甲子戊 甲戌己 甲申庚 甲午辛 甲辰壬 甲寅癸

  function stepLoShu(p, n, forward) {
    var v = p - 1 + (forward ? n : -n);
    return ((v % 9) + 9) % 9 + 1;
  }
  function ringIdx(p) { return RING.indexOf(p === 5 ? 2 : p); }

  function yanju(juNum, yang, hourGz) {
    var earth = {};
    for (var i = 0; i < 9; i++) earth[stepLoShu(juNum, i, yang)] = QIYI[i];
    var hc = cycleIndex(hourGz);
    var xun = Math.floor(hc / 10);
    var leadStem = XUN_STEM[xun];
    var hourStem = hourGz[0] === '甲' ? leadStem : hourGz[0];
    var p0 = 0, p1 = 0;
    for (var p = 1; p <= 9; p++) {
      if (earth[p] === leadStem) p0 = p;
      if (earth[p] === hourStem) p1 = p;
    }
    var shift = ringIdx(p1) - ringIdx(p0);
    var heaven = {}, star = {};
    RING.forEach(function (q, qi) {
      var src = RING[((qi - shift) % 8 + 8) % 8];
      heaven[q] = earth[src];
      star[q] = STAR_BASE[src];
    });
    // 팔신
    var godsYang = ['直符', '騰蛇', '太陰', '六合', '勾陳', '朱雀', '九地', '九天'];
    var godsYin = ['直符', '騰蛇', '太陰', '六合', '白虎', '玄武', '九地', '九天'];
    var gods = {}, start = ringIdx(p1);
    for (var k = 0; k < 8; k++) {
      var q2 = RING[((start + (yang ? k : -k)) % 8 + 8) % 8];
      gods[q2] = (yang ? godsYang : godsYin)[k];
    }
    // 시가 팔문: 직사문이 시간 수만큼 이동
    var leadDoorPalace = p0 === 5 ? 2 : p0;
    var dutyDoor = DOOR_BASE[leadDoorPalace];
    var steps = hc - xun * 10;
    var dp = stepLoShu(p0, steps, yang);
    if (dp === 5) dp = 2;
    var doors = {}, ds = ringIdx(dp), di = DOOR_ORDER.indexOf(dutyDoor);
    for (var j = 0; j < 8; j++) doors[RING[(ds + j) % 8]] = DOOR_ORDER[(di + j) % 8];
    return {
      earth: earth, heaven: heaven, star: star, gods: gods, doors: doors,
      leadStem: leadStem, dutyStar: STAR_BASE[p0], dutyDoor: dutyDoor
    };
  }

  // ---------------------------------------------------------------- 생기·천의… (변효법)
  var TAIYI = ['生氣', '天宜', '絶體', '遊魂', '禍害', '福德', '絶命', '歸魂'];
  var TAIYI_SHORT = { '生氣': '氣', '天宜': '宜', '絶體': '體', '遊魂': '魂', '禍害': '害', '福德': '德', '絶命': '命', '歸魂': '歸' };
  function taiyi(basePalace) {
    var b = TRIGRAM[basePalace].slice(), out = {};
    var flips = [2, 1, 0, 1, 2, 1, 0, 1]; // 上 中 下 中 上 中 下 中
    for (var i = 0; i < 8; i++) {
      b[flips[i]] ^= 1;
      for (var p in TRIGRAM) {
        var t = TRIGRAM[p];
        if (t[0] === b[0] && t[1] === b[1] && t[2] === b[2]) out[p] = TAIYI[i];
      }
    }
    return out;
  }

  // ---------------------------------------------------------------- 홍국 팔문 · 태을구성 (일진 기준)
  // 홍국 팔문: 甲子일 艮궁에서 시작해 사흘에 한 궁씩 옮긴 자리에 生門을 놓고,
  // 같은 길(艮兌巽離坎乾震坤)을 따라 生傷杜景死驚開休 를 붙임. 양둔 순행, 음둔 역행.
  var HONG_DOOR_PATH = [8, 7, 4, 9, 1, 6, 3, 2];
  var HONG_DOORS = '生傷杜景死驚開休';
  function hongDoors(dayCyc, yang) {
    var dir = yang ? 1 : -1, first = Math.floor(dayCyc / 3), out = {};
    for (var i = 0; i < 8; i++) {
      out[HONG_DOOR_PATH[(((first + i) * dir) % 8 + 8) % 8]] = HONG_DOORS[i];
    }
    return out;
  }
  // 태을구성: 太乙이 甲子일에 양둔은 艮, 음둔은 坤에서 시작해 하루에 한 궁씩 낙서 순행/역행.
  // 나머지 별도 같은 방향으로 이어 붙임 (중궁 포함 아홉 궁).
  var TAIEUL_STARS = ['太乙', '攝提', '軒轅', '招搖', '天符', '靑龍', '咸池', '太陰', '天乙'];
  function taieulStars(dayCyc, yang) {
    var out = {};
    TAIEUL_STARS.forEach(function (s, i) { out[stepLoShu(yang ? 8 : 2, dayCyc + i, yang)] = s; });
    return out;
  }

  // ---------------------------------------------------------------- 홍국 대운 / 소운
  // 대운(궁별): 世궁에서 시작. 1~45세는 지반수 만큼 낙서 순행, 46~90세는 천반수 만큼 낙서 역행.
  // 수가 10 인 궁은 빠진 수(9궁에 없는 수)로 계산해서 합이 45 가 되게 함.
  function palaceLuck(nums, centerVirtualMissing, shi, forward, startAge) {
    var order = [];
    for (var i = 0; i < 9; i++) order.push(stepLoShu(shi, i, forward));
    var age = startAge, out = [];
    order.forEach(function (p) {
      var n = nums[p];
      var years = n === 10 ? centerVirtualMissing : n;
      out.push({ palace: p, from: age, to: age + years - 1, years: years, num: n });
      age += years;
    });
    return out;
  }
  function missingNumber(nums) {
    var has = {};
    for (var p = 1; p <= 9; p++) has[nums[p]] = true;
    for (var n = 1; n <= 9; n++) if (!has[n]) return n;
    return 0;
  }

  // 소운(나이별 궁): 그 나이가 되는 해의 간지로 정함.
  // 국수 궁이 甲子년 자리이고, 거기서 60갑자 순서대로 양둔 순행·음둔 역행으로 한 해에 한 궁씩 감.
  // 60년이 지나 다시 甲子년이 되면 국수 궁으로 돌아옴 (그래서 그 해에 세 궁을 건너뜀).
  function smallLuckOrder(juNum, yang, birthYear) {
    return { start: juNum, yang: yang, birthYear: birthYear };
  }
  function smallLuckPalace(age, sl) {
    var cyc = ((sl.birthYear + age - 1 - 1984) % 60 + 60) % 60; // 1984 = 甲子년
    return stepLoShu(sl.start, cyc, sl.yang);
  }

  // ---------------------------------------------------------------- 월령 강약
  // 월령 (사용자가 준 월령표): 立春 木, 立夏 火, 立秋 金, 立冬 水 월령이고,
  // 다음 四立 전 18일은 土 월령 (환절기: 4/17~5/4, 7/20~8/6, 10/20~11/6, 1/17~2/3 무렵)
  var LI_ELEM = { '立春': '木', '立夏': '火', '立秋': '金', '立冬': '水' };
  function wolryeong(dayNo, year) {
    var cur = null, next = null;
    solarTerms(year - 1, year + 1).forEach(function (t) {
      if (!LI_ELEM[t.name]) return;
      if (t.dayNo <= dayNo) cur = t;
      else if (!next) next = t;
    });
    return next.dayNo - dayNo <= 18 ? '土' : LI_ELEM[cur.name];
  }
  // 월령 오행 s 에 대한 旺相休囚死
  function wangxiang(elem, s) {
    if (elem === s) return '旺';
    if (generates(s, elem)) return '相';
    if (generates(elem, s)) return '休';
    if (controls(elem, s)) return '囚';
    return '死';
  }

  // ---------------------------------------------------------------- 대운수 (사주 대운)
  function daeunSu(utcMs, forward, year) {
    var terms = solarTerms(year - 1, year + 1);
    // 12절(節)만: 小寒 立春 驚蟄 清明 立夏 芒種 小暑 立秋 白露 寒露 立冬 大雪
    var JIE = ['小寒', '立春', '驚蟄', '清明', '立夏', '芒種', '小暑', '立秋', '白露', '寒露', '立冬', '大雪'];
    var prev = null, next = null;
    for (var i = 0; i < terms.length; i++) {
      if (JIE.indexOf(terms[i].name) < 0) continue;
      if (terms[i].utc <= utcMs) prev = terms[i];
      else if (!next) next = terms[i];
    }
    var diffDays = forward ? (next.utc - utcMs) / 86400000 : (utcMs - prev.utc) / 86400000;
    var su = Math.round(diffDays / 3);
    if (su < 1) su = 1;
    return { su: su, days: diffDays, jie: forward ? next.name : prev.name };
  }

  // ---------------------------------------------------------------- 메인 계산
  /*
   * input = {
   *   name, gender: 'M'|'F',
   *   calendar: 'solar'|'lunar', leapMonth: bool,
   *   y, m, d, h, mi,
   *   solarTimeCorrection: bool (동경 127.5° 기준 -30분, 기본 true),
   *   dst: bool (서머타임 -1시간),
   *   juMethod: 'zhirun'|'chaibu',
   *   today: {y,m,d}
   * }
   */
  function compute(input) {
    var y = input.y, m = input.m, d = input.d;
    var lunarDate;
    var klc = new KoreanLunarCalendar();
    if (input.calendar === 'lunar') {
      // 없는 날짜(29일까지인 달의 30일, 윤달이 아닌 달의 윤달)면 라이브러리가 오늘 날짜를 그대로 두므로 여기서 멈춤
      if (!klc.setLunarDate(y, m, d, !!input.leapMonth)) throw new Error('음력에 없는 날짜입니다');
      var sol = klc.getSolarCalendar();
      lunarDate = { year: y, month: m, day: d, intercalation: !!input.leapMonth };
      y = sol.year; m = sol.month; d = sol.day;
    } else {
      klc.setSolarDate(y, m, d);
      lunarDate = klc.getLunarCalendar();
    }
    var civil = { y: y, m: m, d: d, h: input.h, mi: input.mi };
    var tz = koreaOffset(y, m, d) + (input.dst ? 60 : 0);
    var utc = addMinutes(civil, -tz);
    var utcMs = Date.UTC(utc.y, utc.m - 1, utc.d, utc.h, utc.mi);
    var beijing = addMinutes(utc, 480);
    var local = input.solarTimeCorrection === false ? addMinutes(utc, tz - (input.dst ? 60 : 0)) : addMinutes(utc, 510);

    // 연주·월주 (절기 기준)
    var ec = Solar.fromYmdHms(beijing.y, beijing.m, beijing.d, beijing.h, beijing.mi, 0).getLunar().getEightChar();
    var yearGz = ec.getYear(), monthGz = ec.getMonth();
    // 일주·시주 (보정된 지방시 기준, 23시부터 다음날)
    var dayDate = { y: local.y, m: local.m, d: local.d };
    if (local.h >= 23) dayDate = ymdOfDayNumber(dayNumber(local.y, local.m, local.d) + 1);
    var dc = dayCycle(dayDate.y, dayDate.m, dayDate.d);
    var dayGz = cycleName(dc);
    var hz = Math.floor(((local.h * 60 + local.mi) + 60) / 120) % 12;
    var hg = ((dc % 10) % 5 * 2 + hz) % 10;
    var hourGz = GAN[hg] + ZHI[hz];
    var pillars = { year: yearGz, month: monthGz, day: dayGz, hour: hourGz };

    // 홍국수
    var stems = [yearGz[0], monthGz[0], dayGz[0], hourGz[0]];
    var branches = [yearGz[1], monthGz[1], dayGz[1], hourGz[1]];
    var stemNums = stems.map(ganNum), branchNums = branches.map(zhiNum);
    var stemSum = stemNums.reduce(function (a, b) { return a + b; }, 0);
    var branchSum = branchNums.reduce(function (a, b) { return a + b; }, 0);
    var hc = mod9(stemSum), ec2 = mod9(branchSum);
    var heaven = { 5: hc }, earth = { 5: ec2 };
    [9, 8, 7, 6, 0, 4, 3, 2, 1].forEach(function (p, i) { if (p) heaven[p] = mod10(hc + i + 1); });
    [1, 2, 3, 4, 0, 6, 7, 8, 9].forEach(function (p, i) { if (p) earth[p] = mod10(ec2 + i + 1); });

    // 世궁 = 일지가 있는 궁
    var shi = ZHI_PALACE[dayGz[1]];
    var shiNum = earth[shi];

    // 국 (局)
    var dayNo = dayNumber(dayDate.y, dayDate.m, dayDate.d);
    var juInfo = input.juMethod === 'chaibu' ? juChaibu(utcMs, y) : juZhirun(dayNo, y);
    var yuan = yuanOfDay(dc);
    var yang = isYangDun(juInfo.term);
    var juNum = JU_TABLE[juInfo.term][yuan];
    var yj = yanju(juNum, yang, hourGz);

    var hd = hongDoors(dc, yang), ts = taieulStars(dc, yang);

    // 생기 (중궁 지반수의 낙서궁 괘에서 변효)
    var taiyiBase = ec2 === 5 ? 4 : ec2; // 5 는 巽으로 봄 (확인 필요)
    var ty = taiyi(taiyiBase);

    // 궁별 대운
    var missE = missingNumber(earth), missH = missingNumber(heaven);
    var luckEarth = palaceLuck(earth, missE, shi, true, 1);
    var luckHeaven = palaceLuck(heaven, missH, shi, false, 46);
    var sl = smallLuckOrder(juNum, yang, y);

    // 나이
    var today = input.today;
    var koreanAge = today.y - y + 1;
    var months = (today.y - y) * 12 + (today.m - m) - (today.d < d ? 1 : 0);

    // 사주 대운
    var yearYang = GAN.indexOf(yearGz[0]) % 2 === 0;
    var forward = (yearYang && input.gender === 'M') || (!yearYang && input.gender === 'F');
    var du = daeunSu(utcMs, forward, y);
    var mc = cycleIndex(monthGz), daeun = [];
    for (var k = 1; k <= 10; k++) {
      daeun.push({ age: du.su + (k - 1) * 10, gz: cycleName(((mc + (forward ? k : -k)) % 60 + 60) % 60) });
    }

    // 궁 정보 모으기
    var palaces = {};
    for (var p = 1; p <= 9; p++) {
      palaces[p] = {
        no: p, name: PALACE[p],
        heaven: heaven[p], earth: earth[p],
        liuqinHeaven: liuqin(shiNum, heaven[p]),
        liuqinEarth: p === shi ? '世' : liuqin(shiNum, earth[p]),
        heavenStem: p === 5 ? '' : yj.heaven[p], earthStem: yj.earth[p],
        star: p === 5 ? '' : yj.star[p], god: p === 5 ? '' : yj.gods[p], door: p === 5 ? '' : yj.doors[p],
        hongDoor: p === 5 ? '' : hd[p], taieul: ts[p],
        taiyi: p === 5 ? '' : ty[p],
        luckEarth: luckEarth.filter(function (l) { return l.palace === p; })[0],
        luckHeaven: luckHeaven.filter(function (l) { return l.palace === p; })[0],
        smallAges: [],
        markers: []
      };
    }
    for (var a = 1; a <= 90; a++) palaces[smallLuckPalace(a, sl)].smallAges.push(a);

    // 간지 표시: 천간은 지반 기의 위치, 지지는 지지 궁
    var labels = { year: '年', month: '月', day: '日', hour: '時' };
    ['year', 'month', 'day', 'hour'].forEach(function (key) {
      var gz = pillars[key];
      var st = gz[0] === '甲' ? XUN_STEM[Math.floor(cycleIndex(gz) / 10)] : gz[0];
      for (var p2 = 1; p2 <= 9; p2++) if (yj.earth[p2] === st) palaces[p2].markers.push({ kind: 'gan', label: labels[key] });
      palaces[ZHI_PALACE[gz[1]]].markers.push({ kind: 'zhi', label: labels[key] });
    });

    return {
      input: input,
      solar: { y: y, m: m, d: d, h: input.h, mi: input.mi },
      lunar: lunarDate,
      localTime: local,
      pillars: pillars,
      hongguk: { stemNums: stemNums, branchNums: branchNums, stemSum: stemSum, branchSum: branchSum, heavenCenter: hc, earthCenter: ec2 },
      palaces: palaces,
      shi: shi, shiNum: shiNum,
      ju: { term: juInfo.term, leap: juInfo.leap, yuan: ['上元', '中元', '下元'][yuan], yang: yang, num: juNum, method: input.juMethod === 'chaibu' ? '拆補' : '置閏' },
      yanju: { leadStem: yj.leadStem, dutyStar: yj.dutyStar, dutyDoor: yj.dutyDoor },
      luckEarth: luckEarth, luckHeaven: luckHeaven, smallLuck: sl,
      age: { korean: koreanAge, fullYears: Math.floor(months / 12), fullMonths: ((months % 12) + 12) % 12 },
      daeun: { su: du.su, forward: forward, list: daeun, days: du.days, jie: du.jie },
      monthZhi: monthGz[1],
      wolryeong: wolryeong(dayNumber(y, m, d), y),
      kongwang: kongwang(dayGz),
      geju: geju(hc, ec2),
      shinsal: shinsal(pillars)
    };
  }

  // 대운 선택용: 나이 -> 궁별 대운 항목
  function palaceLuckAt(result, age) {
    var list = age <= 45 ? result.luckEarth : result.luckHeaven;
    for (var i = 0; i < list.length; i++) if (age >= list[i].from && age <= list[i].to) return list[i];
    return null;
  }

  // ---------------------------------------------------------------- 통기도 데이터
  // band: 'earth' (지반, 1~45세) | 'heaven' (천반, 46~90세)
  var SECTORS = ['世', '孫', '財', '官', '父'];
  var NUM_GROUPS = [{ name: '三刑', nums: [2, 3, 9] }, { name: '三殺', nums: [5, 7, 9] }];
  // 궁의 오행: 네 모퉁이 궁은 寅·巳·申·亥 로 봄 (艮 木, 巽 火, 坤 金, 乾 水). 중궁은 土
  var PALACE_ELEM = { 1: '水', 2: '金', 3: '木', 4: '火', 5: '土', 6: '水', 7: '金', 8: '木', 9: '火' };
  // 수마다 강약(득기) OXO. 궁 p 의 band(천반·지반) 수를 봄. 사용자 확인값은 tests/samples.test.js 에 있음
  //  ① 본궁: 궁의 오행이 나와 같거나 나를 생하면 O. 또는 같은 궁 짝 수가 같은 오행(겸왕)이거나 나를 생하면 O
  //  ② 중궁: 중궁의 천반수와 지반수가 둘 다 나를 생하거나 같은 오행이어야 O, 하나라도 극·충·설기면 X (사용자 지정)
  //     (중궁에 있는 수는 자기 자신을 빼고 짝 수와만 비교)
  //  ③ 월령: 월령이 나와 같은 오행이거나 나를 생하면 O(득령), 설기·극이면 X(실령)
  function strengthMark(result, p, band) {
    var other = band === 'heaven' ? 'earth' : 'heaven';
    var n = result.palaces[p][band], partner = result.palaces[p][other], e = elemOf(n), center = result.palaces[5];
    function helpsElem(g) { return g === e || generates(g, e); }
    var m1 = helpsElem(PALACE_ELEM[p]) || helpsElem(elemOf(partner));
    var m3 = helpsElem(result.wolryeong);
    var m2 = (p === 5 ? [partner] : [center.heaven, center.earth]).every(function (c) { return helpsElem(elemOf(c)); });
    return { marks: [m1, m2, m3], why: { partner: partner, wangxiang: wangxiang(e, result.wolryeong) } };
  }
  // 통기도에 올라가는 궁: 동처(年·月·日·時 지지가 있는 궁)와 중궁. allNums 이면 아홉 궁 모두.
  function visiblePalaces(result, allNums) {
    var out = [];
    for (var p = 1; p <= 9; p++) {
      var dong = result.palaces[p].markers.some(function (m) { return m.kind === 'zhi'; });
      if (allNums || p === 5 || dong) out.push(p);
    }
    return out;
  }
  // addSelf: 천반만 볼 때 世 칸에 내 지반수(我)를 따로 넣음. 이 수는 궁 번호 대신 SELF(10) 로 부름.
  var SELF = 10;
  function tonggi(result, band, allNums, addSelf) {
    var shiNum = result.shiNum;
    var sectors = {};
    var vis = visiblePalaces(result, allNums);
    SECTORS.forEach(function (s) { sectors[s] = []; });
    vis.forEach(function (p) {
      var n = result.palaces[p][band];
      sectors[liuqinSector(shiNum, n)].push({ palace: p, num: n, yang: isYang(n) });
    });
    var withSelf = addSelf && band === 'heaven';
    if (withSelf) sectors['世'].unshift({ palace: SELF, num: shiNum, yang: isYang(shiNum), self: true });
    // 강약: 개수 + 월령
    var strength = {};
    SECTORS.forEach(function (s, i) {
      var e = GEN_ORDER[(genIdx(elemOf(shiNum)) + i) % 5];
      var wx = wangxiang(e, result.wolryeong);
      var score = sectors[s].length + ({ '旺': 1, '相': 0.5, '休': 0, '囚': -0.5, '死': -0.5 })[wx];
      strength[s] = { elem: e, count: sectors[s].length, wangxiang: wx, score: score, label: score >= 2.5 ? '强' : (score >= 1.5 ? '平' : '弱') };
    });
    // 생극 관계: 인접 칸(생), 한 칸 건너(극)
    var rels = [];
    SECTORS.forEach(function (s, i) {
      var genT = SECTORS[(i + 1) % 5], ctlT = SECTORS[(i + 2) % 5];
      sectors[s].forEach(function (a) {
        sectors[genT].forEach(function (b) { rels.push({ from: a, to: b, fromS: s, toS: genT, type: relation(a.num, b.num) }); });
        sectors[ctlT].forEach(function (b) { rels.push({ from: a, to: b, fromS: s, toS: ctlT, type: relation(a.num, b.num) }); });
      });
    });
    // 충: 9·3, 4·8, 6·2, 1·7 (같은 반에 올라간 수끼리)
    var chong = [];
    vis.forEach(function (pa, i) {
      vis.slice(i + 1).forEach(function (pb) {
        var a = result.palaces[pa][band], b = result.palaces[pb][band];
        if (isChong(a, b)) chong.push({ a: { palace: pa, num: a }, b: { palace: pb, num: b }, rel: '冲' });
      });
    });
    // 수마다 강약(득기) OXO
    var marks = {}, markWhy = {};
    vis.forEach(function (q) {
      var m = strengthMark(result, q, band);
      marks[q] = m.marks;
      markWhy[q] = m.why;
    });
    // 천반만 볼 때 넣은 我(지반수)는 지반수로 판단
    if (withSelf) marks[SELF] = strengthMark(result, result.shi, 'earth').marks;
    // 칸별 강약을 OXO 합계로 다시 매김 (흐름에서 같은 순위일 때 씀)
    var scores = sectorScores(sectors, marks);
    SECTORS.forEach(function (s2) { strength[s2].score = scores[s2].score; strength[s2].label = scores[s2].label; });
    // 홍국수 묶음: 세 수가 이 반에 모두 있으면 묶음 (三刑 二三九, 三殺 五七九)
    var numGroups = numGroupsOf(vis.map(function (q2) { return { palace: q2, num: result.palaces[q2][band] }; }), band);
    return { visible: vis, sectors: sectors, strength: strength, relations: rels, chong: chong, marks: marks, markWhy: markWhy, numGroups: numGroups, flows: flows(result, band, sectors, strength) };
  }

  // 칸별 O 개수와 强·平·弱
  function sectorScores(sectors, marks) {
    var out = {};
    SECTORS.forEach(function (s) {
      var sc = 0;
      sectors[s].forEach(function (it) { marks[it.palace].forEach(function (v) { if (v) sc++; }); });
      out[s] = { score: sc, label: sc >= 3 ? '强' : (sc >= 1 ? '平' : '弱') };
    });
    return out;
  }
  // items: [{ palace, num }] 가운데 세 수가 모두 있는 묶음
  function numGroupsOf(items, band) {
    return NUM_GROUPS.map(function (g) {
      var hit = items.filter(function (it) { return g.nums.indexOf(it.num) >= 0; });
      var all = g.nums.every(function (n) { return hit.some(function (it) { return it.num === n; }); });
      return { name: g.name, nums: g.nums, palaces: hit.map(function (it) { return it.palace; }), numBased: true, complete: all, band: band };
    }).filter(function (g) { return g.complete; });
  }

  // 대운·소운 통기도 (사용자 지정): 45세까지는 지반, 46세부터는 천반.
  // 그 나이의 대운궁·소운궁 수가 자기 육친 칸으로 들어오고, 그 칸에 있던 수는 지워진 것(struck)으로 표시함.
  // 천반의 我(내 지반수)는 지우지 않음. 흐름과 묶음은 들어온 수와 지워지지 않은 수로 다시 봄.
  // 소운 수는 나이와 상관없이 항상 지반. 世 칸은 원래 수를 지우지 않고 들어온 수를 더함 (사용자 지정).
  // which: 'both' | 'daeun' | 'soun'. 들어온 수는 궁 번호 대신 11(대운), 12(소운) 로 부름.
  function luckTonggi(result, age, which) {
    var band = age <= 45 ? 'earth' : 'heaven';
    var natal = tonggi(result, band, false, true);
    var dl = palaceLuckAt(result, age), incoming = [];
    if (which !== 'soun') incoming.push({ palace: 11, from: dl.palace, band: band, label: '大運' });
    if (which !== 'daeun') incoming.push({ palace: 12, from: smallLuckPalace(age, result.smallLuck), band: 'earth', label: '小運' });
    var sectors = {}, struck = {}, marks = {};
    SECTORS.forEach(function (s) { sectors[s] = natal.sectors[s].slice(); struck[s] = []; });
    Object.keys(natal.marks).forEach(function (p) { marks[p] = natal.marks[p]; });
    incoming.forEach(function (it) {
      it.num = result.palaces[it.from][it.band];
      it.yang = isYang(it.num);
      it.sector = liuqinSector(result.shiNum, it.num);
      it.luck = true;
      marks[it.palace] = strengthMark(result, it.from, it.band).marks;
      if (it.sector === '世') { sectors['世'] = sectors['世'].concat(it); return; }
      struck[it.sector] = struck[it.sector].concat(sectors[it.sector].filter(function (o) { return !o.self && !o.luck; }));
      sectors[it.sector] = sectors[it.sector].filter(function (o) { return o.self || o.luck; }).concat(it);
    });
    var strength = sectorScores(sectors, marks), live = [];
    SECTORS.forEach(function (s) { live = live.concat(sectors[s].filter(function (o) { return !o.self; })); });
    return { age: age, band: band, daeun: dl, incoming: incoming, sectors: sectors, struck: struck, marks: marks, strength: strength,
      numGroups: numGroupsOf(live, band), flows: flows(result, band, sectors, strength) };
  }

  // 통기 흐름: 모든 수는 한 곳으로만 갑니다 (사용자 지정).
  // 갈 수 있는 곳: 시계방향 다음 칸(生), 가로질러 한 칸 건너 칸(剋). 9·3, 4·8, 6·2, 1·7 이면 冲.
  // 우선순위 冲 > 眞生 > 眞剋 > 假生 > 假剋, 같으면 더 강한 칸.
  // 世의 수에서 출발해 화살표를 따라가며 世로 돌아오는지 봅니다.
  var FLOW_RANK = { '冲': 0, '眞生': 1, '眞剋': 2, '假生': 3, '假剋': 4 };
  // 冲: 9·3, 4·8, 6·2, 1·7 (사용자 지정)
  var CHONG_PAIRS = ['9-3', '4-8', '6-2', '1-7'];
  function isChong(a, b) { return CHONG_PAIRS.indexOf(a + '-' + b) >= 0 || CHONG_PAIRS.indexOf(b + '-' + a) >= 0; }
  function flows(result, band, sectors, strength) {
    var where = {};
    SECTORS.forEach(function (s) { sectors[s].forEach(function (it) { where[it.palace] = { s: s, it: it }; }); });
    function best(node) {
      var out = [], i = SECTORS.indexOf(node.s);
      [SECTORS[(i + 1) % 5], SECTORS[(i + 2) % 5]].forEach(function (ts) {
        sectors[ts].forEach(function (b) {
          var t = isChong(node.it.num, b.num) ? '冲' : relation(node.it.num, b.num);
          if (t) out.push({ to: where[b.palace], type: t });
        });
      });
      out.sort(function (x, y) {
        return FLOW_RANK[x.type] - FLOW_RANK[y.type] ||
          strength[y.to.s].score - strength[x.to.s].score ||
          x.to.it.palace - y.to.it.palace;
      });
      return out[0] || null;
    }
    var edges = {};
    Object.keys(where).forEach(function (p) {
      var n = where[p], c = best(n);
      if (c) edges[p] = { from: n.it, fromS: n.s, to: c.to.it, toS: c.to.s, type: c.type };
    });
    var paths = sectors['世'].map(function (st) {
      var seen = {}, p = st.palace, steps = [], end = 'stop';
      seen[p] = true;
      while (edges[p]) {
        var e = edges[p];
        steps.push(e);
        p = e.to.palace;
        if (where[p].s === '世') { end = 'return'; break; }
        if (seen[p]) { end = 'loop'; break; }
        seen[p] = true;
      }
      return { start: st, steps: steps, end: end };
    });
    return { edges: edges, paths: paths };
  }

  // ---------------------------------------------------------------- 중궁 격국 (사용자가 준 원리)
  // 중궁 천반수·지반수 관계: 冲이면 沖局, 같은 오행이면 元局, 상생이면 和局, 상극이면 戰局.
  // 중궁 지반이 5일 때 천반 2·8 은 沖局*, 3 은 戰局*, 7 은 元局* (예외)
  // 5국 분류표 (사용자가 준 문서 '10. (2)'): 두 수의 순서는 따지지 않음
  var GEJU_XING = ['1-4', '2-3', '5-5', '5-10', '6-9', '7-8'];          // 刑局
  var GEJU_YUAN = ['1-6', '2-5', '3-4', '7-10', '8-9'];                  // 元局
  var GEJU_CHONG_SAME = [1, 4, 6, 7, 9];                                  // 같은 수가 겹치면 沖局
  function pairIn(list, a, b) { return list.indexOf(a + '-' + b) >= 0 || list.indexOf(b + '-' + a) >= 0; }
  // 판정 순서: 중궁 지반 5 예외 > 刑 > 元 > 冲(4쌍·같은 수) > 생(和) > 극(戰) > 그 밖의 같은 오행(和)
  function geju(h, e) {
    if (e === 5 && { 2: 1, 3: 1, 7: 1, 8: 1 }[h]) {
      return { name: { 2: '沖局', 3: '戰局', 7: '元局', 8: '沖局' }[h], detail: '中宮 地盤 5 예외', star: true };
    }
    if (h === 5 && e === 7) return { name: '沖局', detail: '天盤 5 · 地盤 7' }; // 2000-02-11 참고 화면의 相沖局
    if (pairIn(GEJU_XING, h, e)) return { name: '刑局', detail: '刑' };
    if (pairIn(GEJU_YUAN, h, e)) return { name: '元局', detail: '元' };
    if (isChong(h, e)) return { name: '沖局', detail: '冲' };
    if (h === e && GEJU_CHONG_SAME.indexOf(h) >= 0) return { name: '沖局', detail: '같은 수' };
    var r = relation(h, e), r2 = relation(e, h);
    var gen = (r && r.slice(1) === '生') ? r : ((r2 && r2.slice(1) === '生') ? r2 : null);
    if (gen) return { name: '和局', detail: gen };
    var ke = (r && r.slice(1) === '剋') ? r : ((r2 && r2.slice(1) === '剋') ? r2 : null);
    if (ke) return { name: '戰局', detail: ke };
    return { name: '和局', detail: '比和' };
  }

  // 성국: 연지궁·중궁·일지궁 세 수가 상생으로 한 줄로 이어지면 (순서 무관). 반(천/지)마다 봄.
  function seongguk(result, band) {
    var yp = ZHI_PALACE[result.pillars.year[1]], dp = ZHI_PALACE[result.pillars.day[1]];
    if (yp === dp || yp === 5 || dp === 5) return null;
    var ps = [yp, 5, dp], perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
    for (var i = 0; i < perms.length; i++) {
      var o = perms[i].map(function (k) { return ps[k]; });
      var n = o.map(function (p) { return result.palaces[p][band]; });
      if (generates(elemOf(n[0]), elemOf(n[1])) && generates(elemOf(n[1]), elemOf(n[2]))) {
        var t1 = relation(n[0], n[1]), t2 = relation(n[1], n[2]);
        var zhen = t1 === '眞生' && t2 === '眞生';
        // 성국 수가 다른 동처·중궁 수에게 충을 맞으면 약해짐
        var vis = visiblePalaces(result, false), hit = false;
        o.forEach(function (p) { vis.forEach(function (q) { if (isChong(result.palaces[p][band], result.palaces[q][band])) hit = true; }); });
        return { band: band, name: zhen ? '眞生成局' : '假生成局', power: zhen ? 100 : 50, order: o, nums: n, weakened: hit };
      }
    }
    return null;
  }

  // ---------------------------------------------------------------- 공망 (일주 기준)
  function kongwang(dayGz) {
    var xun = Math.floor(cycleIndex(dayGz) / 10);
    var zs = ['戌亥', '申酉', '午未', '辰巳', '寅卯', '子丑'][xun];
    var ps = [];
    zs.split('').forEach(function (z) { var p = ZHI_PALACE[z]; if (ps.indexOf(p) < 0) ps.push(p); });
    return { zhi: zs, palaces: ps };
  }

  // ---------------------------------------------------------------- 9궁 신살·십이운성 (1주차 수업자료 명반 네 장과 대조)
  // 지지의 홍국수. 劫·馬·亡·天乙·日祿·天馬 는 이 수가 지반수로 놓인 궁에, 年·華·空 은 지지 자리 궁에 붙음
  var ZHI_HONG = { '子': 1, '丑': 10, '寅': 3, '卯': 8, '辰': 5, '巳': 2, '午': 7, '未': 10, '申': 9, '酉': 4, '戌': 5, '亥': 6 };
  // 삼합국마다 [劫殺, 驛馬, 亡身, 年殺, 華蓋]
  var SAMHAP = { '申子辰': '巳寅亥酉辰', '寅午戌': '亥申巳卯戌', '巳酉丑': '寅亥申午丑', '亥卯未': '申巳寅子未' };
  var ILROK = { '甲': '寅', '乙': '卯', '丙': '巳', '丁': '午', '戊': '巳', '己': '午', '庚': '申', '辛': '酉', '壬': '亥', '癸': '子' };
  // 天乙貴人 [낮 卯~申시, 밤]. 庚일은 수업자료 명반에 표시가 없음
  var CHEONEUL = { '甲': '未丑', '乙': '申子', '丙': '酉亥', '丁': '亥酉', '戊': '丑未', '己': '子申', '辛': '寅午', '壬': '卯巳', '癸': '巳卯' };
  var CHEONMA = { '寅': '午', '申': '午', '卯': '申', '酉': '申', '辰': '戌', '戌': '戌', '巳': '子', '亥': '子', '午': '寅', '子': '寅', '未': '辰', '丑': '辰' };
  // 天乙貴人 직접 대조표 (사용자 지정): 日干·年干 의 두 지지 자리 궁에 모두 표시
  var CHEONEUL_ZHI = { '甲': '丑未', '戊': '丑未', '庚': '丑未', '乙': '子申', '己': '子申', '丙': '亥酉', '丁': '亥酉', '壬': '卯巳', '癸': '卯巳', '辛': '午寅' };
  // 福星貴人 (日干 → 지지)
  var BOKSEONG = { '甲': '寅子', '丙': '寅子', '乙': '卯丑', '癸': '卯丑', '戊': '申', '己': '未', '丁': '亥', '庚': '午', '辛': '巳', '壬': '辰' };
  // 天德貴人 (月支 → 천간 또는 지지). 천간이면 그 글자가 지반 기의로 놓인 궁, 甲 은 時旬首 기의로 찾음
  var CHEONDEOK = { '寅': '丁', '卯': '申', '辰': '壬', '巳': '辛', '午': '亥', '未': '甲', '申': '癸', '酉': '寅', '戌': '丙', '亥': '乙', '子': '巳', '丑': '庚' };
  // 六儀擊刑: 천반 기의가 이 궁에 있을 때
  var GYEOKHYEONG = { 3: '戊', 2: '己', 8: '庚', 9: '辛', 4: '壬癸' };
  // 십이운성: 世궁 지반수를 천간으로 보고(양 순행, 음 역행) 長生 지지에서 시작
  var STAGES = '生浴帶冠旺衰病死墓胞胎養';
  var STAGE_START = { 1: '申', 6: '卯', 7: '寅', 2: '酉', 3: '亥', 8: '午', 9: '巳', 4: '子', 5: '寅', 10: '酉' };
  function palaceSigns(r) {
    var out = {}, p;
    for (p = 1; p <= 9; p++) out[p] = { year: '', day: '', extra: [], stages: '', gyeokhyeong: false, gwiin: [], guiga: false, fuyin: { num: false, stem: false } };
    function byNumber(z) {
      for (var q = 1; q <= 9; q++) if (r.palaces[q].earth === ZHI_HONG[z]) return out[q];
      return null; // 이 명반 지반에 없는 수
    }
    [['year', r.pillars.year[1]], ['day', r.pillars.day[1]]].forEach(function (b) {
      var key = Object.keys(SAMHAP).filter(function (k) { return k.indexOf(b[1]) >= 0; })[0], t = SAMHAP[key];
      ['劫', '馬', '亡'].forEach(function (name, i) { var o = byNumber(t[i]); if (o) o[b[0]] += name; });
      ['年', '華'].forEach(function (name, i) { out[ZHI_PALACE[t[3 + i]]][b[0]] += name; });
    });
    r.kongwang.palaces.forEach(function (q) { out[q].extra.push(r.kongwang.palaces.length === 1 ? '總空' : '空'); });
    function extra(z, name) { var o = z && byNumber(z); if (o) o.extra.push(name); }
    var night = '卯辰巳午未申'.indexOf(r.pillars.hour[1]) < 0 ? 1 : 0, dg = r.pillars.day[0];
    extra(CHEONEUL[dg] && CHEONEUL[dg][night], '天乙');
    extra(ILROK[dg], '日祿');
    extra(CHEONMA[r.pillars.month[1]], '天馬');
    function atZhi(zs) { // 지지들의 자리 궁 (같은 궁은 한 번만)
      return zs.split('').map(function (z) { return ZHI_PALACE[z]; }).filter(function (q, i, a) { return a.indexOf(q) === i; });
    }
    atZhi(CHEONEUL_ZHI[r.pillars.year[0]]).forEach(function (q) { out[q].gwiin.push('歲乙'); });
    atZhi(CHEONEUL_ZHI[dg]).forEach(function (q) { out[q].gwiin.push('日乙'); });
    atZhi(BOKSEONG[dg]).forEach(function (q) { out[q].gwiin.push('福星'); });
    var td = CHEONDEOK[r.pillars.month[1]];
    if (ZHI.indexOf(td) >= 0) out[ZHI_PALACE[td]].gwiin.push('天德');
    else for (p = 1; p <= 9; p++) if (r.palaces[p].earthStem === (td === '甲' ? r.yanju.leadStem : td)) out[p].gwiin.push('天德');
    kongwang(r.pillars.year).palaces.forEach(function (q) { out[q].gwiin.push('歲空'); });
    // 伏吟: 천반수와 지반수가 같으면 수리 복음, 천반·지반 천간(기의)이 같으면 천간 복음 (중궁은 천반 기의가 없어 수리만)
    for (p = 1; p <= 9; p++) {
      out[p].fuyin.num = r.palaces[p].heaven === r.palaces[p].earth;
      out[p].fuyin.stem = p !== 5 && r.palaces[p].heavenStem === r.palaces[p].earthStem;
    }
    // 鬼假: 死門 + 천반 丁·己·癸 + 九地 (1966 수업자료 명반 離궁과 일치)
    for (p = 1; p <= 9; p++) out[p].guiga = p !== 5 && r.palaces[p].hongDoor === '死' && '丁己癸'.indexOf(r.palaces[p].heavenStem) >= 0 && r.palaces[p].god === '九地';
    var start = ZHI.indexOf(STAGE_START[r.shiNum]), dir = isYang(r.shiNum) ? 1 : -1;
    STAGES.split('').forEach(function (s, i) { out[ZHI_PALACE[ZHI[(start + dir * i + 12) % 12]]].stages += s; });
    for (p in GYEOKHYEONG) out[p].gyeokhyeong = GYEOKHYEONG[p].indexOf(r.palaces[p].heavenStem) >= 0;
    return out;
  }

  // 天乙貴人이 있는 궁과 힘: 공망·충(궁의 천반수와 지반수)이면 반감, 世궁이나 父가 있으면 강함 (사용자 지정)
  function cheoneulList(r) {
    return [['日干', r.pillars.day[0]], ['年干', r.pillars.year[0]]].map(function (b) {
      return { base: b[0], gan: b[1], places: CHEONEUL_ZHI[b[1]].split('').map(function (z) {
        var p = ZHI_PALACE[z], c = r.palaces[p], weak = [], strong = [];
        if (r.kongwang.palaces.indexOf(p) >= 0) weak.push('空');
        if (isChong(c.heaven, c.earth)) weak.push('冲');
        if (p === r.shi) strong.push('世');
        if (c.liuqinHeaven === '父' || c.liuqinEarth === '父') strong.push('父');
        return { zhi: z, palace: p, weak: weak, strong: strong };
      }) };
    });
  }

  // ---------------------------------------------------------------- 삼형·삼살 (사주 지지 기준)
  var SANXING = [
    { name: '三刑', kind: '寅巳申 無恩之刑', set: '寅巳申' },
    { name: '三刑', kind: '丑戌未 恃勢之刑', set: '丑戌未' },
    { name: '相刑', kind: '子卯 無禮之刑', set: '子卯' }
  ];
  var SANSHA = { '申': '巳午未', '子': '巳午未', '辰': '巳午未', '寅': '亥子丑', '午': '亥子丑', '戌': '亥子丑',
    '巳': '寅卯辰', '酉': '寅卯辰', '丑': '寅卯辰', '亥': '申酉戌', '卯': '申酉戌', '未': '申酉戌' };
  function shinsal(pillars) {
    var keys = ['year', 'month', 'day', 'hour'], lab = { year: '年', month: '月', day: '日', hour: '時' };
    var zs = keys.map(function (k) { return { z: pillars[k][1], k: lab[k] }; });
    var groups = [];
    SANXING.forEach(function (g) {
      var hit = zs.filter(function (x) { return g.set.indexOf(x.z) >= 0; });
      var kinds = {};
      hit.forEach(function (x) { kinds[x.z] = true; });
      var n = Object.keys(kinds).length;
      if (n >= 2) groups.push({ name: n === g.set.length ? g.name : '刑', detail: g.kind, members: hit });
    });
    // 자형: 辰辰 午午 酉酉 亥亥
    '辰午酉亥'.split('').forEach(function (z) {
      var hit = zs.filter(function (x) { return x.z === z; });
      if (hit.length >= 2) groups.push({ name: '自刑', detail: z + z + ' 自刑', members: hit });
    });
    // 삼살: 연지 기준 겁살·재살·천살 지지가 사주에 있으면
    var ss = SANSHA[pillars.year[1]];
    var hitS = zs.filter(function (x, i) { return i > 0 && ss.indexOf(x.z) >= 0; });
    var sansha = { set: ss, names: ['劫殺', '災殺', '天殺'], members: hitS };
    if (hitS.length) groups.push({ name: '三殺', detail: '年支 ' + pillars.year[1] + ' 기준 ' + ss + ' (劫·災·天殺)', members: hitS });
    groups.forEach(function (g) {
      g.palaces = [];
      g.members.forEach(function (m) { var p = ZHI_PALACE[m.z]; if (g.palaces.indexOf(p) < 0) g.palaces.push(p); });
    });
    return { groups: groups, sansha: sansha };
  }

  var RULE_NOTES = [
    { ok: true, text: '9궁 신살: 歲(년지)·日(일지) 기준. 劫·馬·亡 은 해당 지지의 홍국수가 지반수로 있는 궁에, 年(년살)·華(화개) 는 그 지지 자리 궁에 표시 (수업자료 명반 네 장과 일치)' },
    { ok: true, text: '日祿·天馬 는 해당 지지의 홍국수가 지반수로 있는 궁, 空 은 일주 공망 지지의 궁(두 지지가 한 궁이면 總空), 六儀擊刑 은 천반 기의 기준 (수업자료와 일치)' },
    { ok: true, text: '天乙(천을귀인): 낮(卯~申시)과 밤을 나눠 해당 지지의 홍국수가 지반수로 있는 궁에 표시 (수업자료 네 장과 일치, 庚일은 표시 없음)' },
    { ok: true, text: '日乙·歲乙: 천을귀인 대조표대로 일간·연간의 두 지지 자리 궁에 모두 표시 (사용자 지정). 天乙 표시와는 찾는 방법이 달라 자리가 다를 수 있음' },
    { ok: false, text: '福星(일간)·天德(월지)은 일반 명리 표를 씀. 유파마다 다를 수 있고, 天德이 천간일 때 지반 기의 자리에 두는 것은 가정' },
    { ok: true, text: '歲空: 년주 공망 지지의 궁. 空·總空 은 일주 공망' },
    { ok: false, text: '鬼假: 死門 + 천반 丁·己·癸 + 九地 (1966 수업자료 명반과 일치, 문헌 근거는 확인 필요)' },
    { ok: true, text: '십이운성: 世궁 지반수를 천간으로 보고 양수는 순행, 음수는 역행 (수업자료 네 장과 1973 화면 일치. 1975 화면만 六을 양수처럼 순행)' },
    { ok: true, text: '십이운성에서 世가 五·十(土)일 때: 火土同法으로 五는 寅에서 순행, 十은 酉에서 역행 (사용자 확인)' },
    { ok: true, text: '통기도에 올라가는 수: 동처(年·月·日·時 지지가 있는 궁)와 중궁의 천반·지반수만 (사용자 지정, 사례 두 개와 일치)' },
    { ok: true, text: '홍국수: 천간 합·지지 합을 9로 나눈 나머지를 중궁에, 천반은 낙서 역행·지반은 순행으로 1씩 더함' },
    { ok: true, text: '世궁 = 일지가 있는 궁, 육친은 世궁 지반수 기준 (官은 음양 다름, 鬼는 같음)' },
    { ok: true, text: '궁별 대운: 世궁에서 1~45세는 지반수만큼 순행, 46~90세는 천반수만큼 역행 (10은 빠진 수로 계산)' },
    { ok: true, text: '국: 置閏법, 부두일 지지로 상·중·하원. 芒種·大雪 에서 초신이 9일 이상이면 윤국 (1993-09-17 참고 화면으로 확인)' },
    { ok: true, text: '伏吟: 천반·지반 천간이 같은 궁. 數伏: 천반수와 지반수가 같은 궁. 여덟 궁의 천간이 모두 같으면 全般 伏吟局 (사용자 지정)' },
    { ok: true, text: '생기·천의·절체…: 중궁 지반수 궁의 괘에서 一上 二中 三下 변효' },
    { ok: false, text: '생기 기준이 중궁 지반수 5일 때: 巽궁으로 가정' },
    { ok: true, text: '소운: 국수 궁을 甲子년 자리로 두고 그 해 간지까지 양둔 순행·음둔 역행 (참고 화면 세 개와 일치)' },
    { ok: true, text: '남자 명조도 궁별 대운은 지반 순행·천반 역행, 소운도 여자와 같은 규칙 (2000-02-11 남자 화면과 일치)' },
    { ok: false, text: '중궁 천반 5·지반 7 은 참고 화면대로 沖局. 5국 분류표의 다른 예외 조합이 더 있는지 확인 필요' },
    { ok: true, text: '홍국 팔문: 甲子일 艮궁에서 사흘에 한 궁씩 艮兌巽離坎乾震坤 길로 옮긴 자리에 生門, 같은 길로 傷杜景死驚開休. 양둔 순행·음둔 역행 (참고 화면 세 개의 여덟 궁과 모두 일치)' },
    { ok: true, text: '태을구성: 太乙이 甲子일에 양둔은 艮궁, 음둔은 坤궁에서 시작해 하루 한 궁씩 순행/역행 (양둔·음둔 참고 화면과 모두 일치)' },
    { ok: true, text: '통기 흐름: 世의 수에서 출발, 冲 > 眞生 > 眞剋 > 假生 > 假剋 순으로 한 곳만 감 (사용자 지정)' },
    { ok: true, text: '모든 수가 한 곳씩 이어지고, 世에서 출발해 世로 돌아오는 흐름을 봄 (사용자 지정)' },
    { ok: false, text: '통기 흐름에서 같은 순위일 때 강한 곳 판단 (지금은 칸의 O 개수)' },
    { ok: true, text: '숫자 옆 강약(득기) OXO: ①본궁: 궁의 오행(네 모퉁이는 寅巳申亥) 또는 같은 궁 짝 수의 생·비화 ②중궁: 중궁 천반수와 지반수가 둘 다 생·비화 (사용자 지정) ③월령이 나와 같은 오행이거나 나를 생함. 셋 다 O 면 OOO' },
    { ok: true, text: '월령: 立春 木, 立夏 火, 立秋 金, 立冬 水, 다음 四立 전 18일은 土 (사용자가 준 월령표). 설기·극은 실령 X' },
    { ok: false, text: 'OXO ①에서 네 모퉁이 궁을 寅巳申亥 오행으로 보는 것은 확인값에서 추정' },
    { ok: true, text: '冲: 9·3, 4·8, 6·2, 1·7 (사용자 지정)' },
    { ok: true, text: '천반만 볼 때 世 칸에 내 지반수(我)를 넣고 거기서도 통기 출발. 함께 보기 천반에는 넣지 않음 (사용자 지정)' },
    { ok: true, text: '대운·소운 통기도: 45세까지 지반, 46세부터 천반. 대운궁·소운궁의 수가 자기 육친 칸으로 들어오고 그 칸의 원래 수는 선을 그음. 소운 수는 항상 지반, 世 칸은 원래 수를 두고 더함 (사용자 지정)' },
    { ok: false, text: '대운·소운 통기도의 흐름은 들어온 수와 선을 긋지 않은 수로 다시 계산. 들어온 수의 강약은 온 궁에서의 강약' },
    { ok: true, text: '중궁 격국 5국 분류표: 刑 1·4 2·3 5·5 5·10 6·9 7·8 / 元 1·6 2·5 3·4 7·10 8·9 / 沖 9·3 4·8 6·2 1·7 과 1·1 4·4 6·6 7·7 9·9 / 그 밖의 상생·같은 오행 和, 상극 戰. 지반 5 예외 2·8 沖*, 3 戰*, 7 元* (참고 화면 두 개와 일치)' },
    { ok: true, text: '9궁 중궁 격국(5국 분류표)과 통기도 생극(眞生·假生·眞剋·假剋)은 따로 판정. 예: 7·10 은 격국에서는 元局, 통기도에서는 眞生 (사용자 지정)' },
    { ok: false, text: '和局에서 빼는 밑줄 조합 확인 필요' },
    { ok: true, text: '성국: 연지궁·중궁·일지궁 세 수가 상생으로 이어지면 (순서 무관) 眞生成局 100%, 假生成局 50%, 충을 맞으면 약화 표시 (사용자 지정)' },
    { ok: false, text: '성국 우선 통기는 아직 반영 안 함' },
    { ok: false, text: '성국(歲·中·日 연결), 0순위 80%, 극 70%·충 90% 에너지 소모 같은 비율 계산은 아직 넣지 않음' },
    { ok: true, text: '홍국수 묶음: 三刑 二三九, 三殺 五七九 가 한 반에 모두 있으면 통기도에서 묶음. 천반끼리, 지반끼리만 묶음 (사용자 지정)' },
    { ok: false, text: '삼형·삼살 기준: 지금은 사주 네 지지로 찾고, 그 지지가 있는 궁의 수를 통기도에서 묶음 (삼살은 연지 기준)' }
  ];

  function withSeongguk(result) {
    result.seongguk = { earth: seongguk(result, 'earth'), heaven: seongguk(result, 'heaven') };
    result.signs = palaceSigns(result);
    result.fuyinAll = [1, 2, 3, 4, 6, 7, 8, 9].every(function (q) { return result.signs[q].fuyin.stem; }); // 전반 복음국
    return result;
  }

  return {
    compute: function (input) { return withSeongguk(compute(input)); }, geju: geju, SELF: SELF, tonggi: tonggi, visiblePalaces: visiblePalaces, palaceLuckAt: palaceLuckAt, smallLuckPalace: smallLuckPalace,
    relation: relation, liuqin: liuqin, elemOf: elemOf, isYang: isYang, wangxiang: wangxiang, strengthMark: strengthMark, luckTonggi: luckTonggi, cheoneulList: cheoneulList,
    GRID: GRID, PALACE: PALACE, HANNUM: HANNUM, SECTORS: SECTORS, TAIYI_SHORT: TAIYI_SHORT,
    GAN_KO: GAN_KO, ZHI_KO: ZHI_KO, GAN: GAN, ZHI: ZHI, RULE_NOTES: RULE_NOTES, pad: pad
  };
});
