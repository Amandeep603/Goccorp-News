"use client";

import { useEffect } from "react";

declare global {
  interface Window {
    google?: {
      translate?: {
        TranslateElement?: new (
          options: {
            pageLanguage: string;
            includedLanguages: string;
            autoDisplay: boolean;
          },
          elementId: string
        ) => unknown;
      };
    };
    googleTranslateElementInit?: () => void;
  }
}

let isScriptInjected = false;

export function loadGoogleTranslateScript() {
  if (typeof window === "undefined") return;
  if (isScriptInjected || document.getElementById("google-translate-script")) {
    return;
  }
  isScriptInjected = true;

  window.googleTranslateElementInit = () => {
    if (window.google?.translate?.TranslateElement) {
      new window.google.translate.TranslateElement(
        {
          pageLanguage: "en",
          includedLanguages: "hi",
          autoDisplay: false,
        },
        "google_translate_element"
      );
    }
  };

  const script = document.createElement("script");
  script.id = "google-translate-script";
  script.src =
    "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
  script.async = true;
  document.body.appendChild(script);
}

export default function GoogleTranslate() {
  useEffect(() => {
    if (typeof window !== "undefined" && window.location.pathname.startsWith("/admin")) {
      return;
    }
    // Only load if user previously explicitly selected Hindi
    if (document.cookie.includes("googtrans=/en/hi")) {
      loadGoogleTranslateScript();
    }
  }, []);

  return <div id="google_translate_element" className="notranslate" translate="no" />;
}
