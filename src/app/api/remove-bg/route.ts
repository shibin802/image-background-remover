import { NextRequest, NextResponse } from "next/server";

// Rate limit: simple in-memory store (resets on cold starts on CF Pages)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT = 10; // requests per minute
const RATE_WINDOW = 60_000; // 1 minute in ms

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_WINDOW });
    return false;
  }
  if (entry.count >= RATE_LIMIT) {
    return true;
  }
  entry.count++;
  return false;
}

export async function POST(req: NextRequest) {
  // Rate limit
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
    req.headers.get("cf-connecting-ip") ??
    "unknown";

  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a minute and try again." },
      { status: 429 }
    );
  }

  // Parse multipart form
  let imageData: ArrayBuffer | null = null;
  let contentType = "";

  try {
    const formData = await req.formData();
    const file = formData.get("image");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No image file provided." }, { status: 400 });
    }

    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "File too large. Max 10MB." }, { status: 400 });
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { error: "Unsupported file type. Use JPEG, PNG, or WEBP." },
        { status: 400 }
      );
    }

    imageData = await file.arrayBuffer();
    contentType = file.type;
  } catch {
    return NextResponse.json({ error: "Failed to read image file." }, { status: 400 });
  }

  // Call Remove.bg API
  const apiKey = process.env.REMOVE_BG_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Remove.bg API key not configured." },
      { status: 500 }
    );
  }

  try {
    const removeBgRes = await fetch("https://api.remove.bg/v1.0/removebg", {
      method: "POST",
      headers: {
        "X-Api-Key": apiKey,
      },
      body: (() => {
        const fd = new FormData();
        fd.append("image_file", new Blob([imageData!], { type: contentType }), "image");
        fd.append("size", "auto");
        fd.append("format", "png");
        return fd;
      })(),
    });

    if (!removeBgRes.ok) {
      const errBody = await removeBgRes.text().catch(() => "");
      console.error("Remove.bg error:", errBody);

      // Handle quota exceeded
      if (removeBgRes.status === 402) {
        return NextResponse.json(
          { error: "Remove.bg quota exceeded. Free tier limit reached." },
          { status: 402 }
        );
      }

      return NextResponse.json(
        { error: `Remove.bg API error: ${removeBgRes.status}` },
        { status: removeBgRes.status }
      );
    }

    const resultBuffer = await removeBgRes.arrayBuffer();

    return new NextResponse(resultBuffer, {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Remove.bg fetch error:", err);
    return NextResponse.json(
      { error: "Failed to process image. Please try again." },
      { status: 500 }
    );
  }
}
