/* 원탭 운동 달력 — vanilla JS, no build step */
(function () {
  'use strict';

  /* ---------------------------------------------------------------- config */

  var STORAGE_KEY = 'onetap-workout-v1';

  var PARTS = [
    { name: '가슴·삼두', color: '#ff5f6d' },
    { name: '등·이두', color: '#4d8dff' },
    { name: '하체·어깨', color: '#22d3a0' },
    { name: '어깨', color: '#ffb020' },
    { name: '하체', color: '#22c3d6' },
    { name: '휴식', color: '#7c8798' }
  ];

  var EXTRA_PARTS = ['등', '가슴·이두', '등·삼두', '가슴', '이두', '삼두', '유산소', '복근'];

  /* 커스텀 부위는 고정 색을 써서 캘린더 점 색이 흔들리지 않게 한다 */
  var EXTRA_COLORS = {
    '등': '#38bdf8',
    '가슴': '#f87171',
    '가슴·이두': '#f472b6',
    '등·삼두': '#a78bfa',
    '이두': '#e879f9',
    '삼두': '#fb923c',
    '유산소': '#a3e635',
    '복근': '#facc15'
  };

  var PALETTE = ['#f472b6', '#facc15', '#38bdf8', '#a3e635', '#fb923c', '#c084fc', '#94a3b8'];

  /* 벌크업 3분할 로테이션: 가슴·삼두 → 등·이두 → 하체·어깨 → (반복)
     복근·유산소는 보조 부위라 여기에 넣지 않는다 (다음 분할을 덮어쓰지 않도록) */
  var NEXT_MAP = {
    '가슴·삼두': '등·이두',
    '등·이두': '하체·어깨',
    '하체·어깨': '가슴·삼두',
    '어깨': '하체',
    '하체': '가슴·삼두',
    '가슴': '등·이두',
    '등': '하체·어깨',
    '가슴·이두': '등·이두',
    '등·삼두': '하체·어깨',
    '이두': '하체·어깨',
    '삼두': '하체·어깨'
  };
  var CYCLE = ['가슴·삼두', '등·이두', '하체·어깨'];

  var WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];

  /* 최초 접속 시에만 채우는 시드 기록 (사용자가 언제든 수정·삭제 가능) */
  var SEED = {
    '2026-11-21': ['어깨'],
    '2026-11-22': ['등'],
    '2026-11-23': ['가슴·이두'],
    '2026-11-24': ['등·삼두'],
    '2026-11-25': ['휴식'],
    '2026-11-26': ['휴식'],
    '2026-11-27': ['휴식']
  };

  /* --------------------------------------------------------------- helpers */

  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function keyOf(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function parseKey(k) {
    var p = k.split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }

  function todayKey() { return keyOf(new Date()); }

  function shiftDate(d, n) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  }

  function isWorkout(part) { return part !== '휴식'; }

  function hexA(hex, a) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return 'rgba(' + parseInt(h.slice(0, 2), 16) + ',' +
      parseInt(h.slice(2, 4), 16) + ',' + parseInt(h.slice(4, 6), 16) + ',' + a + ')';
  }

  function colorOf(part) {
    for (var i = 0; i < PARTS.length; i++) {
      if (PARTS[i].name === part) return PARTS[i].color;
    }
    if (EXTRA_COLORS[part]) return EXTRA_COLORS[part];
    var h = 0;
    for (var j = 0; j < part.length; j++) h = (h * 31 + part.charCodeAt(j)) >>> 0;
    return PALETTE[h % PALETTE.length];
  }

  function isBasePart(part) {
    for (var i = 0; i < PARTS.length; i++) if (PARTS[i].name === part) return true;
    return false;
  }

  function labelDate(k) {
    var d = parseKey(k);
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WEEKDAY[d.getDay()] + ')';
  }

  function shortDate(k) {
    var d = parseKey(k);
    return (d.getMonth() + 1) + '/' + d.getDate();
  }

  function relLabel(k) {
    var diff = Math.round((parseKey(k) - parseKey(todayKey())) / 86400000);
    if (diff === 0) return '오늘';
    if (diff === -1) return '어제';
    if (diff === 1) return '내일';
    if (diff < 0) return Math.abs(diff) + '일 전';
    return diff + '일 후';
  }

  /* ------------------------------------------------------------------ data */

  function emptyData() {
    return { version: 1, seeded: false, records: {} };
  }

  function normalize(input) {
    var out = emptyData();
    out.seeded = true;
    if (!input || typeof input !== 'object') return out;
    var src = (input.records && typeof input.records === 'object') ? input.records : null;
    if (!src && input.days && typeof input.days === 'object') src = input.days;
    if (!src) return out;

    Object.keys(src).forEach(function (key) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return;
      var v = src[key];
      var parts = [];
      var memo = '';

      if (Array.isArray(v)) {
        parts = v;
      } else if (typeof v === 'string') {
        parts = [v];
      } else if (v && typeof v === 'object') {
        parts = Array.isArray(v.parts) ? v.parts : (v.part ? [v.part] : []);
        memo = typeof v.memo === 'string' ? v.memo : '';
      }

      parts = parts
        .filter(function (p) { return typeof p === 'string' && p.trim(); })
        .map(function (p) { return p.trim().slice(0, 20); })
        .slice(0, 4);

      if (parts.length || memo) out.records[key] = { parts: parts, memo: memo };
    });

    return out;
  }

  function loadData() {
    var raw = null;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) { raw = null; }

    if (!raw) {
      var seeded = emptyData();
      seeded.seeded = true;
      Object.keys(SEED).forEach(function (k) {
        seeded.records[k] = { parts: SEED[k].slice(), memo: '' };
      });
      saveData(seeded);
      return seeded;
    }

    try {
      return normalize(JSON.parse(raw));
    } catch (e) {
      return emptyData();
    }
  }

  function saveData(d) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(d));
      return true;
    } catch (e) {
      showToast('저장 공간이 부족해 (내보내기로 백업해줘)');
      return false;
    }
  }

  /* ----------------------------------------------------------------- state */

  var state = {
    data: loadData(),
    selected: todayKey(),
    view: { y: 0, m: 0 },
    panelOpen: false
  };

  var autoOpenedFor = null;

  (function initView() {
    var d = parseKey(state.selected);
    state.view.y = d.getFullYear();
    state.view.m = d.getMonth();
  })();

  /* ------------------------------------------------------------ data utils */

  function partsOf(k) {
    var rec = state.data.records[k];
    return rec ? rec.parts.slice() : [];
  }

  function workoutPartsOf(k) {
    return partsOf(k).filter(isWorkout);
  }

  function hasRecord(k) {
    var rec = state.data.records[k];
    return !!(rec && (rec.parts.length || rec.memo));
  }

  /* 하루 기록 배열에서 뒤에서부터 훑어 '메인 분할'을 찾는다.
     복근·유산소만 있으면 null → 보조 부위가 다음 분할을 덮어쓰지 않는다 */
  function mappedPartOf(parts) {
    if (!parts) return null;
    for (var i = parts.length - 1; i >= 0; i--) {
      if (NEXT_MAP[parts[i]]) return parts[i];
    }
    return null;
  }

  function lastWorkoutBefore(k) {
    var keys = Object.keys(state.data.records).filter(function (x) { return x < k; }).sort();
    for (var i = keys.length - 1; i >= 0; i--) {
      var mapped = mappedPartOf(workoutPartsOf(keys[i]));
      if (mapped) return { date: keys[i], part: mapped };
    }
    return null;
  }

  function nextPartFor(k) {
    var own = mappedPartOf(workoutPartsOf(k));
    if (own) return NEXT_MAP[own];

    var last = lastWorkoutBefore(k);
    if (!last) return CYCLE[0];
    return NEXT_MAP[last.part] || CYCLE[0];
  }

  function cleanup(k) {
    var rec = state.data.records[k];
    if (rec && !rec.parts.length && !rec.memo) delete state.data.records[k];
  }

  /* ------------------------------------------------------------------- DOM */

  function $(id) { return document.getElementById(id); }

  var el = {
    topSub: $('topSub'),
    suggest: $('suggest'),
    suggestIco: $('suggestIco'),
    suggestTitle: $('suggestTitle'),
    suggestSub: $('suggestSub'),
    panel: document.querySelector('.panel'),
    selDate: $('selDate'),
    selRel: $('selRel'),
    clearDay: $('clearDay'),
    splitGrid: $('splitGrid'),
    moreBtn: $('moreBtn'),
    extra: $('extra'),
    extraChips: $('extraChips'),
    memoInput: $('memoInput'),
    status: $('status'),
    monthLabel: $('monthLabel'),
    days: $('days'),
    legend: $('legend'),
    statWeek: $('statWeek'),
    statMonth: $('statMonth'),
    statStreak: $('statStreak'),
    partStats: $('partStats'),
    toast: $('toast'),
    toastMsg: $('toastMsg'),
    toastUndo: $('toastUndo'),
    importFile: $('importFile')
  };

  /* ----------------------------------------------------------------- toast */

  var toastTimer = null;

  function hideToast() {
    el.toast.classList.remove('show');
  }

  function showToast(msg, undoFn) {
    if (!el) return;
    el.toastMsg.textContent = msg;

    if (undoFn) {
      el.toastUndo.hidden = false;
      el.toastUndo.onclick = function () {
        undoFn();
        hideToast();
      };
    } else {
      el.toastUndo.hidden = true;
      el.toastUndo.onclick = null;
    }

    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, undoFn ? 4200 : 1700);
  }

  /* ---------------------------------------------------------------- render */

  function renderAll() {
    renderTop();
    renderSuggest();
    renderPanel();
    renderCalendar();
    renderStats();
  }

  function renderTop() {
    var d = new Date();
    el.topSub.textContent = d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' +
      d.getDate() + '일 ' + WEEKDAY[d.getDay()] + '요일';
  }

  function renderSuggest() {
    var k = state.selected;
    var wp = workoutPartsOf(k);
    var isRest = partsOf(k).indexOf('휴식') >= 0;
    var next = nextPartFor(k);
    var last = lastWorkoutBefore(k);
    var title, sub;

    if (wp.length) {
      title = '이 날은 ' + wp.join(' · ');
      sub = '끝났으면 다음은 ' + next;
    } else if (isRest) {
      title = '이 날은 휴식';
      sub = '다음 차례는 ' + next;
    } else if (k === todayKey()) {
      title = '오늘은 ' + next + ' 어때?';
      sub = last ? '직전 ' + shortDate(last.date) + ' ' + last.part : '아직 기록이 없어 · ' + CYCLE[0] + '부터';
    } else {
      title = shortDate(k) + '엔 ' + next + ' 어때?';
      sub = last ? '직전 ' + shortDate(last.date) + ' ' + last.part : '아직 기록이 없어';
    }

    if (parseKey(k).getDay() === 0 && !wp.length && !isRest) {
      sub = '일요일은 휴식 권장 · ' + sub;
    }

    el.suggestTitle.textContent = title;
    el.suggestSub.textContent = sub;

    var accent = colorOf(wp.length ? wp[wp.length - 1] : next);
    el.suggest.style.borderColor = hexA(accent, 0.28);
    el.suggest.style.background =
      'linear-gradient(100deg, ' + hexA(accent, 0.17) + ', rgba(255,255,255,0.02) 62%), var(--card-2)';
    el.suggestIco.textContent = isRest ? 'z' : (wp.length ? '✓' : '→');
    el.suggestIco.style.background = hexA(accent, 0.22);
    el.suggestIco.style.color = accent;
  }

  function renderPanel() {
    var k = state.selected;
    var parts = partsOf(k);
    var next = nextPartFor(k);

    el.selDate.textContent = labelDate(k);
    el.selRel.textContent = relLabel(k);
    el.clearDay.hidden = !hasRecord(k);

    /* split buttons */
    el.splitGrid.innerHTML = '';

    PARTS.forEach(function (p) {
      var on = parts.indexOf(p.name) >= 0;
      var isNext = !on && p.name === next;

      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'split' + (on ? ' on' : '') + (isNext ? ' is-next' : '') +
        (p.name === '휴식' ? ' rest' : '');
      b.style.setProperty('--c', p.color);
      b.style.setProperty('--c-soft', hexA(p.color, 0.16));
      b.style.setProperty('--c-line', hexA(p.color, 0.55));
      b.dataset.part = p.name;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.setAttribute('aria-label', p.name + (on ? ' 기록됨, 누르면 해제' : ' 기록'));

      var dot = document.createElement('span');
      dot.className = 'dot';

      var lbl = document.createElement('span');
      lbl.className = 'lbl';
      lbl.textContent = p.name;

      b.appendChild(dot);
      b.appendChild(lbl);

      if (isNext) {
        var tag = document.createElement('span');
        tag.className = 'next-tag';
        tag.textContent = '추천';
        b.appendChild(tag);
      }

      b.addEventListener('click', function () { togglePart(p.name); });
      el.splitGrid.appendChild(b);
    });

    /* custom parts recorded for this day must stay visible/removable */
    var customOn = parts.filter(function (p) { return !isBasePart(p); });
    if (customOn.length && autoOpenedFor !== k) {
      autoOpenedFor = k;
      setPanelOpen(true);
    }

    /* extra chips */
    var extraNames = EXTRA_PARTS.slice();
    customOn.forEach(function (p) { if (extraNames.indexOf(p) < 0) extraNames.push(p); });

    el.extraChips.innerHTML = '';
    extraNames.forEach(function (name) {
      var on = parts.indexOf(name) >= 0;
      var c = colorOf(name);
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip' + (on ? ' on' : '');
      chip.style.setProperty('--c', c);
      chip.style.setProperty('--c-soft', hexA(c, 0.2));
      chip.style.setProperty('--c-line', hexA(c, 0.55));
      chip.dataset.part = name;
      chip.textContent = name;
      chip.setAttribute('aria-pressed', on ? 'true' : 'false');
      chip.addEventListener('click', function () { togglePart(name); });
      el.extraChips.appendChild(chip);
    });

    /* memo (don't fight the keyboard while typing) */
    var rec = state.data.records[k];
    if (document.activeElement !== el.memoInput) {
      el.memoInput.value = rec ? rec.memo : '';
    }

    /* status line */
    var memoTxt = rec && rec.memo ? ' · “' + rec.memo + '”' : '';
    if (parts.length) {
      el.status.textContent = '저장됨: ' + parts.join(' · ') + memoTxt;
      el.status.className = 'status has';
    } else {
      el.status.textContent = '아직 기록 없음 · 부위를 한 번 누르면 바로 저장돼';
      el.status.className = 'status';
    }
  }

  function renderCalendar() {
    var y = state.view.y;
    var m = state.view.m;
    var today = todayKey();

    el.monthLabel.textContent = y + '년 ' + (m + 1) + '월';

    var firstDow = new Date(y, m, 1).getDay();
    var daysInMonth = new Date(y, m + 1, 0).getDate();
    var prevDays = new Date(y, m, 0).getDate();
    var total = Math.ceil((firstDow + daysInMonth) / 7) * 7;

    el.days.innerHTML = '';

    for (var i = 0; i < total; i++) {
      var dateObj, dayNum, out = false;

      if (i < firstDow) {
        dayNum = prevDays - firstDow + i + 1;
        dateObj = new Date(y, m - 1, dayNum);
        out = true;
      } else if (i >= firstDow + daysInMonth) {
        dayNum = i - firstDow - daysInMonth + 1;
        dateObj = new Date(y, m + 1, dayNum);
        out = true;
      } else {
        dayNum = i - firstDow + 1;
        dateObj = new Date(y, m, dayNum);
      }

      var key = keyOf(dateObj);
      var parts = partsOf(key);
      var dow = dateObj.getDay();

      var cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'day' +
        (out ? ' out' : '') +
        (dow === 0 ? ' sun' : '') +
        (dow === 6 ? ' sat' : '') +
        (key === today ? ' today' : '') +
        (key === state.selected ? ' sel' : '');
      cell.dataset.date = key;
      cell.setAttribute('aria-label',
        (dateObj.getMonth() + 1) + '월 ' + dayNum + '일 ' + WEEKDAY[dow] + '요일' +
        (parts.length ? ', ' + parts.join(', ') : ', 기록 없음'));

      var num = document.createElement('span');
      num.className = 'dnum';
      num.textContent = String(dayNum);
      cell.appendChild(num);

      if (parts.length) {
        var dots = document.createElement('span');
        dots.className = 'dots';
        parts.slice(0, 3).forEach(function (p) {
          var d = document.createElement('span');
          d.className = 'dot';
          d.style.background = colorOf(p);
          dots.appendChild(d);
        });
        if (parts.length > 3) {
          var more = document.createElement('span');
          more.className = 'more';
          more.textContent = '+' + (parts.length - 3);
          dots.appendChild(more);
        }
        cell.appendChild(dots);
      }

      cell.addEventListener('click', function () { selectDate(this.dataset.date, true); });
      el.days.appendChild(cell);
    }

    renderLegend();
  }

  function renderLegend() {
    var used = {};
    Object.keys(state.data.records).forEach(function (k) {
      state.data.records[k].parts.forEach(function (p) { used[p] = (used[p] || 0) + 1; });
    });

    var names = PARTS.map(function (p) { return p.name; });
    Object.keys(used).forEach(function (p) { if (names.indexOf(p) < 0) names.push(p); });

    el.legend.innerHTML = '';
    names.slice(0, 9).forEach(function (name) {
      var item = document.createElement('span');
      item.className = 'item';
      var dot = document.createElement('span');
      dot.className = 'dot';
      dot.style.background = colorOf(name);
      var txt = document.createElement('span');
      txt.textContent = name;
      item.appendChild(dot);
      item.appendChild(txt);
      el.legend.appendChild(item);
    });
  }

  function renderStats() {
    var today = parseKey(todayKey());
    var monday = shiftDate(today, -((today.getDay() + 6) % 7));

    var weekCount = 0;
    for (var i = 0; i < 7; i++) {
      var k = keyOf(shiftDate(monday, i));
      if (workoutPartsOf(k).length) weekCount++;
    }

    var y = today.getFullYear();
    var m = today.getMonth();
    var monthDays = 0;
    var counts = {};
    var dim = new Date(y, m + 1, 0).getDate();

    for (var d = 1; d <= dim; d++) {
      var key = keyOf(new Date(y, m, d));
      var wp = workoutPartsOf(key);
      if (wp.length) {
        monthDays++;
        wp.forEach(function (p) { counts[p] = (counts[p] || 0) + 1; });
      }
    }

    var streak = 0;
    var cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    if (!workoutPartsOf(keyOf(cursor)).length) cursor = shiftDate(cursor, -1);
    while (workoutPartsOf(keyOf(cursor)).length) {
      streak++;
      cursor = shiftDate(cursor, -1);
    }

    el.statWeek.textContent = String(weekCount);
    el.statMonth.textContent = String(monthDays);
    el.statStreak.textContent = String(streak);

    el.partStats.innerHTML = '';
    var rows = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; });

    if (!rows.length) {
      var p = document.createElement('p');
      p.className = 'part-empty';
      p.textContent = '이번 달 부위별 기록이 아직 없어';
      el.partStats.appendChild(p);
      return;
    }

    var max = counts[rows[0]];
    rows.slice(0, 6).forEach(function (name) {
      var row = document.createElement('div');
      row.className = 'pstat';

      var dot = document.createElement('span');
      dot.className = 'dot';
      dot.style.background = colorOf(name);

      var bar = document.createElement('span');
      bar.className = 'bar';
      bar.style.setProperty('--c', colorOf(name));
      var fill = document.createElement('span');
      fill.style.width = Math.max(8, Math.round((counts[name] / max) * 100)) + '%';
      bar.appendChild(fill);

      var label = document.createElement('span');
      label.className = 'pname';
      label.textContent = name;

      var n = document.createElement('span');
      n.className = 'n';
      n.textContent = counts[name] + '회';

      row.appendChild(dot);
      row.appendChild(label);
      row.appendChild(bar);
      row.appendChild(n);
      el.partStats.appendChild(row);
    });
  }

  /* --------------------------------------------------------------- actions */

  function bumpPanel() {
    el.panel.classList.add('flash');
    setTimeout(function () { el.panel.classList.remove('flash'); }, 260);
    if (navigator.vibrate) { try { navigator.vibrate(8); } catch (e) {} }
  }

  function togglePart(name) {
    var k = state.selected;
    var rec = state.data.records[k];

    if (!rec) {
      rec = { parts: [], memo: '' };
      state.data.records[k] = rec;
    }

    var idx = rec.parts.indexOf(name);
    var added;

    if (idx >= 0) {
      rec.parts.splice(idx, 1);
      added = false;
    } else {
      if (name === '휴식') {
        rec.parts = ['휴식'];
      } else {
        rec.parts = rec.parts.filter(function (p) { return p !== '휴식'; });
        rec.parts.push(name);
      }
      added = true;
    }

    cleanup(k);
    saveData(state.data);
    renderAll();
    bumpPanel();
    showToast(added ? name + ' 기록' : name + ' 해제');
  }

  function selectDate(key, scroll) {
    state.selected = key;
    var d = parseKey(key);

    if (d.getFullYear() !== state.view.y || d.getMonth() !== state.view.m) {
      state.view.y = d.getFullYear();
      state.view.m = d.getMonth();
    }

    renderAll();

    if (scroll) {
      try {
        el.panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } catch (e) {
        el.panel.scrollIntoView();
      }
    }
  }

  function clearDay() {
    var k = state.selected;
    var rec = state.data.records[k];
    if (!rec) return;

    var backup = { parts: rec.parts.slice(), memo: rec.memo };
    delete state.data.records[k];
    saveData(state.data);
    renderAll();

    showToast('이 날 기록 삭제', function () {
      state.data.records[k] = backup;
      saveData(state.data);
      renderAll();
      showToast('되돌렸어');
    });
  }

  function setPanelOpen(open) {
    state.panelOpen = open;
    el.moreBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    el.extra.hidden = !open;
    if (!open && document.activeElement === el.memoInput) el.memoInput.blur();
  }

  function shiftMonth(delta) {
    var d = new Date(state.view.y, state.view.m + delta, 1);
    state.view.y = d.getFullYear();
    state.view.m = d.getMonth();
    renderCalendar();
  }

  function goToday() {
    state.selected = todayKey();
    var d = parseKey(state.selected);
    state.view.y = d.getFullYear();
    state.view.m = d.getMonth();
    renderAll();
    showToast('오늘로 이동');
  }

  /* -------------------------------------------------------- export/import */

  function exportJson() {
    var payload = {
      app: 'onetap-workout',
      version: 1,
      exportedAt: new Date().toISOString(),
      records: state.data.records
    };

    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'workout-backup-' + todayKey() + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);

    showToast('JSON 파일로 내보냈어');
  }

  function importJson(file) {
    var reader = new FileReader();

    reader.onload = function () {
      var parsed;
      try {
        parsed = JSON.parse(String(reader.result));
      } catch (e) {
        showToast('JSON 파일을 읽을 수 없어');
        return;
      }

      var incoming = normalize(parsed);
      var keys = Object.keys(incoming.records);
      if (!keys.length) {
        showToast('가져올 기록이 없어');
        return;
      }

      var added = 0;
      var replaced = 0;
      keys.forEach(function (k) {
        if (state.data.records[k]) replaced++;
        else added++;
        state.data.records[k] = incoming.records[k];
      });

      state.data.seeded = true;
      saveData(state.data);
      renderAll();
      showToast(keys.length + '일 기록 가져옴' + (replaced ? ' (' + replaced + '일 덮어씀)' : ''));
    };

    reader.onerror = function () { showToast('파일을 읽지 못했어'); };
    reader.readAsText(file);
  }

  /* ------------------------------------------------------------------ init */

  $('todayJump').addEventListener('click', goToday);
  $('prevMonth').addEventListener('click', function () { shiftMonth(-1); });
  $('nextMonth').addEventListener('click', function () { shiftMonth(1); });
  el.clearDay.addEventListener('click', clearDay);
  el.moreBtn.addEventListener('click', function () { setPanelOpen(!state.panelOpen); });

  var memoTimer = null;
  el.memoInput.addEventListener('input', function () {
    var k = state.selected;
    clearTimeout(memoTimer);
    memoTimer = setTimeout(function () {
      var rec = state.data.records[k];
      if (!rec) {
        if (!el.memoInput.value.trim()) return;
        rec = { parts: [], memo: '' };
        state.data.records[k] = rec;
      }
      rec.memo = el.memoInput.value.trim().slice(0, 60);
      cleanup(k);
      saveData(state.data);
      renderCalendar();
      var parts = partsOf(k);
      el.status.textContent = parts.length
        ? '저장됨: ' + parts.join(' · ') + (rec.memo ? ' · “' + rec.memo + '”' : '')
        : (rec.memo ? '메모: “' + rec.memo + '”' : '아직 기록 없음 · 부위를 한 번 누르면 바로 저장돼');
      el.status.className = parts.length || rec.memo ? 'status has' : 'status';
      el.clearDay.hidden = !hasRecord(k);
    }, 300);
  });

  $('exportBtn').addEventListener('click', exportJson);
  $('importBtn').addEventListener('click', function () { el.importFile.click(); });
  el.importFile.addEventListener('change', function () {
    if (this.files && this.files[0]) importJson(this.files[0]);
    this.value = '';
  });

  /* keep dates honest if the tab is left open past midnight */
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) {
      renderTop();
      renderCalendar();
      renderStats();
    }
  });

  setPanelOpen(partsOf(state.selected).some(function (p) { return !isBasePart(p); }));
  renderAll();

  /* exposed for automated checks */
  window.__workoutApp = {
    getData: function () { return JSON.parse(JSON.stringify(state.data)); },
    getSelected: function () { return state.selected; },
    getView: function () { return { y: state.view.y, m: state.view.m }; },
    storageKey: STORAGE_KEY
  };
})();
