import React from 'react';
import { PhotoProps } from 'react-photo-gallery';

import { ExtendedPhotoProps } from '../../photos';

type StyledImageProps = PhotoProps<ExtendedPhotoProps> & { pictureStyle: string; imageStyle: string };

class Image extends React.Component<StyledImageProps> {
  render(): React.ReactNode {
    const imageSizes = Array.isArray(this.props.sizes) ? this.props.sizes.join(', ') : this.props.sizes;

    return (
      <picture className={this.props.pictureStyle}>
        <source srcSet={this.props.webpSrcSet || this.props.webpSrc} sizes={imageSizes} type="image/webp" />
        <source srcSet={this.props.src} type="image/jpeg" />
        <img
          loading="lazy"
          src={this.props.src}
          className={this.props.imageStyle}
          alt={this.props.alt}
          width={Math.round(this.props.width)}
          height={Math.round(this.props.height)}
        />
      </picture>
    );
  }
}

export default Image;
