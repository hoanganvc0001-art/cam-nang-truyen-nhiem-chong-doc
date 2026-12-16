// Tìm kiếm không dấu ở trang chủ; nút hiện câu gốc tiếng Anh ở từng bài.
(function () {
  const bo = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const gocSite = () => new URL('../../', document.querySelector('script[src*="app.js"]').src);
  let chiMuc = null;
  // Mục của bài theo đường dẫn: [tiền tố, nhãn, lớp màu]
  const MUC = [['chong-doc/', 'Chống độc', 'cd'], ['truyen-nhiem/', 'Truyền nhiễm', 'tn']];

  // Chỉ mục tìm kiếm (search/tim.json) được mã hoá bằng mật khẩu; dùng mật khẩu đã nhớ trên máy sau khi mở khoá
  function napChiMuc() {
    if (chiMuc) return chiMuc;
    const b = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
    let mk = '';
    try { mk = (JSON.parse(localStorage.getItem('encryptcontent_credentials') || sessionStorage.getItem('encryptcontent_credentials')) || {}).password || ''; } catch (e) {}
    if (!mk || !window.crypto || !crypto.subtle) return Promise.resolve(null);
    chiMuc = fetch(new URL('search/tim.json', gocSite())).then(r => r.json()).then(async d => {
      const k0 = await crypto.subtle.importKey('raw', new TextEncoder().encode(mk), 'PBKDF2', false, ['deriveKey']);
      const k = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b(d.s), iterations: d.n, hash: 'SHA-256' }, k0, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      const ro = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b(d.i) }, k, b(d.c));
      return JSON.parse(new TextDecoder().decode(ro)).map(m => ({ ...m, bt: bo(m.t), bh: bo(m.h), bx: bo(m.x) }));
    }).catch(() => { chiMuc = null; return null; });
    return chiMuc;
  }

  // Đoạn trích quanh từ khoá đầu tiên, tô đậm mọi từ khoá (bo() giữ nguyên độ dài chuỗi NFC)
  function trich(x, bx, tu) {
    let p = -1;
    tu.forEach(t => { const i = bx.indexOf(t); if (i >= 0 && (p < 0 || i < p)) p = i; });
    const a = Math.max(0, p - 50), z = Math.min(x.length, (p < 0 ? 0 : p) + 130);
    const s = x.slice(a, z), bs = bx.slice(a, z);
    const dau = [];
    tu.forEach(t => { let i = bs.indexOf(t); while (i >= 0) { dau.push([i, i + t.length]); i = bs.indexOf(t, i + t.length); } });
    dau.sort((m, n) => m[0] - n[0]);
    let kq = '', c = 0;
    dau.forEach(([i, j]) => { if (i < c) return; kq += esc(s.slice(c, i)) + '<mark>' + esc(s.slice(i, j)) + '</mark>'; c = j; });
    kq += esc(s.slice(c));
    return (a > 0 ? '…' : '') + kq + (z < x.length ? '…' : '');
  }

  function timKiem(ds, q) {
    const tu = q.split(/\s+/).filter(Boolean);
    const kq = [];
    ds.forEach(m => {
      const tat = m.bt + ' ' + m.bh + ' ' + m.bx;
      if (!tu.every(t => tat.includes(t))) return;
      let d = 0;
      tu.forEach(t => { if (m.bt.includes(t)) d += 10; if (m.bh.includes(t)) d += 6; if (m.bx.includes(t)) d += 1; });
      if (m.bh.includes(q) || m.bt.includes(q)) d += 8;
      kq.push({ m, d });
    });
    return { tu, kq: kq.sort((a, b) => b.d - a.d) };
  }

  function trangChu() {
    const o = document.getElementById('tim-o');
    if (!o || o.dataset.san) return;
    o.dataset.san = '1';
    // Kết quả xem trước ngay dưới ô tìm
    const hop = document.createElement('div');
    hop.className = 'tim-kq';
    hop.id = 'tim-kq';
    hop.hidden = true;
    hop.setAttribute('role', 'listbox');
    o.setAttribute('aria-controls', 'tim-kq');
    o.after(hop);
    let ds = null;
    Promise.resolve(napChiMuc()).then(j => { if (j) { ds = j; chay(); } });
    function chay() {
      const q = bo(o.value.trim());
      if (q.length < 2) { hop.hidden = true; hop.innerHTML = ''; return; }
      if (!ds) {
        hop.innerHTML = '<p class="tim-kq-trong">Đang tải chỉ mục… (cần mở khoá bằng mật khẩu trước)</p>';
        hop.hidden = false;
        return;
      }
      const { tu, kq } = timKiem(ds, q);
      // Gộp theo bài: mỗi bài đúng một dòng, chỉ hiện tên bài (không hiện đoạn trích bên trong).
      // Nếu từ khoá trùng tên một mục trong bài (mà không trùng tên bài) thì dẫn thẳng tới mục đó và ghi tên mục.
      const bai = new Map();
      kq.forEach(({ m }) => {
        const u = m.u.split('#')[0];
        const trungTen = tu.every(t => m.bt.includes(t));
        const trungMuc = !trungTen && m.h && tu.every(t => m.bh.includes(t));
        const cu = bai.get(u);
        if (!cu) bai.set(u, { m, trungTen, muc: trungMuc ? m : null });
        else { if (trungTen) cu.trungTen = true; if (trungMuc && !cu.muc) cu.muc = m; }
      });
      const ds2 = [...bai.entries()].sort((a, b) => (b[1].trungTen - a[1].trungTen) || (!!b[1].muc - !!a[1].muc));
      if (!ds2.length) {
        hop.innerHTML = '<p class="tim-kq-trong">Chưa tìm thấy bài nào có “' + esc(o.value.trim()) + '”. Thử từ khác hoặc gõ ngắn hơn.</p>';
      } else {
        hop.innerHTML = '<p class="tim-kq-dem">' + ds2.length + ' bài phù hợp</p>' +
          ds2.map(([u, b]) => {
            const muc = MUC.find(x => u.startsWith(x[0])) || ['', 'Khác', 'khac'];
            const dich = !b.trungTen && b.muc ? b.muc.u : u;
            return '<a class="kq kq-' + muc[2] + '" role="option" href="' + esc(new URL(dich, gocSite()).href) + '">' +
              '<span class="kq-chu"><span class="kq-ten">' + trich(b.m.t, b.m.bt, tu) + '</span>' +
              (!b.trungTen && b.muc ? '<span class="kq-muc">Mục: ' + trich(b.muc.h, b.muc.bh, tu) + '</span>' : '') + '</span>' +
              '<span class="kq-nhan">' + muc[1] + '</span></a>';
          }).join('');
      }
      hop.hidden = false;
    }
    o.addEventListener('input', chay);
    o.addEventListener('focus', chay);
    o.addEventListener('keydown', e => {
      if (e.key === 'Escape') { o.value = ''; chay(); }
      if (e.key === 'Enter') { const a = hop.querySelector('a.kq'); if (a && !hop.hidden) { e.preventDefault(); a.click(); } }
    });
    // Mở từ nút tìm ở đầu trang bài: đặt con trỏ vào ô tìm
    if (location.hash === '#tim' && matchMedia('(min-width:45em)').matches) o.focus();
    chay();
  }



  // Nút "Mã QR / PDF": đưa lên cùng dòng tên bài, bấm mở thẻ QR
  const goc = () => new URL('../', document.querySelector('script[src*="app.js"]').src);
  function nutQR() {
    const nut = document.querySelector('.md-content .nut-qr');
    if (!nut || nut.dataset.san) return;
    nut.dataset.san = '1';
    const h1 = document.querySelector('.md-content h1');
    if (h1) { h1.classList.add('co-nut'); h1.append(nut); }
    nut.addEventListener('click', () => moThe(new URL(nut.dataset.pdf, location.href).href, nut.dataset.ten));
  }
  function veQR(url, o) {
    const q = qrcode(0, 'M'); q.addData(url); q.make();
    const n = q.getModuleCount(), s = Math.floor(o.size / (n + 8)), w = s * (n + 8);
    const c = document.createElement('canvas'); c.width = c.height = w;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, w); x.fillStyle = '#042C53';
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect((k + 4) * s, (r + 4) * s, s, s);
    return c;
  }
  function chu(x, t, cx, y, max, lh) {
    const tu = t.split(' '); let d = '', ys = [];
    tu.forEach(w => { const th = d ? d + ' ' + w : w; if (x.measureText(th).width > max && d) { ys.push(d); d = w; } else d = th; });
    ys.push(d); ys.forEach((l, i) => x.fillText(l, cx, y + i * lh)); return y + ys.length * lh;
  }
  function taiPNG(url, ten, dau) {
    const W = 800, H = 1040, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#85B7EB'; x.lineWidth = 4; x.strokeRect(2, 2, W - 4, H - 4);
    x.drawImage(dau, 40, 40, 96, 96);
    x.fillStyle = '#042C53'; x.font = '600 34px "Be Vietnam Pro", Arial, sans-serif'; x.textAlign = 'center';
    const y = chu(x, ten, W / 2, 200, W - 120, 46);
    const qr = veQR(url, { size: 560 }); x.drawImage(qr, (W - 560) / 2, y + 20, 560, 560);
    x.fillStyle = '#185FA5'; x.font = '24px "Be Vietnam Pro", Arial, sans-serif';
    x.fillText('Quét để mở bản PDF', W / 2, y + 620);
    x.fillStyle = '#042C53'; x.font = '600 22px "Be Vietnam Pro", Arial, sans-serif'; x.fillText('Made by JSP', W / 2, H - 40);
    c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'QR - ' + ten + '.png'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }, 'image/png');
  }
  function moThe(url, ten) {
    const dauSrc = new URL('xuat/jsp-chu-ky.svg', goc()).href;
    const nen = document.createElement('div'); nen.className = 'qr-nen';
    nen.innerHTML = '<div class="qr-the" role="dialog" aria-modal="true" aria-label="Mã QR"><img class="qr-dau" alt="JSP" width="48" height="48"><b class="qr-ten"></b><div class="qr-ma"></div><p class="qr-phu">Quét để mở bản PDF</p><div class="qr-nut"><button class="md-button md-button--primary" data-a="png">Tải thẻ PNG</button><a class="md-button" target="_blank" rel="noopener">Mở PDF</a><button class="md-button" data-a="dong">Đóng</button></div></div>';
    nen.querySelector('.qr-dau').src = dauSrc;
    nen.querySelector('.qr-ten').textContent = ten;
    nen.querySelector('a').href = url;
    nen.querySelector('.qr-ma').append(veQR(url, { size: 260 }));
    const dong = () => { nen.remove(); document.removeEventListener('keydown', esc); };
    const esc = e => { if (e.key === 'Escape') dong(); };
    nen.addEventListener('click', e => { if (e.target === nen || e.target.dataset.a === 'dong') dong(); });
    nen.querySelector('[data-a=png]').addEventListener('click', () => { const i = new Image(); i.onload = () => taiPNG(url, ten, i); i.src = dauSrc; });
    document.addEventListener('keydown', esc);
    document.body.append(nen);
    nen.querySelector('[data-a=png]').focus();
  }

  // Nút kính lúp ở đầu trang (trừ trang chủ): quay về ô tìm
  function nutTim() {
    const dau = document.querySelector('.md-header__inner');
    if (!dau || dau.querySelector('.nut-tim') || document.querySelector('.tc-dau')) return;
    const a = document.createElement('a');
    a.className = 'md-header__button nut-tim';
    a.href = new URL('#tim', gocSite()).href;
    a.title = a.ariaLabel = 'Tìm kiếm';
    a.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" d="M9.5 3A6.5 6.5 0 0 1 16 9.5c0 1.61-.59 3.09-1.56 4.23l.27.27h.79l5 5-1.5 1.5-5-5v-.79l-.27-.27A6.52 6.52 0 0 1 9.5 16 6.5 6.5 0 0 1 3 9.5 6.5 6.5 0 0 1 9.5 3m0 2C7 5 5 7 5 9.5S7 14 9.5 14 14 12 14 9.5 12 5 9.5 5z"/></svg>';
    dau.append(a);
  }

  // Nút chỉnh cỡ chữ góc dưới trái (nhớ trên máy). Bậc 0 = mặc định, mỗi bậc 10%
  function nutCoChu() {
    if (document.querySelector('.co-chu')) return;
    const dat = n => {
      n = Math.max(-2, Math.min(5, n));
      try { localStorage.setItem('co-chu', n); } catch (e) {}
      document.documentElement.style.setProperty('--co', 1 + n / 10);
      return n;
    };
    let n = 0;
    try { n = parseInt(localStorage.getItem('co-chu') || '0', 10) || 0; } catch (e) {}
    const hop = document.createElement('div');
    hop.className = 'co-chu';
    hop.setAttribute('role', 'group');
    hop.setAttribute('aria-label', 'Cỡ chữ');
    hop.innerHTML = '<button type="button" data-d="-1" aria-label="Giảm cỡ chữ">A<sup>−</sup></button><button type="button" data-d="0" aria-label="Cỡ chữ mặc định" class="co-goc">Aa</button><button type="button" data-d="1" aria-label="Tăng cỡ chữ">A<sup>+</sup></button>';
    hop.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const d = +b.dataset.d; n = dat(d === 0 ? 0 : n + d);
    });
    document.body.append(hop);
  }

  // Mục lục từng bài: hộp "Mục lục" đầu bài + nút nổi mở bảng mục lục (dùng được trên điện thoại)
  function mucLuc() {
    const nd = document.querySelector('.md-content__inner');
    if (nd && nd.querySelector('.muc-luc')) return;
    // Trang mới (điều hướng tức thì): bỏ nút/bảng của trang trước
    document.querySelectorAll('.nut-ml, .ml-nen').forEach(x => x.remove());
    if (!nd || document.querySelector('.tc-dau') || !nd.querySelector('.nut-qr')) return;
    const tieu = [...nd.querySelectorAll('h2[id], h3[id]')].filter(h => !h.closest('.muc-luc, .nguon-bai'));
    if (tieu.length < 2) return;
    const ten = h => [...h.childNodes].filter(n => !(n.classList && n.classList.contains('headerlink'))).map(n => n.textContent).join('').trim();
    const ds = '<ol>' + tieu.map(h => '<li class="ml-' + h.tagName.toLowerCase() + '"><a href="#' + encodeURIComponent(h.id) + '">' + esc(ten(h)) + '</a></li>').join('') + '</ol>';
    const hop = document.createElement('details');
    hop.className = 'muc-luc';
    hop.innerHTML = '<summary>Mục lục <small>(' + tieu.filter(h => h.tagName === 'H2').length + ' mục)</small></summary>' + ds;
    const tt = nd.querySelector('.admonition.tomtat, details.tomtat');
    if (tt) tt.after(hop); else (nd.querySelector('h1') || nd.firstChild).after(hop);
    // Nút nổi
    const nut = document.createElement('button');
    nut.type = 'button'; nut.className = 'nut-ml'; nut.setAttribute('aria-label', 'Mục lục');
    nut.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M3 5h2v2H3zm4 0h14v2H7zM3 11h2v2H3zm4 0h14v2H7zm-4 6h2v2H3zm4 0h14v2H7z"/></svg><span>Mục lục</span>';
    const bang = document.createElement('div');
    bang.className = 'ml-nen'; bang.hidden = true;
    bang.innerHTML = '<div class="ml-bang" role="dialog" aria-label="Mục lục"><div class="ml-dau"><b>Mục lục</b><button type="button" class="ml-dong" aria-label="Đóng">✕</button></div>' + ds + '</div>';
    const dong = () => { bang.hidden = true; };
    nut.addEventListener('click', () => { bang.hidden = false; });
    bang.addEventListener('click', e => { if (e.target === bang || e.target.closest('.ml-dong') || e.target.closest('a')) dong(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') dong(); });
    document.body.append(nut, bang);
  }


  // ===================== Bản mới: trình bày bài dễ đọc =====================
  const kieu = () => document.documentElement.dataset.kieu || '';
  const co = x => kieu().split(/\s+/).includes(x);
  const laBai = () => !!document.querySelector('.md-content .nut-qr') && !document.querySelector('.tc-dau');

  // Gom mỗi mục (h2 + nội dung tới h2 kế tiếp) vào <section class="khoi">
  function gomKhoi() {
    const nd = document.querySelector('.md-content__inner');
    if (!nd || !laBai() || nd.querySelector('.khoi')) return;
    const loai = t => /điều trị|thuốc giải|xử trí|liều/i.test(t) ? 'k-dieutri' : /chẩn đoán|xét nghiệm/i.test(t) ? 'k-chandoan' : /lâm sàng|biểu hiện/i.test(t) ? 'k-lamsang' : /lưu đồ/i.test(t) ? 'k-luudo' : '';
    [...nd.querySelectorAll('h2')].filter(x => !x.closest('.nguon-bai, .admonition, details, .khoi')).forEach(h => {
      const k = document.createElement('section');
      k.className = 'khoi ' + loai(h.textContent);
      const than = document.createElement('div'); than.className = 'than';
      h.before(k); k.append(h, than);
      let n = k.nextSibling;
      while (n && !(n.tagName === 'H2') && !(n.classList && (n.classList.contains('nguon-bai') || n.classList.contains('bien-soan') || n.classList.contains('khoi')))) {
        const sau = n.nextSibling; than.append(n); n = sau;
      }
    });
  }

  // "Nhãn: nội dung" ở đầu gạch đầu dòng -> tô đậm nhãn (chỉ đổi cách hiển thị)
  function nhanDong() {
    document.querySelectorAll('.md-content .md-typeset li').forEach(li => {
      if (li.dataset.nhan) return; li.dataset.nhan = '1';
      if (li.closest('.muc-luc, .ml-bang, .tc-moi, .nguon-bai')) return;
      const t = li.firstChild;
      if (li.firstElementChild && li.firstElementChild.tagName === 'STRONG' && li.firstChild === li.firstElementChild && /:\s*$/.test(li.firstElementChild.textContent)) {
        li.firstElementChild.classList.add('nhan'); li.classList.add('co-nhan'); bocPhanSau(li); return;
      }
      if (!t || t.nodeType !== 3) return;
      const m = t.textContent.match(/^([^:.;()]{2,42}):\s+/);
      if (!m || /\d\s*$/.test(m[1])) return;
      const s = document.createElement('span'); s.className = 'nhan'; s.textContent = m[1] + ':';
      t.textContent = ' ' + t.textContent.slice(m[0].length);
      li.insertBefore(s, t); li.classList.add('co-nhan'); bocPhanSau(li);
    });
  }
  function bocPhanSau(li) { // phần sau nhãn vào một span (để xếp 2 cột ở kiểu C)
    const s = document.createElement('span'); s.className = 'sau-nhan';
    let n = li.firstChild.nextSibling;
    while (n && !(n.tagName === 'UL' || n.tagName === 'OL')) { const k = n.nextSibling; s.append(n); n = k; }
    li.firstChild.after(s);
  }

  // Số liệu có đơn vị (liều, nồng độ, thời gian) -> nổi bật
  const DV = '(?:mg\\/kg(?:\\/(?:giờ|ngày))?|mcg\\/mL|µmol\\/L|mmol\\/L|mg\\/dL|mg\\/L|IU\\/L|mEq\\/L|g\\/ngày|mL\\/kg|mg|g|giờ|phút|ngày|%)';
  const RE_SO = new RegExp('(?:[≥≤<>]\\s?)?\\d[\\d.,]*(?:\\s?[–-]\\s?\\d[\\d.,]*)?\\s?' + DV + '(?![\\wÀ-ỹ])', 'g');
  function soLieu() {
    document.querySelectorAll('.md-content .khoi li, .md-content .khoi p, .md-content .khoi td, .md-content .tomtat li').forEach(el => {
      if (el.dataset.so) return; el.dataset.so = '1';
      const di = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('.tr, .so, a, code') ? 2 : 1 });
      const ds = []; while (di.nextNode()) ds.push(di.currentNode);
      ds.forEach(n => {
        if (n.parentElement.closest('li, p, td') !== el) return;
        const t = n.textContent; RE_SO.lastIndex = 0; if (!RE_SO.test(t)) return;
        const f = document.createDocumentFragment(); let c = 0; RE_SO.lastIndex = 0; let m;
        while ((m = RE_SO.exec(t))) { f.append(t.slice(c, m.index)); const s = document.createElement('span'); s.className = 'so'; s.textContent = m[0]; f.append(s); c = m.index + m[0].length; }
        f.append(t.slice(c)); n.replaceWith(f);
      });
    });
  }

  // Bảng: ghi tên cột vào từng ô (để hiện dạng thẻ trên điện thoại)
  function bangThe() {
    if (!matchMedia('(max-width:45em)').matches) return;
    document.querySelectorAll('.md-content table:not(.the-hoa)').forEach(b => {
      const cot = [...b.querySelectorAll('thead th')].map(x => x.textContent.trim());
      if (!cot.length) return;
      b.classList.add('the-hoa');
      b.querySelectorAll('tbody tr').forEach(r => [...r.children].forEach((td, i) => td.dataset.cot = i ? (cot[i] || '') : ''));
    });
  }

  // Kiểu C: mục gập/mở + thanh chip các mục dính đầu trang
  function gapMo() {
    const nd = document.querySelector('.md-content__inner');
    if (!nd || nd.querySelector('.chip-muc')) return;
    const khoi = [...nd.querySelectorAll('.khoi')];
    if (!khoi.length) return;
    const thanh = document.createElement('nav'); thanh.className = 'chip-muc'; thanh.setAttribute('aria-label', 'Các mục');
    const moSan = co('a') || co('b');
    khoi.forEach((k, i) => {
      if (moSan) k.classList.add('mo');
      const h = k.querySelector('h2');
      const ten = [...h.childNodes].filter(n => !(n.classList && n.classList.contains('headerlink'))).map(n => n.textContent).join('').trim();
      const dem = k.querySelectorAll('.than li, .than tr').length;
      const sp = document.createElement('span'); sp.className = 'dem-y'; sp.textContent = dem ? dem + ' ý' : ''; h.append(sp);
      h.addEventListener('click', e => { if (e.target.closest('.headerlink')) return; k.classList.toggle('mo'); });
      const a = document.createElement('a'); a.href = '#' + h.id; a.textContent = ten.replace(/\s*\(.*\)$/, '');
      a.addEventListener('click', e => { e.preventDefault(); k.classList.add('mo'); h.scrollIntoView({ behavior: 'smooth' }); });
      thanh.append(a);
    });
    (nd.querySelector('.admonition.tomtat') || nd.querySelector('h1')).after(thanh);
    if (location.hash) { const t = nd.querySelector(location.hash.replace(/^#(.*)$/, (m, x) => '#' + CSS.escape(decodeURIComponent(x)))); const k = t && t.closest('.khoi'); if (k) k.classList.add('mo'); }
    // Nút ẩn/hiện số trang
    if (!document.querySelector('.nut-trang')) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'nut-trang';
      const capNhat = () => b.textContent = document.documentElement.classList.contains('an-trang') ? 'Hiện số trang' : 'Ẩn số trang';
      try { if (localStorage.getItem('an-trang') === '1') document.documentElement.classList.add('an-trang'); } catch (e) {}
      capNhat();
      b.addEventListener('click', () => { const an = document.documentElement.classList.toggle('an-trang'); try { localStorage.setItem('an-trang', an ? '1' : '0'); } catch (e) {} capNhat(); });
      document.body.append(b);
    }
  }

  // Thanh tiến độ đọc + thanh công cụ dưới (điện thoại)
  function thanhCongCu() {
    if (!laBai()) { document.querySelectorAll('.tien-do, .nut-trang').forEach(x => x.remove()); return; }
    if (!document.querySelector('.tien-do')) {
      const t = document.createElement('div'); t.className = 'tien-do'; document.body.append(t);
      const cap = () => { const h = document.documentElement; t.style.width = Math.min(100, 100 * h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)) + '%'; };
      addEventListener('scroll', cap, { passive: true }); cap();
    }
    if (matchMedia('(max-width:45em)').matches && !document.querySelector('.thanh-duoi')) {
      const d = document.createElement('div'); d.className = 'thanh-duoi';
      const len = document.createElement('button'); len.type = 'button'; len.className = 'nut-len'; len.setAttribute('aria-label', 'Lên đầu bài'); len.textContent = '↑';
      len.addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));
      d.append(...[document.querySelector('.co-chu'), document.querySelector('.nut-trang'), document.querySelector('.nut-ml'), len].filter(Boolean));
      document.body.append(d);
    }
  }

  // Ghi nhớ bài đã đọc (trên máy) cho mục "Đọc gần đây" ở trang chủ
  function ghiDaDoc() {
    if (!laBai()) return;
    const h1 = document.querySelector('.md-content h1');
    const ten = h1 ? [...h1.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim() : document.title;
    const u = new URL(location.pathname, location.origin).pathname.replace(gocSite().pathname, '');
    try {
      const ds = JSON.parse(localStorage.getItem('da-doc') || '[]').filter(x => x.u !== u);
      ds.unshift({ u, t: ten }); localStorage.setItem('da-doc', JSON.stringify(ds.slice(0, 4)));
    } catch (e) {}
  }

  function trangChuMoi() {
    const moi = document.querySelector('.tc-moi');
    if (!moi || moi.dataset.san) return; moi.dataset.san = '1';
    moi.querySelectorAll('.tc-goi-y button').forEach(b => b.addEventListener('click', () => {
      const o = document.getElementById('tim-o'); if (!o) return;
      o.value = b.dataset.q; o.dispatchEvent(new Event('input')); o.focus();
    }));
    let ds = []; try { ds = JSON.parse(localStorage.getItem('da-doc') || '[]'); } catch (e) {}
    const k = moi.querySelector('.tc-gan-day');
    if (k && ds.length) {
      k.querySelector('ol').innerHTML = ds.map(x => {
        const m = MUC.find(y => x.u.startsWith(y[0])) || ['', 'Khác', 'khac'];
        return '<li><a class="tc-bai tc-' + m[2] + '" href="' + esc(new URL(x.u, gocSite()).href) + '"><span class="tc-bai-ten">' + esc(x.t) + '</span><span class="tc-phu"><span class="tc-nhan">' + m[1] + '</span>đọc tiếp</span></a></li>';
      }).join('');
      k.hidden = false;
    }
  }

  function trinhBay() {
    const k = kieu();
    if (laBai()) {
      if (k) { gomKhoi(); nhanDong(); bangThe(); }
      if (co('b')) soLieu();
      if (co('c')) gapMo();
      ghiDaDoc();
    }
    thanhCongCu();
    trangChuMoi();
  }

  const chayHet = () => { nutCoChu(); mucLuc(); trangChu(); nutQR(); nutTim(); trinhBay(); };
  if (window.document$) document$.subscribe(chayHet); else document.addEventListener('DOMContentLoaded', chayHet);
  // Nội dung được giải mã sau khi nhập mật khẩu: chạy lại khi phần bài thay đổi
  const theoDoi = new MutationObserver(chayHet);
  const gan = () => { const c = document.querySelector('.md-content'); if (c) theoDoi.observe(c, { childList: true, subtree: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', gan); else gan();
})();
