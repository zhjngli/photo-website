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
      src: '/photos/photo.jpg',
      webpSrc: '/photos/photo.webp',
      width: 267.4
    })
  );
  const imageElement = markup.match(/<img\b[^>]*>/)?.[0];

  assert.ok(imageElement, 'expected an img element');
  assert.match(imageElement, /\bwidth="267"/);
  assert.match(imageElement, /\bheight="400"/);
});
