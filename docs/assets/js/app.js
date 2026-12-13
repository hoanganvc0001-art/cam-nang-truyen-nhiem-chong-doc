// Tìm kiếm không dấu + chip lọc ở trang chủ; nút hiện câu gốc tiếng Anh ở từng bài.
(function () {
  const bo = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
  let chiMuc = null;

  function trangChu() {
    const o = document.getElementById('tim-o');
    if (!o || o.dataset.san) return;
    o.dataset.san = '1';
    const the = [...document.querySelectorAll('.the-luoi .the')];
    const trong = document.querySelector('.trong');
    const chips = [...document.querySelectorAll('.chip')];
    let loc = 'tat-ca';
    // Ghép toàn văn từ chỉ mục tìm kiếm để tìm cả trong nội dung bài
    const goc = new URL(document.querySelector('script[src*="app.js"]').src, location.href);
    const idx = new URL('../../search/search_index.json', goc);
    const nap = chiMuc ? Promise.resolve(chiMuc) : fetch(idx).then(r => r.json()).then(j => (chiMuc = j)).catch(() => null);
    nap.then(j => {
      if (!j) return;
      the.forEach(t => {
        const href = new URL(t.getAttribute('href'), location.href).pathname;
        const txt = j.docs.filter(d => new URL(d.location, idx.href.replace('search/search_index.json', '')).pathname === href).map(d => d.title + ' ' + d.text).join(' ');
        t.dataset.tv = bo(txt.replace(/<[^>]+>/g, ' '));
      });
      chay();
    });
    function chay() {
      const q = bo(o.value.trim());
      let n = 0;
      the.forEach(t => {
        const hop = (loc === 'tat-ca' || (t.dataset.loc || '').split(' ').includes(loc)) && (!q || bo(t.textContent).includes(q) || (t.dataset.tv || '').includes(q));
        t.style.display = hop ? '' : 'none';
        if (hop) n++;
      });
      if (trong) trong.style.display = n ? 'none' : 'block';
    }
    o.addEventListener('input', chay);
    chips.forEach(c => c.addEventListener('click', () => {
      loc = c.dataset.loc;
      chips.forEach(x => x.setAttribute('aria-pressed', x === c));
      chay();
    }));
    chay();
  }

  function cauGoc() {
    const nd = document.querySelector('.md-content__inner');
    if (!nd || !nd.querySelector('.goc') || nd.querySelector('.nut-goc')) return;
    const b = document.createElement('button');
    b.className = 'md-button nut-goc';
    b.type = 'button';
    b.textContent = 'Hiện câu gốc tiếng Anh';
    b.addEventListener('click', () => {
      const on = document.body.classList.toggle('hien-goc');
      b.textContent = on ? 'Ẩn câu gốc tiếng Anh' : 'Hiện câu gốc tiếng Anh';
    });
    const h1 = nd.querySelector('h1');
    if (h1) h1.after(b); else nd.prepend(b);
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

  const chayHet = () => { trangChu(); cauGoc(); nutQR(); };
  if (window.document$) document$.subscribe(chayHet); else document.addEventListener('DOMContentLoaded', chayHet);
  // Nội dung được giải mã sau khi nhập mật khẩu: chạy lại khi phần bài thay đổi
  const theoDoi = new MutationObserver(chayHet);
  const gan = () => { const c = document.querySelector('.md-content'); if (c) theoDoi.observe(c, { childList: true, subtree: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', gan); else gan();
})();
