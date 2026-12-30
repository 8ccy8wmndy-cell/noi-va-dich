# Talk & Translate-AI cho iPhone

Vỏ Swift quanh cùng trang với bản Android (`android/web/` ghép bằng `android/build_web.py . ios/www ios`). Hai trang web đang chạy không bị thay đổi.

- `App/App.swift`: trang, quyền micro và camera, mở ứng dụng khác, đọc to, chia sẻ, lưu tệp.
- `App/Sight.swift`: đọc chữ và dịch ngay trên máy bằng Google ML Kit, giống bản Android. Không dùng bộ đọc chữ của Apple vì có báo cáo nó kém đi trên iOS 27.
- `App/Ear.swift`: nghe liên tục. Vỏ tự thu tiếng, nối với Google và phát bản dịch, vì iOS ngừng trang khi khóa máy.
- `App/Probe.swift`, `test/`: thử trên iPhone giả lập; không có trong bản phát hành.

Dựng bằng GitHub Actions (`.github/workflows/ios.yml`) vì cần máy Mac. Mỗi lần đẩy lên nhánh `claude/…` sẽ dựng `TalkTranslate.ipa` chưa ký; tệp nằm trong mục Artifacts của lần chạy. Người dùng ký bằng Apple ID của mình khi cài (iloader, Sideloadly…). Apple ID miễn phí phải ký lại sau 7 ngày.

Máy cần iOS 16.4 trở lên.
