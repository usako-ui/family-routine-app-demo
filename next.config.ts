import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

// 親フォルダに別の package-lock がある場合でも、このアプリ（routine-app）を Turbopack のルートに固定する
const projectRoot = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  turbopack: {
    root: projectRoot,
  },
};

export default nextConfig;
