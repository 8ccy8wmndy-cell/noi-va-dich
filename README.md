# Nói và Dịch Anh-Việt

Trang web để phiên dịch Anh-Việt, nghe dịch liên tục và trò chuyện với AI bằng giọng nói. Làm cho iPhone (Safari).

- Cần khóa Gemini API của riêng bạn, tạo tại https://aistudio.google.com/apikey. Khóa không nằm trong kho này và chỉ được gửi tới Google.
- Lời nói được gửi tới Google để dịch. Với khóa miễn phí, Google có thể dùng nội dung để cải thiện sản phẩm.
- Khi trò chuyện cần tra cứu, câu cần tra được gửi tới Tavily (hoặc Google nếu chọn trong Cài đặt). Có thể tắt.
- Trong Trò chuyện, AI vẽ được hình học phẳng. AI chỉ nêu cách dựng, còn vị trí các điểm và số đo do trang tự tính trên máy.
- Trong Trò chuyện, AI soạn sẵn tin nhắn, cuộc gọi, email, chỉ đường hoặc nút mở ứng dụng khác trên iPhone. Người dùng tự nhấn nút. Sổ liên lạc chỉ lưu trên máy, không gửi đi. Nếu mô hình giọng nói quên gọi công cụ, trang tự tạo thẻ hoặc hỏi lại một mô hình chữ của Google.
- Trong Trò chuyện, có thể giao việc cho Claude Code trên máy tính của chính mình. iPhone nối tới cầu nối trên máy tính qua mạng riêng Tailscale. Mã nối chỉ lưu trên điện thoại. Kết quả của Claude được gửi tới Google để đọc thành tiếng khi đang trò chuyện.
- Trang tĩnh, không cần bước dựng. `index.html` là toàn bộ phần mềm, `cap.js` xử lý âm thanh từ micro.
- Phông Be Vietnam Pro dùng theo giấy phép SIL Open Font License 1.1 (`OFL.txt`).
