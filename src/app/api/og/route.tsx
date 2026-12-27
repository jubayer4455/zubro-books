import { NextRequest } from "next/server";
import { ImageResponse } from "next/og";

export const runtime = "edge";

export async function GET(req: NextRequest) {
  const customTitle = (req.nextUrl.searchParams.get("title") || "").trim().slice(0, 90);
  const customCat = (req.nextUrl.searchParams.get("cat") || "").trim().slice(0, 40);
  const displayHeadline = customTitle || "ZUBRO";
  const isCustomBook = Boolean(customTitle);

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          position: "relative",
          backgroundColor: "#F4EFE6",
          color: "#191613",
          fontFamily: "Georgia, serif",
        }}
      >
        {/* Bookbinder Cloth Spine */}
        <div
          style={{
            width: "34px",
            height: "630px",
            backgroundColor: "#7D231B",
            display: "flex",
          }}
        />

        {/* Editorial Double-Rule Print Sheet */}
        <div
          style={{
            flex: 1,
            margin: "36px 44px 36px 36px",
            border: "2px solid #2B2520",
            padding: "10px",
            display: "flex",
          }}
        >
          <div
            style={{
              flex: 1,
              border: "1px solid #C8BDA9",
              backgroundColor: "#FAF7F0",
              padding: "46px 64px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                borderBottom: "1px solid #D6CCBC",
                paddingBottom: "18px",
                fontSize: "18px",
                letterSpacing: "4px",
                color: "#7D231B",
                textTransform: "uppercase",
              }}
            >
              <span>{customCat || "ZUBRO · বাংলা ডিজিটাল বইঘর"}</span>
              <span style={{ color: "#5E554A" }}>DHAKA EDITION</span>
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                textAlign: "center",
                gap: "18px",
              }}
            >
              <div
                style={{
                  fontSize: isCustomBook ? "58px" : "92px",
                  fontWeight: 700,
                  letterSpacing: isCustomBook ? "1px" : "22px",
                  color: "#191613",
                  lineHeight: 1.15,
                  maxWidth: "900px",
                }}
              >
                {displayHeadline}
              </div>
              <div
                style={{
                  width: "96px",
                  height: "3px",
                  backgroundColor: "#7D231B",
                  display: "flex",
                }}
              />
              <div
                style={{
                  fontSize: "26px",
                  color: "#4E473F",
                  letterSpacing: "1px",
                  maxWidth: "840px",
                  lineHeight: 1.5,
                }}
              >
                {isCustomBook
                  ? "ZUBRO — না বলা কথা ও জীবনের গল্প · বই ও রাতের গল্পের রেডিও"
                  : "না বলা কথা ও জীবনের গল্প — মাস্টারপিস, হরর, থ্রিলার ও ধারাবাহিক উপন্যাস"}
              </div>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                borderTop: "1px solid #D6CCBC",
                paddingTop: "18px",
                fontSize: "17px",
                letterSpacing: "3px",
                color: "#5E554A",
              }}
            >
              <span>PRINT-EDITION READER & RADIO</span>
              <span style={{ color: "#191613", fontWeight: 600 }}>
                zubrobooks.vercel.app
              </span>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  );
}
