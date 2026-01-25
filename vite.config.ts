import path from 'path';
import { readFileSync } from 'fs';
import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8'));
  const apiKey = env.VITE_GEMINI_API_KEY || env.VITE_API_KEY || env.API_KEY || env.GEMINI_API_KEY || '';
  const port = Number(env.VITE_DEV_SERVER_PORT || 3000);
  const host = env.VITE_DEV_SERVER_HOST || '0.0.0.0';
  return {
    server: {
      port: Number.isFinite(port) ? port : 3000,
      host,
      proxy: {
        '/api/glm/tts': {
          target: 'https://open.bigmodel.cn',
          changeOrigin: true,
          secure: true,
          rewrite: (path) => path.replace(/^\/api\/glm\/tts/, '/api/paas/v4/audio/speech'),
        },
        '/api/qwen/tts': {
          target: 'https://dashscope.aliyuncs.com',
          changeOrigin: true,
          secure: true,
          rewrite: (path) => path.replace(/^\/api\/qwen\/tts/, '/api/v1/services/aigc/multimodal-generation/generation'),
        },
      },
    },
    plugins: [vue()],
    define: {
      'process.env.API_KEY': JSON.stringify(apiKey),
      'process.env.GEMINI_API_KEY': JSON.stringify(apiKey),
      __APP_VERSION__: JSON.stringify(pkg.version || '1.0.0-beta'),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
      },
    },
  };
});
