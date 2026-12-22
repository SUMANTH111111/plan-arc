import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base: './' ensures asset links work cleanly on GitHub Pages subpaths.
export default defineConfig({
  base: './',
  plugins: [react()],
});
