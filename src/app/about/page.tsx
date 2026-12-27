import Link from "next/link";
import type { Metadata } from "next";
import { SITE_URL } from "@/lib/seo";

export const metadata: Metadata = {
  title: "আমাদের সম্পর্কে — ZUBRO ডিজিটাল বইঘর",
  description:
    "ZUBRO (জুব্রো) — বাংলা মাস্টারপিস গল্প, অতিপ্রাকৃত হরর, প্রেম-সংসার, থ্রিলার, ধারাবাহিক উপন্যাস এবং রাতের অডিও-ড্রামা রেডিও সম্পর্কে জানুন।",
  alternates: { canonical: `${SITE_URL}/about` },
};

export default function AboutPage() {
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
            ABOUT ZUBRO PRESS
          </p>
          <h1 className="font-displayBn text-3xl sm:text-4xl text-[#191613]">
            ZUBRO — না বলা কথা ও জীবনের গল্প
          </h1>
        </header>

        <div className="font-serifBn text-base text-[#4E473F] leading-[1.95] space-y-5">
          <p>
            <strong>ZUBRO (জুব্রো)</strong> হলো বাংলা কথাসাহিত্যের একটি স্বাধীন ডিজিটাল গ্রন্থশালা ও রাতের অডিও-ড্রামা রেডিও। বাংলাদেশের মফস্বল শহর, স্টেশন, নদীর ঘাট, পুরান ঢাকার গলি ও মধ্যবিত্ত জীবনের না-বলা অনুভূতি নিয়ে লেখা দীর্ঘ গল্প ও উপন্যাস এখানে ছাপা বইয়ের আদলে সংরক্ষণ করা হয়।
          </p>
          <p>
            আমাদের প্রকাশনায় মূলত পাঁচটি ধারার সাহিত্য নিয়মিত যুক্ত হয়: <strong>মাস্টারপিস আখ্যান</strong>, <strong>অতিপ্রাকৃত ও হরর</strong>, <strong>প্রেম ও সংসার</strong>, <strong>রহস্য ও থ্রিলার</strong> এবং প্রতি শুক্রবার রাত ৮:৩০-এ প্রকাশিত <strong>৪-পর্বের ধারাবাহিক উপন্যাস</strong>।
          </p>
          <p>
            পড়ার পাশাপাশি পাঠকেরা যেন চোখ বুজে গল্পের আবহে ডুবে যেতে পারেন, সেজন্য প্রতিটি বইয়েই যুক্ত রয়েছে <strong>“রাতের গল্পের রেডিও”</strong>—বহু চরিত্রের আলাদা কণ্ঠ, বৃষ্টির রাত বা নদীর ঢেউয়ের আবহ-শব্দ, এবং লাইন-বাই-লাইন রিড-অ্যালং সুবিধা।
          </p>
        </div>

        <footer className="border-t border-[#D6CCBC] pt-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#5E554A]">
          <span>সম্পূর্ণ বিজ্ঞাপনমুক্ত ও বিনামূল্যে পাঠযোগ্য ডিজিটাল বইঘর</span>
          <div className="flex items-center gap-4">
            <Link href="/contact" className="text-[#8B261D] hover:underline">
              যোগাযোগ
            </Link>
            <Link href="/privacy" className="text-[#8B261D] hover:underline">
              গোপনীয়তা নীতি
            </Link>
          </div>
        </footer>
      </article>
    </div>
  );
}
