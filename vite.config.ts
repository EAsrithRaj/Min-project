import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    fs: {
      // Keep Vite's default exclusions when extending the list. Only the
      // approved derivatives in src/assets belong in a browser.
      deny: [
        '.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**',
        '**/assets/photographs/**', '**/assets/project-imagery/**', '**/.cache/busts/**',
      ],
    },
  },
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
