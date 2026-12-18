import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { closeDb, getAppliedOnInit, dbCounts, dbImportAll, dbIsEmpty, getSchemaSql, initDb } from '../server/db.ts';
import { createInitialSeed } from '../server/store.ts';
import type { SaturiaDatabase } from '../server/types.ts';

const [cmd, ...args] = process.argv.slice(2);

const HELP = `Perintah database SATURIA

  npm run db:migrate              Buat/perbarui tabel di PostgreSQL
  npm run db:schema               Cetak skema SQL (untuk disalin ke pgAdmin/DBeaver)
  npm run db:stats                Jumlah baris per tabel
  npm run db:seed                 Isi data demo (hanya bila database masih kosong)
  npm run db:import -- [file]     Impor data dari JSON lama (default .data/saturia-store.json)
                                  tambahkan --replace untuk mengosongkan database dulu
`;

async function main() {
  if (cmd === 'schema') {
    console.log(getSchemaSql());
    return;
  }
  if (!cmd || cmd === 'help') {
    console.log(HELP);
    return;
  }

  await initDb(); // koneksi + migrasi otomatis

  switch (cmd) {
    case 'migrate': {
      const applied = getAppliedOnInit();
      console.log(applied.length ? `Migrasi diterapkan: ${applied.join(', ')}` : 'Skema sudah paling baru.');
      break;
    }
    case 'stats': {
      const counts = await dbCounts();
      for (const [t, n] of Object.entries(counts)) console.log(`${t.padEnd(26)} ${n}`);
      break;
    }
    case 'seed': {
      if (!(await dbIsEmpty())) {
        console.log('Database sudah berisi data. Seed dibatalkan (gunakan db:import --replace bila memang ingin menimpa).');
        break;
      }
      await dbImportAll(createInitialSeed());
      console.log('Data demo dimasukkan. Login: demo@saturia.io / SaturiaDemo2026!');
      break;
    }
    case 'import': {
      const replace = args.includes('--replace');
      const file = args.find((a) => !a.startsWith('--')) ?? '.data/saturia-store.json';
      const raw = await fs.readFile(path.resolve(process.cwd(), file), 'utf8');
      const data = JSON.parse(raw) as SaturiaDatabase;
      const counts = await dbImportAll(data, { replace });
      console.log(`Impor dari ${file} selesai${replace ? ' (database dikosongkan dulu)' : ''}:`);
      for (const [t, n] of Object.entries(counts)) if (n) console.log(`  ${t.padEnd(26)} ${n}`);
      break;
    }
    default:
      console.log(`Perintah tidak dikenal: ${cmd}\n\n${HELP}`);
      process.exitCode = 1;
  }
}

main()
  .catch((err) => {
    console.error('Gagal:', err.message);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
