// 웹앱(PWA) 빌드: expo export 후 홈 화면 추가용 manifest / iOS 메타 태그를 넣는다.
// 사용: BASE_URL=/shoe-wear node scripts/build-web.mjs   (GitHub Pages 프로젝트 주소 경로)
import { execSync } from 'node:child_process';
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';

const base = (process.env.BASE_URL ?? '').replace(/\/$/, '');
const out = process.env.OUT_DIR ?? 'dist';

execSync(`npx expo export -p web --output-dir ${out}`, {
  stdio: 'inherit',
  env: process.env,
});

copyFileSync('assets/icon.png', `${out}/icon-1024.png`);
writeFileSync(
  `${out}/manifest.webmanifest`,
  JSON.stringify(
    {
      name: '러닝화 수명',
      short_name: '러닝화',
      start_url: `${base}/`,
      scope: `${base}/`,
      display: 'standalone',
      background_color: '#F6F7F9',
      theme_color: '#F6F7F9',
      lang: 'ko',
      icons: [{ src: `${base}/icon-1024.png`, sizes: '1024x1024', type: 'image/png', purpose: 'any' }],
    },
    null,
    2,
  ),
);

const head = `
    <link rel="manifest" href="${base}/manifest.webmanifest" />
    <link rel="apple-touch-icon" href="${base}/icon-1024.png" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-title" content="러닝화" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
    <meta name="theme-color" content="#F6F7F9" />`;
let html = readFileSync(`${out}/index.html`, 'utf8');
html = html
  .replace('<html lang="en">', '<html lang="ko">')
  .replace('shrink-to-fit=no"', 'shrink-to-fit=no, viewport-fit=cover"')
  .replace('</head>', `${head}\n  </head>`);
writeFileSync(`${out}/index.html`, html);
// GitHub Pages: 새로고침 시 하위 경로(/shoe/abc)도 앱이 열리도록
copyFileSync(`${out}/index.html`, `${out}/404.html`);
console.log(`웹앱 빌드 완료 → ${out}/ (base: "${base || '/'}")`);
