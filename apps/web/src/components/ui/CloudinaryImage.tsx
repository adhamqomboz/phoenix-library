import Image, { type ImageProps } from "next/image";

/**
 * Optimizes Cloudinary URLs (`f_auto,q_auto`) automatically while keeping local
 * `/images/...` assets and non-Cloudinary URLs working seamlessly.
 */
export function optimizeCloudinaryUrl(src: string, width?: number): string {
  if (!src.includes("res.cloudinary.com") || !src.includes("/image/upload/")) {
    return src;
  }
  const transforms = ["f_auto", "q_auto", ...(width ? [`w_${width}`, "c_limit"] : [])].join(",");
  return src.replace("/image/upload/", `/image/upload/${transforms}/`);
}

interface CloudinaryImageProps extends Omit<ImageProps, "src"> {
  src: string;
  optimizeWidth?: number;
}

export function CloudinaryImage({ src, optimizeWidth, alt, ...props }: CloudinaryImageProps) {
  const finalSrc = optimizeCloudinaryUrl(src, optimizeWidth);
  return <Image src={finalSrc} alt={alt} {...props} />;
}
