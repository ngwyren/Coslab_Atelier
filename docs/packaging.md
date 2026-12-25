# Hộp giấy (bao bì)

Hộp giấy có ở hai nơi:

- **Studio:** hộp có hàng bước riêng: Cỡ, Màu, Chữ, Logo. Vào bằng hai cách: mở một thẻ Packaging trong Archive, hoặc bật công tắc ở bước 05 "Hộp" của cây son. Hộp là tùy chọn.
- **Archive:** chia ba phần. **Liptint** là son, **Packaging** là hộp, **Concept** là cả bộ (bấm chuyển được giữa cả bộ, son và hộp). Hộp mẫu hiện có: 12.

Cả hai dùng chung một hình phẳng vẽ theo khuôn bế, máy tự gấp thành hộp 3D.

## Các bước của hộp trong Studio

| Việc | File |
| :--- | :--- |
| Khuôn, kích thước, hình in, xuất file, hộp 3D cho ảnh render | `js/render/box.js` |
| Tấm giấy gấp qua lại giữa 2D và 3D, kéo, xoay, zoom | `js/studio/box-stage.js` |
| Bảng của bốn bước: cỡ và file riêng, màu, chữ, logo | `js/studio/box-panel.js` |
| Hai hàng bước (`STEPS` của son, `BOX_STEPS` của hộp), công tắc, hoàn tác | `js/pages/editor.js` |

Hộp mới lấy sẵn màu, chữ và logo của cây son. Dữ liệu nằm trong `design.box`; không có nghĩa là khách không làm hộp. Xuất được SVG, PDF đúng kích thước thật (trang 2 có đường bế), PNG và JPG 600 dpi.

- **Mở từ thẻ Packaging:** thiết kế có `focus: 'box'`, nên Studio, ảnh render và bảng xuất file đều mở sẵn ở hộp.
- **Hộp mẫu sửa được:** `CL.box.sampleBox()` đọc file SVG của mẫu, tách hình vẽ (`box.art.print`), các màu (`box.art.colors`) và chữ (`box.text`) để khách đổi từng thứ. Chữ giữ đúng chỗ của mẫu (`box.art.at`) đến khi khách chọn cỡ, hướng hoặc vị trí khác.
- **Hộp riêng chọn size:** thiết kế `focus: 'box'` có bước 01 là hàng ảnh 12 size (xem `notes.md`); file riêng và nút tải template của nó nằm ở bước Logo (`ctx.alone` trong `box-panel.js`).
- **Hộp mẫu trên size khác:** `CL.box.of()` dàn lại hình vẽ (`refit`): mặt hộp co giãn theo rộng và cao, hình nhỏ giữ tỉ lệ, chữ giữ chỗ. File riêng của khách vẽ cho một size thì không hiện trên size khác.
- **File riêng của khách** (`box.art.src`) phủ kín hộp, nên các bước màu, chữ, logo chỉ hiện một dòng báo.
- **Chữ ở mặt sau** (`box.note`): không còn bước riêng. Hộp nào đã lưu chữ này thì vẫn in, sửa hay xóa ở cuối bước Chữ.

## Thêm một thiết kế hộp vào Archive

1. **Lấy khuôn:** mở `assets/boxes/templates/<mã mẫu>.svg` bằng Illustrator. Đỏ là đường cắt, xanh dương là đường gấp, xanh lá là vùng an toàn. Tràn lề 3 mm.
2. **Thiết kế:** vẽ vào lớp `artwork`. Giữ nguyên khổ hình (artboard), tắt lớp `dieline` khi xuất.
3. **Xuất file:** luôn là SVG, vì Studio đọc màu và chữ từ file này. Giữ chữ là chữ (`<text>`), không chuyển thành đường nét. Trong Illustrator chọn Styling: Presentation Attributes. Lưu vào `assets/boxes/<tên>.svg`.
4. **Khai báo:** thêm một dòng vào `BOXES` trong `js/data/templates.js`, tên trùng với cây son đi kèm: `'<id>': { art: 'assets/boxes/<id>.svg?v=1', fonts: [...] }`. Thêm `<id>` vào `UNBOXED` để thẻ chưa hiện khi chưa có ảnh.
5. **Render 2 ảnh** (chỉ hộp, cả bộ): `.\tools\render\render.ps1 -ids "<id>-box,<id>-set"`, rồi chạy lại với `-hd 4k`. Ảnh chỉ có son là `<id>.webp`, đã có sẵn. Render xong, chạy một lần `python tools/render/even-set.py archive-new <id>=<mã mẫu>` để bỏ bóng của cây son trên cạnh hộp trong ảnh cả bộ (mỗi ảnh chỉ chạy một lần).
6. **Đưa lên web:** `.\tools\render\render.ps1 -install`, bỏ id khỏi `UNBOXED`, tăng `?v=` của các file đã sửa.

Chữ trong SVG phải khai font kèm các chữ cái dùng tới: `fonts: [['Shrikhand', 400, 'fig']]`.
Ảnh tham khảo chỉ để lấy tinh thần: không vẽ lại hộp của hãng khác.

## Khuôn bế

Vẽ theo khuôn hộp son thật (19,6 × 19,6 × 73,3 mm), rồi phóng theo bề ngang hộp của từng cây son. Từ trái sang phải: tai dán, mặt sau, trái, **mặt trước**, phải. Nắp và đáy nối với mặt trước; mặt phải hẹp hơn một chút vì úp lên tai dán.

## Kích thước

Mặt ngoài hộp lớn hơn cây son 3 mm, cả bề ngang lẫn chiều cao (giấy dày 0,4 mm). Đây là số ước tính cho ảnh mẫu: gửi xưởng in kiểm tra trước khi sản xuất. Đổi các số này ở đầu `js/render/box.js`, rồi chạy `node tools/make-dielines.js` để vẽ lại 12 khuôn.
