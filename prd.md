# PRD — `webcourse_backend`

**Versi:** 1.1 · **Tanggal:** 8 Des 2026
**Turunan dari:** `tim_esemka/website_course/prd.md` (v1.0, 26 Agu 2026) + `database/*.sql`
**Status:** Draft untuk direview

---

## 1. Tujuan & Prinsip

Backend REST di atas skema `database/` untuk menggantikan tiga sumber data statis di frontend:

| Sekarang (frontend) | Setelah backend |
|---|---|
| `src/data/courses.js` (4 kursus hardcoded) | `GET /api/courses` |
| `src/data/courseDetails.js` (kurikulum statis) | `GET /api/courses/:slug` |
| `localStorage il_cart` + checkout `disabled` | `POST /api/orders` + webhook |
| Form `/login` `/register` tanpa API | `POST /api/auth/*` |
| Progres/kurikulum/sertifikat tidak ada | `/api/lessons`, `/api/progress` |

### Prinsip

1. **`database/*.sql` adalah satu-satunya definisi skema.** Backend tidak menulis migrasi sendiri, tidak memakai ORM yang menduplikasi skema.
2. Jangan ubah DDL tanpa persetujuan. Semua gap dicatat di §7.
3. Bentuk respons mengikuti yang sudah dipakai frontend, supaya UI tidak perlu ditulis ulang.
4. Jangan tambah fitur yang belum punya konsumen di UI (YAGNI).

---

## 2. Scope

### MVP-1

- `GET /api/courses`, `GET /api/courses/:slug`, curriculum
- Auth: register, login, refresh, logout, profile
- Cart & wishlist (tabel sudah ada di skema)
- Order: buat order, Midtrans Snap, webhook → `enrollments`
- `GET /api/my-courses`
- Lesson access + signed URL
- Progress
- `POST /api/inquiries` (corporate/partnership/hire)
- `GET /api/programs/:slug/batches`

### MVP-2

- Sertifikat PDF
- Instructor CRUD kursus/modul/lesson
- Admin: approve kursus, manajemen user, monitoring order
- Admin batch/program

### Di luar scope — **tabel tidak ada di skema**

- Review & rating
- Coupon/voucher (`orders.discount_amount` tetap ada, diisi manual oleh admin)
- Forum Q&A, assignment grading, notifikasi email

---

## 3. Stack

| Lapisan | Pilihan | Catatan |
|---|---|---|
| Runtime | Node.js ≥ 20.19 | sama dengan frontend |
| Framework | Express 5 | PRD §5 |
| Bahasa | JavaScript (CommonJS) | tanpa build step; selaras dengan repo saat ini |
| DB driver | `pg` + SQL mentah | **tanpa ORM** — DDL sudah SQL |
| Validasi | Zod | kontrak request tunggal |
| Auth | JWT access 15 menit + refresh token di `refresh_tokens` (hash) | cookie HttpOnly |
| Hash | bcrypt cost ≥ 10 | PRD §8.2 |
| Pembayaran | Midtrans Snap | Xendit opsional |
| Storage | S3 / Cloudflare R2 (dev: disk lokal) | PRD §5 |
| Test | `node:test` + Supertest | tanpa framework baru |
| Log | `pino` | JSON |

**Redis tidak dipakai di MVP-1.** Rate-limit in-memory single-instance. Tambahkan hanya kalau cache katalog terukur perlu.

---

## 4. Struktur Repo

```
webcourse_backend/
├── src/
│   ├── app.js                 # express app, tanpa listen (testable)
│   ├── server.js              # listen + graceful shutdown
│   ├── config.js              # env, fail-fast saat var wajib kosong
│   ├── db.js                  # pg.Pool + helper query/health
│   ├── routes.js              # router /api (modul ditambah per fase)
│   ├── middleware/
│   │   ├── auth.js            # requireAuth, requireRole, requireEnrollment
│   │   ├── validate.js        # zod
│   │   ├── error.js
│   │   └── rateLimit.js
│   ├── modules/
│   │   ├── auth/
│   │   ├── courses/
│   │   ├── cart/
│   │   ├── orders/
│   │   ├── learning/
│   │   ├── programs/
│   │   ├── inquiries/
│   │   ├── instructor/
│   │   └── admin/
│   └── lib/
│       ├── payments/midtrans.js
│       ├── storage.js
│       ├── certificate.js
│       └── signedUrl.js
├── scripts/
│   └── seed.js                # 4 kursus dari data frontend
├── tests/
├── Dockerfile
├── docker-compose.yml         # postgres + api
├── .env.example
├── README.md
└── prd.md                     # dokumen ini
```

Skema dijalankan dari `../database/*.sql` (lihat `database/README.md`). Backend **tidak** punya folder migrasi sendiri.

Batasan: satu modul = satu folder (route, service, schema). Tidak ada layer repository terpisah selama query belum dipakai ulang.

---

## 5. Pemetaan Skema → Kontrak Frontend

### 5.1 `courses` → `src/data/courses.js`

| Frontend | Kolom |
|---|---|
| `id` | `id` (UUID) |
| `slug` | `slug` |
| `title` | `title` |
| `desc` | `short_desc` |
| `category` | `category` (`Technical`/`Non Technical`) |
| `type` | `course_type` (`Satuan`/`Paketan`) |
| `priceOriginal` | `price_original` (INTEGER → format `id-ID` di klien) |
| `priceDiscount` | `price_discount` (INTEGER → format `id-ID` di klien) |
| `price` | `price_discount` (numerik) |
| `lessons` | `COUNT(course_lessons)` |
| `image` | `thumbnail_url` |

`overview`, `learnings` → JSONB dikirim apa adanya. `facts`, `meta.date`, `curriculumSummary` → lihat §7 (G2–G4).

**Keputusan format harga:** server kirim angka mentah; frontend yang memformat `Intl.NumberFormat('id-ID')`. Satu tempat format, tidak ada duplikasi string terformat di DB.

### 5.2 `course_modules` + `course_lessons` → `src/data/courseDetails.js`

| Frontend | Kolom |
|---|---|
| `instructor` | `users.name` via `courses.instructor_id` |
| `meta.type` | `courses.course_type` |
| `meta.lessons` | `COUNT(course_lessons)` |
| `meta.language` | `courses.language` |
| `curriculum[].title` | `course_modules.title` |
| `curriculum[].lessons[].title` | `course_lessons.title` |
| `duration: "18 Minutes"` | `duration_minutes` → `"{n} Minutes"` |
| `curriculumSummary.sections` | jumlah modul |
| `curriculumSummary.lessons` | jumlah lesson |

---

## 6. API

Base: `/api`. Semua respons JSON.

Error envelope tunggal:

```json
{ "error": { "code": "COURSE_NOT_FOUND", "message": "...", "details": [] } }
```

List envelope:

```json
{ "data": [], "meta": { "page": 1, "limit": 20, "total": 4 } }
```

### 6.1 Auth

| Method | Path | Body / Catatan |
|---|---|---|
| POST | `/api/auth/register` | `{name,email,password}` → 201, set refresh cookie |
| POST | `/api/auth/login` | `{email,password}` → `{accessToken, user}` + cookie |
| POST | `/api/auth/refresh` | cookie → access token baru |
| POST | `/api/auth/logout` | revoke refresh token, clear cookie |
| GET | `/api/auth/profile` | protected → `{id,name,email,role,avatar_url,bio}` |

Aturan:
- Registrasi selalu `role='student'`, `is_verified=false`; role tidak boleh dikirim klien
- Login menolak `is_active=false` → 403
- Refresh: cari `token_hash`, cek `revoked_at` & `expires_at`, rotasi (cabut lama, terbitkan baru)
- Simpan `user_agent`, `ip_address` dari request
- Access token di memori frontend (bukan `localStorage`), refresh 7 hari di cookie `HttpOnly; Secure; SameSite=Lax`

### 6.2 Katalog (publik)

| Method | Path | Catatan |
|---|---|---|
| GET | `/api/courses` | `?category&search&page&limit`; hanya `is_published=true` |
| GET | `/api/courses/:slug` | detail + modul + lesson; `video_url` = signed URL hanya untuk `is_free_preview` atau user ber-enrollment |

Tidak ada filter `level` — kolomnya tidak ada di skema.

Bentuk item list **wajib** kompatibel:

```json
{ "id":"uuid", "slug":"...", "title":"...", "desc":"...", "category":"...",
  "type":"Satuan", "priceOriginal":249000, "priceDiscount":59000,
  "price":59000, "lessons":4, "image":"https://..." }
```

### 6.3 Cart & Wishlist (protected)

| Method | Path |
|---|---|
| GET | `/api/cart` |
| POST | `/api/cart` `{courseId}` |
| DELETE | `/api/cart/:courseId` |
| GET | `/api/wishlist` |
| POST | `/api/wishlist` `{courseId}` |
| DELETE | `/api/wishlist/:courseId` |

- Insert pakai `ON CONFLICT DO NOTHING` (unique constraint `uq_cart_user_course` / `uq_wishlist_user_course` sudah ada)
- Frontend masih memakai `localStorage`; sinkronisasi ke server = fase 3

### 6.4 Checkout & Order

| Method | Path | Catatan |
|---|---|---|
| POST | `/api/orders` | protected. Body `{courseIds: []}`. Server menghitung `subtotal` dari `courses.price_discount`; klien **tidak boleh** kirim harga. Buat `orders` (`pending`, `order_number` unik) + `order_items` (snapshot harga) + `payments` (`pending`) → return `{orderNumber, snapToken, redirectUrl}` |
| POST | `/api/webhooks/payment` | verifikasi signature; idempoten via `payments.external_id` |
| GET | `/api/orders/:orderNumber` | protected, milik sendiri |
| GET | `/api/my-courses` | `enrollments` + progres ringkas |

Aturan webhook:
- Verifikasi `SHA512(order_id + status_code + gross_amount + serverKey)`
- `settlement`/`capture` → `payments.status='settlement'`, `orders.status='paid'`, `paid_at=NOW()`, lalu provisioning enrollment
- `expire` → `orders.status='expired'`; `cancel`/`deny` → `orders.status='failed'`
- `refund` → `orders.status='refunded'`, `enrollments.status='revoked'`
- Provisioning: `INSERT INTO enrollments (...) ON CONFLICT (user_id, course_id) DO NOTHING` — idempoten
- Update payment + order + enrollment dalam **satu transaksi DB**
- Selalu balas 200 setelah diproses, termasuk payload duplikat

Aturan order:
- Checkout kursus yang sudah ber-enrollment `active` → 409
- `order_number` format `<prefix>-<yyyymmdd>-<random>`
- `order_items.price_at_purchase` diisi snapshot `price_discount` saat order dibuat

### 6.5 Learning

| Method | Path | Catatan |
|---|---|---|
| GET | `/api/courses/:courseId/curriculum` | wajib enrollment `active` atau role instructor/admin |
| GET | `/api/lessons/:lessonId` | signed `video_url` TTL 10 menit; `content_text` |
| POST | `/api/progress` | `{lessonId, isCompleted}`; upsert `lesson_progress` (unique user+lesson) |
| POST | `/api/certificates/generate` | MVP-2 |

### 6.6 Programs & Leads

| Method | Path | Catatan |
|---|---|---|
| GET | `/api/programs/:slug/batches` | `program_batches`; sembunyikan batch yang `ends_at` sudah lewat |
| POST | `/api/inquiries` | `corporate_inquiries`; publik; rate-limit ketat + honeypot |

UI form corporate belum ada → endpoint disiapkan, dipakai saat form dibuat.

### 6.7 Instructor / Admin (MVP-2)

- **Instructor:** CRUD `courses` (`instructor_id` = diri sendiri), `course_modules`, `course_lessons`, analytics dasar (`enrollments`, `orders`)
- **Admin:** approval `courses.is_published`, `users.is_active`/`role`, daftar order, `program_batches`
- Semua di balik `requireRole('instructor')` / `requireRole('admin')`

---

## 7. Gap Skema — Perlu Keputusan

| # | Gap | Dampak | Saran |
|---|---|---|---|
| G1 | `lesson_progress` tanpa posisi video terakhir | PRD §4.3 *resume last position* tidak bisa | `ALTER TABLE lesson_progress ADD COLUMN last_position_seconds INTEGER NOT NULL DEFAULT 0` |
| G2 | `courses` tanpa `facts` (Quizzes/Assessments/Skill level) | `courseDetails.facts` tidak lengkap | `ALTER TABLE courses ADD COLUMN facts JSONB NOT NULL DEFAULT '[]'`, **atau** biarkan statis di frontend |
| G3 | `courses` tanpa `meta.date` (`Apr/2026`) | meta detail hilang | pakai `published_at`, atau tambah `release_label VARCHAR(20)` |
| G4 | `curriculumSummary.duration` = `"Lifetime"` | tidak bisa dihitung dari lesson | turunkan dari jumlah lesson, atau tetap statis di frontend |
| G5 | tidak ada `reviews`, `coupons` | fitur PRD §4.5 / MVP-2 tidak bisa | keluarkan dari scope sampai tabel dibuat |
| G6 | tidak ada `courses.level` | filter level PRD §7.2 hilang | hapus filter |
| G7 | `users` tanpa relasi mentor/profil publik | halaman mentor tetap statis | di luar scope |

**Rekomendasi:** setujui G1 (butuh 1 kolom) + G2. Sisanya tidak menyentuh backend.

---

## 8. Seed

`scripts/seed.js`:

- 4 user instructor: Hafara Putri Fardyan Awalza, Luqyana, Belgis Anggita, Arifian Saputra
- 4 kursus dengan slug **persis** sama dengan frontend: `professional-portfolio`, `data-driven`, `english-for-industrial`, `excel-made-easy`
- Modul & lesson dari `courseDetails.js` (judul + `duration_minutes`)
- `is_published=true`, `published_at` diisi
- Password seed: `Password123!` (hanya development), `is_verified=true`

Tujuan: `GET /api/courses` mengembalikan bentuk identik `data/courses.js` sehingga frontend bisa swap tanpa perubahan UI.

---

## 9. Keamanan (PRD §8.2)

- bcrypt cost ≥ 10; password min 8
- Rate limit: 100 req/menit/IP; login 5/menit/IP; inquiries 3/jam/IP
- Validasi semua input via Zod; query selalu parameterized (`postgres` SQL tag)
- CORS: origin frontend dari env, bukan `*`
- Helmet, body limit 1 MB
- Signed URL untuk video/attachment
- Webhook: verifikasi signature + idempotensi DB
- Cek `is_active` di setiap request terautentikasi
- Jangan pernah kirim `password_hash`, `token_hash`, `raw_webhook_payload` di respons

---

## 10. Environment

```
PORT=3000
NODE_ENV=development
DATABASE_URL=postgres://...
CORS_ORIGIN=http://localhost:5173
JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
MIDTRANS_SERVER_KEY=
MIDTRANS_CLIENT_KEY=
MIDTRANS_IS_PRODUCTION=false
STORAGE_DRIVER=local|s3
S3_ENDPOINT=
S3_BUCKET=
S3_ACCESS_KEY_ID=
S3_SECRET_ACCESS_KEY=
```

Fail-fast saat boot bila var wajib kosong.

---

## 11. Deployment

- Dockerfile multi-stage; `docker-compose up` = postgres + api
- Skema dijalankan eksplisit dari `../database/*.sql`, bukan otomatis saat boot
- Health: `GET /health` → `{status:"ok", db:"ok"}`
- Target awal: satu VPS + reverse proxy TLS. Auto-scaling (PRD §8.3) ditunda sampai ada trafik

---

## 12. Dampak ke `website_course`

Backend ini tidak berguna tanpa perubahan frontend. Daftar perubahan (bukan bagian implementasi backend):

1. `src/data/courses.js` & `courseDetails.js` → hook fetch; file lama disimpan sebagai fixture/seed
2. `VITE_API_BASE_URL` diisi
3. `/login` & `/register` memanggil API, bukan pesan "Autentikasi belum tersedia"
4. `AuthContext` perlu dihidupkan lagi — **melanggar `AGENTS.md` saat ini, butuh persetujuan pemilik produk**
5. `Navbar` butuh area akun + tautan kursus saya
6. Checkout di `/keranjang` memanggil `POST /api/orders`, lalu redirect ke Midtrans (tombol tidak lagi `disabled`)
7. Halaman player `/learn/:courseSlug` belum ada di frontend — harus dibuat
8. Cart & wishlist lokal → server (fase 3, setelah auth stabil)

---

## 13. Kriteria Penerimaan MVP-1

- [ ] `GET /api/courses` bentuknya cocok `data/courses.js`
- [ ] `GET /api/courses/:slug` cocok `courseDetails.js` kecuali G2/G3
- [ ] `database/*.sql` jalan berurutan di DB kosong tanpa error
- [ ] Register → login → refresh → logout lulus test integrasi
- [ ] Order sandbox Midtrans menghasilkan status `pending`
- [ ] Webhook `settlement` → order `paid` + enrollment `active`
- [ ] Webhook duplikat tidak menghasilkan enrollment ganda
- [ ] Refund → enrollment `revoked`
- [ ] Tanpa enrollment: `GET /api/lessons/:id` → 403
- [ ] `POST /api/progress` idempoten (unique user+lesson)
- [ ] Cart/wishlist insert ganda tidak error (409 atau no-op konsisten)
- [ ] Tidak ada `password_hash`/`token_hash` di respons mana pun
- [ ] `npm test` hijau

---

## 14. Roadmap

| Fase | Isi | Estimasi |
|---|---|---|
| 0 | Scaffold, koneksi DB, seed, `GET /courses` | 1 minggu |
| 1 | Auth lengkap + test | 1 minggu |
| 2 | Cart/wishlist/inquiries/batches | 1 minggu |
| 3 | Orders + Midtrans sandbox + webhook + my-courses | 2 minggu |
| 4 | Curriculum/lesson/progress + signed URL | 2 minggu |
| 5 | Instructor + admin | 2 minggu |
| 6 | Sertifikat | 1 minggu |

---

## 15. Keputusan Terbuka

1. **G1 & G2** — ubah DDL atau terima data hilang?
2. ~~**Driver** — `postgres.js` + SQL mentah vs Drizzle~~ → **selesai:** `pg` + SQL mentah, CommonJS
3. **Payment gateway** — Midtrans vs Xendit
4. **AuthContext frontend** — hidupkan kembali? (melanggar `AGENTS.md` saat ini)
5. **Format harga** — server kirim angka (rekomendasi) vs string terformat
6. **Cart** — tetap `localStorage` untuk guest, atau langsung server setelah login?
