import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import EditorialImageNodeView from "./EditorialImageNodeView";

export type EditorialImageAlign = "left" | "center" | "right" | "full";
export type EditorialImageSize = "small" | "medium" | "large" | "full";

export interface EditorialImageAttributes {
  src: string;
  alt?: string;
  title?: string | null;
  caption?: string | null;
  credit?: string | null;
  align?: EditorialImageAlign;
  size?: EditorialImageSize;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    editorialImage: {
      setImage: (options: EditorialImageAttributes) => ReturnType;
      updateEditorialImage: (options: Partial<EditorialImageAttributes>) => ReturnType;
    };
  }
}

function normalizeAlign(raw: string | null | undefined): EditorialImageAlign {
  if (raw === "left" || raw === "right" || raw === "full") return raw;
  return "center";
}

function normalizeSize(raw: string | null | undefined): EditorialImageSize {
  if (raw === "small" || raw === "medium" || raw === "full") return raw;
  return "large";
}

/**
 * Editorial image extension preserving full compatibility with legacy `<img>` HTML
 * while supporting structured `<figure>` captions, credits, alignment, and size controls.
 */
export const EditorialImageExtension = Node.create({
  name: "image",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      src: { default: "" },
      alt: { default: "" },
      title: { default: null },
      caption: { default: null },
      credit: { default: null },
      align: { default: "center" },
      size: { default: "large" },
    };
  },

  parseHTML() {
    return [
      {
        tag: "figure[data-editorial-image]",
        priority: 60,
        getAttrs: (node) => {
          if (typeof node === "string") return false;
          const fig = node as HTMLElement;
          const img = fig.querySelector("img");
          const src = img?.getAttribute("src") || "";
          if (!src) return false;
          const alt = img?.getAttribute("alt") || "";
          const title = img?.getAttribute("title") || null;
          const caption =
            fig.getAttribute("data-caption") ||
            fig.querySelector("figcaption")?.textContent?.trim() ||
            null;
          const credit = fig.getAttribute("data-credit") || null;
          const align = normalizeAlign(fig.getAttribute("data-align"));
          const size = normalizeSize(fig.getAttribute("data-size"));
          return { src, alt, title, caption, credit, align, size };
        },
      },
      {
        tag: "img[src]",
        priority: 50,
        getAttrs: (node) => {
          if (typeof node === "string") return false;
          const img = node as HTMLElement;
          const src = img.getAttribute("src") || "";
          if (!src) return false;
          return {
            src,
            alt: img.getAttribute("alt") || "",
            title: img.getAttribute("title") || null,
            caption: img.getAttribute("data-caption") || null,
            credit: img.getAttribute("data-credit") || null,
            align: normalizeAlign(img.getAttribute("data-align")),
            size: normalizeSize(img.getAttribute("data-size")),
          };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    const src = String(HTMLAttributes.src || "");
    const alt = String(HTMLAttributes.alt || "");
    const title = HTMLAttributes.title ? String(HTMLAttributes.title) : null;
    const caption = HTMLAttributes.caption ? String(HTMLAttributes.caption).trim() : "";
    const credit = HTMLAttributes.credit ? String(HTMLAttributes.credit).trim() : "";
    const align = normalizeAlign(HTMLAttributes.align);
    const size = normalizeSize(HTMLAttributes.size);

    const figureClasses = [
      "govcorp-figure",
      `govcorp-align-${align}`,
      `govcorp-size-${size}`,
    ].join(" ");

    const imgAttrs: Record<string, string> = {
      src,
      alt,
      loading: "lazy",
      class: "govcorp-figure-img",
    };
    if (title) imgAttrs.title = title;

    const captionLabel = [caption, credit ? `Credit: ${credit}` : ""]
      .filter(Boolean)
      .join(" — ");

    if (captionLabel) {
      return [
        "figure",
        mergeAttributes({
          "data-editorial-image": "true",
          "data-align": align,
          "data-size": size,
          ...(caption ? { "data-caption": caption } : {}),
          ...(credit ? { "data-credit": credit } : {}),
          class: figureClasses,
        }),
        ["img", imgAttrs],
        ["figcaption", { class: "govcorp-figcaption" }, captionLabel],
      ];
    }

    return [
      "figure",
      mergeAttributes({
        "data-editorial-image": "true",
        "data-align": align,
        "data-size": size,
        class: figureClasses,
      }),
      ["img", imgAttrs],
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(EditorialImageNodeView);
  },

  addCommands() {
    return {
      setImage:
        (options: EditorialImageAttributes) =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            attrs: {
              src: options.src,
              alt: options.alt || "",
              title: options.title || null,
              caption: options.caption || null,
              credit: options.credit || null,
              align: normalizeAlign(options.align),
              size: normalizeSize(options.size),
            },
          });
        },
      updateEditorialImage:
        (options: Partial<EditorialImageAttributes>) =>
        ({ commands }) => {
          return commands.updateAttributes(this.name, options);
        },
    };
  },
});

export default EditorialImageExtension;
