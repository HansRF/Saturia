# SATURIA

## Nama Tim

Saturia

## Nama Anggota

- Muhammad Raihan Fadhilah
- Fachyi Pratama Putra

## Tentang Aplikasi

SATURIA adalah aplikasi web untuk mengelola produktivitas, operasional UMKM, keuangan,
inventaris, jejaring mitra, komunitas, dan analitik dalam satu akun. Pengguna dapat memiliki
beberapa workspace dengan tipe **Personal**, **Bisnis**, **Organisasi**, atau **Komunitas**.

## Alur Program

1. Pengguna membuka halaman utama SATURIA.
2. Pengguna membuat akun baru atau masuk menggunakan akun yang sudah terdaftar.
3. Setelah berhasil masuk, aplikasi memeriksa sesi pengguna melalui endpoint `/api/auth/me`.
4. Jika pengguna belum memiliki workspace, aplikasi menampilkan halaman onboarding.
5. Pada onboarding, pengguna melengkapi profil dan memilih tipe serta nama workspace.
6. Setelah workspace dibuat, pengguna diarahkan ke dasbor workspace aktif.
7. Pengguna dapat berpindah modul berdasarkan tipe workspace, antara lain:
   - Dasbor untuk ringkasan dan notifikasi.
   - Produktivitas untuk proyek, tugas, dan target.
   - Operasional untuk produk, pelanggan, pemasok, dan pesanan.
   - Inventaris untuk stok dan pergerakan barang.
   - Keuangan untuk transaksi dan anggaran.
   - Jejaring Mitra dan Komunitas untuk kolaborasi.
   - Analitik untuk visualisasi data workspace.
   - Pengaturan untuk workspace dan anggota.
8. Frontend React mengirim permintaan ke API Express pada endpoint `/api`.
9. Server memvalidasi sesi dan hak akses, lalu memproses data melalui PostgreSQL.
10. Perubahan data disimpan pada database dan ditampilkan kembali pada dashboard pengguna.

### Arsitektur Singkat

- `src/`: antarmuka React dan komponen frontend.
- `server/`: API Express, autentikasi, rute, penyimpanan, dan kontrol hak akses.
- `server.ts`: menjalankan server lokal dan mengintegrasikan Vite saat development.
- `db/schema.sql`: skema awal database PostgreSQL.
- `netlify/functions/api.mjs`: versi API untuk deployment Netlify.

## Persyaratan

- Node.js 18 atau versi yang lebih baru
- PostgreSQL
- npm atau Bun

## Cara Menjalankan SATURIA

### 1. Install dependensi

```bash
npm install
```

### 2. Konfigurasi environment

Salin file `.env.example` menjadi `.env`:

```bash
copy .env.example .env
```

Isi konfigurasi database dan secret yang diperlukan di `.env`:

```env
DATABASE_URL=postgresql://username:password@host:5432/database
DATABASE_SSL=false
DATABASE_SSL_REJECT_UNAUTHORIZED=true
DATABASE_POOL_MAX=10
SEED_DEMO_DATA=false
GEMINI_API_KEY=
APP_URL=http://localhost:3000
SATURIA_ADMIN_PASSCODE=
```

Jika hanya menjalankan aplikasi lokal, `GEMINI_API_KEY` dapat dikosongkan apabila fitur chatbot
tidak digunakan.

### 3. Buat atau perbarui tabel database

```bash
npm run db:migrate
```

Server juga menjalankan migrasi otomatis saat startup.

### 4. Jalankan aplikasi

```bash
npm run dev
```

Buka aplikasi melalui browser:

```text
http://localhost:3000
```

Untuk menjalankan build production secara lokal:

```bash
npm run build
npm start
```

## Akun Demo

Untuk mencoba aplikasi tanpa membuat workspace baru secara manual, masuk melalui fitur
**Masuk ke Akun Demo (demo@saturia.io)** pada halaman autentikasi. Akun demo berisi contoh data
dan beberapa workspace yang dapat digunakan untuk percobaan.

Perintah berikut mengisi atau memulihkan data demo tanpa menghapus data lain:

```bash
npm run db:seed
```

Gunakan akun demo hanya untuk pengujian, bukan untuk menyimpan data rahasia atau data operasional nyata.

## Perintah yang Tersedia

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Menjalankan frontend dan API dalam mode development |
| `npm run build` | Membuat build frontend production ke folder `dist` |
| `npm start` | Menjalankan server mode production |
| `npm run lint` | Memeriksa tipe TypeScript |
| `npm run db:migrate` | Membuat atau memperbarui tabel PostgreSQL |
| `npm run db:schema` | Menampilkan skema SQL |
| `npm run db:stats` | Menampilkan jumlah data pada setiap tabel |
| `npm run db:seed` | Mengisi atau memulihkan data demo |
| `npm run db:import -- [file] [--replace]` | Mengimpor data dari JSON lama |

## Penggunaan Singkat

1. Daftar atau masuk ke SATURIA.
2. Lengkapi profil dan buat workspace pertama.
3. Pilih modul sesuai kebutuhan workspace.
4. Tambah data, kelola tugas atau transaksi, dan pantau ringkasan pada dasbor.
5. Pindah workspace atau buat workspace baru melalui menu workspace.
