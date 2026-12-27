# Zalo Bot + Gemini AI (MERN Stack)

Tích hợp **Zalo Bot Platform** (`bot-api.zaloplatforms.com`) với **Gemini API** (`@google/genai`), lưu cấu hình & lịch sử hội thoại trên **MongoDB**, quản trị qua **ReactJS** dashboard.

## 1. Cấu trúc thư mục
- `server/`: Express + Mongoose + Gemini SDK + Zalo Webhook/API
- `client/`: React + Vite Admin Dashboard

## 2. Cài đặt & chạy
```bash
# Backend
cd server
cp .env.example .env
# Điền GEMINI_API_KEY, ZALO_BOT_TOKEN, MONGODB_URI vào .env
npm install
npm run dev

# Frontend (terminal khác)
cd client
npm install
npm run dev
```

## 3. Kết nối Zalo Webhook khi dev local
1. Chạy tunnel HTTPS (ví dụ: `ngrok http 4000` hoặc `cloudflared tunnel --url http://localhost:4000`).
2. Mở dashboard tại `http://localhost:5173`, vào tab **Webhook Zalo**, nhập `https://<domain>/api/webhook/zalo` và Secret Token khớp `ZALO_WEBHOOK_SECRET` rồi bấm **Đăng ký Webhook**.
3. Bạn có thể test Gemini + prompt ngay ở tab **Test Bot** mà chưa cần kết nối Zalo.
