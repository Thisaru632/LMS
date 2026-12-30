import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const eslintConfig = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "private-uploads/**",
      "coverage/**",
      "public/pdf.worker.min.mjs",
    ],
  },
];

export default eslintConfig;
