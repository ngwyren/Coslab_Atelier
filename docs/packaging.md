# Hộp giấy (bao bì)

Hộp giấy có ở hai nơi:

- **Studio, bước 05 "Box":** khách tự thiết kế hộp cho cây son của mình. Hộp là tùy chọn, bật bằng công tắc ở đầu bảng.
- **Archive:** chia ba phần. **Liptint** là son, **Packaging** là hộp, **Concept** là cả bộ (bấm chuyển được giữa cả bộ, son và hộp). Hộp mẫu hiện có: 12.

Cả hai dùng chung một hình phẳng vẽ theo khuôn bế, máy tự gấp thành hộp 3D.

## Bước Box trong Studio

| Việc | File |
| :--- | :--- |
| Khuôn, kích thước, hình in, xuất file, hộp 3D cho ảnh render | `js/render/box.js` |
| Tấm giấy gấp qua lại giữa 2D và 3D, kéo, xoay, zoom | `js/studio/box-stage.js` |
| Bảng điều khiển: màu, chữ, logo, chữ mặt sau, file riêng của khách | `js/studio/box-panel.js` |
| Công tắc bật tắt, hoàn tác, chuyển bước | `js/pages/editor.js`, mục 9b |

Hộp mới lấy sẵn màu, chữ và logo của cây son. Dữ liệu nằm trong `design.box`; không có nghĩa là khách không làm hộp. Xuất được SVG, PDF đúng kích thước thật (trang 2 có đường bế), PNG và JPG 600 dpi.

## Thêm một thiết kế hộp vào Archive

1. **Lấy khuôn:** mở `assets/boxes/templates/<mã mẫu>.svg` bằng Illustrator. Đỏ là đường cắt, xanh dương là đường gấp, tím là đường xé răng cưa, xanh lá là vùng an toàn. Tràn lề 3 mm.
2. **Thiết kế:** vẽ vào lớp `artwork`. Giữ nguyên khổ hình (artboard), tắt lớp `dieline` khi xuất.
3. **Xuất file:** SVG (chữ đã chuyển thành đường nét) hoặc PNG từ 300 dpi. Lưu vào `assets/boxes/<tên>.svg`.
4. **Khai báo:** thêm một dòng vào `BOXES` trong `js/data/templates.js`, tên trùng với cây son đi kèm: `'<id>': { art: 'assets/boxes/<id>.svg?v=1', fonts: [...] }`. Thêm `<id>` vào `UNBOXED` để thẻ chưa hiện khi chưa có ảnh.
5. **Render 2 ảnh** (chỉ hộp, cả bộ): `.\tools\render\render.ps1 -ids "<id>-box,<id>-set"`, rồi chạy lại với `-hd 4k`. Ảnh chỉ có son là `<id>.webp`, đã có sẵn.
6. **Đưa lên web:** `.\tools\render\render.ps1 -install`, bỏ id khỏi `UNBOXED`, tăng `?v=` của các file đã sửa.

Chữ trong SVG chưa chuyển thành đường nét thì phải khai font kèm các chữ cái dùng tới: `fonts: [['Shrikhand', 400, 'fig']]`.
Ảnh tham khảo chỉ để lấy tinh thần: không vẽ lại hộp của hãng khác.

## Khuôn bế

Vẽ theo khuôn hộp son thật (19,6 × 19,6 × 73,3 mm), rồi phóng theo bề ngang hộp của từng cây son. Từ trái sang phải: tai dán, mặt sau, trái, **mặt trước**, phải. Nắp và đáy nối với mặt trước; mặt phải hẹp hơn một chút vì úp lên tai dán. Đường xé mở hộp chạy từ mặt sau vòng ra mặt trước; nó chỉ có trong khuôn và bản 2D, không hiện trên hộp 3D.

## Kích thước

Mặt ngoài hộp lớn hơn cây son 3 mm, cả bề ngang lẫn chiều cao (giấy dày 0,4 mm). Đây là số ước tính cho ảnh mẫu: gửi xưởng in kiểm tra trước khi sản xuất. Đổi các số này ở đầu `js/render/box.js`, rồi chạy `node tools/make-dielines.js` để vẽ lại 12 khuôn.
