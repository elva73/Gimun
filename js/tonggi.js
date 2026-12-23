/* 통기도(通氣圖) SVG 그리기
 * 숫자는 동그란 칸 안에 그리고 맨 위에 올려서 화살표가 숫자를 덮지 않게 합니다.
 * 화살표는 살짝 휘게 그려서 오가는 두 화살표가 겹치지 않게 합니다.
 */
(function (root) {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var C = 280, R_HUB = 14, R_LQ = 72, R_MID = 178, R_OUT = 272, BADGE = 17;
  var COLORS = { '眞生': '#4ade80', '假生': '#a7f3c0', '眞剋': '#f87171', '假剋': '#fca5a5', '冲': '#c084fc' };
  var DASH = { '眞生': '', '假生': '6 4', '眞剋': '', '假剋': '6 4', '冲': '2 4' };

  function el(name, attrs, parent, text) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function polar(r, deg) {
    var a = deg * Math.PI / 180;
    return { x: C + r * Math.cos(a), y: C + r * Math.sin(a) };
  }
  function sectorAngle(i) { return -90 + 72 * i; }
  // 묶음 색: 홍국수 三刑 빨강, 三殺 주황 / 지지 刑 하늘, 三殺 노랑
  function groupColor(g) {
    if (g.numBased && g.band === 'heaven') return g.name === '三殺' ? '#2dd4bf' : '#a78bfa';
    if (g.numBased) return g.name === '三殺' ? '#fb923c' : '#f472b6';
    return g.name === '三殺' ? '#facc15' : '#38bdf8';
  }

  // 한 띠 안에서 숫자 자리: 칸 안에 고르게, 넷 이상이면 두 줄
  function layoutBand(sectors, rin, rout, gap) {
    gap = gap || 8;
    var pos = {};
    root.Hongguk.SECTORS.forEach(function (s, i) {
      var list = sectors[s], k = list.length, two = k > 3;
      list.forEach(function (item, j) {
        var row = two ? j % 2 : 0;
        var idx = two ? Math.floor(j / 2) : j;
        var n = two ? (row ? Math.floor(k / 2) : Math.ceil(k / 2)) : k;
        var r = two ? (row ? rin + (rout - rin) * 0.72 : rin + (rout - rin) * 0.3) : (rin + rout) / 2;
        var span = Math.min(56, (n - 1) * (2 * BADGE + gap) / r * 180 / Math.PI);
        var deg = sectorAngle(i) + (n > 1 ? -span / 2 + idx * span / (n - 1) : 0);
        pos[item.palace] = polar(r, deg);
      });
    });
    return pos;
  }

  // 묶음 선: 원 둘레를 따라 각도 순서로 이어서 다른 반을 가로지르지 않게 함
  function bandPath(pts, offset) {
    var ps = pts.map(function (q) {
      var dx = q.x - C, dy = q.y - C;
      return { a: Math.atan2(dy, dx), r: Math.sqrt(dx * dx + dy * dy) };
    }).sort(function (u, v) { return u.a - v.a; });
    // 가장 큰 빈 각도 다음부터 시작해 짧은 쪽으로 이음
    var gapI = 0, gapV = -1;
    ps.forEach(function (p, i) {
      var nx = ps[(i + 1) % ps.length];
      var g = (nx.a - p.a + 2 * Math.PI) % (2 * Math.PI);
      if (g > gapV) { gapV = g; gapI = (i + 1) % ps.length; }
    });
    var seq = ps.slice(gapI).concat(ps.slice(0, gapI));
    var d = "", shift = offset * 5;
    seq.forEach(function (p, i) {
      if (i === 0) { d += 'M' + (C + (p.r - shift) * Math.cos(p.a)) + ',' + (C + (p.r - shift) * Math.sin(p.a)); return; }
      var q = seq[i - 1], da = (p.a - q.a + 2 * Math.PI) % (2 * Math.PI);
      for (var k = 1; k <= 24; k++) {
        var t = k / 24, ang = q.a + da * t, r = q.r + (p.r - q.r) * t - shift;
        d += ' L' + (C + r * Math.cos(ang)) + ',' + (C + r * Math.sin(ang));
      }
    });
    return d;
  }

  // 두 점을 잇는 휜 화살표 경로 (진행 방향 왼쪽으로 휨)
  function curve(a, b, bend, ra, rb) {
    var dx = b.x - a.x, dy = b.y - a.y, len = Math.sqrt(dx * dx + dy * dy) || 1;
    var ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
    var ga = (ra || BADGE) + 3, gb = (rb || BADGE) + 5;
    var x1 = a.x + ux * ga, y1 = a.y + uy * ga, x2 = b.x - ux * gb, y2 = b.y - uy * gb;
    var mx = (x1 + x2) / 2 + nx * bend, my = (y1 + y2) / 2 + ny * bend;
    return 'M' + x1 + ',' + y1 + ' Q' + mx + ',' + my + ' ' + x2 + ',' + y2;
  }

  // 화살표 머리와 색 정의, 원과 구획선. 화살표 id 를 돌려줌 (그림마다 id 가 겹치지 않게 svg id 를 붙임)
  function frame(svg, both) {
    var H = root.Hongguk;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    svg.setAttribute('viewBox', '0 0 ' + (C * 2) + ' ' + (C * 2));
    var defs = el('defs', {}, svg), arrowId = {};
    Object.keys(COLORS).forEach(function (t, i) {
      var id = svg.id + '-arr' + i;
      var m = el('marker', { id: id, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 5, markerHeight: 5, orient: 'auto-start-reverse' }, defs);
      el('path', { d: 'M0,0 L10,5 L0,10 z', fill: COLORS[t] }, m);
      arrowId[t] = 'url(#' + id + ')';
    });
    var hub = el('radialGradient', { id: svg.id + '-hub' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#f5f5f5' }, hub);
    el('stop', { offset: '100%', 'stop-color': '#6b6f76' }, hub);
    el('circle', { cx: C, cy: C, r: R_OUT, fill: 'none', stroke: '#8c8f96', 'stroke-width': 1.2 }, svg);
    if (both) el('circle', { cx: C, cy: C, r: R_MID, fill: 'none', stroke: '#2f9e44', 'stroke-width': 1.2 }, svg);
    el('circle', { cx: C, cy: C, r: R_LQ, fill: '#1b1d22', stroke: '#e36fb0', 'stroke-width': 1.4 }, svg);
    H.SECTORS.forEach(function (s, i) {
      var p1 = polar(R_LQ, sectorAngle(i) + 36), p2 = polar(R_OUT, sectorAngle(i) + 36);
      el('line', { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, stroke: '#34497a', 'stroke-width': 1 }, svg);
      var q1 = polar(R_HUB, sectorAngle(i) + 36), q2 = polar(R_LQ, sectorAngle(i) + 36);
      el('line', { x1: q1.x, y1: q1.y, x2: q2.x, y2: q2.y, stroke: '#4c6ef5', 'stroke-width': 1 }, svg);
    });
    el('circle', { cx: C, cy: C, r: R_HUB, fill: 'url(#' + svg.id + '-hub)', stroke: '#222' }, svg);
    return arrowId;
  }
  function marksText(parent, x, y, mk, size) {
    var mt = el('text', { x: x, y: y, 'font-size': size, 'font-weight': 700, stroke: '#121418', 'stroke-width': 3, 'paint-order': 'stroke' }, parent);
    mk.forEach(function (v) { el('tspan', { fill: v ? '#fbbf24' : '#60a5fa' }, mt, v ? 'O' : 'X'); });
  }
  var STRENGTH_COLORS = { '强': '#fbbf24', '平': '#d1d5db', '弱': '#60a5fa' };

  /*
   * opts = { band: 'earth'|'heaven'|'both', types, showAll, showSide, onlyShi, highlight: {palace, band} }
   */
  function draw(svg, result, opts) {
    var H = root.Hongguk;
    var both = opts.band === 'both';
    var arrowId = frame(svg, both);
    var lb = polar(R_MID - 10, -50), lb2 = polar(R_OUT - 10, -50);
    if (both) {
      el('text', { x: lb.x, y: lb.y, 'font-size': 10, fill: '#5b8f6a' }, svg, root.I18N.t('地盤 1~45'));
      el('text', { x: lb2.x, y: lb2.y, 'font-size': 10, fill: '#8c8f96' }, svg, root.I18N.t('天盤 46~90'));
    } else {
      el('text', { x: lb2.x, y: lb2.y, 'font-size': 11, fill: '#8c8f96' }, svg, root.I18N.t(opts.band === 'earth' ? '地盤 1~45세' : '天盤 46~90세'));
    }

    var bands = opts.band === 'both' ? ['earth', 'heaven'] : [opts.band];
    var data = {}, positions = {};
    bands.forEach(function (b) {
      data[b] = H.tonggi(result, b, opts.allNums, !both);
      // 천반·지반 따로 볼 때는 같은 크기로 원 전체를 씀
      if (bands.length === 1) positions[b] = layoutBand(data[b].sectors, R_LQ + 14, R_OUT - 14, 16);
      else positions[b] = b === 'earth' ? layoutBand(data[b].sectors, R_LQ + 8, R_MID - 4, 34) : layoutBand(data[b].sectors, R_MID + 4, R_OUT - 8, 34);
    });

    // 육친과 강약
    H.SECTORS.forEach(function (s, i) {
      var p = polar(R_LQ * 0.62, sectorAngle(i));
      el('text', { x: p.x, y: p.y + 1, 'text-anchor': 'middle', fill: s === '世' ? '#f0a5a5' : '#c3c6cc', 'font-size': 17 }, svg, s);
      var t = el('text', { x: p.x, y: p.y + 15, 'text-anchor': 'middle', 'font-size': 10 }, svg);
      bands.forEach(function (b, k) {
        var lab = data[b].strength[s].label;
        el('tspan', { fill: STRENGTH_COLORS[lab] }, t, (bands.length > 1 ? (k ? '天' : '地') : '') + lab + (k < bands.length - 1 ? ' ' : ''));
      });
    });

    var groupLayer = el('g', {}, svg), sideLayer = el('g', {}, svg), mainLayer = el('g', {}, svg), ringLayer = el('g', {}, svg), badgeLayer = el('g', {}, svg);

    bands.forEach(function (b) {
      var pos = positions[b];

      // 삼형·삼살 묶음: 해당 수를 둘러싼 띠
      // 묶음: 가는 점선으로 잇고, 각 수 둘레에 색 고리 (묶음마다 고리 크기를 달리함)
      data[b].numGroups.concat(both ? [] : (result.shinsal.groups || [])).forEach(function (g, gi) {
        var pts = g.palaces.map(function (p) { return pos[p]; }).filter(Boolean);
        if (!pts.length) return;
        var col = groupColor(g);
        if (pts.length > 1) {
          el('path', { d: bandPath(pts, gi), fill: 'none', stroke: col, 'stroke-width': 2.2, opacity: 0.85, 'stroke-linecap': 'round' }, groupLayer);
        }
        pts.forEach(function (q) {
          el('circle', { cx: q.x, cy: q.y, r: BADGE + 3 + gi * 3, fill: 'none', stroke: col, 'stroke-width': 2 }, ringLayer);
        });
      });

      // 흐린 관계선 (선택)
      if (opts.showAll && !both) {
        data[b].relations.forEach(function (r) {
          if (!r.type || !opts.types[r.type]) return;
          if (opts.onlyShi && r.fromS !== '世' && r.toS !== '世') return;
          var fe = data[b].flows.edges[r.from.palace];
          if (fe && fe.to.palace === r.to.palace) return;
          el('path', { d: curve(pos[r.from.palace], pos[r.to.palace], 10), fill: 'none', stroke: COLORS[r.type], 'stroke-width': 1, 'stroke-dasharray': DASH[r.type] || '3 3', opacity: 0.35, 'marker-end': arrowId[r.type] }, sideLayer);
        });
      }

      // 통기 흐름: 世에서 이어지는 길은 굵게, 나머지는 점선
      var onPath = {};
      data[b].flows.paths.forEach(function (pth) { pth.steps.forEach(function (st) { onPath[st.from.palace] = true; }); });
      if (!both) Object.keys(data[b].flows.edges).forEach(function (k) {
        var st = data[b].flows.edges[k], main = onPath[k];
        if (!main && !opts.showSide) return;
        el('path', {
          d: curve(pos[st.from.palace], pos[st.to.palace], 14), fill: 'none', stroke: COLORS[st.type], 'stroke-width': main ? 3 : 1.3,
          'stroke-dasharray': main ? '' : '5 4', opacity: main ? 0.95 : 0.55, 'marker-end': arrowId[st.type]
        }, main ? mainLayer : sideLayer);
      });

      // 숫자 칸 (맨 위)
      var hl = opts.highlight && opts.highlight.band === b ? opts.highlight.palace : 0;
      var dongSet = H.visiblePalaces(result, false);
      Object.keys(pos).forEach(function (p) {
        var isSelf = Number(p) === H.SELF;
        var q = pos[p], num = isSelf ? result.shiNum : result.palaces[p][b], yang = H.isYang(num), on = !isSelf && Number(p) === hl;
        var faded = !isSelf && opts.allNums && dongSet.indexOf(Number(p)) < 0;
        var sgk = result.seongguk[b], inSg = sgk && sgk.order.indexOf(Number(p)) >= 0;
        el('circle', { cx: q.x, cy: q.y, r: BADGE, opacity: faded ? 0.45 : 1, fill: inSg ? (b === 'earth' ? '#14532d' : '#4c1d95') : (b === 'earth' ? '#16201a' : '#1a1c22'), stroke: on ? '#fbbf24' : (yang ? '#e5e7eb' : '#6b7280'), 'stroke-width': on ? 3 : 1.4 }, badgeLayer);
        el('text', { x: q.x, y: q.y + 1, 'text-anchor': 'middle', 'dominant-baseline': 'middle', 'font-size': 19, 'font-weight': 700, fill: yang ? '#ffffff' : '#c9ccd2' }, badgeLayer, H.HANNUM[num]);
        if (isSelf) el('circle', { cx: q.x, cy: q.y, r: BADGE + 4, fill: 'none', stroke: '#f87171', 'stroke-width': 2 }, badgeLayer);
        el('text', { x: q.x, y: q.y + BADGE + 10, 'text-anchor': 'middle', 'font-size': isSelf ? 10 : 9, 'font-weight': isSelf ? 700 : 400, fill: isSelf ? '#fca5a5' : '#8b9099', stroke: '#121418', 'stroke-width': 3, 'paint-order': 'stroke' }, badgeLayer, isSelf ? '我 (地)' : H.PALACE[p]);
        if (both) {
          marksText(badgeLayer, q.x + BADGE + 3, q.y + 4, data[b].marks[p], 11);
        }
      });
    });

    // 삼형·삼살 이름표 (왼쪽 위 모서리)
    var labels = [];
    bands.forEach(function (b) {
      data[b].numGroups.forEach(function (g) {
        labels.push({ g: g, text: g.name + ' ' + g.nums.map(function (n) { return H.HANNUM[n]; }).join('') + ' (' + (b === 'earth' ? '地' : '天') + ')' });
      });
    });
    if (!both) (result.shinsal.groups || []).forEach(function (g) {
      labels.push({ g: g, text: root.I18N.t('{0} {1}宮 (지지)', g.name, g.palaces.map(function (p) { return H.PALACE[p]; }).join('')) });
    });
    bands.forEach(function (b) {
      var sgk = result.seongguk[b];
      if (sgk) labels.push({ g: { name: '成局' }, color: b === 'earth' ? '#4ade80' : '#a78bfa', text: sgk.name + ' ' + sgk.power + '% (' + (b === 'earth' ? '地' : '天') + ')' + (sgk.weakened ? ' ' + root.I18N.t('충으로 약화') : '') });
    });
    labels.forEach(function (l, i) {
      el('text', { x: 6, y: 16 + i * 16, 'font-size': 12, fill: l.color || groupColor(l.g) }, svg, (l.color ? '● ' : '▬ ') + l.text);
    });
    return data;
  }

  // ------------------------------------------------------------ 대운·소운 통기도
  var LUCK_COLORS = { 11: '#38bdf8', 12: '#fbbf24' }; // 大運, 小運
  var R_LUCK = 25, R_STRUCK = 14;
  /* data = Hongguk.luckTonggi(...), palaceName(p) → '8 간궁' */
  function drawLuck(svg, result, data, palaceName) {
    var H = root.Hongguk, arrowId = frame(svg, false), pos = {}, rad = {};
    var plain = {}, lb = polar(R_OUT - 10, -50);
    el('text', { x: lb.x, y: lb.y, 'font-size': 11, fill: '#8c8f96' }, svg, root.I18N.t(data.band === 'earth' ? '地盤 1~45세' : '天盤 46~90세'));
    function spread(list, i, r, step) {
      list.forEach(function (it, k) { pos[it.palace] = polar(r, sectorAngle(i) + (k - (list.length - 1) / 2) * step); });
    }
    H.SECTORS.forEach(function (s, i) {
      var luck = data.sectors[s].filter(function (it) { return it.luck; });
      plain[s] = luck.length ? [] : data.sectors[s];
      // 운의 수가 들어온 칸 (一·二 와 헷갈리지 않게 선은 비스듬히 그음): 원래 수는 안쪽에 작게, 들어온 수는 바깥쪽에 크게
      if (luck.length) {
        var old = data.sectors[s].filter(function (it) { return !it.luck; }).concat(data.struck[s]);
        if (s === '世') {
          // 世 칸은 원래 수도 그대로 살아 있으므로 보통 크기로 두 줄까지 놓음
          spread(old.slice(0, 2), i, 112, 33);
          spread(old.slice(2), i, 160, 24);
        } else spread(old, i, 112, 33);
        spread(luck, i, s === '世' && old.length > 2 ? 226 : 206, 32);
        luck.forEach(function (it) { rad[it.palace] = R_LUCK; });
        data.struck[s].forEach(function (it) { rad[it.palace] = R_STRUCK; });
      }
      var p = polar(R_LQ * 0.62, sectorAngle(i)), lab = data.strength[s].label;
      el('text', { x: p.x, y: p.y + 1, 'text-anchor': 'middle', fill: s === '世' ? '#f0a5a5' : '#c3c6cc', 'font-size': 17 }, svg, s);
      el('text', { x: p.x, y: p.y + 15, 'text-anchor': 'middle', 'font-size': 10, fill: STRENGTH_COLORS[lab] }, svg, lab);
    });
    var pl = layoutBand(plain, R_LQ + 14, R_OUT - 14, 44);
    Object.keys(pl).forEach(function (p) { pos[p] = pl[p]; });

    data.numGroups.forEach(function (g, gi) {
      var pts = g.palaces.map(function (p) { return pos[p]; }), col = groupColor(g);
      el('path', { d: bandPath(pts, gi), fill: 'none', stroke: col, 'stroke-width': 2.2, opacity: 0.85, 'stroke-linecap': 'round' }, svg);
      g.palaces.forEach(function (p) {
        el('circle', { cx: pos[p].x, cy: pos[p].y, r: (rad[p] || BADGE) + 4 + gi * 3, fill: 'none', stroke: col, 'stroke-width': 2 }, svg);
      });
      el('text', { x: 6, y: 16 + gi * 16, 'font-size': 12, fill: col }, svg, '▬ ' + g.name + ' ' + g.nums.map(function (n) { return H.HANNUM[n]; }).join(''));
    });

    var onPath = {}, edges = data.flows.edges;
    data.flows.paths.forEach(function (pth) { pth.steps.forEach(function (st) { onPath[st.from.palace] = true; }); });
    Object.keys(edges).sort(function (a, b) { return (onPath[a] ? 1 : 0) - (onPath[b] ? 1 : 0); }).forEach(function (k) {
      var st = edges[k], main = onPath[k], f = st.from.palace, t = st.to.palace;
      el('path', {
        d: curve(pos[f], pos[t], 14, rad[f], rad[t]), fill: 'none', stroke: COLORS[st.type], 'stroke-width': main ? 3 : 1.3,
        'stroke-dasharray': main ? '' : '5 4', opacity: main ? 0.95 : 0.55, 'marker-end': arrowId[st.type]
      }, svg);
    });

    function badge(it, struck) {
      var q = pos[it.palace], r = rad[it.palace] || BADGE, col = LUCK_COLORS[it.palace];
      var g = el('g', { class: it.luck ? 'lt-in' : struck ? 'lt-struck' : 'lt-natal', opacity: struck ? 0.75 : 1 }, svg);
      el('circle', { cx: q.x, cy: q.y, r: r, fill: it.luck ? '#2a2412' : '#16181d', stroke: col || (it.yang ? '#e5e7eb' : '#6b7280'), 'stroke-width': it.luck ? 3 : 1.4 }, g);
      el('text', { x: q.x, y: q.y + 1, 'text-anchor': 'middle', 'dominant-baseline': 'middle', 'font-size': it.luck ? 30 : struck ? 16 : 19, 'font-weight': 700, fill: it.yang ? '#ffffff' : '#c9ccd2' }, g, H.HANNUM[it.num]);
      if (struck) el('line', { x1: q.x - r, y1: q.y + r, x2: q.x + r, y2: q.y - r, stroke: '#f87171', 'stroke-width': 2.5 }, g);
      if (it.self) el('circle', { cx: q.x, cy: q.y, r: r + 4, fill: 'none', stroke: '#f87171', 'stroke-width': 2 }, g);
      function line(dy, size, fill, text) {
        el('text', { x: q.x, y: q.y + r + dy, 'text-anchor': 'middle', 'font-size': size, 'font-weight': it.luck ? 700 : 400, fill: fill, stroke: '#121418', 'stroke-width': 3, 'paint-order': 'stroke' }, g, text);
      }
      if (it.luck) line(14, 13, col, root.I18N.t(it.label) + ' ' + palaceName(it.from));
      else line(10, 9, it.self ? '#fca5a5' : '#8b9099', it.self ? '我 (地)' : H.PALACE[it.palace]);
      marksText(g, q.x + r + 3, q.y + 4, data.marks[it.palace], it.luck ? 13 : struck ? 9 : 11);
    }
    H.SECTORS.forEach(function (s) {
      data.struck[s].forEach(function (it) { badge(it, true); });
      data.sectors[s].forEach(function (it) { badge(it, false); });
    });
  }

  root.Tonggi = { draw: draw, drawLuck: drawLuck, COLORS: COLORS };
})(this);
