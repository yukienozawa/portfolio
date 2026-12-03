import { defineConfig, configDefaults } from 'vitest/config';

export default defineConfig({
  test: {
    // npm run build が作る build/ の中のテストファイル（変換後のJS）を拾わない
    exclude: [...configDefaults.exclude, '**/build/**'],
  },
});