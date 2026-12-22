import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        // Keep Three's reusable math and geometry independent of WebGL code.
        // Both chunks remain behind the portrait renderer's dynamic import.
        codeSplitting: { groups: [{ name: 'three-core', test: /three[\\/]build[\\/]three\.core\.js$/ }] },
      },
    },
  },
})
