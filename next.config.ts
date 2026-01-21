import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  sassOptions: {
    // Sass @import 사용 시 발생하는 deprecated 경고를 억제 (템플릿 SCSS 일괄 로드용)
    silenceDeprecations: ["import"],
  },
};

export default nextConfig;
