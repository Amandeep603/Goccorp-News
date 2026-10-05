"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import LinkExtension from "@tiptap/extension-link";
import ImageExtension from "@tiptap/extension-image";
import { useEffect, useState } from "react";
import SocialEmbedExtension from "./SocialEmbedExtension";
import { validateSocialUrl, SocialPlatform } from "@/lib/socialEmbed";

interface TipTapEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

export default function TipTapEditor({
  value,
  onChange,
  placeholder = "Write full article content here...",
}: TipTapEditorProps) {
  // Social Embed Modal State
  const [showEmbedModal, setShowEmbedModal] = useState(false);
  const [embedUrl, setEmbedUrl] = useState("");
  const [embedError, setEmbedError] = useState("");
  const [detectedPlatform, setDetectedPlatform] = useState<SocialPlatform | null>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [2, 3, 4],
        },
      }),
      LinkExtension.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: "text-saffron underline hover:text-navy transition-colors",
        },
      }),
      ImageExtension.configure({
        allowBase64: true,
        HTMLAttributes: {
          class: "rounded-lg max-w-full my-4 border border-gray-200",
        },
      }),
      SocialEmbedExtension,
    ],
    content: value,
    editorProps: {
      attributes: {
        class:
          "prose max-w-none min-h-[260px] p-4 focus:outline-none text-gray-800 text-sm sm:text-base leading-relaxed font-sans",
      },
    },
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
    immediatelyRender: false,
  });

  // Sync external value changes if needed (e.g. initial fetch)
  useEffect(() => {
    if (editor && value !== editor.getHTML()) {
      editor.commands.setContent(value);
    }
  }, [value, editor]);

  // Real-time URL platform detection
  const handleUrlChange = (val: string) => {
    setEmbedUrl(val);
    setEmbedError("");
    if (!val.trim()) {
      setDetectedPlatform(null);
      return;
    }
    const check = validateSocialUrl(val);
    if (check.valid && check.info) {
      setDetectedPlatform(check.info.platform);
    } else {
      setDetectedPlatform(null);
    }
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

  if (!editor) {
    return (
      <div className="border border-gray-300 rounded-lg p-6 text-center text-sm text-gray-400">
        Loading editor...
      </div>
    );
  }

  const setLink = () => {
    const previousUrl = editor.getAttributes("link").href;
    const url = window.prompt("Enter link URL:", previousUrl);

    if (url === null) return;
    if (url === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }

    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  };

  const addImage = () => {
    const url = window.prompt("Enter image URL:");
    if (url) {
      editor.chain().focus().setImage({ src: url }).run();
    }
  };

  return (
    <div className="relative border border-gray-300 rounded-lg overflow-hidden bg-white shadow-2xs focus-within:ring-2 focus-within:ring-navy focus-within:border-navy transition-all font-sans">
      {/* Toolbar */}
      <div className="bg-gray-50 border-b border-gray-200 p-2 flex flex-wrap items-center gap-1 text-xs">
        {/* Bold */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={`p-1.5 rounded hover:bg-gray-200 transition-colors font-bold ${
            editor.isActive("bold") ? "bg-navy text-white hover:bg-navy" : "text-gray-700"
          }`}
          title="Bold"
        >
          B
        </button>

        {/* Italic */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={`p-1.5 rounded hover:bg-gray-200 transition-colors italic ${
            editor.isActive("italic") ? "bg-navy text-white hover:bg-navy" : "text-gray-700"
          }`}
          title="Italic"
        >
          I
        </button>

        {/* Strike */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleStrike().run()}
          className={`p-1.5 rounded hover:bg-gray-200 transition-colors line-through ${
            editor.isActive("strike") ? "bg-navy text-white hover:bg-navy" : "text-gray-700"
          }`}
          title="Strikethrough"
        >
          S
        </button>

        <div className="h-4 w-px bg-gray-300 mx-1" />

        {/* H2 */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          className={`px-2 py-1 rounded hover:bg-gray-200 transition-colors font-bold ${
            editor.isActive("heading", { level: 2 }) ? "bg-navy text-white hover:bg-navy" : "text-gray-700"
          }`}
          title="Heading 2"
        >
          H2
        </button>

        {/* H3 */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          className={`px-2 py-1 rounded hover:bg-gray-200 transition-colors font-bold ${
            editor.isActive("heading", { level: 3 }) ? "bg-navy text-white hover:bg-navy" : "text-gray-700"
          }`}
          title="Heading 3"
        >
          H3
        </button>

        <div className="h-4 w-px bg-gray-300 mx-1" />

        {/* Bullet List */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={`p-1.5 rounded hover:bg-gray-200 transition-colors ${
            editor.isActive("bulletList") ? "bg-navy text-white hover:bg-navy" : "text-gray-700"
          }`}
          title="Bullet List"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16M2 6h.01M2 12h.01M2 18h.01" />
          </svg>
        </button>

        {/* Ordered List */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={`p-1.5 rounded hover:bg-gray-200 transition-colors ${
            editor.isActive("orderedList") ? "bg-navy text-white hover:bg-navy" : "text-gray-700"
          }`}
          title="Numbered List"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 6h13M7 12h13M7 18h13M3 6h1v4M3 18h2" />
          </svg>
        </button>

        {/* Blockquote */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          className={`p-1.5 rounded hover:bg-gray-200 transition-colors ${
            editor.isActive("blockquote") ? "bg-navy text-white hover:bg-navy" : "text-gray-700"
          }`}
          title="Quote"
        >
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10h-9.983zm-14.017 0v-7.391c0-5.704 3.748-9.57 9-10.609l.996 2.151c-2.433.917-3.996 3.638-3.996 5.849h3.983v10h-9.983z" />
          </svg>
        </button>

        <div className="h-4 w-px bg-gray-300 mx-1" />

        {/* Link */}
        <button
          type="button"
          onClick={setLink}
          className={`p-1.5 rounded hover:bg-gray-200 transition-colors ${
            editor.isActive("link") ? "bg-navy text-white hover:bg-navy" : "text-gray-700"
          }`}
          title="Add Link"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
          </svg>
        </button>

        {/* Image */}
        <button
          type="button"
          onClick={addImage}
          className="p-1.5 rounded text-gray-700 hover:bg-gray-200 transition-colors"
          title="Add Image by URL"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </button>

        {/* Social Media Embed Button */}
        <button
          type="button"
          onClick={handleOpenEmbedModal}
          className="px-2 py-1 rounded text-gray-700 hover:bg-gray-200 transition-colors inline-flex items-center gap-1 font-semibold border border-gray-300 bg-white"
          title="Embed Social Media (Instagram, YouTube, X/Twitter, LinkedIn)"
        >
          <svg className="w-3.5 h-3.5 text-saffron" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
          </svg>
          <span>Embed</span>
        </button>

        <div className="h-4 w-px bg-gray-300 mx-1 ml-auto" />

        {/* Undo */}
        <button
          type="button"
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          className="p-1.5 rounded text-gray-700 hover:bg-gray-200 disabled:opacity-30 cursor-pointer"
          title="Undo"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 10h10a5 5 0 015 5v2m-15-7l4-4m-4 4l4 4" />
          </svg>
        </button>

        {/* Redo */}
        <button
          type="button"
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
          className="p-1.5 rounded text-gray-700 hover:bg-gray-200 disabled:opacity-30 cursor-pointer"
          title="Redo"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 10H11a5 5 0 00-5 5v2m15-7l-4-4m4 4l-4 4" />
          </svg>
        </button>
      </div>

      {/* Social Media Embed Modal Dialog */}
      {showEmbedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-xl shadow-xl border border-gray-200 max-w-lg w-full p-5 space-y-4 font-sans">
            <div className="flex items-center justify-between pb-2 border-b border-gray-200">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-md bg-navy text-saffron">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                  </svg>
                </span>
                <h3 className="text-base font-bold text-navy">Embed Social Media</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowEmbedModal(false)}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-md"
              >
                ✕
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Paste a link (Instagram, YouTube, X/Twitter, LinkedIn)
              </label>
              <input
                type="url"
                value={embedUrl}
                onChange={(e) => handleUrlChange(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... or https://x.com/..."
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy focus:border-navy outline-none"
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

            {/* Platform detection indicator pills */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-gray-500">Supported Platforms:</div>
              <div className="flex flex-wrap gap-1.5 text-xs">
                <span
                  className={`px-2 py-0.5 rounded-full border transition-all ${
                    detectedPlatform === "youtube"
                      ? "bg-red-600 text-white border-red-600 font-bold shadow-xs scale-105"
                      : "bg-gray-100 text-gray-600 border-gray-200"
                  }`}
                >
                  YouTube
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full border transition-all ${
                    detectedPlatform === "twitter"
                      ? "bg-black text-white border-black font-bold shadow-xs scale-105"
                      : "bg-gray-100 text-gray-600 border-gray-200"
                  }`}
                >
                  X (Twitter)
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full border transition-all ${
                    detectedPlatform === "instagram"
                      ? "bg-gradient-to-r from-purple-600 via-pink-600 to-amber-500 text-white border-pink-600 font-bold shadow-xs scale-105"
                      : "bg-gray-100 text-gray-600 border-gray-200"
                  }`}
                >
                  Instagram
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full border transition-all ${
                    detectedPlatform === "linkedin"
                      ? "bg-[#0A66C2] text-white border-[#0A66C2] font-bold shadow-xs scale-105"
                      : "bg-gray-100 text-gray-600 border-gray-200"
                  }`}
                >
                  LinkedIn
                </span>
              </div>
            </div>

            {/* Error Message */}
            {embedError && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                <span className="text-red-500 mt-0.5">⚠️</span>
                <span>{embedError}</span>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-200">
              <button
                type="button"
                onClick={() => setShowEmbedModal(false)}
                className="px-3.5 py-1.5 text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleInsertEmbed}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-navy hover:bg-navy/90 rounded-lg shadow-xs transition-colors cursor-pointer"
              >
                Insert Embed
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Editor Content Area */}
      <EditorContent editor={editor} />
    </div>
  );
}
