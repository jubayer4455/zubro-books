"use client";

import React from "react";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="bn">
      <body className="min-h-screen bg-[#F4EFE6] text-[#191613] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#FAF7F0] border border-[#D6CCBC] p-8 text-center space-y-4">
          <p className="text-xs tracking-[0.26em] text-[#8B261D] uppercase">
            ZUBRO
          </p>
          <h1 className="text-2xl font-semibold">
            অপ্রত্যাশিত ত্রুটি ঘটেছে
          </h1>
          <p className="text-sm text-[#4E473F]">
            অনুগ্রহ করে পাতাটি রিফ্রেশ করে আবার চেষ্টা করুন।
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="px-5 py-2.5 bg-[#191613] text-[#FAF7F0] text-sm rounded-[2px]"
          >
            রিলোড করুন
          </button>
        </div>
      </body>
    </html>
  );
}
