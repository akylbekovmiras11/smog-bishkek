import type { NextConfig } from 'next';

// Сайт собирается в обычные файлы. Если он будет жить не в корне домена, задайте BASE_PATH, например /smog.
const basePath = process.env.BASE_PATH ?? '';
const config: NextConfig = { output: 'export', basePath, trailingSlash: true, env: { NEXT_PUBLIC_BASE_PATH: basePath } };
export default config;
