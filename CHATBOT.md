# Chatbot Asisten SATURIA (Gemini)

Tombol ungu bulat di pojok kanan bawah. Chatbot menjawab pertanyaan tentang workspace aktif
(tugas, proyek, stok, pesanan, keuangan) dan cara memakai SATURIA.

## File
- `server/chat.ts` (baru): rute `POST /api/workspaces/:wid/chat`, konteks data, panggilan Gemini.
- `src/components/ChatWidget.tsx` (baru): tampilan chat.
- `scripts/apply-chatbot.mjs`: menyambungkan keduanya ke `routes.ts` dan `AppShell.tsx`.

## Pasang
1. Salin isi folder ini ke folder proyek (struktur folder sama).
2. Di folder proyek: `node scripts/apply-chatbot.mjs`
3. Buat API key di https://aistudio.google.com ("Get API key"), lalu isi di `.env` (bukan `.env.example`):
   ```
   GEMINI_API_KEY=isi-kunci-kamu
   GEMINI_MODEL=gemini-3.8-flash
   ```
4. `npm run build:api` lalu `npm run dev`, buka aplikasi, klik tombol ungu di kanan bawah.

## Deploy (Vercel)
1. Vercel -> Settings -> Environment Variables: tambah `GEMINI_API_KEY` (centang Sensitive) dan `GEMINI_MODEL`.
2. `npm run build:api`, commit termasuk `api/index.js`, push, lalu Redeploy.

## Kalau skrip gagal, tambahkan manual
`server/routes.ts`:
- tambah `import { registerChatRoutes } from './chat.ts';` di bagian import,
- tepat sebelum `app.use('/api', router);` tambah `registerChatRoutes(router);`

`src/components/AppShell.tsx`:
- tambah `import { ChatWidget } from './ChatWidget.tsx';` di bagian import,
- sebelum `</div>` penutup terakhir komponen tambah
  `<ChatWidget workspaceId={activeWorkspace.id} workspaceName={activeWorkspace.name} />`

## Keamanan dan batasan
- Hanya pengguna login yang menjadi anggota workspace yang bisa memakai.
- Data dikirim ke Google Gemini hanya berupa ringkasan, dan tiap bagian hanya jika peran pengguna punya izin
  membacanya (keuangan, pesanan, dst). Email pengguna, hash sandi, dan token tidak pernah dikirim.
- Chatbot hanya membaca; tidak bisa mengubah data. Riwayat chat tidak disimpan di server.
- Batas: 1000 karakter per pesan, 10 pesan terakhir sebagai konteks, 20 pesan per menit per pengguna
  (batas per instance server, bukan penjaga biaya yang ketat).
- Periksa ketentuan penggunaan data pada paket Gemini yang kamu pakai sebelum memasukkan data pelanggan asli.
- Nama model Gemini sering berubah. Jika muncul "Model Gemini tidak ditemukan", ubah `GEMINI_MODEL`.
