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

  const chayHet = () => { trangChu(); cauGoc(); };
  if (window.document$) document$.subscribe(chayHet); else document.addEventListener('DOMContentLoaded', chayHet);
  // Nội dung được giải mã sau khi nhập mật khẩu: chạy lại khi phần bài thay đổi
  const theoDoi = new MutationObserver(chayHet);
  const gan = () => { const c = document.querySelector('.md-content'); if (c) theoDoi.observe(c, { childList: true, subtree: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', gan); else gan();
})();
