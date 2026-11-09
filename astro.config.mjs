import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://techmely.github.io',
  base: '/sosanhxehang/',
  integrations: [preact()],
  vite: {
    plugins: [tailwindcss()],
  },
});
