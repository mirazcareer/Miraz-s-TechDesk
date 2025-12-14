import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [react()],
    define: {
      // Securely map the Vercel env var to the code's process.env usage
      'process.env.API_KEY': JSON.stringify(env.API_KEY)
    }
  }
})