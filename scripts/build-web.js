const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const distDir = path.join(root, 'dist');
const publicDir = path.join(root, 'public');

console.log('Building PuerFlix Web App...');
execSync('npx expo export --platform web', { cwd: root, stdio: 'inherit' });

// Copy PWA assets from public/ to dist/
if (fs.existsSync(publicDir)) {
  for (const file of fs.readdirSync(publicDir)) {
    fs.copyFileSync(path.join(publicDir, file), path.join(distDir, file));
  }
}

// Inject PWA meta tags into dist/index.html
const indexPath = path.join(distDir, 'index.html');
if (fs.existsSync(indexPath)) {
  let html = fs.readFileSync(indexPath, 'utf8');
  const pwaTags = [
    '<link rel="manifest" href="/manifest.json" />',
    '<link rel="apple-touch-icon" href="/icon.png" />',
    '<meta name="theme-color" content="#141414" />',
    '<meta name="apple-mobile-web-app-capable" content="yes" />',
    '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />',
    '<meta name="mobile-web-app-capable" content="yes" />',
  ].join('\n    ');

  if (!html.includes('rel="manifest"')) {
    html = html.replace('</head>', `    ${pwaTags}\n  </head>`);
    fs.writeFileSync(indexPath, html, 'utf8');
  }
}

console.log('PuerFlix Web PWA build complete!');
