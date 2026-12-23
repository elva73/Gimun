/* 화면 구성 */
(function () {
  'use strict';
  var H = window.Hongguk;
  var form = document.getElementById('input-form');
  var state = { result: null, band: 'earth', daeunAge: null, sounAge: null, types: { '眞生': true, '眞剋': true, '假生': true, '假剋': true, '冲': true }, onlyShi: true, showAll: false, showSide: true, allNums: false, luckWhich: 'both' };
  var STORE = 'gimun.lastInput';

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function todayStr() { var t = new Date(); return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()); }
  function elemOfGan(g) { return ['木', '木', '火', '火', '土', '土', '金', '金', '水', '水'][H.GAN.indexOf(g)]; }
  function elemOfZhi(z) { return { '子': '水', '亥': '水', '寅': '木', '卯': '木', '巳': '火', '午': '火', '申': '金', '酉': '金', '辰': '土', '戌': '土', '丑': '土', '未': '土' }[z]; }
  function yinGan(g) { return H.GAN.indexOf(g) % 2 === 1; }
  function yinZhi(z) { return H.ZHI.indexOf(z) % 2 === 1; }
  function numBox(n, extraCls) {
    var e = H.elemOf(n);
    return '<span class="num e-' + e + (H.isYang(n) ? '' : ' yin') + (extraCls ? ' ' + extraCls : '') + '">' + H.HANNUM[n] + '</span>';
  }

  // ------------------------------------------------------------ 입력
  function readForm() {
    var fd = new FormData(form);
    var date = (fd.get('date') || '').split('-').map(Number);
    var time = (fd.get('time') || '').split(':').map(Number);
    var today = (fd.get('today') || todayStr()).split('-').map(Number);
    return {
      name: (fd.get('name') || '').trim(),
      gender: fd.get('gender'),
      calendar: fd.get('calendar'),
      leapMonth: !!fd.get('leapMonth'),
      y: date[0], m: date[1], d: date[2], h: time[0], mi: time[1] || 0,
      today: { y: today[0], m: today[1], d: today[2] },
      solarTimeCorrection: !!fd.get('solarTimeCorrection'),
      dst: !!fd.get('dst'),
      juMethod: fd.get('juMethod')
    };
  }
  function fillForm(v) {
    form.elements.name.value = v.name || '';
    form.querySelector('[name=gender][value=' + (v.gender || 'F') + ']').checked = true;
    form.querySelector('[name=calendar][value=' + (v.calendar || 'solar') + ']').checked = true;
    form.elements.leapMonth.checked = !!v.leapMonth;
    form.elements.date.value = v.y + '-' + pad(v.m) + '-' + pad(v.d);
    form.elements.time.value = pad(v.h) + ':' + pad(v.mi);
    form.elements.solarTimeCorrection.checked = v.solarTimeCorrection !== false;
    form.elements.dst.checked = !!v.dst;
    form.elements.juMethod.value = v.juMethod || 'zhirun';
  }

  // ------------------------------------------------------------ 상단 인적사항
  function renderHeader(r) {
    var inp = r.input;
    var yearYang = H.GAN.indexOf(r.pillars.year[0]) % 2 === 0;
    var sexLabel = (yearYang ? '陽' : '陰') + (inp.gender === 'M' ? '男' : '女');
    var ming = inp.gender === 'M' ? '乾命' : '坤命';
    var lunarStr = '陰 ' + r.lunar.year + '年 ' + (r.lunar.intercalation ? '閏' : '') + r.lunar.month + '月 ' + r.lunar.day + '日 ' + r.pillars.hour[1] + '時';
    var solarStr = '陽 ' + r.solar.y + '年 ' + r.solar.m + '月 ' + r.solar.d + '日 ' + pad(r.solar.h) + ':' + pad(r.solar.mi);
    var lt = r.localTime;
    var corr = inp.solarTimeCorrection === false ? '' : ' <small>(보정 ' + pad(lt.h) + ':' + pad(lt.mi) + ')</small>';

    var cols = [['時', r.pillars.hour, 3], ['日', r.pillars.day, 2], ['月', r.pillars.month, 1], ['年', r.pillars.year, 0]];
    var hn = r.hongguk;
    var pill = '<div class="pillars"><span></span>';
    cols.forEach(function (c) { pill += '<span class="h">' + hn.stemNums[c[2]] + '</span>'; });
    pill += '<span class="side">四柱</span>';
    cols.forEach(function (c) { pill += '<span class="gz e-' + elemOfGan(c[1][0]) + (yinGan(c[1][0]) ? ' yin' : '') + '">' + c[1][0] + '</span>'; });
    cols.forEach(function (c) { pill += '<span class="gz e-' + elemOfZhi(c[1][1]) + (yinZhi(c[1][1]) ? ' yin' : '') + '">' + c[1][1] + '</span>'; });
    pill += '<span></span>';
    cols.forEach(function (c) { pill += '<span class="h">' + hn.branchNums[c[2]] + '</span>'; });
    pill += '</div>';

    var age = r.age.korean;
    var du = '<div class="daeun">';
    r.daeun.list.slice().reverse().forEach(function (d) {
      var now = age >= d.age && age < d.age + 10;
      du += '<div class="cell' + (now ? ' now' : '') + '"><div class="age">' + d.age + '</div><div>' + d.gz[0] + '</div><div>' + d.gz[1] + '</div></div>';
    });
    du += '</div>';

    var html = '' +
      '<table class="info-table"><tr>' +
      '<th>성명</th><td>' + esc(inp.name || '-') + '</td>' +
      '<th>성별</th><td>' + sexLabel + ' (' + ming + ')</td>' +
      '<th>나이</th><td>' + age + '歲 <small>(만 ' + r.age.fullYears + '세 ' + r.age.fullMonths + '개월)</small></td>' +
      '<th>작성일</th><td>' + inp.today.y + '-' + pad(inp.today.m) + '-' + pad(inp.today.d) + '</td>' +
      '</tr><tr><th>생일</th><td class="left" colspan="7">' + solarStr + corr + ' &nbsp; · &nbsp; ' + lunarStr + '</td></tr></table>' +
      '<div class="saju-row">' + pill +
      '<div><div class="age" style="font-size:12px;color:#6b7280;font-family:sans-serif">大運 (대운수 ' + r.daeun.su + ', ' + (r.daeun.forward ? '순행' : '역행') + ')</div>' + du + '</div>' +
      '<div class="hongguk-box"><div style="font-size:12px;color:#6b7280;font-family:sans-serif">洪局數</div>' +
      '天盤 ' + hn.stemNums.join('+') + ' = ' + hn.stemSum + ' → <b>' + H.HANNUM[hn.heavenCenter] + '</b><br>' +
      '地盤 ' + hn.branchNums.join('+') + ' = ' + hn.branchSum + ' → <b>' + H.HANNUM[hn.earthCenter] + '</b><br>' +
      '世 : ' + H.PALACE[r.shi] + '宮 (日支 ' + r.pillars.day[1] + ')</div>' +
      '</div>' +
      '<div class="ju-line">三元局 : ' + (r.ju.yang ? '陽遁' : '陰遁') + ' ' + (r.ju.leap ? '閏' : '') + r.ju.term + ' ' + r.ju.yuan + ' ' + H.HANNUM[r.ju.num] + '局' + (r.fuyinAll ? ' <b class="x-fu">全般 伏吟局</b>' : '') +
      ' <small style="color:#6b7280">(' + r.ju.method + ', 時局 旬首 ' + r.yanju.leadStem + ', 直符 天' + r.yanju.dutyStar + ', 直使 ' + r.yanju.dutyDoor + '門)</small></div>';
    $('header-panel').innerHTML = html;
  }

  // ------------------------------------------------------------ 대운 / 소운 선택
  function renderSelects(r) {
    var by = r.solar.y;
    var sd = $('sel-daeun'), ss = $('sel-soun');
    sd.innerHTML = ''; ss.innerHTML = '';
    r.luckEarth.concat(r.luckHeaven).forEach(function (l, i) {
      var o = document.createElement('option');
      o.value = l.from;
      o.textContent = l.from + '~' + l.to + '세 · ' + H.PALACE[l.palace] + '宮 ' + (i < 9 ? '地' : '天') + H.HANNUM[l.num] + ' (' + (by + l.from - 1) + '~' + (by + l.to - 1) + ')';
      sd.appendChild(o);
    });
    for (var a = 1; a <= 90; a++) {
      var o = document.createElement('option');
      o.value = a;
      o.textContent = a + '세 (' + (by + a - 1) + '年) · ' + H.PALACE[H.smallLuckPalace(a, r.smallLuck)] + '宮 地' + H.HANNUM[r.palaces[H.smallLuckPalace(a, r.smallLuck)].earth];
      ss.appendChild(o);
    }
    var age = Math.min(Math.max(r.age.korean, 1), 90);
    var cur = H.palaceLuckAt(r, age);
    state.daeunAge = cur ? cur.from : 1;
    state.sounAge = age;
    sd.value = state.daeunAge;
    ss.value = state.sounAge;
    state.band = 'both';
    $('luck-daeun').innerHTML = sd.innerHTML;
    $('luck-soun').innerHTML = ss.innerHTML;
  }

  function selectedDaeun() { return H.palaceLuckAt(state.result, state.daeunAge); }

  // ------------------------------------------------------------ 9궁
  var PALACE_INFO = {
    4: '4 손궁 (동남) 진(辰)·사(巳)', 9: '9 리궁 (남) 오(午)', 2: '2 곤궁 (서남) 미(未)·신(申)',
    3: '3 진궁 (동) 묘(卯)', 5: '5 중궁 (중앙)', 7: '7 태궁 (서) 유(酉)',
    8: '8 간궁 (동북) 인(寅)·축(丑)', 1: '1 감궁 (북) 자(子)', 6: '6 건궁 (서북) 해(亥)·술(戌)'
  };
  function renderGrid(r) {
    var dl = selectedDaeun();
    var sounP = H.smallLuckPalace(state.sounAge, r.smallLuck);
    var age = r.age.korean, by = r.solar.y;
    var html = '';
    H.GRID.forEach(function (row) {
      row.forEach(function (p) {
        var c = r.palaces[p];
        var sgE = r.seongguk.earth && r.seongguk.earth.order.indexOf(p) >= 0, sgH = r.seongguk.heaven && r.seongguk.heaven.order.indexOf(p) >= 0;
        var cls = 'palace' + (sgE && sgH ? ' sg-both' : sgE ? ' sg-earth' : sgH ? ' sg-heaven' : '') + (p === 5 ? ' center' : '') + (dl && dl.palace === p ? ' sel-daeun' : '') + (sounP === p ? ' sel-soun' : '');
        // 천간 위치는 검정 "年干·月干…", 지지 위치는 파랑 "年支·月支…" (같은 궁이면 "日時干"처럼 합침)
        var ORD = '年月日時';
        function mk(kind, suffix) {
          var ls = c.markers.filter(function (m) { return m.kind === kind; }).map(function (m) { return m.label; });
          ls.sort(function (a, b) { return ORD.indexOf(a) - ORD.indexOf(b); });
          return ls.length ? '<span class="' + kind + '">' + ls.join('') + suffix + '</span>' : '';
        }
        var gan = mk('gan', '干'), zhi = mk('zhi', '支');
        // 앞으로 9년 안에 이 궁에 오는 소운 연도
        var yr = '';
        for (var a = age; a < age + 9; a++) if (H.smallLuckPalace(a, r.smallLuck) === p) { yr = by + a - 1; break; }
        var lh = c.luckHeaven, le = c.luckEarth;
        var ages = c.smallAges.map(function (a) { return a === state.sounAge ? '<b>' + a + '</b>' : a; }).join(',<wbr>');
        var sg = r.signs[p];
        function oxo(band) {
          return '<span class="oxo" title="강약: 본궁·중궁·월령">' + H.strengthMark(r, p, band).marks.map(function (v) { return v ? '<b>O</b>' : '<i>X</i>'; }).join('') + '</span>';
        }
        var side = '<span class="sal sal-y">' + (sg.year ? '歲' + sg.year : '') + '</span><span class="sal sal-d">' + (sg.day ? '日' + sg.day : '') + '</span>';
        html += '<div class="' + cls + '" data-p="' + p + '">' +
          '<div class="p-marks"><span>' + gan + '</span><span>' + zhi + '</span></div>' +
          (p === 5 ? '<div class="geju geju-' + r.geju.name + '">' + r.geju.name + (r.geju.star ? '*' : '') + '<small>中宮 ' + c.liuqinEarth + (r.geju.star ? ' · 地盤5 예외' : '') + '</small></div>' : '') +
          '<div class="p-top"><span class="yr">' + yr + '</span><span class="lqh">' + c.liuqinHeaven + '</span><span class="rng">' + lh.from + '~' + lh.to + '</span></div>';
        if (p === 5) {
          html += '<div class="p-body"><div><div class="p-row"><span></span>' + numBox(c.heaven) + oxo('heaven') + '<span></span><span></span></div>' +
            '<div class="p-row"><span></span>' + numBox(c.earth) + oxo('earth') + '<span class="stem">' + c.earthStem + '</span><span></span></div></div>' + side + '</div>';
        } else {
          html += '<div class="p-body"><div><div class="p-row"><span class="small" title="홍국 팔문">' + c.hongDoor + '</span>' + numBox(c.heaven) + oxo('heaven') + '<span class="stem">' + c.heavenStem + '</span><span class="small">' + c.star + '</span></div>' +
            '<div class="p-row"><span class="small">' + H.TAIYI_SHORT[c.taiyi] + '</span>' + numBox(c.earth) + oxo('earth') + '<span class="stem">' + c.earthStem + '</span><span class="god">' + (c.god === '直符' ? '直' : c.god.slice(-1)) + '</span></div></div>' + side + '</div>';
        }
        html += '<div class="p-ext">' + sg.extra.map(function (x) { return '<span class="x-' + (x.indexOf('空') >= 0 ? 'kong' : 'gil') + '">' + x + '</span>'; }).join('') + sg.gwiin.map(function (x) { return '<span class="x-' + (x === '歲空' ? 'kong' : 'gwi') + '">' + x + '</span>'; }).join('') + (sg.gyeokhyeong ? '<span class="x-hyeong">六儀擊刑</span>' : '') + (sg.guiga ? '<span class="x-hyeong">鬼假</span>' : '') + (sg.fuyin.stem ? '<span class="x-fu">伏吟</span>' : '') + (sg.fuyin.num ? '<span class="x-fu">數伏</span>' : '') + '</div>';
        html += '<div class="p-bot"><span class="lq' + (p === r.shi ? ' shi' : '') + '">' + c.liuqinEarth + '</span><span class="stages" title="십이운성">' + sg.stages + '</span><span class="rng">' + le.from + '~' + le.to + '</span></div>' +
          '<div class="p-sub"><span title="태을구성">' + c.taieul + '</span>' + (c.door ? '<span title="연국 시가팔문">時家 ' + c.door + '門</span>' : '') + '</div>' +
          '<div class="p-name">' + PALACE_INFO[p] + (sgE ? ' <span class="ss ss-sge">地成局</span>' : '') + (sgH ? ' <span class="ss ss-sgh">天成局</span>' : '') + r.shinsal.groups.filter(function (g) { return g.palaces.indexOf(p) >= 0; }).map(function (g) { return ' <span class="ss ss-' + (g.name === '三殺' ? 'sa' : 'xing') + '">' + g.name + '</span>'; }).join('') + '</div>' +
          '<div class="p-ages">' + ages + '</div>' +
          '</div>';
      });
    });
    $('grid9').innerHTML = html;
    $('gwiin').innerHTML = '<b>천을귀인</b> ' + H.cheoneulList(r).map(function (g) {
      return '<span>' + g.base + ' ' + g.gan + ' : ' + g.places.map(function (x) {
        return x.zhi + ' ' + PALACE_INFO[x.palace].split(' (')[0] + (x.weak.length ? ' <i>' + x.weak.join('·') + ' 반감</i>' : '') + (x.strong.length ? ' <em>' + x.strong.join('·') + ' 강함</em>' : '');
      }).join(', ') + '</span>';
    }).join('');
    $('select-hint').textContent = dl ? '선택한 대운: ' + H.PALACE[dl.palace] + '宮 (' + (dl.from <= 45 ? '지반' : '천반') + ' ' + H.HANNUM[dl.num] + ') · 소운: ' + H.PALACE[sounP] + '宮 (지반 ' + H.HANNUM[r.palaces[sounP].earth] + ')' : '';
  }

  // ------------------------------------------------------------ 통기도
  function renderTonggi(r) {
    document.querySelectorAll('#band-seg input').forEach(function (i) { i.checked = i.value === state.band; });
    document.querySelector('.tonggi-panel').classList.toggle('mode-both', state.band === 'both');
    var dl = selectedDaeun();
    var data = window.Tonggi.draw($('tonggi'), r, {
      band: state.band, types: state.types, onlyShi: state.onlyShi, showAll: state.showAll, showSide: state.showSide, allNums: state.allNums,
      highlight: dl ? { palace: dl.palace, band: dl.from <= 45 ? 'earth' : 'heaven' } : null
    });
    var bands = state.band === 'both' ? ['earth', 'heaven'] : [state.band];
    var names = { earth: '地盤 (1~45세)', heaven: '天盤 (46~90세)' };

    $('tonggi-strength').innerHTML = '';
    var fl = '<div class="flow-list">';
    bands.forEach(function (b) {
      var sgk = r.seongguk[b];
      if (sgk) fl += '<div><b>' + (b === 'earth' ? '地盤' : '天盤') + ' ' + sgk.name + ' ' + sgk.power + '%</b> : ' + sgk.order.map(function (p, i) { return H.PALACE[p] + H.HANNUM[sgk.nums[i]]; }).join(' → ') + (sgk.weakened ? ' <small>(충으로 약화)</small>' : '') + '</div>';
    });
    var sg = r.shinsal.groups, ng = [];
    bands.forEach(function (b) {
      data[b].numGroups.forEach(function (g) {
        ng.push('<div>' + g.name + ' ' + g.nums.map(function (n) { return H.HANNUM[n]; }).join('') + ' : ' + (b === 'earth' ? '地盤' : '天盤') + ' ' + g.palaces.map(function (p) { return H.PALACE[p] + H.HANNUM[r.palaces[p][b]]; }).join(' ') + '</div>');
      });
    });
    fl += '<div><b>三刑 · 三殺 (홍국수)</b></div>' + (ng.join('') || '<div><small>없음</small></div>');
    fl += '<div><b>三刑 · 三殺 (사주 지지)</b></div>' + (sg.length ? sg.map(function (g) {
      return '<div>' + g.name + ' : ' + g.members.map(function (m) { return m.k + '支 ' + m.z; }).join(', ') + ' <small>(' + g.detail + ' · ' + g.palaces.map(function (p) { return H.PALACE[p]; }).join('') + '宮)</small></div>';
    }).join('') : '<div><small>없음</small></div>');
    fl += '</div>';
    var rl = fl;
    if (state.showAll) bands.forEach(function (b) {
      var groups = { '眞生': [], '眞剋': [], '假生': [], '假剋': [] };
      data[b].relations.forEach(function (x) {
        if (state.onlyShi && x.fromS !== '世' && x.toS !== '世') return;
        if (x.type) groups[x.type].push(x.fromS + H.HANNUM[x.from.num] + '→' + x.toS + H.HANNUM[x.to.num]);
      });
      rl += '<div class="rel-list"><b>' + names[b] + '</b><br>';
      Object.keys(groups).forEach(function (k) {
        var uniq = groups[k].filter(function (v, i, a) { return a.indexOf(v) === i; });
        rl += '<span class="k" style="color:' + window.Tonggi.COLORS[k] + '">' + k + '</span> ' + (uniq.join(', ') || '-') + '<br>';
      });
      rl += '<span class="k" style="color:' + window.Tonggi.COLORS['冲'] + '">冲</span> ' + data[b].chong.map(function (c) {
        return H.PALACE[c.a.palace] + H.HANNUM[c.a.num] + '↔' + H.PALACE[c.b.palace] + H.HANNUM[c.b.num] + (c.rel ? ' (' + c.rel + ')' : '');
      }).join(', ') + '</div>';
    });
    $('tonggi-rels').innerHTML = rl;
  }

  // ------------------------------------------------------------ 대운·소운 통기도
  function renderLuck(r) {
    var d = H.luckTonggi(r, state.sounAge, state.luckWhich);
    var name = function (p) { return PALACE_INFO[p].split(' (')[0]; };
    $('luck-daeun').value = state.daeunAge;
    $('luck-soun').value = state.sounAge;
    window.Tonggi.drawLuck($('luck-tonggi'), r, d, name);
    $('luck-note').innerHTML = '<div>' + state.sounAge + '세 (' + (r.solar.y + state.sounAge - 1) + '年) · ' + (d.band === 'earth' ? '45세까지라 地盤 기준' : '46세부터라 天盤 기준') + '</div>' +
      d.incoming.map(function (it) {
        var old = d.struck[it.sector].map(function (o) { return H.HANNUM[o.num]; }).join('·');
        return '<div class="lk-' + it.palace + '"><b>' + it.label + '</b> ' + name(it.from) + ' ' + (it.band === 'earth' ? '지반' : '천반') + ' <b>' + H.HANNUM[it.num] + '</b> → ' + it.sector + ' 자리' + (it.sector === '世' ? ' (원래 수를 두고 더함)' : old ? ' (원래 수 ' + old + ')' : ' (원래 수 없음)') + '</div>';
      }).join('');
  }

  function renderRules() {
    $('rule-list').innerHTML = H.RULE_NOTES.map(function (n) {
      return '<li class="' + (n.ok ? 'ok' : 'todo') + '">' + (n.ok ? '✓ ' : '확인 필요 · ') + esc(n.text) + '</li>';
    }).join('');
  }

  function renderAll() {
    var r = state.result;
    renderHeader(r);
    renderGrid(r);
    renderTonggi(r);
    renderLuck(r);
  }

  function run(input) {
    var err = $('form-error');
    try {
      state.result = H.compute(input);
      err.hidden = true;
    } catch (e) {
      err.textContent = '계산할 수 없습니다. 날짜와 시간을 확인해 주세요. (' + e.message + ')';
      err.hidden = false;
      return;
    }
    try { localStorage.setItem(STORE, JSON.stringify(input)); } catch (e) { /* 저장 안 돼도 계속 */ }
    renderSelects(state.result);
    renderAll();
    renderRules();
    $('result').hidden = false;
  }

  // ------------------------------------------------------------ 이벤트
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = readForm();
    if (!v.y || isNaN(v.h)) return;
    run(v);
  });
  // 대운과 소운은 같은 나이를 가리키게 함: 소운을 고르면 그 나이의 대운으로, 대운을 고르면 그 기간의 소운으로 맞춤
  function pickLuck(age) {
    var r = state.result, dl = H.palaceLuckAt(r, age);
    state.sounAge = age;
    state.daeunAge = dl.from;
    $('sel-daeun').value = state.daeunAge;
    $('sel-soun').value = state.sounAge;
    if (state.band !== 'both') state.band = age <= 45 ? 'earth' : 'heaven';
    renderGrid(r); renderTonggi(r); renderLuck(r);
  }
  function pickDaeun(e) {
    var dl = H.palaceLuckAt(state.result, Number(e.target.value)), now = state.result.age.korean;
    pickLuck(now >= dl.from && now <= dl.to ? now : dl.from); // 지금 나이가 든 대운이면 지금 나이로
  }
  function pickSoun(e) { pickLuck(Number(e.target.value)); }
  $('sel-daeun').addEventListener('change', pickDaeun);
  $('luck-daeun').addEventListener('change', pickDaeun);
  $('sel-soun').addEventListener('change', pickSoun);
  $('luck-soun').addEventListener('change', pickSoun);
  $('luck-seg').addEventListener('change', function (e) {
    state.luckWhich = e.target.value;
    renderLuck(state.result);
  });
  $('all-nums').addEventListener('change', function (e) {
    state.allNums = e.target.checked;
    renderTonggi(state.result);
  });
  $('band-seg').addEventListener('change', function (e) {
    state.band = e.target.value;
    renderTonggi(state.result);
  });
  $('rel-toggles').addEventListener('change', function (e) {
    if (e.target.value === 'showSide') state.showSide = e.target.checked;
    else if (e.target.value === 'showAll') { state.showAll = e.target.checked; $('type-toggles').hidden = !state.showAll; }
    else if (e.target.value === 'onlyShi') state.onlyShi = e.target.checked;
    else state.types[e.target.value] = e.target.checked;
    renderTonggi(state.result);
  });

  // 처음 화면: 마지막 입력값, 없으면 예시 명조
  form.elements.today.value = todayStr();
  var last = null;
  try { last = JSON.parse(localStorage.getItem(STORE)); } catch (e) { last = null; }
  var init = last || { name: '예시', gender: 'F', calendar: 'solar', y: 1973, m: 5, d: 4, h: 21, mi: 0, solarTimeCorrection: true, juMethod: 'zhirun' };
  fillForm(init);
  run(readForm());
})();
