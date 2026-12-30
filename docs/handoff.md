# Bắt đầu từ đây

Web thiết kế vỏ son COSLAB: https://ngwyren.github.io/Coslab_Atelier/. Đẩy lên `main` là web tự cập nhật sau khoảng 1 phút.

## Lấy code về máy khác

```bash
git clone https://github.com/ngwyren/Coslab_Atelier.git   # máy đã có repo thì: git pull
cd Coslab_Atelier
python -m http.server 8000
```

Mở `http://localhost:8000`. Không cần cài gì, không có bước build. Muốn có cả server Archive: `node server/local.mjs` (cùng địa chỉ).

## Cần gì thì mở file nào

| Muốn biết | Mở |
| :--- | :--- |
| File nào làm gì, luật chung của code | [`architecture.md`](architecture.md) |
| Vì sao làm như vậy, chỗ nào dễ làm hỏng | [`notes.md`](notes.md) |
| Đã làm gì, ngày nào | [`changelog.md`](changelog.md) |
| Nối server, lưu thiết kế trên server, dạng dữ liệu | [`backend.md`](backend.md) |
| Hộp giấy: khuôn, kích thước, thêm mẫu | [`packaging.md`](packaging.md) |
| Dựng ảnh Archive | [`archive-renders.md`](archive-renders.md), `tools/render/README.md` |

## Việc còn dở

- **Chưa thử trên điện thoại thật:** tốc độ vào web lần đầu, render, và trang mở từ Màn hình chính.
- **Render bằng AI đang tắt** (`renderApi` rỗng trong `config.js`): Google chặn khóa ở gói Free, muốn dùng phải bật thanh toán cho khóa đó.
- **Hỏi lại nhà cung cấp trước khi đặt hàng:** dung tích của 7 mã đổi từ g sang ml, và kích thước hộp giấy (số ước tính).

## Chủ dự án đã chọn, đừng đổi lại

- Son trong ảnh Archive giữ đúng tỉ lệ giữa các dáng, nền phẳng đều, chừa khoảng quanh cây son, nắp để trơn.
- Hộp giấy đơn giản, chuyển màu nhẹ, không ghi dung tích. Ảnh tham khảo chỉ lấy tinh thần, không vẽ giống.
- Logo Cute chỉ có chữ, không tai, không mắt.
- Ảnh trong hàng Shape trông như 3D ở bước Color, không bóng dưới chân.
- Nút màu đen (nền tối thì trắng), Don't save màu đỏ, không có nút viền mảnh.
- Archive và Saved: ảnh vuông, góc vuông, to; khe giữa các ảnh bằng khe ở hai mép màn hình (`--gutter`). Dưới ảnh một hàng: tên, dấu +, ba dấu chấm (son, cả bộ, hộp). Tên thương hiệu ở góc trái là chữ trơn, viết "Coslab Atelier" ở mọi nơi.
- Menu: một nút tròn, tấm giấy kéo xuống với chữ lớn, một kiểu cho mọi màn hình. Về Home bằng tên thương hiệu, menu không có mục Home.
- Trang Home tối giản: tên, dòng giới thiệu và nút Let’s Create, sáu cây son ngẫu nhiên, mỗi lần mở mỗi khác (`CL.templates.visit`, `js/data/templates.js`), vài đoạn chữ, chân trang. Không phim. Ảnh khi gửi link (`assets/og.jpg`) cũng chỉ có tên.

## Quy ước làm việc

- Trả lời bằng tiếng Việt, ngắn gọn. Xong thì đẩy thẳng lên `main`.
- Sửa file JS / CSS nào thì tăng `?v=` của file đó: trong `index.html`, danh sách `STUDIO` và `MAKER` trong `js/app.js` (file của Studio), hoặc
  `FILES` trong `js/i18n/i18n.js` (ngôn ngữ).
- Thêm một dòng vào đầu `changelog.md`. Học được điều gì mới thì sửa đúng mục của nó trong `notes.md`, không chép thêm bên dưới.
- Dựng thử 1 ảnh trước mọi đợt dài; trên PC-25 luôn thêm `-gentle`.
- Test bằng trình duyệt riêng: không ghi đè bản nháp Studio (`coslab.draft`), không điều khiển tab người dùng đang mở.
- Không để API key trong code hay chat. Khóa Gemini chỉ nằm ở Cloudflare Secret `GEMINI_API_KEY`.
- File `zz-*` là đồ thử trên máy, git bỏ qua.
