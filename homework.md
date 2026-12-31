# Bài tập về nhà Session 14: Nhận lại phần mềm của người khác

Được dùng AI (Antigravity). Không cần tự gõ code. Thời gian khoảng 3 giờ.

## Tình huống

Tiệm **Giặt Là Cô Ba** đang dùng một web nhỏ để ghi phiếu giặt. Người viết (anh Tuấn) đã nghỉ, chỉ để lại repo. Bạn là người nhận. Tiệm có một **phiếu báo lỗi** và một **yêu cầu đổi**, và muốn có tài liệu để người sau không phải mò lại từ đầu.

## Đầu vào

| Tệp | Nội dung |
|---|---|
| `laundry-shop.zip` | Repo của tiệm (React, Node, SQLite), có sẵn lịch sử git |
| `bug-ticket.md` | Phiếu báo lỗi của nhân viên |
| `change-request.md` | Yêu cầu đổi của chủ tiệm |
| `prompts.txt` | Câu giao việc gợi ý |
| `templates/` | Mẫu tài liệu bàn giao và nhật ký giao việc |

Cần Node.js 22.13 trở lên. Giải nén, chép `bug-ticket.md`, `change-request.md` và thư mục `templates/` vào `laundry-shop/docs/`, rồi mở thư mục `laundry-shop` bằng Antigravity.

    npm install
    npm run build
    npm start

## Việc cần làm

1. **Hiểu trước, chưa sửa.** Nhờ agent giải thích app và vẽ sơ đồ (giao diện, máy chủ, cơ sở dữ liệu, vòng đời của một phiếu giặt) bằng Mermaid. Tự chạy app, đối chiếu **ít nhất ba điều** agent nói với những gì bạn thấy trên màn hình hoặc trong tệp.
2. **Soát README.** README đã cũ. Tìm các chỗ sai so với app đang chạy, ghi vào tài liệu bàn giao.
3. **Xử lý phiếu lỗi.** Tự tái hiện trên web trước (chụp màn hình). Nhờ agent viết test tái hiện, chạy thấy **trượt**, rồi mới cho sửa. Commit riêng.
4. **Làm yêu cầu đổi.** Giao agent lập kế hoạch, bạn duyệt rồi mới cho làm. Trước khi chạy bản mới trên dữ liệu cũ, **chép `shop.db` ra một bản dự phòng**. Commit riêng.
5. **Review.** Mở hội thoại mới, nhờ agent review hai thay đổi, chỉ báo cáo, chưa sửa. Bạn quyết định điểm nào sửa, điểm nào ghi vào mục rủi ro.
6. **Bàn giao.** Hoàn thành `docs/handover.md` và `docs/delegation-log.md`. Cập nhật README cho đúng.

## Lưu ý

- Chỉ sửa đúng việc được giao. Thấy code xấu thì ghi vào mục "Nợ kỹ thuật", đừng nhờ agent viết lại cả app.
- Giữ nguyên các đường dẫn API và tên trường đang có, biến môi trường `PORT`, `DB_PATH` và lệnh `npm start`. Giảng viên chấm tự động qua những thứ này.
- Tên tệp, hàm, biến mới viết bằng tiếng Anh có nghĩa.

## Nộp

- Link repo của bạn (giữ lịch sử commit gốc), hoặc tệp zip của thư mục repo **không có** `node_modules`, `dist`, tệp `.db`.
- Trong repo: `docs/handover.md`, `docs/delegation-log.md`, ảnh chụp trong `docs/evidence/`.

## Chấm (100)

| Tiêu chí | Điểm |
|---|---|
| Sản phẩm: việc cũ vẫn đúng (10), hết lỗi trong phiếu (15), yêu cầu đổi đúng (15), dữ liệu cũ còn nguyên (5), giao diện đúng (5) | 50 |
| Giao việc cho AI: nhật ký ghi lời giao, kết quả, chỗ bạn không chấp nhận; commit tách theo việc | 25 |
| Bằng chứng và giải thích: tài liệu bàn giao, sơ đồ đã đối chiếu, ảnh tái hiện lỗi, test đỏ rồi xanh, nguyên nhân lỗi nói bằng lời của bạn | 25 |
