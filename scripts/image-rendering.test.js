const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');
const test = require('node:test');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { transformFileSync } = require('@babel/core');

const componentPath = path.resolve(__dirname, '../src/components/image/index.tsx');
const compiledComponent = transformFileSync(componentPath).code;
const imageModule = new Module(componentPath, module);
imageModule.filename = componentPath;
imageModule.paths = Module._nodeModulePaths(path.dirname(componentPath));
imageModule._compile(compiledComponent, componentPath);
const Image = imageModule.exports.default;

test('renders intrinsic width and height on the image element', () => {
  const markup = renderToStaticMarkup(
    React.createElement(Image, {
      alt: 'A photo',
      height: 400.2,
      imageStyle: 'image',
      pictureStyle: 'picture',
      sizes: '267px',
      src: '/photos/photo.jpg',
      webpSrc: '/photos/photo.webp',
      webpSrcSet: '/photos/photo-640.webp 640w, /photos/photo.webp 2048w',
      width: 267.4
    })
  );
  const imageElement = markup.match(/<img\b[^>]*>/)?.[0];
  const webpSource = markup.match(/<source\b[^>]*type="image\/webp"[^>]*>/)?.[0];

  assert.ok(imageElement, 'expected an img element');
  assert.ok(webpSource, 'expected a WebP source element');
  assert.match(imageElement, /\bwidth="267"/);
  assert.match(imageElement, /\bheight="400"/);
  assert.match(webpSource, /srcSet="\/photos\/photo-640\.webp 640w, \/photos\/photo\.webp 2048w"/);
  assert.match(webpSource, /sizes="267px"/);
});
