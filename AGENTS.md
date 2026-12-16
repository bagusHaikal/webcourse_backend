# AGENTS.md

Konteks untuk AI agent yang bekerja di repo ini.

## Proyek

Backend REST untuk `website_course` (Infinite Learning). Menggantikan data
statis di frontend: katalog kursus, auth, keranjang, checkout, progres belajar.

- PRD: [`prd.md`](./prd.md)
- Skema database: `../database/*.sql` — **di luar repo ini**, satu-satunya
  sumber kebenaran skema
- Frontend: `../tim_esemka/website_course` (Vite SPA, repo terpisah)
- Stack database lokal: `../dbwebCourse/docker-compose.yml`

Status: **Fase 0, 1, 2, & 3 selesai**. Auth, Courses, Cart & Wishlist API lengkap.

## Stack

- Node.js ≥ 20 (terpasang v26.5.0), npm 11
- Express 5.3
- **JavaScript CommonJS** — `require`/`module.exports`, bukan ESM/TypeScript
- PostgreSQL 18 (`db-course`, port 5432)
- `pg` + SQL mentah — **tanpa ORM**, tanpa query builder
- Zod, bcryptjs, jsonwebtoken, helmet, cors, pino, pino-http
- Test: `node:test` + Supertest

## Perintah

```bash
npm run devStart   # nodemon server.js
npm start          # node server.js (produksi)
npm test           # 43 self-check (3 Fase 0 + 12 Fase 1 + 8 Fase 2 + 10 Cart + 10 Wishlist); butuh DB hidup
npm run db:seed    # seed 4 kursus + 4 instructor (idempoten)
```

`npm test` gagal kalau PostgreSQL tidak jalan atau `DATABASE_URL` salah.

## Struktur

```
webcourse_backend/
├── server.js              # listen + graceful shutdown (SIGINT/SIGTERM)
├── src/
│   ├── app.js             # express app TANPA listen (testable)
│   ├── config.js          # satu-satunya tempat membaca process.env
│   ├── db.js              # pg.Pool, query(), health()
│   ├── routes.js          # router /api, modul didaftarkan di sini
│   ├── middleware/
│   │   ├── error.js       # ApiError, notFound, errorHandler
│   │   ├── auth.js        # requireAuth, requireRole, requireEnrollment
│   │   └── validate.js    # Zod validation middleware
│   └── modules/
│       ├── auth/
│       │   ├── schema.js  # Zod: register, login, refresh, logout
│       │   ├── service.js # bcrypt, JWT, refresh token CRUD
│       │   └── routes.js  # 5 endpoint auth
│       ├── courses/
│       │   ├── schema.js  # Zod: list query, slug param
│       │   ├── service.js # query courses list/detail/curriculum
│       │   └── routes.js  # 3 endpoint courses
│       ├── cart/
│       │   ├── schema.js  # Zod: courseId param & body
│       │   ├── service.js # CRUD cart (join courses untuk detail)
│       │   └── routes.js  # GET/POST/DELETE /api/cart
│       └── wishlist/
│           ├── schema.js  # Zod: courseId param & body
│           ├── service.js # CRUD wishlist (join courses untuk detail)
│           └── routes.js  # GET/POST/DELETE /api/wishlist
├── scripts/seed.js        # data dari website_course/src/data/
├── tests/
│   ├── app.test.js        # 3 test Fase 0
│   ├── auth.test.js       # 12 test Fase 1
│   ├── courses.test.js    # 8 test Fase 2
│   ├── cart.test.js       # 10 test Fase 3
│   └── wishlist.test.js   # 10 test Fase 3
├── prd.md
└── .env / .env.example    # .env diabaikan git
```

Module baru mengikuti pola `src/modules/<nama>/` (schema Zod, service, routes).
Modul auth & courses sudah lengkap — `/api/auth/*` & `/api/courses/*` siap pakai.
Modul cart & wishlist sudah lengkap — `/api/cart/*` & `/api/wishlist/*` siap pakai.

## Konvensi

- **CommonJS saja.** `require`/`module.exports`. Jangan `import`/`export`.
- **Query selalu parameterized** (`$1`, `$2`). Tidak pernah string concat.
- **Error lewat `ApiError`** → envelope tunggal
  `{ error: { code, message, details } }`. Jangan `res.status().json()` ad hoc
  untuk error.
- **Env hanya di `src/config.js`.** Tidak ada `process.env` di modul lain.
- **Respons tidak boleh memuat** `password_hash`, `token_hash`,
  `raw_webhook_payload`.
- **Bahasa komentar & pesan error: Indonesia.** Nama variabel/tabel: Inggris.
- **Route didaftarkan di `src/routes.js`**, bukan langsung di `app.js`.

## Gotchas

- **Skema bukan milik backend.** `database/*.sql` ada di folder induk. Backend
  tidak punya folder migrasi. Mengubah DDL = mengubah file di `../database/`,
  lalu menerapkannya manual ke container yang hidup dengan `ALTER TABLE`
  (atau `down -v` + `up -d` bila data boleh hilang).
- **`/docker-entrypoint-initdb.d` hanya jalan saat volume kosong.** Mengedit
  `database/*.sql` **tidak** mengubah DB yang sedang jalan. Dua langkah itu
  tidak saling menggantikan.
- **`postgres:18` memakai `/var/lib/postgresql`**, bukan
  `/var/lib/postgresql/data`. `PGDATA` pindah sejak v18. Jangan samakan dengan
  panduan postgres lama.
- **`docker compose down -v` destruktif** — menghapus volume + semua data.
  Setelah itu jalankan `npm run db:seed` lagi.
- **Jangan pakai tag `latest`** di image. Kenaikan mayor akan menolak volume
  lama. Compose membatasi `postgres:18`, `dpage/pgadmin4:9`.
- **`dotenv.config({ quiet: true })`** wajib — v17 mencetak banner ke stdout dan
  mengotori output test.
- **Test menyetel `NODE_ENV=test` sebelum `require`.** Urutannya penting:
  `process.env.NODE_ENV` harus diisi di baris pertama file test sebelum
  `require('../src/app')`, karena config dibaca saat import. `isTest` mematikan
  pino dan mengubah perilaku `config`.
- **`node --test --test-force-exit`** dipakai karena `pg.Pool` menggantung
  proses. Jangan hapus flag itu; pool tidak ditutup di test.
- **`bcryptjs`, bukan `bcrypt`.** Paket native gagal di-build pada Node 26 +
  Windows. API-nya kompatibel.
- **`pool.end()` wajib di shutdown.** Tanpa itu proses tidak keluar setelah
  SIGTERM; sudah ada `setTimeout` 10 detik sebagai jaring pengaman.
- **Kredensial ada di dua `.env`.** `dbwebCourse/.env` (container) dan
  `webcourse_backend/.env` (`DATABASE_URL`). Kalau password DB diganti, ganti
  di kedua tempat.
- **`README.md` sempat UTF-16 LE** dan terbaca sebagai binary oleh tool. Sudah
  dikonversi ke UTF-8 tanpa BOM. Jangan simpan ulang dengan encoding lama.
- **Windows PowerShell menampilkan UTF-8 sebagai mojibake** (`§`, `—`). Itu
  masalah tampilan, bukan file rusak. Verifikasi di level byte sebelum
  menyimpulkan.
- **`docker compose up` kadang keluar exit code 1 di PowerShell** meski semua
  container sukses. Konfirmasi lewat `docker compose ps` / `docker ps`.
- **G1 sudah selesai:** `lesson_progress.last_position_seconds INTEGER NOT NULL
  DEFAULT 0 CHECK (>= 0)` ada di DB **dan** di
  `database/05_enrollments_and_progress.sql`. Dipakai untuk resume video.
- **G2 ditunda (opsi B):** `courses.facts` (Quizzes/Assessments/Skill level)
  sengaja tidak masuk DB. Tetap statis di
  `website_course/src/data/courseDetails.js`. Jangan bikin kolomnya tanpa
  keputusan produk.
- **`users.is_verified` tidak dipakai sebagai gate login.** Tidak ada fitur
  verifikasi email. Jangan menolak login hanya karena `false` tanpa fitur itu.
- **Refresh token rotasi:** setiap `/refresh` → revoke lama (by hash), insert
  baru. Logout juga revoke by plain token (bcrypt compare). `findValidRefreshToken`
  pakai `bcrypt.compare` vs semua row aktif, bukan exact hash match.
- **Courses query params:** `page` & `limit` dari Zod `coerce.number()` jadi string,
  harus `Number()` sebelum dipakai di `LIMIT/OFFSET` (PostgreSQL butuh bigint).

## Status

> Bagian ini ditimpa tiap update, jangan di-append.

**Fase 0 — selesai**
- DB `db-course`: 15 tabel dari `database/*.sql` (initdb otomatis), terverifikasi
  dari volume kosong
- Seed: 4 instructor + 4 kursus + modul/lesson, cocok dengan `courseDetails.js`
  (portfolio 5/4, english 3/6, data-driven 1/2, excel 1/3)
- Endpoint: `GET /health` (`{status, db}`, 503 bila DB mati), `GET /api`
- `npm test` → 3 pass (identitas service, envelope 404, health)
- `dbwebCourse`: initdb mount, kredensial via `.env`, healthcheck, versi dipin,
  service `db-testing` dihapus, pgAdmin 8081

**Fase 1 — selesai (9 Des 2026)**
- `POST /api/auth/register` → 201 + refresh cookie (HttpOnly, Secure, SameSite=Lax)
- `POST /api/auth/login` → 200 + `{accessToken, user}` + refresh cookie
- `POST /api/auth/refresh` → rotasi token: revoke lama, terbit baru, set cookie baru
- `POST /api/auth/logout` → revoke refresh token, clear cookie
- `GET /api/auth/profile` → protected, butuh Bearer access token
- Middleware: `requireAuth` (verify JWT), `requireRole(...roles)`, `requireEnrollment`
- Validasi: `src/middleware/validate.js` (Zod), dipakai semua endpoint auth
- Keamanan: bcrypt cost 12, JWT 15m access + 7 hari refresh (hash di DB),
  `password_hash` & `token_hash` tidak pernah di response
- `npm test` → 15 pass (3 Fase 0 + 12 Fase 1)

**Fase 2 — selesai (9 Des 2026)**
- `GET /api/courses` → list publik + filter `category` (Technical/Non Technical), `search`, pagination (`page`, `limit`); response list envelope `{data, meta}`
- `GET /api/courses/:slug` → detail + instructor + curriculum + `canAccess`/`isEnrolled`; response `{data: {...}}`
- `GET /api/courses/:courseId/curriculum` → protected, butuh enrollment aktif (atau instructor/admin)
- Format response kompatibel frontend: `priceOriginal`, `priceDiscount`, `price`, `lessons`, `image`, `curriculum[]`, `curriculumSummary`, `meta`, `overview`, `learnings`, `facts`
- `npm test` → 23 pass (3 Fase 0 + 12 Fase 1 + 8 Fase 2)

**Fase 3 — selesai (10 Des 2026)**
- `GET /api/cart` → list keranjang user (join courses: title, price, image); envelope `{data, meta}`
- `POST /api/cart` → add course (idempoten via unique constraint `uq_cart_user_course`), validasi course published; 201 `{data: {courseId}}`
- `DELETE /api/cart/:courseId` → hapus item, 404 bila tidak ada
- `GET /api/wishlist` → list wishlist user (join courses: title, price, image); envelope `{data, meta}`
- `POST /api/wishlist` → add course (idempoten via unique constraint `uq_wishlist_user_course`), validasi course published; 201 `{data: {courseId}}`
- `DELETE /api/wishlist/:courseId` → hapus item, 404 bila tidak ada
- Semua endpoint butuh `requireAuth` (Bearer access token)
- `npm test` → 43 pass (3 Fase 0 + 12 Fase 1 + 8 Fase 2 + 10 Cart + 10 Wishlist)

**Fase berikutnya:** orders + Midtrans, learning, instructor/admin, sertifikat (lihat `prd.md` §14)

Password seed: `Password123!` (development). Semua akun seed `role=instructor`, `is_verified=true`.

## Riwayat Kerja

> Ringkasan per periode. Gabungkan ke baris periode yang ada — jangan tambah baris baru tiap sesi.

| Periode | Fokus | Hasil |
|---|---|---|
| 8 Des 2026 | PRD backend, Fase 0, perbaikan compose DB, G1 | `prd.md` v1.1 diselaraskan ke 15 tabel aktual (bukan 9 tabel PRD lama): `orders`/`order_items`/`payments`/`enrollments`, cart/wishlist in-scope, review/coupon keluar, Redis & ORM dibuang. Fase 0: `package.json` (10 deps), `.gitignore`, `.env.example`, `src/config.js` (fail-fast), `src/db.js` (pg.Pool), `src/app.js` (helmet/cors/json, `/health`), `src/routes.js`, `src/middleware/error.js` (ApiError), `server.js` (graceful shutdown), `scripts/seed.js` (idempoten), `tests/app.test.js` (3 pass), `README.md` ditulis ulang (UTF-16 LE → UTF-8). `dbwebCourse`: `../database` di-mount ke `/docker-entrypoint-initdb.d`, kredensial pindah ke `.env`, `db-testing` dihapus, image dipin (`postgres:18`, `pgadmin4:9`), healthcheck + `depends_on: service_healthy`; diverifikasi `down -v` → `up -d` menghasilkan 15 tabel otomatis. **G1**: `lesson_progress.last_position_seconds` ditambah di DB + file SQL, divalidasi dengan menjalankan ketujuh file di database kosong (15 tabel, 8 kolom, CHECK benar). **G2** ditunda (opsi B). |
| 9 Des 2026 | Fase 1 Auth + Fase 2 Courses API | Modul auth (5 endpoint, JWT 15m + refresh 7h HttpOnly cookie, rotasi), middleware auth/validate, 12 test. Modul courses (list/detail/curriculum, filter category/search/pagination, enrollment check), 8 test. Total 23 test pass. |
| 10 Des 2026 | Fase 3 Cart & Wishlist | Modul cart (GET/POST/DELETE /api/cart) & wishlist (GET/POST/DELETE /api/wishlist), join courses untuk detail, idempoten via unique constraint, requireAuth, 20 test. Total 43 test pass. |