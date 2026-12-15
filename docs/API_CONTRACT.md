# API_CONTRACT.md — Hợp đồng Giao tiếp API (TomatoCare AI)

Tài liệu này quy định chuẩn giao tiếp HTTP/JSON giữa **Mobile App (`mobile-app/`)** và **Backend Server (`backend-api/`)**, giúp các thành viên phát triển song song mà không sai lệch tên trường (field name), kiểu dữ liệu hoặc mã trạng thái HTTP.

---

## 1. Thông tin chung

| Thuộc tính | Giá trị |
| :--- | :--- |
| **Base URL (LAN / Expo)** | `http://192.168.1.4:8000/api/v1` (cấu hình tại `mobile-app/src/config/constants.ts`, thay IP khi đổi mạng Wi-Fi) |
| **Chế độ kết nối Mobile** | `USE_REAL_BACKEND = true`, timeout `10000 ms` (`10s`), tự động fallback sang dữ liệu VietGAP nội bộ nếu mất kết nối |
| **API Prefix** | `/api/v1` |
| **Định dạng dữ liệu** | `application/json; charset=utf-8` (trừ endpoint upload ảnh dùng `multipart/form-data`) |
| **CORS** | Cho phép tất cả origin (`allow_origins=["*"]`) phục vụ phát triển & demo |
| **Tài liệu Swagger UI** | `GET /docs` (OpenAPI 3.x tự động sinh bởi FastAPI) |

---

## 2. Danh sách Endpoints

| STT | Method | Đường dẫn | Mô tả |
| :---: | :--- | :--- | :--- |
| 1 | `GET` | `/health` | Kiểm tra trạng thái server và trạng thái nạp model YOLOv8 |
| 2 | `POST` | `/api/v1/diagnose` | Chẩn đoán bệnh lá cà chua từ ảnh chụp/upload + tính tỷ lệ vùng bệnh + phác đồ VietGAP |
| 3 | `GET` | `/api/v1/weather` | Lấy dữ liệu thời tiết & cảnh báo nguy cơ bùng phát nấm bệnh theo độ ẩm |
| 4 | `POST` | `/api/v1/chat` | Hỏi đáp Trợ lý Kỹ sư Nông học AI chuẩn VietGAP (Gemini + Fallback nội bộ) |

---

## 3. Chi tiết từng Endpoint

### 3.1. Kiểm tra sức khỏe hệ thống — `GET /health`

- **Mục đích:** Kiểm tra FastAPI đã khởi động và pre-load `models/tomato_best.pt` thành công chưa.
- **Request:** Không có tham số.
- **Response `200 OK`:**

```json
{
  "status": "ok",
  "service": "TomatoCare AI Backend",
  "version": "1.0.0",
  "model_loaded": true
}
```

---

### 3.2. Chẩn đoán bệnh lá cà chua — `POST /api/v1/diagnose`

- **Mục đích:** Nhận ảnh lá cà chua, chạy phân loại 10 lớp bằng **YOLOv8 (`imgsz=224`)**, phân vùng vết bệnh bằng **OpenCV HSV** để tính `% diện tích nhiễm bệnh` + bounding box chuẩn hóa, và đối chiếu **Cơ sở tri thức VietGAP** (`app/data/diseases_vietgap.json`).

#### Request (`multipart/form-data`)

| Trường | Kiểu | Bắt buộc | Mô tả |
| :--- | :--- | :---: | :--- |
| `file` | `UploadFile` (Binary) | Có | Ảnh lá cà chua định dạng `image/jpeg`, `image/png`, hoặc `image/webp` (tối đa `15MB`). |

#### Ví dụ cURL

```bash
curl -X POST "http://localhost:8000/api/v1/diagnose" \
  -F "file=@leaf_late_blight.jpg;type=image/jpeg"
```

#### Response `200 OK` (`DiagnosisResponse`)

| Trường | Kiểu | Ràng buộc / Giá trị hợp lệ | Mô tả |
| :--- | :--- | :--- | :--- |
| `disease_id` | `string` | 1 trong 10 mã lớp chuẩn (xem Mục 4) | Mã định danh bệnh chuẩn hóa |
| `name_vi` | `string` | — | Tên bệnh tiếng Việt |
| `name_en` | `string` | — | Tên bệnh tiếng Anh |
| `confidence` | `float` | `0.0` – `100.0` | Độ tin cậy dự đoán của mô hình YOLOv8 (%) |
| `severity_pct` | `float` | `0.0` – `100.0` | Tỷ lệ diện tích vết bệnh trên phiến lá (`0.0` nếu `Tomato_healthy`) |
| `severity_level` | `string` | `"Khỏe mạnh"` \| `"Nhẹ"` \| `"Trung bình"` \| `"Nặng"` | Phân tầng mức độ bệnh (`0%`, `< 20%`, `20%–50%`, `> 50%`) |
| `bbox` | `float[4]` | `[x_min, y_min, x_max, y_max]` trong `[0.0, 1.0]` | Tọa độ vùng tổn thương chuẩn hóa |
| `inference_time_ms` | `float` | `>= 0.0` | Thời gian suy luận của YOLOv8 (ms) |
| `vietgap_protocol` | `object` | `VietGAPProtocol` | Phác đồ xử lý VietGAP tương ứng |

**Cấu trúc `vietgap_protocol` (`VietGAPProtocol`):**

| Trường | Kiểu | Mô tả |
| :--- | :--- | :--- |
| `primary_medicine` | `string` | Thuốc BVTV / chế phẩm ưu tiên theo danh mục VietGAP |
| `dosage_20l` | `string` | Liều lượng pha chuẩn cho **bình 20 lít nước** |
| `rotation_medicine` | `string` | Thuốc luân phiên khác nhóm hoạt chất chống kháng thuốc |
| `phi_days` | `integer` | Thời gian cách ly an toàn trước thu hoạch (`>= 0` ngày) |
| `prevention_vi` | `string` | Biện pháp phòng ngừa canh tác tiếng Việt |

#### Ví dụ Response `200 OK`

```json
{
  "disease_id": "Late_blight",
  "name_vi": "Bệnh Mốc sương muộn (Cháy lá muộn)",
  "name_en": "Late Blight",
  "confidence": 97.6,
  "severity_pct": 34.5,
  "severity_level": "Trung bình",
  "bbox": [0.18, 0.22, 0.76, 0.70],
  "inference_time_ms": 42.15,
  "vietgap_protocol": {
    "primary_medicine": "Ridomil Gold 68WG (Metalaxyl-M + Mancozeb)",
    "dosage_20l": "Pha 25g–30g cho bình 20 lít nước (phun sương mịn phủ đều hai mặt lá, tập trung kỹ mặt dưới lá).",
    "rotation_medicine": "Revus Opti 440SC (Mandipropamid + Chlorothalonil - 30ml/bình 20L) hoặc Curzate M8 72WP (Cymoxanil + Mancozeb - 40g/bình 20L)",
    "phi_days": 14,
    "prevention_vi": "Tỉa lá chân tạo thông thoáng cho luống trồng, lên luống cao thoát nước tốt; mở cửa thông gió nhà kính hạ độ ẩm dưới 80% và tuyệt đối không tưới phun mưa buổi chiều tối."
  }
}
```

#### Mã lỗi thường gặp

| HTTP Status | Nguyên nhân | Ví dụ `detail` |
| :---: | :--- | :--- |
| `400 Bad Request` | Sai MIME type, file rỗng hoặc ảnh lỗi không giải mã được | `"Định dạng tệp không được hỗ trợ ('text/plain'). Vui lòng tải lên ảnh JPEG, PNG hoặc WebP."` |
| `413 Payload Too Large` | Ảnh vượt quá `15MB` | `"Kích thước ảnh vượt quá giới hạn tối đa 15MB."` |
| `500 Internal Server Error` | Lỗi nạp trọng số model hoặc ánh xạ lớp | `"Lỗi xử lý mô hình chẩn đoán AI: ..."` |

---

### 3.3. Cảnh báo thời tiết & Nguy cơ nấm bệnh — `GET /api/v1/weather`

- **Mục đích:** Lấy dữ liệu nhiệt độ, độ ẩm theo thành phố từ OpenWeatherMap (nếu cấu hình `OPENWEATHER_API_KEY`) hoặc tự động chuyển sang dữ liệu dự phòng vùng cao nguyên **Đà Lạt (`24.0°C`, `88%` độ ẩm)** để kích hoạt cảnh báo đỏ VietGAP khi độ ẩm vượt ngưỡng `85%`.

#### Query Parameters

| Tham số | Kiểu | Mặc định | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `city` | `string` | `"Da Lat"` | `1` – `100` ký tự | Tên khu vực / thành phố cần tra cứu |

#### Response `200 OK` (`WeatherAlertResponse`)

| Trường | Kiểu | Mô tả |
| :--- | :--- | :--- |
| `location` | `string` | Tên địa phương hiển thị |
| `temperature_c` | `float` | Nhiệt độ không khí (°C) |
| `humidity_pct` | `float` | Độ ẩm tương đối (`0.0` – `100.0` %) |
| `risk_level` | `string` | Mức nguy cơ nấm bệnh: `"Cao"` (`> 85%`), `"Trung bình"` (`70%–85%`), `"Thấp"` (`< 70%`) |
| `alert_message_vi` | `string` | Thông điệp cảnh báo & khuyến cáo hành động VietGAP bằng tiếng Việt |

#### Ví dụ Response `200 OK` (Fallback Đà Lạt / Độ ẩm > 85%)

```json
{
  "location": "Đà Lạt, Lâm Đồng",
  "temperature_c": 24.0,
  "humidity_pct": 88.0,
  "risk_level": "Cao",
  "alert_message_vi": "🔴 CẢNH BÁO ĐỎ VIETGAP: Độ ẩm tại Đà Lạt, Lâm Đồng đạt 88% (vượt ngưỡng 85%) ở nhiệt độ 24.0°C — điều kiện cực kỳ thuận lợi cho nấm Mốc sương muộn (Phytophthora infestans) và Mốc lá bùng phát. Nhà vườn cần mở thông gió nhà kính ngay, tỉa thoáng lá chân, ngừng tưới phun mưa sau 15h và kiểm tra mặt dưới lá vào sáng sớm."
}
```

---

### 3.4. Trợ lý Kỹ sư Nông học VietGAP — `POST /api/v1/chat`

- **Mục đích:** Giải đáp thắc mắc của nhà nông về triệu chứng bệnh, liều pha bình 20 lít, thuốc luân phiên và thời gian cách ly (PHI). Sử dụng **Google Gemini** khi có `GEMINI_API_KEY`, tự động fallback sang **Rule-based Engine VietGAP** nội bộ khi chạy offline hoặc hết quota để endpoint luôn hoạt động ổn định 100%.

#### Request Body (`ChatRequest` — `application/json`)

| Trường | Kiểu | Bắt buộc | Ràng buộc | Mô tả |
| :--- | :--- | :---: | :--- | :--- |
| `message` | `string` | Có | `1` – `2000` ký tự (không chỉ khoảng trắng) | Câu hỏi của nông dân (tiếng Việt hoặc tiếng Anh) |

```json
{
  "message": "Cách trị bệnh Mốc sương muộn chuẩn VietGAP?"
}
```

#### Response `200 OK` (`ChatResponse`)

| Trường | Kiểu | Giá trị | Mô tả |
| :--- | :--- | :--- | :--- |
| `reply` | `string` | Markdown / Plain text | Nội dung tư vấn chi tiết từ Kỹ sư Nông học AI |
| `source` | `string` | `"gemini"` \| `"vietgap_rule_engine"` | Nguồn xử lý câu trả lời |

```json
{
  "reply": "📋 **Phác đồ VietGAP: Bệnh Mốc sương muộn (Cháy lá muộn)** (Late Blight)\n• **Nhóm tác nhân:** Nấm bệnh\n• **Thuốc ưu tiên:** Ridomil Gold 68WG (Metalaxyl-M + Mancozeb)\n• **Liều lượng bình 20 lít:** Pha 25g–30g cho bình 20 lít nước...\n• **Thời gian cách ly (PHI):** 14 ngày trước khi thu hoạch.",
  "source": "vietgap_rule_engine"
}
```

---

## 4. Bảng ánh xạ 10 lớp bệnh chuẩn giữa AI, Backend và Mobile App

> **Lưu ý tích hợp (`Spider_mites`):** Trọng số YOLOv8 (`tomato_best.pt`) và Backend chuẩn hóa tên lớp số 6 là `Spider_mites_Two-spotted_spider_mite`. Trên Mobile App (`mobile-app/src/api/client.ts`), hàm `normalizeDiseaseId()` tự động ánh xạ `Spider_mites_Two-spotted_spider_mite` $\rightarrow$ `Spider_mites` để khớp thư viện hiển thị giao diện.

| STT | `disease_id` (Backend / YOLOv8) | Tên tiếng Việt | Phân nhóm | Thuốc ưu tiên (Bình 20L) | PHI (Ngày) |
| :---: | :--- | :--- | :--- | :--- | :---: |
| 0 | `Tomato_healthy` | Lá cà chua khỏe mạnh | Khỏe mạnh | Không phun thuốc BVTV (Canxi-Bo) | `0` |
| 1 | `Bacterial_spot` | Bệnh Đốm vi khuẩn | Vi khuẩn | Kasumin 2SL (`30ml`) | `5` |
| 2 | `Early_blight` | Bệnh Mốc sương sớm (Cháy lá sớm) | Nấm bệnh | Score 250EC (`10ml`) | `7` |
| 3 | `Late_blight` | Bệnh Mốc sương muộn (Cháy lá muộn) | Nấm bệnh | Ridomil Gold 68WG (`25g–30g`) | `14` |
| 4 | `Leaf_Mold` | Bệnh Mốc lá nhà kính | Nấm bệnh | Daconil 75WP (`25g`) | `7` |
| 5 | `Septoria_leaf_spot` | Bệnh Đốm lá Septoria | Nấm bệnh | Manzate 200 80WP (`40g`) | `7` |
| 6 | `Spider_mites_Two-spotted_spider_mite` | Nhện đỏ hai chấm | Côn trùng | Ortus 5SC (`15ml–20ml`) | `5` |
| 7 | `Tomato_mosaic_virus` | Bệnh Virus khảm lá cà chua | Virus | Exin 4.5HP / Chitosan (`20ml`) | `1` |
| 8 | `Target_Spot` | Bệnh Đốm vòng (Target Spot) | Nấm bệnh | Amistar 250SC (`12ml–15ml`) | `7` |
| 9 | `Tomato_Yellow_Leaf_Curl_Virus` | Bệnh Xoăn vàng lá cà chua (TYLCV) | Virus | Oshin 20WP (`10g`) diệt bọ phấn trắng | `5` |
