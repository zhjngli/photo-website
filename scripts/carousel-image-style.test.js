const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const stylesheetPath = path.resolve(__dirname, '../src/components/carousel/style.module.scss');
const stylesheet = fs.readFileSync(stylesheetPath, 'utf8');
const imageRule = stylesheet.match(/\.image\s*\{([^}]*)\}/)?.[1];

test('carousel image preserves its intrinsic aspect ratio while fitting the frame', () => {
  assert.ok(imageRule, 'expected a carousel image style rule');
  assert.match(imageRule, /\bwidth:\s*auto\s*;/);
  assert.match(imageRule, /\bheight:\s*auto\s*;/);
  assert.match(imageRule, /\bmax-width:\s*100%\s*;/);
  assert.match(imageRule, /\bmax-height:\s*100%\s*;/);
});
