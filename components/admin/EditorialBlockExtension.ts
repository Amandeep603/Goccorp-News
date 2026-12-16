import { Node, mergeAttributes } from "@tiptap/core";

/**
 * Editable callout container for "Key Highlights" and "Sources & Official References"
 * blocks, preserving nested headings, lists, paragraphs, and hyperlinks in TipTap HTML.
 */
export const EditorialBlockExtension = Node.create({
  name: "editorialBlock",
  group: "block",
  content: "block+",
  defining: true,

  addAttributes() {
    return {
      blockType: {
        default: "key-highlights",
        parseHTML: (element) =>
          element.getAttribute("data-editorial-block") || "key-highlights",
        renderHTML: (attributes) => {
          const blockType =
            attributes.blockType === "sources" ? "sources" : "key-highlights";
          return {
            "data-editorial-block": blockType,
            class:
              blockType === "sources"
                ? "govcorp-sources"
                : "govcorp-key-highlights",
          };
        },
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: "div[data-editorial-block]",
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes), 0];
  },
});

export default EditorialBlockExtension;
