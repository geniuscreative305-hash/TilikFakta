import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/auth";

export const dynamic = "force-dynamic";

const ALLOWED_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB
const GEMINI_MODELS = ["gemini-2.5-flash", "gemini-2.0-flash"];

interface GeminiOcrPayload {
  suggested_title?: string;
  extracted_text?: string;
}

function parseGeminiJsonResponse(rawText: string): GeminiOcrPayload | null {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    const parsed = JSON.parse(cleaned) as GeminiOcrPayload;
    if (typeof parsed.extracted_text === "string") {
      return {
        suggested_title:
          typeof parsed.suggested_title === "string"
            ? parsed.suggested_title.trim()
            : "",
        extracted_text: parsed.extracted_text.trim()
      };
    }
  } catch {
    // Fall back to plain extracted text if model returned clean text instead of JSON
    if (cleaned.length > 0) {
      return {
        suggested_title: "",
        extracted_text: cleaned
      };
    }
  }
  return null;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim() || "";
    if (!apiKey) {
      return NextResponse.json(
        { available: false, reason: "missing_api_key" },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    }

    const ip = getClientIp(request);
    const rate = checkRateLimit({
      key: "public-ocr:" + ip,
      maxRequests: 15,
      windowMs: 60 * 1000,
      blockDurationMs: 2 * 60 * 1000
    });
    if (!rate.allowed) {
      return NextResponse.json(
        {
          available: false,
          error:
            "Batas pembacaan gambar sementara tercapai. Tunggu " +
            rate.retryAfterSeconds +
            " detik."
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) }
        }
      );
    }

    const formData = await request.formData().catch(() => null);
    if (!formData) {
      return NextResponse.json(
        { available: false, error: "Payload unggahan gambar tidak valid." },
        { status: 400 }
      );
    }

    const file = formData.get("image");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { available: false, error: "File gambar tidak ditemukan." },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        {
          available: false,
          error: "Format gambar harus PNG, JPG, atau WEBP."
        },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        {
          available: false,
          error: "Ukuran gambar maksimal 4 MB untuk pemrosesan sementara."
        },
        { status: 400 }
      );
    }

    // Ephemeral in-memory conversion only (zero disk, zero Blob, zero DB binary)
    const arrayBuffer = await file.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString("base64");

    const instruction =
      "Baca seluruh teks yang terlihat pada gambar tangkapan layar atau poster ini dengan teliti dalam bahasa aslinya (Bahasa Indonesia atau Inggris). " +
      "Susun teks secara berurutan dari judul utama, subjudul, hingga isi paragraf atau poin. " +
      "Abaikan elemen dekoratif, garis, atau logo yang tidak membentuk teks bermakna. Jangan mengarang teks yang tidak ada di gambar. " +
      'Kembalikan HANYA objek JSON valid tanpa markdown dengan format: {"suggested_title":"judul utama singkat maksimal 120 karakter","extracted_text":"seluruh teks yang terbaca dipisah baris baru rapi"}.';

    const requestBody = JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [
            { text: instruction },
            {
              inline_data: {
                mime_type: file.type,
                data: base64Data
              }
            }
          ]
        }
      ],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 1500,
        responseMimeType: "application/json"
      }
    });

    for (const model of GEMINI_MODELS) {
      const endpoint =
        "https://generativelanguage.googleapis.com/v1beta/models/" +
        model +
        ":generateContent";

      const apiRes = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: requestBody,
        cache: "no-store"
      });

      if (!apiRes.ok) {
        continue;
      }

      const apiJson = (await apiRes.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{ text?: string }>;
          };
        }>;
      };

      const rawOutput =
        apiJson.candidates?.[0]?.content?.parts
          ?.map((p) => p.text || "")
          .join("\n")
          .trim() || "";

      const parsed = parseGeminiJsonResponse(rawOutput);
      if (parsed && parsed.extracted_text) {
        return NextResponse.json(
          {
            available: true,
            provider: "gemini-ephemeral",
            suggested_title: parsed.suggested_title || "",
            extracted_text: parsed.extracted_text
          },
          { status: 200, headers: { "Cache-Control": "no-store" } }
        );
      }
    }

    return NextResponse.json(
      { available: false, reason: "upstream_unavailable" },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { available: false, reason: "ocr_fallback" },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }
}

