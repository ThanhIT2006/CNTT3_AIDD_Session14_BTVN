# Giặt Là Cô Ba

Ứng dụng web quản lý tiếp nhận, theo dõi trạng thái, giặt gấp và tính doanh thu phiếu giặt là cho tiệm **Giặt Là Cô Ba**.

## Công nghệ

- **Runtime:** Node.js (`>= 22.13.0`, ES Modules)
- **Backend:** `node:http` (Node.js thuần), `node:sqlite` (`DatabaseSync`)
- **Frontend:** React `19.1.1`, Vite `7.1.5` (`@vitejs/plugin-react`), CSS thuần
- **Kiểm thử:** `node:test` và `node:assert/strict` (tích hợp sẵn trong Node.js)

## Yêu cầu môi trường

- **Node.js:** phiên bản `>= 22.13.0` (bắt buộc để sử dụng `node:sqlite`)
- **npm:** đi kèm Node.js

## Cài đặt

Trong thư mục gốc của dự án (`laundry-shop/laundry-shop`):

```powershell
npm install
```

## Chạy ứng dụng

### Chạy bản build (Production / sử dụng tại quầy)

Build giao diện React vào thư mục `dist/` trước khi khởi động server:

```powershell
npm run build
npm start
```

Mở trình duyệt tại: `http://localhost:4310` (hoặc cổng cấu hình qua `PORT`).

> **Lưu ý:** `server.js` phục vụ cả API lẫn file tĩnh từ `dist/`. Nếu chưa chạy `npm run build`, truy cập `/` sẽ trả về lỗi `404` kèm thông báo chạy `npm run build` trước.

### Chạy chế độ phát triển (Development)

Mở 2 terminal trong thư mục gốc dự án:

- Terminal 1 (Backend API ở cổng `4310`):
  ```powershell
  npm start
  ```
- Terminal 2 (Vite Dev Server ở cổng `4311`, tự proxy `/api` sang `http://localhost:4310`):
  ```powershell
  npm run dev
  ```

### Chạy kiểm thử tự động

```powershell
node --test tests/orders.test.js
```

*(Bộ test tự chọn cổng trống qua `PORT` và tạo SQLite DB tạm qua `DB_PATH` trong thư mục tạm hệ điều hành, không ảnh hưởng tới `shop.db` thật.)*

## Cấu hình biến môi trường

| Biến | Mặc định | Mô tả |
|---|---|---|
| `PORT` | `4310` | Cổng HTTP của server Node.js (`server.js`) |
| `DB_PATH` | `./shop.db` | Đường dẫn tới file cơ sở dữ liệu SQLite |

Ví dụ chạy với cấu hình tùy chỉnh trên Windows PowerShell:

```powershell
$env:PORT = "4500"
$env:DB_PATH = "D:\data\laundry.db"
npm start
```

## Database

- Ứng dụng sử dụng **SQLite** thông qua `DatabaseSync` (`node:sqlite`).
- File dữ liệu mặc định là `shop.db` tại thư mục gốc dự án (có thể đổi bằng `DB_PATH`).
- Khi khởi động, `server.js` tự động tạo bảng `orders` nếu chưa tồn tại (`id`, `customer`, `phone`, `service`, `weight`, `total`, `status`, `received_date`, `pickup_date`, `delivered_date`, `express`).
- Nếu nâng cấp từ `shop.db` cũ chưa có cột `express`, `server.js` tự động chạy `ALTER TABLE orders ADD COLUMN express INTEGER NOT NULL DEFAULT 0` và giữ nguyên toàn bộ giá, ngày hẹn trả của các phiếu cũ.
- Nếu bảng `orders` đang rỗng (`COUNT(*) == 0`), server tự động chèn 4 phiếu mẫu ban đầu.

## Các chức năng chính

1. **Tạo phiếu giặt mới (`POST /api/orders`):**
   - Nhập tên khách, số điện thoại (`10` chữ số bắt đầu bằng `0`), loại dịch vụ, số kg (`> 0` và `<= 100`), và tùy chọn **Giặt gấp** (`express`: `true` hoặc `false`, bỏ trống là `false`).
   - Bảng giá dịch vụ:
     - **Giặt (`wash`):** `15.000 đ/kg`
     - **Giặt sấy (`wash_dry`):** `20.000 đ/kg`
     - **Giặt ủi (`wash_iron`):** `30.000 đ/kg`
   - **Giảm giá:** Đơn **từ `5 kg` trở lên (`>= 5`)** được giảm **10%** (đồng nhất giữa tạm tính trên giao diện và tính tiền ở server).
   - **Giặt gấp (`express: true`):** Cộng thêm **30%** trên số tiền **sau khi** đã áp dụng giảm giá (nếu có), hẹn trả **trong ngày** (phiếu thường hẹn trả sau 2 ngày), và hiển thị nhãn **`GẤP`** trên danh sách phiếu.
     - Ví dụ: `3 kg` giặt sấy gấp = `78.000 đ`; `5 kg` giặt sấy gấp = `117.000 đ`.

2. **Tìm kiếm và lọc danh sách phiếu (`GET /api/orders`):**
   - Tìm theo tên khách hoặc số điện thoại (`?q=...`).
   - Lọc theo trạng thái (`?status=...`).
   - Mỗi phiếu trả về đều có trường boolean `express`.

3. **Cập nhật vòng đời phiếu (`POST /api/orders/:id/status`):**
   - Chuyển trạng thái theo luồng hợp lệ:
     - `Mới nhận` (`received`) → `Đang giặt` (`washing`) hoặc `Đã huỷ` (`cancelled`)
     - `Đang giặt` (`washing`) → `Chờ trả` (`ready`)
     - `Chờ trả` (`ready`) → `Đã trả` (`delivered`, tự gán `delivered_date` là ngày hiện tại)

4. **Báo cáo doanh thu trong ngày (`GET /api/report`):**
   - Thống kê số lượng phiếu có trạng thái `Đã trả` (`delivered`) và tổng doanh thu theo ngày (`?date=YYYY-MM-DD`, mặc định là ngày hôm nay).

## Việc còn lại (Backlog / Hướng phát triển)

- [ ] In phiếu
- [ ] Tách logic tính giá dùng chung giữa frontend và backend
