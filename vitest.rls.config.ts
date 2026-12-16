import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

/** Testes de RLS: só contra o Supabase local (supabase start). Nunca contra produção. */
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./', import.meta.url)) } },
  test: { include: ['tests/rls/**/*.test.ts'], environment: 'node', testTimeout: 30000, hookTimeout: 60000, fileParallelism: false },
});
