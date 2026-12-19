# SATURIA

Aplikasi React + Express (TypeScript). Data disimpan di **PostgreSQL**.

## Menjalankan secara lokal

1. Pasang dependensi: `bun install` (atau `npm install --legacy-peer-deps`)
2. Buat database kosong, mis. `createdb saturia`
3. Salin `.env.example` menjadi `.env`, lalu isi `DATABASE_URL` (dan `GEMINI_API_KEY` bila dipakai)
4. Jalankan: `npm run dev`

Saat server start, tabel dibuat/diperbarui otomatis (migrasi berversi di `server/db.ts`).
Database kosong = tidak ada data dummy; daftar akun lewat halaman register, atau klaim Super Admin
(lihat `SATURIA_ADMIN_PASSCODE`).

## Perintah database

| Perintah | Fungsi |
| --- | --- |
| `npm run db:migrate` | Buat/perbarui tabel |
| `npm run db:schema` | Cetak skema SQL (salinan ada di `db/schema.sql`) |
| `npm run db:stats` | Jumlah baris per tabel |
| `npm run db:seed` | Isi data demo (hanya bila database kosong) |
| `npm run db:import -- [file] [--replace]` | Impor dari JSON lama (default `.data/saturia-store.json`) |

## Catatan arsitektur

- `server/db.ts` : skema, koneksi, migrasi, dan penulisan ke PostgreSQL.
- `server/store.ts` : `readStore()` / `mutateStore()` dengan API yang sama seperti sebelumnya,
  sehingga `routes.ts` tidak berubah. Setiap `mutateStore()` = satu transaksi (BEGIN/COMMIT, ROLLBACK bila error).
- Read memakai cache memori yang diperbarui setelah tiap penulisan. Asumsinya **satu instance server**.
  Penulisan tetap aman untuk banyak instance (advisory lock + data dimuat segar di dalam transaksi),
  tetapi cache instance lain baru ikut segar setelah restart atau penulisannya sendiri.
- Urutan array (mis. data terbaru di depan lewat `unshift`) disimpan di kolom `ord`.

## Deploy ke Vercel + Neon

1. Buat project di Neon, salin connection string **Pooled** (host mengandung `-pooler`) dan **Direct** (tanpa `-pooler`).
2. Buat tabel di Neon dari laptop (pakai connection string Direct):
   - PowerShell: `$env:DATABASE_URL="<direct string>"; npm run db:migrate`
3. Import repo ini di Vercel (Framework: Vite; pengaturan lain sudah ada di `vercel.json`).
4. Isi Environment Variables di Vercel: `DATABASE_URL` (Pooled), `DATABASE_SSL=true`, `SEED_DEMO_DATA=false`,
   `GEMINI_API_KEY`, `APP_URL` (domain Vercel), dan `SATURIA_ADMIN_PASSCODE` bila dipakai.
5. Deploy. API berjalan sebagai Vercel Function dari `api/index.js`.

`api/index.js` adalah hasil bundel dari `server/`. Setiap kali kode di `server/` berubah,
jalankan `npm run build:api` lalu commit `api/index.js` yang baru.
