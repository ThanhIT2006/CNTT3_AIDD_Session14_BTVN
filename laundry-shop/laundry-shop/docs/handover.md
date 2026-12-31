# Tài liệu bàn giao: Giặt Là Cô Ba

**Người bàn giao:** Học viên (phối hợp cùng AI Assistant) · **Ngày:** 2026-12-31  
**Thư mục dự án:** `laundry-shop/laundry-shop/`

---

## 1. App làm gì

Ứng dụng web nội bộ cho tiệm **Giặt Là Cô Ba** giúp nhân viên quầy:
- Tiếp nhận phiếu giặt mới (tên khách, số điện thoại 10 số bắt đầu bằng `0`, dịch vụ `Giặt` / `Giặt sấy` / `Giặt ủi`, số kg `0 < kg <= 100`, tùy chọn **Giặt gấp**).
- Tự động tính tiền tạm tính trên màn hình khớp với số tiền lưu ở backend (giảm 10% từ `5 kg` trở lên; cộng thêm 30% sau giảm giá nếu chọn **Giặt gấp**).
- Tìm kiếm phiếu theo tên/số điện thoại, lọc theo trạng thái, và phân biệt phiếu ưu tiên qua nhãn **`GẤP`**.
- Cập nhật trạng thái phiếu theo vòng đời nghiệp vụ và xem báo cáo số phiếu đã trả + doanh thu trong ngày.

---

## 2. Công nghệ

| Thành phần | Công nghệ / Phiên bản |
|---|---|
| Runtime | Node.js `>= 22.13.0` (ES Modules; chạy thực tế trên `v24.22.1`) |
| Backend | `node:http` thuần Node.js, không dùng framework ngoài |
| Database | SQLite qua module tích hợp `node:sqlite` (`DatabaseSync`) |
| Frontend | React `19.1.1`, `react-dom` `19.1.1`, CSS thuần (`src/style.css`) |
| Build Tool | Vite `7.1.5`, `@vitejs/plugin-react` `5.0.2` |
| Kiểm thử | `node:test`, `node:assert/strict` (trong `tests/orders.test.js`) |

---

## 3. Kiến trúc hệ thống & Sơ đồ

```mermaid
flowchart LR
    User["Nhân viên quầy (Trình duyệt)"] -->|"HTTP :4310 (Production)\nhoặc :4311 (Vite Dev)"| Server["Node.js HTTP Server (server.js)"]
    subgraph ServerProcess["server.js (PORT mặc định 4310)"]
        Server --> Static["Static Handler (đọc dist/)"]
        Server --> API["REST API (/api/orders, /api/report)"]
        API --> Validate["Validate kiểu & JSON body"]
        API --> Calc["calc(service, weight, express)"]
        API --> SQLite["node:sqlite DatabaseSync"]
    end
    SQLite -->|"Đọc / Ghi"| DB[("shop.db (hoặc DB_PATH)")]
```

### Vòng đời phiếu giặt là

```mermaid
stateDiagram-v2
    [*] --> received : "POST /api/orders\n(express=true: pickup=hôm nay,\nexpress=false: pickup=+2 ngày)"
    received --> washing : "Chuyển: Đang giặt"
    received --> cancelled : "Huỷ (có xác nhận)"
    washing --> ready : "Chuyển: Chờ trả"
    ready --> delivered : "Chuyển: Đã trả\n(gán delivered_date=hôm nay)"
    delivered --> [*]
    cancelled --> [*]
```

---

## 4. Cấu trúc thư mục

```text
laundry-shop/laundry-shop/
├── .git/                         # Lịch sử Git gốc + các commit theo từng nhiệm vụ
├── .gitignore                    # Bỏ qua node_modules/, dist/, *.db
├── index.html                    # Entry HTML cho Vite
├── package.json                  # Scripts: start, dev, build (Node >= 22.13.0)
├── package-lock.json             # Lockfile npm
├── README.md                     # Tài liệu hướng dẫn sử dụng đã cập nhật
├── server.js                     # Backend API, SQLite init/migration & static server
├── vite.config.js                # Cấu hình Vite & proxy /api -> :4310
├── src/
│   ├── main.jsx                  # Khởi chạy React root
│   ├── App.jsx                   # Giao diện & tính tạm tính frontend
│   └── style.css                 # Stylesheet giao diện + nhãn GẤP
├── tests/
│   └── orders.test.js            # 18 test tự động (Bug #7, hồi quy, Giặt gấp, migration, review)
├── backups/                      # Chứa file backup *.db (đã được .gitignore loại trừ)
└── docs/
    ├── database-backup.md        # Biên bản sao lưu shop.db trước khi nâng cấp
    ├── handover.md               # Tài liệu bàn giao này
    ├── delegation-log.md         # Nhật ký giao việc chi tiết
    └── evidence/                 # 9 ảnh chụp minh chứng thực tế
```

---

## 5. Cách chạy, kiểm thử và cấu hình môi trường

### Cài đặt & chạy bản production

Trong thư mục `laundry-shop/laundry-shop`:

```powershell
npm install
npm run build
npm start
```

Truy cập `http://localhost:4310`.

### Chạy kiểm thử tự động

```powershell
node --test tests/orders.test.js
```

### Cấu hình biến môi trường

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT` | `4310` | Cổng HTTP server (`server.js`) |
| `DB_PATH` | `./shop.db` | Đường dẫn tới file SQLite |

---

## 6. Database và cách quản lý dữ liệu

- File dữ liệu thực tế mặc định: `shop.db` (tại thư mục gốc dự án).
- Bảng duy nhất: `orders` gồm các cột:
  `id`, `customer`, `phone`, `service`, `weight`, `total`, `status`, `received_date`, `pickup_date`, `delivered_date`, `express` (`INTEGER NOT NULL DEFAULT 0`).
- **Migration an toàn:** Khi `server.js` khởi động, nếu DB đã tồn tại từ trước chưa có cột `express` (`PRAGMA table_info(orders)`), hệ thống tự chạy `ALTER TABLE orders ADD COLUMN express INTEGER NOT NULL DEFAULT 0` — không xóa bảng, không ghi đè giá hoặc ngày hẹn trả của dữ liệu cũ.
- **Seed mặc định:** Nếu bảng `orders` hoàn toàn rỗng (`COUNT(*) == 0`), server chèn 4 phiếu mẫu ban đầu.
- **Sao lưu đã thực hiện:** Trước khi nâng cấp `shop.db` cho Change Request, đã sao lưu nhất quán bằng `VACUUM INTO` ra `backups/shop-before-express-20261231.db` và kiểm tra `PRAGMA integrity_check` (`ok`).

---

## 7. API quan trọng & Quy trình nghiệp vụ

### API Endpoints

| Endpoint | Method | Mô tả |
|---|---|---|
| `/api/orders` | `GET` | Lấy danh sách phiếu (`ORDER BY id DESC`), hỗ trợ `?q=` (tìm tên/SĐT) và `?status=`. Mỗi item có trường `express` (`boolean`). |
| `/api/orders` | `POST` | Tạo phiếu mới. Body JSON: `{ customer, phone, service, weight, express? }`. `express` nhận `true`/`false`, bỏ trống/`null` là `false`, sai kiểu boolean trả `400`. Trả `201` kèm phiếu vừa tạo. |
| `/api/orders/:id/status` | `POST` | Chuyển trạng thái `{ status }`: `received -> washing | cancelled`, `washing -> ready`, `ready -> delivered`. Sai quy trình trả `409`, không thấy phiếu trả `404`. |
| `/api/report` | `GET` | Thống kê phiếu `delivered` theo `?date=YYYY-MM-DD` (mặc định hôm nay): `{ date, count, revenue }`. |

### Quy trình nghiệp vụ & bảng giá

- **Đơn giá:** `wash` (`15.000 đ/kg`), `wash_dry` (`20.000 đ/kg`), `wash_iron` (`30.000 đ/kg`).
- **Giảm giá:** Từ `5 kg` trở lên (`weight >= 5`) giảm `10%` (`* 0.9`).
- **Giặt gấp (`express === true`):** Cộng thêm `30%` (`* 1.3`) **sau khi** đã giảm giá (nếu có), làm tròn `Math.round`. Hẹn trả trong ngày (`day(0)`), hiện nhãn **`GẤP`**. Phiếu thường hẹn trả sau 2 ngày (`day(2)`).

---

## 8. Ba điều agent giải thích mà tôi đã tự đối chiếu

| Điều agent nói | Tôi kiểm bằng cách | Đúng hay sai |
|---|---|---|
| Ứng dụng chạy thực tế ở cổng `4310` (không phải `3000` như README cũ) và tự tạo `shop.db` với 4 phiếu mẫu (`#1`–`#4`). | Chạy `npm start`, mở `http://localhost:4310`, đối chiếu log terminal, giao diện (ảnh `initial-application.png`) và `server.js` dòng 8–29. | Đúng |
| Dòng báo cáo hôm nay chỉ cộng dồn các phiếu có trạng thái `Đã trả` (`delivered`) trong ngày hôm nay. | Đối chiếu `server.js` (`GET /api/report`), chuyển thử phiếu `#2 Chị Mai` sang `Đã trả` trên web và kiểm tra trong `shop.db`. | Đúng |
| Giá ở mốc đúng `5 kg` bị lệch giữa màn hình tạm tính (`>= 5` cho `90.000 đ`) và server (`> 5` lưu `100.000 đ`). | Mở `src/App.jsx` và `server.js` đối chiếu điều kiện `if`, kiểm chứng phiếu `#4 Chị Hạnh` (`100.000 đ`) và chạy test tái hiện đỏ/xanh. | Đúng |

---

## 9. README cũ sai ở đâu

Các điểm sai đã được đối chiếu với source code và sửa trong README hiện tại. Tóm tắt các lỗi chính của README gốc:
1. Ghi sai lệnh chạy (`npm run server` không tồn tại; đúng là `npm run build` + `npm start` hoặc `npm run dev`).
2. Ghi sai cổng (`http://localhost:3000`; đúng là `4310` cho server Node và `4311` cho Vite dev server).
3. Ghi lỗi thời ngưỡng giảm giá (`10 kg`; thực tế đã đổi sang `5 kg`).
4. Vẫn liệt kê tính năng xuất CSV cuối tháng (đã bị bỏ trong commit `e4b4927`).
5. Ghi sai nơi lưu dữ liệu (`data.json`; thực tế dùng SQLite `shop.db` / `DB_PATH`).
6. Thiếu thông tin Node.js `>= 22.13.0`, biến môi trường `PORT`/`DB_PATH`, trạng thái `Chờ trả`/`Đã huỷ`, tìm kiếm/lọc và `/api/report`.

---

## 10. Phiếu lỗi #7

- **Cách tái hiện:** Trên phiên bản trước sửa (`e4b4927`), chọn dịch vụ `Giặt sấy`, nhập `5` kg: màn hình hiển thị `Tạm tính: 90.000 đ`, nhưng bấm **Lưu phiếu** lại lưu `100.000 đ` (tương tự với cả 3 dịch vụ tại đúng mốc `5 kg`).
- **Nguyên nhân (lời của tôi):** Giao diện (`src/App.jsx`) dùng điều kiện `>= 5` kg để giảm 10%, nhưng hàm `calc()` phía backend (`server.js`) viết thiếu dấu `=` thành `weight > 5`, khiến đơn đúng `5 kg` không được giảm giá khi lưu.
- **Đã sửa gì:** Sửa `if (weight > 5)` thành `if (weight >= 5)` trong `calc()` tại `server.js` (commit `857ad1d`).
- **Test đỏ trước, xanh sau:**
  - *Trước khi sửa (`node --test tests/orders.test.js`):*
    `ℹ tests 9 | ℹ pass 6 | ℹ fail 3` (`wash_dry` 5kg: `100000 !== 90000`, `wash` 5kg: `75000 !== 67500`, `wash_iron` 5kg: `150000 !== 135000`).
  - *Sau khi sửa (`node --test tests/orders.test.js`):*
    `ℹ tests 9 | ℹ pass 9 | ℹ fail 0`.
- **Phiếu đã lưu sai trước đó (`#4 Chị Hạnh`, `100.000 đ`): xử lý thế nào, ai quyết:**
  - **Không tự ý sửa đè dữ liệu lịch sử trong `shop.db`** để bảo toàn nguyên trạng dữ liệu kế toán/vận hành cũ (đã xác nhận phiếu `#4` vẫn giữ `total = 100000`).
  - **Người quyết định:** Cô Ba (chủ tiệm) sẽ quyết định phương án nghiệp vụ tại quầy (ví dụ: hoàn lại hoặc bù `10.000 đ` cho chị Hạnh và ghi nhận ngoài sổ, hoặc giữ nguyên phiếu cũ).

---

## 11. Yêu cầu đổi: Giặt gấp

- **Đã đổi gì (commit `52dfb5a`):**
  - Thêm cột `express INTEGER NOT NULL DEFAULT 0` vào bảng `orders` kèm migration `ALTER TABLE` tự động nếu cột chưa tồn tại (`server.js`).
  - Cập nhật `POST /api/orders` nhận `express` (`true`/`false`, mặc định `false`, sai kiểu trả `400`), hàm `calc()` cộng thêm `30%` sau khi giảm giá `10%`, hẹn trả `day(0)` khi gấp (`day(2)` khi thường), và `toJson()` trả thêm field `express`.
  - Cập nhật `src/App.jsx` & `src/style.css`: thêm checkbox **Giặt gấp**, đồng bộ công thức tạm tính, hiển thị badge **`GẤP`** màu đỏ trên thẻ phiếu.
- **Dữ liệu cũ được giữ bằng cách nào, tôi đã thử ra sao:**
  - Sao lưu `shop.db` trước khi nâng cấp ra `backups/shop-before-express-20261231.db` (`VACUUM INTO`, `integrity_check = ok`).
  - Kiểm thử tự động trên file DB schema cũ (`tests/orders.test.js`) và chạy thực tế trên `shop.db` hiện có: cả 5 phiếu cũ (`#1`–`#5`, gồm cả `#4 Chị Hạnh` `100.000 đ` và `#5 Thanh` `90.000 đ`) vẫn còn nguyên giá cũ, ngày hẹn trả cũ, và có `express = false`.
- **Cách quay lại bản trước:**
  1. Dừng server (`Ctrl + C`).
  2. Khôi phục DB từ bản backup: chép `backups/shop-before-express-20261231.db` đè về `shop.db`.
  3. Chuyển code về commit trước Change Request (`git checkout 857ad1d -- server.js src/App.jsx src/style.css`) và chạy lại `npm run build` rồi `npm start`.

---

## 12. Các thay đổi bổ sung sau Code Review & Kết quả kiểm thử cuối

- Sau Code Review độc lập, đã phê duyệt sửa các vấn đề xác nhận `[CI-1..CI-7]`, `[R-2]`, `[R-5]`; giữ `[CI-8]`, `[TD-1..TD-3]`, `[R-1]`, `[R-3]`, `[R-4]` làm rủi ro/nợ kỹ thuật có ghi nhận. Commit `1722fe0` xử lý các mục đã duyệt:
  - Validate chặt kiểu dữ liệu chuỗi/số cho `customer`, `phone`, `weight` ở `POST /api/orders`.
  - Đọc body bằng `Buffer.concat` UTF-8 có giới hạn `64 KB` (`413`), tách lỗi cú pháp JSON (`400`) thay vì nuốt thành `{}`.
  - Thêm `try/catch` tổng ở `createServer`, kiểm tra `statSync(full).isFile()` và đường dẫn chuẩn `resolve` tránh lỗi `EISDIR` khi request `/assets`.
  - Phòng thủ `NULL` khi lọc tìm kiếm ở `GET /api/orders`.
  - Bổ sung `try/catch`, kiểm tra `r.ok`, header `Content-Type: application/json`, và giới hạn `w <= 100` cho tạm tính trong `src/App.jsx`.
- **Kết quả kiểm thử cuối cùng:**
  - `npm run build`: thành công (`dist/` build trong `550ms`).
  - `node --test tests/orders.test.js`: **`18/18` test pass** (`0` fail, `4` suites: Bug #7, Regression, Change Request + Legacy Migration, Review Hardening).

---

## 13. Rủi ro và nợ kỹ thuật (chưa làm)

Các mục dưới đây đã được review, thống nhất ghi nhận để không viết lại toàn bộ app ngoài phạm vi bài tập:

1. **Nợ kỹ thuật `[TD-1]` – Trùng lặp công thức tính giá ở 2 nơi (`server.js` và `src/App.jsx`):**
   - Hiện cả hai file đều định nghĩa lại đơn giá, mốc `>= 5 kg`, hệ số `1.3`. Nếu sau này đổi bảng giá hoặc khuyến mãi, cần tách thành một module dùng chung (ví dụ `shared/pricing.js`).
2. **Nợ kỹ thuật `[TD-2]` & `[R-1]` – Thiếu `"test"` script trong `package.json` và chưa có test UI/E2E tự động:**
   - Bộ test hiện tại mới phủ API và DB migration; giao diện `src/App.jsx` mới được kiểm tra thủ công.
3. **Nợ kỹ thuật `[TD-3]` – Style code cũ trong `server.js` (`var`, `==`, comment code CSV cũ, lọc `q`/`status` bằng JS sau `SELECT *`):**
   - Hoạt động ổn định với dữ liệu nhỏ của tiệm, nhưng nếu dữ liệu lớn lên nên chuyển sang lọc SQL `WHERE` và chuẩn hóa `const`/`let`, `===`.
4. **Hạng mục `[CI-8]` – Dữ liệu seed mới trong `server.js`:**
   - Dòng seed `#4 Chị Hạnh` khi khởi tạo DB rỗng vẫn giữ `100000` làm fixture lịch sử của bài tập.
5. **Rủi ro `[R-3]` – Bảo mật mạng LAN & xác thực:**
   - `server.listen(PORT)` mặc định mở trên tất cả interface và không có đăng nhập; nếu dùng trên Wi-Fi nhiều người ngoài quầy nên bind `127.0.0.1` hoặc bổ sung xác thực.
6. **Rủi ro `[R-4]` – Race condition khi gõ tìm kiếm nhanh trên UI:**
   - Chưa có `AbortController` / debounce khi gọi `/api/orders` liên tục theo từng ký tự gõ.
7. **Backlog chức năng chưa làm:**
   - Chưa có chức năng **In phiếu** (đang ghi trong backlog `README.md`).

---

## 14. Hướng phát triển tiếp theo

1. Tách module tính giá dùng chung (`shared/pricing.js`) cho cả frontend và backend để triệt tiêu nguy cơ lệch giá.
2. Bổ sung tính năng **In phiếu** (theo backlog ban đầu của tiệm).
3. Thêm bộ test E2E giao diện (ví dụ Playwright) kiểm tra luồng nhập phiếu, tạm tính và nhãn `GẤP`.
4. Chuyển lọc tìm kiếm `/api/orders` sang SQL `WHERE` có phân trang khi lượng phiếu tăng lớn.
