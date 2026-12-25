import type { NextConfig } from 'next';

// PAGES=1 — статическая сборка для GitHub Pages: без серверных маршрутов (файлы .ts), показания берутся из ветки smog-data.
// BASE_PATH — папка на домене. Когда у сайта будет свой домен, она станет пустой.
const pages = process.env.PAGES === '1', basePath = process.env.BASE_PATH ?? '';
const config: NextConfig = {
  trailingSlash: true, basePath, env: { NEXT_PUBLIC_BASE_PATH: basePath, NEXT_PUBLIC_PAGES: pages ? '1' : '' },
  ...(pages ? { output: 'export', pageExtensions: ['tsx'] } : {}),
};
export default config;
