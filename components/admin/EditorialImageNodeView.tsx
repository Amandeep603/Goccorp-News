"use client";

import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import type { EditorialImageAlign, EditorialImageSize } from "./EditorialImageExtension";

const SIZE_CLASSES: Record<EditorialImageSize, string> = {
  small: "max-w-xs",
  medium: "max-w-md",
  large: "max-w-2xl",
  full: "max-w-full w-full",
};

const ALIGN_CLASSES: Record<EditorialImageAlign, string> = {
  left: "mr-auto",
  center: "mx-auto",
  right: "ml-auto",
  full: "w-full mx-auto",
};

export default function EditorialImageNodeView({
  node,
  selected,
  updateAttributes,
  deleteNode,
}: NodeViewProps) {
  const src = String(node.attrs.src || "");
  const alt = String(node.attrs.alt || "");
  const caption = node.attrs.caption ? String(node.attrs.caption) : "";
  const credit = node.attrs.credit ? String(node.attrs.credit) : "";
  const align = (node.attrs.align || "center") as EditorialImageAlign;
  const size = (node.attrs.size || "large") as EditorialImageSize;

  const sizeClass = align === "full" ? SIZE_CLASSES.full : SIZE_CLASSES[size] || SIZE_CLASSES.large;
  const alignClass = ALIGN_CLASSES[align] || ALIGN_CLASSES.center;

  const openEditorForSelectedImage = () => {
    window.dispatchEvent(
      new CustomEvent("govcorp-edit-inline-image", {
        detail: {
          src,
          alt,
          caption,
          credit,
          align,
          size,
        },
      })
    );
  };

  return (
    <NodeViewWrapper className="my-4 not-prose">
      <figure
        className={`relative rounded-xl border transition-all bg-gray-50 p-2 ${sizeClass} ${alignClass} ${
          selected ? "border-navy ring-2 ring-navy/30 shadow-md" : "border-gray-200"
        }`}
      >
        {/* Contextual Quick Toolbar on Selection */}
        {selected && (
          <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5 rounded-lg bg-navy px-2.5 py-1.5 text-[11px] text-white shadow-sm">
            <div className="flex items-center gap-1">
              <span className="text-white/70 mr-1 font-medium">Align:</span>
              {(["left", "center", "right", "full"] as const).map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => updateAttributes({ align: a, ...(a === "full" ? { size: "full" } : {}) })}
                  className={`px-1.5 py-0.5 rounded capitalize cursor-pointer ${
                    align === a ? "bg-saffron text-white font-bold" : "hover:bg-white/15"
                  }`}
                >
                  {a}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <span className="text-white/70 mr-1 font-medium">Size:</span>
              {(["small", "medium", "large", "full"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => updateAttributes({ size: s })}
                  className={`px-1.5 py-0.5 rounded uppercase text-[10px] cursor-pointer ${
                    size === s ? "bg-saffron text-white font-bold" : "hover:bg-white/15"
                  }`}
                >
                  {s === "small" ? "S" : s === "medium" ? "M" : s === "large" ? "L" : "Full"}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={openEditorForSelectedImage}
                className="px-2 py-0.5 rounded bg-white text-navy font-semibold hover:bg-gray-100 cursor-pointer"
              >
                Edit / Replace
              </button>
              <button
                type="button"
                onClick={deleteNode}
                className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-700 text-white font-semibold cursor-pointer"
              >
                Remove
              </button>
            </div>
          </div>
        )}

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          onClick={openEditorForSelectedImage}
          title="Click to select or edit image details"
          className="w-full h-auto rounded-lg object-cover max-h-[480px] cursor-pointer"
        />

        {(caption || credit || !alt) && (
          <figcaption className="mt-1.5 px-1 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
            <span>
              {caption}
              {caption && credit ? " — " : ""}
              {credit && <span className="font-medium text-gray-500">Credit: {credit}</span>}
            </span>
            {!alt && (
              <button
                type="button"
                onClick={openEditorForSelectedImage}
                className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded hover:bg-amber-100 cursor-pointer"
              >
                + Add Alt Text
              </button>
            )}
          </figcaption>
        )}
      </figure>
    </NodeViewWrapper>
  );
}
