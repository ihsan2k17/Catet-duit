import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' → file hasil build pakai alamat relatif, jadi jalan di domain sendiri (Vercel: https://<project>.vercel.app/)
// maupun di subfolder (GitHub Pages: https://<user>.github.io/<nama-repo>/) tanpa ngubah apa-apa di sini.
export default defineConfig({
  base: './',
  plugins: [react()],
  // Baca alias "@/..." dari tsconfig.json (paths): '@/shared/ui/Modal' = 'src/shared/ui/Modal'
  resolve: { tsconfigPaths: true },
});
