# SATURIA

SATURIA adalah aplikasi web untuk mengelola produktivitas, operasional UMKM, keuangan, inventaris, jejaring mitra, komunitas, dan analitik dalam satu akun.

Setiap akun dapat memiliki beberapa workspace untuk kebutuhan Personal, Bisnis, Organisasi, atau Komunitas.

## Membuka Aplikasi

Jika aplikasi sudah dipublikasikan, buka alamat web yang diberikan oleh administrator, misalnya `https://aplikasi-saturia.example.com`.

Untuk penggunaan lokal, jalankan aplikasi dengan `npm run dev`, lalu buka `http://localhost:3000`.

## Membuat Akun Baru

1. Buka halaman SATURIA.
2. Pilih **Mulai Gunakan Gratis** atau **Buat Akun**.
3. Isi:
   - Nama lengkap
   - Alamat email
   - Kata sandi minimal 8 karakter
   - Konfirmasi kata sandi
   - Jenis skala kasus atau organisasi
4. Pilih **Buat Akun**.
5. Setelah akun dibuat, lanjutkan ke pengaturan awal workspace.

## Masuk dan Keluar

Untuk masuk:

1. Pilih **Masuk**.
2. Isi email dan kata sandi.
3. Pilih **Ingat saya** jika ingin mempertahankan sesi login.
4. Pilih **Masuk**.

Untuk keluar, buka menu profil atau sisi atas aplikasi, lalu pilih **Keluar**.

Untuk mengubah kata sandi saat masih masuk, buka **Pengaturan Profil** dan isi kata sandi saat ini
serta kata sandi baru. Pemulihan kata sandi lewat email tidak tersedia.

## Mencoba Akun Demo

Pada halaman masuk, pilih **Masuk ke Akun Demo (demo@saturia.io)** untuk membuka simulasi workspace UMKM, Personal, Organisasi, dan Komunitas yang sudah berisi contoh data. Jika baris data demo terhapus, aplikasi memulihkannya saat akun demo dimasuki kembali. Untuk pemulihan manual, jalankan `npm run db:seed`; proses ini menggabungkan data demo dan tidak menghapus data lain.

Gunakan akun demo hanya untuk percobaan. Jangan memasukkan data rahasia atau data operasional nyata ke lingkungan demo.

## Pengaturan Awal Workspace

Saat pertama kali masuk, SATURIA akan memandu Anda melalui empat langkah:

1. Melengkapi profil, kota atau wilayah, dan nomor telepon.
2. Memilih tujuan utama penggunaan.
3. Memilih tipe workspace:
   - **Personal** untuk tugas, target, jadwal, dan keuangan pribadi.
   - **Bisnis** untuk operasional UMKM, inventaris, pesanan, pelanggan, dan keuangan usaha.
   - **Organisasi** untuk departemen, proyek lintas tim, aset, anggaran, dan log audit.
   - **Komunitas** untuk diskusi, anggota, postingan, dan agenda komunitas.
4. Mengisi nama workspace, industri, mata uang, dan deskripsi.

Pilih **Selesaikan** setelah semua data terisi. Workspace pertama akan langsung terbuka.

## Mengelola Workspace

Gunakan menu workspace di sisi kiri atau bagian atas halaman untuk:

- Melihat workspace yang tersedia.
- Berpindah antara workspace.
- Membuat workspace baru.
- Mengubah pengaturan workspace.
- Mengelola anggota dan peran.

Setiap workspace memiliki data yang terpisah. Pastikan nama workspace yang aktif sudah benar sebelum menambah atau mengubah data.

## Modul yang Tersedia

Menu navigasi dapat berbeda sesuai tipe workspace dan hak akses akun.

| Modul | Kegunaan |
| --- | --- |
| Dasbor | Melihat ringkasan tugas, proyek, pesanan, stok, keuangan, anggota, dan aktivitas terbaru. |
| Produktivitas | Mengelola proyek, tugas, deadline, komentar, target, dan pencatatan waktu. |
| Operasional | Mengelola profil bisnis, produk, pelanggan, pemasok, pesanan, dan transaksi operasional. |
| Inventaris | Melihat stok, pergerakan barang, barang dengan stok minimum, dan data produk. |
| Keuangan | Mencatat pemasukan dan pengeluaran, anggaran, serta transaksi keuangan. |
| Jejaring Mitra | Melihat listing, menjelajahi kategori, mengirim permintaan kerja, dan menanggapi proposal mitra. |
| Komunitas | Membuat lingkar komunitas, postingan, acara, anggota, dan diskusi. |
| Analitik 3D | Melihat visualisasi KPI dan tren sesuai tipe workspace. |
| Tim & Pengaturan | Mengubah data workspace, mata uang, anggota, dan peran. |
| Admin Platform | Mengelola pengguna, workspace, komunitas, dan konten untuk Super Admin. |

## Contoh Alur Penggunaan Bisnis

1. Masuk dan pilih workspace bertipe **Bisnis**.
2. Buka **Operasional** untuk mengisi profil bisnis dan menambahkan produk.
3. Tambahkan pelanggan atau pemasok pada modul operasional.
4. Buat pesanan dan perbarui statusnya.
5. Buka **Inventaris** untuk memantau perubahan stok.
6. Buka **Keuangan** untuk mencatat pendapatan dan pengeluaran.
7. Periksa ringkasan dan grafik pada **Dasbor** atau **Analitik 3D**.

## Mengelola Profil

Buka menu profil di bagian atas aplikasi untuk:

- Mengubah nama dan data profil.
- Mengubah judul atau headline.
- Mengubah lokasi dan nomor telepon.
- Melihat atau mengubah paket akses.
- Keluar dari sesi.

## Super Admin

Jika akun Anda memiliki peran Super Admin, menu **Admin Platform** akan tersedia.

Fitur Super Admin meliputi pengelolaan pengguna, status akun, workspace, komunitas, dan konten marketplace sesuai hak akses platform.

Untuk instalasi pertama, akun Super Admin dapat diklaim melalui tab Super Admin pada halaman masuk jika variabel `SATURIA_ADMIN_PASSCODE` belum dikonfigurasi.

## Menjalankan untuk Pengembangan

Persyaratan:

- Node.js
- PostgreSQL
- npm atau Bun

Langkah:

```bash
npm install
```

Salin `.env.example` menjadi `.env`, lalu isi konfigurasi database:

```env
DATABASE_URL=
DATABASE_SSL=false
DATABASE_POOL_MAX=10
SEED_DEMO_DATA=false
```

Jalankan aplikasi:

```bash
npm run dev
```

Saat server dimulai, tabel PostgreSQL diperbarui atau dibuat secara otomatis.

## Perintah Database

| Perintah | Fungsi |
| --- | --- |

| `npm run db:migrate` | Buat/perbarui tabel |
| `npm run db:schema` | Cetak skema SQL (salinan ada di `db/schema.sql`) |
| `npm run db:stats` | Jumlah baris per tabel |
| `npm run db:seed` | Isi/pulihkan data demo tanpa menghapus data lain |
| `npm run db:import -- [file] [--replace]` | Impor dari JSON lama (default `.data/saturia-store.json`) |

## Catatan arsitektur

- `server/db.ts` : skema, koneksi, migrasi, dan penulisan ke PostgreSQL.
- `server/store.ts` : `readStore()` / `mutateStore()` dengan API yang sama seperti sebelumnya,
  sehingga `routes.ts` tidak berubah. Setiap `mutateStore()` = satu transaksi (BEGIN/COMMIT, ROLLBACK bila error).
- Read memakai cache memori yang diperbarui setelah tiap penulisan. Asumsinya **satu instance server**.
  Penulisan tetap aman untuk banyak instance (advisory lock + data dimuat segar di dalam transaksi),
  tetapi cache instance lain baru ikut segar setelah restart atau penulisannya sendiri.
- Urutan array (mis. data terbaru di depan lewat `unshift`) disimpan di kolom `ord`.

## Deploy manual ke Netlify + Neon

Konfigurasi Netlify ada di `netlify.toml`. Aplikasi frontend memakai build Vite yang sudah ada,
sedangkan API Express dijalankan sebagai Netlify Function di `netlify/functions/api.mjs`.

### 1. Siapkan database Neon

1. Buat project PostgreSQL di Neon.
2. Salin connection string **Pooled** (host berisi `-pooler`) untuk aplikasi, serta connection string
   **Direct** untuk migrasi.
3. Jalankan migrasi dari PowerShell lokal menggunakan connection string Direct:

   ```powershell
   $env:DATABASE_URL="<connection-string-direct>"
   $env:DATABASE_SSL="true"
   npm run db:migrate
   ```

### 2. Hubungkan repository ke Netlify

1. Di Netlify pilih **Add new site** → **Import an existing project**, lalu pilih repository SATURIA.
2. Pastikan pengaturan build berikut digunakan (bisa juga dibaca otomatis dari `netlify.toml`):
   - **Base directory:** root repository
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
   - **Functions directory:** `netlify/functions`
3. Tambahkan Environment Variables sebelum deploy.

### 3. Isi Environment Variables

Buka **Site configuration** → **Environment variables** dan tambahkan:

| Key | Value |
| --- | --- |
| `DATABASE_URL` | Connection string Neon **Pooled** |
| `DATABASE_SSL` | `true` |
| `DATABASE_POOL_MAX` | `3` |
| `DB_CACHE` | `false` |
| `SEED_DEMO_DATA` | `false` |
| `GEMINI_API_KEY` | API key Gemini jika fitur AI digunakan |
| `APP_URL` | URL site Netlify, misalnya `https://nama-site.netlify.app` |
| `SATURIA_ADMIN_PASSCODE` | Passcode admin yang kuat, jika digunakan |

Fitur pendaftaran tidak memerlukan konfigurasi email. Jangan memasukkan secret ke source code atau commit
file `.env`. Pastikan scope **Functions** aktif dan pilih environment
**Production**; tambahkan **Deploy previews** jika preview juga perlu mengakses database/API.

### 4. Deploy dan cek

Pilih **Deploy site**. Netlify akan membangun folder `dist` dan Function API. Setelah deploy, buka URL
site dan cek endpoint publik `/api/public/stats`. Perubahan pada `server/` akan dibundel Netlify saat
deploy berikutnya; tidak perlu membuat atau commit bundle `api/index.js`.

Jangan isi `SEED_DEMO_DATA=true` pada database produksi yang berisi data asli.

## Build untuk Production

```bash
npm run build
npm start
```

Pastikan variabel rahasia disimpan melalui environment server atau platform deployment, bukan disimpan langsung pada source code.