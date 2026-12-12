const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');
const test = require('node:test');
const React = require('react');
const { transformFileSync } = require('@babel/core');

const componentPath = path.resolve(__dirname, '../src/components/gallery/index.tsx');
const photos = [
  {
    alt: 'A portrait',
    height: 2048,
    src: '/photos/portrait.jpg',
    webpSrc: '/photos/portrait.webp',
    webpSrcSet: '/photos/portrait-640.webp 640w, /photos/portrait.webp 1365w',
    width: 1365
  }
];

function MockGallery() {
  return null;
}

const mocks = new Map([
  ['react-photo-gallery', { __esModule: true, default: MockGallery }],
  ['../../photos', { __esModule: true, default: photos }],
  ['../../theme/common.module.scss', { __esModule: true, default: { unselectable: 'unselectable' } }],
  ['../../theme/dimensions', { photoGalleryMargin: 4, photoGalleryRowHeight: 400, screenReactiveWidth: 600 }],
  ['../analyticsContent', { __esModule: true, default: (Component) => Component }],
  ['../footer', { __esModule: true, default: function Footer() {} }],
  ['../analyticsContent/types', {}],
  ['./galleryImage', { __esModule: true, default: function GalleryImage() {} }],
  ['react-fade-in', { __esModule: true, default: 'div' }]
]);

const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (parent?.filename === componentPath && mocks.has(request)) {
    return mocks.get(request);
  }
  return originalLoad.call(this, request, parent, isMain);
};

let PhotoGallery;
try {
  const compiledComponent = transformFileSync(componentPath).code;
  const galleryModule = new Module(componentPath, module);
  galleryModule.filename = componentPath;
  galleryModule.paths = Module._nodeModulePaths(path.dirname(componentPath));
  galleryModule._compile(compiledComponent, componentPath);
  PhotoGallery = galleryModule.exports.default;
} finally {
  Module._load = originalLoad;
}

function findElement(element, type) {
  if (!React.isValidElement(element)) return undefined;
  if (element.type === type) return element;

  for (const child of React.Children.toArray(element.props.children)) {
    const found = findElement(child, type);
    if (found) return found;
  }
  return undefined;
}

test('gallery layout receives copies and cannot overwrite carousel photo dimensions', () => {
  global.window = { innerWidth: 1406 };
  const galleryPage = new PhotoGallery({});
  const galleryElement = findElement(galleryPage.render(), MockGallery);

  assert.ok(galleryElement, 'expected the photo gallery component');
  assert.notStrictEqual(galleryElement.props.photos, photos);
  assert.notStrictEqual(galleryElement.props.photos[0], photos[0]);

  galleryElement.props.photos[0].width = 569;
  galleryElement.props.photos[0].height = 380;

  assert.equal(photos[0].width, 1365);
  assert.equal(photos[0].height, 2048);
});
