const fs = require('fs');
const webp = require('webp-converter');
const { imageSize } = require('image-size');
const createPhotoHash = require('./photo-hash');

const photosDir = 'src/assets/photos';
const photosTs = 'src/photos/index.ts';

// Read photos
const photos = fs
  .readdirSync(photosDir, { withFileTypes: true })
  .filter((p) => p.isFile() && p.name.endsWith('.jpg'))
  .reverse()
  .map((p, i) => {
    const name = p.name.split('.');
    const nameWithoutExt = name[0];
    const alt = nameWithoutExt.split('-').slice(2).join(' ');
    const hash = createPhotoHash(alt);
    return {
      alt: alt,
      hash: hash,
      jpegName: p.name,
      jpegImportName: `jpeg${i}`,
      webpName: nameWithoutExt.concat('.webp'),
      webpImportName: `webp${i}`
    };
  });
console.log(`All photos:\n${photos.map(JSON.stringify).join('\n')}\n\n`);

// Convert existing jpegs to webps
console.log(`Converting existing jpegs in ${photosDir} to webps.\n\n`);
webp.grant_permission();
const conversions = photos.map((p) => {
  if (!fs.existsSync(`${photosDir}/${p.webpName}`)) {
    return webp
      .cwebp(`${photosDir}/${p.jpegName}`, `${photosDir}/${p.webpName}`, '-q 90 -metadata all')
      .then((response) => {
        console.log(response);
      });
  }
  return Promise.resolve();
});

// Create content to write
const importStatements = photos
  .map((p) => {
    return `import ${p.jpegImportName} from '../assets/photos/${p.jpegName}';\nimport ${p.webpImportName} from '../assets/photos/${p.webpName}';`;
  })
  .join('\n');
const constants = `
import { PhotoProps } from 'react-photo-gallery';

export type ExtendedPhotoProps = { webpSrc?: string; hash?: string };

const defaultSizes = [
  \`
  (min-width: 480px) 50vw,
  (min-width: 1024px) 33.3vw,
  (max-width: 480px) 90vw
  \`
];
`;

const photosReverseIndex = photos.map((p, i) => `'${p.hash}': ${i}`).join(',\n');

const photosArray = photos
  .map((p) => {
    const dimensions = imageSize(fs.readFileSync(`${photosDir}/${p.jpegName}`));
    return `{
      src: \`\$\{${p.jpegImportName}\}\`,
      webpSrc: \`\$\{${p.webpImportName}\}\`,
      alt: '${p.alt}',
      hash: '${p.hash}',
      sizes: defaultSizes,
      width: ${dimensions.width},
      height: ${dimensions.height}
    }`;
  })
  .join(',');

const content = [
  importStatements,
  constants,
  'export const photosReverseIndex = {',
  photosReverseIndex,
  '} as Record<string, number>;\n',
  'export default [',
  photosArray,
  '] as PhotoProps<ExtendedPhotoProps>[];\n'
].join('\n');

// Write content to photos.ts file after all WebP conversions have succeeded.
console.log(`Writing ${photosTs}:\n\n${content}`);
Promise.all(conversions)
  .then(() => {
    fs.writeFileSync(photosTs, content);
  })
  .catch((err) => {
    console.error(`Error occurred while generating photos: ${err}`);
    process.exitCode = 1;
  });
