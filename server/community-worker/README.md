# Server Cộng đồng cho COSLAB (Cloudflare Worker + KV)

Người dùng gửi thiết kế (ảnh render, tên thiết kế, tên tác giả) vào tab **Cộng đồng** của Archive.
Thiết kế chờ bạn duyệt ở trang `#/admin` rồi mới hiện cho mọi người.

- **Người gửi:** thấy thiết kế của mình với nhãn "Đang chờ duyệt", và chỉ xóa được thiết kế của
  chính họ (trình duyệt của họ giữ một khóa riêng cho từng thiết kế; server chỉ lưu mã băm của khóa).
- **Admin (bạn):** duyệt, hoặc xóa bất kỳ thiết kế nào, đang chờ hay đang hiện.

Khi chưa cài server, trang vẫn chạy: thiết kế gửi chỉ lưu trên trình duyệt của người gửi.

**Chạy thử trên máy, không cần Cloudflare:** `node server/local.mjs` ở thư mục gốc (cả web lẫn server này, khóa duyệt là `local`).
Kiểm tra: `node tests/server.mjs`. Từng địa chỉ nhận gì, trả gì: [`docs/backend.md`](../../docs/backend.md).

## Cài đặt (khoảng 10 phút, không cần cài phần mềm, gói miễn phí là đủ)

1. **Tạo kho KV**
   - Vào https://dash.cloudflare.com, mục **Storage & Databases → KV**, bấm **Create**.
   - Đặt tên, ví dụ `coslab-archive`.

2. **Tạo Worker**
   - Mục **Workers & Pages → Create → Worker**, đặt tên ví dụ `coslab-community`, bấm Deploy.
   - Bấm **Edit code**, xóa code mẫu, dán toàn bộ nội dung file `worker.js` trong thư mục này, bấm **Deploy**.

3. **Nối kho KV vào Worker**
   - Trong Worker: **Settings → Bindings → Add → KV namespace**.
   - Variable name: `ARCHIVE` (đúng chữ hoa), chọn kho `coslab-archive`, lưu.

4. **Đặt khóa admin**
   - **Settings → Variables and Secrets → Add**, kiểu **Secret**, tên `ADMIN_KEY`.
   - Giá trị: một mật khẩu dài (từ 20 ký tự) chỉ mình bạn biết. Không gửi nó qua chat, không commit lên GitHub.

5. **Gửi địa chỉ Worker để nối trang web**
   - Chép địa chỉ Worker (dạng `https://coslab-community.<tên-bạn>.workers.dev`). Địa chỉ này không phải bí mật.
   - Điền vào `archiveApi` trong `js/core/config.js`, tăng `?v=` của `config.js` trong `index.html`, push lên `main`.
   - Khi sửa `worker.js` sau này: dán bản mới lên Worker trước, rồi mới push trang web.

## Duyệt thiết kế

Mở https://ngwyren.github.io/Coslab_Atelier/#/admin (trang này không có trong menu), nhập `ADMIN_KEY`.
Khóa chỉ được giữ trong tab đó; đóng tab hoặc bấm **Thoát** là phải nhập lại.

## Tùy chọn

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `ALLOWED_ORIGINS` | `https://ngwyren.github.io` | Các trang được phép gửi, cách nhau bằng dấu phẩy. Thêm `http://localhost:8080` khi thử trên máy. |

## Giới hạn và rủi ro

- **Chống spam:** mỗi địa chỉ IP gửi tối đa 6 thiết kế mỗi giờ; ảnh tối đa 400 KB; tên tác giả 16 ký tự.
- **Chống dò khóa admin:** mỗi địa chỉ IP nhập sai khóa tối đa 10 lần mỗi giờ, sau đó khóa sai nào cũng bị từ chối ngay đến hết giờ đó (khóa đúng vẫn vào được).
  Không có gì hiện công khai trước khi bạn duyệt.
- **Gói miễn phí của KV:** khoảng 100.000 lượt đọc và 1.000 lượt ghi mỗi ngày, 1 GB dữ liệu. Mỗi lần gửi
  tốn khoảng 4 lượt ghi, nên đủ cho vài trăm lượt gửi mỗi ngày.
- **KV cập nhật chậm vài giây đến một phút** giữa các vùng: thiết kế vừa duyệt có thể chưa hiện ngay ở mọi nơi.
  Hai lần duyệt cùng lúc từ hai tab có thể ghi đè nhau; duyệt từ một tab là an toàn.
- **Chưa chạy trên Cloudflare thật:** `worker.js` mới chạy trên máy với kho KV tạm (`server/local.mjs`), qua hết `tests/server.mjs`.
  Nếu lần đầu báo lỗi, xem log của Worker.

## Bảo mật

- Mọi thiết kế gửi lên đều được làm sạch trước khi lưu (chỉ giữ chữ, mã màu, tên font, số), nên
  một thiết kế giả không chèn được mã vào trang của người xem. Trang web cũng làm sạch lần nữa
  khi vẽ.
- Logo dạng ảnh không được chia sẻ: thiết kế gửi lên bỏ các lớp logo (logo là của thương hiệu
  người gửi, và ảnh render đã có logo). Nhờ vậy thiết kế luôn nhỏ hơn giới hạn 96 KB.
- Ảnh nhận WebP, JPEG hoặc PNG (Safari có thể không tạo được WebP).
- Mỗi thiết kế chờ duyệt là một khóa riêng (`wait:<id>`), nên hai người gửi cùng lúc không làm
  mất bài của nhau.
- Danh sách thiết kế đã duyệt (`/list`, mọi khách vào Archive đều tải) chỉ giữ phần thẻ cần (tên, tác giả,
  mẫu vỏ, màu), khoảng 0,5 KB mỗi bài. Thiết kế đầy đủ (`/design/<id>`) chỉ tải khi khách mở thẻ.
