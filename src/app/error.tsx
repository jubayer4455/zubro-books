"use client";

import React from "react";
import Link from "next/link";

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen bg-[#F4EFE6] text-[#191613] flex items-center justify-center px-4 py-16">
      <div className="max-w-md w-full bg-[#FAF7F0] border border-[#D6CCBC] p-8 sm:p-10 text-center space-y-4 shadow-sm">
        <p className="font-masthead text-xs tracking-[0.26em] text-[#8B261D] uppercase">
          ZUBRO PRESS
        </p>
        <h1 className="font-displayBn text-2xl text-[#191613]">
          পাতাটি লোড করতে সাময়িক ত্রুটি হয়েছে
        </h1>
        <p className="font-serifBn text-sm text-[#4E473F] leading-relaxed">
          সার্ভার বা নেটওয়ার্ক সংযোগে সাময়িক সমস্যা দেখা দিয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।
        </p>
        <div className="pt-2 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="px-5 py-2.5 bg-[#8B261D] text-[#FAF7F0] text-sm font-medium rounded-[2px]"
          >
            আবার চেষ্টা করুন
          </button>
          <Link
            href="/"
            className="px-5 py-2.5 border border-[#D6CCBC] text-[#191613] text-sm rounded-[2px]"
          >
            মূল পাতায় ফিরুন
          </Link>
        </div>
      </div>
    </div>
  );
}
