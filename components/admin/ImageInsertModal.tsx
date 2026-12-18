"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { validateImageUrlInput } from "@/lib/urlSafety";
import type {
  EditorialImageAlign,
  EditorialImageAttributes,
  EditorialImageSize,
} from "./EditorialImageExtension";

export interface MediaAssetItem {
  id: string;
  url: string;
  publicId?: string | null;
  storageProvider: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  width?: number | null;
  height?: number | null;
  altText?: string | null;
  caption?: string | null;
  credit?: string | null;
  createdAt: string;
}

interface ImageInsertModalProps {
  open: boolean;
  mode: "inline" | "featured";
  isEditingExisting?: boolean;
  initialValues?: Partial<EditorialImageAttributes>;
  onClose: () => void;
  onConfirm: (attrs: EditorialImageAttributes) => void;
  onRemove?: () => void;
}

type ModalTab = "upload" | "url" | "library";

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "External";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ImageInsertModal(props: ImageInsertModalProps) {
  if (!props.open) return null;
  return (
    <ImageInsertModalContent
      key={`${props.mode}-${props.initialValues?.src || "new"}-${props.isEditingExisting ? "edit" : "add"}`}
      {...props}
    />
  );
}

function ImageInsertModalContent({
  mode,
  isEditingExisting = false,
  initialValues,
  onClose,
  onConfirm,
  onRemove,
}: ImageInsertModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<ModalTab>("upload");

  // Staged Image Attributes (center + large automatic defaults; existing align/size preserved on edit)
  const [imageUrl, setImageUrl] = useState(initialValues?.src || "");
  const [altText, setAltText] = useState(initialValues?.alt || "");
  const [caption, setCaption] = useState(initialValues?.caption || "");
  const [credit, setCredit] = useState(initialValues?.credit || "");
  const align: EditorialImageAlign = initialValues?.align || "center";
  const size: EditorialImageSize = initialValues?.size || "large";

  // Upload Tab State
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [lastFailedFile, setLastFailedFile] = useState<File | null>(null);

  // External URL Tab State
  const [urlInput, setUrlInput] = useState(initialValues?.src || "");
  const [urlError, setUrlError] = useState<string | null>(null);
  const [urlPreviewStatus, setUrlPreviewStatus] = useState<
    "idle" | "loading" | "loaded" | "error"
  >(initialValues?.src ? "loading" : "idle");
  const [urlDims, setUrlDims] = useState<{ w: number; h: number } | null>(null);

  // Media Library Tab State
  const [libraryAssets, setLibraryAssets] = useState<MediaAssetItem[]>([]);
  const [libraryQuery, setLibraryQuery] = useState("");
  const [libraryPage, setLibraryPage] = useState(1);
  const [libraryTotalPages, setLibraryTotalPages] = useState(1);
  const [libraryTotal, setLibraryTotal] = useState(0);
  const [loadingLibrary, setLoadingLibrary] = useState(false);
  const [syncingLibrary, setSyncingLibrary] = useState(false);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingAsset, setEditingAsset] = useState<MediaAssetItem | null>(null);
  const [editAssetAlt, setEditAssetAlt] = useState("");
  const [editAssetCaption, setEditAssetCaption] = useState("");
  const [editAssetCredit, setEditAssetCredit] = useState("");
  const [deleteBlockedInfo, setDeleteBlockedInfo] = useState<{
    message: string;
    refs: string[];
  } | null>(null);

  // Escape key closes modal
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const fetchMediaLibrary = useCallback(async (q: string, pageNum: number) => {
    setLoadingLibrary(true);
    setLibraryError(null);
    try {
      const params = new URLSearchParams({
        page: String(pageNum),
        limit: "12",
      });
      if (q.trim()) params.set("q", q.trim());
      const res = await fetch(`/api/admin/media?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setLibraryError(data.error || "Unable to load media library.");
      } else {
        setLibraryAssets(data.assets || []);
        setLibraryTotalPages(data.pagination?.totalPages || 1);
        setLibraryTotal(data.pagination?.total || 0);
      }
    } catch {
      setLibraryError("Network error while loading media library.");
    } finally {
      setLoadingLibrary(false);
    }
  }, []);

  const handleUploadFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith("image/")) {
        setUploadError("Please select a valid image file (JPG, PNG, WEBP, GIF, AVIF).");
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        setUploadError("Image file size exceeds the 5MB upload limit.");
        return;
      }

      setUploading(true);
      setUploadProgress(5);
      setUploadError(null);
      setLastFailedFile(file);

      const formData = new FormData();
      formData.append("file", file);
      if (altText.trim()) formData.append("altText", altText.trim());
      if (caption.trim()) formData.append("caption", caption.trim());
      if (credit.trim()) formData.append("credit", credit.trim());

      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/admin/upload");

      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable) {
          const pct = Math.min(95, Math.max(5, Math.round((ev.loaded / ev.total) * 95)));
          setUploadProgress(pct);
        }
      };

      xhr.onload = () => {
        setUploading(false);
        try {
          const data = JSON.parse(xhr.responseText || "{}");
          if (xhr.status >= 200 && xhr.status < 300 && data.success && data.url) {
            setUploadProgress(100);
            setLastFailedFile(null);
            setImageUrl(data.url);
            setUrlInput(data.url);
            if (!altText && data.asset?.altText) setAltText(data.asset.altText);
            setUrlPreviewStatus("loaded");
            if (data.asset?.width && data.asset?.height) {
              setUrlDims({ w: data.asset.width, h: data.asset.height });
            }
          } else {
            setUploadProgress(0);
            setUploadError(data.error || "Image upload failed.");
          }
        } catch {
          setUploadProgress(0);
          setUploadError("Invalid response returned by upload endpoint.");
        }
      };

      xhr.onerror = () => {
        setUploading(false);
        setUploadProgress(0);
        setUploadError("Network error occurred while uploading image.");
      };

      xhr.send(formData);
    },
    [altText, caption, credit]
  );

  // Support clipboard image paste inside the modal
  const handleModalPaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith("image/")) {
        const pastedFile = item.getAsFile();
        if (pastedFile) {
          e.preventDefault();
          setActiveTab("upload");
          handleUploadFile(pastedFile);
          break;
        }
      }
    }
  };

  const handleApplyUrlInput = (raw: string) => {
    setUrlInput(raw);
    setUrlError(null);
    setUrlDims(null);
    if (!raw.trim()) {
      setUrlPreviewStatus("idle");
      return;
    }
    const check = validateImageUrlInput(raw);
    if (!check.valid || !check.url) {
      setUrlError(check.error || "Invalid image URL.");
      setUrlPreviewStatus("error");
      return;
    }
    setImageUrl(check.url);
    setUrlPreviewStatus("loading");
  };

  const handleSelectAsset = (asset: MediaAssetItem) => {
    setImageUrl(asset.url);
    setUrlInput(asset.url);
    if (!altText && asset.altText) setAltText(asset.altText);
    if (!caption && asset.caption) setCaption(asset.caption);
    if (!credit && asset.credit) setCredit(asset.credit);
    if (asset.width && asset.height) {
      setUrlDims({ w: asset.width, h: asset.height });
    }
    setUrlPreviewStatus("loaded");
    setUrlError(null);
  };

  const handleSyncExistingMedia = async () => {
    setSyncingLibrary(true);
    setLibraryError(null);
    try {
      const res = await fetch("/api/admin/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync-existing" }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setLibraryError(d.error || "Failed to sync existing images.");
      } else {
        setLibraryPage(1);
        await fetchMediaLibrary(libraryQuery, 1);
      }
    } catch {
      setLibraryError("Network error while syncing site images.");
    } finally {
      setSyncingLibrary(false);
    }
  };

  const handleSaveAssetMeta = async () => {
    if (!editingAsset) return;
    try {
      const res = await fetch(`/api/admin/media/${editingAsset.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          altText: editAssetAlt,
          caption: editAssetCaption,
          credit: editAssetCredit,
        }),
      });
      if (res.ok) {
        setEditingAsset(null);
        await fetchMediaLibrary(libraryQuery, libraryPage);
      }
    } catch {
      setLibraryError("Failed to update asset metadata.");
    }
  };

  const handleDeleteAsset = async (asset: MediaAssetItem) => {
    setDeleteBlockedInfo(null);
    setLibraryError(null);
    try {
      const res = await fetch(`/api/admin/media/${asset.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409) {
        const refs: string[] = [];
        for (const a of data.referencingArticles || []) {
          refs.push(`Article [${a.status}]: ${a.title}`);
        }
        for (const au of data.referencingAuthors || []) {
          refs.push(`Author: ${au.name}`);
        }
        for (const co of data.referencingCompanies || []) {
          refs.push(`Company: ${co.name}`);
        }
        setDeleteBlockedInfo({
          message:
            data.error ||
            "Cannot delete this image while referenced by existing content.",
          refs,
        });
        return;
      }
      if (!res.ok) {
        setLibraryError(data.error || "Failed to delete media asset.");
        return;
      }
      if (imageUrl === asset.url) {
        setImageUrl("");
      }
      await fetchMediaLibrary(libraryQuery, libraryPage);
    } catch {
      setLibraryError("Network error while deleting media asset.");
    }
  };

  const handleConfirmInsert = () => {
    const check = validateImageUrlInput(imageUrl);
    if (!check.valid || !check.url) {
      setUrlError(check.error || "Please select or upload a valid image first.");
      return;
    }

    onConfirm({
      src: check.url,
      alt: altText.trim(),
      caption: caption.trim() || null,
      credit: credit.trim() || null,
      align,
      size: align === "full" ? "full" : size,
    });
    onClose();
  };

  const isUrlValid = Boolean(imageUrl && validateImageUrlInput(imageUrl).valid);
  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="editorial-image-modal-title"
      onPaste={handleModalPaste}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-navy/60 backdrop-blur-xs p-3 sm:p-4 font-sans"
    >
      <div className="bg-white rounded-xl shadow-2xl border border-gray-200 w-full max-w-[680px] max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-navy text-white px-5 py-3.5 flex items-center justify-between shrink-0">
          <h2
            id="editorial-image-modal-title"
            className="text-base font-bold tracking-tight"
          >
            {isEditingExisting ? "Edit Image" : "Add Image"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close image dialog"
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="border-b border-gray-200 bg-gray-50 px-5 flex items-center gap-1 shrink-0 overflow-x-auto">
          {(
            [
              { id: "upload", label: "Upload Image" },
              { id: "url", label: "Image URL" },
              { id: "library", label: "Media Library" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                if (tab.id === "library") {
                  void fetchMediaLibrary(libraryQuery, libraryPage);
                }
              }}
              className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === tab.id
                  ? "border-navy text-navy bg-white"
                  : "border-transparent text-gray-500 hover:text-navy"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Scrollable Single-Column Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {activeTab === "upload" && (
            <div className="space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleUploadFile(file);
                  e.target.value = "";
                }}
              />

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) handleUploadFile(file);
                }}
                className={`border-2 border-dashed rounded-xl p-5 text-center transition-colors ${
                  dragActive
                    ? "border-saffron bg-saffron/5"
                    : "border-gray-300 bg-gray-50/60 hover:border-navy/50"
                }`}
              >
                <svg
                  className="w-8 h-8 text-navy/60 mx-auto mb-2"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.5"
                    d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
                  />
                </svg>
                <p className="text-sm font-semibold text-navy">
                  Drag and drop an image, or paste (Ctrl+V)
                </p>
                <p className="text-xs text-gray-500 mt-0.5">
                  JPG, PNG, WEBP, GIF, or AVIF up to 5 MB
                </p>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-navy hover:bg-navy/90 text-white text-xs font-semibold shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  <span>{uploading ? "Uploading..." : "Choose Image"}</span>
                </button>
              </div>

              {uploading && (
                <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold text-navy">
                    <span>Uploading image...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="w-full h-2 bg-blue-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-navy transition-all duration-150"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {uploadError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between gap-3">
                  <span>{uploadError}</span>
                  {lastFailedFile && (
                    <button
                      type="button"
                      onClick={() => handleUploadFile(lastFailedFile)}
                      className="px-2.5 py-1 rounded bg-red-600 text-white font-semibold hover:bg-red-700 shrink-0 cursor-pointer"
                    >
                      Retry
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === "url" && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-navy mb-1">
                  Image URL
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => handleApplyUrlInput(e.target.value)}
                    placeholder="https://..."
                    className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy outline-none text-gray-800"
                  />
                  {urlInput && (
                    <button
                      type="button"
                      onClick={() => handleApplyUrlInput(urlInput)}
                      className="px-3 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-navy hover:bg-gray-50 cursor-pointer"
                    >
                      Load
                    </button>
                  )}
                </div>
              </div>

              {urlError && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {urlError}
                </div>
              )}

              {urlPreviewStatus === "error" && !urlError && (
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center justify-between">
                  <span>Unable to load image preview from this URL.</span>
                  <button
                    type="button"
                    onClick={() => handleApplyUrlInput(urlInput)}
                    className="px-2 py-1 rounded bg-amber-600 text-white font-semibold cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === "library" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={libraryQuery}
                  onChange={(e) => setLibraryQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      setLibraryPage(1);
                      void fetchMediaLibrary(libraryQuery, 1);
                    }
                  }}
                  placeholder="Search images..."
                  className="flex-1 min-w-[160px] px-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    setLibraryPage(1);
                    void fetchMediaLibrary(libraryQuery, 1);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-navy text-white text-xs font-semibold hover:bg-navy/90 cursor-pointer"
                >
                  Search
                </button>
                <button
                  type="button"
                  disabled={syncingLibrary}
                  onClick={handleSyncExistingMedia}
                  className="px-2.5 py-1.5 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-100 disabled:opacity-50 cursor-pointer"
                  title="Import existing article, author, and company images into the library"
                >
                  {syncingLibrary ? "Syncing..." : "Sync"}
                </button>
              </div>

              {libraryError && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {libraryError}
                </div>
              )}

              {deleteBlockedInfo && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-900 space-y-1">
                  <div className="font-semibold">{deleteBlockedInfo.message}</div>
                  <ul className="list-disc list-inside text-[11px] space-y-0.5">
                    {deleteBlockedInfo.refs.map((r, i) => (
                      <li key={i} className="truncate">
                        {r}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {editingAsset && (
                <div className="p-3 rounded-lg bg-blue-50/70 border border-blue-200 space-y-2 text-xs">
                  <div className="flex items-center justify-between font-semibold text-navy">
                    <span>Edit Details: {editingAsset.filename}</span>
                    <button
                      type="button"
                      onClick={() => setEditingAsset(null)}
                      className="text-gray-500 hover:text-navy cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                  <input
                    type="text"
                    value={editAssetAlt}
                    onChange={(e) => setEditAssetAlt(e.target.value)}
                    placeholder="Image description (Alt text)"
                    className="w-full px-2.5 py-1.5 bg-white border border-gray-300 rounded text-xs"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={editAssetCaption}
                      onChange={(e) => setEditAssetCaption(e.target.value)}
                      placeholder="Caption (optional)"
                      className="px-2.5 py-1.5 bg-white border border-gray-300 rounded text-xs"
                    />
                    <input
                      type="text"
                      value={editAssetCredit}
                      onChange={(e) => setEditAssetCredit(e.target.value)}
                      placeholder="Source credit (optional)"
                      className="px-2.5 py-1.5 bg-white border border-gray-300 rounded text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveAssetMeta}
                    className="px-3 py-1 rounded bg-navy text-white font-semibold hover:bg-navy/90 cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              )}

              {loadingLibrary ? (
                <div className="py-8 text-center text-xs text-gray-500">
                  Loading images...
                </div>
              ) : libraryAssets.length === 0 ? (
                <div className="py-8 text-center text-xs text-gray-500 border border-dashed border-gray-200 rounded-xl">
                  No images in the library yet. Upload an image or click &ldquo;Sync&rdquo;.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {libraryAssets.map((asset) => {
                    const isSelected = imageUrl === asset.url;
                    return (
                      <div
                        key={asset.id}
                        className={`rounded-lg border overflow-hidden bg-white flex flex-col transition-all ${
                          isSelected
                            ? "border-navy ring-2 ring-navy/30"
                            : "border-gray-200 hover:border-navy/40"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectAsset(asset)}
                          className="relative aspect-16/10 bg-gray-100 overflow-hidden block w-full cursor-pointer"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={asset.url}
                            alt={asset.altText || asset.filename}
                            className="w-full h-full object-cover"
                          />
                        </button>
                        <div className="p-2 space-y-1 flex-1 flex flex-col justify-between text-[11px]">
                          <div>
                            <div className="font-semibold text-navy truncate" title={asset.filename}>
                              {asset.filename}
                            </div>
                            <div className="text-[10px] text-gray-500">
                              {asset.width && asset.height
                                ? `${asset.width}x${asset.height}`
                                : formatBytes(asset.sizeBytes)}{" "}
                              &bull;{" "}
                              {new Date(asset.createdAt).toLocaleDateString("en-IN", {
                                day: "2-digit",
                                month: "short",
                              })}
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-1 pt-1 border-t border-gray-100">
                            <button
                              type="button"
                              onClick={() => handleSelectAsset(asset)}
                              className="px-1.5 py-0.5 rounded bg-navy text-white font-semibold hover:bg-navy/90 cursor-pointer"
                            >
                              Select
                            </button>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  void navigator.clipboard?.writeText(asset.url);
                                  setCopiedId(asset.id);
                                  setTimeout(() => setCopiedId(null), 1500);
                                }}
                                className="px-1.5 py-0.5 rounded border border-gray-200 text-gray-600 hover:text-navy cursor-pointer"
                                title="Copy Image URL"
                              >
                                {copiedId === asset.id ? "Copied" : "Copy"}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingAsset(asset);
                                  setEditAssetAlt(asset.altText || "");
                                  setEditAssetCaption(asset.caption || "");
                                  setEditAssetCredit(asset.credit || "");
                                }}
                                className="px-1.5 py-0.5 rounded border border-gray-200 text-gray-600 hover:text-navy cursor-pointer"
                                title="Edit Details"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteAsset(asset)}
                                className="px-1.5 py-0.5 rounded border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                                title="Delete Image"
                              >
                                Del
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {libraryTotalPages > 1 && (
                <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs">
                  <span className="text-gray-500">
                    Page {libraryPage} of {libraryTotalPages} ({libraryTotal})
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={libraryPage <= 1}
                      onClick={() => {
                        const prevPage = Math.max(1, libraryPage - 1);
                        setLibraryPage(prevPage);
                        void fetchMediaLibrary(libraryQuery, prevPage);
                      }}
                      className="px-2.5 py-1 rounded border border-gray-300 disabled:opacity-40 cursor-pointer"
                    >
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={libraryPage >= libraryTotalPages}
                      onClick={() => {
                        const nextPage = libraryPage + 1;
                        setLibraryPage(nextPage);
                        void fetchMediaLibrary(libraryQuery, nextPage);
                      }}
                      className="px-2.5 py-1 rounded border border-gray-300 disabled:opacity-40 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Compact Selected Preview Strip (shown only once an image is selected) */}
          {isUrlValid && (
            <div className="bg-slate-50 border border-gray-200 rounded-xl p-3.5 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-24 h-16 rounded-lg border border-gray-200 bg-white overflow-hidden shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imageUrl}
                    alt={altText || "Selected image"}
                    onLoad={(e) => {
                      const el = e.currentTarget;
                      setUrlPreviewStatus("loaded");
                      if (el.naturalWidth && el.naturalHeight) {
                        setUrlDims({ w: el.naturalWidth, h: el.naturalHeight });
                      }
                    }}
                    onError={() => setUrlPreviewStatus("error")}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-navy truncate">
                    Selected Image
                  </div>
                  <div className="text-[11px] text-gray-500 truncate">{imageUrl}</div>
                  {urlDims && (
                    <div className="text-[11px] text-gray-500 mt-0.5">
                      {urlDims.w} &times; {urlDims.h}px
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setImageUrl("");
                    setUrlInput("");
                    setUrlDims(null);
                    setUrlPreviewStatus("idle");
                  }}
                  className="text-xs font-semibold text-gray-500 hover:text-red-600 px-2 py-1 rounded hover:bg-red-50 cursor-pointer"
                >
                  Clear
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Image Description (Alt text)
                </label>
                <input
                  type="text"
                  value={altText}
                  onChange={(e) => setAltText(e.target.value)}
                  placeholder="Describe what the image shows"
                  className="w-full px-3 py-1.5 text-sm bg-white border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy outline-none"
                />
              </div>

              {mode === "inline" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Caption (Optional)
                    </label>
                    <input
                      type="text"
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      placeholder="Caption below the image"
                      className="w-full px-3 py-1.5 text-sm bg-white border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Source Credit (Optional)
                    </label>
                    <input
                      type="text"
                      value={credit}
                      onChange={(e) => setCredit(e.target.value)}
                      placeholder="e.g. PIB / PTI / Filing"
                      className="w-full px-3 py-1.5 text-sm bg-white border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="border-t border-gray-200 bg-gray-50 px-5 py-3 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div>
            {isEditingExisting && onRemove && (
              <button
                type="button"
                onClick={() => {
                  onRemove();
                  onClose();
                }}
                className="px-3.5 py-2 rounded-lg border border-red-300 bg-white text-red-600 hover:bg-red-50 text-xs font-semibold cursor-pointer"
              >
                Remove Image
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!isUrlValid || uploading}
              onClick={handleConfirmInsert}
              className="px-5 py-2 rounded-lg bg-navy hover:bg-navy/90 text-white text-xs font-semibold shadow-xs disabled:opacity-45 cursor-pointer"
            >
              {isEditingExisting
                ? "Save Changes"
                : "Insert Image"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
