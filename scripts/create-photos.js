const fs = require('fs');
const webp = require('webp-converter');
const { imageSize } = require('image-size');
const createPhotoHash = require('./photo-hash');
const { buildSrcSet, getResponsiveWidths } = require('./photo-variants');

const photosDir = 'src/assets/photos';
const photosTs = 'src/photos/index.ts';
const webpOptions = '-q 90 -metadata all';

const photos = fs
  .readdirSync(photosDir, { withFileTypes: true })
  .filter((photo) => photo.isFile() && photo.name.endsWith('.jpg'))
  .reverse()
  .map((photo, index) => {
    const nameWithoutExt = photo.name.slice(0, -4);
    const alt = nameWithoutExt.split('-').slice(2).join(' ');
    const dimensions = imageSize(fs.readFileSync(`${photosDir}/${photo.name}`));
    const webpVariants = getResponsiveWidths(dimensions.width).map((width) => ({
      width,
      name: `${nameWithoutExt}-${width}.webp`,
      importName: `webp${index}_${width}`
    }));

    return {
      alt,
      dimensions,
      hash: createPhotoHash(alt),
      jpegName: photo.name,
      jpegImportName: `jpeg${index}`,
      nameWithoutExt,
      webpName: `${nameWithoutExt}.webp`,
      webpImportName: `webp${index}`,
      webpVariants
    };
  });

console.log(`All photos:\n${photos.map(JSON.stringify).join('\n')}\n\n`);
console.log(`Converting existing jpegs in ${photosDir} to webps.\n\n`);
webp.grant_permission();

function convertIfMissing(photo, webpName, options) {
  const outputPath = `${photosDir}/${webpName}`;
  if (fs.existsSync(outputPath)) {
    return Promise.resolve();
  }

  return webp.cwebp(`${photosDir}/${photo.jpegName}`, outputPath, options).then((response) => {
    console.log(response);
  });
}

const conversions = photos.flatMap((photo) => [
  convertIfMissing(photo, photo.webpName, webpOptions),
  ...photo.webpVariants.map((variant) =>
    convertIfMissing(photo, variant.name, `${webpOptions} -resize ${variant.width} 0`)
  )
]);

const importStatements = photos
  .flatMap((photo) => [
    `import ${photo.jpegImportName} from '../assets/photos/${photo.jpegName}';`,
    `import ${photo.webpImportName} from '../assets/photos/${photo.webpName}';`,
    ...photo.webpVariants.map((variant) => `import ${variant.importName} from '../assets/photos/${variant.name}';`)
  ])
  .join('\n');
const photosReverseIndex = photos.map((photo, index) => `'${photo.hash}': ${index}`).join(',\n');
const photosArray = photos
  .map((photo) => {
    const candidates = [
      ...photo.webpVariants.map((variant) => ({
        src: `\${${variant.importName}}`,
        width: variant.width
      })),
      { src: `\${${photo.webpImportName}}`, width: photo.dimensions.width }
    ];
    const srcSet = buildSrcSet(candidates);

    return `{
      src: \`\$\{${photo.jpegImportName}\}\`,
      webpSrc: \`\$\{${photo.webpImportName}\}\`,
      webpSrcSet: \`${srcSet}\`,
      alt: '${photo.alt}',
      hash: '${photo.hash}',
      width: ${photo.dimensions.width},
      height: ${photo.dimensions.height}
    }`;
  })
  .join(',');

const content = [
  importStatements,
  "import { PhotoProps } from 'react-photo-gallery';",
  '',
  'export type ExtendedPhotoProps = { webpSrc?: string; webpSrcSet?: string; hash?: string };',
  '',
  'export const photosReverseIndex = {',
  photosReverseIndex,
  '} as Record<string, number>;\n',
  'export default [',
  photosArray,
  '] as PhotoProps<ExtendedPhotoProps>[];\n'
].join('\n');

console.log(`Writing ${photosTs}:\n\n${content}`);
Promise.all(conversions)
  .then(() => {
    fs.writeFileSync(photosTs, content);
  })
  .catch((error) => {
    console.error(`Error occurred while generating photos: ${error}`);
    process.exitCode = 1;
  });
