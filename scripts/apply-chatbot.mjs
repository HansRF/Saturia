// Menyambungkan chatbot ke kode yang sudah ada dengan menambah baris seperlunya.
// Aman dijalankan berulang (idempoten) dan bisa membaca file berakhir baris Windows (CRLF) maupun Linux (LF).
// Jalankan dari folder utama proyek:  node scripts/apply-chatbot.mjs
import fs from 'node:fs';

let failed = false;
const log = (m) => console.log(m);
const eolOf = (s) => (s.includes('\r\n') ? '\r\n' : '\n');

function patch(file, label, already, fn, hint) {
  if (!fs.existsSync(file)) { log(`GAGAL  ${file} tidak ditemukan. Jalankan skrip ini dari folder utama proyek.`); failed = true; return; }
  const src = fs.readFileSync(file, 'utf8');
  if (src.includes(already)) { log(`SUDAH  ${file}: ${label}`); return; }
  const out = fn(src, eolOf(src));
  if (out === null) { log(`GAGAL  ${file}: ${label} (${hint}). Tambahkan manual, lihat CHATBOT.md.`); failed = true; return; }
  fs.writeFileSync(file, out, 'utf8');
  log(`OK     ${file}: ${label}`);
}

// Sisipkan teks sebelum BARIS yang memuat `needle` (kemunculan terakhir bila last=true).
function insertBeforeLine(src, needle, text, eol, last = false) {
  const i = last ? src.lastIndexOf(needle) : src.indexOf(needle);
  if (i < 0) return null;
  const lineStart = src.lastIndexOf('\n', i) + 1;
  return src.slice(0, lineStart) + text.replace(/\n/g, eol) + src.slice(lineStart);
}

// 1) server/routes.ts
patch('server/routes.ts', 'import registerChatRoutes', "import { registerChatRoutes } from './chat.ts';",
  (s, eol) => insertBeforeLine(s, "import { getAllowedRolesForWorkspace,", "import { registerChatRoutes } from './chat.ts';\n", eol),
  'baris import getAllowedRolesForWorkspace tidak ditemukan');
patch('server/routes.ts', 'daftarkan rute chat', 'registerChatRoutes(router);',
  (s, eol) => insertBeforeLine(s, "app.use('/api', router);", "  // Chatbot asisten AI (Gemini)\n  registerChatRoutes(router);\n\n", eol, true),
  "baris app.use('/api', router); tidak ditemukan");

// 2) src/components/AppShell.tsx
patch('src/components/AppShell.tsx', 'import ChatWidget', "import { ChatWidget } from './ChatWidget.tsx';",
  (s, eol) => insertBeforeLine(s, "import { ModalDialog } from './MotionPrimitives.tsx';", "import { ChatWidget } from './ChatWidget.tsx';\n", eol),
  'baris import ModalDialog tidak ditemukan');
patch('src/components/AppShell.tsx', 'pasang <ChatWidget />', '<ChatWidget ',
  (s, eol) => {
    // Penutup komponen: "    </div>", "  );", "}" (kemunculan terakhir di file)
    const re = /\r?\n    <\/div>\r?\n  \);\r?\n\}/g;
    let m, last = null;
    while ((m = re.exec(s)) !== null) last = m;
    if (!last) return null;
    const add = eol + eol + '      <ChatWidget workspaceId={activeWorkspace.id} workspaceName={activeWorkspace.name} />';
    return s.slice(0, last.index) + add + s.slice(last.index);
  },
  'penutup komponen tidak dikenali');

// 3) .env.example (hanya menambah contoh, tidak menyentuh .env asli)
patch('.env.example', 'tambah GEMINI_MODEL', 'GEMINI_MODEL',
  (s, eol) => s.replace(/\s*$/, eol) +
    ('\n# GEMINI_MODEL: nama model Gemini untuk chatbot (opsional). Cek daftar terbaru di\n# https://ai.google.dev/gemini-api/docs/models . Bawaan: gemini-3.8-flash\nGEMINI_MODEL=gemini-3.8-flash\n').replace(/\n/g, eol),
  'gagal menambah');

log(failed ? '\nAda langkah yang gagal. Baca pesan di atas.' : '\nSelesai. Lanjut: npm run build:api  lalu  npm run dev');
process.exitCode = failed ? 1 : 0;
