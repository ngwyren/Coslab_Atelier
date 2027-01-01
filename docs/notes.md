# Ghi chú kỹ thuật, theo từng phần

Vì sao code làm như vậy, và chỗ nào dễ làm hỏng. Chỉ ghi những gì đang đúng; việc đã làm theo ngày nằm ở `changelog.md`,
file nào làm gì nằm ở `architecture.md`.

## Độ mượt, dùng cho cả web

- **Chỉ cho chạy `transform`, `translate`, `scale`, `opacity`.** Không `transition: all`, không làm mờ (blur) thứ đang chuyển động.
- **Nút có chữ không co khi nhấn** (`scale` làm chữ nhích rồi bật về): mờ nhẹ 0.72, luật chung ở mục "Press" trong `editor.css`.
  Chỉ nút tròn không chữ mới co nhẹ.
- **Hộp thoại, menu, toast chỉ mờ hiện**, không phóng hay trượt chữ.
- **Trang vẽ khuất rồi mới hiện** (`calm` trong `app.js`, trang đầu tối đa 700 ms, trang sau 500 ms). `CL.shown` là lúc trang đã hiện,
  `CL.ahead(promise)` là việc muốn xong trước khi hiện.
- **Trình duyệt mới đứng lại khi gặp một kiểu vẽ lần đầu.** `js/studio/first-paint.js` vẽ trước từng kiểu, gần như trong suốt, lúc không
  ai chạm vào trang. Mảnh vẽ phải dùng đúng class thật và để đủ 120 ms. Có thứ phải dùng chính phần tử thật (`faintNumber`, `faintFonts`
  trong `editor.js`). Tìm kiểu vẽ nào còn thiếu: ghi trace nhóm `gpu.dawn`, xem `label` của `CreatePipelineAsyncEvent::InitializeImpl`.
- **Đường vào Studio cũng vậy:** Home, Archive, Design, Saved vẽ trước chính những mảnh của Studio (`firstPaint.way`, gọi từ `meetStudio` trong `app.js`), mỗi lúc trang nghỉ
  một mảnh. Mảnh phải to như thật và có đủ thứ nằm chung: cùng một nét vẽ nhưng nằm cạnh đường cong thì trình duyệt vẽ kiểu khác.
- **3D theo kịp bản vẽ** (`follow3D`, `met3D` trong `editor.js`): đang ở 2D mà thiết kế đổi thì khi tay nghỉ, khung 3D dựng lại ở nền. `strange()` cho biết kiểu bề mặt nào
  card đồ hoạ chưa gặp. Ánh sáng của khung 3D (`env: 'later'`) làm trong `learn()`, nên chưa `learn` xong thì đừng cho hiện.
- **Đừng dựng bảng dưới ngón tay đang giữ:** dùng `panelSoon(handRests)`. Bảng theo sau sân khấu một khung hình thì `panelSoon()`.
- **Quay lại Archive** chỉ dựng thẻ tới chỗ đã cuộn (`ctx.y`) và giữ sẵn chiều cao cho phần còn lại. Lưới cao hơn nội dung thì phải `align-content: start`, không thì các hàng giãn ra
  và son không tìm thấy thẻ của nó.
- **Đừng cho độ mờ (`blur`, `backdrop-filter`) chạy từ số này sang số kia.** Mỗi cỡ mờ là một kiểu vẽ riêng, máy mới đứng lại 0,1–0,25 giây ở từng cỡ.
  Giữ nguyên độ mờ, chỉ cho `opacity` chạy.
- **Danh sách font ở bước Type giữ nguyên trong bảng** (`fontsAt.text.section`): bảng dựng lại quanh nó. Dòng chưa tới gần thì mẫu chữ để `display: none` (`.is-met`).
  `faintFonts` dựng sẵn chính danh sách đó. Dấu `∠ ↔` lấy từ Noto Sans KR nên cũng phải gặp trước.
- **Đưa một bộ font vào là cả trang dàn lại một lần** (~30 ms trong Studio). Gộp khoảng 1000 luật một lần (`pieces`), và đưa vào lúc trang nghỉ: `CL.fonts.load(when)`.
- **`inert` đổi là trình duyệt tính lại kiểu cho mọi thứ bên trong.** Chỉ bật khi bảng đã bị che và đã dọn trống (`underRow`).
- **Con trỏ vẽ bằng SVG chỉ dùng khi có chuột** (`spin` trong `fit.js`): điện thoại không thấy mà vẫn tốn công vẽ.
- **Thứ đang gập (`<details>` đóng) thì để yên.** Đo một phần tử trong đó là bắt trình duyệt dàn cả phần gập (`folded` trong `slide-pill.js`).
- **Hai thứ khác hình: không bóng ma, cũng không chớp.** Mờ chéo tại chỗ là bóng ma; cái cũ đi hết rồi cái mới mới vào là chớp (son sang hộp
  từng trống 0,2 giây). Son và hộp đi ngang qua nhau, mỗi thứ một bên (`.is-passing` trong `editor.css`, `syncBoxStage`), bức tường phía sau
  (`.studio-wall`) đứng yên. Hàng ảnh Shape mờ đi cả nền lẫn ảnh cùng lúc. Hai thanh bước: chữ cũ đi trước, nền thanh hoà vào nhau.
- **Chữ này đổi thành chữ kia: chữ cũ đi trong đúng khung hình chữ mới tới**, rồi chữ mới lướt từ khung chữ cũ về chỗ của nó. Mờ chéo dù chỉ
  0,14 giây vẫn thấy hai chữ. Chỉ thứ vừa thêm hay vừa mất mới mờ vào, mờ ra.
- **Chữ mờ dần thì dùng `CL.fade`, đừng dùng `animate` hay `will-change` trên chữ:** trình duyệt cho chữ một lớp riêng rồi vẽ lại khi xong, chữ
  nhích nửa điểm ảnh. Bảng bên phải ở lớp riêng suốt (`.studio-step-body`, `.studio-step-footer`) cũng vì vậy.
- **Bấm vào chữ ở 3D:** `partAt` (`preview3d.js`) trả chỗ bấm theo mm mặt trước, `CL.studio.fit.under` tìm lớp ở đó; hộp thì `on3D` trong
  `box-stage.js`. Kéo quá 6 px là xoay, không phải bấm.
- **Khung quanh chữ xoay được:** `CL.box.marks` trả `area` (chỗ nó chiếm trên tờ in, đã xoay) và `own` (dài rộng trước khi xoay), `angle` cộng
  thêm vào `turn`. Tính chỗ đứng thì dùng `area`, vẽ khung thì dùng `own`. Kéo góc hay cạnh: `CL.studio.fit.pull`, dùng chung cho son và hộp.
  Góc còn để xoay: `turns` xem mấy px đầu đi vòng hay đi ra vào, `turned` ra góc mới (hút mỗi 45°), `pulled` bỏ mấy px đầu rồi bù dần để
  không giật mà góc vẫn nằm dưới con trỏ. Sân khấu có `touch-action: none` (hai ngón phóng cây son, không phóng trang): thiếu nó thì điện thoại tưởng là cuộn trang và ngắt thao tác
  (đặt trên `<g>` của SVG thì trình duyệt không nghe).
- **Chỉnh khoảng cách chữ thì giữ cỡ chữ** (`tune` trong `box-panel.js`): khung chữ tự co cho vừa mặt hộp nên phải đặt lại `scale` theo cỡ đang có.
- **Bấm một bước thì chia ra ba khung hình** (`pressStep`, `goToStep` trong `editor.js`): nút trước, cây son sau, bảng cuối. Dồn vào một lúc thì
  điện thoại đứng hình tới nửa giây. Nút mới dẫn tới một bước thì gọi `pressStep`; `goToStep` chỉ khi cần có ngay (kéo chữ trên cây son).
  Ô màu ngoài màn hình không chạy hiệu ứng (`panelIn`). Hộp được vẽ sẵn lúc rảnh, bấm Box là chỉ hiện ra.
- **Việc nặng chỉ chạy lúc nghỉ**, mỗi lần một phần: `rest()` trong `editor.js` và `my-designs.js`, `quiet()` trong `shape-photos.js`.
  Render cũng vậy: `CL.readyRender` nạp thư viện và ánh sáng trước, hình mồi (`warmRender`) chờ 9 giây không ai chạm, từng phần của nó chờ tay nghỉ 0,7 giây; dọn card đồ họa sau khi render
  (`leave` trong `hq-render.js`) chờ tay nghỉ 0,9 giây. Đừng cho chạy khi chuột tới nút Render: hộp thoại mở ra bị giật.
  Các bước chuẩn bị render dừng khi hộp thoại đang thu nhỏ hay phóng ra (`breathe`), và bỏ hẳn khi đã đóng.
- **Hỏi card đồ họa điều gì thì hỏi trước khi có shader** (`getMaxAnisotropy` trong `box-stage.js`): hỏi sau thì phải chờ, từng khựng 40 ms.
- **Trong một cú bấm: đổi trước, đo sau.** Đọc kích thước xen giữa hai lần đổi là cả bảng bị dàn trang lại. `renderStepPanel` vẽ xong mới đo
  (`CL.slidePills`, `placeFonts`), danh sách font làm một lần rồi giữ (`fontPicker`). Từ Shape về Color, cây son đi trước, bảng vẽ sau hai
  khung hình.
- **Đừng viết `:has()` và phần tử giả trong cùng một luật CSS**: trình duyệt tính lại cả trang mỗi lần thêm bớt một phần tử.
- **Máy không có card đồ họa** (`html.is-lite`): bỏ kính mờ, 3D vẽ 30 hình/giây. Script đầu `index.html` nhận ra máy đó.

## Lần vào đầu tiên

- Trang không được đợi địa chỉ khác: luật font nằm trong `css/tokens.css`, file kiểu của Google chỉ tải bên lề.
- Chữ đợi font tối đa khoảng 1 giây (`faceWait` trong `base.css`, `showWords` trong `app.js`), nên không đổi dạng trước mắt khách.
- Trang chủ không tải trước: `editor.css`, năm ngôn ngữ chưa dùng, 3D và phần xuất file (`MAKER`, `CL.loadMaker`).
- Ảnh hỏng được hỏi lại tối đa 3 lần (`app.js`); `sw.js` hỏi mạng lại một lần.
- Đổi ngôn ngữ: chờ font của ngôn ngữ mới (`lettersIn`) rồi mới hiện, giữ nguyên chỗ đang cuộn (`#app.is-redrawn`).

## Archive

- Mỗi lần mở là một bộ trộn mới; bấm Back thì giữ nguyên bộ cũ.
- Thẻ trồi lên **cùng ảnh của nó và sau thẻ bên trái** (`before` trong `gallery.js`), đợi tối đa 1,8 giây từ lúc trang hiện.
- Cuộn nhanh (`RUSH`) thì thẻ có sẵn, không đợi hiện dần. Chuyển mục thì các thẻ trồi lên như lúc refresh (`riseAgain`).
- Ảnh tan vào bằng `animate`, không dùng CSS transition: `content-visibility` giữ transition lại đến lúc cuộn tới.
- Ảnh dựng 4:5 nằm trong ô vuông, thấy từ 4% đến 84% chiều cao (`.sc-tube`). Chỗ của cả tấm ảnh đọc từ CSS (`card._stand`), nên đổi khung chỉ
  sửa CSS. Tên và dấu + đứng ngoài ảnh: mở thẻ thì chữ không nhích.
- Mở thẻ lần đầu được tập trước bằng một bản sao gần như trong suốt (`rehearseOpen`).
- **Cây son bay giữa thẻ và Studio** (`js/components/flight.js`): cả đường chỉ có một cây. Lúc rời chỗ nó là đúng thứ đang có ở đó (ảnh trong thẻ cắt theo
  viền vỏ trong ảnh, hay hình 2D của Studio), đổi sang thứ kia trong 0,14 giây giữa đường. Hai hình trùng chỗ vì ảnh Archive chụp theo một khuôn
  (`FILL`, `LIFT`): đổi khuôn chụp thì đổi hai số đó. Cây trong thẻ phải biến mất trước khi cây kia nhúc nhích (`WAIT`).
- **Viền vỏ trong ảnh không phải viền của hình 2D**: ảnh chụp hơi nghiêng nên cây vuông lộ thêm một mặt, rộng hơn khoảng 20%. Viền thật của từng dáng nằm ở
  `seen` (`js/data/containers.js`). Lúc hai hình đổi cho nhau thì hình 2D rộng đúng bằng ảnh (`swollen`), phần góc thừa ra ngoài viền (`corners`)
  thò ra hay rút vào sau viền, luôn đặc, rồi hình 2D mới tự co về dáng của nó. Cắt ảnh theo viền 2D thì lúc đáp có một viền thứ hai hiện lên quanh cây vuông.
- **Chỉ thiết kế chưa chỉnh gì mới bay về thẻ** (`leaving`, so `stage.look()` với lúc vừa mở). Đã chỉnh thì nó không còn là cây trong thẻ: Studio nhường chỗ cho
  Archive như mọi trang khác. Xem 3D, lưu lại hay ngó cái hộp không tính là chỉnh.
- Về từ 3D: cây được nhấc ra khỏi khung (`Preview3D.lift`), khung chỉ còn cái bóng. Vừa bay nó vừa xoay về đúng góc máy của ảnh (`poseIn`, 0,3 giây), nên lúc ảnh
  thay vào thì trùng cả viền lẫn chữ. Trang cũ chỉ được bỏ đi khi nó xoay xong.
- Ảnh chụp hơi nghiêng nên chữ trong ảnh lệch phải so với hình 2D. Chữ là một lớp riêng (`.flight-art`): lúc ảnh nhường chỗ nó nằm đúng chỗ chữ của ảnh
  (`asInPhoto`, tính từ máy ảnh trong `aimShot`), rồi mới lướt về chỗ của mình. Đổi góc chụp thì đổi `YAW`, `RISE`.
- Dưới cây son, tấm thẻ mở ra thành căn phòng Studio trống (`emptyRoom`) và lúc về thì phòng thu lại đúng vào thẻ (`swing`). Nó là **một tấm phẳng một màu**:
  nền của chính tấm ảnh (`backdrop`, đọc sẵn lúc mở thẻ) chuyển dần sang màu sân khấu. Vẽ sẵn thanh trên, bảng bên lên đó thì lúc bay thấy khung lồng trong khung.
  Nó đặc, che hẳn những gì nằm dưới, nên không trang nào thấy mờ mờ qua trang khác. Tấm kính của thẻ trượt xuống trước mặt cây son (`lid`) và phải đi hết trước
  khi tấm nền nhúc nhích. Che kín cửa sổ rồi thì trang mới dựng phía sau. Về mà thẻ không còn trong tầm mắt thì phòng chỉ tan đi.
- **Bóng dưới chân** (`.flight-shade`): lúc về, tấm nền chỉ có màu nền, không có bóng, nên một mảnh sàn quanh chân cắt từ chính tấm ảnh đi cùng cây son và hiện dần
  lúc nó đáp. Để cho ảnh trong thẻ lo thì bóng tới sau khi son đã đứng yên.
- **Hộp dựng sẵn** (`readyBox`, `js/pages/editor.js`): mở bước Box của một cây chưa có hộp là vẽ sẵn cái hộp nó sẽ nhận, gồm cả những kiểu vẽ trình duyệt gặp lần đầu
  (`firstPaint.soon`). Bấm trước khi xong thì nó bỏ dở, không ai thấy.
- **Một họ đường cong** (`css/tokens.css`): đi từ chỗ này sang chỗ kia trong tầm mắt thì `--ease-move` (đứng yên, đi, đứng yên), mới hiện ra thì `--ease-out`,
  rê, bấm và son bay từ thẻ thì `--ease-touch` (cũng từ đứng yên, đi sớm hơn), lớp phủ hay ảnh mờ đi và đường quét ngang thì `--ease-fade`, thứ rời đi (menu đóng, thẻ bị xoá, bảng trượt ra) thì `--ease-away`, đổi màu thì `ease`. Không nảy. Trong JS lấy bằng
  `CL.curve('move')`. Thứ đi theo tay (thu phóng, xoay 3D, xoay hộp, dải màu) thì dùng `CL.spring` (`js/core/utils.js`): nó giữ tốc độ khi đích đổi giữa chừng và không
  vượt quá đích. Đừng đặt đường cong riêng cho từng chỗ.
- **Son và hộp** (`.is-passing`, `css/editor.css`): đi ngang qua nhau, cùng quãng đường (`--wide`) và cùng nhịp. Vật nào còn trong khung thì phải đặc. Có hàng dáng
  thì cả tờ giấy của hàng trượt (`rowCome`, `rowGo`), và chỉ hàng đang mở được trượt (`.is-going`), hàng kia mà trượt cùng thì che mất.
- **Lò xo** (`spring`): công thức của motion.dev, không nảy, lấy mẫu thành `linear()`; không thêm thư viện. Son 0,46 giây, tấm nền và cửa 0,38 giây (thời gian mắt thấy).
- **Cửa** (`doors`): bảng bên, thanh trên và hàng dáng trượt vào, trượt ra, luôn đặc. Chỉ những nút nổi trên sân khấu mới hiện dần, dưới một tấm màn cùng màu nền
  (`--stage`). Hộp đứng trên sân khấu thì nở ra từ giữa và thu lại vào đó.
- Trong ảnh còn thứ khác ngoài cây son bay (hộp, cả bộ) thì nó đi và về theo một đường quét (`lid`, `rising`), không mờ dần.
- Phòng chỉ dùng `transform` và `opacity`, to hơn cửa sổ một chút nên che kín trước khi dừng hẳn. Lúc che kín
  nó đậm 0,999 chứ không phải 1, vì che kín hẳn thì trình duyệt không vẽ trang phía sau. Chỗ đáp cũng đo từ khung Studio; đổi khung đó thì xem lại chỗ này.
  Khung bay nằm sẵn ở chỗ đáp và chỉ `transform` lúc đang bay, nên tới nơi chữ không nhích. Về tới Archive thì thẻ trong tầm mắt đứng sẵn, không trồi lên lại.
- Khung 3D của Studio chỉ dựng sau khi cây son đã đáp (`CL.flight.landed`): dựng nó làm cả trang đứng lại.
- Mở thẻ thì những kiểu hình chỉ Studio mới có được vẽ trước, gần như trong suốt (`studioKinds`), để lần đầu vào không khựng.
- Hộp giấy, Community, và lúc rời Studio ở bước Shape hay Box: tấm thẻ mở ra và thu lại, không có cây son bay.
- `CL.goBack` (`app.js`): nút ← của Studio là Back thật khi trang trước đúng là trang đã mở nó, nên thẻ và chỗ cuộn còn nguyên.
- Tên file ảnh: `<id>.webp` là son, `<id>-box` là hộp, `<id>-set` là cả bộ. Bản 4K nằm ở `assets/archive/4k/`; mẫu chưa có 4K thì tải
  bản thường.
- Ảnh cũ trong `archive-new/` còn khung cũ: đừng chép lại vào `assets/archive/`.

## Studio, khung 2D và 3D

- **Zoom 2D nét:** zoom là cỡ thật của hình (`--z`), không phải `scale`; lúc đang trượt thì card đồ họa phóng, đứng lại thì vẽ nét. Hộp cũng vậy (`laid` trong `box-stage.js`): bắt đầu phóng to thì vẽ một lần ở cỡ lớn nhất rồi chỉ thu nhỏ, đừng để card đồ họa kéo giãn hình nhỏ.
  Kéo chỉ dời `#canvasViewport`.
- **3D dựng cùng lúc với trang** (`raise3D`): ngầm dưới hình 2D, trước khi trang hiện. Khung 3D đang ẩn giữ nguyên cỡ (`_misfit`), không
  thì mỗi lần bấm lại phải cấp bộ nhớ hình.
- **Shader 3D học từng cái** (`Preview3D.learn`, `Preview3D.brew`). Chất liệu mới thì không phải làm gì thêm.
- **2D ⇄ 3D:** cùng một cây son gập phẳng hoặc xoay ra (`switchView`). Bóng ma từng do ảnh mờ của màu cũ còn lại (`_endFades`) hoặc do đo
  sai chỗ khi quay lại giữa chừng.
- **Đường nối nắp và thân** là một rãnh nhỏ (`seamGroove`), màu tính từ màu vỏ (`SEAM_TONE`, `SEAM_FLOOR`), giống nhau ở 2D, 3D và render.
- **Hoàn tác** mà chỉ đổi chỗ thì lớp trượt về (`glideLayers`), đổi màu hay font thì mờ chuyển.
- **Mọi thanh chọn một kiểu:** nền xám `--track`, viên trắng trượt, chữ đang chọn đậm bằng nét viền `--lit` nên không xê dịch. Thanh mới
  không cần tô màu riêng ("One look for every switch" trong `base.css`).
- **Nút:** phụ và chính màu đen, nền tối thì trắng (`--second`), Don't save và xóa màu đỏ, không có nút viền mảnh.

## Studio, bước Shape

- Hàng 12 ảnh của chính cây son đang thiết kế. Ảnh chụp ở luồng riêng (`photo-worker.js`, máy ảnh `booth.js`) và được chụp sẵn; máy không
  chạy được luồng riêng thì chụp trên trang.
- **Chỉ có một cây son:** khung 3D bay vào đúng ảnh của nó (`onStage` trong `editor.js`), từ 2D thì vừa bay vừa xoay ra, lúc về vừa bay
  vừa gập phẳng. Tới nơi, ảnh thay vào khớp từng điểm ảnh.
- **Hàng Size của hộp đổi màu ngay theo hộp** (`live` trong `shape-photos.js` và `shape-carousel.js`): mỗi thay đổi chụp lại cả 12 cỡ, ảnh ở
  giữa trước rồi ra hai bên, ảnh mới thay ảnh cũ tại chỗ. Đo từ lúc bấm: ảnh đầu 0,4 giây, đủ 12 ảnh 0,8 giây.
- Ảnh phải giống hệt 3D bên Color: màu phẳng, **không bóng dưới chân**. Nền thẻ là nền sáng giữa của sân 3D (`layPaper`).
- Chuột nằm trên nút Shape thì không chụp gì (`busy`), không thì khựng đúng lúc bấm.
- Ảnh nhòe rộng 120% cần `max-width: none`, nếu không sẽ lệch khỏi ảnh nét.
- Trang Design dùng cùng hàng ảnh với vỏ trống ở `assets/models/photos/`. Dựng lại: `tools\render\render.ps1 -ids shape-cl-sc01,…`, chép
  tay vào đó (bỏ `shape-`), tăng `?v=` trong `js/data/models.js`.

## Màu

- **Màu nhạt dần vào Transparent** ngả về trắng như file `gradient test.ai`, không về xám (`CLEAR_INK`, `fadeColour` trong
  `lipstick-svg.js`). Thanh màu, 2D, 3D và render phải khớp nhau.
- **Son dùng đúng mã Pantone, hộp giấy được dùng CMYK** (chủ dự án chọn, 28/12). Giá trị màn hình trong `pantone.js` là giá trị công khai của từng mã; thêm mã
  thì tra lại, đừng đặt theo mắt. Màu trong `templates.js` phải trùng hẳn một mã trong bảng.
- Màu trong hộp mẫu không thuộc bảng Pantone thì hiện mã CMYK của chính nó (`CL.pantone.own`, bảng `CMYK`), không gọi bằng mã gần nhất. Thêm màu vào
  `assets/boxes/` thì thêm CMYK của nó (sRGB sang Coated FOGRA39, relative colorimetric), không có thì hiện HEX.
- Thiết kế đã lưu mở ra thì màu theo mã (`normalizeDesign`): sửa giá trị một mã là thiết kế cũ đổi theo.
- Một bảng màu cho mọi nơi (`BOARDS`, `colourBoard` trong `editor.js`): xếp theo tông, hộp và son dùng chung. `print` là bảng cho nền hộp,
  chữ và logo; chữ cũng có đủ 45 màu. Ô đang chọn chỉ thêm viền trắng (`.tone.is-active`), không đổi cỡ. Bo góc cả bảng 6 px: bo lớn hơn thì ô ở góc
  bị cắt mất viền.
- **Mạ kim loại**: ba mã `Gold`, `Copper`, `Silver` trong `pantone.js` (có `metal`), luôn phủ cả phần, không làm một đầu gradient. Dải sáng là bảng `BANDS` trong `lipstick-svg.js`, dùng chung cho 2D, 3D và render. Render không soi gương thật vì nó phản chiếu trần studio tối thành mảng đen. Thêm kim loại: thêm một dòng trong `pantone.js` và tên trong `colours` của các ngôn ngữ.
- **0% và 100% của gradient** cho xưởng: `CL.render.blendOf(part)` (mốc và độ cao), vẽ ở `print-guide.js`. 100% là đủ màu, 0% là trong suốt hoặc màu kia; mm đo dọc theo thân.
- Khách lưu tối đa 8 màu, chỉ lưu mã (`coslab.savedColours`): mã Pantone, hoặc CMYK của hộp mẫu. Dùng ở đâu thì `CL.PantonePicker.fit` đổi sang
  màu dùng được ở đó: giấy nhận CMYK như nó là (`pantone: null`), son lấy Pantone gần nhất.
- Nút dán, chép, lưu cạnh mã màu là một nhóm chung: `CL.colourActs` (js/components/pantone-picker.js).

## Chữ và logo

- Chữ được đo khi font của nó đã tải xong (`CL.exporter.fontCSS`); đo bằng font thay thế thì chữ bị cắt ở mép vùng an toàn.
- **Đổi font, độ đậm, nghiêng thì vẽ đúng một lần** (`newFace` trong `editor.js`): đợi font tới rồi mới vẽ, lâu nhất 1,5 giây. Chữ trên khung vẽ dùng `geometricPrecision`, không thì nó run khi trượt.
- Ảnh hàng Shape chụp lại sau khi tay nghỉ 0,8 giây (`AGAIN` trong `shape-photos.js`): chụp sớm hơn thì khựng đúng lúc đang thử font.
- Mỗi chữ một ô, tối đa 4 chữ mỗi phần (`textRow`, `addText`).
- Vùng in nắp nằm giữa nắp ở cả 12 mã (`artCap` trong `containers.js`).
- Ảnh logo lên là cắt viền trong suốt (`trimEdges` trong `utils.js`), vì cỡ Nhỏ / Vừa / Lớn tính theo cả tấm ảnh. SVG đã có `CL.logoVector.trim`.
- Logo SVG đổi được thành một màu mực, ảnh PNG / JPG vẽ lại được thành nét (`logo-vector.js`). Ảnh chụp hoặc quá nhiều chi tiết thì từ chối.

## Hộp giấy

Cách làm và thêm mẫu: `packaging.md`. Hộp riêng (`focus: 'box'`) có bước 01 Size là hàng 12 ảnh hộp như bước Shape; hộp đi kèm cây son thì
theo size cây son.

- **Màu nền:** `box.fade` (`on`, `stops`) là dải của khách, `box.color` là một màu cho cả hộp, nắp cũng vậy. Hộp mẫu chưa có `fade` thì
  vẽ y như file mẫu (nắp cùng màu với thân); khách đổi màu nền lần đầu thì nền mẫu được chép ra `fade`. Đọc màu đang có: `CL.box.colours`.
- **Kéo và phóng tay:** `move`, `scale` trong `box.text` và `box.logo`, đi được khắp 4 mặt (`band`, `byHand` trong `box.js`), không lên nắp
  hay đáy. `move` tính từ giữa mặt trước kèm mã son (`on`), nên đổi cỡ son thì chữ vẫn nằm đúng nếp gấp đó. `move` không có `on` là bản cũ, tính
  từ chỗ Size và Place đặt. Bấm Size thì bỏ `scale`, bấm Place chỉ lên xuống. Khung xanh và kéo thả ở `box-stage.js`, chỗ của từng món: `CL.box.marks`.
- **Đổi font trên hộp mẫu** (`reface`): lần đầu đổi thì ghi lại chỗ chữ đang chiếm (`at.from`), font nào cũng lấp vừa chỗ đó và chung một tâm.
- **Chữ đổi một mình, nền đứng yên** (`send` trong `box-stage.js`): chỉ đổi chỗ, cỡ, hướng thì lướt tới; đổi font thì
  chữ mới lướt từ khung chữ cũ sang, y như bên son; đổi nội dung hay màu chữ thì thay ngay, cùng một tâm.
- **Đổi font: giữ kiểu ngày 24/12, đừng chế kiểu khác** (`glideLayers` trong `editor.js`, `send` trong `box-stage.js`): chữ mới
  xuất phát từ khung chữ cũ, lướt 340 ms về khung của nó, chữ cũ biến mất ngay lúc đó. Đã thử mờ tại chỗ, hoà vào nhau, nét chảy, sóng co giãn: khách bỏ cả bốn.
- **Ảnh hàng Shape:** ảnh của lần thiết kế trước bị bỏ ngay, không được mở hàng với màu cũ. Chỗ trống đang thấy trên màn hình thì chụp liền
  (`waits`), chỗ khuất đợi hàng đứng yên, vì chụp lúc hàng đang trượt làm điện thoại khựng.
- **Hộp có nhiều chữ:** `box.text` là chữ đầu, chữ thêm nằm trong `box.more`, mỗi chữ có `id`. Gọi theo tên (`text`, `text-<id>`, `logo`) qua
  `CL.box.item`, đừng viết thẳng `box.text` khi muốn nói chữ đang chọn. Chỗ của hộp mẫu (`art.at`) chỉ dành cho chữ đầu. Thiết kế cũ không có `more` vẫn chạy.
- **`CL.box.marks` trả về bản riêng:** ảnh hàng Size vẽ hộp của cỡ khác cùng lúc, từng ghi đè chỗ của chữ và khung xanh nhảy ra ngoài.
- **Đang kéo thì vẽ nhẹ** (`live`): ảnh hộp nhỏ hơn, thả tay 180 ms mới vẽ nét. Ở 2D, ảnh cho bản 3D đợi 0,7 giây sau lần đổi cuối; bấm 3D
  sớm hơn thì vẽ ngay rồi mới gập.

## Render

- Ba bậc, bậc trên hỏng thì tự xuống bậc dưới (`renderBest` trong `hq-render.js`): dò tia (`renderHQ`), ảnh nhanh bằng khung 3D
  (`renderQuick`), hình 2D trên giấy (`renderFlat`).
- **Đừng hỏi card đồ họa bất cứ điều gì khi shader còn đang biên dịch** (đọc trạng thái, `readPixels`): cả trang đứng theo.
- Safari và iPhone từng ra màu đen vì bỏ qua kiểm tra NaN: đã sửa trong `vendor/pathtracer/` (tìm `COSLAB patch`). Cập nhật thư viện thì phải
  giữ mọi chỗ sửa có ghi chữ đó.
- **Mở Render lần đầu không được đứng hình.** Ánh sáng tính ở luồng riêng (`light.js` trong `parse-worker.js`) và trao thẳng bảng tính sẵn cho thư
  viện (`tables`); bảng nhiễu là file có sẵn (`blue-noise.js`); shader nào cũng biên dịch ở nền (`compile`) trước khi thư viện cần; mỗi phần của cảnh
  đợi `calm()`. Đang mở cửa sổ thì việc nền khác nghỉ (`CL.Preview3D.hold`). Kiểm tra: mở Render bằng trình duyệt mới sau 6 và 12 giây.
- iPhone không cộng được ảnh số thực nên các lượt cộng tay (`summed`). Mỗi lần vẽ phải đọc ảnh đã cộng, không đọc lượt mới nhất.
- Nắp và thân màu đặc bóng dùng lớp phủ mềm (`roughness >= 0.4`), nếu không sẽ phản chiếu sàn thành mảng sáng cạnh cứng.
- Dựng ảnh Archive: `archive-renders.md`. Trên PC-25 luôn thêm `-gentle`: chạy hết công suất từng làm máy tắt.

## Xuất file

- PDF trang 2 là hướng dẫn in 480 × 270 mm, tỉ lệ 1:1 (`print-guide.js`), theo bố cục mẫu in của nhà máy. "Proposed print area" là vùng an
  toàn của Studio, **chưa phải vùng in nhà máy xác nhận**.
- PDF gửi cho xưởng bên Hàn nên có ngôn ngữ riêng (Hàn, Anh, Việt; mặc định Hàn, `settings.exportLang`), không theo ngôn ngữ của web. Chữ trang 2 ở
  bảng `WORDS` trong `print-guide.js`; trang 1 lấy từ điển của web qua `I18N.speak`. Màu luôn ghi từ trên xuống.
- **Chữ trong file SVG là nét vẽ**, son và hộp (`CL.exporter.saveSVG`, `outline.js`): xưởng không cần có font. Nét lấy từ file font gốc của Google, chỗ đứng
  từng chữ lấy từ trình duyệt. Chữ Ả Rập và emoji thì chưa đổi được: file giữ font như trước và báo cho khách. Thêm font hay độ đậm trong `fonts.js` thì chạy
  `node tools/font-files.mjs`.
- Google thỉnh thoảng trả file font với nhãn `text/html`, ảnh sẽ bỏ font đó và vẽ bằng font khác: `toDataURL` trong `exporter.js` luôn ghi lại nhãn `font/woff2`.
- Dấu cộng trên hai hình trải để xưởng chồng khớp lớp màu với lớp in, đặt cùng chỗ ở cả hai hình, **không in lên son**. Cỡ theo mẫu của xưởng: 3 mm, cách
  5 mm theo chiều dọc, hàng sau lệch nửa bước.
- Dung tích ghi ml cho cả 12 mã. Bảy mã (SC03–SC06, SS01, SS04, SS05) nhà cung cấp ghi g, đổi 1 g = 1 ml: hỏi lại trước khi đặt hàng.
- **CL-SC02 là nắp 30 / thân 45 mm** theo mẫu in, trong khi file Blender R14 là 31 / 44. Xuất lại model từ R14 sẽ mất chỗ sửa này.

## Điện thoại

- `--safe-top`, `--safe-bottom` là khoảng tai thỏ và thanh home. Thanh trên tô màu bằng ảnh `linear-gradient`, không dùng `background-color`,
  để Safari không tạo dải tối chỗ giờ và pin.
- **Cầm ngang là một bố cục riêng**: `(min-width: 540px) and (max-height: 480px)`, cuối `editor.css` (hộp Export, Render ở `base.css`).
  540px để điện thoại cầm dọc đang mở bàn phím (cũng thấp) không bị nhận nhầm. Nút trên khung dùng cỡ nhỏ của điện thoại, máy tính bảng tới 900px cũng vậy.
- **Back của máy trả lời thứ đang mở trước** (`shutOver` trong `app.js`): hộp thoại nào dùng `CL.trapModal` thì Back làm như Esc, rồi trang ở lại.
  Riêng câu hỏi "Lưu trước khi rời?" thì giữ nguyên trên màn hình.
- Điện thoại render cùng ánh sáng và độ nét chữ như máy tính, chỉ mức Studio nhỏ hơn vì giới hạn bộ nhớ.
