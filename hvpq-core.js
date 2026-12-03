(function (root) {
  'use strict';
  var ANS_X = 380;      // answer column starts at about x=386
  var NEW_ROW_DY = 13.5; // wrapped lines are ~12.2pt apart, rows/questions >= ~16pt

  function norm(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }

  // pages: array of arrays of {str, x, y}
  function parseDocument(pages) {
    var blocks = [];            // ordered
    var byKey = {};
    var cur = null;             // current block
    var curRow = null;          // current table row (cells) within cur
    var mainId = null;
    var prev = null;            // {y, page, kind:'scalar'|'row'}
    var meta = parseCover(pages[0] || []);
    var sectionOrder = [];

    for (var p = 1; p < pages.length; p++) {
      var items = pages[p].filter(function (i) { return norm(i.str) !== ''; });
      // footer -> section name
      var section = '';
      var footer = items.filter(function (i) { return i.y < 45; });
      var footLeft = footer.filter(function (i) { return i.x < 100; }).map(function (i) { return norm(i.str); }).join(' ');
      section = footLeft;
      if (section && sectionOrder.indexOf(section) < 0) sectionOrder.push(section);
      items = items.filter(function (i) { return i.y >= 45 && i.y <= 800; });

      // group into lines by y
      items.sort(function (a, b) { return (b.y - a.y) || (a.x - b.x); });
      var lines = [];
      items.forEach(function (it) {
        var L = lines[lines.length - 1];
        if (L && Math.abs(L.y - it.y) <= 2.5) L.items.push(it);
        else lines.push({ y: it.y, items: [it] });
      });
      lines.forEach(function (L) { L.items.sort(function (a, b) { return a.x - b.x; }); });

      prev = null; // do not merge wrapped lines across pages
      lines.forEach(function (L) {
        var it = L.items, first = it[0], t0 = norm(first.str);
        var dy = prev ? prev.y - L.y : 999;

        // 1) main id line
        if (first.x < 32 && /^\d{1,2}\.\d{1,2}\.\d{1,3}$/.test(t0)) {
          mainId = t0;
          cur = newBlock(t0, section);
          addLeftRight(cur, it.slice(1));
          prev = { y: L.y, kind: 'scalar' }; curRow = null;
          return;
        }
        // 2) chapter / sub-chapter heading, e.g. "7  Structural Condition"
        if (first.x < 32 && /^\d{1,2}$/.test(t0) && it[1] && it[1].x < 70 && it.length >= 2 && !/^\d+$/.test(norm(it[1].str)) && L.items.every(function (x) { return x.x < 380; })) {
          // heading only when text is at heading indent (x~60) AND row has no further table cells
          if (it.length === 2) { prev = null; curRow = null; return; }
        }
        // 3) sub item "1  question  answer"
        if (first.x >= 38 && first.x <= 48 && /^\d{1,3}$/.test(t0) && it[1] && it[1].x >= 55 && it[1].x <= 68 && mainId) {
          cur = newBlock(mainId + '.' + t0, section);
          addLeftRight(cur, it.slice(1));
          prev = { y: L.y, kind: 'scalar' }; curRow = null;
          return;
        }
        if (!cur) return;

        // 4) wrapped continuation of a scalar line
        if (prev && prev.kind === 'scalar' && dy <= NEW_ROW_DY && first.x >= 55 && first.x < 380 + 10 && !looksLikeTableRow(it)) {
          addLeftRight(cur, it);
          prev.y = L.y; return;
        }
        if (prev && prev.kind === 'scalar' && dy <= NEW_ROW_DY && first.x >= ANS_X - 6 && it.every(function (x) { return x.x >= ANS_X - 6; })) {
          addLeftRight(cur, it); prev.y = L.y; return;
        }
        // 5) wrapped continuation of a table row
        if (prev && prev.kind === 'row' && dy <= NEW_ROW_DY && curRow) {
          it.forEach(function (x) { mergeCell(curRow, x); });
          prev.y = L.y; return;
        }
        // 6) otherwise: new table row of current block
        curRow = [];
        it.forEach(function (x) { mergeCell(curRow, x); });
        cur.rows.push(curRow);
        prev = { y: L.y, kind: 'row' };
      });
    }

    // finalize
    blocks.forEach(function (b) {
      b.question = norm(b.q.join(' '));
      b.answer = norm(b.a.join(' '));
      b.rowText = b.rows.map(function (cells) {
        return cells.slice().sort(function (a, b2) { return a.x - b2.x; })
          .map(function (c) { return norm(c.text); }).filter(Boolean).join(' | ');
      }).filter(Boolean);
    });
    return { meta: meta, blocks: blocks, byKey: byKey, sectionOrder: sectionOrder };

    function newBlock(key, section) {
      var k = key, n = 1;
      while (byKey[k]) { n++; k = key + '~' + n; }
      var b = { key: k, id: key, section: section, q: [], a: [], rows: [], idx: blocks.length };
      blocks.push(b); byKey[k] = b; return b;
    }
    function addLeftRight(b, its) {
      its.forEach(function (x) {
        var s = norm(x.str); if (!s) return;
        if (x.x >= ANS_X - 6) b.a.push(s); else b.q.push(s);
      });
    }
    function looksLikeTableRow(its) {
      // a row-like line has several cells spread across the width, with a cell starting below x=55
      return its.some(function (x) { return x.x < 55; });
    }
    function mergeCell(row, x) {
      var s = norm(x.str); if (!s) return;
      for (var i = 0; i < row.length; i++) {
        if (Math.abs(row[i].x - x.x) <= 4) { row[i].text += ' ' + s; return; }
      }
      row.push({ x: x.x, text: s });
    }
  }

  function parseCover(items) {
    var text = items.slice().sort(function (a, b) { return (b.y - a.y) || (a.x - b.x); })
      .map(function (i) { return norm(i.str); }).filter(Boolean);
    var joined = text.join(' | ');
    var imo = (joined.match(/IMO\/LR Number\s*\|?\s*(\d{7})/i) || joined.match(/\b(\d{7})\b/) || [])[1] || '';
    var date = '';
    var dm = joined.match(/(\d{1,2} (?:January|February|March|April|May|June|July|August|September|October|November|December) \d{4})/);
    if (dm) date = dm[1];
    var name = '';
    var idx = -1;
    for (var i = 0; i < text.length; i++) if (/Harmonised Vessel Particulars/i.test(text[i])) idx = i;
    if (idx >= 0 && text[idx + 1]) name = text[idx + 1];
    return { imo: imo, date: date, name: name };
  }

  // ---------- diff ----------
  function keySortParts(k) { return k.replace(/~.*/, '').split('.').map(Number); }
  function cmpKey(a, b) {
    var x = keySortParts(a), y = keySortParts(b);
    for (var i = 0; i < Math.max(x.length, y.length); i++) {
      var d = (x[i] || 0) - (y[i] || 0); if (d) return d;
    }
    return 0;
  }
  function rowKey(r) {
    var cells = r.split(' | ');
    for (var i = 0; i < cells.length; i++) if (/[A-Za-z]/.test(cells[i])) return cells[i];
    return cells[0];
  }
  function diffRows(oldRows, newRows) {
    var out = [];
    var oldLeft = oldRows.slice(), newLeft = [];
    newRows.forEach(function (r) {
      var i = oldLeft.indexOf(r);
      if (i >= 0) oldLeft.splice(i, 1); else newLeft.push(r);
    });
    // pair by key
    var pairedNew = [];
    newLeft.forEach(function (nr) {
      var k = rowKey(nr);
      var j = -1;
      for (var i = 0; i < oldLeft.length; i++) if (rowKey(oldLeft[i]) === k) { j = i; break; }
      if (j >= 0) { out.push({ type: '修改', old: oldLeft[j], new: nr }); oldLeft.splice(j, 1); }
      else pairedNew.push(nr);
    });
    pairedNew.forEach(function (nr) { out.push({ type: '新增', old: '', new: nr }); });
    oldLeft.forEach(function (or) { out.push({ type: '刪除', old: or, new: '' }); });
    return out;
  }

  function splitVal(r) { var i = r.indexOf(' | '); return i < 0 ? '' : r.slice(i + 3); }
  function compare(oldDoc, newDoc) {
    var keys = {};
    Object.keys(oldDoc.byKey).forEach(function (k) { keys[k] = 1; });
    Object.keys(newDoc.byKey).forEach(function (k) { keys[k] = 1; });
    var all = Object.keys(keys).sort(cmpKey);
    var changes = [];
    all.forEach(function (k) {
      var o = oldDoc.byKey[k], n = newDoc.byKey[k];
      var ref = n || o;
      var base = { key: k, section: ref.section, question: ref.question };
      if (!o) {
        changes.push(Object.assign(base, { kind: '新增項目', oldText: '', newText: n.answer || (n.rowText.length + ' 列表格'), rows: n.rowText.map(function (r) { return { type: '新增', old: '', new: r }; }) }));
        return;
      }
      if (!n) {
        changes.push(Object.assign(base, { kind: '刪除項目', oldText: o.answer || (o.rowText.length + ' 列表格'), newText: '', rows: o.rowText.map(function (r) { return { type: '刪除', old: r, new: '' }; }) }));
        return;
      }
      if (o.piq && n.piq && o.rowText.length === 1 && n.rowText.length === 1) {
        var ov = splitVal(o.rowText[0]), nv = splitVal(n.rowText[0]), qc = o.question !== n.question;
        if (ov !== nv || qc) changes.push(Object.assign(base, { kind: ov !== nv ? '答案修改' : '題目文字變更', oldText: ov !== nv ? ov : '', newText: ov !== nv ? nv : '', oldQuestion: qc ? o.question : '', rows: [], questionChanged: qc }));
        return;
      }
      var ansChanged = o.answer !== n.answer;
      var qChanged = o.question !== n.question;
      var rows = diffRows(o.rowText, n.rowText);
      if (ansChanged || rows.length || qChanged) {
        changes.push(Object.assign(base, {
          kind: ansChanged ? '答案修改' : (rows.length ? '表格變更' : '題目文字變更'),
          oldText: ansChanged ? o.answer : '', newText: ansChanged ? n.answer : '',
          oldQuestion: qChanged ? o.question : '', rows: rows,
          questionChanged: qChanged
        }));
      }
    });
    return changes;
  }

  // ---------- multi-vessel matrix ----------
  function cellText(b) {
    if (!b) return null;
    var t = b.answer || '';
    var rows = b.rowText.slice();
    return { ans: t, rows: rows };
  }
  function cellKey(c) {
    if (!c) return '\u0000missing';
    return (c.ans + '\n' + c.rows.slice().sort().join('\n')).toLowerCase().replace(/\s+/g, ' ').trim();
  }
  function matrix(docs) {
    var keys = {};
    docs.forEach(function (d) { Object.keys(d.byKey).forEach(function (k) { keys[k] = 1; }); });
    var all = Object.keys(keys).sort(cmpKey);
    return all.map(function (k) {
      var section = '', question = '', cells = [];
      docs.forEach(function (d) {
        var b = d.byKey[k];
        if (b && !question) { question = b.question; section = b.section; }
        cells.push(cellText(b));
      });
      var keysSeen = {};
      cells.forEach(function (c) { keysSeen[cellKey(c)] = 1; });
      var empty = cells.every(function (c) { return !c || (!c.ans && !c.rows.length); });
      return { key: k, section: section, question: question, cells: cells, differs: Object.keys(keysSeen).length > 1, empty: empty };
    });
  }

  // ---------- PIQ (OCIMF Pre-Inspection Questionnaire / "PIQ Report") ----------
  // Layout: ids at x~25, question text x~69, field label x~25 + value x~289, table row labels x~28 + cells x>=100.
  function parsePIQ(pages) {
    var blocks = [], byKey = {}, sectionOrder = [];
    var cur = null, prev = null, section = '', hdr = null, curRow = null;
    var meta = parseCoverPIQ(pages[0] || []);
    var VAL_X = 280;

    for (var p = 1; p < pages.length; p++) {
      var items = pages[p].filter(function (i) { return norm(i.str) !== '' && i.y >= 45; });
      items.sort(function (a, b) { return (b.y - a.y) || (a.x - b.x); });
      var lines = [];
      items.forEach(function (it) {
        var L = lines[lines.length - 1];
        if (L && Math.abs(L.y - it.y) <= 2.5) L.items.push(it); else lines.push({ y: it.y, items: [it] });
      });
      lines.forEach(function (L) { L.items.sort(function (a, b) { return a.x - b.x; }); });
      prev = null;

      lines.forEach(function (L) {
        var it = L.items, first = it[0], t0 = norm(first.str);
        var dy = prev ? prev.y - L.y : 999;
        var near = dy <= NEW_ROW_DY;
        var leftIts = it.filter(function (x) { return x.x < 60; });
        var restIts = it.filter(function (x) { return x.x >= 60; });
        var txt = function (arr) { return norm(arr.map(function (x) { return x.str; }).join(' ')); };

        // 1) chapter / sub-chapter heading
        if (first.x < 30 && /^\d+\.(\d+\.)?\s+\S/.test(t0) && it.length <= 2) {
          section = norm(it.map(function (x) { return x.str; }).join(' '));
          if (sectionOrder.indexOf(section) < 0) sectionOrder.push(section);
          cur = null; prev = null; hdr = null; curRow = null; return;
        }
        // 2) question id
        if (first.x < 30 && /^\d+\.\d+\.\d+(\.\d+)*\.?$/.test(t0)) {
          var id = t0.replace(/\.$/, '');
          var k = id, n = 1; while (byKey[k]) { n++; k = id + '~' + n; }
          cur = { key: k, id: id, section: section, q: [], a: [], rows: [], parts: [], idx: blocks.length };
          blocks.push(cur); byKey[k] = cur;
          if (restIts.length) cur.q.push(txt(restIts));
          prev = { y: L.y, kind: 'q' }; hdr = null; curRow = null; return;
        }
        if (!cur) return;

        // 3) wrapped question text
        if (prev && prev.kind === 'q' && near && first.x >= 60 && first.x < 100) {
          cur.q.push(txt(it)); prev.y = L.y; return;
        }
        // 4) table row (row label slightly indented: x ~28)
        if (first.x > 27 && first.x < 45) {
          var cells = [];
          restIts.forEach(function (x) { mergeCell(cells, x); });
          curRow = { label: norm(first.str), cells: cells };
          cur.parts.push({ kind: 'r', row: curRow, hdr: hdr });
          prev = { y: L.y, kind: 'row' }; return;
        }
        // 5) wrapped cell text of the current table row
        if (prev && prev.kind === 'row' && near && !leftIts.length && curRow) {
          restIts.forEach(function (x) { mergeCell(curRow.cells, x); });
          prev.y = L.y; return;
        }
        // 6) field line: label at left, value at right
        if (first.x < 30) {
          var lab = txt(it.filter(function (x) { return x.x < VAL_X; }));
          var val = txt(it.filter(function (x) { return x.x >= VAL_X; }));
          if (!val && prev && prev.kind === 'field' && near) {      // wrapped label
            prev.f.label = norm(prev.f.label + ' ' + lab); prev.y = L.y; return;
          }
          var f = { kind: 'f', label: lab, value: val };
          cur.parts.push(f); prev = { y: L.y, kind: 'field', f: f }; hdr = null; curRow = null; return;
        }
        // 7) wrapped value of a field
        if (prev && prev.kind === 'field' && near && first.x >= VAL_X - 10) {
          prev.f.value = norm(prev.f.value + ' ' + txt(it)); prev.y = L.y; return;
        }
        // 8) table header (no left item) – consecutive lines are wrapped header text
        if (prev && prev.kind === 'hdr' && near) {
          it.forEach(function (x) { mergeHdr(hdr, x); }); prev.y = L.y; return;
        }
        hdr = [];
        it.forEach(function (x) { mergeHdr(hdr, x); });
        prev = { y: L.y, kind: 'hdr' }; curRow = null;
      });
    }

    blocks.forEach(function (b) {
      b.question = norm(b.q.join(' '));
      var fields = b.parts.filter(function (x) { return x.kind === 'f'; });
      var hasRows = b.parts.some(function (x) { return x.kind === 'r'; });
      b.answer = '';
      b.rowText = [];
      b.piq = true;
      var lastHdr = null;
      b.parts.forEach(function (x) {
        if (x.kind === 'f') { b.rowText.push(x.label + (x.value ? ' | ' + x.value : '')); return; }
        var cols = x.hdr || [];
        if (cols.length && x.hdr !== lastHdr) {
          b.rowText.push(['（列）'].concat(cols.map(function (c) { return c.text; })).join(' | '));
          lastHdr = x.hdr;
        }
        var vals = cols.map(function () { return ''; });
        x.row.cells.forEach(function (c) {
          var bi = -1, bd = 1e9;
          cols.forEach(function (h, i) { var d = Math.abs(h.x - c.x); if (d < bd) { bd = d; bi = i; } });
          if (bi < 0) { cols.push({ x: c.x, text: '' }); vals.push(''); bi = cols.length - 1; }
          vals[bi] = vals[bi] ? vals[bi] + ' ' + c.text : c.text;
        });
        var any = vals.some(Boolean);
        b.rowText.push(any ? [x.row.label].concat(vals.map(function (v) { return v || '-'; })).join(' | ') : x.row.label);
      });
    });
    return { meta: meta, blocks: blocks, byKey: byKey, sectionOrder: sectionOrder };

    function mergeCell(row, x) {
      var s = norm(x.str); if (!s) return;
      for (var i = 0; i < row.length; i++) if (Math.abs(row[i].x - x.x) <= 12) { row[i].text += ' ' + s; return; }
      row.push({ x: x.x, text: s });
    }
    function mergeHdr(h, x) {
      var s = norm(x.str); if (!s) return;
      for (var i = 0; i < h.length; i++) if (Math.abs(h[i].x - x.x) <= 8) { h[i].text += ' ' + s; return; }
      h.push({ x: x.x, text: s }); h.sort(function (a, b) { return a.x - b.x; });
    }
  }

  function parseCoverPIQ(items) {
    var rows = items.filter(function (i) { return norm(i.str); });
    function valueOf(label) {
      var l = rows.filter(function (i) { return norm(i.str).toLowerCase() === label; })[0];
      if (!l) return '';
      var v = rows.filter(function (i) { return Math.abs(i.y - l.y) <= 2.5 && i.x > l.x + 20; })
        .sort(function (a, b) { return a.x - b.x; }).map(function (i) { return norm(i.str); });
      return v.join(' ');
    }
    return { imo: '', name: valueOf('vessel name'), date: valueOf('date'), type: 'PIQ' };
  }

  function detectType(firstPageItems) {
    var t = firstPageItems.map(function (i) { return i.str; }).join(' ');
    if (/PIQ Report/i.test(t)) return 'PIQ';
    return 'HVPQ';
  }


  // ---------- ship-side HVPQ export ("HVPQ6 Report <IMO>", OCIMF HVPQ web form print-out) ----------
  // Layout: ids "1.1.2. Question" at x~31, answers/labels at x~45 (label font 10pt, value font 11pt),
  // tables = lines that have cells at x>60 (narrow, char-wrapped columns).
  function joinFrag(a, b) {
    if (!a) return b;
    if (/[A-Za-z]$/.test(a) && /^[a-z]/.test(b) && b.length <= 6) return a + b;   // wrapped inside a word
    if (/\d$/.test(a) && /^\d/.test(b)) return a + b;
    return a + ' ' + b;
  }
  function parseShipExport(pages) {
    var blocks = [], byKey = {}, sectionOrder = [];
    var section = '', main = null, fields = 0, last = null, mode = '', tbl = null;
    var meta = parseCoverShip(pages[0] || []);
    var LABEL_H = 10.5, WRAP_DY = 14.6;
    var cur = null;           // block that currently receives table rows / values

    function newBlock(key, q) {
      var k = key, n = 1; while (byKey[k]) { n++; k = key + '~' + n; }
      var b = { key: k, id: key, section: section, q: q ? [q] : [], a: [], rows: [], idx: blocks.length, shipFmt: true };
      blocks.push(b); byKey[k] = b; return b;
    }
    function flushTable() {
      if (!tbl) return;
      var maxItems = 0;
      tbl.lines.forEach(function (l) { if (l.cells.length > maxItems) maxItems = l.cells.length; });
      var thr = tbl.lines.length ? Math.max(1, Math.ceil(maxItems * 0.5)) : 1;
      if (maxItems <= 3) thr = 1;
      var rows = [], row = null;
      tbl.lines.forEach(function (l) {
        if (!row || l.cells.length >= thr) { row = []; rows.push(row); }
        l.cells.forEach(function (c) {
          for (var i = 0; i < row.length; i++) if (Math.abs(row[i].x - c.x) <= 4) { row[i].text = joinFrag(row[i].text, c.text); return; }
          row.push({ x: c.x, text: c.text });
        });
      });
      rows.forEach(function (r) { tbl.block.rows.push(r); });
      tbl = null;
    }

    for (var p = 1; p < pages.length; p++) {
      var items = pages[p].filter(function (i) { return norm(i.str) !== ''; });
      items.sort(function (a, b) { return (b.y - a.y) || (a.x - b.x); });
      var lines = [];
      items.forEach(function (it) {
        var L = lines[lines.length - 1];
        if (L && Math.abs(L.y - it.y) <= 2.5) L.items.push(it); else lines.push({ y: it.y, items: [it] });
      });
      lines.forEach(function (L) { L.items.sort(function (a, b) { return a.x - b.x; }); });
      var prev = null;

      lines.forEach(function (L) {
        var it = L.items, first = it[0], t0 = norm(first.str), h = first.h || 11;
        var dy = prev ? prev.y - L.y : 999;
        var text = norm(it.map(function (x) { return x.str; }).join(' '));

        // headings (14pt): chapter / section
        if (h >= 13 && /^\d+\.\s/.test(t0)) {
          flushTable();
          if (first.x > 35) return;                       // chapter title repeated at top of page
          section = text.replace(/^\d+\.\s*/, '');
          if (sectionOrder.indexOf(section) < 0) sectionOrder.push(section);
          main = null; cur = null; mode = ''; prev = null; return;
        }
        // question id line
        var m = first.x < 40 && /^(\d{1,2}\.\d{1,2}\.\d{1,3})\.?\s*(.*)$/.exec(text);
        if (m && first.x < 36) {
          flushTable();
          main = newBlock(m[1], m[2]); cur = main; fields = 0; last = null; mode = 'q'; tbl = null;
          prev = { y: L.y, kind: 'q' }; return;
        }
        if (!main) return;

        // wrapped question text (same x as id line, no id)
        if (first.x < 36 && prev && prev.kind === 'q' && dy <= 16.5) {
          main.q.push(text); prev.y = L.y; return;
        }
        var isTableLine = it.some(function (x) { return x.x > 60; });
        if (isTableLine || (tbl && !(it.length === 1 && h <= LABEL_H))) {
          if (!tbl) { tbl = { block: last || main, lines: [] }; }
          var cells = [];
          it.forEach(function (x) {
            var s = norm(x.str); if (!s) return;
            for (var i = 0; i < cells.length; i++) if (Math.abs(cells[i].x - x.x) <= 4) { cells[i].text = joinFrag(cells[i].text, s); return; }
            cells.push({ x: x.x, text: s });
          });
          tbl.lines.push({ y: L.y, cells: cells });
          prev = { y: L.y, kind: 'tbl' }; return;
        }
        // field label (small font)
        if (h <= LABEL_H) {
          flushTable();
          if (prev && prev.kind === 'label' && dy <= 18) {      // wrapped label
            last.q[last.q.length - 1] = norm(last.q[last.q.length - 1] + ' ' + text); prev.y = L.y; return;
          }
          fields++;
          last = newBlock(main.id + '.' + fields, text); last.q = [text];
          cur = last; prev = { y: L.y, kind: 'label' }; return;
        }
        // value line (11pt)
        var tgt = (last && mode !== 'scalar') ? last : main;
        if (prev && prev.kind === 'value' && dy <= WRAP_DY) { tgt = prev.block; }
        else if (!(prev && prev.kind === 'label')) { tgt = fields ? last : main; if (!fields) mode = 'scalar'; }
        tgt.a.push(text);
        prev = { y: L.y, kind: 'value', block: tgt };
      });
      flushTable();
    }
    flushTable();

    blocks.forEach(function (b) {
      b.question = norm(b.q.join(' '));
      b.answer = b.a.reduce(function (acc, s) { return joinFrag2(acc, s); }, '');
      if (b.answer === '-') b.answer = '';
      b.rowText = b.rows.map(function (cells) {
        return cells.slice().sort(function (a, c) { return a.x - c.x; }).map(function (c) { return norm(c.text); }).filter(Boolean).join(' | ');
      }).filter(Boolean);
    });
    return { meta: meta, blocks: blocks, byKey: byKey, sectionOrder: sectionOrder };
    function joinFrag2(acc, s) { return acc ? acc + ' ' + s : s; }
  }

  function parseCoverShip(items) {
    var rows = items.filter(function (i) { return norm(i.str); });
    var all = rows.map(function (i) { return norm(i.str); }).join(' | ');
    function valueOf(label) {
      var l = rows.filter(function (i) { return norm(i.str).toLowerCase() === label; })[0];
      if (!l) return '';
      return rows.filter(function (i) { return Math.abs(i.y - l.y) <= 2.5 && i.x > l.x + 20; })
        .sort(function (a, b) { return a.x - b.x; }).map(function (i) { return norm(i.str); }).join(' ');
    }
    var imo = (all.match(/HVPQ\d*\s+Report\s+(\d{7})/i) || all.match(/\b(\d{7})\b/) || [])[1] || '';
    var lm = valueOf('last modified');
    var dm = lm.match(/(\d{1,2} (?:January|February|March|April|May|June|July|August|September|October|November|December) \d{4})/);
    return { imo: imo, date: dm ? dm[1] : lm, name: valueOf('vessel'), type: 'HVPQ', format: 'ship' };
  }

  function detectFormat(firstPageItems) {
    var t = firstPageItems.map(function (i) { return i.str; }).join(' ');
    return /HVPQ\d*\s+Report/i.test(t) && !/Harmonised Vessel Particulars/i.test(t) ? 'ship' : 'official';
  }

  var api = { parseShipExport: parseShipExport, detectFormat: detectFormat, parsePIQ: parsePIQ, detectType: detectType, parseDocument: parseDocument, compare: compare, parseCover: parseCover, norm: norm, matrix: matrix, cellKey: cellKey };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HVPQ = api;
})(typeof window !== 'undefined' ? window : this);
