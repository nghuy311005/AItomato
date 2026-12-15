# FIRESTORE_SCHEMA.md — Thiết kế Cơ sở Dữ liệu (TomatoCare AI)

Tài liệu mô tả cấu trúc lưu trữ dữ liệu cho hệ thống **TomatoCare AI**, bao gồm:
1. Mô hình dữ liệu chuẩn hóa theo **4 Collections trên Cloud Firestore** (`users`, `plots`, `scans`, `spray_logs`) dùng cho triển khai đa thiết bị và tài liệu báo cáo (Chương 2 — Thiết kế Cơ sở dữ liệu).
2. Ánh xạ lưu trữ cục bộ hiện tại trên **Mobile App (`AsyncStorage`)** giúp ứng dụng vận hành mượt mà ngay cả khi mất kết nối mạng ngoài vườn (`local-mock` mode trong `mobile-app/src/config/firebase.ts`).

---

## 1. Sơ đồ quan hệ thực thể (ERD)

```mermaid
erDiagram
    USERS ||--o{ PLOTS : "so_huu"
    USERS ||--o{ SCANS : "thuc_hien"
    PLOTS ||--o{ SCANS : "ghi_nhan_tai"
    PLOTS ||--o{ SPRAY_LOGS : "nhat_ky_phun"
    SCANS ||--o| SPRAY_LOGS : "de_xuat_xu_ly"

    USERS {
        string id PK
        string name
        string email
        string farmName
        string location
        boolean isGuest
        timestamp createdAt
    }

    PLOTS {
        string id PK
        string userId FK
        string name
        string variety
        number areaSqm
        number plantCount
        string plantedDate
        string growthStage
        string healthStatus
    }

    SCANS {
        string id PK
        string userId FK
        string plotId FK
        string plotName
        string diseaseId
        string diseaseNameVi
        string diseaseNameEn
        number confidence
        string severity
        number affectedAreaPercent
        object boundingBox
        string imageUri
        boolean isSampleImage
        string timestamp
        string notes
    }

    SPRAY_LOGS {
        string id PK
        string plotId FK
        string diseaseId
        string diseaseName
        string medicineName
        string dosage
        number phiDays
        string sprayedAt
        string safeHarvestDate
        string note
    }
```

---

## 2. Chi tiết các Collections

### 2.1. Collection `users` — Tài khoản nhà nông

Lưu thông tin định danh người dùng, tên nông trại và khu vực canh tác (dùng làm vị trí mặc định để truy vấn cảnh báo thời tiết).

| Tên trường | Kiểu dữ liệu | Bắt buộc | Mô tả |
| :--- | :--- | :---: | :--- |
| `id` | `string` | Có | Document ID duy nhất (VD: `"user-demo-1"`, `"guest-farmer"`) |
| `name` | `string` | Có | Họ tên chủ vườn / kỹ thuật viên (VD: `"Nguyễn Văn An"`) |
| `email` | `string` | Có | Email đăng nhập (VD: `"nongdan@tomatocare.vn"`) |
| `farmName` | `string` | Có | Tên nông trại / nhà kính (VD: `"Nông trại VietGAP Đà Lạt"`) |
| `location` | `string` | Có | Khu vực canh tác phục vụ cảnh báo nấm (mặc định `"Đà Lạt, Lâm Đồng"`) |
| `isGuest` | `boolean` | Có | `true` nếu đang dùng chế độ Dùng thử (Guest Mode) |

**Ví dụ Document (`users/user-demo-1`):**

```json
{
  "id": "user-demo-1",
  "name": "Nguyễn Văn An",
  "email": "nongdan@tomatocare.vn",
  "farmName": "Nông trại VietGAP Đà Lạt",
  "location": "Đà Lạt, Lâm Đồng",
  "isGuest": false
}
```

---

### 2.2. Collection `plots` — Danh sách luống cây / nhà kính

Quản lý từng khu vực trồng cà chua cụ thể, mật độ cây, giai đoạn sinh trưởng và trạng thái sức khỏe tổng thể được suy luận tự động từ lần quét bệnh gần nhất.

| Tên trường | Kiểu dữ liệu | Bắt buộc | Mô tả |
| :--- | :--- | :---: | :--- |
| `id` | `string` | Có | Document ID của luống cây (VD: `"plot-1"`) |
| `userId` | `string` | Có (Firestore) | Tham chiếu tới `users.id` của chủ vườn |
| `name` | `string` | Có | Tên luống / nhà kính (VD: `"Nhà kính A - Cà chua Beef"`) |
| `variety` | `string` | Có | Giống cà chua đang trồng (VD: `"Cà chua Beef Hà Lan"`) |
| `areaSqm` | `number` | Có | Diện tích canh tác ($m^2$, tối thiểu `10`) |
| `plantCount` | `number` | Có | Số lượng cây trồng trên luống |
| `plantedDate` | `string` (ISO 8601) | Có | Ngày xuống giống |
| `growthStage` | `string` | Có | Giai đoạn sinh trưởng (VD: `"Đang đậu quả non"`, `"Ra hoa rộ"`) |
| `healthStatus` | `string` | Có | Trạng thái sức khỏe: `"Khỏe mạnh"` \| `"Theo dõi"` \| `"Cần xử lý"` |
| `scans` | `array<DiagnosisResult>` | Có (Local) | Danh sách kết quả quét gắn với luống (hoặc sub-collection trên Firestore) |
| `sprayLogs` | `array<SprayLogEntry>` | Có (Local) | Lịch sử phun thuốc gắn với luống (hoặc sub-collection trên Firestore) |

**Quy tắc suy luận `healthStatus` tự động (`GardenContext.tsx`):**
- Nếu kết quả quét mới có `severity == "Khỏe mạnh"` $\rightarrow$ `"Khỏe mạnh"`.
- Nếu `severity == "Nặng"` $\rightarrow$ `"Cần xử lý"`.
- Nếu `severity == "Nhẹ"` hoặc `"Trung bình"` $\rightarrow$ `"Theo dõi"`.
- Khi ghi nhận thêm nhật ký phun thuốc mới cho luống đang `"Cần xử lý"`, trạng thái tự chuyển về `"Theo dõi"`.

**Ví dụ Document (`plots/plot-1`):**

```json
{
  "id": "plot-1",
  "userId": "user-demo-1",
  "name": "Nhà kính A - Cà chua Beef",
  "variety": "Cà chua Beef Hà Lan",
  "areaSqm": 500,
  "plantCount": 1200,
  "plantedDate": "2026-10-31T12:00:00.000Z",
  "growthStage": "Đang đậu quả non",
  "healthStatus": "Theo dõi"
}
```

---

### 2.3. Collection `scans` — Lịch sử quét chẩn đoán bệnh AI

Lưu lại kết quả phân tích từ ảnh lá cà chua, độ tin cậy, tỷ lệ diện tích tổn thương, tọa độ bounding box và liên kết tới luống cây.

| Tên trường | Kiểu dữ liệu | Bắt buộc | Mô tả |
| :--- | :--- | :---: | :--- |
| `id` | `string` | Có | Document ID của lượt quét (VD: `"scan-seed-1"`, `"diag-173426..."`) |
| `userId` | `string` | Có (Firestore) | Tham chiếu tới `users.id` |
| `plotId` | `string` | Không | ID luống cây được gán (nếu người dùng chọn `"Lưu vào luống cây"`) |
| `plotName` | `string` | Không | Tên luống cây hiển thị nhanh trên UI |
| `diseaseId` | `string` | Có | Mã lớp bệnh chuẩn hóa (VD: `"Early_blight"`, `"Late_blight"`) |
| `diseaseNameVi` | `string` | Có | Tên bệnh tiếng Việt |
| `diseaseNameEn` | `string` | Có | Tên bệnh tiếng Anh |
| `confidence` | `number` | Có | Độ tin cậy dự đoán của AI (`0` – `100` %) |
| `severity` | `string` | Có | Mức độ nghiêm trọng: `"Khỏe mạnh"` \| `"Nhẹ"` \| `"Trung bình"` \| `"Nặng"` |
| `affectedAreaPercent` | `number` | Có | Tỷ lệ diện tích lá bị tổn thương (`0` – `100` %) |
| `boundingBox` | `object` | Có | Khung khoanh vùng tổn thương `{ x, y, width, height, label }` |
| `imageUri` | `string` | Có | Đường dẫn ảnh cục bộ hoặc URL Cloud Storage / `sample://...` |
| `isSampleImage` | `boolean` | Không | Đánh dấu ảnh mẫu dùng để kiểm thử / demo |
| `timestamp` | `string` (ISO 8601) | Có | Thời điểm thực hiện quét AI |
| `notes` | `string` | Không | Ghi chú thực địa của nông dân |

**Ví dụ Document (`scans/scan-seed-1`):**

```json
{
  "id": "scan-seed-1",
  "userId": "user-demo-1",
  "plotId": "plot-1",
  "plotName": "Nhà kính A - Cà chua Beef",
  "diseaseId": "Early_blight",
  "diseaseNameVi": "Bệnh Mốc sương sớm (Cháy lá sớm)",
  "diseaseNameEn": "Early Blight",
  "confidence": 96.8,
  "severity": "Trung bình",
  "affectedAreaPercent": 18.5,
  "boundingBox": {
    "x": 22,
    "y": 24,
    "width": 52,
    "height": 44,
    "label": "Early_blight (96.8%)"
  },
  "imageUri": "sample://Early_blight",
  "isSampleImage": true,
  "timestamp": "2026-12-15T06:30:00.000Z",
  "notes": "Phát hiện ở 3 cây hàng giữa, lá già sát gốc."
}
```

---

### 2.4. Collection `spray_logs` — Nhật ký phun thuốc & Đếm ngược PHI

Theo dõi lịch sử sử dụng thuốc BVTV theo chuẩn VietGAP trên từng luống và tự động tính mốc **Ngày an toàn thu hoạch (`safeHarvestDate`)** dựa trên thời gian cách ly (`phiDays`).

| Tên trường | Kiểu dữ liệu | Bắt buộc | Mô tả |
| :--- | :--- | :---: | :--- |
| `id` | `string` | Có | Document ID nhật ký phun (VD: `"spray-seed-1"`) |
| `plotId` | `string` | Có | Tham chiếu tới `plots.id` |
| `diseaseId` | `string` | Không | Mã bệnh cần xử lý (VD: `"Late_blight"`) |
| `diseaseName` | `string` | Không | Tên bệnh tiếng Việt |
| `medicineName` | `string` | Có | Tên thuốc / hoạt chất đã phun (VD: `"Ridomil Gold 68WG"`) |
| `dosage` | `string` | Có | Liều lượng pha thực tế (VD: `"Pha 25g – 30g cho bình 20 lít nước"`) |
| `phiDays` | `number` | Có | Số ngày cách ly tối thiểu theo chuẩn VietGAP (`>= 0`) |
| `sprayedAt` | `string` (ISO 8601) | Có | Thời điểm phun thuốc |
| `safeHarvestDate` | `string` (ISO 8601) | Có | Ngày sớm nhất được phép thu hoạch: `sprayedAt + phiDays` |
| `note` | `string` | Không | Ghi chú kỹ thuật phun hoặc vệ sinh đồng ruộng |

**Công thức đếm ngược ngày an toàn thu hoạch:**

$$\text{safeHarvestDate} = \text{sprayedAt} + \text{phiDays} \times 86.400.000\text{ ms}$$

$$\text{remainingPhiDays} = \max\left(0,\ \left\lceil \frac{\text{safeHarvestDate} - \text{now}}{86.400.000\text{ ms}} \right\rceil\right)$$

- Nếu `remainingPhiDays > 0`: Hiển thị banner cảnh báo cam trên màn hình Chi tiết luống (*"Còn X ngày cách ly mới được thu hoạch"*).
- Nếu `remainingPhiDays == 0`: Hiển thị banner xanh an toàn thu hoạch đạt chuẩn VietGAP.

**Ví dụ Document (`spray_logs/spray-seed-1`):**

```json
{
  "id": "spray-seed-1",
  "plotId": "plot-1",
  "diseaseId": "Early_blight",
  "diseaseName": "Bệnh Mốc sương sớm (Cháy lá sớm)",
  "medicineName": "Score 250EC (Difenoconazole)",
  "dosage": "Pha 10ml cho bình 20 lít nước",
  "phiDays": 7,
  "sprayedAt": "2026-12-13T12:00:00.000Z",
  "safeHarvestDate": "2026-12-20T12:00:00.000Z",
  "note": "Đã tỉa lá già sát gốc trước khi phun phủ đều hai mặt lá."
}
```

---

## 3. Ánh xạ lưu trữ cục bộ (`AsyncStorage`) trên Mobile App

Trong chế độ tự trị ngoại tuyến (`mobile-app/src/config/constants.ts`), toàn bộ 4 tập dữ liệu trên được lưu bền vững trên thiết bị qua 4 khóa `AsyncStorage` sau:

| Khóa `AsyncStorage` (`STORAGE_KEYS`) | Tập dữ liệu tương ứng | Quản lý bởi | Ghi chú triển khai |
| :--- | :--- | :--- | :--- |
| `@tomatocare_auth_user_v1` | `users` (Phiên đang đăng nhập) | `AuthContext` | Lưu hồ sơ `UserProfile` hiện tại hoặc `null` khi đăng xuất |
| `@tomatocare_registered_users_v1` | `users` (Danh sách tài khoản) | `AuthContext` | Kết hợp cùng tài khoản demo mặc định `nongdan@tomatocare.vn` |
| `@tomatocare_garden_plots_v1` | `plots` + nhúng `scans` & `spray_logs` | `GardenContext` | Khởi tạo sẵn 2 luống mẫu (`plot-1`, `plot-2`) giúp demo ngay lần đầu mở app |
| `@tomatocare_recent_scans_v1` | `scans` (Tối đa 20 lượt gần nhất) | `GardenContext` | Dùng hiển thị danh sách chẩn đoán gần đây trên Trang chủ (`HomeScreen`) |

---

## 4. Quy tắc bảo mật Firestore khuyến nghị (Khi triển khai Production)

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    match /plots/{plotId} {
      allow read, write: if request.auth != null
        && resource.data.userId == request.auth.uid;
      allow create: if request.auth != null
        && request.resource.data.userId == request.auth.uid;
    }
    match /scans/{scanId} {
      allow read, write: if request.auth != null
        && request.resource.data.userId == request.auth.uid;
    }
    match /spray_logs/{logId} {
      allow read, write: if request.auth != null;
    }
  }
}
```
