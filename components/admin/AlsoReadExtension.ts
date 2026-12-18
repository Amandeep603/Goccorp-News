import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import AlsoReadNodeView from "./AlsoReadNodeView";
import { normalizeAlsoReadLabel, type AlsoReadLabel } from "@/lib/editorialTools";
import { validateSafeHref } from "@/lib/urlSafety";

export interface AlsoReadAttributes {
  label: AlsoReadLabel;
  title: string;
  href: string;
  openInNewTab?: boolean;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    alsoReadBlock: {
      insertAlsoReadBlock: (options: AlsoReadAttributes) => ReturnType;
      updateAlsoReadBlock: (options: Partial<AlsoReadAttributes>) => ReturnType;
    };
  }
}

/**
 * Reusable "ALSO READ / READ MORE / RELATED NEWS" inline editorial callout node.
 * Serializes to semantic sanitized HTML with a crawlable `<a>` headline link.
 */
export const AlsoReadExtension = Node.create({
  name: "alsoReadBlock",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      label: { default: "ALSO READ" satisfies AlsoReadLabel },
      title: { default: "" },
      href: { default: "" },
      openInNewTab: { default: false },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-editorial-block="also-read"]',
        priority: 70,
        getAttrs: (element) => {
          if (typeof element === "string") return false;
          const el = element as HTMLElement;
          const anchor = el.querySelector("a");
          const labelNode = el.querySelector(".govcorp-also-read-label");

          const label = normalizeAlsoReadLabel(
            el.getAttribute("data-label") || labelNode?.textContent
          );
          const rawHref =
            anchor?.getAttribute("href") || el.getAttribute("data-href") || "";
          const hrefCheck = validateSafeHref(rawHref);
          const title = (
            anchor?.textContent ||
            el.getAttribute("data-title") ||
            ""
          ).trim();
          const openInNewTab = anchor?.getAttribute("target") === "_blank";

          if (!title || !hrefCheck.valid || !hrefCheck.url) {
            return false;
          }

          return {
            label,
            title,
            href: hrefCheck.url,
            openInNewTab,
          };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    const label = normalizeAlsoReadLabel(HTMLAttributes.label);
    const title = String(HTMLAttributes.title || "").trim() || "Related Article";
    const hrefCheck = validateSafeHref(String(HTMLAttributes.href || ""));
    const safeHref = hrefCheck.valid && hrefCheck.url ? hrefCheck.url : "/";
    const openInNewTab = Boolean(HTMLAttributes.openInNewTab);

    return [
      "div",
      mergeAttributes({
        "data-editorial-block": "also-read",
        "data-label": label,
        "data-title": title,
        "data-href": safeHref,
        class: "govcorp-also-read not-prose",
      }),
      ["span", { class: "govcorp-also-read-label" }, label],
      [
        "a",
        {
          href: safeHref,
          class: "govcorp-also-read-link",
          ...(openInNewTab ? { target: "_blank", rel: "noopener noreferrer" } : {}),
        },
        title,
      ],
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(AlsoReadNodeView);
  },

  addCommands() {
    return {
      insertAlsoReadBlock:
        (options) =>
        ({ commands }) =>
          commands.insertContent({
            type: this.name,
            attrs: {
              label: normalizeAlsoReadLabel(options.label),
              title: options.title.trim(),
              href: options.href.trim(),
              openInNewTab: Boolean(options.openInNewTab),
            },
          }),
      updateAlsoReadBlock:
        (options) =>
        ({ commands }) =>
          commands.updateAttributes(this.name, {
            ...(options.label !== undefined
              ? { label: normalizeAlsoReadLabel(options.label) }
              : {}),
            ...(options.title !== undefined ? { title: options.title.trim() } : {}),
            ...(options.href !== undefined ? { href: options.href.trim() } : {}),
            ...(options.openInNewTab !== undefined
              ? { openInNewTab: Boolean(options.openInNewTab) }
              : {}),
          }),
    };
  },
});

export default AlsoReadExtension;
