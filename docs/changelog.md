# Đã làm gì, theo ngày

Mới nhất ở trên, mỗi việc một dòng. Chi tiết từng lần sửa: `git log`. Vì sao làm như vậy: `notes.md`.

## 01/01: thiết kế cũ giữ thân trong suốt, một họ đường cong

- **02/01** Studio trên điện thoại: chụm hai ngón phóng to, thu nhỏ cây son (2D và 3D, như hộp vốn có), trước đó cả trang bị phóng. Đang kéo, xoay hay đổi cỡ chữ mà chạm thêm ngón thứ hai thì chữ về chỗ cũ.
- **02/01** Mở Studio ở hai tab: mỗi tab giữ bản nháp của mình. Trước đó tải lại tab này thì hiện thiết kế của tab kia (`getDraft`, `store.js`).
- **02/01** Studio trên điện thoại gọn hơn: nút tròn còn 28px, mũi tên quay lại ở góc trên bỏ vòng đen. Icon chỉ hiện khi dùng được: Hoàn tác và Làm lại khi có bước để dùng; đặt lại góc nhìn và thu nhỏ khi hình đã được phóng, kéo hoặc xoay (`.is-moved`, `editor.js`).
- **02/01** Mạng yếu làm hụt một tệp CSS: tệp gốc thì trang tự tải lại một lần, `editor.css` thì được xin lại thêm hai lần, nên Studio không còn hiện ra trơ chữ (`index.html`, `js/app.js`).
- **02/01** Mẫu vỏ 3D tải hụt: Studio báo và trở về bản 2D; trước đây sân khấu trống trơn, hoặc hiện dáng son trước đó.
- **02/01** Lỗi xuất file nói rõ cần làm gì (kiểm tra mạng rồi thử lại), đủ 7 ngôn ngữ.
- **02/01** Mạng yếu làm hụt một tệp mã gốc: trang tự tải lại một lần thay vì trắng trang hoặc không mở được Studio (đoạn mã đầu `index.html`; mỗi phút nhiều nhất một lần).
- **02/01** Hướng dẫn Studio trên điện thoại: vòng sáng ôm vừa hai nút đặt lại và Render.
- **02/01** Studio trên điện thoại gọn hơn: nút tròn 40–48px còn 30–32px, nút trên sân khấu bỏ viền và bóng, thanh bước thấp hơn; vùng chạm của nút biểu tượng vẫn từ 40px.
- **02/01** iPhone để chế độ tối: Safari không còn tự tô tối trang nền sáng (làm sai màu son); `css/tokens.css` khai báo `color-scheme: only light`.
- **02/01** Mở web ở hai tab: đổi cài đặt ở tab này không còn xoá cài đặt vừa đổi ở tab kia (chất lượng PDF, tên, nền tối).
- **02/01** Chữ mà font không có (ắ, ồ trong Cinzel, Poppins…) giờ giống nhau trên màn hình và trong mọi file: trước đây PNG, JPG, PDF, 3D lấy font có sẵn của máy, nên mỗi máy ra một kiểu.
- **01/01** Chữ xám quá nhạt đậm lên cho dễ đọc: tên các tab chưa chọn ở trang Mẫu, số các bước chưa tới trong Studio.
- **01/01** Báo font thiếu chữ đọc hết chữ đã gõ, ở cả bước Hộp, và đổi ngay khi gõ. Trước đó bước Hộp chỉ đọc 14 chữ đầu của dòng thứ nhất, và hàng font chỉ mờ theo phần đầu đó.
- **01/01** PDF: tên thiết kế dài tự nhỏ lại cho vừa trang, không còn bị mép giấy cắt mất phần cuối.
- **01/01** Chữ mà font đang chọn không có (38 trên 72 font thiếu dấu tiếng Việt như ắ, ồ, tra theo dải ký tự của chính font): font đó mờ trong danh sách ở bước Chữ và bước Hộp, rê chuột vào thì hiện các chữ thiếu, và dưới danh sách có một dòng nói chữ nào sẽ in bằng font khác (`CL.fonts.lacks`). File SVG vẫn vẽ các chữ đó bằng font khác như trên màn hình.
- **01/01** Thanh trình duyệt trên điện thoại theo nền sáng/tối của web, không theo máy (`setTheme` đặt `theme-color` bằng `--bg`).
- **01/01** Tên "Coslab Atelier" ở tiêu đề tab, og:title, tên trên Màn hình chính và manifest; tiêu đề trang chủ theo ngôn ngữ.
- **01/01** Ô màu trong bảng tóm tắt bước Hộp có viền sáng ở nền tối (ô Black 6 C chìm vào nền).
- **01/01** Let's Create, chọn dáng, Thiết kế: mở thiết kế mới, kể cả khi vừa xem một mẫu ở Home/Mẫu hay mở một thiết kế đã lưu mà chưa sửa gì. Trước đó Studio mở lại đúng mẫu đó. Bản đang làm dở vẫn được giữ (chỉ đổi dáng vỏ).
- **01/01** Nhân bản một thiết kế chưa đặt tên ra "Son tint chưa đặt tên (bản sao)", không còn " (bản sao)" trống tên.
- **01/01** Bộ nhớ trên máy khách (`sw.js`) không bao giờ xoá script và CSS của chính trang (`?v=`): trước đó xem nhiều ảnh ở trang Mẫu là chúng bị xoá trước tiên, lần sau vào web phải tải lại hết.
- **01/01** Nắp cũ kiểu trong suốt có màu (hay dải màu cũ bắt đầu bằng Clear) giữ màu: màu đó mờ dần vào vỏ trong suốt, không còn bị mất.
- **01/01** Ctrl+S (⌘S) trong thẻ Lưu là bấm Lưu của thẻ: lưu với tên vừa gõ, thẻ đóng lại. Trước đó trình duyệt mở hộp lưu trang web của nó.
- **01/01** Sáu cây son ở Home (và thứ tự Mẫu) được ghi vào chính mục lịch sử: tải lại trang ở Studio rồi bấm Back vẫn là sáu cây đó.
- **01/01** Mọi chuyển động dùng chung một họ đường cong (`css/tokens.css`), không còn đường cong riêng lẻ: thêm `--ease-away` cho thứ rời đi; các lớp mờ dần, đường quét và cửa trượt của cú bay về thẻ dùng đường cong chung.
- **01/01** Thiết kế cũ có thân "trong suốt, màu bên trong" mở ra vẫn là thân trong suốt, màu cũ thành màu son bên trong (như khi bấm Trong suốt trong Studio). Trước đó lần đầu trông đúng, nhưng tải lại trang hay đổi màu là thân thành nhựa đục.

## 30/12: đường cong Flow ở mọi cử chỉ, Home đổi son mỗi lần mở

- **30/12** Rê, bấm, thu phóng, xoay 3D, xoay hộp, kéo dải màu và cú bay từ thẻ vào Studio đều cất bước từ đứng yên rồi êm dần (đường cong lấy số từ Flow). Không còn chỗ nào nảy.
- **30/12** Home hiện sáu cây ngẫu nhiên, mỗi lần mở hay tải lại là sáu cây khác. Bấm Back hoặc đổi ngôn ngữ thì vẫn là sáu cây đó.
- **30/12** Thanh trên: cụm bên phải rộng hơn, đều hơn, chữ và mặt trăng cùng cỡ, cùng màu, cùng hàng với tên trang.
- **30/12** Mở thẻ hộp giấy: cây son không còn lướt mờ qua mép trái.

## 30/12: đi thử như khách mới, sửa chỗ khó dùng

- **30/12** Điện thoại cầm ngang: khung son và bảng chỉnh nằm cạnh nhau, son cao hết khung, không nút nào đè lên son. Hộp Export, Render và thẻ Lưu cũng vừa màn hình.
- **30/12** Nút Back của máy: đang mở hộp Export, Render, thẻ Lưu hay menu thì chỉ đóng cái đó, không văng khỏi trang.
- **30/12** Thẻ Lưu có ô đặt tên. Trước đây trên điện thoại không có chỗ nào đổi tên thiết kế.
- **30/12** Ctrl+S (⌘S) mở thẻ Lưu.
- **30/12** Logo PNG, WebP có viền trống rộng được cắt sát hình, kể cả sau khi bấm Xóa nền, nên lên son không còn bé xíu. Ảnh trống thì báo rõ.
- **30/12** Ô nhập màu hiểu thêm `fff`, `rgb(10, 20, 30)`, `185 U`. Mã sai thì có lời nhắc.
- **30/12** Máy tính nhỏ: tên thiết kế tự ngắn lại, thanh bước không còn đè lên nút hoàn tác. Máy tính bảng và điện thoại 360px: thấy đủ Thân, Nắp, Màu son.
- **30/12** Chữ dài không có dấu cách không còn đẩy nút − + ra ngoài bảng. Bước Box: dòng Chữ và Logo có ô màu như Nắp và Thân. Chân trang tiếng Pháp trên máy 320px không còn tràn.

## 30/12: ba chỗ còn khựng trên điện thoại chậm

- **30/12** Mở Type lần đầu: danh sách font đã nằm sẵn đúng chỗ, đúng font, không còn dàn lại cả trang mấy lần.
- **30/12** Đổi font: dòng vừa chọn sáng ngay, danh sách đứng yên tại chỗ, chữ trên son đổi sau một nhịp ngắn.
- **30/12** Bấm Shape: bảng bên dưới chỉ dọn đi khi hàng son đã che kín, nên lúc bấm nhẹ đi khoảng một phần ba.
- **30/12** Các bộ font tải về được đưa vào lúc trang nghỉ, bốn lần thay vì chín lần liền nhau.

## 30/12: mượt hơn, soát mọi cử chỉ

- **30/12** Máy mới bấm Customize: Studio hiện ra sớm hơn khoảng một phần tư giây. Những gì nó cần vẽ đã được vẽ thử từng mảnh lúc trang đang nghỉ.
- **30/12** Đổi màu hay chất liệu ở 2D rồi bấm 3D: son 3D đã dựng sẵn ở nền, không còn đứng lại lúc bấm.
- **30/12** Mở thẻ và mở menu ngôn ngữ lần đầu không còn khựng.
- **30/12** Từ Studio về Archive: chỉ dựng các thẻ tới chỗ đang xem trước, phần còn lại sau khi son đã đáp.
- **30/12** Điện thoại: giữ chữ để kéo thì chữ đi theo tay ngay, bảng bên dưới dựng khi tay nghỉ. Chọn màu thì son đổi trước, bảng theo sau.

## 30/12: bật hộp và về Archive hết khựng

- **30/12** Chỉ cây son chưa chỉnh gì mới bay về thẻ của nó. Đã đổi shape, màu, chữ... thì về Archive như chuyển trang bình thường.
- **30/12** Về từ 3D: son xoay về đúng góc của ảnh rồi hòa vào ảnh, không còn đường cắt chạy qua thân. Về từ 2D: góc chân thu gọn vào, không còn vệt mờ.
- **30/12** Chân trang: số đăng ký ghi ngắn lại (Reg. No.).
- **30/12** Bật hộp lần đầu không còn khựng: hộp được dựng và vẽ sẵn ngay khi mở bước Box, trước lúc bấm.
- **30/12** Từ Studio về Archive: bóng dưới chân son hiện lên cùng lúc son đặt chân xuống, không còn tới sau một nhịp.
- **30/12** Chữ đầu các trang (Archive, Community, Liptint, Saved...) mỏng lại (500), gần như tên ở Home và chữ trong menu.

## 30/12: một họ đường cong cho mọi chuyển động

- **30/12** Nút gạt, viên thuốc trượt, menu, thẻ Archive, các ô trong bảng: bắt đầu và dừng lại đều êm, không còn vọt đi ngay khung hình đầu.
- **30/12** Son và hộp trong Studio đi ngang qua nhau, cả hai luôn đặc, không còn nhạt giữa đường. Từ hàng dáng sang hộp và về cũng vậy: cả tấm giấy trượt đi.
- **30/12** Lần đầu bấm Gradient ít bị khựng hơn: thanh màu được trình duyệt gặp trước mọi thứ khác.

## 30/12: Customize bay trên lò xo

- **30/12** Bấm Customize: son bay theo kiểu lò xo (nhanh rồi êm dần), nền mở ra một màu liền với ảnh, bảng màu trượt từ cạnh vào và thanh trên trượt xuống thay vì hiện mờ. Quay về cũng vậy, theo chiều ngược lại.
- **30/12** Hộp giấy, thẻ cả bộ và bước Shape cũng liền: hình trên thẻ đi và về theo một đường quét, hộp trong Studio nở ra từ giữa, hàng dáng trượt xuống. Về Home thì các cây bên cạnh đứng sẵn, không hiện nhạt. Bấm lần đầu không còn đứng lại để đọc ảnh.

## 30/12: soát lại mã

- **30/12** Ở Home, bấm chuột giữa hay Ctrl + bấm một cây son thì thẻ mới mở đúng cây đó. Trình duyệt cũ hiện đúng mũi tên trong menu và dấu tích ở các bước. Lệnh `-install` tăng lại đúng số của ảnh Archive, để khách thấy ảnh mới ngay.

## 29/12: rà soát toàn bộ mã

- **29/12** Mượt hơn trên máy chậm: menu nằm sẵn phía trên nên bấm là chạy ngay; từ Shape (hoặc Size) sang Color, bảng màu dựng xong rồi son mới bay nên không khựng giữa đường; ở Home, xưởng được nạp và tập bay sẵn lúc khách yên tay nên lần bấm đầu đi ngay. Đổi nền sáng/tối bớt một lần tính lại trang; đổi ngôn ngữ thì nút vừa bấm sáng liền, chữ trong menu đổi một lần (không đè lên nhau) rồi menu mới đóng.
- **29/12** Mở Customize mà chưa sửa gì thì nút quay về đi luôn, không hỏi lưu. Có sửa (kể cả tải lại trang sau khi sửa) thì vẫn hỏi.
- **29/12** Thanh trên cùng: bỏ nền đen, chỉ còn mặt trăng, ngôn ngữ và hai gạch menu; cùng cỡ chữ và độ dày với tên Coslab Atelier, cao bằng nhau, gạch cuối thẳng mép trang. Home bỏ mục Print.
- **29/12** Bóng dưới chân son và hộp loang đều ra xung quanh, càng xa càng rộng và nhạt, không còn mảng đậm bị cắt cạnh chân, ở mọi ảnh Archive (ảnh nhỏ và 4K). Làm trên ảnh có sẵn, không render lại; son và hộp giữ nguyên.
- **29/12** Chữ chuyển động xong là đứng yên: trước đây lúc hết chuyển động chữ nhảy nửa điểm ảnh (Let's Create, tên lớn, menu, thẻ ảnh, bảng trong Studio). Cả trang dùng một bộ font, Plus Jakarta Sans.
- **29/12** Mọi nút màu xanh thành đen (nền tối thì trắng), Don't save vẫn đỏ. Tên thương hiệu viết "Coslab Atelier" ở mọi nơi, kể cả ảnh khi gửi link.
- **29/12** Home, Archive, Saved: khe giữa các ảnh bằng khe ở hai mép màn hình (8 đến 12px tùy màn hình), chữ và ảnh chung một lề. Tên và ba dấu chấm (son, cả bộ, hộp) nằm một hàng; dấu + hai nét đều nhau.
- **29/12** Nút menu và dấu +: vạch dày đúng 2px nên lúc xoay và lúc đứng yên như nhau, nằm đúng tâm. Vòng viền quanh nút chỉ hiện khi dùng bàn phím, không còn hiện nhầm sau khi bấm chuột.
- **29/12** Menu mới, một kiểu cho mọi màn hình: một nút tròn ở góc phải, bấm thì tấm giấy kéo xuống từ thanh trên cùng với Archive, Design, Saved chữ lớn.
  Bấm một mục: tấm giấy che kín cho đến khi trang mới sẵn sàng rồi mới kéo lên, không còn lúc màn hình trống. Bỏ mục CosLab vì tên thương hiệu ở góc trái đã về Home.
- **29/12** Home nói rõ đây là trang thiết kế son: một dòng giới thiệu, sáu cây son đẹp, vài đoạn chữ (7 ngôn ngữ). Bấm một cây là nó bay vào Studio, quay lại thì về đúng chỗ.
- **29/12** Chân trang: chữ COSLAB ATELIER xuống sát đáy, cách đáy bằng lề hai bên; trang ngắn thì chân trang vẫn nằm ở đáy màn hình.
- **29/12** Archive và Saved: ảnh vuông, góc vuông, to hơn (3 cột trên máy tính), tên nằm ngay dưới ảnh. Liptint / Set / Box còn ba chữ trơn.
  Góc trái trên cùng là tên Coslab Atelier chữ trơn, bấm vào về Home. Chữ COSLAB ATELIER ở Home rộng hết trang.
- **29/12** Trang Home tối giản: bỏ phim, bốn ảnh lớn và nút kính, chỉ còn tên COSLAB ATELIER, một nút và chân trang. Ảnh hiện khi gửi link cũng chỉ có tên. Web nhẹ đi khoảng 29 MB.
- **29/12** Cây son đã sửa màu, chữ, dáng hay đang xem 3D cũng bay về đúng thẻ của nó, không còn mờ dần rồi để thẻ trống. Cây vuông đáp xuống không còn viền đôi.
- **29/12** Hết bóng ma giữa Archive và Studio: tấm thẻ mở ra thành phòng Studio, lúc về thì phòng thu lại đúng vào thẻ, không còn hai trang mờ lẫn vào nhau.
  Lớp kính trên thẻ trượt xuống trước mặt cây son. Mọi thẻ như nhau: son, hộp, bộ, Community.
- **29/12** Từ Studio về Archive cũng liền một mạch, không còn khoảng trắng; các thẻ đứng sẵn đúng chỗ lúc rời đi, kể cả khi đã sửa thiết kế. Thẻ hộp vào và ra
  Studio cũng vậy.
- **29/12** Bấm Customize trong Archive vào Studio liền mạch hơn: hết khoảng trắng giữa đường, chữ trên son không còn hiện đôi, Studio hiện đủ sớm hơn khoảng một nửa thời gian.
- **29/12** Chữ trong file SVG của son và hộp thành nét vẽ, xưởng mở không cần font. Sửa lỗi lâu lâu ảnh PNG, PDF và 3D bị thay font khác. Hướng dẫn in ghi
  gradient từ 0% tới 100%.
- **29/12** PDF xuất ra chọn được tiếng Hàn, Anh hoặc Việt. Trang hướng dẫn in gọn lại: màu ghi rõ trên và dưới, tên Pantone đứng ngay đầu dải gradient, nắp
  một màu ghi "Một màu", có dấu cộng căn vị trí như mẫu của xưởng. Trang 1 ghi Nắp và Thân thay cho Up và Button Liptint.
- **29/12** Dựng xong 9 ảnh 4K còn lại, cả Archive đã theo model và màu mới. Render luôn được ưu tiên CPU khi máy đang bận việc khác.
- **29/12** Dashboard render hiện thêm GPU, CPU, RAM, VRAM và nhiệt độ GPU.
- **29/12** Bước Màu có thêm Kim loại: mạ vàng, mạ đồng, mạ bạc. 2D, 3D và ảnh render cùng một bộ dải sáng.
- **29/12** Trang hướng dẫn in ghi rõ gradient: cạnh dải màu có mốc 0%, 50%, 100% kèm khoảng cách mm, bảng trên ghi 100% là màu nào và 0% là gì. Ô màu của Cap và Body là đúng màu Pantone đặc.
- **29/12** Hộp phẳng: kéo, zoom xong thì khung nghỉ hẳn (trước nó tưởng còn đang chuyển động nên ảnh và Render không được chuẩn bị trước, hộp 3D nhòe sau khi zoom).
- **29/12** File xuất ra đúng phông như trên màn hình (trước chữ nghiêng đậm của vài phông in ra nét thường). Thiếu mạng, phông không tải được thì báo lỗi, không xuất file sai chữ.
- **29/12** PDF: ghi đủ mọi lớp (trước chỉ 7), cỡ chữ là cỡ in thật, thêm dòng màu bên trong của vỏ trong; logo trắng hiện màu xanh in ở trang hướng dẫn. SVG mở ra đúng kích thước thật (mm).
- **29/12** Lưu, hoàn tác rồi lưu lại không còn ra hai bản. Lưu một thiết kế từ Community không còn ghi đè bản của mình. Bộ nhớ trình duyệt đầy thì bản nháp vẫn giữ.
- **29/12** Nút quay lại của trình duyệt khi đang mở Lưu, Export hay hộp hỏi: hộp đóng lại gọn, không còn nằm đè lên trang khác. Bấm Customize hai lần liền không còn mở Studio hai lần.
- **29/12** Studio: đổi bước thì khung chọn theo đúng chữ hoặc logo, ô số để trống thì về số cũ, Ctrl+Z chạy cả sau khi kéo thanh trượt, bấm Large sát mép không bị cắt, kéo qua một màu nền không làm đổi màu chữ.
- **29/12** Saved: xóa một thẻ thì ảnh 3D của các thẻ sau vẫn hiện tiếp.
- **29/12** Vào Archive và Studio không còn tải ảnh bìa phim của Home. Home ở màn hình thường dùng ảnh vừa cỡ, nhẹ hơn.

## 28/12: chỗ nối backend, độ mượt lần đầu vào

- **28/12** Bấm Customize trong Archive thì cây son bay từ thẻ vào giữa Studio, quay lại thì bay về đúng thẻ đó (Liptint và Concept). Nút ← Archive giữ chỗ đang cuộn và thứ tự thẻ.
- **28/12** Footer: Archive, Design, Saved không còn biến mất sau khi sang trang khác rồi quay lại. Địa chỉ cùng cỡ, cùng màu với hai cột kia.
- **28/12** Dựng lại 26 ảnh 4K của thẻ Liptint theo model R13 và màu Pantone đã sửa. Còn 9 ảnh.
- **28/12** Xóa một thiết kế ở Saved: thẻ thu nhỏ rồi mất, các thẻ sau trượt vào chỗ trống. Đổi sáng/tối: màu mới lan tròn ra từ nút.
- **28/12** Chỗ nào có mã màu (son, hộp, chữ, logo, màu bên trong, bảng kéo màu) cũng có nút chép và nút lưu; chép một màu rồi thì hiện thêm nút dán, dán một lần thì ẩn. Màu CMYK của hộp mẫu cũng lưu và dán được: lên giấy thì giữ nguyên, lên son thì lấy Pantone gần nhất.
- **28/12** Footer mới: nền trắng (giao diện tối thì đen), ba cột gọn, tên COSLAB ATELIER rộng đúng hai mép. Logo đầu trang cũng ghi COSLAB ATELIER.
- **28/12** Góc khung chọn xoay được (son và hộp): kéo góc vòng quanh thì xoay, kéo ra vào thì đổi cỡ, bấm ngay ngoài góc cũng xoay. Tự hút vào mỗi 45°.
- **28/12** Điện thoại: kéo chữ, kéo khung nhìn ở 2D không còn bị ngắt sau vài px. Ô góc của khung son to lại vừa ngón tay.
- **28/12** Chữ trên hộp: bỏ mục Wrap, thêm ô gõ mã màu và vòng màu như bên son.
- **28/12** Màu son về đúng Pantone: 18 mã trong bảng ghi sai giá trị đã sửa, 26 thẻ Archive đổi sang đúng mã. Màu riêng của hộp giấy ghi bằng CMYK.
- **28/12** Hàng Shape hiện màu thật của son ở mọi dáng, không còn xám hai bên. Đổi màu xong bấm Shape ngay cũng không thấy màu cũ.
- **28/12** Hộp thêm được tới 4 dòng chữ bằng nút − và + như bên son. Mỗi chữ có font, màu, cỡ, chỗ riêng, kéo riêng trên hộp phẳng.
- **28/12** Mở Render lần đầu trên máy mới không còn khựng: ánh sáng và shader chuẩn bị ở nền trước khi bấm.
- **28/12** Hàng Size của hộp: đổi màu, chữ hay logo thì cả 12 ảnh đổi theo ngay, không còn chờ từng ảnh.
- **28/12** Đổi chữ hết bóng ma: chữ cũ đi đúng lúc chữ mới tới, chuyển động giữ nguyên. Son và hộp như nhau.
- **28/12** Bảng màu bo góc gọn lại, viền ô đang chọn hết lem. Chữ và logo chọn được đủ 45 màu (trước chỉ có 9).
- **28/12** Mọi lời gọi máy chủ nằm trong `js/core/api.js`, mọi thứ lưu ở trình duyệt nằm trong `js/core/store.js`. Hướng dẫn: [backend.md](backend.md).
- **28/12** `node server/local.mjs` chạy web kèm máy chủ Archive thử trên máy, `node tests/server.mjs` kiểm tra máy chủ đó. Worker chia thành từng hàm và một bảng địa chỉ.
- **28/12** Máy mới: bớt khựng lúc vào bước Color, sang Hộp và đóng cửa sổ Render (thêm mảnh vẽ trước, bỏ nền mờ chạy theo).
- **28/12** Bảng bên phải dựng nhanh hơn: phần Chỉnh chi tiết đang gập thì không đo. Hộp 3D thu nhỏ lại không vẽ lại bản in.
- **28/12** Nút Xóa logo đọc được: nền đỏ, chữ trắng (son và hộp).
- **28/12** Bộ kiểm tra trong `tests/` theo giao diện hiện tại, chạy được bằng Edge hay Chrome có sẵn (`BROWSER=msedge`).

## 21–25/12: hộp giấy, bước Shape, độ mượt

- **25/12** Hộp có phần Chỉnh chi tiết cho chữ và logo: vị trí (mm), góc xoay, cỡ chữ (pt), khoảng cách chữ, độ đậm, nghiêng.
- **25/12** Chữ nghiêng với font không có kiểu nghiêng: bản 3D và file in lấy đúng font (`kept` trong `sw.js`).
- **25/12** Kéo cạnh khung cũng đổi cỡ, không chỉ bốn góc (son và hộp). Chữ trên hộp được phóng lớn hơn mặt hộp, phần thừa bị cắt ở mép.
- **25/12** Hết chớp: đổi font thì thân chữ luôn đậm, son và hộp đi ngang qua nhau. Chữ đứng yên khi chuyển động xong.
- **25/12** Ở 3D bấm vào chữ hay logo thì về 2D, chọn sẵn đúng thứ đó (son và hộp).
- **25/12** Hết bóng ma: son và hộp thay phiên nhau, ảnh ở bước Shape không nhìn xuyên qua nhau, chữ cũ đi trước khi chữ mới hiện rõ
  (đổi font, hoàn tác, đổi ngôn ngữ).
- **25/12** Điện thoại: bấm bước nào thì ô trắng chạy ngay, rồi cây son đổi, rồi tới bảng. Hoàn tác và đóng Render cũng nhẹ hơn.
- **25/12** Đổi font chuyển lại y như ngày 24/12: chữ mới lướt từ khung chữ cũ sang khung của nó, chữ cũ tan đi. Hộp phẳng cũng vậy.
- **25/12** Soát mọi nút, kéo, zoom, chuyển tab: việc nặng chạy nền chờ lúc không ai chạm vào trang.
- **25/12** Hộp còn bốn bước, bỏ bước Back. Hộp mẫu Fig một màu cả nắp, giống ảnh.
- **25/12** Hộp: đổi font không còn lệch chỗ, bấm Size, Place, Direction thì chữ lướt tới. Solid là một màu cho cả hộp. Nút trên
  dải màu kéo qua nhau được. Nút dán màu bấm là ăn ngay và ở lại để dán tiếp chỗ khác (cả bên son).
- **25/12** Chữ và logo trên hộp kéo được qua cả 4 mặt, tự hít vào giữa mặt và giữa nếp gấp. Đổi font trên hộp như bên son: chữ đứng
  yên, chỉ mờ đổi, khung xanh lướt theo.
- **25/12** Thiết kế trên hộp làm lại. Bước Color: một màu (thân, nắp) hoặc dải chuyển màu, chạm nút để chọn, kéo để dời, − + để bớt
  hoặc thêm màu. Bước Type và Logo: khung xanh trên hộp phẳng, kéo để dời, kéo góc để phóng. Size và Place luôn sáng ô đang dùng.
- **25/12** Đổi font thì chữ đứng yên, chữ cũ mờ đi còn chữ mới hiện ngay chỗ của nó. Ô màu đang chọn có viền trắng quanh cả ô.
- **25/12** Bảng màu mới, chung cho son và hộp: trắng đến đen ở trên, dưới là 9 tông, mỗi cột nhạt đến đậm. Màu đã lưu nằm một hàng,
  ô gõ mã và vòng màu gộp làm một.
- **25/12** Chọn màu thì các ô đứng yên: bỏ kiểu nhún nhẹ ở ô Top / Bottom, chấm màu và mọi ô vừa được chọn.
  Zoom hộp ở 2D nét ngay trong lúc zoom.
- **25/12** Bấm trong Studio nhẹ hơn: bảng bên phải dàn trang một lần, danh sách font được giữ lại, từ Shape về Color không còn dồn việc.
  Sắp xếp lại ghi chú, bỏ 3 ảnh campaign cũ và một file ánh sáng render không nơi nào dùng.
- **25/12** Vào web lần đầu nhanh hơn, không còn trang trắng. Lần bấm đầu trên máy mới (Shape, 3D, Type, Gradient, Export) hết đứng hình.
  3D dựng cùng lúc với Studio. Archive hết nháy trắng, thẻ hiện cùng ảnh và đúng thứ tự, chuyển mục thì trồi lên như lúc refresh.
- **24/12** 2D / 3D ⇄ Shape liền một nhịp, không bóng ma. PDF có trang Print Guideline 1:1. Mọi thanh chọn một kiểu, nút xanh, Don't save đỏ.
  Chữ đứng yên khi nhấn và khi đổi ngôn ngữ. Kéo chữ ngay trên hộp. CL-SC02 theo mẫu in 30 / 45.
- **23/12** Bước Shape và trang Design là hàng ảnh. Hộp riêng chọn size như chọn dáng son. Mỗi chữ một ô. Dung tích ghi ml. Nắp để trơn,
  ảnh Archive thoáng hơn. CL-SC02 theo bản R14.
- **22/12** Hộp giấy: khuôn cho 12 dáng, 12 hộp mẫu, bước thiết kế hộp trong Studio. Archive chia Liptint, Packaging, Concept. Dựng lại toàn
  bộ ảnh theo model R13.
- **21/12** Nút chặn son mới cho cả 12 dáng. Bộ dựng ảnh chạy trên máy Windows. Sửa lỗi Safari, nền tối, vòng hướng dẫn.

## 14–18/12: Archive đủ mẫu, ảnh 4K

- **18/12** Zoom trong Studio mượt và nét. Archive trộn mới mỗi lần mở, có nút lưu trên thẻ. Render xem toàn màn hình, ba mức 1080 / 2K / 4K.
  Dọn CSS và code không dùng.
- **16/12** Bỏ Bunny và Piggy, logo Cute chỉ còn chữ, không còn mẫu trùng màu. Ảnh tải về 4K.
- **14/12** 50 logo Cute lên Archive. Hết lỗi chữ bị cắt ở mép vùng in. Customize vào thẳng Studio.

## 7–12/12: điện thoại, an toàn, cộng đồng

- **11–12/12** Nút kính và phim mới ở trang chủ. Lọc mọi thiết kế, chính sách bảo mật nội dung, dùng được bằng bàn phím. 50 mẫu Archive II.
- **9–10/12** Render trên iPhone hết đen. Trang tràn lên Dynamic Island. Logo đổi thành một màu mực hoặc vẽ lại thành nét.
- **7–8/12** Khách gửi thiết kế vào Archive, chủ duyệt ở `#/admin`. Bỏ tiếng Ả Rập, còn bảy ngôn ngữ.

## 1–4/12: màu và Studio

- **4/12** Hướng dẫn lần đầu và nút "?". Màu đã lưu. Render được trên mọi thiết bị. Hộp hỏi trước khi rời trang. Vùng in nắp cân giữa.
- **1–2/12** Màu nhạt dần vào Transparent theo Illustrator. Một đường nối nắp và thân cho 2D, 3D và render. Chế độ nhẹ cho máy không có card.

## 11–30/11: dựng web

- Studio 2D / 3D với 12 dáng son, mã Pantone, chuyển màu, logo. Archive 36 mẫu, trang chủ, nhiều ngôn ngữ, nền sáng / tối.
- Xuất PNG / JPG / SVG / PDF. Render dò tia ngay trên máy khách, chạy tiếp ở góc màn hình khi thu nhỏ.
