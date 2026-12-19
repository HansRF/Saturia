// Membundel API Express menjadi SATU file JavaScript (api/index.js) untuk Vercel Function.
// Alasannya: kode server memakai import berakhiran .ts; bundel JS murni menghindari masalah
// kompilasi TypeScript/ESM di runtime Vercel.
// Jalankan ulang (npm run build:api) dan commit api/index.js setiap kali kode di server/ berubah.
import { build } from 'esbuild';

await build({
  entryPoints: ['server/vercel-entry.ts'],
  outfile: 'api/index.js',
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'esm',
  external: ['pg-native'],
  banner: {
    js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);",
  },
  legalComments: 'none',
  logLevel: 'info',
});
