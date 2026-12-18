"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

interface EditorPopoverProps {
  open: boolean;
  anchorEl: HTMLElement | null;
  preferredAlign?: "left" | "right";
  widthClass?: string;
  onClose: () => void;
  restoreFocusOnEscape?: boolean;
  children: React.ReactNode;
}

interface PopoverCoords {
  top: number;
  left: number;
  maxHeight: number;
  ready: boolean;
}

/**
 * Collision-aware floating portal popover for editor toolbars.
 * Escapes card/scroll clipping and sidebar stacking contexts while clamping
 * cleanly within usable viewport and sidebar bounds.
 */
export default function EditorPopover({
  open,
  anchorEl,
  preferredAlign = "left",
  widthClass = "w-56",
  onClose,
  restoreFocusOnEscape = true,
  children,
}: EditorPopoverProps) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<PopoverCoords>({
    top: 0,
    left: 0,
    maxHeight: 360,
    ready: false,
  });

  const recomputePosition = useCallback(() => {
    if (!open || !anchorEl || !popoverRef.current) return;

    const anchorRect = anchorEl.getBoundingClientRect();
    const menuRect = popoverRef.current.getBoundingClientRect();

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 8;

    // Respect visible fixed sidebar right boundary on desktop
    let minLeft = margin;
    const sidebar = document.querySelector('[data-admin-sidebar="true"]');
    if (sidebar) {
      const sbRect = sidebar.getBoundingClientRect();
      // Desktop docked sidebar sits inside viewport at left >= 0 and width < vw
      if (sbRect.width > 0 && sbRect.left >= 0 && sbRect.right < vw - 160) {
        minLeft = Math.max(minLeft, Math.ceil(sbRect.right) + margin);
      }
    }

    // Dismiss automatically if trigger scrolled completely out of visible workspace header/viewport
    const header = document.querySelector('[data-admin-header="true"]');
    const minVisibleTop = header ? header.getBoundingClientRect().bottom - 4 : 0;
    if (anchorRect.bottom < minVisibleTop || anchorRect.top > vh) {
      onClose();
      return;
    }

    const menuWidth = menuRect.width || 240;
    const maxLeft = Math.max(minLeft, vw - menuWidth - margin);

    let left =
      preferredAlign === "right" ? anchorRect.right - menuWidth : anchorRect.left;

    // Automatic horizontal flip if preferred edge overflows viewport or sidebar
    if (left < minLeft) {
      const flippedRight = anchorRect.left;
      left = flippedRight + menuWidth <= vw - margin ? flippedRight : minLeft;
    } else if (left > maxLeft) {
      const flippedLeft = anchorRect.right - menuWidth;
      left = flippedLeft >= minLeft ? flippedLeft : maxLeft;
    }
    left = Math.min(maxLeft, Math.max(minLeft, Math.round(left)));

    // Vertical placement with automatic flip above trigger if space below is tight
    const spaceBelow = vh - anchorRect.bottom - margin;
    const spaceAbove = anchorRect.top - Math.max(margin, minVisibleTop);
    const naturalHeight = menuRect.height || 260;

    let top: number;
    let maxHeight: number;
    if (spaceBelow >= Math.min(naturalHeight, 220) || spaceBelow >= spaceAbove) {
      top = Math.round(anchorRect.bottom + 6);
      maxHeight = Math.max(140, Math.floor(spaceBelow - 6));
    } else {
      maxHeight = Math.max(140, Math.floor(spaceAbove - 6));
      const renderedHeight = Math.min(naturalHeight, maxHeight);
      top = Math.max(margin, Math.round(anchorRect.top - renderedHeight - 6));
    }

    setCoords({ top, left, maxHeight, ready: true });
  }, [open, anchorEl, preferredAlign, onClose]);

  useLayoutEffect(() => {
    if (!open) return;
    const raf = window.requestAnimationFrame(() => {
      recomputePosition();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [open, recomputePosition, children]);

  useEffect(() => {
    if (!open) return;

    const handleViewportChange = (ev: Event) => {
      // Do not dismiss or jump when scrolling inside the popover menu itself
      if (
        ev.type === "scroll" &&
        popoverRef.current &&
        ev.target instanceof Node &&
        popoverRef.current.contains(ev.target)
      ) {
        return;
      }
      recomputePosition();
    };

    const handleMouseDown = (ev: MouseEvent) => {
      const target = ev.target as Node | null;
      if (!target) return;
      if (popoverRef.current?.contains(target)) return;
      if (anchorEl?.contains(target)) return;
      onClose();
    };

    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        onClose();
        if (restoreFocusOnEscape) {
          anchorEl?.focus();
        }
      }
    };

    window.addEventListener("resize", handleViewportChange);
    document.addEventListener("scroll", handleViewportChange, true);
    document.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("keydown", handleKeyDown, true);

    return () => {
      window.removeEventListener("resize", handleViewportChange);
      document.removeEventListener("scroll", handleViewportChange, true);
      document.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [open, anchorEl, onClose, recomputePosition, restoreFocusOnEscape]);

  if (!open || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      ref={popoverRef}
      data-editor-popover="true"
      style={{
        position: "fixed",
        top: `${coords.top}px`,
        left: `${coords.left}px`,
        maxHeight: `${coords.maxHeight}px`,
        visibility: coords.ready ? "visible" : "hidden",
      }}
      className={`z-[75] ${widthClass} bg-white border border-gray-200 rounded-xl shadow-xl overflow-y-auto font-sans`}
    >
      {children}
    </div>,
    document.body
  );
}
