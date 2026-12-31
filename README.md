# Voice Models Collection

Web app quản lý tổng hợp các Voice Model theo kiến trúc tối giản, sẵn sàng deploy lên **Vercel** (Next.js 16 App Router, React 19, TypeScript, Tailwind CSS v4, Node.js 22/24).

## Stack & Tích hợp
- **Database:** Neon Postgres (`@neondatabase/serverless`)
- **Object Storage:** Neon Object Storage (S3-compatible qua `@aws-sdk/client-s3` và `@aws-sdk/s3-request-presigner`)
- **Upload trực tiếp:** Presigned PUT URL từ trình duyệt kèm progress bar (`XMLHttpRequest`), tránh giới hạn 4.5 MB của Vercel Serverless Functions.

## Routes
- `/` — Trang công khai chỉ xem (Public Read-only): xem bảng 4 cột (Tên Model, Link nguồn, Mẫu giọng, Ghi chú), tìm kiếm, nghe thử audio, mở link nguồn và xem ghi chú đầy đủ.
- `/edit` — Trang quản trị: yêu cầu mã PIN (server-side HMAC-SHA256 cookie `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` ở production, hạn 30 ngày).

## Thiết lập nhanh

### 1. Tạo bảng Neon Postgres
Chạy file `db/schema.sql` trong SQL Editor của Neon Console.

### 2. Tạo bucket trên Neon Object Storage
- Tạo bucket (ví dụ: `voice-samples`) với chế độ **`public_read`**.
- Cấu hình CORS cho bucket cho phép phương thức `PUT`, `GET`, `HEAD` và header `Content-Type` từ domain local (`http://localhost:3000`) và domain Vercel của bạn.

### 3. Biến môi trường
Sao chép `.env.example` thành `.env.local` và điền đủ 7 biến:
- `DATABASE_URL`
- `AWS_ENDPOINT_URL_S3`
- `AWS_REGION`
- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`
- `NEON_BUCKET`
- `SESSION_SECRET` (chuỗi ngẫu nhiên >= 32 ký tự)

### 4. Chạy local
```bash
npm install
npm run dev
```

### 5. Deploy lên Vercel
Import repository vào Vercel, khai báo đủ 7 biến môi trường trên trong **Project Settings → Environment Variables**, rồi bấm Deploy.
