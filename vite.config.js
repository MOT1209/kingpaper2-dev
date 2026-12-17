import {defineConfig} from 'vite'
export default defineConfig({
  // relative paths so the build works on GitHub Pages (/kingpaper2/) and any host
  base: './',
  build: {rollupOptions: {input: 'index.html'}},
  test: {globals: true, environment: 'node'}
})
