import Link from "next/link";
import type { Metadata } from "next";
import { SITE_URL } from "@/lib/seo";

export const metadata: Metadata = {
  title: "যোগাযোগ — ZUBRO ডিজিটাল বইঘর",
  description:
    "ZUBRO সম্পাদকীয় দপ্তরের সাথে যোগাযোগ, গল্প পরামর্শ, কারিগরি ত্রুটি বা ফেসবুক পাতার লিংক।",
  alternates: { canonical: `${SITE_URL}/contact` },
};

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-[#F4EFE6] text-[#191613] py-12 px-4 sm:px-6">
      <article className="max-w-3xl mx-auto bg-[#FAF7F0] border border-[#D6CCBC] p-7 sm:p-14 space-y-7 shadow-sm">
        <header className="border-b border-[#D6CCBC] pb-6 space-y-2">
          <Link
            href="/"
            className="text-xs text-[#8B261D] hover:underline inline-block"
          >
            ← মূল গ্রন্থশালায় ফিরুন
          </Link>
          <p className="font-masthead text-xs tracking-[0.26em] text-[#5E554A] uppercase pt-2">
            EDITORIAL DESK
          </p>
          <h1 className="font-displayBn text-3xl sm:text-4xl text-[#191613]">
            যোগাযোগ ও সম্পাদকীয় দপ্তর
          </h1>
        </header>

        <div className="font-serifBn text-base text-[#4E473F] leading-[1.95] space-y-5">
          <p>
            ZUBRO বইঘরের কোনো গল্প, অডিও-ড্রামা রেডিও, ধারাবাহিক উপন্যাস বা ওয়েবসাইটের কোনো অংশ নিয়ে মতামত ও পরামর্শ জানাতে চাইলে সরাসরি আমাদের অফিসিয়াল ফেসবুক পাতায় বার্তা পাঠাতে পারেন।
          </p>
          <div className="border border-[#D6CCBC] bg-[#F4EFE6] p-5 space-y-2 text-sm">
            <p>
              <strong>অফিসিয়াল ফেসবুক পাতা:</strong>{" "}
              <a
                href="https://www.facebook.com/403104726229128"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#8B261D] underline"
              >
                facebook.com/403104726229128 ↗
              </a>
            </p>
            <p>
              <strong>ওয়েবসাইট ও পাঠক ফিডব্যাক:</strong> প্রতিটি বইয়ের নিচে থাকা{" "}
              <em>“পাঠক-প্রতিক্রিয়া”</em> অংশে আপনার মতামত লিখে রাখতে পারেন।
            </p>
          </div>
        </div>

        <footer className="border-t border-[#D6CCBC] pt-6 flex items-center justify-between text-xs text-[#5E554A]">
          <Link href="/about" className="text-[#8B261D] hover:underline">
            ZUBRO সম্পর্কে
          </Link>
          <Link href="/" className="text-[#8B261D] hover:underline">
            গ্রন্থতালিকায় ফিরুন
          </Link>
        </footer>
      </article>
    </div>
  );
}
