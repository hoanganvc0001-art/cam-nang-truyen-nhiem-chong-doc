"""Nhận diện "Made by JSP": nút Mã QR / PDF, dòng Biên soạn, PDF từng bài (WeasyPrint).

Chạy trong MkDocs (khai báo ở `hooks:` của mkdocs.yml). Các phần chèn vào markdown nằm
trong nội dung bài nên cũng được mã hoá bởi encryptcontent.
"""
import base64
import datetime
import hashlib
import html
import json
import logging
import os
import re
import subprocess
import unicodedata

import markdown as md_lib
from mkdocs.exceptions import PluginError
from mkdocs.plugins import event_priority
from mkdocs.utils import get_relative_url

log = logging.getLogger("mkdocs.hooks.jsp")

MUC_BAI = ("truyen-nhiem/", "chong-doc/")
BAI = {}  # src_uri -> thông tin để sinh PDF


@event_priority(100)
def on_config(config, **kw):
    # Đặt mật khẩu từ biến môi trường dưới dạng chuỗi (YAML !ENV đọc "221..." thành số)
    mk = os.environ.get("SITE_PASSWORD", "")
    if not mk:
        raise PluginError("Chưa có SITE_PASSWORD: dừng để không xuất bản bài chưa khoá")
    config.plugins["encryptcontent"].config["global_password"] = str(mk)
    return config


def la_bai(page):
    src = page.file.src_uri
    return src.startswith(MUC_BAI) and not src.endswith("index.md")


def ten_pdf(src_uri):
    # Tên file khó đoán: phụ thuộc mật khẩu, nên chỉ ai đã mở khoá bài mới thấy link
    muoi = os.environ.get("SITE_PASSWORD", "")
    return "pdf/" + hashlib.sha256((muoi + "|" + src_uri).encode()).hexdigest()[:20] + ".pdf"


def ngay_cap_nhat(duong_dan):
    try:
        out = subprocess.run(["git", "log", "-1", "--format=%cs", "--", duong_dan],
                             capture_output=True, text=True, check=True).stdout.strip()
        if out:
            return datetime.date.fromisoformat(out)
    except Exception:
        pass
    return datetime.date.today()


def on_page_markdown(markdown, page, config, files, **kw):
    if page.file.src_uri == "index.md":
        return markdown + "\n\n" + trang_chu_moi(config, page)
    if not la_bai(page):
        return markdown
    src = page.file.src_uri
    pdf = ten_pdf(src)
    ngay = ngay_cap_nhat(page.file.abs_src_path)
    ngay_vn = ngay.strftime("%d/%m/%Y")
    tieu_de = page.title or ""
    m = re.search(r"^# +(.+)$", markdown, flags=re.M)
    if m:
        tieu_de = m.group(1).strip()
    BAI[src] = {"tieu_de": tieu_de, "md": markdown, "ngay": ngay_vn, "pdf": pdf,
                "thu_muc": os.path.dirname(page.file.abs_src_path)}
    nut = ('\n\n<button class="nut-qr" type="button" data-pdf="{}" data-ten="{}">Mã QR / PDF</button>\n\n'
           .format(html.escape(get_relative_url(pdf, page.url)), html.escape(tieu_de)))
    if m:
        markdown = markdown[:m.end()] + nut + markdown[m.end():]
    else:
        markdown = nut + markdown
    return markdown + '\n\n<p class="bien-soan">Biên soạn: JSP · Cập nhật {}</p>\n'.format(ngay_vn)


# ---- Trang chủ: số bài, bài mới thêm, chủ đề (sinh lúc build, nằm trong phần được mã hoá) ----
NHAN_MUC = {"chong-doc/": ("Chống độc", "cd"), "truyen-nhiem/": ("Truyền nhiễm", "tn")}


def ngay_them(duong_dan):
    # Lần đầu file được thêm vào repo (giờ chính xác để xếp thứ tự trong cùng một ngày)
    try:
        out = subprocess.run(["git", "log", "--diff-filter=A", "--follow", "--format=%cI", "--", duong_dan],
                             capture_output=True, text=True, check=True).stdout.split()
        if out:
            return datetime.datetime.fromisoformat(out[-1])
    except Exception:
        pass
    return datetime.datetime.now(datetime.timezone.utc)


def doc_chu_de(config):
    # chu-de.yml (cạnh mkdocs.yml): tên nhóm -> danh sách tên file. Bài chưa xếp nhóm vào "Khác".
    import yaml
    duong = os.path.join(os.path.dirname(config["config_file_path"]), "chu-de.yml")
    if not os.path.exists(duong):
        return {}
    with open(duong, encoding="utf-8") as f:
        return yaml.safe_load(f) or {}


def ds_bai(config):
    goc = config["docs_dir"]
    ds = []
    for muc, (nhan, lop) in NHAN_MUC.items():
        thu_muc = os.path.join(goc, muc)
        if not os.path.isdir(thu_muc):
            continue
        for ten in sorted(os.listdir(thu_muc)):
            if not ten.endswith(".md") or ten == "index.md":
                continue
            duong = os.path.join(thu_muc, ten)
            with open(duong, encoding="utf-8") as f:
                nd = f.read()
            m = re.search(r"^# +(.+)$", nd, flags=re.M)
            ds.append({"muc": muc, "nhan": nhan, "lop": lop, "file": ten[:-3],
                       "url": muc + ten[:-3] + "/", "ten": m.group(1).strip() if m else ten[:-3],
                       "duyet": "bd-kt" in nd, "them": ngay_them(duong)})
    return ds


def trang_chu_moi(config, page):
    ds = ds_bai(config)
    if not ds:
        return ""
    e = html.escape
    link = lambda b: e(get_relative_url(b["url"], page.url))
    moi_nhat = max(b["them"] for b in ds)
    so_muc = {nhan: sum(1 for b in ds if b["nhan"] == nhan) for nhan, _ in NHAN_MUC.values()}
    out = ['<div class="tc-moi">',
           '<p class="tc-so"><b>{}</b> bài · Chống độc {} · Truyền nhiễm {} · cập nhật {}</p>'.format(
               len(ds), so_muc["Chống độc"], so_muc["Truyền nhiễm"], moi_nhat.strftime("%d/%m/%Y")),
           '<div class="tc-goi-y"><span>Tra nhanh:</span>' + "".join(
               '<button type="button" data-q="{0}">{0}</button>'.format(e(q))
               for q in ("paracetamol", "NAC", "rắn cắn", "phospho hữu cơ", "CO", "methanol")) + '</div>',
           '<section class="tc-khoi tc-gan-day" hidden><p class="tc-tieu">Đọc gần đây</p><ol class="tc-ds"></ol></section>',
           '<section class="tc-khoi"><p class="tc-tieu">Mới cập nhật</p><ol class="tc-ds">']
    for b in sorted(ds, key=lambda b: b["them"], reverse=True)[:6]:
        out.append('<li><a class="tc-bai tc-{lop}" href="{u}"><span class="tc-bai-ten">{t}</span>'
                   '<span class="tc-phu"><span class="tc-nhan">{n}</span>{d} · {tt}</span></a></li>'.format(
                       lop=b["lop"], u=link(b), t=e(b["ten"]), n=b["nhan"], d=b["them"].strftime("%d/%m"),
                       tt="đã duyệt" if b["duyet"] else "chờ duyệt"))
    out.append('</ol></section>')
    nhom = doc_chu_de(config)
    theo_file = {b["file"]: b for b in ds}
    da_xep = set()
    the = []
    for ten_nhom, files in nhom.items():
        bs = [theo_file[f] for f in (files or []) if f in theo_file]
        da_xep.update(b["file"] for b in bs)
        if bs:
            the.append((ten_nhom, bs))
    con = [b for b in ds if b["file"] not in da_xep]
    if con:
        the.append(("Khác", con))
    out.append('<section class="tc-khoi"><p class="tc-tieu">Chủ đề</p><div class="tc-nhom">')
    for ten_nhom, bs in the:
        out.append('<details class="tc-the"><summary><span class="tc-the-ten">{}</span>'
                   '<span class="tc-dem">{} bài</span></summary><ul>{}</ul></details>'.format(
                       e(ten_nhom), len(bs), "".join('<li><a href="{}">{}</a></li>'.format(link(b), e(b["ten"]))
                                                   for b in bs)))
    if not so_muc["Truyền nhiễm"]:
        out.append('<div class="tc-the tc-sap"><span class="tc-the-ten">Truyền nhiễm</span>'
                   '<span class="tc-dem">sắp có</span></div>')
    out.append('</div></section></div>')
    return "\n".join(out)


TIM = []  # chỉ mục tìm kiếm riêng: mỗi đề mục của bài là một mục


def chu_tron(h):
    h = re.sub(r'<a class="headerlink"[^>]*>.*?</a>', ' ', h, flags=re.S)
    h = re.sub(r'<button\b[^>]*>.*?</button>', ' ', h, flags=re.S)
    h = re.sub(r'<[^>]+>', ' ', h)
    return unicodedata.normalize("NFC", re.sub(r'\s+', ' ', html.unescape(h)).strip())


@event_priority(100)  # chạy trước encryptcontent, lúc HTML còn chưa mã hoá
def on_page_content(html_bai, page, config, files, **kw):
    if not la_bai(page):
        return html_bai
    ten = chu_tron(page.title or "")
    m = re.search(r'<h1[^>]*>(.*?)</h1>', html_bai, flags=re.S)
    if m:
        ten = chu_tron(m.group(1))
    tieu = list(re.finditer(r'<h([23])[^>]*\bid="([^"]+)"[^>]*>(.*?)</h\1>', html_bai, flags=re.S))
    dau = m.end() if m else 0
    phan = [("", "", html_bai[dau:tieu[0].start()] if tieu else html_bai[dau:])]
    for i, t in enumerate(tieu):
        cuoi = tieu[i + 1].start() if i + 1 < len(tieu) else len(html_bai)
        phan.append((t.group(2), chu_tron(t.group(3)), html_bai[t.end():cuoi]))
    for neo, de_muc, than in phan:
        chu = chu_tron(than)
        if chu or de_muc:
            TIM.append({"u": page.url + ("#" + neo if neo else ""), "t": ten, "h": de_muc, "x": chu})
    return html_bai


def ghi_chi_muc_tim(config):
    # Mã hoá AES-256-GCM, khoá dẫn từ mật khẩu (PBKDF2-SHA256): chỉ máy đã mở khoá mới đọc được
    from Crypto.Cipher import AES
    from Crypto.Hash import SHA256
    from Crypto.Protocol.KDF import PBKDF2
    from Crypto.Random import get_random_bytes
    vong = 100000
    muoi, iv = get_random_bytes(16), get_random_bytes(12)
    khoa = PBKDF2(os.environ.get("SITE_PASSWORD", ""), muoi, 32, count=vong, hmac_hash_module=SHA256)
    ma, the = AES.new(khoa, AES.MODE_GCM, nonce=iv).encrypt_and_digest(
        json.dumps(TIM, ensure_ascii=False).encode("utf-8"))
    b64 = lambda b: base64.b64encode(b).decode()
    dich = os.path.join(config["site_dir"], "search", "tim.json")
    os.makedirs(os.path.dirname(dich), exist_ok=True)
    with open(dich, "w", encoding="utf-8") as f:
        json.dump({"n": vong, "s": b64(muoi), "i": b64(iv), "c": b64(ma + the)}, f)
    log.info("Chỉ mục tìm kiếm: %d đề mục", len(TIM))


def on_pre_build(config, **kw):
    TIM.clear()
    BAI.clear()


CSS_PDF = """
@page {
  size: A4; font-family: "Be Vietnam Pro", "DejaVu Sans", Arial, sans-serif; margin: 18mm 16mm 20mm 16mm;
  @bottom-left { content: element(chantrai); vertical-align: middle; }
  @bottom-center { font-family: "Be Vietnam Pro", "DejaVu Sans", Arial, sans-serif; content: "__TEN__"; font-size: 8pt; color: #555; }
  @bottom-right { font-family: "Be Vietnam Pro", "DejaVu Sans", Arial, sans-serif; content: "Trang " counter(page) "/" counter(pages); font-size: 8pt; color: #555; }
}
body { font-family: "Be Vietnam Pro", "DejaVu Sans", Arial, sans-serif; font-size: 10.5pt; line-height: 1.55; color: #0C447C; }
h1.ten-bai { font-size: 20pt; text-align: center; color: #042C53; font-weight: 600; margin: 0 0 14pt; }
h2, h3 { color: #042C53; font-weight: 600; }
a { color: #185FA5; text-decoration: none; }
img { max-width: 100%; }
table { border-collapse: collapse; width: 100%; font-size: 9.5pt; }
th, td { border: 1px solid #85B7EB; padding: 4pt 6pt; text-align: left; vertical-align: top; }
th { background: #E6F1FB; color: #042C53; }
.goc, .bd, .nut-qr, .bien-soan, .headerlink { display: none; }
.tr { font-size: 7.5pt; color: #185FA5; }
.admonition { border: 1px solid #85B7EB; border-radius: 6pt; padding: 0 8pt 6pt; margin: 8pt 0; }
.admonition-title { font-weight: 600; color: #042C53; }
.admonition.tomtat { border-color: #042C53; }
.admonition.tomtat .admonition-title { background: #042C53; color: #fff; margin: 0 -8pt; padding: 3pt 8pt; }
.admonition.canhbao { background: #fff1d6; border-color: #e5b45a; color: #7a4b00; }
.buoc { border: 1px solid #85B7EB; background: #E6F1FB; border-radius: 6pt; padding: 4pt 8pt; }
.buoc.chinh { background: #185FA5; color: #fff; } .buoc.ketluan { background: #042C53; color: #fff; }
.buoc.canhbao { background: #fff1d6; border-color: #e5b45a; color: #7a4b00; }
.muiten { text-align: center; color: #378ADD; } .muiten::before { content: "↓"; }
.nhanh { display: flex; gap: 8pt; } .nhanh > div { flex: 1; }
.chan-trai { position: running(chantrai); font-size: 8pt; color: #042C53; font-weight: 600; }
.chan-trai img { width: 5mm; height: 5mm; vertical-align: middle; margin-right: 2mm; }
.nguon-bai { border-top: 1px solid #e3e3e3; margin-top: 16pt; padding-top: 6pt; font-size: 9pt; }
"""


def bo_link_noi_bo(h):
    # Chỉ giữ link ra nguồn gốc (http/https); link về app thì bỏ, giữ chữ
    site = os.environ.get("SITE_URL", "github.io")
    def thay(m):
        href = m.group(1)
        if href.startswith(("http://", "https://")) and site not in href:
            return m.group(0)
        return m.group(2)
    h = re.sub(r'<a class="headerlink"[^>]*>.*?</a>', '', h, flags=re.S)
    return re.sub(r'<a\b[^>]*href="([^"]*)"[^>]*>(.*?)</a>', thay, h, flags=re.S)


def on_post_build(config, **kw):
    ghi_chi_muc_tim(config)
    if not BAI:
        return
    try:
        from weasyprint import HTML
    except Exception as e:  # máy không có WeasyPrint: bỏ qua, workflow trên GitHub có cài
        log.info("Bỏ qua PDF (chưa cài WeasyPrint): %s", e)
        return
    dau_svg = os.path.join(config["docs_dir"], "assets", "xuat", "jsp-chu-ky.svg")
    with open(dau_svg, "rb") as f:
        svg = f.read()
    dau = "data:image/svg+xml;base64," + base64.b64encode(svg).decode()
    for src, b in BAI.items():
        than = re.sub(r"^# +.+$", "", b["md"], count=1, flags=re.M)
        noi_dung = md_lib.markdown(than, extensions=config["markdown_extensions"],
                                   extension_configs=config["mdx_configs"])
        noi_dung = bo_link_noi_bo(noi_dung)
        ten_css = b["tieu_de"].replace("\\", "\\\\").replace('"', '\\"')
        trang = ('<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8">'
                 '<title>{t}</title><meta name="author" content="JSP"><meta name="generator" content="JSP">'
                 '<style>{css}</style></head><body><div class="chan-trai"><img src="{dau}" alt="">Made by JSP</div>'
                 '<h1 class="ten-bai">{t}</h1>{nd}'
                 '<p style="font-size:8pt;color:#555">Biên soạn: JSP · Cập nhật {ngay}</p></body></html>'
                 ).format(t=html.escape(b["tieu_de"]), css=CSS_PDF.replace("__TEN__", ten_css), dau=dau,
                          nd=noi_dung, ngay=b["ngay"])
        dich = os.path.join(config["site_dir"], b["pdf"])
        os.makedirs(os.path.dirname(dich), exist_ok=True)
        HTML(string=trang, base_url=b["thu_muc"] + os.sep).write_pdf(dich)
        log.info("PDF: %s -> %s", src, b["pdf"])
