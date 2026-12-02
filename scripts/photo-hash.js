const { createHash } = require('node:crypto');

module.exports = function createPhotoHash(alt) {
  return createHash('sha1').update(alt).digest('hex').substring(0, 6);
};
