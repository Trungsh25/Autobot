# Zalo Bot + Gemini AI (MERN Stack)

Dự án xây dựng trợ lý AI trên **Zalo Bot Platform** (`https://bot.zaloplatforms.com/docs/`) kết hợp **Google Gemini API** (`@google/genai`), lưu cấu hình và lịch sử hội thoại trên **MongoDB**, kèm giao diện quản trị **React + Vite**.

---

## Mục lục

1. [Tính năng chính](#1-tính-năng-chính)
2. [Kiến trúc & Luồng hoạt động](#2-kiến-trúc--luồng-hoạt-động)
3. [Cấu trúc thư mục](#3-cấu-trúc-thư-mục)
4. [Chuẩn bị trước khi cài đặt](#4-chuẩn-bị-trước-khi-cài-đặt)
5. [Cài đặt & Chạy ở Local](#5-cài-đặt--chạy-ở-local)
6. [Kết nối Zalo Webhook khi dev Local](#6-kết-nối-zalo-webhook-khi-dev-local)
7. [Hướng dẫn sử dụng Dashboard & Bot](#7-hướng-dẫn-sử-dụng-dashboard--bot)
8. [Deploy Production (Render + Cloudflare Pages + MongoDB Atlas)](#8-deploy-production-render--cloudflare-pages--mongodb-atlas)
9. [Kiểm thử (Unit Tests)](#9-kiểm-thử-unit-tests)
10. [Xử lý lỗi thường gặp](#10-xử-lý-lỗi-thường-gặp)

---

## 1. Tính năng chính

- **Trả lời tự động trên Zalo** (chat 1-1 và chat nhóm).
- **Quản lý cấu hình động qua Web UI**: bật/tắt bot, đổi model Gemini, chỉnh `System Instruction`, `Temperature`, số lượng tin nhắn ngữ cảnh (`maxHistoryMessages`), và prefix kích hoạt trong nhóm (`groupTriggerPrefix`).
- **Giữ ngữ cảnh hội thoại theo từng `chatId`** trên MongoDB; hỗ trợ lệnh `/reset` hoặc `/clear` ngay trong khung chat Zalo để xóa lịch sử của cuộc trò chuyện đó.
- **Test Bot trực tiếp (Simulator)** trên Dashboard mà chưa cần kết nối Zalo.
- **Đăng ký / Kiểm tra / Xóa Webhook Zalo** trực tiếp từ giao diện quản trị.
- **Độ tin cậy & Bảo mật**:
  - Trả HTTP `200 OK` ngay khi nhận webhook để Zalo không timeout/retry.
  - Chống trùng lặp tin nhắn bằng unique index `zaloMessageId` (lưu tin `user` trước khi gọi Gemini) và xử lý tuần tự theo từng `chatId`.
  - Tự chia nhỏ tin nhắn dài (> 1900 ký tự) theo dòng/khoảng trắng để không vượt giới hạn Zalo API.
  - Timeout `10s` cho Zalo API và tự retry khi gặp lỗi `429`/`5xx`/mạng.
  - Xác thực Webhook bằng `X-Bot-Api-Secret-Token` và bảo vệ toàn bộ Admin API bằng `Authorization: Bearer <ADMIN_API_KEY>`.
  - Rate limit cho `/api/webhook/zalo` (120 req/phút) và `/api/test-chat` (20 req/phút).

---

## 2. Kiến trúc & Luồng hoạt động

```text
Người dùng Zalo
   │  (gửi tin nhắn)
   ▼
Zalo Bot Platform ──POST /api/webhook/zalo──▶ Express Server (Render / Node.js)
   ▲                                               │
   │                                               ├── 1. Kiểm tra Secret Token & trả 200 OK ngay
   │                                               ├── 2. Kiểm tra bật/tắt & prefix trong Group
   │                                               ├── 3. Lưu tin user vào MongoDB (chặn trùng)
   │                                               ├── 4. Đọc lịch sử + gọi Gemini API (retry)
   │                                               └── 5. Lưu phản hồi + tokenUsage vào MongoDB
   └────── POST sendMessage (tự cắt <= 1900 ký tự) ┘

Admin Dashboard (React + Vite / Cloudflare Pages)
   └── Gọi /api/config, /api/test-chat, /api/chats, /api/webhook/* (Bearer ADMIN_API_KEY)
```

---

## 3. Cấu trúc thư mục

```text
Autobot/
├── package.json                  # Script chạy chung server + client (concurrently)
├── server/
│   ├── .env.example              # Mẫu biến môi trường Backend
│   ├── package.json
│   ├── src/
│   │   ├── app.js                # Express app, CORS, static production serving
│   │   ├── server.js             # Kết nối MongoDB & khởi động HTTP server
│   │   ├── config/db.js          # Mongoose connect helper
│   │   ├── models/
│   │   │   ├── BotConfig.js      # Cấu hình bot (singleton key: 'default')
│   │   │   └── MessageLog.js     # Lịch sử chat, zaloMessageId, tokenUsage
│   │   ├── middleware/
│   │   │   ├── auth.js           # safeCompare & requireAdminAuth (Bearer token)
│   │   │   └── rateLimit.js      # Rate limiter theo IP
│   │   ├── controllers/
│   │   │   ├── adminController.js
│   │   │   └── webhookController.js
│   │   ├── services/
│   │   │   ├── geminiService.js  # Gọi @google/genai + lịch sử ngữ cảnh
│   │   │   └── zaloService.js    # Gọi bot-api.zaloplatforms.com + splitMessage
│   │   ├── utils/retry.js        # Helper retry exponential backoff
│   │   └── routes/api.js         # Định nghĩa toàn bộ API routes
│   └── test/                     # Unit tests (node --test)
└── client/
    ├── .env.example              # Mẫu biến môi trường Frontend (VITE_API_BASE_URL)
    ├── vite.config.js            # Proxy /api -> http://localhost:4000 khi dev
    └── src/
        ├── api.js                # Fetch wrapper + gắn Authorization Bearer
        ├── App.jsx
        └── components/           # ConfigTab, SimulatorTab, WebhookTab, LogsTab
```

---

## 4. Chuẩn bị trước khi cài đặt

1. **Node.js** (khuyến nghị bản LTS v20+ trở lên) và `npm`.
2. **MongoDB**:
   - Cài đặt MongoDB chạy local (`mongodb://127.0.0.1:27017/zalo_gemini_bot`), **hoặc** tạo cluster miễn phí trên [MongoDB Atlas](https://www.mongodb.com/atlas).
3. **Gemini API Key**:
   - Truy cập [Google AI Studio](https://aistudio.google.com/) để tạo API Key.
   - Model mặc định khuyến nghị hiện tại: `gemini-3.5-flash-lite`.
4. **Zalo Bot Token**:
   - Truy cập [Zalo Bot Platform Docs](https://bot.zaloplatforms.com/docs/) và làm theo hướng dẫn tạo Bot để lấy **Bot Token** (dạng `<bot_id>:<secret>`).

---

## 5. Cài đặt & Chạy ở Local

### Bước 1: Clone repo và cài đặt dependencies

```bash
git clone <url-repo-cua-ban>
cd Autobot
npm install
```

> Lệnh `npm install` ở thư mục gốc sẽ tự động chạy `postinstall` để cài đặt cho cả `server/` và `client/`.

### Bước 2: Cấu hình biến môi trường

Tạo file `.env` cho backend:

```bash
cp server/.env.example server/.env
```

Mở `server/.env` và điền các giá trị thực tế:

```env
PORT=4000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/zalo_gemini_bot
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
ZALO_BOT_TOKEN=your_zalo_bot_token_here
ZALO_WEBHOOK_SECRET=hay_doi_chuoi_bi_mat_it_nhat_8_ky_tu
ADMIN_API_KEY=
CLIENT_ORIGIN=http://localhost:5173
```

- `ADMIN_API_KEY`: có thể để trống khi dev local; **bắt buộc** phải đặt chuỗi bí mật khi chạy `NODE_ENV=production`.
- Nếu dùng MongoDB Atlas, nhớ thêm tên database vào cuối URI (ví dụ: `mongodb+srv://user:pass@cluster.mongodb.net/zalo_gemini_bot?retryWrites=true&w=majority`).

(Tùy chọn) Tạo `client/.env` nếu muốn trỏ frontend local sang backend từ xa:

```bash
cp client/.env.example client/.env
```

### Bước 3: Khởi chạy dự án

Từ thư mục gốc `Autobot/`:

```bash
npm run dev
```

- Backend chạy tại: `http://localhost:4000` (health check: `http://localhost:4000/health`)
- Frontend Dashboard chạy tại: `http://localhost:5173`

---

## 6. Kết nối Zalo Webhook khi dev Local

Zalo Bot Platform yêu cầu Webhook URL phải dùng **HTTPS công khai**. Khi dev ở máy cá nhân:

1. Mở terminal mới, chạy tunnel trỏ về cổng `4000` của backend:
   ```bash
   # Dùng ngrok
   ngrok http 4000

   # Hoặc dùng Cloudflare Tunnel
   cloudflared tunnel --url http://localhost:4000
   ```
2. Copy URL HTTPS nhận được (ví dụ `https://abc123.ngrok-free.app`).
3. Mở Dashboard tại `http://localhost:5173` → tab **Webhook Zalo**:
   - **Webhook HTTPS URL**: `https://abc123.ngrok-free.app/api/webhook/zalo`
   - **Secret Token**: để trống (server sẽ tự lấy `ZALO_WEBHOOK_SECRET` trong `server/.env`) hoặc nhập đúng giá trị `ZALO_WEBHOOK_SECRET`.
4. Bấm **Đăng ký Webhook**, sau đó bấm **Kiểm tra Webhook** để xác nhận Zalo trả về `"outcome": "webhook.ok"`.

---

## 7. Hướng dẫn sử dụng Dashboard & Bot

Dashboard gồm 4 tab:

1. **Cấu hình Bot**:
   - **Kích hoạt trả lời tự động**: bật/tắt bot nhanh không cần tắt server.
   - **Model Gemini**: chọn từ gợi ý (`gemini-3.5-flash-lite`, `gemini-2.5-pro`...) hoặc tự gõ tên model mới.
   - **Temperature (0 - 2)**: độ sáng tạo câu trả lời (mặc định `0.7`).
   - **Số tin nhắn ngữ cảnh tối đa**: số tin gần nhất gửi kèm lên Gemini để bot nhớ mạch hội thoại (`0`–`50`).
   - **Prefix kích hoạt trong Group**:
     - Mặc định là `/ai` (trong nhóm phải nhắn `/ai <câu hỏi>` bot mới trả lời).
     - Nếu bạn muốn tag tên bot (ví dụ `@Bot Lee Qty <câu hỏi>`), hãy đổi ô này thành `@Bot Lee Qty` rồi bấm **Lưu cấu hình**.
     - Nếu muốn bot trả lời **mọi tin nhắn** trong nhóm, xóa trống ô này.
   - **System Instruction**: thiết lập vai trò, giọng điệu, kiến thức nền và quy tắc trả lời cho bot.
2. **Test Bot**: chat thử trực tiếp với Gemini bằng cấu hình hiện tại mà không cần qua Zalo.
3. **Webhook Zalo**: đăng ký, kiểm tra trạng thái, hoặc xóa webhook khỏi Zalo.
4. **Lịch sử Chat**: xem toàn bộ các cuộc hội thoại đã lưu và xóa lịch sử theo từng `chatId`.

**Lệnh dành cho người dùng trên Zalo**:
- Nhắn `/reset` hoặc `/clear` (kèm prefix nếu ở trong nhóm) để xóa sạch lịch sử ngữ cảnh của cuộc trò chuyện hiện tại.

---

## 8. Deploy Production (Render + Cloudflare Pages + MongoDB Atlas)

Vì backend dùng Express + Mongoose (kết nối TCP tới MongoDB) và xử lý webhook bất đồng bộ ở background, mô hình triển khai gọn nhất là:
- **Database**: MongoDB Atlas
- **Backend (`server/`)**: Render (hoặc Railway / Fly.io / VPS)
- **Frontend (`client/`)**: Cloudflare Pages

### Bước A: Chuẩn bị MongoDB Atlas
1. Tạo Cluster (gói Free M0) và tạo Database User.
2. Vào **Network Access** → **+ ADD IP ADDRESS** → chọn **ALLOW ACCESS FROM ANYWHERE** (`0.0.0.0/0`) để Render/cloud host có IP động kết nối được.

### Bước B: Deploy Backend lên Render
1. Tạo **New Web Service** nối với repo GitHub của bạn.
2. Cấu hình Build & Start:
   - **Root Directory**: `server`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
3. Thêm **Environment Variables**:
   - `NODE_ENV` = `production`
   - `MONGODB_URI` = `mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/zalo_gemini_bot?retryWrites=true&w=majority`
   - `GEMINI_API_KEY` = `<key của bạn>`
   - `GEMINI_MODEL` = `gemini-3.5-flash-lite`
   - `ZALO_BOT_TOKEN` = `<token của bạn>`
   - `ZALO_WEBHOOK_SECRET` = `<chuỗi bí mật >= 8 ký tự>`
   - `ADMIN_API_KEY` = `<mật khẩu/token bảo vệ trang admin>`
   - `CLIENT_ORIGIN` = `https://<ten-project>.pages.dev` (sau khi có URL Cloudflare Pages thì quay lại cập nhật biến này; có thể nhập nhiều domain cách nhau bằng dấu phẩy).
4. Kiểm tra backend sống bằng cách mở `https://<backend-cua-ban>.onrender.com/health` → trả về `{"ok":true,"status":"healthy"}`.

> **Lưu ý gói Free trên Render**: Service sẽ tự ngủ nếu không có traffic trong ~15 phút. Bạn có thể dùng dịch vụ cron miễn phí (như UptimeRobot) ping `GET /health` mỗi 10–14 phút để tránh cold start làm trễ tin nhắn đầu tiên.

### Bước C: Deploy Frontend lên Cloudflare Pages
1. Vào Cloudflare Dashboard → **Workers & Pages** → **Create** → chọn tab **Pages** → kết nối repo GitHub.
2. Cấu hình Build:
   - **Build command**: `npm run build`
   - **Build output directory**: `client/dist`
3. Thêm **Environment variable** (áp dụng cho cả Production & Preview):
   - `VITE_API_BASE_URL` = `https://<backend-cua-ban>.onrender.com`
4. Sau khi deploy xong, copy URL `https://<ten-project>.pages.dev` cập nhật vào `CLIENT_ORIGIN` trên Render.
5. Mở trang admin `https://<ten-project>.pages.dev` → nhập `ADMIN_API_KEY` → vào tab **Webhook Zalo** đăng ký URL `https://<backend-cua-ban>.onrender.com/api/webhook/zalo`.

---

## 9. Kiểm thử (Unit Tests)

Chạy bộ unit test backend (dùng `node:test` có sẵn của Node.js, không cần thư viện ngoài):

```bash
npm --prefix server test
```

Kiểm tra build production cho frontend:

```bash
npm --prefix client run build
```

---

## 10. Xử lý lỗi thường gặp

- **`404 NOT_FOUND` model `gemini-2.5-flash` không khả dụng**:
  - Đổi `GEMINI_MODEL=gemini-3.5-flash-lite` và vào tab **Cấu hình Bot** lưu lại model mới (vì cấu hình đã lưu trong MongoDB sẽ ghi đè giá trị mặc định trong `.env`).
- **`Không tải được cấu hình: Failed to fetch` trên Frontend**:
  - Kiểm tra `CLIENT_ORIGIN` trên backend đã chứa đúng URL frontend chưa (lỗi CORS).
  - Kiểm tra `VITE_API_BASE_URL` đã được đặt trước khi build frontend chưa (mở DevTools `F12` → tab Network để xem request đang gọi về đâu).
- **Bot không trả lời trong Group Zalo**:
  - Kiểm tra **Prefix kích hoạt trong Group** ở tab **Cấu hình Bot** (mặc định là `/ai`, nếu bạn tag `@TenBot` thì phải đổi prefix tương ứng hoặc để trống).
  - Kiểm tra `ZALO_WEBHOOK_SECRET` trên server có khớp với Secret Token lúc đăng ký webhook không (nếu lệch sẽ bị `401` trong log server).
- **`MongooseServerSelectionError` khi deploy**:
  - Kiểm tra lại **Network Access** trên MongoDB Atlas đã whitelist `0.0.0.0/0` chưa.
