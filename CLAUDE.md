# Guideline (Truyền nhiễm & Chống độc)

Web app MkDocs Material (theme "Phác đồ BYT"), bản dịch tiếng Việt tài liệu y khoa tiếng Anh. Deploy GitHub Pages qua `.github/workflows/deploy.yml` khi push `main`.

## Bảo mật
- Toàn site khoá bằng mật khẩu (mkdocs-encryptcontent-plugin, secret `SITE_PASSWORD`); thiếu secret thì workflow dừng. Không bao giờ ghi mật khẩu vào repo, commit, PR hay memory.
- Có meta noindex. Không thêm `repo_url`, sitemap hay link công khai tới repo.
- Build thử trên máy: `SITE_PASSWORD=bat-ky mkdocs build --strict`, xoá `encryptcontent.cache` sau đó.

## Nguồn tài liệu (Google Drive)
- Thư mục chủ: "Tài liệu App tra cứu" — id `1xttkWGNQHa39zxYXkYKTD6lnjKOFdS9m`
- Truyền nhiễm — id `1APhag2HXgGwkJizJNWSCR_cIabmn1PqJ` → `docs/truyen-nhiem/`
- Chống độc — id `1btyWo5eloMFbrQchTRJViZ89SYljkNEQ` → `docs/chong-doc/`

## Quy tắc dịch
- Dịch nguyên văn, không thêm/bớt ý, không suy diễn. Số liệu, liều, đơn vị, ngưỡng chép đúng từ bản gốc.
- Mỗi ý có số trang gốc: `<span class="tr">(tr. 12)</span>`.
- Câu quan trọng (định nghĩa, liều) kèm câu gốc: đoạn tiếng Việt `{ .vi }`, đoạn tiếng Anh ngay sau với `{ .goc }`.
- Thuật ngữ: giữ tên thuốc theo INN; lần đầu ghi thuật ngữ Anh trong ngoặc.
- PDF dài: đọc toàn bộ file (download_file_content), không chỉ 80 trang đầu.

## Nội dung: giữ nguyên gốc
- Chỉ dịch, không viết lại, không tự tìm hay bổ sung kiến thức ngoài file bác sĩ đã upload.
- Hình, sơ đồ, lưu đồ, bảng dạng ảnh: giữ nguyên ảnh gốc (trích từ PDF bằng PyMuPDF/pdfimages), lưu `docs/<mục>/img/<ten-bai>-<so>.png`, chú thích dịch bên dưới kèm `(tr. x)`.
- Trích nguồn đầy đủ ở `nguon-bai`: tác giả/tổ chức, tên tài liệu, phiên bản, năm, link gốc (nếu có), file Drive.

## Giao diện (từ 15/12/2026)
- Thanh bên chỉ có 2 mục: Trang chủ, Nguồn tài liệu. Không có tab/mục Truyền nhiễm, Chống độc; bài viết nằm ngoài `nav` (`not_in_nav`), người dùng tìm bài qua ô tìm ở trang chủ.
- Trang chủ tối giản: logo + "Guideline" + ô tìm (xem trước kết quả, không dấu) + "Made by JSP". Logo/chữ nằm ở `overrides/main.html` (không mã hoá), ô tìm ở `docs/index.md`.
- Bài mẫu để tham khảo cấu trúc nằm ở `mau/` (không xuất bản).

## Nhận diện JSP (hooks/jsp.py)
- Hook tự chèn nút "Mã QR / PDF" sau tiêu đề, dòng "Biên soạn: JSP · Cập nhật <ngày commit cuối>" cuối bài, và sinh PDF (WeasyPrint) vào `pdf/<hash>.pdf` (hash theo mật khẩu, chỉ ai mở khoá mới thấy link). Không chèn tay các phần này.
- Con dấu: `docs/assets/xuat/jsp-chu-ky.svg`. Không thêm trang Giới thiệu, Hướng dẫn cập nhật, LICENSE hay giấy phép CC.

## Cấu trúc một bài
1. `# Tiêu đề`, huy hiệu (`bd-dd` đầy đủ / `bd-tt` tóm tắt, `bd-cb` chờ duyệt → `bd-kt` khi bác sĩ duyệt, `bd-cu` hết hiệu lực)
2. `!!! tomtat "Tóm tắt 30 giây"`
3. Nội dung theo mục của bản gốc; lưu đồ dùng `.luudo .buoc(.chinh|.ketluan|.canhbao) .muiten .nhanh`
4. `<div class="nguon-bai">` cuối bài: tên tài liệu, phiên bản, năm, link file Drive, người dịch, người duyệt

## Khi thêm bài
- Đặt file ở `docs/truyen-nhiem/` hoặc `docs/chong-doc/` (tự vào chỉ mục tìm kiếm), thêm một dòng vào bảng của tài liệu gốc trong `docs/nguon-tai-lieu.md`. Không thêm vào `nav`, không thêm thẻ ở trang chủ.
- Mở PR, không push thẳng `main`; bác sĩ duyệt rồi mới merge. Chạy `mkdocs build --strict` trước khi push.
- Tăng `C` trong `docs/sw.js` khi đổi CSS/JS để máy người dùng lấy bản mới.
