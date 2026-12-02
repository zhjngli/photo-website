const RESPONSIVE_WIDTHS = [640, 1280];

function getResponsiveWidths(sourceWidth) {
  return RESPONSIVE_WIDTHS.filter((width) => width < sourceWidth);
}

function buildSrcSet(candidates) {
  return candidates
    .slice()
    .sort((left, right) => left.width - right.width)
    .map(({ src, width }) => `${src} ${width}w`)
    .join(', ');
}

module.exports = { buildSrcSet, getResponsiveWidths };
