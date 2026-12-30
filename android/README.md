# Talk & Translate-AI cho Android

Ứng dụng cài riêng, dựng từ bản web tiếng Anh (`en/index.html`) cộng phần chỉ có trên Android. Hai trang web đang chạy không bị thay đổi.

- `web/`: phần thêm vào trang. `camera.*` là dịch qua camera, `look.css` là diện mạo, `apps.js` là cách mở ứng dụng khác, `shim.js` nối trang với máy.
- `build_web.py`: ghép `en/index.html` với `web/`. Nếu bản web đổi làm một chỗ thay không còn khớp, lệnh dừng và nói rõ chỗ nào.
- `app/`: vỏ Android (Java, không dùng thư viện ngoài). `MainActivity` chứa trang và các quyền; `ListenService` giữ micro khi khóa máy.
- `test/`: `mkvid.py` tạo camera giả, `web.cjs` thử phần web trong Chromium. `device.cjs` thử bản debug trên máy thật qua adb (micro, camera, khóa máy); chưa chạy được trọn bộ, vì máy giả lập không có tăng tốc phần cứng làm hỏng WebView kể cả với trang trống.

Dựng: cần JDK 17 trở lên, Python 3, Gradle 8.13+ và Android SDK 36.

    cd android && TT_KEYSTORE=<tệp khóa ký> TT_KEYPASS=<mật khẩu> gradle :app:assembleRelease

Khóa ký không nằm trong kho này. Mọi bản phải ký bằng cùng một khóa thì máy mới cho cài đè. Mỗi bản mới tăng `versionCode`.

Ảnh chụp được gửi tới Google (Gemini) bằng khóa của người dùng. Chế độ Live chỉ gửi khi máy đứng yên và tự tắt sau 60 ảnh.
