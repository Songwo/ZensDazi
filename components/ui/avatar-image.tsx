"use client";

import Image, { type ImageLoader } from "next/image";

import { cn } from "@/lib/utils";

const passthroughLoader: ImageLoader = ({ src }) => src;

export function AvatarImage({
  src,
  alt,
  fallback,
  className,
  imageClassName,
  sizes = "64px"
}: {
  src?: string | null;
  alt: string;
  fallback: string;
  className?: string;
  imageClassName?: string;
  sizes?: string;
}) {
  return (
    <div className={cn("relative overflow-hidden", className)}>
      {src ? (
        <Image
          fill
          alt={alt}
          src={src}
          sizes={sizes}
          loader={passthroughLoader}
          unoptimized
          className={cn("object-cover", imageClassName)}
        />
      ) : (
        <span>{fallback}</span>
      )}
    </div>
  );
}
