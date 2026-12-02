const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { createServiceWorkerSource, splitAssets } = require('./service-worker-template');

const distDir = path.resolve(__dirname, '..', 'dist');
const cachePrefix = 'photo-website';
const imageCacheName = `${cachePrefix}-images-v1`;

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      return walk(fullPath);
    }

    return [fullPath];
  });
}

function toPublicPath(filePath) {
  return `/${path.relative(distDir, filePath).split(path.sep).join('/')}`;
}

const files = walk(distDir)
  .filter((filePath) => !filePath.endsWith('service-worker.js'))
  .sort();
const fileUrls = files.map(toPublicPath);
const { imageUrls, shellUrls: shellAssetUrls } = splitAssets(fileUrls);
const shellUrls = Array.from(new Set(['/', '/index.html', ...shellAssetUrls]));
const shellFiles = files.filter((filePath) => shellAssetUrls.includes(toPublicPath(filePath)));

const versionHash = crypto.createHash('sha1');
versionHash.update(JSON.stringify(shellUrls));
shellFiles.forEach((filePath) => {
  versionHash.update(fs.readFileSync(filePath));
});
const shellCacheName = `${cachePrefix}-shell-${versionHash.digest('hex').slice(0, 12)}`;
const serviceWorkerContents = createServiceWorkerSource({
  cachePrefix,
  imageCacheName,
  imageUrls,
  shellCacheName,
  shellUrls
});

fs.writeFileSync(path.join(distDir, 'service-worker.js'), serviceWorkerContents);
console.log(
  `Wrote dist/service-worker.js with ${shellUrls.length} shell URLs and ${imageUrls.length} background image URLs`
);
