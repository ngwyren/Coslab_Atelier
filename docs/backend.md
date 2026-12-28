# Cho người làm backend

Web là trang tĩnh, chạy được không cần server nào. Hai việc cần server: **Archive chung** (khách gửi thiết kế, chủ duyệt,
mọi người cùng xem) và **render bằng AI** (đang tắt). Muốn nối hay thay server, chỉ cần biết hai file:

| File | Việc |
| :--- | :--- |
| `js/core/api.js` (`CL.api`) | Mọi lời gọi server. Không file nào khác gọi `fetch` tới server. |
| `js/core/store.js` (`CL.store`) | Mọi thứ lưu trong trình duyệt. Không file nào khác đụng `localStorage`, `sessionStorage`, trừ ba dòng phải chạy trước nó: hai script đầu `index.html` và chỗ chọn ngôn ngữ trong `js/i18n/i18n.js`. |

Địa chỉ server nằm ở `js/core/config.js`: `archiveApi`, `renderApi`. Để trống là tắt.

## Chạy cả web lẫn server trên máy

```bash
node server/local.mjs      # Node 22 trở lên, không cần cài gì
node tests/server.mjs      # kiểm tra mọi địa chỉ của server Archive; FAILS [] là đạt
```

Web ở `http://localhost:8000`, trang duyệt ở `http://localhost:8000/#/admin` với khóa `local`. Dữ liệu nằm trong bộ nhớ, tắt là mất.
File `local.mjs` chạy đúng `worker.js` sẽ đưa lên Cloudflare, chỉ thay kho KV bằng kho tạm.

## Server Archive

Code: `server/community-worker/worker.js` (Cloudflare Worker + KV). Mỗi địa chỉ là một dòng trong bảng `ROUTES` và một hàm.
Viết lại bằng nền tảng khác thì giữ đúng bảng này, web không phải sửa gì.

| Địa chỉ | Gửi lên | Trả về |
| :--- | :--- | :--- |
| `GET /list` | | `[{ id, name, author, at, design }]`, mới nhất trước. `design` chỉ có `model`, `name`, `parts` (đủ vẽ thẻ) |
| `GET /design/<id>` | | Thiết kế đầy đủ. Chỉ bài đã duyệt, còn lại 404 |
| `GET /img/<id>` | | Ảnh (WebP, JPEG hoặc PNG) |
| `GET /status?ids=a,b` | tối đa 50 id | `{ a: 'pending', b: 'live' }`, hoặc `'gone'` khi đã bị xóa |
| `POST /submit` | `{ name, author, design, image }`, `image` là data URL | 201 `{ id, token, status: 'pending' }`. `token` là khóa để chính người gửi xóa bài |
| `POST /delete` | `{ id, token }` | `{ ok: true }` |
| `GET /admin/pending` | khóa chủ | Các bài chờ duyệt, thiết kế đầy đủ |
| `POST /admin/approve` | khóa chủ, `{ id }` | `{ ok: true }` |
| `POST /admin/remove` | khóa chủ, `{ id }` | `{ ok: true }` |

- **Khóa chủ** gửi trong `Authorization: Bearer <ADMIN_KEY>`.
- **Lỗi** luôn là `{ "error": "…" }` kèm mã: 400 dữ liệu sai, 401 sai khóa chủ, 403 không phải bài của mình hoặc trang lạ,
  404 không có, 413 quá lớn, 429 gửi quá nhiều. `CL.api` đổi thành `Error` có `.status`.
- **Giới hạn:** ảnh 400 KB, thiết kế 96 KB, tác giả 16 ký tự, tên 60 ký tự, mỗi IP 6 bài một giờ, sai khóa 10 lần một giờ (`LIMITS`).
- **CORS:** chỉ nhận trang trong `ALLOWED_ORIGINS`.

## Server render AI

`server/render-worker/worker.js`: `POST /` với `{ image }` (data URL JPEG hoặc PNG), trả `{ image }` (data URL). Khóa Gemini chỉ nằm ở
Cloudflare Secret `GEMINI_API_KEY`.

## Muốn lưu thiết kế trên server (tài khoản khách)

Hiện "Saved" nằm trong trình duyệt của khách. Các trang đã gọi bằng promise, nên chỉ cần thay ruột năm hàm trong `store.js`, mục
"Saved designs", bằng lời gọi mới trong `api.js`:

| Hàm | Trả về |
| :--- | :--- |
| `listDesigns()` | Danh sách, mới sửa trước |
| `getDesign(id)` | Thiết kế, hoặc `null` |
| `saveDesign(design)` | Bản đã lưu (có `id`, `createdAt`, `updatedAt`), hoặc `false` khi không lưu được |
| `deleteDesign(id)` | |
| `duplicateDesign(id)` | Bản mới, hoặc `false` |

Thiết kế nào đọc về cũng phải qua `CL.safeDesign` trước (năm hàm này đang làm vậy). Bản nháp trong Studio (`getDraft`, `saveDraft`) nên để
lại trong trình duyệt: nó được ghi sau mỗi lần sửa và phải có ngay.

## Một thiết kế

```json
{
  "id": "dsn_…", "name": "Cherry Jelly", "model": "cl-sc01", "templateId": "cherry-jelly",
  "createdAt": 1766880000000, "updatedAt": 1766880000000,
  "parts": {
    "cap":  { "fill": { "type": "solid", "color": "#e56a54", "pantone": "7416 C" }, "finish": "gloss", "surface": "solid" },
    "base": { "fill": { "type": "linear", "angle": 180, "stops": [{ "o": 0, "c": "#fff" }, { "o": 1, "c": "#e56a54" }] },
              "finish": "gloss", "surface": "clear-gradient", "product": { "color": "#c2263d" } }
  },
  "layers": [
    { "id": "ly_…", "type": "text", "part": "base", "x": 0.5, "y": 0.5, "rotation": -90,
      "text": { "content": "Cherry", "font": "Lora", "size": 13, "weight": 600, "italic": false, "color": "#171615", "spacing": 0 } },
    { "id": "ly_…", "type": "image", "part": "cap", "x": 0.5, "y": 0.5, "image": { "src": "data:image/svg+xml;base64,…", "vector": true } }
  ],
  "box": null
}
```

- `model`: mã vỏ trong `js/data/models.js`. `x`, `y`: vị trí trong vùng in, từ 0 đến 1.
- `box`: hộp giấy, `null` là không có. Các trường ghi ở đầu `js/render/box.js`.
- Bài gửi Archive bỏ logo và hình vẽ trên hộp (`shareable` trong `community.js`): logo là của thương hiệu người gửi.

## Ba điều phải giữ

1. **Không tin thiết kế gửi lên.** Thiết kế được vẽ bằng cách ghi thẳng ra SVG, nên một chuỗi lạ có thể chèn mã vào trang của người khác.
   `cleanDesign` trong `worker.js` và `CL.safeDesign` trong `js/core/design-safe.js` là cùng một bộ luật: sửa một bên thì sửa cả hai.
2. **Địa chỉ server mới phải có trong `connect-src`** của thẻ CSP đầu `index.html` (đang cho `*.workers.dev`), nếu không trình duyệt chặn.
3. **Sửa file JS nào thì tăng `?v=` của file đó** (`architecture.md`, mục Cache stamps).
