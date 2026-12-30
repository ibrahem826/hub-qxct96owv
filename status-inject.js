/* Sending status + "open in Gmail" for the dashboards.
   Injected by the hub shell into each dashboard iframe (same origin), so every dashboard
   gets the same behaviour without touching its own HTML.
   Status lives in the shell's localStorage store, reached through parent.__hubStatus. */
(function () {
  if (window.__stReady) return;
  window.__stReady = 1;

  var DOM = window.__DOM || '';
  var P = window.parent && window.parent.__hubStatus;
  if (!P || !DOM) return;

  try { if (window.parent && window.parent.__installBrief) window.parent.__installBrief(window) } catch (e) {}
  var LABELS = ['لم يُرسل', 'اتبعت', 'متابعة 1', 'متابعة 2', 'متابعة 3', 'رد', 'رفض'];
  var filter = -1; /* -1 = every state */

  var CSS = ''
    + '.stchip{display:inline-flex;align-items:center;gap:6px;height:27px;padding:0 10px;border-radius:9px;'
    + 'border:1px solid var(--line2);background:#fff;color:var(--text);font:inherit;font-size:11.5px;font-weight:600;'
    + 'cursor:pointer;font-family:inherit;line-height:1;white-space:nowrap}'
    + '.stchip:before{content:"";width:7px;height:7px;border-radius:50%;background:#b9b2a4;flex:0 0 auto}'
    + '.stchip.s1:before{background:#3b6fb0}.stchip.s2:before{background:#8a6a2f}.stchip.s3:before{background:#a9854b}'
    + '.stchip.s4:before{background:#c08a2e}.stchip.s5:before{background:#1f6b45}.stchip.s6:before{background:#8f2626}'
    + '.stchip.s1{border-color:#c9d8ea;background:#f2f6fb}.stchip.s5{border-color:#bfe0cf;background:#f1f9f4}'
    + '.stchip.s6{border-color:#eccccc;background:#fbf3f3}'
    + '.stbar{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}'
    + '.stbar .stchip{height:30px}'
    + '.stchip.todo:before{background:#b9b2a4}'
    + '.stchip.done{border-color:#bfe0cf;background:#f1f9f4;color:#1f6b45}'
    + '.stchip.done:before{background:#1f6b45}'
    + '.briefbtn{display:inline-flex;align-items:center;height:27px;padding:0 10px;margin-inline-start:6px;border-radius:9px;'
    + 'border:1px solid #d9c79b;background:#fbf6ea;color:#6b5320;font:inherit;font-size:11.5px;font-weight:800;cursor:pointer;font-family:inherit}'
    + '.briefbtn:hover{background:#f6eed9}'
    + '.stbar .stchip.on{border-color:var(--gold);background:var(--gold-soft);box-shadow:inset 0 0 0 1px var(--gold)}'
    + '.stn{font-variant-numeric:tabular-nums;color:var(--muted);font-weight:700}'
    + '.stcell{grid-row:8!important;grid-column:1/-1!important;margin-top:4px;justify-content:flex-start!important}'
    + '.stcell:before{content:none!important}'
    + '.acchead .stchip{height:24px;font-size:11px}'
    + '.mh .gm{border:1px solid var(--line2);background:#fff;border-radius:8px;height:28px;padding:0 10px;'
    + 'font-size:11.5px;cursor:pointer;font-family:inherit;color:var(--text);margin-inline-start:auto}'
    + '.mh .gm:hover{background:var(--paper)}'
    + '.mh{display:flex;gap:8px;align-items:center}';

  function style() {
    if (document.getElementById('hubStCss')) return;
    var st = document.createElement('style');
    st.id = 'hubStCss';
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  function label(i) { return LABELS[i] || LABELS[0]; }

  function chip(name, small) {
    var s = P.get(DOM, name);
    var done = s !== 0;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'stchip ' + (done ? 'done' : 'todo');
    b.textContent = done ? 'اتكلمت ✓' : 'لسه متكلمتش';
    b.title = 'حالة التواصل (تسجيل يدوي) — اضغط للتغيير';
    b.onclick = function (ev) {
      ev.stopPropagation();
      P.put(DOM, name, P.get(DOM, name) === 0 ? 1 : 0);
      paint();
      decorateModal();
    };
    return b;
  }

  function names() {
    var out = [];
    var rows = document.querySelectorAll('#rows tr');
    for (var i = 0; i < rows.length; i++) {
      var co = rows[i].querySelector('.co');
      if (co) out.push(co.textContent.trim());
    }
    return out;
  }

  function counts() {
    var c = [0, 0, 0, 0, 0, 0, 0];
    var list = names();
    for (var i = 0; i < list.length; i++) c[P.get(DOM, list[i])]++;
    return { c: c, total: list.length };
  }

  function bar() {
    var host = document.querySelector('#rows');
    if (!host) return;
    var tw = host.closest('.tw') || host;
    var box = document.getElementById('hubStBar');
    if (!box) {
      box = document.createElement('div');
      box.id = 'hubStBar';
      box.className = 'stbar';
      tw.parentNode.insertBefore(box, tw);
    }
    var k = counts();
    var doneN = 0; for (var q = 1; q < k.c.length; q++) doneN += k.c[q];
    var html = '';
    html += '<button type="button" class="stchip todo' + (filter === 0 ? ' on' : '') + '" data-stf="0">لسه متكلمتش <span class="stn">' + k.c[0] + '</span></button>';
    html += '<button type="button" class="stchip done' + (filter === 1 ? ' on' : '') + '" data-stf="1">اتكلمت <span class="stn">' + doneN + '</span></button>';
    html += '<button type="button" class="stchip' + (filter === -1 ? ' on' : '') + '" data-stf="-1">الكل <span class="stn">' + k.total + '</span></button>';
    box.innerHTML = html;
    var btns = box.querySelectorAll('[data-stf]');
    for (var j = 0; j < btns.length; j++) {
      btns[j].onclick = function () {
        var v = +this.getAttribute('data-stf');
        filter = (filter === v) ? -1 : v;
        applyFilter();
        bar();
      };
    }
  }

  function applyFilter() {
    var rows = document.querySelectorAll('#rows tr');
    for (var i = 0; i < rows.length; i++) {
      var co = rows[i].querySelector('.co');
      if (!co) continue;
      var s = P.get(DOM, co.textContent.trim());
      var show = (filter === -1) || (filter === 1 ? s !== 0 : s === 0);
      rows[i].style.display = show ? '' : 'none';
      if (show && !rows[i].classList.contains('m-in')) rows[i].classList.add('m-in');
    }
  }

  function paint() {
    style();
    var rows = document.querySelectorAll('#rows tr');
    for (var i = 0; i < rows.length; i++) {
      var co = rows[i].querySelector('.co');
      if (!co) continue;
      var name = co.textContent.trim();
      var cell = rows[i].querySelector('.stcell');
      if (!cell) {
        cell = document.createElement('td');
        cell.className = 'stcell';
        cell.setAttribute('data-l', 'الحالة');
        rows[i].appendChild(cell);
      }
      cell.innerHTML = '';
      cell.appendChild(chip(name));
      var bb = document.createElement('button');
      bb.type = 'button';
      bb.className = 'briefbtn';
      bb.textContent = 'انسخ البريف';
      bb.title = 'ينسخ بريف كامل جاهز للصق — مفيش إرسال من الموقع';
      bb.onclick = function (ev) {
        ev.stopPropagation();
        var ok = false;
        try { ok = (typeof window.__briefFor === 'function' ? window.__briefFor(name) : window.parent.__hubBrief(DOM, name)) === true } catch (e) { ok = false }
        var old = bb.textContent;
        bb.textContent = ok ? 'اتنسخ ✓' : 'مش متاح';
        setTimeout(function () { bb.textContent = old }, 2200);
      };
      cell.appendChild(bb);
    }
    bar();
    applyFilter();
  }

  /* the outreach goes out from Nicole's account, so compose opens on it when it is
     signed in to this browser; if it is not, Gmail falls back to the signed-in account. */
  var GMAIL_ACCOUNT = 'niicolee.r1@gmail.com';

  /* only a real address can be a recipient: the dashboards also carry placeholders
     such as "غير مؤكد — لا بريد منشور" or "—", and those must not reach the To: field. */
  function goodEmail(v) {
    v = String(v || '').trim();
    if (!v || v === '—' || v === '-') return '';
    return /^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(v) ? v : '';
  }

  function openGmail(to, su, body) {
    var u = 'https://mail.google.com/mail/?view=cm&fs=1'
      + '&to=' + encodeURIComponent(to || '')
      + '&su=' + encodeURIComponent(su || '')
      + '&body=' + encodeURIComponent(body || '')
      + '&authuser=' + encodeURIComponent(GMAIL_ACCOUNT);
    var w = window.open(u, '_blank');
    if (w) { try { w.opener = null } catch (e) {} }
  }
  window.__hubGmail = openGmail;

  /* DATA is declared with const in the dashboard's own script, so it is not on window:
     reach it through the shared global lexical scope instead. */
  function dataList() {
    try { if (typeof DATA !== 'undefined' && DATA) return DATA } catch (e) {}
    return window.DATA || [];
  }

  function msgsFor(name) {
    var D = dataList();
    for (var i = 0; i < D.length; i++) if (D[i].name === name) return D[i];
    return null;
  }

  function decorateModal() {
    var md = document.getElementById('md');
    var ov = document.getElementById('ov');
    if (!md || !ov || !ov.classList.contains('open')) return;
    var accs = md.querySelectorAll('.acc');
    for (var i = 0; i < accs.length; i++) {
      var acc = accs[i];
      var nameEl = acc.querySelector('.accname');
      if (!nameEl) continue;
      var name = nameEl.textContent.trim();
      var head = acc.querySelector('.acchead');
      if (head && !head.querySelector('.stchip')) {
        head.appendChild(chip(name));
        head.style.display = 'flex';
        head.style.alignItems = 'center';
        head.style.gap = '10px';
      }
      (function (cc) {
        if (!cc) return;
        var arr = (typeof window.msgsOf === 'function') ? window.msgsOf(cc) : [];
        var sig = '';
        try { if (typeof SIG !== 'undefined' && SIG) sig = SIG } catch (e) {}
        var blocks = acc.querySelectorAll('.m');
        for (var k = 0; k < blocks.length; k++) {
          var h = blocks[k].querySelector('.mh');
          if (!h || h.querySelector('.gm')) continue;
          (function (idx) {
            var m = arr[idx] || {};
            var subj = m.s || ('Re: ' + ((arr[0] && arr[0].s) || ''));
            var raw = String(m.b || '');
            /* most stored bodies already end with the signature: never print it twice */
            var body = raw + (sig && raw.indexOf('Reply stop to opt out.') < 0 ? ('\n\n' + sig) : '');
            var g = document.createElement('button');
            g.type = 'button';
            g.className = 'gm';
            g.textContent = 'افتح في Gmail';
            var to = goodEmail(cc.email);
            g.title = to ? ('إلى ' + to) : 'مفيش إيميل مؤكد لهذه الشركة';
            g.onclick = function (ev) {
              ev.stopPropagation();
              var t = goodEmail(cc.email);
              if (!t) { alert('مفيش إيميل مؤكد لهذه الشركة — القناة لينكد إن أو نموذج الموقع.'); return; }
              openGmail(t, subj, body);
            };
            h.appendChild(g);
          })(k);
        }
      })(msgsFor(name));
    }
  }

  /* The shell's top bar already shows the domain, so the dashboard's own title block
     ("— ملف البيع (V4)" + the metadata line) is redundant. The verdict sentence some
     dashboards carry is kept: it is the one thing on that line that is not metadata. */
  function tidyHeader() {
    var h1 = document.querySelector('header h1');
    if (h1) h1.style.display = 'none';
    var p = document.querySelector('header > p');
    if (!p) return;
    var txt = p.textContent || '';
    var k = txt.indexOf('حكم صريح');
    if (k >= 0) {
      p.textContent = txt.slice(k).trim();
      p.style.fontSize = '12px';
      p.style.color = 'var(--muted)';
      p.style.margin = '2px 0 0';
    } else {
      p.style.display = 'none';
    }
  }

  function boot() {
    style();
    tidyHeader();
    paint();
    var md = document.getElementById('md');
    if (md) {
      new MutationObserver(function () { decorateModal() }).observe(md, { childList: true });
    }
    var ov = document.getElementById('ov');
    if (ov) {
      new MutationObserver(function () { decorateModal() }).observe(ov, { attributes: true, attributeFilter: ['class'] });
    }
    /* the dashboard re-renders #rows on search/filter: repaint the chips */
    var rows = document.getElementById('rows');
    if (rows) {
      new MutationObserver(function () { setTimeout(paint, 30) }).observe(rows, { childList: true });
    }
    document.addEventListener('hubstatus', function () { paint(); decorateModal(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
