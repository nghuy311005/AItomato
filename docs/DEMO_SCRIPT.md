# DEMO_SCRIPT.md — Kịch bản Demo & Thuyết trình Trước Hội đồng (TomatoCare AI)

Tài liệu hướng dẫn trình diễn trực tiếp hệ thống **TomatoCare AI** trong **5–7 phút**, bao gồm thao tác chuẩn trên Mobile App & Backend Swagger/API và lời dẫn thuyết trình mạch lạc theo đúng luồng nghiệp vụ nhà vườn.

---

## 1. Checklist chuẩn bị trước khi lên trình bày (Pre-Demo)

1. **Khởi động Backend API (`backend-api/`):**
   - Mở terminal tại `backend-api/`, chạy:
     ```powershell
     .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000
     ```
   - Kiểm tra nhanh `GET http://192.168.1.4:8000/health` (hoặc `http://localhost:8000/health`) trả về `"model_loaded": true` (đảm bảo `models/tomato_best.pt` đã nạp sẵn vào RAM).
   - Mở sẵn tab trình duyệt `http://localhost:8000/docs` (Swagger UI) để sẵn sàng chứng minh API hoạt động thực tế nếu Hội đồng hỏi kỹ thuật Backend.
2. **Khởi động Mobile App (`mobile-app/`):**
   - Kiểm tra `API_BASE_URL` trong `mobile-app/src/config/constants.ts` khớp địa chỉ IPv4 LAN của máy chủ (`http://192.168.1.4:8000/api/v1`, `USE_REAL_BACKEND = true`).
   - Mở terminal thứ hai tại `mobile-app/`, chạy:
     ```powershell
     npx expo start
     ```
   - Mở Expo Go (quét QR trên điện thoại cùng Wi-Fi) hoặc Android Emulator/iOS Simulator ở màn hình **Đăng nhập (`LoginScreen`)**. Hệ thống Mobile sử dụng thanh điều hướng 5 tab hoàn chỉnh: **Trang chủ**, **Vườn cây**, **Quét AI**, **Thư viện**, **Trợ lý AI** (không còn tab Bản đồ/Heatmap).
3. **Chuẩn bị ảnh kiểm thử (nếu chụp/upload ảnh thật):**
   - Lưu sẵn 1–2 ảnh lá cà chua bị bệnh (VD: *Mốc sương muộn / Late Blight*) trong thư viện ảnh thiết bị, hoặc sử dụng ngay tính năng **Ảnh mẫu thử nghiệm** tích hợp trong `CameraScanScreen`.
4. **Thông tin tài khoản demo nhanh:**
   - Email / Mật khẩu mẫu: `nongdan@tomatocare.vn` / `123456` (có nút **"Điền nhanh tài khoản mẫu"** ngay trên `LoginScreen`).
   - Hoặc bấm **"Dùng thử ngay (Guest Mode)"** để vào thẳng không cần nhập liệu.

---

## 2. Kịch bản Demo 6 Bước (Kèm lời dẫn thuyết trình)

### Bước 1: Mở ứng dụng & Đăng nhập / Dùng thử (~45 giây)

- **Thao tác trên App:**
  1. Mở app tại `LoginScreen`.
  2. Nhấn **"Điền nhanh tài khoản mẫu: nongdan@tomatocare.vn / 123456"** $\rightarrow$ nhấn **"Đăng nhập"** *(hoặc nhấn **"Dùng thử ngay (Guest Mode)"** nếu muốn rút ngắn thời gian)*.
- **Lời dẫn thuyết trình:**
  > *"Kính thưa Hội đồng, đây là ứng dụng TomatoCare AI — trợ lý nông nghiệp thông minh dành cho người trồng cà chua theo tiêu chuẩn VietGAP. Để bà con nông dân tiếp cận dễ dàng nhất ngoài đồng ruộng, ứng dụng hỗ trợ đăng nhập tài khoản nhà vườn hoặc bấm Dùng thử ngay (Guest Mode) chỉ với một chạm."*

---

### Bước 2: Trang chủ & Cảnh báo thời tiết nấm bệnh (~45 giây)

- **Thao tác trên App:**
  1. Quan sát màn hình **Trang chủ (`HomeTab`)**: lời chào chủ vườn (`Nông trại VietGAP Đà Lạt • Đà Lạt, Lâm Đồng`), thẻ **Cảnh báo thời tiết (`WeatherAlertCard`)**, khối **Tổng quan sức khỏe vườn** và danh sách bệnh cần chú ý.
  2. Chỉ vào chỉ số **Độ ẩm 88%** và **Cảnh báo nguy cơ cao bệnh Mốc sương muộn**.
  3. Nhấn biểu tượng làm mới thời tiết (hoặc nhấn vào tên bệnh trong thẻ cảnh báo để mở nhanh `DiseaseDetailScreen` rồi quay lại).
- **Lời dẫn thuyết trình:**
  > *"Ngay tại Trang chủ, hệ thống tự động phân tích điều kiện thời tiết vùng trồng — ví dụ tại Đà Lạt, nhiệt độ 24°C và độ ẩm đạt 88% vượt ngưỡng an toàn 80%. Backend (`GET /api/v1/weather`) lập tức kích hoạt cảnh báo đỏ nguy cơ bùng phát bệnh Mốc sương muộn (*Phytophthora infestans*) và nhắc bà con mở thông gió nhà kính, không tưới phun mưa buổi chiều."*

---

### Bước 3: Quét lá bệnh bằng AI (`CameraScanScreen`) (~60 giây)

- **Thao tác trên App:**
  1. Nhấn vào nút nổi màu xanh ở giữa thanh điều hướng: tab **Quét AI (`ScanTab`)**.
  2. Chọn **Ảnh mẫu thử nghiệm** (chọn **Mẫu 1: Lá có vết úng nâu đen (Mốc sương muộn)**) *hoặc* chọn ảnh lá bệnh từ **Thư viện ảnh** / **Chụp ảnh trực tiếp**.
  3. Chờ hiệu ứng phân tích (~1 giây) chuyển tự động sang màn hình **Kết quả chẩn đoán (`ScanResultScreen`)**.
- **Lời dẫn thuyết trình:**
  > *"Tiếp theo là tính năng cốt lõi — Quét AI chẩn đoán bệnh lá. Khi nhà nông chụp hoặc chọn ảnh lá cà chua, ảnh được gửi lên Backend (`POST /api/v1/diagnose`). Mô hình YOLOv8 nhận diện chính xác 1 trong 10 trạng thái lá cà chua, kết hợp thuật toán phân đoạn màu HSV bằng OpenCV để định lượng tỷ lệ diện tích vùng bệnh và khoanh vùng tổn thương."*

---

### Bước 4: Xem kết quả chẩn đoán & Phác đồ VietGAP (`ScanResultScreen`) (~60 giây)

- **Thao tác trên App:**
  1. Trên `ScanResultScreen`, chỉ rõ 4 thông số hiển thị:
     - Khung **Bounding Box** khoanh vùng tổn thương trên ảnh lá.
     - **Độ tin cậy** (VD: `97.6%`), **Mức độ** (`Nặng` / `Trung bình`), **Vùng bệnh** (`34.5%`).
     - Thẻ **Phác đồ xử lý VietGAP**: Thuốc khuyến nghị (`Ridomil Gold 68WG`), liều pha chuẩn **Bình 20 lít** (`25g–30g/bình 20L`), kỹ thuật phun mặt dưới lá và nhãn **PHI: 14 ngày**.
  2. Nhấn **"Xem đầy đủ triệu chứng & thuốc luân phiên"** để mở `DiseaseDetailScreen`, chỉ nhanh phần **Thuốc luân phiên chống kháng** (`Revus Opti 440SC`, `Curzate M8 72WP`), rồi quay lại `ScanResultScreen`.
- **Lời dẫn thuyết trình:**
  > *"Không chỉ dừng ở việc gọi tên bệnh, hệ thống tự động tính toán mức độ nặng nhẹ theo phần trăm diện tích lá tổn thương và xuất ra phác đồ chuẩn VietGAP: đúng tên thuốc, đúng liều pha cho bình 20 lít quen thuộc với nông dân, gợi ý thuốc luân phiên chống kháng thuốc, và đặc biệt nhấn mạnh thời gian cách ly (PHI) 14 ngày để đảm bảo nông sản sạch."*

---

### Bước 5: Lưu vào luống cây & Ghi nhật ký phun thuốc đếm ngược PHI (~75 giây)

- **Thao tác trên App:**
  1. Trên `ScanResultScreen`, nhấn nút **"Lưu vào luống cây"** $\rightarrow$ chọn **"Nhà kính A - Cà chua Beef"** (`plot-1`).
  2. Nhấn vào banner xác nhận **"Đã lưu vào: Nhà kính A - Cà chua Beef"** (hoặc sang tab **Vườn cây (`GardenTab`)** $\rightarrow$ chọn luống vừa lưu) để mở **`PlotDetailScreen`**.
  3. Chuyển qua lại giữa tab **Lịch sử quét** (thấy ca bệnh vừa lưu và trạng thái sức khỏe luống tự cập nhật) và tab **Nhật ký phun thuốc**.
  4. Nhấn nút ghi nhật ký phun thuốc mới $\rightarrow$ chọn bệnh **Mốc sương muộn** (form tự điền sẵn `Ridomil Gold 68WG`, liều `25g–30g/bình 20L`, `PHI = 14 ngày`) $\rightarrow$ nhấn **Lưu**.
  5. Chỉ vào **Banner đếm ngược PHI** ở đầu màn hình hiển thị số ngày còn lại đến **Ngày an toàn thu hoạch**.
- **Lời dẫn thuyết trình:**
  > *"Kết quả chẩn đoán được lưu trực tiếp vào từng luống cây trong mục Vườn cây để theo dõi tiến triển bệnh. Khi nhà nông tiến hành phun thuốc theo phác đồ, ứng dụng lưu Nhật ký phun thuốc và tự động đếm ngược thời gian cách ly PHI — giúp chủ vườn biết chính xác ngày nào quả đủ điều kiện thu hoạch an toàn theo chuẩn VietGAP."*

---

### Bước 6: Hỏi đáp Trợ lý Kỹ sư Nông học AI (`ChatbotScreen`) (~60 giây)

- **Thao tác trên App:**
  1. Chuyển sang tab **Trợ lý AI (`AssistantTab`)**.
  2. Nhấn vào câu hỏi gợi ý nhanh: *"Độ ẩm 88% ở Đà Lạt cần phòng bệnh gì?"* hoặc nhập câu hỏi mới: *"Phân biệt Cháy lá sớm và Đốm lá Septoria?"* / *"Cách pha thuốc trừ Nhện đỏ bình 20 lít?"*.
  3. Cho Hội đồng xem câu trả lời có cấu trúc rõ ràng (triệu chứng, liều bình 20L, PHI) và các nút gợi ý hỏi tiếp.
- **Lời dẫn thuyết trình:**
  > *"Cuối cùng là Trợ lý Kỹ sư Nông học AI (`POST /api/v1/chat`). Bà con có thể hỏi tự nhiên bằng tiếng Việt về triệu chứng, cách phân biệt bệnh dễ nhầm lẫn hay cách pha thuốc bình 20 lít. Hệ thống tích hợp Gemini với System Prompt chuyên ngành cà chua VietGAP, đồng thời có bộ quy tắc nội bộ dự phòng giúp trợ lý luôn phản hồi chính xác ngay cả khi mất kết nối API."*

---

## 3. Câu hỏi thường gặp của Hội đồng & Gợi ý trả lời nhanh

| Câu hỏi dự kiến từ Hội đồng | Hướng trả lời trọng tâm |
| :--- | :--- |
| **1. Vì sao chọn YOLOv8 và OpenCV HSV mà không chỉ phân loại đơn thuần?** | YOLOv8 classification (`imgsz=224`) cho tốc độ suy luận rất nhanh trên CPU/server nhẹ, còn OpenCV HSV tách nền lá và đếm tỷ lệ pixel tổn thương giúp định lượng mức độ (`Nhẹ / Trung bình / Nặng`) thay vì chỉ trả về tên bệnh. |
| **2. Nếu mất Internet hoặc hết quota Gemini / OpenWeatherMap thì sao?** | Backend được thiết kế theo cơ chế **Graceful Fallback**: Weather tự chuyển sang ngưỡng Đà Lạt (`24°C, 88%`), Chatbot tự chuyển sang Rule-based Engine VietGAP nội bộ (`diseases_vietgap.json`), còn Mobile App lưu toàn bộ luống cây & nhật ký cục bộ qua `AsyncStorage`. |
| **3. Cơ sở dữ liệu VietGAP lấy từ đâu và kiểm soát rủi ro sai thuốc thế nào?** | Hệ thống chỉ khuyến nghị cố định trong danh mục 10 lớp bệnh và các hoạt chất VietGAP đã chuẩn hóa sẵn trong `diseases_vietgap.json`, không để LLM tự bịa tên thuốc hay liều lượng, luôn kèm thuốc luân phiên và số ngày PHI bắt buộc. |
| **4. Khi mở rộng cho nhiều hộ nông dân dùng chung thì triển khai thế nào?** | Cấu trúc dữ liệu đã chuẩn hóa theo 4 Collection (`users`, `plots`, `scans`, `spray_logs` trong `FIRESTORE_SCHEMA.md`), sẵn sàng chuyển từ `AsyncStorage` sang Cloud Firestore + Firebase Auth, đồng thời Backend đã đóng gói sẵn `Dockerfile` để deploy lên Render/Railway/Cloud Run. |
