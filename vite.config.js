// vite.config.js — Micrositio estático independiente (D-10): rutas relativas porque se publicará
// en una ruta desconocida, y salida autocontenida en dist/.
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    // Íconos SVG pequeños van en línea (menos peticiones); fuentes y logos, como archivos.
    assetsInlineLimit: 4096,
  },
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
});
