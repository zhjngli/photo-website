const assert = require('node:assert/strict');
const test = require('node:test');
const { buildSrcSet, getResponsiveWidths } = require('./photo-variants');

test('responsive widths never upscale a source image', () => {
  assert.deepEqual(getResponsiveWidths(2048), [640, 1280]);
  assert.deepEqual(getResponsiveWidths(1080), [640]);
  assert.deepEqual(getResponsiveWidths(640), []);
});

test('srcset includes candidates with their actual pixel widths', () => {
  assert.equal(
    buildSrcSet([
      { src: '/photos/photo-640.webp', width: 640 },
      { src: '/photos/photo-1280.webp', width: 1280 },
      { src: '/photos/photo.webp', width: 2048 }
    ]),
    '/photos/photo-640.webp 640w, /photos/photo-1280.webp 1280w, /photos/photo.webp 2048w'
  );
});
