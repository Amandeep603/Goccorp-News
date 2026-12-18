"use client";

import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { normalizeAlsoReadLabel } from "@/lib/editorialTools";

export interface AlsoReadEditEventDetail {
  pos?: number;
  label: string;
  title: string;
  href: string;
  openInNewTab?: boolean;
}

export default function AlsoReadNodeView({
  node,
  selected,
  getPos,
  deleteNode,
}: NodeViewProps) {
  const label = normalizeAlsoReadLabel(node.attrs.label as string | undefined);
  const title = String(node.attrs.title || "Untitled related story");
  const href = String(node.attrs.href || "");
  const openInNewTab = Boolean(node.attrs.openInNewTab);

  const handleEdit = () => {
    const pos = typeof getPos === "function" ? getPos() : undefined;
    window.dispatchEvent(
      new CustomEvent<AlsoReadEditEventDetail>("govcorp-edit-also-read", {
        detail: {
          pos,
          label,
          title,
          href,
          openInNewTab,
        },
      })
    );
  };

  return (
    <NodeViewWrapper
      as="div"
      className="my-5 select-none"
      data-editorial-block="also-read"
    >
      <div
        className={`relative govcorp-also-read group transition-all ${
          selected ? "ring-2 ring-navy/40 ring-offset-2" : ""
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <span className="govcorp-also-read-label">{label}</span>
            <p className="govcorp-also-read-link m-0! mt-1! pointer-events-none">
              {title}
            </p>
            {href && (
              <span className="block mt-1 text-[11px] font-mono text-gray-500 truncate">
                {href}
                {openInNewTab ? " • New tab" : ""}
              </span>
            )}
          </div>

          <div
            contentEditable={false}
            className="flex items-center gap-1.5 shrink-0 pt-0.5"
          >
            <button
              type="button"
              onClick={handleEdit}
              className="px-2 py-1 text-[11px] font-semibold text-navy bg-white border border-gray-300 hover:bg-gray-100 rounded cursor-pointer"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => deleteNode()}
              className="px-2 py-1 text-[11px] font-semibold text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded cursor-pointer"
            >
              Remove
            </button>
          </div>
        </div>
      </div>
    </NodeViewWrapper>
  );
}
