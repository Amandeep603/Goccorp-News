"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import Underline from "@tiptap/extension-underline";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableHeader } from "@tiptap/extension-table-header";
import { TableCell } from "@tiptap/extension-table-cell";
import { useCallback, useEffect, useRef, useState } from "react";
import SocialEmbedExtension from "./SocialEmbedExtension";
import EditorialImageExtension, {
  type EditorialImageAttributes,
} from "./EditorialImageExtension";
import EditorialBlockExtension from "./EditorialBlockExtension";
import AlsoReadExtension, { type AlsoReadAttributes } from "./AlsoReadExtension";
import type { AlsoReadEditEventDetail } from "./AlsoReadNodeView";
import AlsoReadModal from "./AlsoReadModal";
import LinkDialogModal from "./LinkDialogModal";
import ImageInsertModal from "./ImageInsertModal";
import {
  EDITORIAL_HIGHLIGHT_COLORS,
  EDITORIAL_TEXT_COLORS,
  EditorialHighlightExtension,
  EditorialIndentExtension,
  EditorialLinkExtension,
  EditorialSubscriptExtension,
  EditorialSuperscriptExtension,
  EditorialTextStyleExtension,
} from "./EditorialMarksExtensions";
import { validateSocialUrl, SocialPlatform } from "@/lib/socialEmbed";
import {
  cleanPastedEditorialHtml,
  computeWritingMetrics,
  EDITORIAL_TEMPLATES,
  KEY_HIGHLIGHTS_SNIPPET,
  SOURCES_BLOCK_SNIPPET,
  type ArticleTemplate,
} from "@/lib/editorialTools";

interface TipTapEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  wordCount?: number;
  readingTimeMinutes?: number;
  saveStatusNode?: React.ReactNode;
  onSelectTemplate?: (template: ArticleTemplate) => void;
}

type ToolbarMenu = "color" | "highlight" | "align" | "more" | null;

interface SavedLinkSelection {
  from: number;
  to: number;
  originalText: string;
}

export default function TipTapEditor({
  value,
  onChange,
  placeholder = "Start writing your article here...",
  wordCount,
  readingTimeMinutes,
  saveStatusNode,
  onSelectTemplate,
}: TipTapEditorProps) {
  // Modals & Popovers
  const [showEmbedModal, setShowEmbedModal] = useState(false);
  const [embedUrl, setEmbedUrl] = useState("");
  const [embedError, setEmbedError] = useState("");
  const [detectedPlatform, setDetectedPlatform] = useState<SocialPlatform | null>(null);

  const [showImageModal, setShowImageModal] = useState(false);
  const [editingImageAttrs, setEditingImageAttrs] = useState<
    Partial<EditorialImageAttributes> | undefined
  >(undefined);
  const [isEditingExistingImage, setIsEditingExistingImage] = useState(false);

  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkInitialText, setLinkInitialText] = useState("");
  const [linkInitialUrl, setLinkInitialUrl] = useState("");
  const [linkInitialNewTab, setLinkInitialNewTab] = useState(false);
  const [savedSelection, setSavedSelection] = useState<SavedLinkSelection | null>(null);
  const [isEditingExistingLink, setIsEditingExistingLink] = useState(false);

  const [showAlsoReadModal, setShowAlsoReadModal] = useState(false);
  const [editingAlsoRead, setEditingAlsoRead] = useState<AlsoReadEditEventDetail | null>(null);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [activeToolbarMenu, setActiveToolbarMenu] = useState<ToolbarMenu>(null);
  const [showMoreTemplates, setShowMoreTemplates] = useState(false);
  const [inlineUploadStatus, setInlineUploadStatus] = useState<{
    state: "idle" | "uploading" | "error";
    message?: string;
  }>({ state: "idle" });

  const editorRef = useRef<ReturnType<typeof useEditor>>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const openLinkDialogRef = useRef<(() => void) | null>(null);

  // Upload pasted or dropped image files to durable storage (never embed base64)
  const uploadAndInsertInlineFile = useCallback(
    async (file: File, targetEditor: NonNullable<ReturnType<typeof useEditor>>) => {
      if (!file.type.startsWith("image/")) return;
      if (file.size > 5 * 1024 * 1024) {
        setInlineUploadStatus({
          state: "error",
          message: "Pasted/dropped image exceeds the 5MB upload limit.",
        });
        return;
      }

      setInlineUploadStatus({
        state: "uploading",
        message: "Uploading pasted image to media storage...",
      });

      const formData = new FormData();
      formData.append("file", file);

      try {
        const res = await fetch("/api/admin/upload", {
          method: "POST",
          body: formData,
        });
        const data = await res.json();
        if (!res.ok || !data.url) {
          setInlineUploadStatus({
            state: "error",
            message: data.error || "Failed to upload pasted image.",
          });
          return;
        }
        targetEditor
          .chain()
          .focus()
          .setImage({
            src: data.url,
            alt: "",
            align: "center",
            size: "large",
          })
          .run();
        setInlineUploadStatus({ state: "idle" });
      } catch {
        setInlineUploadStatus({
          state: "error",
          message: "Network error while uploading pasted image.",
        });
      }
    },
    []
  );

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [2, 3, 4],
        },
      }),
      Underline,
      TextAlign.configure({
        types: ["heading", "paragraph"],
        alignments: ["left", "center", "right", "justify"],
        defaultAlignment: "left",
      }),
      EditorialTextStyleExtension,
      EditorialHighlightExtension,
      EditorialSuperscriptExtension,
      EditorialSubscriptExtension,
      EditorialIndentExtension,
      EditorialLinkExtension,
      EditorialImageExtension,
      EditorialBlockExtension,
      AlsoReadExtension,
      SocialEmbedExtension,
      Table.configure({
        resizable: false,
        HTMLAttributes: {
          class: "govcorp-table",
        },
      }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: value,
    editorProps: {
      attributes: {
        class:
          "prose max-w-none min-h-[340px] p-4 sm:p-5 focus:outline-none text-gray-800 text-sm sm:text-base leading-relaxed font-sans",
      },
      transformPastedHTML(html) {
        return cleanPastedEditorialHtml(html);
      },
      handleKeyDown(_view, event) {
        if (
          (event.ctrlKey || event.metaKey) &&
          !event.altKey &&
          !event.shiftKey &&
          event.key.toLowerCase() === "k"
        ) {
          event.preventDefault();
          openLinkDialogRef.current?.();
          return true;
        }
        return false;
      },
      handlePaste(_view, event) {
        const items = event.clipboardData?.items;
        if (!items) return false;
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          if (item.type.startsWith("image/")) {
            const file = item.getAsFile();
            if (file && editorRef.current) {
              event.preventDefault();
              void uploadAndInsertInlineFile(file, editorRef.current);
              return true;
            }
          }
        }
        return false;
      },
      handleDrop(_view, event) {
        const files = event.dataTransfer?.files;
        if (files && files.length > 0 && files[0].type.startsWith("image/")) {
          if (editorRef.current) {
            event.preventDefault();
            void uploadAndInsertInlineFile(files[0], editorRef.current);
            return true;
          }
        }
        return false;
      },
    },
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
    immediatelyRender: false,
  });

  // Hyperlink Dialog trigger preserving exact selection
  const handleOpenLinkDialog = useCallback(() => {
    if (!editor) return;
    setActiveToolbarMenu(null);

    const isLinkActive = editor.isActive("link");
    if (isLinkActive && editor.state.selection.from === editor.state.selection.to) {
      editor.commands.extendMarkRange("link");
    }

    const { from, to } = editor.state.selection;
    const originalText =
      from !== to ? editor.state.doc.textBetween(from, to, " ") : "";
    const linkAttrs = isLinkActive ? editor.getAttributes("link") : {};

    setSavedSelection({ from, to, originalText });
    setIsEditingExistingLink(isLinkActive);
    setLinkInitialText(originalText);
    setLinkInitialUrl(typeof linkAttrs.href === "string" ? linkAttrs.href : "");
    setLinkInitialNewTab(linkAttrs.target === "_blank");
    setShowLinkModal(true);
  }, [editor]);

  // Keep refs updated cleanly outside render
  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  useEffect(() => {
    openLinkDialogRef.current = handleOpenLinkDialog;
  }, [handleOpenLinkDialog]);

  // Sync external value changes (initial fetch, template insert, local draft restore)
  useEffect(() => {
    if (editor && value !== editor.getHTML()) {
      editor.commands.setContent(value, false);
    }
  }, [value, editor]);

  // Listen for node-view click to edit existing inline image or Also Read block
  useEffect(() => {
    const onEditInline = (ev: Event) => {
      const detail = (ev as CustomEvent<EditorialImageAttributes>).detail;
      if (!detail) return;
      setEditingImageAttrs(detail);
      setIsEditingExistingImage(true);
      setShowImageModal(true);
    };
    const onEditAlsoRead = (ev: Event) => {
      const detail = (ev as CustomEvent<AlsoReadEditEventDetail>).detail;
      if (!detail) return;
      setEditingAlsoRead(detail);
      setShowAlsoReadModal(true);
    };
    window.addEventListener("govcorp-edit-inline-image", onEditInline);
    window.addEventListener("govcorp-edit-also-read", onEditAlsoRead);
    return () => {
      window.removeEventListener("govcorp-edit-inline-image", onEditInline);
      window.removeEventListener("govcorp-edit-also-read", onEditAlsoRead);
    };
  }, []);

  // Close open toolbar dropdowns on outside click or Escape
  useEffect(() => {
    if (!activeToolbarMenu) return;
    const onMouseDown = (e: MouseEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        setActiveToolbarMenu(null);
        setShowMoreTemplates(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveToolbarMenu(null);
        setShowMoreTemplates(false);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [activeToolbarMenu]);

  // Escape exits fullscreen when dialogs/menus are closed
  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" &&
        !showImageModal &&
        !showEmbedModal &&
        !showLinkModal &&
        !showAlsoReadModal &&
        !activeToolbarMenu
      ) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    isFullscreen,
    showImageModal,
    showEmbedModal,
    showLinkModal,
    showAlsoReadModal,
    activeToolbarMenu,
  ]);

  // Real-time embed URL platform detection
  const handleUrlChange = (val: string) => {
    setEmbedUrl(val);
    setEmbedError("");
    if (!val.trim()) {
      setDetectedPlatform(null);
      return;
    }
    const check = validateSocialUrl(val);
    setDetectedPlatform(check.valid && check.info ? check.info.platform : null);
  };

  const handleOpenEmbedModal = () => {
    setEmbedUrl("");
    setEmbedError("");
    setDetectedPlatform(null);
    setShowEmbedModal(true);
  };

  const handleInsertEmbed = () => {
    if (!editor) return;
    const check = validateSocialUrl(embedUrl);
    if (!check.valid || !check.info) {
      setEmbedError(
        check.error ||
          "Invalid link. Please paste a valid URL from YouTube, X/Twitter, Instagram, or LinkedIn."
      );
      return;
    }

    editor
      .chain()
      .focus()
      .insertContent({
        type: "socialEmbed",
        attrs: {
          platform: check.info.platform,
          url: check.info.url,
        },
      })
      .run();

    setShowEmbedModal(false);
    setEmbedUrl("");
    setEmbedError("");
    setDetectedPlatform(null);
  };

  const handleCloseLinkModal = () => {
    setShowLinkModal(false);
    if (editor && savedSelection) {
      editor
        .chain()
        .focus()
        .setTextSelection({ from: savedSelection.from, to: savedSelection.to })
        .run();
    }
    setSavedSelection(null);
  };

  const handleApplyLink = ({
    text,
    url,
    openInNewTab,
  }: {
    text: string;
    url: string;
    openInNewTab: boolean;
  }) => {
    if (!editor) return;

    const linkAttrs = openInNewTab
      ? { href: url, target: "_blank", rel: "noopener noreferrer" }
      : { href: url, target: null, rel: null };

    if (savedSelection) {
      const hasRange = savedSelection.from !== savedSelection.to;
      if (!hasRange || text !== savedSelection.originalText) {
        editor
          .chain()
          .focus()
          .setTextSelection({ from: savedSelection.from, to: savedSelection.to })
          .insertContent({
            type: "text",
            text,
            marks: [{ type: "link", attrs: linkAttrs }],
          })
          .run();
      } else {
        // Preserve existing nested formatting (bold/italic) while attaching link mark
        editor
          .chain()
          .focus()
          .setTextSelection({ from: savedSelection.from, to: savedSelection.to })
          .setLink(linkAttrs)
          .run();
      }
    } else {
      editor.chain().focus().extendMarkRange("link").setLink(linkAttrs).run();
    }

    setSavedSelection(null);
  };

  const handleRemoveLink = () => {
    if (!editor) return;
    if (savedSelection) {
      editor
        .chain()
        .focus()
        .setTextSelection({ from: savedSelection.from, to: savedSelection.to })
        .extendMarkRange("link")
        .unsetLink()
        .run();
    } else {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
    }
    setSavedSelection(null);
  };

  const handleOpenAlsoReadModal = () => {
    setActiveToolbarMenu(null);
    setEditingAlsoRead(null);
    setShowAlsoReadModal(true);
  };

  const handleConfirmAlsoRead = (values: AlsoReadAttributes) => {
    if (!editor) return;
    if (editingAlsoRead && typeof editingAlsoRead.pos === "number") {
      editor
        .chain()
        .focus()
        .setNodeSelection(editingAlsoRead.pos)
        .updateAlsoReadBlock(values)
        .run();
    } else {
      editor.chain().focus().insertAlsoReadBlock(values).run();
    }
    setEditingAlsoRead(null);
  };

  const handleRemoveAlsoRead = () => {
    if (!editor || !editingAlsoRead || typeof editingAlsoRead.pos !== "number") return;
    editor.chain().focus().setNodeSelection(editingAlsoRead.pos).deleteSelection().run();
    setEditingAlsoRead(null);
  };

  const handleOpenImageModal = () => {
    if (!editor) return;
    setActiveToolbarMenu(null);
    if (editor.isActive("image")) {
      const attrs = editor.getAttributes("image") as EditorialImageAttributes;
      setEditingImageAttrs(attrs);
      setIsEditingExistingImage(true);
    } else {
      setEditingImageAttrs(undefined);
      setIsEditingExistingImage(false);
    }
    setShowImageModal(true);
  };

  const handleConfirmModalImage = (attrs: EditorialImageAttributes) => {
    if (!editor) return;
    if (isEditingExistingImage && editor.isActive("image")) {
      editor.chain().focus().updateEditorialImage(attrs).run();
    } else {
      editor.chain().focus().setImage(attrs).run();
    }
  };

  const handleRemoveModalImage = () => {
    if (!editor) return;
    editor.chain().focus().deleteSelection().run();
  };

  if (!editor) {
    return (
      <div className="border border-gray-300 rounded-lg p-6 text-center text-sm text-gray-400">
        Loading editor...
      </div>
    );
  }

  const isInList = editor.isActive("bulletList") || editor.isActive("orderedList");
  const isInTable = editor.isActive("table");
  const activeColor = (editor.getAttributes("textStyle").color as string | undefined) || "";
  const activeHighlight = editor.isActive("highlight")
    ? (editor.getAttributes("highlight").color as string | undefined) || "#FEF08A"
    : "";

  const activeAlign = editor.isActive({ textAlign: "center" })
    ? "center"
    : editor.isActive({ textAlign: "right" })
      ? "right"
      : editor.isActive({ textAlign: "justify" })
        ? "justify"
        : "left";

  const activeBlockValue = editor.isActive("heading", { level: 2 })
    ? "h2"
    : editor.isActive("heading", { level: 3 })
      ? "h3"
      : editor.isActive("heading", { level: 4 })
        ? "h4"
        : "p";

  const handleHeadingSelect = (val: string) => {
    if (val === "p") {
      editor.chain().focus().setParagraph().run();
    } else if (val === "h2") {
      editor.chain().focus().toggleHeading({ level: 2 }).run();
    } else if (val === "h3") {
      editor.chain().focus().toggleHeading({ level: 3 }).run();
    } else if (val === "h4") {
      editor.chain().focus().toggleHeading({ level: 4 }).run();
    }
  };

  const handleClearFormatting = () => {
    editor
      .chain()
      .focus()
      .unsetAllMarks()
      .clearNodes()
      .setTextAlign("left")
      .run();
    const { from, to } = editor.state.selection;
    editor.view.dispatch(
      editor.state.tr.setNodeMarkup(
        editor.state.doc.resolve(from).before(1),
        undefined,
        {
          ...editor.state.doc.resolve(from).node(1)?.attrs,
          indent: 0,
        }
      )
    );
    if (from !== to) {
      editor.commands.setTextSelection({ from, to });
    }
    setActiveToolbarMenu(null);
  };

  const fallbackMetrics =
    wordCount === undefined || readingTimeMinutes === undefined
      ? computeWritingMetrics({ title: "", summary: "", content: value })
      : null;
  const resolvedWords = wordCount ?? fallbackMetrics?.wordCount ?? 0;
  const resolvedReadingMinutes =
    readingTimeMinutes ?? fallbackMetrics?.readingTimeMinutes ?? 0;

  const tbBtn = (active: boolean) =>
    `p-1.5 rounded text-xs transition-colors cursor-pointer ${
      active ? "bg-navy text-white" : "text-gray-700 hover:bg-gray-200"
    }`;

  const alignIcons: Record<string, string> = {
    left: "M4 6h16M4 12h10M4 18h14",
    center: "M4 6h16M7 12h10M5 18h14",
    right: "M4 6h16M10 12h10M6 18h14",
    justify: "M4 6h16M4 12h16M4 18h16",
  };

  return (
    <div
      className={
        isFullscreen
          ? "fixed inset-0 z-40 bg-white flex flex-col font-sans"
          : "relative border border-gray-300 rounded-lg bg-white shadow-2xs focus-within:ring-2 focus-within:ring-navy/30 focus-within:border-navy transition-all font-sans"
      }
    >
      {/* Compact Sticky Word-like Editorial Toolbar */}
      <div
        ref={toolbarRef}
        className="sticky top-0 z-20 bg-gray-50 border-b border-gray-200 px-2.5 py-2 flex flex-wrap items-center gap-1 text-xs rounded-t-lg"
      >
        {/* Text Style Dropdown */}
        <select
          aria-label="Paragraph or Heading style"
          value={activeBlockValue}
          onChange={(e) => handleHeadingSelect(e.target.value)}
          className="px-2 py-1.5 rounded border border-gray-300 bg-white text-xs font-semibold text-gray-800 focus:outline-none focus:ring-1 focus:ring-navy cursor-pointer"
          title="Text style (Paragraph, H2, H3, H4)"
        >
          <option value="p">Paragraph</option>
          <option value="h2">Heading 2</option>
          <option value="h3">Heading 3</option>
          <option value="h4">Heading 4</option>
        </select>

        <div className="h-4 w-px bg-gray-300 mx-0.5" />

        {/* Primary Inline Formatting */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={`${tbBtn(editor.isActive("bold"))} w-7 font-bold`}
          title="Bold (Ctrl+B)"
          aria-label="Bold"
          aria-pressed={editor.isActive("bold")}
        >
          B
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={`${tbBtn(editor.isActive("italic"))} w-7 italic font-serif`}
          title="Italic (Ctrl+I)"
          aria-label="Italic"
          aria-pressed={editor.isActive("italic")}
        >
          I
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          className={`${tbBtn(editor.isActive("underline"))} w-7 underline font-semibold`}
          title="Underline (Ctrl+U)"
          aria-label="Underline"
          aria-pressed={editor.isActive("underline")}
        >
          U
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleStrike().run()}
          className={`${tbBtn(editor.isActive("strike"))} w-7 line-through font-medium`}
          title="Strikethrough"
          aria-label="Strikethrough"
          aria-pressed={editor.isActive("strike")}
        >
          S
        </button>

        {/* Text Color Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() =>
              setActiveToolbarMenu((m) => (m === "color" ? null : "color"))
            }
            className={`${tbBtn(Boolean(activeColor) || activeToolbarMenu === "color")} px-1.5 inline-flex flex-col items-center justify-center`}
            title="Text color"
            aria-label="Text color"
            aria-expanded={activeToolbarMenu === "color"}
          >
            <span className="font-bold leading-none text-[12px]">A</span>
            <span
              className="w-3.5 h-1 rounded-xs mt-0.5 border border-black/15"
              style={{ backgroundColor: activeColor || "#1F2937" }}
            />
          </button>
          {activeToolbarMenu === "color" && (
            <div className="absolute left-0 mt-1.5 w-44 bg-white border border-gray-200 rounded-xl shadow-xl p-2 z-30">
              <div className="text-[11px] font-semibold text-gray-500 px-1 pb-1.5">
                Text Color
              </div>
              <div className="space-y-0.5">
                {EDITORIAL_TEXT_COLORS.map((swatch) => {
                  const isSelected = activeColor.toLowerCase() === swatch.value.toLowerCase();
                  return (
                    <button
                      key={swatch.label}
                      type="button"
                      onClick={() => {
                        if (!swatch.value) {
                          editor.chain().focus().unsetColor().run();
                        } else {
                          editor.chain().focus().setColor(swatch.value).run();
                        }
                        setActiveToolbarMenu(null);
                      }}
                      className={`w-full px-2 py-1.5 rounded flex items-center gap-2 text-left text-xs hover:bg-gray-100 cursor-pointer ${
                        isSelected ? "bg-navy/10 font-semibold text-navy" : "text-gray-700"
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-gray-300 shrink-0"
                        style={{ backgroundColor: swatch.value || "#111827" }}
                      />
                      <span>{swatch.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Highlight Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() =>
              setActiveToolbarMenu((m) => (m === "highlight" ? null : "highlight"))
            }
            className={`${tbBtn(Boolean(activeHighlight) || activeToolbarMenu === "highlight")} px-1.5 inline-flex flex-col items-center justify-center`}
            title="Text highlight"
            aria-label="Text highlight"
            aria-expanded={activeToolbarMenu === "highlight"}
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
              />
            </svg>
            <span
              className="w-3.5 h-1 rounded-xs mt-0.5 border border-black/15"
              style={{ backgroundColor: activeHighlight || "#FEF08A" }}
            />
          </button>
          {activeToolbarMenu === "highlight" && (
            <div className="absolute left-0 mt-1.5 w-44 bg-white border border-gray-200 rounded-xl shadow-xl p-2 z-30">
              <div className="text-[11px] font-semibold text-gray-500 px-1 pb-1.5">
                Highlight
              </div>
              <div className="space-y-0.5">
                {EDITORIAL_HIGHLIGHT_COLORS.map((swatch) => {
                  const isSelected = activeHighlight.toLowerCase() === swatch.value.toLowerCase();
                  return (
                    <button
                      key={swatch.label}
                      type="button"
                      onClick={() => {
                        if (!swatch.value) {
                          editor.chain().focus().unsetHighlight().run();
                        } else {
                          editor.chain().focus().setHighlight({ color: swatch.value }).run();
                        }
                        setActiveToolbarMenu(null);
                      }}
                      className={`w-full px-2 py-1.5 rounded flex items-center gap-2 text-left text-xs hover:bg-gray-100 cursor-pointer ${
                        isSelected ? "bg-navy/10 font-semibold text-navy" : "text-gray-700"
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded border border-gray-300 shrink-0"
                        style={{ backgroundColor: swatch.value || "#FFFFFF" }}
                      />
                      <span>{swatch.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="h-4 w-px bg-gray-300 mx-0.5" />

        {/* Alignment Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() =>
              setActiveToolbarMenu((m) => (m === "align" ? null : "align"))
            }
            className={`${tbBtn(activeAlign !== "left" || activeToolbarMenu === "align")} inline-flex items-center gap-0.5`}
            title={`Text alignment (${activeAlign})`}
            aria-label="Text alignment"
            aria-expanded={activeToolbarMenu === "align"}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d={alignIcons[activeAlign]}
              />
            </svg>
            <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          {activeToolbarMenu === "align" && (
            <div className="absolute left-0 mt-1.5 w-36 bg-white border border-gray-200 rounded-xl shadow-xl p-1.5 z-30 space-y-0.5">
              {(
                [
                  { align: "left", label: "Align Left" },
                  { align: "center", label: "Align Center" },
                  { align: "right", label: "Align Right" },
                  { align: "justify", label: "Justify" },
                ] as const
              ).map((item) => (
                <button
                  key={item.align}
                  type="button"
                  onClick={() => {
                    editor.chain().focus().setTextAlign(item.align).run();
                    setActiveToolbarMenu(null);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded flex items-center gap-2 text-xs cursor-pointer ${
                    activeAlign === item.align
                      ? "bg-navy text-white font-semibold"
                      : "text-gray-700 hover:bg-gray-100"
                  }`}
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d={alignIcons[item.align]}
                    />
                  </svg>
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Lists & Indentation */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={tbBtn(editor.isActive("bulletList"))}
          title="Bullet list (Ctrl+Shift+8)"
          aria-label="Bullet list"
          aria-pressed={editor.isActive("bulletList")}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M4 6h16M4 12h16M4 18h16M2 6h.01M2 12h.01M2 18h.01"
            />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={tbBtn(editor.isActive("orderedList"))}
          title="Numbered list (Ctrl+Shift+7)"
          aria-label="Numbered list"
          aria-pressed={editor.isActive("orderedList")}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M7 6h13M7 12h13M7 18h13M3 6h1v4M3 18h2"
            />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().decreaseIndent().run()}
          className={tbBtn(false)}
          title="Decrease indent (Shift+Tab)"
          aria-label="Decrease indent"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M20 6H9M20 12H13M20 18H9M7 8l-4 4 4 4"
            />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().increaseIndent().run()}
          className={tbBtn(false)}
          title="Increase indent (Tab)"
          aria-label="Increase indent"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M20 6H9M20 12H13M20 18H9M3 8l4 4-4 4"
            />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          className={tbBtn(editor.isActive("blockquote"))}
          title="Blockquote"
          aria-label="Blockquote"
          aria-pressed={editor.isActive("blockquote")}
        >
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10h-9.983zm-14.017 0v-7.391c0-5.704 3.748-9.57 9-10.609l.996 2.151c-2.433.917-3.996 3.638-3.996 5.849h3.983v10h-9.983z" />
          </svg>
        </button>

        <div className="h-4 w-px bg-gray-300 mx-0.5" />

        {/* Link, Also Read, Image, Table */}
        <button
          type="button"
          onClick={handleOpenLinkDialog}
          className={tbBtn(editor.isActive("link"))}
          title={
            editor.isActive("link") ? "Edit or remove link (Ctrl+K)" : "Insert link (Ctrl+K)"
          }
          aria-label={editor.isActive("link") ? "Edit link" : "Insert link"}
          aria-pressed={editor.isActive("link")}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
            />
          </svg>
        </button>
        <button
          type="button"
          onClick={handleOpenAlsoReadModal}
          className={`px-2 py-1 rounded text-[11px] font-semibold border transition-colors cursor-pointer ${
            editor.isActive("alsoReadBlock")
              ? "bg-navy text-white border-navy"
              : "bg-white text-navy border-navy/25 hover:bg-navy/5"
          }`}
          title="Insert Also Read / Read More editorial block"
          aria-label="Insert Also Read block"
        >
          Also Read
        </button>
        <button
          type="button"
          onClick={handleOpenImageModal}
          className={tbBtn(editor.isActive("image"))}
          title="Insert image"
          aria-label="Insert image"
          aria-pressed={editor.isActive("image")}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
        </button>
        <button
          type="button"
          onClick={() =>
            editor
              .chain()
              .focus()
              .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
              .run()
          }
          className={tbBtn(isInTable)}
          title="Insert table"
          aria-label="Insert table"
          aria-pressed={isInTable}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M3 10h18M3 14h18M10 3v18M4 3h16a1 1 0 011 1v16a1 1 0 01-1 1H4a1 1 0 01-1-1V4a1 1 0 011-1z"
            />
          </svg>
        </button>

        <div className="h-4 w-px bg-gray-300 mx-0.5 ml-auto" />

        {/* Undo / Redo / Fullscreen / More */}
        <button
          type="button"
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          className="p-1.5 rounded text-gray-700 hover:bg-gray-200 disabled:opacity-30 cursor-pointer"
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M3 10h10a5 5 0 015 5v2m-15-7l4-4m-4 4l4 4"
            />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
          className="p-1.5 rounded text-gray-700 hover:bg-gray-200 disabled:opacity-30 cursor-pointer"
          title="Redo (Ctrl+Y)"
          aria-label="Redo"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M21 10H11a5 5 0 00-5 5v2m15-7l-4-4m4 4l-4 4"
            />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => setIsFullscreen((f) => !f)}
          className={tbBtn(isFullscreen)}
          title={isFullscreen ? "Exit fullscreen (Esc)" : "Fullscreen writing mode"}
          aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          aria-pressed={isFullscreen}
        >
          {isFullscreen ? (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M9 9L4 4m0 0v4m0-4h4m7 5l5-5m0 0v4m0-4h-4M9 15l-5 5m0 0v-4m0 4h4m7-5l5 5m0 0v-4m0 4h-4"
              />
            </svg>
          ) : (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M4 8V4h4m8 0h4v4m0 8v4h-4M8 20H4v-4"
              />
            </svg>
          )}
        </button>

        {/* Compact More Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setActiveToolbarMenu((m) => (m === "more" ? null : "more"));
              setShowMoreTemplates(false);
            }}
            className={`px-2 py-1.5 rounded text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
              activeToolbarMenu === "more"
                ? "bg-navy text-white"
                : "text-gray-700 hover:bg-gray-200"
            }`}
            title="More formatting and editorial tools"
            aria-label="More formatting options"
            aria-expanded={activeToolbarMenu === "more"}
          >
            <span>More</span>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {activeToolbarMenu === "more" && (
            <div className="absolute right-0 mt-1.5 w-64 bg-white border border-gray-200 rounded-xl shadow-xl py-1.5 z-30 text-xs text-gray-700">
              {/* Superscript & Subscript */}
              <div className="grid grid-cols-2 gap-1 px-3 py-1.5 border-b border-gray-100">
                <button
                  type="button"
                  onClick={() => {
                    editor.chain().focus().toggleSuperscript().run();
                    setActiveToolbarMenu(null);
                  }}
                  className={`px-2 py-1.5 rounded border text-center cursor-pointer ${
                    editor.isActive("superscript")
                      ? "bg-navy text-white border-navy font-semibold"
                      : "border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  X<sup>2</sup> Superscript
                </button>
                <button
                  type="button"
                  onClick={() => {
                    editor.chain().focus().toggleSubscript().run();
                    setActiveToolbarMenu(null);
                  }}
                  className={`px-2 py-1.5 rounded border text-center cursor-pointer ${
                    editor.isActive("subscript")
                      ? "bg-navy text-white border-navy font-semibold"
                      : "border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  X<sub>2</sub> Subscript
                </button>
              </div>

              {isInList && (
                <div className="grid grid-cols-2 gap-1 px-3 py-1 border-b border-gray-100">
                  <button
                    type="button"
                    disabled={!editor.can().sinkListItem("listItem")}
                    onClick={() => {
                      editor.chain().focus().sinkListItem("listItem").run();
                      setActiveToolbarMenu(null);
                    }}
                    className="px-2 py-1.5 rounded border border-gray-200 hover:bg-gray-50 disabled:opacity-40 text-center cursor-pointer"
                  >
                    Nest Item &#8677;
                  </button>
                  <button
                    type="button"
                    disabled={!editor.can().liftListItem("listItem")}
                    onClick={() => {
                      editor.chain().focus().liftListItem("listItem").run();
                      setActiveToolbarMenu(null);
                    }}
                    className="px-2 py-1.5 rounded border border-gray-200 hover:bg-gray-50 disabled:opacity-40 text-center cursor-pointer"
                  >
                    Unnest &#8676;
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  editor.chain().focus().setHorizontalRule().run();
                  setActiveToolbarMenu(null);
                }}
                className="w-full px-3 py-2 text-left hover:bg-gray-50 cursor-pointer"
              >
                Horizontal divider
              </button>

              <div className="my-1 border-t border-gray-100" />

              {/* Editorial Blocks & Embed */}
              <button
                type="button"
                onClick={() => {
                  setActiveToolbarMenu(null);
                  handleOpenEmbedModal();
                }}
                className="w-full px-3 py-2 text-left hover:bg-gray-50 flex items-center justify-between cursor-pointer"
              >
                <span>Embed media</span>
                <span className="text-[10px] text-gray-400">YouTube / X</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  editor.chain().focus().insertContent(KEY_HIGHLIGHTS_SNIPPET).run();
                  setActiveToolbarMenu(null);
                }}
                className="w-full px-3 py-2 text-left hover:bg-gray-50 cursor-pointer"
              >
                Insert Highlights block
              </button>

              <button
                type="button"
                onClick={() => {
                  editor.chain().focus().insertContent(SOURCES_BLOCK_SNIPPET).run();
                  setActiveToolbarMenu(null);
                }}
                className="w-full px-3 py-2 text-left hover:bg-gray-50 cursor-pointer"
              >
                Insert Sources block
              </button>

              {/* Article Templates */}
              <div className="border-t border-gray-100 mt-1 pt-1">
                <button
                  type="button"
                  onClick={() => setShowMoreTemplates((prev) => !prev)}
                  className="w-full px-3 py-2 text-left hover:bg-gray-50 flex items-center justify-between font-medium text-navy cursor-pointer"
                >
                  <span>Article templates</span>
                  <span>{showMoreTemplates ? "−" : "+"}</span>
                </button>
                {showMoreTemplates && (
                  <div className="bg-slate-50 border-y border-gray-100 max-h-44 overflow-y-auto py-1">
                    {EDITORIAL_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          if (onSelectTemplate) {
                            onSelectTemplate(tpl);
                          } else {
                            editor.chain().focus().setContent(tpl.html).run();
                            onChange(tpl.html);
                          }
                          setShowMoreTemplates(false);
                          setActiveToolbarMenu(null);
                        }}
                        className="w-full px-4 py-1.5 text-left hover:bg-navy/5 text-gray-700 cursor-pointer"
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="my-1 border-t border-gray-100" />

              <button
                type="button"
                onClick={handleClearFormatting}
                className="w-full px-3 py-2 text-left hover:bg-gray-50 cursor-pointer"
              >
                Clear formatting
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowShortcuts((s) => !s);
                  setActiveToolbarMenu(null);
                }}
                className="w-full px-3 py-2 text-left hover:bg-gray-50 flex items-center justify-between cursor-pointer"
              >
                <span>Keyboard shortcuts</span>
                {showShortcuts && <span className="text-navy font-semibold">Shown</span>}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsFullscreen((f) => !f);
                  setActiveToolbarMenu(null);
                }}
                className="w-full px-3 py-2 text-left hover:bg-gray-50 cursor-pointer"
              >
                {isFullscreen ? "Exit fullscreen" : "Fullscreen writing mode"}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Contextual Table Editing Controls */}
      {isInTable && (
        <div className="bg-slate-100 border-b border-gray-200 px-3 py-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="font-bold text-navy mr-1">Table:</span>
          <button
            type="button"
            onClick={() => editor.chain().focus().addRowBefore().run()}
            className="px-2 py-0.5 rounded bg-white border border-gray-300 hover:bg-gray-50 cursor-pointer"
          >
            + Row Above
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().addRowAfter().run()}
            className="px-2 py-0.5 rounded bg-white border border-gray-300 hover:bg-gray-50 cursor-pointer"
          >
            + Row Below
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().deleteRow().run()}
            className="px-2 py-0.5 rounded bg-white border border-gray-300 hover:bg-red-50 text-red-700 cursor-pointer"
          >
            Del Row
          </button>
          <span className="text-gray-300">|</span>
          <button
            type="button"
            onClick={() => editor.chain().focus().addColumnBefore().run()}
            className="px-2 py-0.5 rounded bg-white border border-gray-300 hover:bg-gray-50 cursor-pointer"
          >
            + Col Left
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().addColumnAfter().run()}
            className="px-2 py-0.5 rounded bg-white border border-gray-300 hover:bg-gray-50 cursor-pointer"
          >
            + Col Right
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().deleteColumn().run()}
            className="px-2 py-0.5 rounded bg-white border border-gray-300 hover:bg-red-50 text-red-700 cursor-pointer"
          >
            Del Col
          </button>
          <span className="text-gray-300">|</span>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleHeaderRow().run()}
            className="px-2 py-0.5 rounded bg-white border border-gray-300 hover:bg-gray-50 cursor-pointer"
          >
            Header Row
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().deleteTable().run()}
            className="px-2 py-0.5 rounded bg-red-600 text-white font-semibold hover:bg-red-700 ml-auto cursor-pointer"
          >
            Delete Table
          </button>
        </div>
      )}

      {/* Keyboard Shortcuts Helper */}
      {showShortcuts && (
        <div className="bg-blue-50/70 border-b border-blue-200 px-3 py-2 text-[11px] text-navy flex flex-wrap gap-x-4 gap-y-1">
          <span>
            <strong>Ctrl/Cmd+B</strong> Bold
          </span>
          <span>
            <strong>Ctrl/Cmd+I</strong> Italic
          </span>
          <span>
            <strong>Ctrl/Cmd+U</strong> Underline
          </span>
          <span>
            <strong>Ctrl/Cmd+K</strong> Insert / Edit Link
          </span>
          <span>
            <strong>Ctrl/Cmd+Shift+S</strong> Strike
          </span>
          <span>
            <strong>Ctrl/Cmd+Alt+2/3/4</strong> H2/H3/H4
          </span>
          <span>
            <strong>Tab / Shift+Tab</strong> Indent / Outdent
          </span>
          <span>
            <strong>Ctrl/Cmd+V</strong> Paste Image Upload
          </span>
          <span>
            <strong>Esc</strong> Exit Fullscreen
          </span>
        </div>
      )}

      {/* Inline Clipboard Upload Status */}
      {inlineUploadStatus.state !== "idle" && (
        <div
          className={`px-3 py-1.5 border-b text-xs flex items-center justify-between ${
            inlineUploadStatus.state === "error"
              ? "bg-red-50 border-red-200 text-red-700"
              : "bg-blue-50 border-blue-200 text-navy"
          }`}
        >
          <span>{inlineUploadStatus.message}</span>
          {inlineUploadStatus.state === "error" && (
            <button
              type="button"
              onClick={() => setInlineUploadStatus({ state: "idle" })}
              className="font-semibold underline cursor-pointer"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {/* Hyperlink Insertion / Edit Modal */}
      <LinkDialogModal
        open={showLinkModal}
        isEditingExisting={isEditingExistingLink}
        initialText={linkInitialText}
        initialUrl={linkInitialUrl}
        initialOpenInNewTab={linkInitialNewTab}
        onClose={handleCloseLinkModal}
        onApply={handleApplyLink}
        onRemove={isEditingExistingLink ? handleRemoveLink : undefined}
      />

      {/* Also Read / Read More Editorial Block Modal */}
      <AlsoReadModal
        open={showAlsoReadModal}
        isEditingExisting={Boolean(editingAlsoRead)}
        initialValues={editingAlsoRead ?? undefined}
        onClose={() => {
          setShowAlsoReadModal(false);
          setEditingAlsoRead(null);
        }}
        onConfirm={handleConfirmAlsoRead}
        onRemove={editingAlsoRead ? handleRemoveAlsoRead : undefined}
      />

      {/* Professional Image Upload / URL / Media Library Modal */}
      <ImageInsertModal
        open={showImageModal}
        mode="inline"
        isEditingExisting={isEditingExistingImage}
        initialValues={editingImageAttrs}
        onClose={() => setShowImageModal(false)}
        onConfirm={handleConfirmModalImage}
        onRemove={isEditingExistingImage ? handleRemoveModalImage : undefined}
      />

      {/* Social Media Embed Modal Dialog */}
      {showEmbedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-xl border border-gray-200 max-w-lg w-full p-5 space-y-4 font-sans">
            <div className="flex items-center justify-between pb-2 border-b border-gray-200">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-md bg-navy text-saffron">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4"
                    />
                  </svg>
                </span>
                <h3 className="text-base font-bold text-navy">Embed Social Media</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowEmbedModal(false)}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-md cursor-pointer"
              >
                &#10005;
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Paste a link (YouTube, X/Twitter, Instagram, LinkedIn)
              </label>
              <input
                type="url"
                value={embedUrl}
                onChange={(e) => handleUrlChange(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... or https://x.com/..."
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy outline-none"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleInsertEmbed();
                  } else if (e.key === "Escape") {
                    setShowEmbedModal(false);
                  }
                }}
              />
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-gray-500">Supported Platforms:</div>
              <div className="flex flex-wrap gap-1.5 text-xs">
                {(
                  [
                    { id: "youtube", label: "YouTube", active: "bg-red-600 text-white border-red-600" },
                    { id: "twitter", label: "X (Twitter)", active: "bg-black text-white border-black" },
                    { id: "instagram", label: "Instagram", active: "bg-pink-600 text-white border-pink-600" },
                    { id: "linkedin", label: "LinkedIn", active: "bg-[#0A66C2] text-white border-[#0A66C2]" },
                  ] as const
                ).map((p) => (
                  <span
                    key={p.id}
                    className={`px-2 py-0.5 rounded-full border transition-all ${
                      detectedPlatform === p.id
                        ? `${p.active} font-bold shadow-xs`
                        : "bg-gray-100 text-gray-600 border-gray-200"
                    }`}
                  >
                    {p.label}
                  </span>
                ))}
              </div>
            </div>

            {embedError && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {embedError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-200">
              <button
                type="button"
                onClick={() => setShowEmbedModal(false)}
                className="px-3.5 py-1.5 text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleInsertEmbed}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-navy hover:bg-navy/90 rounded-lg cursor-pointer"
              >
                Insert Embed
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Editor Content Area with Placeholder */}
      <div
        className={`relative ${
          isFullscreen ? "flex-1 overflow-y-auto max-w-4xl w-full mx-auto py-6 px-4" : ""
        }`}
      >
        {editor.isEmpty && (
          <p
            aria-hidden="true"
            className={`pointer-events-none select-none absolute text-gray-400 text-sm sm:text-base font-sans ${
              isFullscreen ? "top-10 left-8 sm:left-9" : "top-4 sm:top-5 left-4 sm:left-5"
            }`}
          >
            {placeholder}
          </p>
        )}
        <EditorContent editor={editor} />
      </div>

      {/* Unobtrusive Editor Footer (Word Count + Autosave Status) */}
      <div className="px-3.5 py-2 border-t border-gray-100 bg-gray-50/70 rounded-b-lg flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
        <span>
          {resolvedWords} words &bull; {resolvedReadingMinutes} min read
        </span>
        {saveStatusNode && <div>{saveStatusNode}</div>}
      </div>
    </div>
  );
}
