import { defineConfig } from 'vite'

// The story site is built into the prototype's public/story folder, so it ships with
// the app on GitHub Pages at  …/easy-buddy/story/
export default defineConfig({
  base: './',
  build: {
    outDir: '../public/story',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1500,
  },
})
