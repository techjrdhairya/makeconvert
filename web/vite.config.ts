import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// formats.json is shared with the server folder
export default defineConfig({ plugins: [react(), tailwindcss()], server: { fs: { allow: ['..'] } } });
