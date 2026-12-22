# Hộp giấy (bao bì)

Một thẻ Archive có thể có hộp giấy: người xem bấm chuyển giữa chỉ son, chỉ hộp và cả bộ. Thiết kế hộp là một hình phẳng, máy tự gấp thành hộp 3D khi render.

## Thêm một thiết kế hộp

1. **Lấy khuôn:** mở `assets/boxes/templates/<mã mẫu>.svg` bằng Illustrator. Đỏ là đường cắt, xanh dương là đường gấp, xanh lá là vùng an toàn. Tràn lề 3 mm.
2. **Thiết kế:** vẽ vào lớp `artwork`. Giữ nguyên khổ hình (artboard), tắt lớp `dieline` khi xuất.
3. **Xuất file:** SVG (chữ đã chuyển thành đường nét) hoặc PNG từ 300 dpi. Lưu vào `assets/boxes/<tên>.svg`.
4. **Khai báo:** thêm một mẫu trong `js/data/templates.js`, có `box: { art: 'assets/boxes/<tên>.svg?v=1', at: [-12.7, 9.7] }`. `at` là vị trí cây son và hộp trong ảnh cả bộ, tính từ giữa ảnh, theo % bề ngang (đo trên ảnh đã render); web dùng nó để cây son lướt đúng chỗ khi chuyển kiểu xem. Thêm tên của nó vào `js/i18n/en.js` và id vào `UNRENDERED`.
5. **Render 3 ảnh** (cả bộ, chỉ son, chỉ hộp): `.\tools\render\render.ps1 -ids "<id>,<id>-tube,<id>-box"`, rồi chạy lại với `-hd 4k`.
6. **Đưa lên web:** `.\tools\render\render.ps1 -install`, bỏ id khỏi `UNRENDERED`, tăng `?v=` của các file đã sửa.

Chữ trong SVG chưa chuyển thành đường nét thì phải khai font: `fonts: [['Shrikhand', 400, 'fig']]`. Mẫu có sẵn: `fig`.

## Kích thước

Mặt ngoài hộp lớn hơn cây son 3 mm, cả bề ngang lẫn chiều cao (giấy dày 0,4 mm). Đây là số ước tính cho ảnh mẫu: gửi xưởng in kiểm tra trước khi sản xuất. Đổi các số này ở đầu `js/render/box.js`, rồi chạy `node tools/make-dielines.js` để vẽ lại 12 khuôn.
