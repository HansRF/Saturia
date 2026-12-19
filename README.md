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
