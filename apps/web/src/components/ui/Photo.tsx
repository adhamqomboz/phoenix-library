import Image, { type ImageProps } from "next/image";

import { optimizeCloudinaryUrl } from "./CloudinaryImage";

type PhotoProps = Omit<ImageProps, "src" | "alt" | "width" | "height" | "fill"> & {
  src: string;
  alt: string;
  /** How wide the photo renders, e.g. "(min-width: 1024px) 25vw, 50vw". Drives the srcset. */
  sizes: string;
  /** Intrinsic size of the source. The library photos are 3:2; CSS sets the rendered box. */
  width?: number;
  height?: number;
};

/**
 * Every content photo goes through here.
 * - Library photos in /public/images: Next serves resized WebP from a responsive srcset.
 * - Cloudinary uploads: Cloudinary resizes and picks the format (`f_auto,q_auto,w_…`),
 *   so Next does not optimise them a second time.
 * - Any other URL is passed through untouched.
 * Lazy by default; pass `preload` and `loading="eager"` for the LCP photo.
 */
export function Photo({ src, alt, sizes, width = 1200, height = 800, ...props }: PhotoProps) {
  const isLocal = src.startsWith("/");
  const isCloudinary = src.includes("res.cloudinary.com");
  const finalSrc = isCloudinary ? optimizeCloudinaryUrl(src, width) : src;

  return (
    <Image
      src={finalSrc}
      alt={alt}
      width={width}
      height={height}
      sizes={sizes}
      unoptimized={!isLocal}
      {...props}
    />
  );
}
