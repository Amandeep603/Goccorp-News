"use client";

import { useState } from "react";
import Image from "next/image";
import ArticleImagePlaceholder from "./ArticleImagePlaceholder";

interface ArticleImageProps {
  src?: string | null;
  alt: string;
  fill?: boolean;
  priority?: boolean;
  sizes?: string;
  className?: string;
  category?: string;
  placeholderIconClassName?: string;
}

export default function ArticleImage({
  src,
  alt,
  fill = true,
  priority = false,
  sizes = "(max-width: 640px) 100vw, 300px",
  className = "object-cover",
  category,
  placeholderIconClassName,
}: ArticleImageProps) {
  const [error, setError] = useState(false);

  const isValid = Boolean(src && src.trim() !== "" && !error);

  if (!isValid) {
    return (
      <ArticleImagePlaceholder
        category={category}
        iconClassName={placeholderIconClassName}
      />
    );
  }

  const isUnoptimized = src!.startsWith("data:");

  return (
    <Image
      src={src!}
      alt={alt}
      fill={fill}
      priority={priority}
      sizes={sizes}
      className={className}
      unoptimized={isUnoptimized}
      onError={() => setError(true)}
    />
  );
}
