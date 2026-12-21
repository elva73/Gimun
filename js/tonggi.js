/* 통기도(通氣圖) SVG 그리기 */
(function (root) {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var C = 220, R_HUB = 16, R_LQ = 74, R_MID = 146, R_OUT = 214;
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

  // 한 띠(band) 안에서 숫자 위치 계산
  function layoutBand(sectors, rin, rout) {
    var pos = {};
    root.Hongguk.SECTORS.forEach(function (s, i) {
      var list = sectors[s], k = list.length;
      var spread = Math.min(24, 56 / Math.max(k, 1));
      list.forEach(function (item, j) {
        var deg = sectorAngle(i) + (j - (k - 1) / 2) * spread;
        var r = (rin + rout) / 2;
        if (k > 3) r += (j % 2 ? 13 : -13);
        pos[item.palace] = polar(r, deg);
      });
    });
    return pos;
  }

  function shorten(a, b, d) {
    var dx = b.x - a.x, dy = b.y - a.y, len = Math.sqrt(dx * dx + dy * dy) || 1;
    return { x1: a.x + dx / len * d, y1: a.y + dy / len * d, x2: b.x - dx / len * d, y2: b.y - dy / len * d };
  }

  /*
   * opts = { band: 'earth'|'heaven'|'both', types: {眞生:true,...}, highlight: {palace, band} }
   * 돌려주는 값: 띠별 tonggi 데이터
   */
  function draw(svg, result, opts) {
    var H = root.Hongguk;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var defs = el('defs', {}, svg);
    Object.keys(COLORS).forEach(function (t, i) {
      var m = el('marker', { id: 'arr' + i, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, defs);
      el('path', { d: 'M0,0 L10,5 L0,10 z', fill: COLORS[t] }, m);
    });
    var arrowId = {};
    Object.keys(COLORS).forEach(function (t, i) { arrowId[t] = 'url(#arr' + i + ')'; });

    // 원과 구획선
    el('circle', { cx: C, cy: C, r: R_OUT, fill: 'none', stroke: '#8c8f96', 'stroke-width': 1.2 }, svg);
    el('circle', { cx: C, cy: C, r: R_MID, fill: 'none', stroke: '#2f9e44', 'stroke-width': 1.2 }, svg);
    el('circle', { cx: C, cy: C, r: R_LQ, fill: '#1b1d22', stroke: '#e36fb0', 'stroke-width': 1.4 }, svg);
    H.SECTORS.forEach(function (s, i) {
      var p1 = polar(R_HUB, sectorAngle(i) + 36), p2 = polar(R_OUT, sectorAngle(i) + 36);
      el('line', { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, stroke: '#4c6ef5', 'stroke-width': 1 }, svg);
    });
    var hub = el('radialGradient', { id: 'hubg' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#f5f5f5' }, hub);
    el('stop', { offset: '100%', 'stop-color': '#6b6f76' }, hub);
    el('circle', { cx: C, cy: C, r: R_HUB, fill: 'url(#hubg)', stroke: '#222' }, svg);

    var bands = opts.band === 'both' ? ['earth', 'heaven'] : [opts.band];
    var data = {};
    bands.forEach(function (b) { data[b] = H.tonggi(result, b); });
    var main = data[bands[0]];

    // 띠 이름
    el('text', { x: C, y: C - R_MID + 12, 'text-anchor': 'middle', fill: '#5b8f6a', 'font-size': 9 }, svg, '地盤 1~45');
    el('text', { x: C, y: C - R_OUT + 12, 'text-anchor': 'middle', fill: '#8c8f96', 'font-size': 9 }, svg, '天盤 46~90');

    // 육친 칸과 강약
    H.SECTORS.forEach(function (s, i) {
      var p = polar(R_LQ * 0.6, sectorAngle(i));
      el('text', { x: p.x, y: p.y + 2, 'text-anchor': 'middle', fill: s === '世' ? '#f0a5a5' : '#a7abb3', 'font-size': 17 }, svg, s);
      var st = bands.map(function (b) { return data[b].strength[s].label; });
      var colors = { '强': '#fbbf24', '平': '#d1d5db', '弱': '#60a5fa' };
      var q = polar(R_LQ * 0.6, sectorAngle(i));
      var t = el('text', { x: q.x, y: q.y + 16, 'text-anchor': 'middle', 'font-size': 10 }, svg);
      st.forEach(function (lab, k) {
        el('tspan', { fill: colors[lab] }, t, (bands.length > 1 ? (k ? '天' : '地') : '') + lab + (k < st.length - 1 ? ' ' : ''));
      });
    });

    var positions = {};
    bands.forEach(function (b) {
      positions[b] = b === 'earth' ? layoutBand(data[b].sectors, R_LQ, R_MID) : layoutBand(data[b].sectors, R_MID, R_OUT);
    });

    // 관계선
    var relLayer = el('g', {}, svg);
    bands.forEach(function (b) {
      var pos = positions[b];
      // 통기 흐름 (굵은 화살표)
      data[b].flows.forEach(function (f) {
        f.steps.forEach(function (st) {
          var s2 = shorten(pos[st.from.palace], pos[st.to.palace], 16);
          el('line', { x1: s2.x1, y1: s2.y1, x2: s2.x2, y2: s2.y2, stroke: COLORS[st.type], 'stroke-width': 3.2, 'marker-end': arrowId[st.type] }, relLayer);
          var mx = (s2.x1 + s2.x2) / 2, my = (s2.y1 + s2.y2) / 2;
          el('rect', { x: mx - 15, y: my - 9, width: 30, height: 16, rx: 4, fill: '#121418', stroke: COLORS[st.type], 'stroke-width': 1 }, relLayer);
          el('text', { x: mx, y: my + 3.5, 'text-anchor': 'middle', 'font-size': 10.5, fill: COLORS[st.type] }, relLayer, st.type);
        });
      });
      if (!opts.showAll) return;
      data[b].relations.forEach(function (r) {
        if (!r.type || !opts.types[r.type]) return;
        if (r.from.palace === r.from.palace && data[b].flows.some(function (f) { return f.steps.some(function (st) { return st.from.palace === r.from.palace && st.to.palace === r.to.palace; }); })) return;
        if (opts.onlyShi && r.fromS !== '世' && r.toS !== '世') return;
        var s = shorten(pos[r.from.palace], pos[r.to.palace], 15);
        el('line', {
          x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2, stroke: COLORS[r.type], 'stroke-width': 1,
          'stroke-dasharray': DASH[r.type] || '3 3', 'marker-end': arrowId[r.type], opacity: 0.45
        }, relLayer);
      });
      if (opts.types['冲']) {
        data[b].chong.forEach(function (c) {
          var s = shorten(pos[c.a.palace], pos[c.b.palace], 15);
          el('line', { x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2, stroke: COLORS['冲'], 'stroke-width': 1, 'stroke-dasharray': DASH['冲'], opacity: 0.45 }, relLayer);
        });
      }
    });

    // 숫자
    bands.forEach(function (b) {
      var pos = positions[b];
      H.SECTORS.forEach(function (s) {
        data[b].sectors[s].forEach(function (item) {
          var p = pos[item.palace];
          var hl = opts.highlight && opts.highlight.band === b && opts.highlight.palace === item.palace;
          if (hl) el('circle', { cx: p.x, cy: p.y - 1, r: 15, fill: 'none', stroke: '#fbbf24', 'stroke-width': 2.2 }, svg);
          el('text', {
            x: p.x, y: p.y + 7, 'text-anchor': 'middle', 'font-size': 21, 'font-weight': 700,
            fill: item.yang ? '#ffffff' : '#c9ccd2'
          }, svg, H.HANNUM[item.num]);
          el('text', { x: p.x + 12, y: p.y + 13, 'text-anchor': 'start', 'font-size': 8, fill: '#7d828a' }, svg, H.PALACE[item.palace]);
        });
      });
    });
    return data;
  }

  root.Tonggi = { draw: draw, COLORS: COLORS };
})(this);
