# Render ảnh Archive trên máy này

Bộ này dựng lại ảnh các thẻ Archive bằng card đồ họa của máy, theo công thức trong `docs/archive-renders.md`.

Cần có: Windows, Microsoft Edge và một card đồ họa rời (càng mạnh càng nhanh). Không cần cài thêm gì.

## Các bước

Mở PowerShell ở thư mục repo rồi chạy:

```powershell
git pull
.\tools\render\render.ps1
```

Lệnh này dựng 134 ảnh thường (960 × 1200). Mỗi ảnh mất khoảng 1 phút, tổng cộng khoảng 2 tiếng.

```powershell
.\tools\render\render.ps1 -hd 4k
```

Lệnh này dựng 134 ảnh 4K (3072 × 3840). Mỗi ảnh mất khoảng 4–5 phút, tổng cộng khoảng 10 tiếng.

- **Ảnh ra ở đâu:** trong `archive-new/`. Thư mục này không được đưa lên git.
- **Dừng giữa chừng:** chạy lại đúng lệnh cũ, ảnh nào đã có sẽ được bỏ qua.
- **Theo dõi tiến độ:** mở http://localhost:8090/tools/render/dashboard.html, thêm `?hd=4k` để xem ảnh 4K.
- **Chỉ dựng vài thẻ:** dùng `-ids petal-water,peach-fizz`.
- **Máy hay bị tắt hoặc mất card khi dựng:** thêm `-gentle`. Card nghỉ giữa các lượt, nên chậm hơn nhưng nhẹ máy hơn.
- **Ảnh vỏ trống của trang Design:** dùng `-ids shape-cl-sc01,…` rồi chép tay vào `assets/models/photos/` (bỏ `shape-` ở tên), tăng `?v=` trong `js/data/models.js`.

## Đưa ảnh vào web

Xem qua ảnh trong `archive-new/` trước. Ảnh nào lỗi thì xóa đi rồi chạy lại lệnh render, ảnh đó sẽ được dựng lại. Khi đã ổn hết:

```powershell
.\tools\render\render.ps1 -install
git add -A assets/archive js/data/templates.js js/pages/gallery.js index.html
git commit -m "Archive re-rendered"
git push
```

`-install` làm hai việc:
- Chép ảnh thường vào `assets/archive/` và ảnh 4K vào `assets/archive/4k/`.
- Tăng số `?v=` của ảnh thường trong `js/data/templates.js`, của ảnh 4K trong `js/pages/gallery.js`, và của hai file đó trong `index.html`, để người xem tải ảnh mới.

## Làm mềm bóng dưới chân

Bóng giữ độ đậm ở sát chân son và loang rộng dần khi ra xa. Mỗi ảnh render xong cần chạy một lần (không chạy lần hai, bóng sẽ mềm thêm nữa; ảnh gốc của 159 mẫu hiện nay nằm trong git ở bản `877b1f5`). Sau `-install`, công cụ đọc ảnh 4K trong `assets/archive/4k/`, ghi cả ảnh 4K và ảnh nhỏ mới vào thư mục riêng (`soft`); xem qua rồi chép đè lên `assets/archive/`:

```powershell
python tools\render\soft.py assets\archive\4k soft neon-orchid sugar-glaze
```

## Các file

- `serve.ps1`: server nhỏ ở cổng 8090. Nó phát trang web, nhận ảnh gửi về và ghi vào `archive-new/`. Trang `render.html` được ghép từ `index.html` mỗi lần mở, nên luôn khớp phiên bản của web.
- `render.js`: chạy trong trình duyệt và dựng từng ảnh.
- `render.ps1`: mở Edge chạy ngầm. Edge bị treo hay báo lỗi thì nó tự mở lại.
- `dashboard.html`: trang theo dõi tiến độ.
- `soft.py`: làm mềm bóng dưới chân (phần trên). Cần Python với numpy và Pillow.
