// Clickable sorting for the team page tables.
// The members table starts sorted by position:
// FW -> MF -> DF -> GK -> Coach -> Manager, then other values.
// Element sorts as Wind -> Fire -> Forest -> Mountain.
// Gender sorts as Male -> Female -> other/unknown.
(function () {
  'use strict';

  var POSITION_ORDER = {
    fw: 0,
    forward: 0,
    mf: 1,
    midfielder: 1,
    df: 2,
    defender: 2,
    gk: 3,
    goalkeeper: 3,
    coach: 4,
    manager: 5,
  };
  var POSITION_OTHER = 50;
  var POSITION_EMPTY = 99;
  var ELEMENT_ORDER = {
    wind: 0,
    fire: 1,
    forest: 2,
    mountain: 3,
  };
  var ELEMENT_OTHER = 50;
  var ELEMENT_EMPTY = 99;
  var GENDER_ORDER = {
    male: 0,
    female: 1,
  };
  var GENDER_OTHER = 2;
  var GENDER_EMPTY = 99;

  function rankValue(order, otherRank, emptyRank, value) {
    var key = String(value || '').trim().toLowerCase();
    if (!key) return emptyRank;
    if (Object.prototype.hasOwnProperty.call(order, key)) return order[key];
    return otherRank;
  }

  function positionRank(value) {
    return rankValue(POSITION_ORDER, POSITION_OTHER, POSITION_EMPTY, value);
  }

  function elementRank(value) {
    return rankValue(ELEMENT_ORDER, ELEMENT_OTHER, ELEMENT_EMPTY, value);
  }

  function genderRank(value) {
    return rankValue(GENDER_ORDER, GENDER_OTHER, GENDER_EMPTY, value);
  }

  function textCompare(a, b) {
    return String(a).localeCompare(String(b), undefined, { sensitivity: 'base' });
  }

  function findColumn(table, field) {
    var cells = table.querySelectorAll('thead th');
    for (var i = 0; i < cells.length; i++) {
      var btn = cells[i].querySelector('[data-sort-field]');
      if (btn && btn.getAttribute('data-sort-field') === field) return i;
      if (cells[i].getAttribute('data-sort-field') === field) return i;
    }
    return -1;
  }

  function cellAt(row, index) {
    if (index < 0) return null;
    return row.cells[index] || null;
  }

  function valueAt(row, index) {
    var cell = cellAt(row, index);
    if (!cell) return '';
    return String(cell.getAttribute('data-sort-value') || '').trim();
  }

  function compareValues(a, b, type) {
    var aEmpty = a === '';
    var bEmpty = b === '';
    if (aEmpty && bEmpty) return 0;
    if (aEmpty) return 1;
    if (bEmpty) return -1;
    if (type === 'number' || type === 'stars') {
      var an = Number(a);
      var bn = Number(b);
      if (isFinite(an) && isFinite(bn)) {
        if (an !== bn) return an - bn;
        return textCompare(a, b);
      }
    }
    if (type === 'position') {
      var ar = positionRank(a);
      var br = positionRank(b);
      if (ar !== br) return ar - br;
    }
    if (type === 'element') {
      var ea = elementRank(a);
      var eb = elementRank(b);
      if (ea !== eb) return ea - eb;
    }
    if (type === 'gender') {
      var ga = genderRank(a);
      var gb = genderRank(b);
      if (ga !== gb) return ga - gb;
    }
    return textCompare(a, b);
  }

  function sortTable(table, key, dir) {
    var tbody = table.tBodies && table.tBodies[0];
    if (!tbody) return;
    var headers = table.querySelectorAll('thead th');
    var index = -1;
    var type = 'text';
    for (var h = 0; h < headers.length; h++) {
      var btn = headers[h].querySelector('[data-sort-key]');
      if (btn && btn.getAttribute('data-sort-key') === key) {
        index = headers[h].cellIndex;
        type = btn.getAttribute('data-sort-type') || 'text';
        break;
      }
    }
    if (index < 0) return;

    var rows = Array.prototype.slice.call(tbody.rows);
    rows.forEach(function (row, i) {
      if (!row.hasAttribute('data-sort-index')) row.setAttribute('data-sort-index', String(i));
    });
    var nameIndex = findColumn(table, 'name');
    var numberIndex = findColumn(table, 'number');
    var sign = dir === 'desc' ? -1 : 1;

    rows.sort(function (rowA, rowB) {
      var cmp = compareValues(valueAt(rowA, index), valueAt(rowB, index), type) * sign;
      // Empty values always stay at the bottom, even when the order is reversed.
      var aEmpty = valueAt(rowA, index) === '';
      var bEmpty = valueAt(rowB, index) === '';
      if (aEmpty !== bEmpty) return aEmpty ? 1 : -1;
      if (cmp !== 0) return cmp;
      if (type === 'position' && numberIndex >= 0) {
        var numCmp = compareValues(valueAt(rowA, numberIndex), valueAt(rowB, numberIndex), 'number');
        if (numCmp !== 0) return numCmp;
      }
      if (nameIndex >= 0 && nameIndex !== index) {
        var nameCmp = textCompare(valueAt(rowA, nameIndex), valueAt(rowB, nameIndex));
        if (nameCmp !== 0) return nameCmp;
      }
      return Number(rowA.getAttribute('data-sort-index')) - Number(rowB.getAttribute('data-sort-index'));
    });
    rows.forEach(function (row) {
      tbody.appendChild(row);
    });

    Array.prototype.forEach.call(headers, function (th) {
      var button = th.querySelector('[data-sort-key]');
      if (!button) {
        th.removeAttribute('aria-sort');
        return;
      }
      if (button.getAttribute('data-sort-key') === key) {
        th.setAttribute('aria-sort', dir === 'desc' ? 'descending' : 'ascending');
      } else {
        th.setAttribute('aria-sort', 'none');
      }
    });
  }

  function initTable(table) {
    var state = {
      key: table.getAttribute('data-default-sort') || '',
      dir: table.getAttribute('data-default-dir') || 'asc',
    };
    var headers = table.querySelectorAll('thead th');
    var validDefault = false;
    Array.prototype.forEach.call(headers, function (th) {
      var button = th.querySelector('[data-sort-key]');
      if (!button) return;
      if (button.getAttribute('data-sort-key') === state.key) validDefault = true;
      button.addEventListener('click', function () {
        var key = button.getAttribute('data-sort-key');
        if (state.key === key) {
          state.dir = state.dir === 'asc' ? 'desc' : 'asc';
        } else {
          state.key = key;
          state.dir = 'asc';
        }
        sortTable(table, state.key, state.dir);
      });
    });
    if (validDefault && state.key) sortTable(table, state.key, state.dir);
  }

  var tables = document.querySelectorAll('table.team-table[data-sortable]');
  Array.prototype.forEach.call(tables, initTable);
})();
