# Biên bản sao lưu cơ sở dữ liệu (Database Backup)

Thực hiện sao lưu `shop.db` trước khi chạy phiên bản Change Request (`Giặt gấp`) trên dữ liệu hiện có.

## 1. Thông tin chung

| Mục | Chi tiết |
|---|---|
| **Cấu hình nguồn DB** | `process.env.DB_PATH || join(root, 'shop.db')` (`server.js`) |
| **Đường dẫn database gốc** | `d:\BTVN\ADV\SS14\homework-session-14\laundry-shop\laundry-shop\shop.db` |
| **Đường dẫn bản backup** | `d:\BTVN\ADV\SS14\homework-session-14\laundry-shop\laundry-shop\backups\shop-before-express-20261231.db` *(được `.gitignore` bỏ qua qua pattern `*.db`, không commit vào Git)* |
| **Thời điểm backup** | `2026-12-31 13:14` (`+07:00`) |
| **Chế độ journal SQLite nguồn** | `journal_mode = 'delete'` (không ở chế độ WAL) |

## 2. Phương pháp backup

1. Kiểm tra trạng thái journal mode của `shop.db` bằng `PRAGMA journal_mode` qua `node:sqlite` (`DatabaseSync`).
2. Thực hiện sao lưu nhất quán ở cấp SQLite bằng lệnh:
   ```sql
   VACUUM INTO 'backups/shop-before-express-20261231.db'
   ```
   *(Lệnh `VACUUM INTO` tạo ra bản snapshot độc lập, nhất quán giao dịch kể cả khi database đang dùng WAL hoặc có thay đổi trước đó, và không ghi đè file gốc.)*

## 3. Cách xác minh backup

Mở trực tiếp file backup bằng `DatabaseSync` và kiểm tra:
1. `PRAGMA integrity_check` → kết quả: `ok`.
2. Đếm và đọc toàn bộ các bản ghi trong bảng `orders` → khớp 100% với 5 bản ghi đang có trong `shop.db` trước khi nâng cấp:
   - `#1 Anh Dũng` (`wash`, `3 kg`, `45000`, `delivered`)
   - `#2 Chị Mai` (`wash_iron`, `2 kg`, `60000`, `delivered`)
   - `#3 Bác Tâm` (`wash_dry`, `7 kg`, `126000`, `washing`)
   - `#4 Chị Hạnh` (`wash_dry`, `5 kg`, `100000`, `washing`)
   - `#5 Thanh` (`wash_dry`, `5 kg`, `90000`, `received`)
3. Dung lượng file backup xác nhận: `12288` bytes.

## 4. Kết quả

- **Thành công:** Bản sao lưu `backups/shop-before-express-20261231.db` toàn vẹn, đọc được đầy đủ 5 phiếu hiện có; `shop.db` gốc không bị ghi đè hay mất dữ liệu.
- **Hướng khôi phục nếu cần quay lại bản trước:** Dừng server, chép đè `backups/shop-before-express-20261231.db` về `shop.db` và checkout commit trước Change Request (`857ad1d`).
