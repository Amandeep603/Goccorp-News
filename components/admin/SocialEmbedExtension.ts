import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import SocialEmbedNodeView from "./SocialEmbedNodeView";

export interface SocialEmbedAttributes {
  platform: "youtube" | "twitter" | "instagram" | "linkedin";
  url: string;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    socialEmbed: {
      /**
       * Insert a social media embed block
       */
      insertSocialEmbed: (options: SocialEmbedAttributes) => ReturnType;
    };
  }
}

export const SocialEmbedExtension = Node.create({
  name: "socialEmbed",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      platform: {
        default: "youtube",
        parseHTML: (element) => element.getAttribute("data-platform") || "youtube",
        renderHTML: (attributes) => ({
          "data-platform": attributes.platform,
        }),
      },
      url: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-url") || "",
        renderHTML: (attributes) => ({
          "data-url": attributes.url,
        }),
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: "div[data-social-embed]",
        getAttrs: (element) => {
          if (typeof element === "string") return false;
          const el = element as HTMLElement;
          const platform = (el.getAttribute("data-platform") || "youtube") as
            | "youtube"
            | "twitter"
            | "instagram"
            | "linkedin";
          const url = el.getAttribute("data-url") || "";
          return { platform, url };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    const platform = HTMLAttributes["data-platform"] || "youtube";
    const url = HTMLAttributes["data-url"] || "";

    return [
      "div",
      mergeAttributes(
        {
          "data-social-embed": "",
          "data-platform": platform,
          "data-url": url,
          class: "govcorp-social-embed my-6 not-prose",
        },
        HTMLAttributes
      ),
      [
        "a",
        {
          href: url,
          target: "_blank",
          rel: "noopener noreferrer",
          class: "govcorp-embed-fallback text-xs text-navy underline font-medium",
        },
        `View on ${platform === "twitter" ? "X (Twitter)" : platform.toUpperCase()}`,
      ],
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(SocialEmbedNodeView);
  },

  addCommands() {
    return {
      insertSocialEmbed:
        (options) =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            attrs: options,
          });
        },
    };
  },
});

export default SocialEmbedExtension;
