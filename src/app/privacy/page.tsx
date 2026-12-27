import Link from "next/link";
import type { Metadata } from "next";
import { SITE_URL } from "@/lib/seo";

export const metadata: Metadata = {
  title: "গোপনীয়তা নীতি — ZUBRO ডিজিটাল বইঘর",
  description:
    "ZUBRO ডিজিটাল বইঘরে পাঠকের গোপনীয়তা, ব্রাউজার স্টোরেজ, মন্তব্য ও অডিও ক্যাশ ব্যবহারের নীতিমালা।",
  alternates: { canonical: `${SITE_URL}/privacy` },
};

export default function PrivacyPage() {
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
            PRIVACY POLICY
          </p>
          <h1 className="font-displayBn text-3xl sm:text-4xl text-[#191613]">
            গোপনীয়তা নীতি (Privacy Policy)
          </h1>
        </header>

        <div className="font-serifBn text-base text-[#4E473F] leading-[1.95] space-y-5">
          <p>
            <strong>১. কোনো ব্যক্তিগত অ্যাকাউন্ট বা ট্র্যাকিং নেই:</strong> ZUBRO বইঘরে গল্প পড়তে বা রেডিও শুনতে কোনো সাইন-আপ, ইমেইল বা ফোন নম্বরের প্রয়োজন হয় না। আমরা কোনো বিজ্ঞাপন নেটওয়ার্ক বা থার্ড-পার্টি ট্র্যাকিং কুকি ব্যবহার করি না।
          </p>
          <p>
            <strong>২. আপনার ব্রাউজারে সংরক্ষিত তথ্য:</strong> আপনি কোন বইটি কতটুকু পড়েছেন, কোনগুলো বুকমার্ক বা প্রিয় তালিকায় রেখেছেন এবং আপনার নির্বাচিত কাগজের রঙ ও ফন্ট সাইজ কেবল আপনার নিজস্ব ডিভাইসের <code>localStorage</code> এবং <code>IndexedDB</code> অডিও ক্যাশে সংরক্ষিত থাকে।
          </p>
          <p>
            <strong>৩. পাঠকের অনুভূতি ও মন্তব্য:</strong> কোনো বইয়ের নিচে আপনি যদি স্বেচ্ছায় নাম ও মন্তব্য জমা দেন, তা কেবল ওই বইয়ের পাঠক-প্রতিক্রিয়া অংশে প্রদর্শনের জন্য ডাটাবেসে সংরক্ষিত হয়। অনুগ্রহ করে মন্তব্যে ব্যক্তিগত সংবেদনশীল তথ্য লিখবেন না।
          </p>
          <p>
            <strong>৪. যোগাযোগ ও সংশোধন:</strong> কোনো মন্তব্য সরাতে চাইলে বা গোপনীয়তা সংক্রান্ত প্রশ্ন থাকলে আমাদের <Link href="/contact" className="text-[#8B261D] underline">যোগাযোগ পাতায়</Link> দেওয়া মাধ্যম ব্যবহার করতে পারেন।
          </p>
        </div>

        <footer className="border-t border-[#D6CCBC] pt-6 flex items-center justify-between text-xs text-[#5E554A]">
          <span>সর্বশেষ হালনাগাদ: ডিসেম্বর ২০২৬</span>
          <Link href="/" className="text-[#8B261D] hover:underline">
            গ্রন্থতালিকায় ফিরুন
          </Link>
        </footer>
      </article>
    </div>
  );
}
