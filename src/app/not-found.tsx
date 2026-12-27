import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#F4EFE6] text-[#191613] flex items-center justify-center px-4 py-16">
      <div className="max-w-lg w-full bg-[#FAF7F0] border border-[#D6CCBC] p-8 sm:p-12 text-center space-y-5 shadow-sm">
        <p className="font-masthead text-xs tracking-[0.28em] text-[#8B261D] uppercase">
          ZUBRO · ৪০৪
        </p>
        <h1 className="font-displayBn text-2xl sm:text-4xl text-[#191613] leading-snug">
          এই পাতাটি গ্রন্থশালায় পাওয়া যায়নি
        </h1>
        <p className="font-serifBn text-sm sm:text-base text-[#4E473F] leading-relaxed">
          সম্ভবত বইটির ঠিকানা বদলে গেছে অথবা গল্পটি এখনো মলাটবন্দি হয়নি। নিচের তালিকা থেকে আপনার পছন্দের গল্প খুঁজে নিন।
        </p>
        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="px-6 py-2.5 bg-[#191613] hover:bg-[#8B261D] text-[#FAF7F0] text-sm font-medium rounded-[2px] transition-colors"
          >
            মূল গ্রন্থশালায় ফিরুন
          </Link>
          <Link
            href="/category/masterpiece"
            className="px-5 py-2.5 border border-[#D6CCBC] hover:border-[#191613] text-[#191613] text-sm rounded-[2px] transition-colors"
          >
            মাস্টারপিস গল্প পড়ুন
          </Link>
        </div>
      </div>
    </div>
  );
}
