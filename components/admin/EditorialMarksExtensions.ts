import { Extension, Mark, mergeAttributes } from "@tiptap/core";
import TextStyle from "@tiptap/extension-text-style";
import LinkExtension from "@tiptap/extension-link";
import { validateSafeHref } from "@/lib/urlSafety";

export const EDITORIAL_TEXT_COLORS = [
  { label: "Default", value: "" },
  { label: "GovCorp Navy", value: "#0A2463" },
  { label: "Charcoal", value: "#1F2937" },
  { label: "Brand Saffron", value: "#C2410C" },
  { label: "Crimson", value: "#B91C1C" },
  { label: "Forest Green", value: "#15803D" },
  { label: "Slate Gray", value: "#475569" },
] as const;

export const EDITORIAL_HIGHLIGHT_COLORS = [
  { label: "None", value: "" },
  { label: "Soft Yellow", value: "#FEF08A" },
  { label: "Warm Amber", value: "#FDE68A" },
  { label: "Soft Sky", value: "#DBEAFE" },
  { label: "Soft Mint", value: "#DCFCE7" },
] as const;

const SAFE_COLOR_REGEX =
  /^(?:#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))$/i;

function normalizeSafeColor(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!SAFE_COLOR_REGEX.test(trimmed)) return null;
  const lower = trimmed.toLowerCase();
  if (
    lower === "#000" ||
    lower === "#000000" ||
    lower === "rgb(0, 0, 0)" ||
    lower === "#fff" ||
    lower === "#ffffff" ||
    lower === "rgb(255, 255, 255)"
  ) {
    return null;
  }
  return trimmed;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    editorialTextColor: {
      setColor: (color: string) => ReturnType;
      unsetColor: () => ReturnType;
    };
    editorialHighlight: {
      setHighlight: (options?: { color?: string }) => ReturnType;
      toggleHighlight: (options?: { color?: string }) => ReturnType;
      unsetHighlight: () => ReturnType;
    };
    editorialSuperscript: {
      toggleSuperscript: () => ReturnType;
    };
    editorialSubscript: {
      toggleSubscript: () => ReturnType;
    };
    editorialIndent: {
      increaseIndent: () => ReturnType;
      decreaseIndent: () => ReturnType;
    };
  }
}

/**
 * Extends TipTap TextStyle with safe inline `color` support for a restrained
 * editorial palette and Word/Google Docs color preservation.
 */
export const EditorialTextStyleExtension = TextStyle.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      color: {
        default: null,
        parseHTML: (element) => {
          const inline = element.style?.color || element.getAttribute("color");
          return normalizeSafeColor(inline);
        },
        renderHTML: (attributes) => {
          const color = normalizeSafeColor(attributes.color);
          if (!color) return {};
          return { style: `color: ${color}` };
        },
      },
    };
  },

  addCommands() {
    return {
      ...this.parent?.(),
      setColor:
        (color: string) =>
        ({ chain }) => {
          const safe = normalizeSafeColor(color);
          if (!safe) {
            return chain().setMark("textStyle", { color: null }).removeEmptyTextStyle().run();
          }
          return chain().setMark("textStyle", { color: safe }).run();
        },
      unsetColor:
        () =>
        ({ chain }) =>
          chain().setMark("textStyle", { color: null }).removeEmptyTextStyle().run(),
    };
  },
});

export const EditorialHighlightExtension = Mark.create({
  name: "highlight",

  addAttributes() {
    return {
      color: {
        default: "#FEF08A",
        parseHTML: (element) => {
          const bg =
            element.getAttribute("data-color") ||
            element.style?.backgroundColor ||
            (element.tagName === "MARK" ? "#FEF08A" : "");
          return normalizeSafeColor(bg) || (element.tagName === "MARK" ? "#FEF08A" : null);
        },
        renderHTML: (attributes) => {
          const color = normalizeSafeColor(attributes.color) || "#FEF08A";
          return {
            "data-color": color,
            style: `background-color: ${color}`,
          };
        },
      },
    };
  },

  parseHTML() {
    return [
      { tag: "mark" },
      {
        tag: "span[style*='background-color']",
        getAttrs: (el) => {
          if (typeof el === "string") return false;
          const bg = normalizeSafeColor((el as HTMLElement).style?.backgroundColor);
          return bg ? { color: bg } : false;
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "mark",
      mergeAttributes({ class: "govcorp-highlight" }, HTMLAttributes),
      0,
    ];
  },

  addCommands() {
    return {
      setHighlight:
        (options) =>
        ({ commands }) =>
          commands.setMark(this.name, { color: options?.color || "#FEF08A" }),
      toggleHighlight:
        (options) =>
        ({ commands }) =>
          commands.toggleMark(this.name, { color: options?.color || "#FEF08A" }),
      unsetHighlight:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    };
  },
});

export const EditorialSuperscriptExtension = Mark.create({
  name: "superscript",
  excludes: "subscript",

  parseHTML() {
    return [
      { tag: "sup" },
      {
        style: "vertical-align",
        getAttrs: (value) => (value === "super" ? {} : false),
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return ["sup", mergeAttributes(HTMLAttributes), 0];
  },

  addCommands() {
    return {
      toggleSuperscript:
        () =>
        ({ commands }) =>
          commands.toggleMark(this.name),
    };
  },
});

export const EditorialSubscriptExtension = Mark.create({
  name: "subscript",
  excludes: "superscript",

  parseHTML() {
    return [
      { tag: "sub" },
      {
        style: "vertical-align",
        getAttrs: (value) => (value === "sub" ? {} : false),
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return ["sub", mergeAttributes(HTMLAttributes), 0];
  },

  addCommands() {
    return {
      toggleSubscript:
        () =>
        ({ commands }) =>
          commands.toggleMark(this.name),
    };
  },
});

function parseIndentLevel(element: HTMLElement): number {
  const attr = Number(element.getAttribute("data-indent") || "0");
  if (Number.isInteger(attr) && attr >= 1 && attr <= 4) return attr;

  const rawMargin = element.style?.marginLeft || element.style?.paddingLeft || "";
  const match = rawMargin.trim().match(/^(\d+(?:\.\d+)?)(px|rem|em)$/i);
  if (!match) return 0;
  const num = Number(match[1]);
  const px = match[2].toLowerCase() === "px" ? num : num * 16;
  if (px < 12) return 0;
  return Math.min(4, Math.max(1, Math.round(px / 28)));
}

export const EditorialIndentExtension = Extension.create({
  name: "editorialIndent",

  addGlobalAttributes() {
    return [
      {
        types: ["paragraph", "heading", "blockquote"],
        attributes: {
          indent: {
            default: 0,
            parseHTML: (element) => parseIndentLevel(element as HTMLElement),
            renderHTML: (attributes) => {
              const level = Number(attributes.indent || 0);
              if (!level || level < 1) return {};
              return { "data-indent": String(Math.min(4, Math.max(1, level))) };
            },
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      increaseIndent:
        () =>
        ({ editor, tr, state, dispatch }) => {
          if (editor.isActive("bulletList") || editor.isActive("orderedList")) {
            return editor.commands.sinkListItem("listItem");
          }
          const { from, to } = state.selection;
          let changed = false;
          state.doc.nodesBetween(from, to, (node, pos) => {
            if (
              node.type.name === "paragraph" ||
              node.type.name === "heading" ||
              node.type.name === "blockquote"
            ) {
              const current = Number(node.attrs.indent || 0);
              if (current < 4) {
                tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: current + 1 });
                changed = true;
              }
            }
          });
          if (changed && dispatch) dispatch(tr);
          return changed;
        },
      decreaseIndent:
        () =>
        ({ editor, tr, state, dispatch }) => {
          if (editor.isActive("bulletList") || editor.isActive("orderedList")) {
            return editor.commands.liftListItem("listItem");
          }
          const { from, to } = state.selection;
          let changed = false;
          state.doc.nodesBetween(from, to, (node, pos) => {
            if (
              node.type.name === "paragraph" ||
              node.type.name === "heading" ||
              node.type.name === "blockquote"
            ) {
              const current = Number(node.attrs.indent || 0);
              if (current > 0) {
                tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: current - 1 });
                changed = true;
              }
            }
          });
          if (changed && dispatch) dispatch(tr);
          return changed;
        },
    };
  },

  addKeyboardShortcuts() {
    return {
      Tab: () => {
        if (this.editor.isActive("table")) return false;
        return this.editor.commands.increaseIndent();
      },
      "Shift-Tab": () => {
        if (this.editor.isActive("table")) return false;
        return this.editor.commands.decreaseIndent();
      },
    };
  },
});

/**
 * Link extension preserving relative internal links cleanly without forcing
 * `target="_blank"` unless explicitly requested by the editor.
 */
export const EditorialLinkExtension = LinkExtension.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      target: {
        default: null,
        parseHTML: (element) => element.getAttribute("target") || null,
        renderHTML: (attributes) =>
          attributes.target === "_blank" ? { target: "_blank" } : {},
      },
      rel: {
        default: null,
        parseHTML: (element) => element.getAttribute("rel") || null,
        renderHTML: (attributes) =>
          attributes.target === "_blank"
            ? { rel: attributes.rel || "noopener noreferrer" }
            : {},
      },
    };
  },
}).configure({
  openOnClick: false,
  autolink: false,
  linkOnPaste: false,
  isAllowedUri: (url) => validateSafeHref(url).valid,
  HTMLAttributes: {
    class: "text-saffron underline hover:text-[#d95b00] transition-colors",
  },
});
