import { NextResponse } from "next/server";
import type { AIEnhanceRequest, AIEnhanceResponse } from "@/types/prompt";

interface ParsedEnhancePayload {
  enhancedPrompt: string;
  enhancedBlocks?: Record<string, string | boolean>;
  rationale?: string;
  improvements?: string[];
}

function buildSystemInstruction(body: AIEnhanceRequest): string {
  const isText = body.type === "text";
  return [
    "Ты — опытный школьный методист и эксперт по применению нейросетей в общем образовании.",
    `Направление работы: ${body.type}. Рекомендованный сервис ИИ: ${body.targetModel}.`,
    "Твоя задача: бережно улучшить запрос учителя, чтобы нейросеть дала практичный, методически грамотный и безопасный ответ для школы.",
    "Обязательно проверь и усиль:",
    "1. Возрастную адекватность и понятность формулировок для указанного класса, родителей или коллег.",
    "2. Наличие чёткой структуры результата (этапы урока, тайминг в минутах, количество пунктов, критерии оценки или объём в словах).",
    "3. Деликатность и этичность в темах инклюзии / ОВЗ / РАС, психологической безопасности и общения с родителями.",
    "4. Полное сохранение всех шаблонных подстановок вида {{предмет}}, {{тема}}, {{класс}} или [укажи класс] без искажения их имён.",
    "5. Отсутствие лишнего технического жаргона — пиши живым, ясным языком для педагога.",
    isText
      ? "6. Для текстового запроса верни обновлённые поля enhancedBlocks: teacherRole, subjectAndGrade, studentFeatures, goalAndTask, structureAndElements, formatAndLength, tone, avoid."
      : "6. Для наглядности, видео, интеллект-карты или доступной среды верни обновлённые поля enhancedBlocks: visualFormat, topicOrPlot, visualStyle, ageAndDetails, avoid.",
    "7. Ответь СТРОГО валидным JSON без обёрток markdown со структурой:",
    '{ "enhancedPrompt": "готовый текст запроса", "enhancedBlocks": { ... }, "rationale": "краткий совет методиста, что именно стало лучше", "improvements": ["улучшение 1", "улучшение 2"] }',
  ].join("\n");
}

function buildUserPayload(body: AIEnhanceRequest): string {
  return JSON.stringify(
    {
      type: body.type,
      targetService: body.targetModel,
      blocks: body.blocks,
      compiledPrompt: body.compiledPrompt,
    },
    null,
    2,
  );
}

function safeExtractJson(raw: string): ParsedEnhancePayload | null {
  const trimmed = raw.trim();
  const cleaned = trimmed
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();

  try {
    const parsed = JSON.parse(cleaned) as Partial<ParsedEnhancePayload>;
    if (
      typeof parsed.enhancedPrompt === "string" &&
      parsed.enhancedPrompt.trim()
    ) {
      return {
        enhancedPrompt: parsed.enhancedPrompt.trim(),
        enhancedBlocks:
          parsed.enhancedBlocks && typeof parsed.enhancedBlocks === "object"
            ? parsed.enhancedBlocks
            : undefined,
        rationale:
          typeof parsed.rationale === "string" ? parsed.rationale : undefined,
        improvements: Array.isArray(parsed.improvements)
          ? parsed.improvements.filter(
              (x): x is string => typeof x === "string",
            )
          : undefined,
      };
    }
  } catch {
    // ignore
  }
  return null;
}

async function callOpenAICompatible(
  body: AIEnhanceRequest,
  apiKey: string,
): Promise<ParsedEnhancePayload> {
  const baseUrl = (
    process.env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1"
  ).replace(/\/+$/, "");
  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: buildSystemInstruction(body) },
        { role: "user", content: buildUserPayload(body) },
      ],
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(
      `OpenAI API error (${response.status}): ${text.slice(0, 200)}`,
    );
  }

  const json = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = json.choices?.[0]?.message?.content ?? "";
  const parsed = safeExtractJson(content);
  if (!parsed) {
    throw new Error(
      "Не удалось разобрать JSON-ответ от OpenAI-совместимого API",
    );
  }
  return parsed;
}

async function callGemini(
  body: AIEnhanceRequest,
  apiKey: string,
): Promise<ParsedEnhancePayload> {
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: buildSystemInstruction(body) }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: buildUserPayload(body) }],
        },
      ],
      generationConfig: {
        temperature: 0.4,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(
      `Gemini API error (${response.status}): ${text.slice(0, 200)}`,
    );
  }

  const json = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  const content = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  const parsed = safeExtractJson(content);
  if (!parsed) {
    throw new Error("Не удалось разобрать JSON-ответ от Gemini API");
  }
  return parsed;
}

export async function POST(request: Request) {
  let body: AIEnhanceRequest;
  try {
    body = (await request.json()) as AIEnhanceRequest;
  } catch {
    return NextResponse.json<AIEnhanceResponse>(
      { configured: true, message: "Некорректный формат запроса" },
      { status: 400 },
    );
  }

  if (!body || !body.compiledPrompt?.trim()) {
    return NextResponse.json<AIEnhanceResponse>(
      { configured: true, message: "Передайте непустой черновик запроса" },
      { status: 400 },
    );
  }

  const openAiKey = process.env.OPENAI_API_KEY?.trim() ?? "";
  const geminiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  const preferred = process.env.AI_PROVIDER?.trim().toLowerCase();

  if (!openAiKey && !geminiKey) {
    return NextResponse.json<AIEnhanceResponse>(
      {
        configured: false,
        message:
          "API-ключ для ИИ-методиста не настроен в .env.local (задайте OPENAI_API_KEY или GEMINI_API_KEY).",
      },
      { status: 200 },
    );
  }

  const useGemini =
    preferred === "gemini"
      ? Boolean(geminiKey)
      : preferred === "openai"
        ? !openAiKey && Boolean(geminiKey)
        : !openAiKey && Boolean(geminiKey);

  try {
    const result = useGemini
      ? await callGemini(body, geminiKey)
      : await callOpenAICompatible(body, openAiKey);

    return NextResponse.json<AIEnhanceResponse>({
      configured: true,
      provider: useGemini ? "gemini" : "openai",
      enhancedPrompt: result.enhancedPrompt,
      enhancedBlocks: result.enhancedBlocks,
      rationale: result.rationale,
      improvements: result.improvements,
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Ошибка при обращении к ИИ-провайдеру";
    return NextResponse.json<AIEnhanceResponse>(
      {
        configured: true,
        provider: useGemini ? "gemini" : "openai",
        message,
      },
      { status: 502 },
    );
  }
}
