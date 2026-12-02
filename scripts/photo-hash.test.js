const assert = require('node:assert/strict');
const test = require('node:test');

const createPhotoHash = require('./photo-hash');

const stablePhotoHashes = [
  ['down the stairs', '118a4b'],
  ['impressionism', '68aeab'],
  ['fan ho tribute', 'd739b0'],
  ['calm birds', '3743f2'],
  ['smoke break', '64a38f'],
  ['christchurch', 'db88da'],
  ['paris underground', '389c15'],
  ['vigilante', '699cd2'],
  ['rush hour', '95eff7'],
  ['working tears', '55e3bb'],
  ['open', '5fc7e3'],
  ['seoul ddp', 'e23830'],
  ['angel wings', 'c6cbc1'],
  ['budapest winter', 'b4e51a'],
  ['fireworks', 'a85f18'],
  ['seoul ddp inside', '31868b'],
  ['metlife', '59d5ca'],
  ['misted abstract', '40fbbd'],
  ['eyes blocked', '8b5d5e'],
  ['venice skate', '7864a6'],
  ['hollywood', 'c1fb95'],
  ['clouds', '9fdffc']
];

test('photo hashes preserve existing carousel route identifiers', () => {
  for (const [alt, expectedHash] of stablePhotoHashes) {
    assert.equal(createPhotoHash(alt), expectedHash, `hash changed for ${alt}`);
  }
});
