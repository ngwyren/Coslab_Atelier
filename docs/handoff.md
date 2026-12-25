# Ghi chú làm tiếp (4/12/2026)

## Lấy code về máy khác

```bash
git clone https://github.com/ngwyren/Coslab_Atelier.git   # máy đã có repo thì: git pull
cd Coslab
python -m http.server 8000
```

Mở `http://localhost:8000`. Không cần cài gì, không có bước build.

## Đã xong (đã push lên main)

- **Refresh Archive: thẻ đầu không còn trống** (25/12). Mỗi lần refresh là một bộ ảnh mới nên có ảnh phải tải lại. Ảnh đầu rớt một lần
  (web tự xin lại sau 0,5 giây) thì thẻ vẫn hiện, trống; ảnh đầu về chậm thì các thẻ sau lên trước. Giờ mỗi thẻ đợi ảnh của mình và đợi
  thẻ bên trái (`before` trong `gallery.js`), tối đa 1,8 giây tính từ lúc trang hiện.
- **Vào web lần đầu nhanh hơn, không còn trang trắng** (25/12, khách báo vào bị lag). Nặng nhất: trang phải đợi file kiểu chữ của
  Google rồi mới vẽ, nên mạng nào chậm hoặc chặn Google thì **trắng tinh**; giờ luật font nằm trong `css/tokens.css`, chữ đợi tối đa
  1 giây. Nút kính ở trang chủ tạo sau khi trang đã hiện và đứng yên (trước đó giữ cả trang khoảng 0,5 giây), vẽ tối đa cỡ 60 hình/giây.
  Trang đầu không tải `editor.css` trước, không tải 5 ngôn ngữ chưa dùng, không tải 3D và phần xuất file (`MAKER`, `CL.loadMaker`).
  Ảnh trang chủ có bản 800 cho điện thoại. Archive: định dạng số tạo một lần, thẻ dựng 8 cái mỗi khung hình, ảnh còn lại xin 12 cái
  mỗi lượt. Đo trên máy này, giả lập điện thoại yếu mạng 1,6 Mbps: hiện sau 2,4 giây (trước 3,4), tải 442 KB (trước 877). Chưa thử trên
  điện thoại thật.
- **Bấm Type lần đầu hết khựng** (25/12). Ba nhịp: ký hiệu ∠ và ↔ không có trong font của web (đi tìm font khác, 11 ms), nền số bước
  đổi màu, danh sách font bo góc hiện lên. Hai cái sau vẽ trước bằng bản sao không được, phải dùng chính phần tử thật: `faintNumber`
  và `faintFonts` trong `editor.js`. Muốn biết trình duyệt phải làm mới kiểu vẽ nào: ghi trace nhóm `gpu.dawn`, xem `label` của
  `CreatePipelineAsyncEvent::InitializeImpl`.
- **Lần bấm đầu trên máy mới bớt khựng** (25/12). Trình duyệt mới đứng lại mỗi khi gặp một kiểu vẽ lần đầu. `js/studio/first-paint.js`
  vẽ trước từng kiểu (thanh màu Gradient, cửa sổ Export, khung chọn chữ, ô tải logo, tường nền 3D), gần như trong suốt, lúc không ai
  chạm vào trang. Gradient 240 → 60 ms, Export 240 → 25 ms, 3D 130 → 0, Logo 90 → 0. Mảnh vẽ phải dùng đúng class thật, và phải
  để đủ lâu (120 ms) mới có tác dụng. Không vẽ khi đang ở bước Shape: ở đó làm khựng hàng son lúc lăn chuột (100–240 ms). File 3D của cây son đang mở tải cùng lúc với script Studio (`app.js`), ảnh hàng Shape chụp
  ngay khi có chữ: ở máy mới các dáng hai bên ra sớm hơn khoảng 0,7 s.
- **Chụp ảnh hàng Shape không chặn card đồ họa** (25/12). Ảnh chụp trong worker giờ được thu nhỏ và lấy về phía sau
  (`fetchPicture` trong `booth.js`: blit, PBO, fence), trước đây mỗi ảnh giữ card khoảng 20 ms đúng lúc cây son đang bay.
  Ảnh ra giống hệt, mỗi dáng khoảng 80 ms thay vì 110 ms. Máy không có WebGL2 thì lấy theo cách cũ.
- **Lăn hàng Shape hết bóng ma** (25/12). Ảnh nhòe làm sẵn rộng 120% nhưng luật chung `img { max-width: 100% }` (`base.css`)
  ép nó còn 100%, nên nằm lệch khỏi ảnh nét và thấy hai cây son chồng nhau lúc đổi. Đã cho `max-width: none` (`editor.css`).
  File 3D của mười hai dáng cũng tải ngay từ lúc mở Studio, bốn cái một lượt: lần đầu vào máy mới các dáng hai bên ra sớm hơn.
- **Khung 3D dựng cùng lúc với trang Studio** (25/12). Trước đây 3D chỉ dựng khi chuột đứng yên một lúc, nên mở hay refresh
  Studio rồi bấm Shape ngay thì cây son bay đi như tờ giấy phẳng; vào 3D một lần rồi mới đúng. Giờ `raise3D` (`editor.js`)
  dựng khung 3D ngầm dưới hình 2D trước khi trang hiện ra (`CL.ahead`), three.js tải cùng các file Studio (`CL.loadStudio`),
  máy chậm thì làm tiếp từng phần ngắn, không chờ chuột. Bấm Shape sớm hơn nữa thì chờ 3D tối đa 0,9 s rồi mới đi (`hurry3D`).
  Mạng yếu hoặc tiết kiệm dữ liệu (`CL.slowNet`) thì không tải trước. Bấm 3D lúc son đang quay về 2D: giờ được nhớ (`rise`).
- **CL-SC02 theo mẫu in: nắp 30 / thân 45 mm** (24/12, chủ dự án chọn). File Blender R14 là 31 / 44; trên web đường ráp, cổ và ren
  dời lên 1 mm, phần thành thẳng bù lại (`containers.js`, `assets/models/cl-sc02.bin`). **Xuất lại từ R14 sẽ mất chỗ sửa này**
  trừ khi file Blender cũng được đổi. Ảnh vỏ trống đã dựng lại; 13 ảnh Archive của dáng này và ảnh bộ Froggy
  cũng đã dựng lại theo 30 / 45, cả ảnh thường và 4K.
- **Nút xanh, Don't save đỏ, thanh Body / Cap xám** (24/12). Render, Next, Export (và Download trong đó) và Save dùng
  `--second` như các nút phụ; Don't save và nút xóa dùng đỏ `#d42a37` ở cả hai nền.
  **Mọi thanh chọn một kiểu** (menu trên cùng, các bước, Body / Cap, 2D / 3D, Solid / Gradient, chất lượng...): nền xám `--track`,
  viên trắng trượt tới phần đang chọn, phần khác mờ 0.6; chữ đang chọn đậm lên bằng nét viền `--lit` nên không xê dịch. Luật chung ở `base.css` ("One look for every switch"); thanh mới không cần tô màu riêng.
- **Hộp Export: xem trước PDF nằm trọn** (24/12). Hai trang rộng bằng nhau, luôn thấy hết, không phải cuộn (`.ex-preview` trong `base.css`). Nền xám cao theo cột lựa chọn bên cạnh, luôn phủ tới đáy hộp; hộp cao như nhau ở mọi định dạng (chỗ của "Chất lượng PDF" luôn được giữ).
- **2D / 3D ↔ Shape: một cây son duy nhất, không bóng** (24/12). Ảnh trong hàng Shape chụp đúng như 3D bên Color: màu phẳng, không
  bóng dưới chân (`quickBooth(…, live)`), nên lúc ảnh thay chỗ cây son thì không đổi màu. Bóng ở 3D nhạt dần khi son rời sàn
  (`shade`). Nền thẻ là nền sáng giữa của sân 3D (`layPaper`, `assets/models/shape-wall.png`), để nắp trắng không chìm. Việc chạy nền (dựng 3D, chuẩn bị Render) đợi hiệu ứng xong (`stageBusy`). Các thẻ bên chỉ hiện khi thẻ giữa đã đục.
  3D chưa sẵn sàng thì hình 2D tự bay (`drawn()` trong `editor.js`), không dựng 3D trên sân trước nữa.
- **Bấm nhanh 2D ⇄ 3D: hết bóng ma** (24/12). Quay lại giữa chừng thì đo chỗ hình 2D sau khi bỏ phần đang phóng (`switchView`); ảnh mờ
  của màu cũ (`p3d-ghost`) tắt ngay khi cây son bắt đầu quay hoặc bay (`_endFades`).
  Đã qua 3D rồi về 2D thì vào Shape cây son từng tàng hình suốt đường bay (khung 3D còn `opacity: 0`); `lift` trả lại.
- **Lần đầu mở Studio: bấm Shape / 3D không khựng** (25/12, đo trên trình duyệt mới tinh, bấm sau 0,7 giây: khung hình trễ nhất lúc bay 265 → khoảng 35 ms).
  - Ảnh cho hàng Shape chụp ở **luồng riêng** (`js/render/photo-worker.js`, máy ảnh dùng chung `booth.js`), kèm sẵn bản xám và hai bản mờ. Trình duyệt không
    chạy được thì tự về cách cũ, chụp trên trang (`CL.photoBooth.away`). Luồng riêng nạp đúng các file `?v=` của trang, nên đổi file nào chỉ cần tăng số như thường.
  - `Preview3D.brew`: card đồ họa học hết shader cùng lúc ở phía sau, trang không phải chờ.
  - Hình phẳng dùng làm bề mặt 3D vẽ bằng CPU (`plain` trong `exporter.js`): hình đầu tiên vẽ bằng card làm cả trang đứng hơn 0,1 giây.
- **Archive: hết nháy trắng** (25/12, `gallery.js`).
  - Cuộn nhanh (`RUSH`) thì các thẻ kế tiếp có sẵn, không đợi hiện dần; cuộn chậm vẫn trồi lên như cũ.
  - Ảnh tan vào bằng `animate` thay cho CSS transition: transition bị `content-visibility` giữ lại, cuộn tới nơi mới chạy nên thấy ô màu trơn. Thẻ đã tới gần thì giữ nguyên hình (`is-drawn`).
  - Thẻ trồi lên cùng lúc với ảnh của nó (đợi tối đa 1,8 giây); nền chờ là màu giấy của ảnh `#eeebe6`, không còn ô hồng, ô xám.
  - Chuyển Liptint / Packaging / Concept, Archive / Community: lần nào các thẻ cũng trồi lên y như lúc refresh trang (`riseAgain`, chủ dự án chọn). Ảnh đầu của hai mục kia tải sẵn lúc rảnh.
- **2D → Shape: hết khựng lúc bấm** (25/12, đo bằng chuột thật ngay sau khi đổi màu).
  - Khung 3D đang ẩn giữ nguyên cỡ (`_misfit` trong `preview3d.js`). Trước đây mỗi lần về 2D nó bị thu còn 300×300, lần bấm sau phải cấp lại bộ nhớ hình.
  - Chuột nằm trên nút Shape thì không chụp ảnh nào (`busy` của `photos` trong `editor.js`); trước đây lại chụp dồn đúng lúc bấm. Ảnh còn thiếu được chụp
    khi son đã đáp, từ giữa ra, cách nhau `BREATH` (`shape-photos.js`).
  - Bảng bên phải lui hết rồi các thẻ mới ra, tên dáng hiện khi thẻ không còn đè lên (`put` trong `shape-carousel.js`).
- **2D → Shape một nhịp, menu ngôn ngữ** (24/12).
  - **2D → Shape:** không dựng 3D trên sân trước nữa. Khung 3D nằm phẳng đúng dưới hình 2D (`lift` trong `editor.js`,
    `shotLies` trong `preview3d.js`), rồi vừa bay về thẻ vừa xoay ra. Bản đang phóng to hoặc kéo lệch cũng vậy
    (`cut` trong `onStage`: chỉ thấy trong khung sân, mở dần khi bay). 3D chưa sẵn sàng: xem mục trên.
  - **Zoom trong 3D:** cây son vẫn tự xoay; chỉ bấm chuột hoặc phím mới dừng.
  - **Màu:** nút thứ hai, nút ngôn ngữ và dấu tích bước xong nền xanh dương. Thử cam nhạt một hôm rồi quay lại xanh. Đổi màu chỉ ở `--second`, `--on-second`, `--second-deep` (`tokens.css`), nút dùng `.btn-second`.
  - **Menu:** cuộn mở từ nút xuống và cuộn lên khi đóng (`menuDown` / `menuUp`), chữ đứng yên dưới mép cuộn.
- **PDF xuất từ web theo mẫu in** (24/12). Trang 2 của PDF giờ là Print Guideline 480 × 270 mm, tỉ lệ 1:1, dựng theo
  bố cục "Coslab - Mau in cho Claude.pdf" (`js/render/print-guide.js`): khung thông tin, rồi năm nhóm Front & back,
  Gradation, Color layout, Print layout, Proposed print area. Đường nét và chữ là vector; màu, artwork là ảnh theo DPI
  đã chọn. Mọi nhóm chung một đường đáy và một đường ráp nắp, kích thước chung một hàng. Mực trắng vẽ màu cyan.
  - "Proposed print area" là vùng an toàn của Studio, chưa phải vùng in nhà máy xác nhận.
  - Số đo lấy từ `containers.js`, khớp bảng số đo của mẫu in ở cả 12 mã.
  - Nút quay lại ở góc trái Studio cũng nền xanh. Tên file có chữ "đ" không còn bị rớt chữ (`CL.slug`).
- **Shape về 2D một nhịp, không bóng ma, nút xanh** (24/12).
  - **Shape → 2D:** vừa bay về vừa gập phẳng (`foldK` trong `preview3d.js`, `folds / lie()` của `onStage` trong
    `editor.js`), tới nơi là hình 2D luôn. Ảnh trong thẻ ẩn ngay khi cây son 3D thay chỗ (`bare` trong
    `shape-carousel.js`), nên không lộ viền ảnh cũ. Bản 2D đang phóng to hoặc kéo lệch khỏi khung: về 3D rồi mới gập.
  - **3D → Shape:** xoay về đúng góc của ảnh ngay trên sân trước (`facePhoto`), rồi mới bay.
  - **Bóng ma khi 3D → 2D rồi bấm nút đặt lại góc nhìn:** hình 2D trượt đi trong khi khung 3D gập về chỗ cũ. Giờ khung
    3D đi theo hình 2D trong đúng khung hình đó (`followDrawing`).
  - **Chữ trong hộp thoại đứng yên:** hộp thoại, menu, toast chỉ mờ hiện, không phóng hay trượt; hộp thoại giữ lớp vẽ
    riêng suốt lúc mở (trước đó chữ đổi cách vẽ khi hiệu ứng xong nên trông như nhích).
  - **Nút viền mảnh bỏ hết:** `.btn-outline` thành `.btn-blue` (nền `--blue`, chữ trắng), nút ngôn ngữ cũng vậy.
- **Bước Shape: chính cây son 3D bay vào hàng ảnh** (24/12). Trước đây hàng nhận một bản chụp của thứ đang
  hiện trên sân (hình vẽ 2D phẳng, hoặc khung 3D ở góc bất kỳ) rồi mờ sang ảnh chụp ở tư thế khác: thấy hình
  phẳng nằm trong thẻ, chữ bị nhân đôi, tư thế giật.
  - **Đường bay thật.** Hàng chỉ nhận cây son từ khung 3D: chính canvas của nó (`#preview3dHost`) được dời bằng
    transform theo đường của carousel (`onStage` trong `js/pages/editor.js`, lớp `.is-flying`; sân khấu của
    carousel giờ có dạng `{ fly, land, rest, near }`), trong lúc khung 3D đưa cây son về đúng tư thế của ảnh
    (`Preview3D.shotAt / shotFree`, `shotK`; `CL.shotPose` trong `js/render/hq-render.js` lấy đúng máy ảnh của
    buồng chụp). Ảnh thay vào khớp từng điểm ảnh, chỉ đổi ánh sáng.
  - **Từ 2D:** hình vẽ dựng lên 3D trước (`switchView('3d', true)`: 720 ms, dừng ở góc của ảnh, không tự xoay),
    rồi mới bay. Lúc về, gần tới nơi (`NEAR` 0.93) là gập lại 2D luôn, không có nhịp dừng.
  - **Hàng không hiện vỏ gốc nữa** (`stock: () => null`, lớp `is-bare is-own`): dáng nào chưa có ảnh son đã phối
    thì chưa hiện, và các dáng cạnh bên chỉ xoè ra khi ảnh của chúng đã có (`wait: 1600` của `CL.shapeCarousel`).
    Ảnh được chụp sẵn sớm hơn: cả khi người dùng bật 3D trước (trước đây phần chụp sẵn bị bỏ qua), khi con trỏ
    tới nút Shape (`hurry` chụp hết chứ không riêng dáng giữa), và không bao giờ chen vào lúc son đang dựng hay
    đang bay (`rowComing` trong `stageBusy`). Đo trên máy này: ảnh đủ 12 dáng sau khoảng 5,5 s kể từ lúc mở
    Studio; bấm Shape sớm hơn thế thì dáng giữa đứng một mình khoảng 1 s rồi các dáng kia mới xoè ra.
  - **Bấm Shape khi khung 3D chưa kịp có:** chờ tối đa 2,4 s (thêm 1,5 s nếu son đang dựng dở, trước đây hết giờ
    giữa chừng là kẹt `is-turning`); vẫn chưa có thì hàng tự hiện trên hình 2D.
  - **Khách vào lần đầu:** ảnh của mỗi dáng phải chờ tải file 3D của dáng đó (`assets/models/*.bin`, 0,6–1 MB,
    khoảng 1 s mỗi file trên bản live) nên 12 ảnh mất hơn 10 s. Giờ Studio tải sẵn cả 12 file ngay sau thư viện 3D
    (`CL.Preview3D.preload`, ngoài luồng chính; file của dáng đang dùng trước, rồi ba file một lượt, dáng gần
    trước). Lần sau thì service worker đã giữ sẵn.
  - Nút **Don't save**: viền đậm hơn (một vòng 0,5 px bên trong viền, nút giữ nguyên cỡ).
- **Tải lần đầu: không khựng** (24/12). Lần đầu trình duyệt vẽ một thứ gì (lớp, ảnh, nhất là shader 3D) nó
  phải "làm" thứ đó, và đứng hình đúng lúc hiệu ứng đang chạy. Không bỏ được, chỉ dời đi hoặc cắt nhỏ:
  - **Vẽ khuất rồi mới hiện.** Trang được dựng và vẽ ở `opacity 0.004`, đến khi khung hình đều mới hiện
    (`calm` trong `js/app.js`; trang đầu chờ tối đa 700 ms, trang sau 500 ms). `CL.shown` = trang đã hiện;
    `CL.ahead(promise)` = việc trang muốn xong trước khi hiện (font của chữ trên thẻ, diễn tập mở thẻ Archive,
    script Studio khi Saved có thiết kế hộp).
  - **Shader 3D học từng cái.** `Preview3D.learn(pause, go)` (`js/render/preview3d.js`) vẽ riêng từng loại bề
    mặt vào đúng 1 điểm ảnh, nghỉ sau mỗi lần có shader mới (một shader 0,1–0,5 s, trước đây 8–14 cái dồn
    vào một khung: 0,5–1,6 s). Dùng ở: khung 3D Studio (`warm3D` và `switchView('3d')` trong `editor.js`),
    buồng chụp ảnh dáng (`quickBooth` trong `hq-render.js`), ảnh 3D thẻ Saved (`shotFrom` trong `exporter.js`).
    Thêm chất liệu mới cho cây son thì không phải làm gì: `learn` tự thấy.
  - **Việc nặng chỉ chạy lúc nghỉ**, mỗi lần một phần: không ai chạm 300 ms và không có hiệu ứng nào đang
    chạy (`rest()` trong `editor.js` và `my-designs.js`, `quiet()` trong `shape-photos.js`).
  - **Render studio.** Thư viện path tracer biên dịch shader 4 lần, lần cuối chặn cả trang 25–77 giây
    (màn hình đứng). Giờ biên dịch một lần, chạy nền (`compileMaterial` trong `renderHQ`; `brewing` để lần
    render sau chờ lần biên dịch đang chạy), vòng render chờ `isCompiling`. Ảnh ra giống hệt.
    **Đừng gọi thứ gì hỏi GPU (đọc trạng thái shader, `readPixels`) khi shader còn đang biên dịch.**
  - **CSS.** Một luật dạng `:has(…) … ::placeholder` làm trình duyệt tính lại style cả trang mỗi lần thêm
    hay bớt một phần tử (Studio 6,9 ms, Archive 9,7 ms mỗi lần; giờ 0,4–0,6 ms). **Đừng viết `:has()` và
    phần tử giả trong cùng một luật**: đặt biến trên phần tử cha (`--pp-hint` ở `.pp-type-row`).
  - **Saved.** Ảnh 3D của thẻ làm sau khi trang hiện, từng phần lúc nghỉ (trước đây đứng 0,9 + 1 + 0,9 giây
    trong 4 giây đầu); nén bằng `toBlob`. Chữ trên bản vẽ phẳng của thẻ ẩn đến khi font của nó về
    (`.is-lettering`), không còn hiện font thay thế rồi đổi dạng.
  - **Xuất file.** Ảnh 3D đầu tiên của hộp thoại xuất (`renderCanvas3D`) cũng học từng shader, trang vẫn
    vẽ khung hình ở giữa (trước: đứng một mạch).
  - **Ô gợi ý Pantone** (5 ô dưới "Drag your own colour"): tên dài (Rubine Red C, Process Blue C, Orange
    021 C…) bị cắt "…"; giờ chữ tự nhỏ lại cho vừa ô, thấp nhất 8px (`--w` = bề rộng tên ở 10px, do
    `pantone-picker.js` đo; CSS `.pp-near span` dùng đơn vị `cqi`). `Rhodamine Red C` viết gọn `Rhod. Red C`.
  - Còn lại, không cắt nhỏ hơn được với three.js r149: mỗi shader liên kết một lần 0,1–0,5 s (lúc nghỉ, một
    lần mỗi phiên trình duyệt), và tạo khung WebGL đầu tiên khi trình duyệt vừa mở (tới 0,5 s).

- **Nhấn/chọn: chữ đứng yên** (24/12). Nút có chữ không còn co lại khi nhấn (`scale` làm chữ nhích
  0,3–2,5px rồi bật về): thay bằng mờ nhẹ `opacity: 0.72`, gom ở một chỗ, `css/editor.css` mục
  "Press" (danh sách: `.btn`, nút bước, 2D/3D, Thân/Nắp, hàng lựa chọn, thẻ…). Chỉ nút tròn không chữ
  (`.icon-btn`, `.dot`, `.theme-btn`, `.sc-toggle`) còn co nhẹ. **Đừng thêm `scale`/`transform` vào
  `:active` của nút có chữ.** Nút kính ở Home không phình khi nhấn; tên thương hiệu không co khi rê chuột.
- **Tải lần đầu: chữ chờ font** (24/12). Trước đây thanh menu hiện bằng font thay thế rồi đổi sang
  Plus Jakarta Sans (rộng lệch 2–4px, cao 2px), dấu tiếng Việt về sau nữa. Giờ `css/base.css`
  (`faceWait`) giấu header, `#app`, footer tối đa 1,2 giây; `js/app.js` (`showWords`) cho hiện ngay khi
  font về (kèm font của ngôn ngữ đang dùng). `index.html` preload 2 file font (Latin, Việt): nếu
  Google đổi tên file thì lấy tên mới trong stylesheet của họ. Chữ lớn ở footer (Inter) cũng chờ font
  của nó (`has-mq`). Ảnh không tải được thì tự hỏi lại tối đa 3 lần (`js/app.js`, nghe `error`), và
  `sw.js` hỏi mạng lại một lần (`net`).
- **Hộp: tên màu đúng với màu** (24/12). Màu trong bản vẽ hộp Archive không thuộc bảng Pantone;
  trước đây gọi bằng mã Pantone gần nhất nên hai ô cùng mã mà khác màu. Giờ `CL.pantone.own(hex)`:
  đúng màu của một mã thì trả mã đó, không thì hiện chính nó (`#C9D95B`, `drawn: true`), không đánh
  dấu mã nào, ẩn nút lưu màu. Chọn một mã Pantone thì ô đó mới mang tên Pantone. Mực chữ của hộp cũng vậy
  (`inkOf` trong `js/studio/box-panel.js`).
- **Hộp: kéo chữ trên bản 2D** (24/12). Kéo ngay trên chữ ở bản trải phẳng (`js/studio/box-stage.js`,
  `carry`); lúc kéo chỉ nhóm chữ được dời bằng `translate`, thả ra mới vẽ lại một lần. Lưu ở
  `box.text.move = { x, y }` (mm, tính từ chỗ đặt sẵn); `js/render/box.js` (`hold`, `moveRoom`) giữ chữ
  nguyên vẹn trong mặt trước (hộp Archive: mặt trước và mép trái). Chọn Trên/Giữa/Dưới thì bỏ `move`.

- **Đổi ngôn ngữ: chữ đứng yên** (24/12). Ba nguyên nhân làm chữ xê dịch: (1) chữ tiếng Việt, Hàn,
  Trung, Nhật là file font riêng, vẽ bằng font thay thế trước rồi mới đổi; (2) Home và Archive chạy lại
  hiệu ứng trượt lên; (3) Archive dài (nhất là điện thoại) bị cuộn về đầu. Sửa trong `js/app.js`:
  `CL.setLang` chờ font của ngôn ngữ mới (`lettersIn`, tối đa 0,7 giây) rồi mới hiện;
  `CL.smoothly(change, until)`; `render()` giữ chiều cao `#app` và chỗ đang cuộn khi `rerender`, gắn
  `#app.is-redrawn` 2,5 giây (layout.css cho thời gian hiệu ứng vào = 0, không dùng `animation: none`
  vì gỡ ra sẽ chạy lại). Dấu tiếng Việt tải sẵn lúc rảnh (`viLetters`). Menu ngôn ngữ đóng chỉ mờ đi;
  nút ngôn ngữ nhấn không co lại nữa. Trang nào thêm hiệu ứng vào mới thì thêm vào dòng
  `#app.is-redrawn` đó.
- **Hộp riêng, bước Size: 4 lỗi** (24/12). Ô size bên cạnh không còn trống: ảnh size chụp ngay khi mở
  Studio và ngay khi sân khấu đứng yên (`shapePhotos` thêm `keep`, `eager`, `format`; ảnh hộp là JPEG
  cho nhanh), ảnh cũ ở lại cho đến khi có ảnh mới. Từ tờ 2D bấm Size: hộp gập lại 3D (hoặc quay về
  đúng mặt) rồi mới bay sang hàng ảnh (`boxStage.standing`, `syncSizes` chờ tối đa 1,6 giây). Nền sau
  hộp ở lại khi hộp bay đi (`.is-away .box-stage > *`), không lộ nền chấm 2D. Chữ mẫu trong danh sách
  font chỉ hiện khi font của nó đã tải (`is-waiting`), không nhảy kiểu chữ.

- **Gradient màu → Trong suốt học theo Illustrator** (file `gradient test.ai`, kiểu Classic):
  stop 0% opacity vẫn giữ màu riêng của nó, nên màu vừa nhạt dần vừa ngả về màu đó, và màu với độ
  trong cùng chạy theo một midpoint. Màu của stop đó là **trắng** (`CLEAR_INK = '#ffffff'`): ngày 2/12
  chủ dự án sửa file `.ai` từ đen `#231F20` sang trắng (1,1,1), vì bản đen làm màu ngả xám, đục. Đã áp
  dụng cho thanh blend, 2D, 3D và HQ (`CLEAR_INK`, `fadeColour` trong `js/render/lipstick-svg.js`).
  Công thức lệch file `.ai` mới tối đa 3/255 (midpoint 70%) và 2/255 (tuyến tính).
- **3D**: cổ của thân đặc chìm dưới nắp mờ dần, không còn hình ellipse hay vệt trong nắp.
- **HQ, thân mờ dần**: hết vệt tối khoảng 1/3 dải màu. Nguyên nhân là lớp lót trắng được studio chiếu
  sáng: ánh sáng nó hắt lại tụt hẳn ở một độ cao. Lớp lót giờ tự sáng đều (`LINING_GLOW`), đường mở giữ
  nguyên. Đo trên `peach-fizz` (thân Clear → `#e5554f`, 600×750, 160 samples): G hết tụt 7,8 → còn
  trong mức nhiễu, màu vùng đậm lệch dưới 4/255. Đổi đường mở (tuyến tính, smoothstep, theo
  `skinAlpha`) chỉ giảm được khoảng 1/4 vệt.
- **HQ**: chỗ còn màu thì không thấy ren cổ, cây cọ hay ruột bên trong. Cách làm: lớp lót trắng ngay
  dưới lớp màu, mở dần theo cùng "veil" với 3D, và thân được cắt đúng mặt phẳng seam (`cutAt`).
- **HQ, đường nối nắp–thân** (2/12): hết vạch sáng đứt nét khi nắp và thân cùng mờ dần. Lớp màu của thân
  giờ chạy lên tới đúng mép nắp. Lớp màu và lớp lót cũng tách khỏi mặt nhựa ở các mặt phẳng (vai,
  vành nắp), trước đây chúng nằm cùng mặt phẳng nên bộ render chọn ngẫu nhiên.
  Đo trên `peach-fizz`: chênh lệch giữa hai hàng liền nhau ở chỗ nối giảm từ 23,9 xuống 1,6.
- **Thẻ Archive và Saved bớt bo góc** (2/12): góc thẻ còn 16px (trước là 33px), thanh tên còn 6px.
- **Nắp và thân cùng một cơ chế gradient** (2/12): đã kiểm tra thanh blend, 2D, 3D và HQ. Cùng một
  thiết kế thì màu theo chiều cao của nắp và thân khớp nhau, chỉ lệch vài đơn vị. Đã sửa một chỗ lệch
  trong HQ: khi đoạn chuyển màu của nắp ngắn, phần trong suốt phía trên bị lớp lót trắng che nên ra
  trắng đục, còn ở thân thì trong. Giờ lớp lót và độ dày lớp màu đi theo đúng đoạn chuyển màu của
  từng phần (`veilAt(…, own)`, commit `6557188`). Kiểu chuyển màu hết chiều cao không đổi. Trong nắp,
  ren cổ và nút chặn vẫn được giấu lâu hơn trong thân (`VEIL_NECK`), để không hiện thành vạch cứng.
- **Render lại 13 mẫu Archive có gradient** (2/12) theo công thức trong `docs/archive-renders.md`,
  với màu nhạt dần về trắng và bản sửa nắp ở trên: peach-fizz, cherry-jelly, red-cap, berry-ombre,
  tangerine-pop, cloud-nude, sunset-soda, lilac-milk, strawberry-milk, honey-glow, coral-reef,
  peony-bloom, seoul-blossom. Ảnh có phiên bản `?v=30` trong `gallery.js`.
- **Nút bo tròn (pill) cân lại** (2/12): chữ sát đầu tròn được cộng thêm 0,1073 × chiều cao (phần
  đầu tròn lấy mất), icon ở đầu tròn nằm đồng tâm, cách mép (cao − icon) / 2 tính cả viền 1px, khoảng
  icon–chữ = max((cao − icon) / 2, padding − (1lh − 1cap) / 2). Nút chỉ có icon thành hình tròn (nút
  quay lại ở chân Studio, Save/Export khi thanh trên chỉ còn icon). Biến `--h`, `--px`, `--icon` trên
  `.btn` trong `base.css`; các nút riêng của Studio ở cuối `editor.css`. Nút góc vuông của bảng logo
  dùng `.btn-rect` (padding đều). Điện thoại không đổi, trừ nút quay lại ở chân trang.
- **Thẻ Archive, bo góc** (2/12): chủ dự án muốn thanh tên và các nút tròn. Thanh tên khi đóng là viên
  thuốc (23px); nút +/× và nút tải xuống ngay trên nó là hình tròn, đồng tâm với đầu viên thuốc
  (23 − 7 = 16). Khi mở, tấm kính bo 6px (thẻ 16 − khoảng cách 10). Thẻ giữ 16px; muốn đồng tâm hẳn
  với viên thuốc thì thẻ phải 33px như trước 2/12. Khi mở chỉ hai nét của dấu + xoay thành ×. Đường kẻ
  trên tên khi mở thụt 18px như các hàng trên. Các số suy ra từ `--r-card`, `--sc-gap`, `--r-bar`,
  `--bar-pad` trong `pages.css`.
- **Chuyển động khi rê chuột và nhấn** (2/12): bỏ hết `transition: all` (16 chỗ), chỉ chuyển những thuộc
  tính thật sự đổi. Nút nào chưa có thì thêm cái bóp nhẹ khi nhấn bằng thuộc tính `scale` (không đụng
  `transform` sẵn có): 0,96 nút thường, 0,92 nút tròn nhỏ (ô màu, nút giao diện, nút + của thẻ
  Archive), 0,98 thẻ và hàng rộng. Khối quy tắc ở cuối `editor.css`. Vòng quanh ô màu khi rê chuột giờ
  hiện dần (danh sách bóng phải bắt đầu bằng bóng inset của ô thì mới chuyển mượt). Bảng màu vẽ lại
  sau mỗi lần chọn, nên ô / thẻ vừa chọn "nảy" nhẹ (`popPicked` trong `editor.js`); công tắc có thanh
  trượt thì không cần. Nút copy màu đổi sang dấu tích bằng cross-fade và không còn tụt khi nhấn; nút
  dán màu mờ đi sau khi bấm; bảng "Drag your own colour" mở chậm, êm hơn (0,62s); nút trong hộp
  thoại Render HQ còn 34px.
- **Lần đầu bật 3D và lần đầu vào trang Design không còn khựng** (2/12): trước đây đúng lúc bấm 3D
  (hay lúc trang Design vừa hiện) máy mới tải three.js (600 kB), tạo WebGL và ánh sáng, dựng ống và
  biên dịch shader: đo trên máy bàn nhanh 30 + 93 + 60 + 114 ms, máy yếu hơn 1 s. Giờ Studio làm sẵn
  từng phần lúc máy rảnh, bắt đầu 1,5 s sau khi mở (`warm3D` trong `editor.js`), và vẽ khung đầu tiên
  khi còn ẩn để shader biên dịch trước; bấm 3D chỉ còn việc hiện ra. Trang Design chờ trang vào xong
  (0,6 s) rồi mới dựng 3D từng phần lúc rảnh (từ 23/12 trang Design chỉ còn ảnh, không còn 3D).
  Không làm sẵn khi bật tiết kiệm dữ liệu hoặc mạng 2G. Dựng mỗi trang chỉ mất 3–22 ms, không
  phải nguyên nhân giật.
- **Gọn hơn ở Studio** (2/12): bước Logo không còn khung "Colour note" mở sẵn, chỉ còn một dòng gấp
  lại như ở bước Màu (cả hai dùng `details.color-note-mini`; PDF vẫn in đủ). Rê chuột vào bảng "Drag
  your own colour" giờ chỉ tô nền nhạt hàng tiêu đề, không viền đậm. Thẻ đang chọn (chất liệu, cặp màu)
  có viền trắng và nền xám đậm hơn lúc rê chuột một chút, thay cho viền đen.
- **Đường nối nắp–thân ở 2D, 3D trực tiếp và HQ** (2/12): mô hình có khe 0,08 mm cao, sâu khoảng 5 mm
  giữa vai thân và đáy nắp. Ánh sáng không lọt vào nên HQ vẽ thành vạch gần đen, đứt quãng (trên vỏ
  nhạt màu trông như vết xước); 3D trực tiếp tô màu phẳng nên không có đường nối nào. Giờ phần nào
  không trong suốt thì khe được đóng lại và thay bằng một rãnh nhỏ ở mép (`seamGroove` trong
  `preview3d.js`, HQ dùng chung). Rãnh cao 0,15% chiều cao vỏ mỗi bên và sâu gấp đôi số đó. HQ tự
  chiếu sáng rãnh thành một đường mảnh, liền, cùng tông màu vỏ nhưng đậm hơn, giống đường nối ở bản
  2D. 3D trực tiếp tô rãnh bằng tông đó (`SEAM_TONE` nhân với chính màu vỏ, không tối hơn
  `SEAM_FLOOR`, nên vỏ màu tối có đường nhẹ hơn), đậm nhất ở đáy rãnh và nhạt dần ra mép nên mảnh
  như ở HQ. Nhựa trong vẫn giữ nguyên mô hình (ánh sáng đi qua được). Nhờ vậy vạch sáng lốm đốm ở chỗ
  nối của các mẫu nắp trong phai màu (như peach-fizz) ở 3D cũng mất. Bản 2D bỏ vạch đen + vạch trắng
  cũ (trên vỏ tối trông như vạch sáng): mỗi phần không trong suốt tự vẽ một dải mảnh ở mép nối của nó
  bằng đúng tông trên, dưới lớp đổ bóng (`seamBand` trong `lipstick-svg.js`); phần trong suốt đã có
  viền riêng. `SEAM_BEVEL`, `SEAM_TONE`, `SEAM_FLOOR` nằm ở `lipstick-svg.js`, 3D và HQ dùng chung.
  Đo đỉnh vạch: hồng 2D (190,137,145), 3D (193,141,150); xám graphite 2D (59,62,65), 3D (56,59,62).
- **Zoom 2D trượt mượt** (2/12): mọi kiểu zoom (lăn chuột, pinch, nút, phím, nút vừa khung, nhấp đúp)
  trượt tới đích theo từng khung hình (`zoomFrame` trong `editor.js`, 90% quãng đường sau 0,13 s).
  Trước đây mỗi nấc chuột nhảy ngay 21%. Điểm dưới con trỏ đứng yên khi zoom; lăn hoặc bấm nhanh thì
  cộng dồn từ đích đang tới; kéo canvas thì dừng trượt. Bỏ transition CSS `is-smooth-zoom`.
- **3D xoay nhanh hơn** (2/12): Studio một vòng khoảng 14 s (trước 19 s), trang Design 22 s (trước 30 s).
- **Canvas 2D hết giật khi kéo, zoom** (2/12): bóng đổ mềm của tuýp tách khỏi hình. Trước đây
  `filter: drop-shadow(0 24px 44px …)` trên `.canvas-svg-root` làm mờ lại cả hình ở mỗi khung kéo, zoom,
  mỗi lần kéo chữ và đổi màu. Giờ bóng là `svg.canvas-svg-shadow` riêng (viền nắp + thân, mờ 0,09), độ
  mờ 44px và lệch 24px vẽ sẵn trong SVG (`feGaussianBlur`), nên chỉ tính một lần, khi đổi kiểu tuýp
  (`render2DCanvas`), không tính lại ở mỗi khung kéo hay zoom. Đo trên màn hình: khớp bóng cũ (lệch trung
  bình 0,48/255; drop-shadow 44px của Chrome mờ như `blur(44px)`); phần trong suốt vẽ màu sữa nên đổ
  bóng gần như đầy, cũng đo rồi. Khung `#canvasViewport` luôn là một lớp riêng (`will-change: transform`)
  và chỉ dời (`translate`): kéo, ném chỉ di chuyển lớp đó, không vẽ lại hình. Bóng nằm cạnh hình trong
  `#canvasViewport`, `scale` theo zoom nhưng là lớp riêng nên không tính lại độ mờ
  (`applyCanvasTransform`).
- **Zoom 2D nét** (4/12): zoom là kích thước thật của hình, không còn là `scale`. `#canvasSvgHolder`
  giữ nguyên khung 100% (`--ch` cao, tỉ lệ 440 : 600) nên bố cục khung vẽ không đổi; hình bên trong
  (`.canvas-svg-root`, `position: absolute`) rộng và cao `100% × --z` quanh cùng tâm, `--z` do
  `applyCanvasTransform` đặt. Trình duyệt vì vậy vẽ hình đúng cỡ ở mỗi bước zoom: nét ở mọi mức, mọi
  trình duyệt. Trước đó `scale` trên `#canvasSvgHolder` nằm dưới `will-change: transform` của
  `#canvasViewport`: Chrome giữ bản vẽ đầu rồi kéo giãn, nên phóng to là mờ suốt (thử: bỏ `will-change`
  thì nét, có thì mờ). Đừng đưa `transform: scale` trở lại cho hình. Khi đứng yên và khi kéo, lớp nằm
  trên pixel nguyên (lệch nửa pixel là cả hình bị làm mịn); lúc đang trượt thì giữ số lẻ. Kích thước
  và vị trí hình ở 69%, 100%, 299% và trên điện thoại khớp bản cũ (đo).
  Kéo canvas bám đúng con trỏ; thả khi đang vuốt thì trôi tiếp rồi chậm dần (`THROW_MS` 140,
  `THROW_EASE` 0,1, tối đa 360px); giữ yên rồi thả thì đứng tại chỗ. Kéo chữ, logo vẫn bám trực tiếp.
- **Chế độ nhẹ cho máy không có card đồ họa** (2/12): máy chủ dự án đang chạy như vậy (WebGL báo
  "Microsoft Basic Render Driver": trình duyệt vẽ mọi thứ bằng CPU), nên cả web lag. Script đầu
  `index.html` hỏi WebGL một lần mỗi phiên (`sessionStorage` `coslab.lite`) và gắn `html.is-lite` khi
  gặp Basic Render Driver, SwiftShader, llvmpipe hay software. Khi đó: không còn `backdrop-filter`
  (kính mờ sau thanh trên, thanh Studio, menu, hộp thoại, nhãn Archive), các thanh vốn gần đục nên nhìn
  như cũ, vài thanh nhạt được đục hơn chút (cuối `base.css`); 3D xem trực tiếp vẽ 30 hình/giây
  (`LITE` trong `preview3d.js`), ảnh chụp và render giữ nguyên. Khử răng cưa 3D vẫn bật: tắt thì đường
  nối nắp–thân thành chấm. Máy có card đồ họa không đổi gì.
- **Hàng trên của khung vẽ** (4/12, `#canvasTop`): một viên ↻ + Render (`#canvasHud`) dùng chung cho
  2D và 3D nằm ở góc đầu, ba chip Thân / Nắp / Màu son ở chính giữa, nút 2D / 3D ở góc cuối. ↻: 2D về
  100% giữa khung, 3D quay tuýp về góc đầu; Render: 3D chụp theo góc đang xem, 2D theo góc sản phẩm
  mặc định (mặt in quay ra trước). Một lưới CSS nên không bao giờ đè nhau; `fitTopRow` (editor.js) đo
  bề rộng thật của ba cụm: không đủ chỗ cho chip ở chính giữa thì ba cụm cách đều (`is-even`), không
  đủ chỗ đứng cạnh nhau thì viên ↻ + Render xuống dưới chip (`is-tight`, ví dụ điện thoại, ở đó Render
  chỉ còn biểu tượng). Chủ dự án muốn hàng này cân và đều (4/12). Tên nút ↻ hiện bên dưới nút, bắt đầu
  từ mép viên (khung vẽ cắt ở trên và ở mép). Thanh zoom chỉ còn − 100% + (bỏ nút ⛶; về 100% bằng ↻,
  nhấp đúp nền, hoặc Ctrl+0). Không còn thanh nào ở đáy khung 3D, nên tuýp 3D dùng hết chiều cao.
- **Màu đã lưu** (4/12): cạnh mỗi nút chép mã màu có dấu lưu (tên màu ở đầu bảng, hai đầu chuyển màu,
  tip tối trên chấm màu, và dòng "Mã màu gần nhất" trong khung tự kéo màu, nơi cũng có nút chép).
  Bấm để lưu, bấm lại để bỏ. Tối đa 8 màu, màu thứ 9 đẩy màu cũ nhất ra (`CL.store.savedColours`,
  khóa `coslab.savedColours`, chỉ lưu mã). Hộp "Màu đã lưu" nằm dưới bảng chấm màu ở bước Màu và
  ở màu chữ: 8 ô, ô trống là vòng nét đứt; bấm một màu là dùng như chấm màu thường. Màu không dùng
  được ở chỗ đó thì không hiện (ví dụ Trắng đặc không hiện ở màu chữ và màu son), theo cùng luật
  `CL.PantonePicker.usable`. Hai nút nằm trong `pantone-picker.js` (`CL.copyColourBtn`,
  `CL.saveColourBtn`).
- **Hướng dẫn lần đầu vào Studio** (4/12, `startTour` trong `editor.js`): thay thẻ nhắc 3D đơn lẻ
  bằng 6 thẻ nối nhau, mỗi thẻ làm sáng một chỗ và tối phần còn lại: thanh bước, chọn phần (thân,
  nắp, màu son), bảng chỉnh, nút 2D / 3D, viên Render, Lưu và Xuất file. Thẻ có chấm tiến độ, nút Bỏ
  qua và Tiếp (thẻ cuối: Đã hiểu). Bấm ra ngoài thẻ (kể cả chỗ đang sáng) là sang thẻ kế; Esc hoặc Bỏ
  qua là đóng. Vệt sáng trượt từ chỗ này sang chỗ kia (`.tip-hole.is-gliding`); thẻ nằm dưới chỗ
  sáng, không đủ chỗ thì nằm trên hoặc bên cạnh, mũi tên chỉ đúng chỗ. Hiện một lần
  (`settings.seenTour`, khách đã thấy thẻ 3D cũ vẫn thấy một lần); thêm `?tour=1` vào địa chỉ
  (`#/editor?tour=1`) để xem lại. Lúc đang hiện, phím của Studio (hoàn tác, xóa, mũi tên) không chạy,
  Tab chỉ đi trong thẻ. Chỗ nào không hiện trên trang thì bỏ thẻ đó. Lời ở `ui.tour*` (8 ngôn ngữ);
  hai khóa `tip3dTry`, `tip3dLater` đã xóa.
- **Nút "?" xem lại hướng dẫn** (4/12, `helpBtn` / `#canvasHelp` trong `editor.js`, `.canvas-help`
  trong `editor.css`): nút tròn ở góc dưới khung vẽ, đối xứng với thanh zoom (máy tính: góc cuối;
  điện thoại: góc đầu, vì thanh zoom sang góc cuối), hiện ở cả 2D và 3D. Bấm là chạy lại
  `startTour`. Bên trong là một `.icon-btn.sm` như nút của thanh zoom, nên hai bên luôn cao bằng
  nhau. Đóng hướng dẫn thì bàn phím về chỗ cũ; hướng dẫn tự hiện (lần đầu) đóng xong thì có vòng
  sáng quanh nút "?" hai nhịp (`.is-ping`) để khách biết chỗ xem lại. Tiếng Ả Rập lật dấu hỏi
  (`:lang(ar)`). Bấm nút không kéo nền, không bỏ chọn, không về 100% (ba chỗ lọc `.canvas-top,
  .canvas-floating-controls, .canvas-help`). Lời ở `ui.tourReplay`; icon `help` trong `icons.js` (v=9).
- **Lớp chỉ đổi chỗ thì trượt, không mờ chồng** (4/12, `placeKey` / `layerPlaces` / `glideLayers`
  ngay trên `render2DCanvas` trong `editor.js`): Ctrl+Z, Ctrl+Shift+Z, nút góc xoay, mức cỡ chữ vẽ
  lại hình với lớp ở chỗ mới. Trước đây hình cũ mờ dần đè lên (`fadeNext`) nên mỗi chữ hiện hai lần
  trong nửa giây. Giờ `render2DCanvas` so `placeKey(design)` (thiết kế bỏ chỗ, góc, cỡ của từng lớp)
  với lần vẽ trước: bằng nhau thì đọc chỗ lớp và khung xanh đang đứng trong hình cũ rồi cho lớp mới
  chạy từ đó về (340 ms, đổi thuộc tính `transform` theo từng khung hình; không đụng dữ liệu thiết
  kế). Khác nhau (màu, phông, chữ, thêm/xóa) thì vẫn mờ chuyển như cũ. Bấm chuột là hạ cánh ngay
  (`landGlide`); hình vẽ lại thì cuộc trượt cũ dừng. Chỉ ở 2D; bật giảm chuyển động thì nhảy thẳng.
- **Vùng in nắp đều trên dưới** (4/12, `artCap` trong `containers.js` v=10): cả 12 mẫu, vùng in
  cách đường nối đúng bằng cách đỉnh nắp (ít nhất 1,16 mm), nên khung nét đứt nằm giữa nắp. Trước
  đó 7 mẫu lệch (SC04, SC05, SC06 chỉ in được nửa trên nắp; SC01, SS03, SS04, SS05 lệch 3 đến 11
  đơn vị). 2D, 3D, HQ và file xuất đều đọc `artCap` nên khớp nhau. Hai mẫu Archive có chữ trên nắp
  SC06 (`mauve-line`, `graphite-red`) đặt `y: 0.332` để chữ đứng đúng chỗ cũ, khớp ảnh Archive.
  Thiết kế đã lưu có chữ/logo trên nắp các mẫu vừa sửa sẽ dịch theo vùng in mới (vị trí lưu theo
  phần trăm vùng in).
- **Hộp thoại "Lưu trước khi thoát?"** (4/12, `askLeave` trong `editor.js`, `.leave-*` trong
  `editor.css`): trên cùng là hình cây son đang thiết kế trên nền màu riêng (`renderTight` +
  `tintOf`, như thẻ ở Saved), câu hỏi căn giữa, hai nút bằng nhau "Không lưu" / "Lưu", "Ở lại" là
  dòng chữ bên dưới. Dưới 440px hai nút xếp dọc, Lưu ở trên; màn hình thấp (dưới 520px) thì hình
  thấp lại. Escape và bấm ra ngoài vẫn là Ở lại; tiêu điểm vẫn vào nút Lưu.
- **Ô kéo màu** (4/12): nền xám khi rê chuột lên tiêu đề "Drag your own colour" lúc đang mở giờ thu
  vào quanh tiêu đề (`.pp > summary::before`, cách 4px/6px), không còn dính sát ô màu. Ghi chú ô
  "Saved colours" bỏ phần "Up to 8." (8 ngôn ngữ).
- **Nảy nhẹ khi chọn** (4/12, `popPicked` trong `editor.js`): ô vừa được chọn nảy theo số pixel
  (khoảng 5px trên cạnh dài, tối đa 10%), không còn 88% cho mọi cỡ, và không lò xo nên không giật
  ngược lại. Thẻ rộng (Màu trên / Màu dưới) vì thế chỉ nảy rất nhẹ, kể cả khi đổi Thân son ↔ Màu son.
  Đổi Màu trên ⇄ Màu dưới không vẽ lại cả bảng (`chooseSlot`): hai thẻ giữ nguyên phần tử nên viền
  và nền rê chuột chuyển mượt; chỉ bảng màu, ô màu đã lưu và ô kéo màu được dựng lại (`toolsFor`).
- **Nút sáng / tối trong Studio** (4/12): thanh trên của Studio có nút theme riêng, đứng trước nút
  Lưu (`CL.themeButton('.icon-btn.sm')`, cùng cỡ với Undo / Redo), vì thanh đầu trang có nút theme
  không hiện ở Studio. Mọi `.theme-btn` giờ đổi theme qua một trình nghe chung ở `app.js` (v=24) và
  cùng đổi biểu tượng. Có thêm nút nên ô tên thiết kế ẩn từ 1165px trở xuống (trước là 1120px): đo ở
  1121px thì nhóm bên trái tiếng Pháp lấn 4px vào thanh bước.
- **Render được trên mọi thiết bị** (4/12, `renderBest` trong `hq-render.js`): ba bậc, bậc trên
  hỏng thì tự xuống bậc dưới thay vì báo "không render được":
  1. Render studio dò tia (`renderHQ`) khi máy làm được.
  2. Ảnh nhanh (`renderQuick`): chính renderer của khung 3D vẽ một khung, cùng khung hình, góc máy
     và màu giấy nền với render studio (`aimShot` dùng chung), màu phẳng đúng Pantone, bóng đổ mềm.
     Dùng khi `noGpu()` (không có WebGL 2 thật, WebGL vẽ bằng CPU, hoặc thiếu
     `EXT_color_buffer_float`) hay khi bộ dò tia hỏng.
  3. Hình 2D trên giấy nền (`renderFlat`) khi trình duyệt không có WebGL.
  Bộ dò tia được coi là hỏng khi: lỗi lúc dựng, mất context, shader không chịu chạy sau
  `START_MAX` (5 phút: máy bàn nhanh biên dịch lần đầu đã mất khoảng 1 phút), hoặc lượt đầu ra
  khung đen (`blank()` đọc hai góc trên). Hai trường hợp sau đánh dấu `traceBroken` cho cả lần
  tải trang. Trang bị sập giữa lúc dò tia (điện thoại hết bộ nhớ) thì không bắt được lỗi, nên mỗi
  lần dò tia được đếm trong `sessionStorage` `coslab.traceTries` khi tab đang hiện, và xóa khi kết
  thúc mà trang còn sống: còn số đếm lúc tải trang nghĩa là lần trước sập. Điện thoại / máy bảng
  sập 1 lần, máy khác 2 lần, thì tab đó dùng ảnh nhanh. Hộp thoại ghi một dòng "Ảnh nhanh: máy này
  không render studio được." (`ui.quickNote`, hiện cả trên điện thoại) và hàng nút là Đóng + Tải
  PNG ngay từ đầu. Đã thử bằng giả lập (từ chối WebGL, khung đen, mất context, hủy, đổi chất lượng
  giữa chừng); chưa thử trên điện thoại thật.
- **Hộp render** (4/12): trên điện thoại hộp nhỏ lại (rộng 320px thay vì 420px, ảnh cao tối đa
  320px / 40dvh, cầm ngang thì ảnh nhường chỗ cho nút). Hai nút chia đôi khi vừa chữ, nút chữ dài
  lấy đủ chỗ. Đổi Nháp / Đẹp / Studio: ảnh cũ ở lại (`job.ghost`) đến khi ảnh mới có khung đầu rồi
  ảnh mới mờ dần vào, việc nặng đợi `SWITCH_MS` (260 ms) cho viên chọn trượt xong; cuối render dò
  tia thì thay ngay không mờ (canvas dò tia trắng đi đúng lúc đó). Phần trống quanh ảnh lấy màu
  giấy nền của ảnh (`job.paper`), nên theme tối không còn hai dải đen bên ảnh.
- **Hai đầu gradient** (4/12): nút đổi Top / Bottom làm tại chỗ (`swapEnds`, không vẽ lại panel): cả
  hai ô màu trượt sang chỗ nhau (`blendSnap` / `blendPlay`, ô đi xuống ở trên), thanh blend mờ từ
  màu cũ sang, núm trượt về chỗ mới, icon ⇅ lật dọc; Undo / Redo cũng chạy như vậy. Mỗi ô có ba nút
  cùng hàng: chép · dán · lưu (`CL.pasteColourBtn`: đọc clipboard nếu trình duyệt cho, không thì lấy
  mã vừa chép trong Studio; nhận mã Pantone hoặc HEX → mã gần nhất). Ô đang chọn có viền theo màu
  của nó; vòng chọn của ô màu trong bảng cũng theo màu đó.
- **Zoom trong hộp render** (4/12): lăn chuột / chụm hai ngón về phía con trỏ, kéo để xem, nút − % +
  ở góc ảnh, phím + - 0, nhấp đúp 100% ↔ 250%; chạy cả lúc đang render và khi đổi chất lượng
  (`zoomable` trong `hq-render.js`, ảnh nằm trong lớp `.hq-pics`).
- **Dòng màu cố định** (4/12): rê chuột lên ô màu thì mã hiện ở dòng ngay trên bảng màu (`colourLine` trong `editor.js`), không còn nhãn nổi che hàng trên; rời chuột thì về màu đang chọn.
- **Ghi chú màu** (4/12): mở / đóng mượt (chiều cao trượt, chữ mờ vào), bấm giữa chừng thì quay lại.
- **Bảng chọn mã Pantone** (4/12): ô "mã gần nhất" rê chuột cả ô, viền theo màu của chính nó. Phần đầu
  "Drag your own colour" bỏ nền xám. Vòng kéo nằm trọn trong ô màu (`RING = 11` trong
  `pantone-picker.js`), ô màu cách phần đầu 16px. Ô "Type a code" và vòng kéo chỉ hiện khung focus khi
  dùng bàn phím (lớp `by-pointer`), bấm chuột thì không.
- **Lưới Studio** (4/12): thanh trên và hai thanh nổi trên canvas cùng lề 24px; nút Export thẳng mép
  panel, ô màu thẳng hàng bảng màu. Đã quét căn lề toàn web (Home, Archive, Design, Saved): không còn
  lệch.
- **Tải lại trang** (4/12): viên trượt của các tab đặt thẳng vào chỗ, không trượt từ đầu (`booting` trong
  `slide-pill.js`, chờ font + 400 ms); thanh menu hiện viên và chữ trắng cùng lúc (`no-anim` trong
  `nav.js`). Icon đổi hai đầu gradient lật 180° và giữ nguyên mặt.
- **Chân trang** (4/12): bấm email hoặc số điện thoại là chép và báo (`ui.phoneCopied`); trên máy bàn bấm
  số chỉ chép, không mở app gọi. Hiệu ứng chữ cuộn chỉ chạy một lần khi rê vào, đã chạy thì chạy hết
  (`CL.rollLetters` trong `app.js`), rời chuột không cuộn ngược.
- **HQ, màu đặc bóng** (4/12): nắp / thân màu đặc phủ bóng (gloss, satin) từng phản chiếu sàn studio
  thành một mảng sáng cạnh cứng ở nửa dưới, nên màu đặc trông như gradient (nắp đen thành đen trên,
  xám dưới). Giờ lớp phủ phản chiếu ít và mềm (`roughness >= 0.4`, `clearcoat <= 0.3`,
  `clearcoatRoughness >= 0.35`, trong `hq-render.js`), cho mọi dáng tube. Có script quét cục bộ
  `zz-scan.js`: đo độ sáng dọc từng phần màu đặc trong ảnh Archive, lệch trên–dưới từ 10 trở lên là
  lỗi (đã bắt được noir-cherry, velvet-wine, rose-quartz). Đã render lại 17 ảnh Archive có phần bóng
  (danh sách trong `docs/archive-renders.md`), ảnh lên `?v=31`.
- **Hộp thoại rời trang** (4/12): bỏ hình thiết kế ở đầu, chỉ còn câu hỏi, Lưu / Bỏ thay đổi và Ở lại.
- **Bỏ tiếng Ả Rập** (7/12): còn 7 ngôn ngữ (vi, en, zh, ko, ja, fr, es). Đã xóa `js/i18n/ar.js` và mục `ar` trong `i18n.js`; ai đã lưu tiếng Ả Rập sẽ về tiếng Việt. Các luật CSS `[dir="rtl"]` để nguyên (không còn chạy), font Noto Naskh Arabic vẫn giữ để khách in chữ Ả Rập lên thiết kế.
- **Render lần đầu nhanh hơn** (7/12): khoảng 30 s chờ lần đầu là lúc trình duyệt dịch shader của bộ dò tia. Giờ Studio làm sẵn một ảnh tí hon (64×80, 1 lượt) không hiện ra, ngay sau khi làm nóng 3D (`CL.warmRender` trong `hq-render.js`, gọi từ `warm3D` trong `editor.js`); trình duyệt giữ shader đã dịch nên lúc bấm Render chỉ còn phần nhẹ. Bấm Render khi đang làm nóng thì chờ nó xong. Trên máy bàn đã có cache: lượt đầu 2,5 s → 1,7 s.
- **Render đen/rỗ trên iPhone** (7/12): iPhone không có `EXT_float_blend`, nên bộ dò tia tự cộng các lượt bằng tay trong hai ảnh thay phiên nhau; bước khử nhiễu lại đọc `pt.target` một lần lúc đầu (trước khi chuyển chế độ) nên chỉ thấy lượt thô mới nhất: rỗ, tối hoặc đen. Giờ mỗi lần vẽ đọc đúng ảnh đã cộng (`summed()` trong `renderHQ`). Test bằng Edge chạy ngầm, giả giới hạn từng máy (`zz-auto.html?p=…`, file local): máy có card, Android, iPhone, iPhone đời cũ (không WebGL2), laptop không card (`--disable-gpu`), máy không WebGL đều ra ảnh, không đen.
- **Render HQ: nhựa trong và nắp bóng ra đen trên Safari/iPhone** (9/12): Safari (WebGL chạy trên Metal, cả Mac lẫn iPhone) biên dịch shader ở chế độ fast math. Chế độ này bỏ qua `isnan()` / `isinf()`, nên giá trị NaN sinh ra từ lớp phủ bóng (clearcoat) và từ nhựa trong (transmission) lọt vào điểm ảnh: vỏ trong và nắp bóng ra đen, còn giấy nền và chữ in vẫn đúng. Sửa thẳng trong `vendor/pathtracer/three-gpu-pathtracer.module.js` (có ghi chú `COSLAB patch`): kiểm tra NaN/Inf bằng bit (`floatBitsToUint`), và mẫu nào vẫn lỗi thì tính là một mẫu đen. File vendor được nạp kèm `?v=2` (trong `hq-render.js`) để máy không dùng bản cũ đã cache. Tái hiện và kiểm tra bằng Playwright WebKit trên Mac M1, không cần iPhone: trước khi sửa nắp có màu 0,0,0; sau khi sửa, cherry jelly và red cap giống ảnh Archive. Chrome không đổi.
- **Khung ảnh render trên điện thoại** (9/12): điện thoại hiện trọn ảnh 4:5 trong khung rộng hơn, hai bên trước tô màu giấy phẳng nên lộ mép ảnh như bị cắt (giấy trong ảnh được chiếu sáng, sáng trên tối dưới, có bóng sàn). Giờ hai bên lấy đúng cột ngoài cùng của ảnh, theo từng hàng (`edgeFill` trong `showDialog`, đọc lại tối đa mỗi 1,2 s).
- **Tràn lên Dynamic Island** (9/12): `viewport-fit=cover` trong `index.html`; `--safe-top` / `--safe-bottom` (tokens.css) là khoảng tai thỏ và thanh home. `--header-h` đã gồm `--safe-top`; header trang và thanh trên Studio chừa khoảng đó ở trên, Studio chừa đáy và hai bên (xoay ngang). Trình duyệt thường (Safari, Chrome iOS) quyết định có cho trang vẽ dưới thanh trạng thái hay không; thêm trang vào Màn hình chính thì tràn hết màn hình.
- **Dải tối chỗ giờ/pin trên Safari iPhone** (9/12): Safari iOS 26 tô dải thanh trạng thái bằng `background-color` của thanh dính ở đầu trang (header), thành một gờ đặc phía trên. Header giờ tô màu bằng ảnh `linear-gradient(var(--hdr), var(--hdr))`, `background-color` để trong suốt, nên Safari không có màu để lấy và trang chạy lên dưới đồng hồ. `--hdr` khai báo bằng `@property` để vẫn mờ dần khi đổi màu. Mở từ Màn hình chính: `manifest.webmanifest` (standalone), icon `assets/icon-180/192/512.png`, `apple-mobile-web-app-status-bar-style: black-translucent`: trang tràn hết màn hình, giờ/pin luôn màu trắng (iOS quyết định). Chưa thử trên iPhone thật.
- **Test iPhone / iPad / máy tính** (9/12): Playwright WebKit (nhân Safari) giả lập iPhone 15 Pro, iPad Pro 11 dọc và ngang, máy tính 1440. Đi qua Home, Archive, Design, Saved, Studio, menu, khung render: không lỗi JS, không trang nào tràn ngang. Sửa ở Archive: mỗi thẻ từng có sẵn một ảnh làm mờ 32px (`.sc-blur`) và `will-change` riêng, mấy chục lớp làm mờ dựng cùng lúc khi vào trang. Giờ ảnh mờ chỉ tạo khi thẻ sắp mở (rê chuột lên hoặc lúc chạm), màn cảm ứng bỏ `will-change` của `.sc-tube`, và `.sc-media` có `content-visibility: auto`. Lần khựng lớn nhất trên iPad khi vào Archive giảm từ 157 xuống khoảng 85 ms. Còn một lần khựng khoảng 110 ms ở mỗi lần chuyển trang, kể cả khi tắt hiệu ứng và không có hàm JS nào chạy lâu: nằm ở bước dựng trang hoặc dọn bộ nhớ (GC), cần profiler trên máy thật mới tìm tiếp được.
- **Ảnh nhanh có khối** (7/12): máy không vẽ được render studio (laptop không card, iPhone đời cũ) nhận "ảnh nhanh"; trước đây nó tô màu phẳng như khung 3D trực tiếp. Giờ ảnh nhanh tạo `Preview3D` với `lit: true` (không khóa màu phẳng) và một phòng chụp tối hơn, cửa sổ sáng hơn (`makeEnv(r, true)`), nên vỏ có sáng tối tròn như render studio. Khung 3D trực tiếp không đổi.
- **Điện thoại render như máy tính** (7/12): điện thoại (`weakDevice`) giờ dùng cùng số lần nảy sáng (6, nhựa trong 24), cùng độ nét chữ in (texture 2048) và cùng mức Nháp 640×800·64 / Tốt 1080×1350·256 như máy tính. Chỉ mức Studio nhỏ hơn trên điện thoại (1280×1600, cũng 512 lượt) vì iPhone giới hạn bộ nhớ đồ họa của tab. Điện thoại vẫn vẽ từng mảnh nhỏ hơn (16×16 lúc đầu) để mỗi mảnh ngắn. Giả lập trên RTX 3070: Android 127 s, iPhone 257 s, ảnh giống máy tính; điện thoại thật sẽ chậm hơn.
- **Đen lúc render lần đầu** (8/12): lần đầu trên một máy, trình duyệt dịch shader của bộ dò tia rất lâu (Edge mới tinh trên RTX 3070: 102 s); trong lúc đó `renderHQ` đã gửi khung WebGL còn trống (đen) lên hộp Render ngay từ lượt 0, nên khách thấy ảnh đen suốt lúc "Đang chuẩn bị…". Lần sau shader đã có sẵn nên bình thường. Giờ không vẽ và không báo tiến độ trước khi xong lượt 1 (`any = pt.samples >= 1`); hộp giữ chữ "Đang chuẩn bị…" cho đến khi có ảnh thật.
- **Cộng đồng trong Archive** (8/12): khách gửi thiết kế (ảnh render, tên, tác giả tối đa 16 ký tự) từ hộp Render (nút "Gửi vào Archive") hoặc khi lưu lúc rời Studio (ô "Gửi vào Archive": web tự render 640×800 rồi gửi, `CL.renderForArchive`). Archive có 2 tab ở tiêu đề: Mẫu | Cộng đồng; thẻ hiện icon người + tên tác giả. Dữ liệu: `js/core/community.js`. Có server (`archiveApi` trong `config.js`, code ở `server/community-worker/`, Cloudflare Worker + KV, hướng dẫn trong README ở đó) thì thiết kế chờ duyệt ở `#/admin` (khóa `ADMIN_KEY`, chỉ giữ trong tab), người gửi chỉ xóa được của mình (khóa riêng lưu ở trình duyệt, server giữ mã băm), admin duyệt/xóa mọi thứ. Chưa có server thì thiết kế chỉ lưu trên trình duyệt người gửi. `/list` chỉ trả phần thẻ cần (không có lớp chữ), thiết kế đầy đủ tải qua `/design/<id>` khi mở thẻ (`CL.community.design`); admin sai khóa quá 10 lần/giờ/IP bị chặn (18/12). Worker đã test bằng cách chạy chính nó trong trình duyệt với KV giả (`zz-worker-test.js`, file local); chưa chạy trên Cloudflare thật.
- **50 logo Cute lên Archive** (14/12): đã render đủ 50 ảnh Archive III và bỏ hết khỏi `UNRENDERED` (`templates.js`). Render bằng Edge chạy ẩn trên máy bàn có card RTX 3070 (`--headless=new --use-angle=d3d11 --ignore-gpu-blocklist`), khoảng 30 s một ảnh. Ảnh thử đầu mất mép chữ ("ielly"): chữ được co cho vừa vùng an toàn lúc font chưa tải xong, nên đo bằng font dự phòng hẹp hơn (Shrikhand hẹp đi khoảng 30%), rồi vẽ bằng font thật nên tràn ra và bị cắt. Giờ `CL.exporter.fontCSS` chờ font của từng lớp chữ tải xong trong trang rồi mới dựng hình, đúng cho cả khung 3D lẫn render HQ. Thêm ba lỗi cắt chữ ở mép vùng an toàn, sửa cùng ngày:
  - Chữ nghiêng hoặc chữ viết tay có nét tràn ra ngoài khung đo (chữ y của Shrikhand). `textLayout` (lipstick-svg.js) giờ chừa chỗ cho phần tràn đó khi co chữ cho vừa vùng in.
  - 18 logo Cute trên thân to giờ có cỡ riêng, khoảng 85% bề ngang vùng in. Tai thỏ (Bunny) và mũi heo (Piggy) hạ xuống cho gọn trong vùng in.
  - 4 chữ dọc cũ (wine-glass từng hiện "VINE GLASS", midnight-berry, cotton-candy, melon-water) được nâng lên.

  Đã render lại các ảnh bị ảnh hưởng, ảnh Archive lên `?v=32`. Cách dò lại cả bộ có trong `docs/archive-renders.md`.
- **Sửa theo góp ý, đợt 2** (14/12):
  - Customize vào thẳng Studio: menu không còn trượt sang "Design" trước khi đổi trang (`navigate`, `app.js`). Lần đầu, khi script Studio chưa tải, trang đã là Studio ngay, có vòng chờ nhỏ nếu lâu. Mở một thẻ Archive là tải trước Studio.
  - Thẻ Archive đang mở: chỉ phần ảnh sau tấm kính bị mờ, phần trên giữ nét (bản mờ nằm trong `.sc-glass`).
  - Hộp Tải về mở từ thẻ Archive có thêm mục "Render": tải ảnh studio của thẻ, dạng JPG (`CL.openExport(design, { photo, name })`).
  - Studio: công tắc 2D/3D và cụm ↻ Render cùng bề ngang, hai nửa 2D/3D đều nhau (`fitTopRow`, `editor.js`).
  - Studio đo chữ bằng cùng hàm với lúc vẽ (`CL.render.lineSpans`). Cỡ Lớn giờ đúng bằng cỡ được vẽ, nên bấm − không còn làm chữ to ra và cắt đuôi. Đổi độ đậm hay nghiêng cũng tính lại cỡ, và chữ được vẽ lại khi phông tải xong.
  - Phông: mỗi chữ chỉ tải phần phông nó cần, Archive không còn kéo cả hai bảng phông lớn. Ảnh xuất chờ phông tải xong hẳn (bỏ hạn 2,5 s).
  - `jelly-heart`: bỏ hẳn trái tim (cả ♡ trên nắp `bow-pink`), theo ý chủ dự án. Tai Bear và Kitty hạ sát chữ như Panda. Đã render lại 4 ảnh (Panda 640 samples cho hết lấm tấm), ảnh Archive lên `?v=34`. Ảnh Archive: 8 ảnh đầu tải ngay (ưu tiên cao), các ảnh còn lại tải sẵn khi trang rảnh.
- **Bộ Cute, sửa theo góp ý** (16/12): bỏ `cute-bunny` và `cute-piggy` (Archive còn 134 mẫu, tên vẫn giữ trong `en.js` cho thiết kế đã lưu). 13 mẫu trùng màu có màu mới. Bỏ vòng tròn đè lên chữ ở Bubbly, Twinkle, Starry. Sau đó bỏ nốt tai, mắt ở Kitty, Mochi, Bear, Panda, Froggy: logo Cute giờ chỉ còn chữ, phần vẽ hình (`DECO`, `D`) đã xoá khỏi `templates.js`. Đã render lại 21 ảnh, ảnh Archive lên `?v=36`.
- **Ảnh tải về 4K** (đủ 134/134 ảnh): nút Render trong hộp Tải về lấy ảnh 3072×3840 ở `assets/archive/4k/<id>.webp` (`photoLarge` của `CL.openExport`). Mẫu mới chưa có ảnh 4K thì tự tải ảnh nhỏ 960×1200; render xong chỉ cần chép ảnh vào thư mục này.

- **Bước 01 Shape mới** (23/12): hàng 12 ảnh cây son đang thiết kế trên 12 dáng, phủ cả canvas lẫn khung phải
  (`js/components/shape-carousel.js`, `js/studio/shape-photos.js`). Ảnh chụp ngay trên máy khách bằng renderer của khung 3D, khoảng
  0,05 s một ảnh, chụp sẵn lúc rảnh tay. Bấm ảnh giữa (hoặc Enter) sang bước Color. Chữ dưới ảnh nhảy ký tự rồi hiện
  dần khi hàng dừng; tắt khi máy bật giảm chuyển động.
- **2D/3D sang Shape liền một mạch** (23/12): cây son trên canvas thu nhỏ rồi vào đúng ảnh giữa, bấm về thì bay ra lại
  (`onStage`, `syncShapes` trong `editor.js`; `send`, `along` trong `shape-carousel.js`). Không còn chờ chụp ảnh rồi mới mở:
  chưa có ảnh mới thì cây son đứng trên nền giấy trống.
- **Trang Design là hàng ảnh như bước Shape** (23/12): 12 ảnh vỏ trống dựng bằng path tracing ở `assets/models/photos/`
  (`CL.models.photo`). Dựng lại: `tools\render\render.ps1 -ids shape-cl-sc01,…`, chép tay vào đó (bỏ `shape-`), tăng `?v=`
  trong `js/data/models.js`. Nền giấy của mọi ảnh trong hàng là `#f5f4f2`; đổi một chỗ thì đổi cả ba: `render.js`,
  `shape-photos.js`, `editor.css`.
- **Hộp riêng chọn size như chọn dáng son** (23/12): thiết kế mở từ thẻ Packaging (`focus: 'box'`) có bước 01 Size là hàng 12
  ảnh hộp phủ cả màn, không có khung phải (`sizes` trong `editor.js` mục 12c: cùng `CL.shapeCarousel`, thêm tuỳ chọn `caption`,
  `tall`, `label`). Ảnh do `CL.studio.boxBooth` chụp (`box-stage.js`), chụp sẵn qua `shapePhotos` với `camera` riêng; hộp bay
  giữa sân khấu và ảnh (`boxStage.shot()`). Studio mở vào bước 02 Color. Hình vẽ của hộp mẫu được dàn lại theo từng size
  (`refit` trong `box.js`). Hộp đi kèm cây son vẫn theo size cây son, không có hàng ảnh. File riêng và nút tải template của hộp
  riêng nằm ở bước Logo. `warm()` của hàng ảnh vẽ trước mọi vị trí, nên lần mở đầu không khựng.
- **Bước Type: mỗi chữ một ô** (23/12): mỗi chữ trên phần đang chọn có một ô riêng (`textRow` trong `editor.js`), − (gỡ chữ đó)
  và + (thêm chữ, tối đa 4 mỗi phần, đặt ở chỗ ít đè nhất: `addText`) nằm trong ô. Ô của chữ đang chọn sáng viền; nhấn vào ô
  hay vào chữ trên sân khấu đều chọn chữ đó (`choose`). Bỏ nút Delete.
- **Ảnh bước Shape chụp sẵn** (23/12): `shape-photos.js` không còn chờ 2 giây ngừng tay. Ảnh được chụp sau khi Studio mở và
  sau mỗi thay đổi, lúc không nhấn gì và chuột nghỉ 0,15 giây: dáng đang dùng sau 0,35 giây (kiểu bề mặt mới: 0,6 giây, vì
  lần đầu của một kiểu làm đứng trang tới nửa giây), các dáng khác sau 1 giây. Chuột chạm nút Shape thì chụp ngay
  (`photos.hurry()`), nên cây son bay vào đúng ảnh của nó. Không chụp khi sân khấu đang xoay 2D/3D, zoom hay gập hộp
  (`busy`). Một ảnh lỗi không làm dừng các ảnh còn lại.
- **Cây son nằm giữa ảnh** (23/12): ảnh bước Shape và trang Design đặt cây son giữa khung ở mọi dáng (`lift` trong
  `shape-photos.js`, dời ảnh trong `tools/render/render.js`); trước đó ảnh vỏ trống bị nâng 7,65% như ảnh Archive.
- **CL-SC02 theo bản R14** (23/12): thân và nắp mới từ `Coslab Containers.glb` R14 (đáy thu dần từ 12,8 mm, mặt tì phẳng); que,
  đầu cọ, nút gạt giữ nguyên. Đường viền 2D lấy lại từ lưới mới. 13 ảnh Archive của dáng này đã dựng lại ngày 24/12.
- **Khung phải đi vào từng lớp** (23/12): vào một bước, các hàng trượt lên lần lượt, chấm màu nảy vào theo sóng
  (`panelIn` trong `editor.js`; chỉ đổi transform và opacity, tắt khi máy bật giảm chuyển động).
- **2D bỏ hết bóng và mảng sáng tối** (23/12): không còn `svg.canvas-svg-shadow`; phần trắng có viền mảnh để thấy trên nền trắng.
- **Kích thước ghi gọn** (23/12): dáng vuông và hộp ghi một cạnh × cao (`CL.models.sizeLabel`); PDF sản xuất vẫn ghi đủ ba cạnh.
- **Dung tích ghi ml cho cả 12 dáng** (23/12): PDF nhà cung cấp ghi g cho 7 dáng (SC03–SC06, SS01, SS04, SS05), đổi 1 g = 1 ml;
  số gần đúng, nên hỏi lại nhà cung cấp trước khi đặt hàng.
- **Ảnh Archive thoáng hơn** (23/12): son thu còn 86% trong khung, không render lại; công thức mới `fill 0.585`, `lift 0.0765`.
  Ảnh cũ trong `archive-new/` còn khung cũ: đừng chép lại vào `assets/archive/`.
- **Nắp son để trơn** (23/12): 4 mẫu có chữ trên nắp (mauve line, grey latte, graphite red, crimson no.7) đã bỏ chữ, cả thiết kế lẫn ảnh.

## Việc còn dở

- Render cloud (AI qua worker `coslab-atelier`) vẫn tắt (`renderApi` rỗng), vì Google chặn khóa ở gói
  Free. Gói Google AI Pro không mở được hạn mức API: phải bật billing cho project của khóa. Chủ dự án
  chọn render ngay trên máy, kể cả điện thoại (2/12).

## Quy ước làm việc

- Trả lời bằng tiếng Việt, ngắn gọn.
- Đẩy thẳng lên `main`. Sửa file JS/CSS nào thì tăng `?v=` của file đó trong `index.html`. Hiện tại:
  `lipstick-svg.js` v=63, `preview3d.js` v=104, `hq-render.js` v=163, `editor.js` v=170,
  `design.js` v=29, `pantone-picker.js` v=19, `gallery.js` v=66, `base.css` v=31, `layout.css` v=57, `pages.css` v=53,
  `home.css` v=71, `editor.css` v=145, `dark.css` v=20, `exporter.js` v=26, `templates.js` v=32,
  `app.js` v=33, `ui.js` v=18, `fonts.js` v=8, `nav.js` v=11, `slide-pill.js` v=6. Script của Studio (`hq-render.js`, `editor.js`...)
  nạp theo danh sách `STUDIO` trong `app.js`: tăng `?v=` ở đó.
- Thanh blend, 2D, 3D và HQ phải khớp nhau.
- Video đầu trang chủ `assets/video/hero.mp4` giữ bản gốc (16 MB, 1080p): đã thử nén (1080p 4,3 MB,
  720p 2 MB, khớp từng khung), chủ dự án chọn giữ gốc cho đẹp (2/12). Đừng nén lại.
- Không ghi đè bản nháp Studio (localStorage `coslab.draft`). Test trong tab riêng, không điều
  khiển tab trình duyệt người dùng đang dùng.
- Render 1 ảnh thử trước mọi đợt render dài.
- Không để API key trong code hay chat. Key Gemini chỉ nằm ở Cloudflare Secret `GEMINI_API_KEY`.
- File `zz-*` là đồ test cục bộ, đã được `.gitignore` bỏ qua, không commit.

- Leave dialog "Add to Archive": now a rounded card (22px, field 16px concentric) with a switch; the author field slides in, the icon turns dark, invalid name shakes. Reduced motion respected; switch knob uses --surface so it shows in dark theme.
- Leave dialog: author field no longer clipped (clip wrapper has 4px room for the focus ring). Stay, Don't save and Save now share one row of three equal buttons (long labels such as FR wrap to two lines); phones still stack them.
- Leave dialog crispness and motion: real 1px borders instead of inset shadows, no blur filter or rotated icon; author field radius 15px (card 22 − border 1 − padding 6), 7px gap on all sides. Dialog top stays fixed while the card opens (grows downward only, centred again on screens under 600px tall); all share motion uses cubic-bezier(0.22, 1, 0.36, 1), 0.4–0.55s.
- Leave dialog motion on phones (8/12): the old version animated height and colours on the main thread (124 animations could not run on the compositor; a slow Android drew about 30 fps). Now only transform and opacity move: the dialog keeps its open layout, a rounded clip slides up 46px while the content inside slides down by the same amount, so only the bottom edge moves (same trick inside the share card); the shadow scales with `--leave-k`, the dark switch and icon are opacity fades, the hidden name field is `inert`. Touch screens get `will-change` so layers exist before the first tap, phones do not focus the name field (no keyboard mid-animation), and the 3D view behind is held while the dialog is open. Chrome trace, slow Android emulation: 0 composite failures (was 124), 582 fully drawn frames (was 185). The dialog's top now comes from its real height (`--leave-half`), so it sits just above the middle on phones too, where the answers stack.- Final QA (9/12), WebKit emulation: iPhone 15 Pro, iPhone SE, iPad Pro 11 portrait and landscape, desktop 1440 and 1024; light and dark; VI, EN, FR. Every page plus a Studio walkthrough (parts, gradient, preset change with undo/redo, 3D, every step, theme, export, save, render dialog, leave). No JS errors, failed requests or sideways overflow anywhere. Fixed: Archive / Community titles get a taller invisible tap area; the Studio back link keeps a name on phones where only the arrow shows; a card's size ("20,2 × 20,2 × 77,2 mm" in French on an iPhone SE) breaks after a × instead of being cut; on touch screens the sliders are 28px tall with a 24px knob, the font-size −/+ are 32px, Delete is 36px, and Draft / Good / Studio in the render dialog get a taller tap area (desktop unchanged). Left as is: `#/about` and `#/media` point to sections that no longer exist and fall back to the top of Home (nothing links to them); the Vietnamese hero button reads "Let’s Create" on purpose.
- Logo step, one-ink logos (9/12), `js/render/logo-vector.js`:
  - SVG upload gets a size from its viewBox (`normalize`) and keeps `image.orig`. "Logo colour: Original / One colour" turns it into one Pantone ink (`image.ink`), still vector: the drawing becomes a mask over one rect of the ink, so coloured parts print and white parts are knocked out (rings, white type on a badge); an all-white logo prints whole.
  - PNG / JPG: "Redraw as vector" splits ink from background (transparent: opaque and not near-white; opaque: Otsu, the background is the side touching the border), traces pixel outlines, simplifies (Douglas–Peucker) and smooths them into quadratic curves, crops to the ink. Detail Less / Medium / More draws it again from the picture kept in memory for this visit. A photo or noise is refused ("too much detail") and the picture stays.
  - The suggested ink is the logo's most common colour, swapped for Opaque White / Black 6 C when it would vanish on the tube. Undo returns to the picture. Summary and the PDF list the logo ink.
  - Tested on iPhone 15 Pro, iPad Pro 11 and desktop: SVG one colour, ink change, undo, back to original, JPG and clear PNG redraw, detail, noise refused, 2D / 3D / HQ / PNG / JPG / PDF / SVG export, no errors.
  - Hard cases (9/12): SVG with `<use>`, clipPath, transforms, stroke-only, currentColor, CSS classes match the original shape 97–100% in one ink. SVG logos are now cropped to what they draw on upload (`trim`: a 100% × 100% file with a small drawing no longer comes out tiny), and see-through parts print in full or not at all (no half tones in one ink). Traced well: a 120 px logo, thin line art, gradient type, white type on a badge (knocked out), off-white noisy paper, a drop shadow (dropped), an all-white logo. "Remove background" + "Delete" wrap on narrow phones (French label was cut).
- Render dialog (9/12): the × in its corner now stops the render and closes it ("Run in background", Esc and a click outside still send it to the corner card). Dialog ↔ corner card is one moving shell (`morph` in hq-render.js): the leaving card's text fades in 60 ms on its own paper, a plain card with the picture moves and resizes with round corners (no squashing scale), and the arriving card is already whole under it when the shell fades. Cards are measured with their own CSS animations off, and the dialog's veil clears by colour, not opacity, so nothing turns see-through.
