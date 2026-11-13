"use client";

type LoaderArgs = { src: string; width: number; quality?: number };

export default function imageLoader({ src, width }: LoaderArgs): string {
  if (src.startsWith("https://res.cloudinary.com/") && src.includes("/image/upload/")) {
    return src.replace("/image/upload/", `/image/upload/f_auto,q_auto,c_limit,w_${width}/`);
  }
  if (src.startsWith("https://images.unsplash.com/")) {
    const sep = src.includes("?") ? "&" : "?";
    return `${src}${sep}w=${width}&auto=format&q=75`;
  }
  return src;
}

