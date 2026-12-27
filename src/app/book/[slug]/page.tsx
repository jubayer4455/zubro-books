import React, { cache } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  BOOK_LIST_COLUMNS,
  getSupabaseClient,
  ZubroBook,
  ZubroReaderNote,
} from "@/lib/supabase";
import {
  buildBookJsonLd,
  buildBookKeywords,
  safeJsonLd,
  SITE_URL,
} from "@/lib/seo";
import BookReaderView from "@/components/BookReaderView";

export const revalidate = 30;

const getPublishedBookBySlug = cache(async (slug: string) => {
  const supabase = getSupabaseClient();
  const { data } = await supabase
    .from("zubro_books")
    .select("*")
    .eq("slug", slug)
    .eq("is_published", true)
    .eq("is_archived", false)
    .maybeSingle();
  return data as ZubroBook | null;
});

export async function generateMetadata(context: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await context.params;
  const book = await getPublishedBookBySlug(slug);

  if (!book) {
    return {
      title: "বই পাওয়া যায়নি — ZUBRO",
      robots: { index: false, follow: false },
    };
  }

  const canonicalUrl = `${SITE_URL}/book/${slug}`;
  const absCoverUrl = book.cover_image_url
    ? `${SITE_URL}/api/cover/${slug}?ed=2`
    : `${SITE_URL}/api/og?title=${encodeURIComponent(
        book.title
      )}&cat=${encodeURIComponent(book.category_label || "বাংলা গল্প")}`;
  const ogWidth = book.cover_image_url ? 720 : 1200;
  const ogHeight = book.cover_image_url ? 1080 : 630;
  const desc =
    book.excerpt ||
    book.subtitle ||
    `${book.title} — ZUBRO ডিজিটাল বইঘরে বাংলা ${book.category_label || "গল্প"} পড়ুন।`;

  return {
    title: `${book.title} — ${book.category_label || "বাংলা গল্প"} | ZUBRO`,
    description: desc,
    keywords: buildBookKeywords(book),
    authors: [{ name: "ZUBRO", url: SITE_URL }],
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: "article",
      locale: "bn_BD",
      siteName: "ZUBRO — না বলা কথা ও জীবনের গল্প",
      title: `${book.title} — ZUBRO`,
      description: desc,
      url: canonicalUrl,
      publishedTime: book.published_at,
      section: book.category_label || "বাংলা গল্প",
      images: [
        {
          url: absCoverUrl,
          width: ogWidth,
          height: ogHeight,
          alt: `${book.title} — ${book.category_label || "বাংলা গল্প"} বইয়ের প্রচ্ছদ`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${book.title} — ZUBRO`,
      description: desc,
      images: [absCoverUrl],
    },
  };
}

export default async function BookDetailPage(context: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await context.params;
  const book = await getPublishedBookBySlug(slug);

  if (!book) {
    notFound();
  }

  const supabase = getSupabaseClient();
  const [{ data: candidateRelated }, { data: notes }] = await Promise.all([
    supabase
      .from("zubro_books")
      .select(BOOK_LIST_COLUMNS)
      .eq("is_published", true)
      .eq("is_archived", false)
      .neq("slug", slug)
      .order("published_at", { ascending: false })
      .limit(12),
    supabase
      .from("zubro_reader_notes")
      .select("id, book_slug, reader_name, note_text, created_at")
      .eq("book_slug", slug)
      .eq("is_hidden", false)
      .order("created_at", { ascending: false })
      .limit(40),
  ]);

  const pool = (candidateRelated || []) as ZubroBook[];
  const sameCat = pool.filter((b) => b.category === book.category);
  const others = pool.filter((b) => b.category !== book.category);
  const related = [...sameCat, ...others].slice(0, 3);

  const jsonLd = buildBookJsonLd(book);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />
      <BookReaderView
        book={book}
        moreBooks={related}
        initialNotes={(notes || []) as ZubroReaderNote[]}
      />
    </>
  );
}
