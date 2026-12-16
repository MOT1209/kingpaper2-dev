import {defineConfig} from 'vite'
export default defineConfig({
  build: {rollupOptions: {input: 'index.html'}},
  test: {globals: true, environment: 'node'}
})
