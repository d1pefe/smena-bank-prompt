import type {
  PromptType,
  TeacherTextBlocks,
  TeacherVisualBlocks,
} from "@/types/prompt";

function cleanField(value: string | undefined): string {
  return (value ?? "").trim();
}

/**
 * Собирает понятный педагогический текстовый запрос без IT-жаргона.
 */
export function assembleTextPrompt(blocks: TeacherTextBlocks): string {
  const role = cleanField(blocks.teacherRole);
  const subjectAndGrade = cleanField(blocks.subjectAndGrade);
  const studentFeatures = cleanField(blocks.studentFeatures);
  const goalAndTask = cleanField(blocks.goalAndTask);
  const structureAndElements = cleanField(blocks.structureAndElements);
  const formatAndLength = cleanField(blocks.formatAndLength);
  const tone = cleanField(blocks.tone);
  const avoid = cleanField(blocks.avoid);

  const audienceCombined = [
    subjectAndGrade,
    blocks.hasOvz && !studentFeatures.toLowerCase().includes("овз")
      ? "Учитывать особенности обучающихся с ОВЗ (доступный темп, наглядная опора, посильные формулировки)."
      : "",
    studentFeatures,
  ]
    .filter(Boolean)
    .join("\n");

  const sections: Array<{ title: string; body: string }> = [
    {
      title: "Роль педагога",
      body: role
        ? role.toLowerCase().startsWith("ты")
          ? role
          : `Ты — ${role}.`
        : "",
    },
    { title: "Предмет и класс / аудитория", body: audienceCombined },
    { title: "Цель и задача", body: goalAndTask },
    { title: "Обязательные элементы и структура", body: structureAndElements },
    { title: "Формат результата и объём", body: formatAndLength },
    { title: "Тон общения", body: tone },
    { title: "Чего избегать", body: avoid },
  ];

  return sections
    .filter((section) => section.body.length > 0)
    .map((section) => `### ${section.title}\n${section.body}`)
    .join("\n\n");
}

/**
 * Собирает запрос для наглядности (изображения, комиксы, видео, интеллект-карты, речь/ОВЗ).
 */
export function assembleVisualPrompt(
  type: PromptType,
  blocks: TeacherVisualBlocks,
): string {
  const formatLabel = cleanField(blocks.visualFormat);
  const topic = cleanField(blocks.topicOrPlot);
  const style = cleanField(blocks.visualStyle);
  const details = cleanField(blocks.ageAndDetails);
  const avoid = cleanField(blocks.avoid);

  if (type === "mindmap") {
    const parts = [
      topic ? `Создать наглядную интеллект-карту по теме «${topic}»` : "",
      style ? `Оформление: ${style}` : "",
      details ? `Ключевые ветки и возрастная аудитория: ${details}` : "",
      avoid ? `Избегать: ${avoid}` : "",
    ].filter(Boolean);
    return parts.join(". ");
  }

  if (type === "speech") {
    const parts = [
      formatLabel ? `Сценарий доступной среды (${formatLabel})` : "",
      topic ? `Учебный материал / цель: ${topic}` : "",
      style ? `Формат подачи: ${style}` : "",
      details ? `Рекомендации для учеников с ОВЗ: ${details}` : "",
      avoid ? `Ограничения: ${avoid}` : "",
    ].filter(Boolean);
    return parts.join("\n");
  }

  const lines = [
    formatLabel || topic
      ? `${formatLabel ? `${formatLabel}: ` : ""}${topic}`
      : "",
    style ? `Стиль: ${style}` : "",
    details ? `Детали и школьный контекст: ${details}` : "",
    avoid ? `Чего избегать: ${avoid}` : "",
  ].filter(Boolean);

  return lines.join("\n");
}

/**
 * Единая точка сборки педагогического запроса из блоков конструктора.
 */
export function assemblePrompt(
  type: PromptType,
  blocks: TeacherTextBlocks | TeacherVisualBlocks,
): string {
  if (type === "text") {
    return assembleTextPrompt(blocks as TeacherTextBlocks);
  }
  return assembleVisualPrompt(type, blocks as TeacherVisualBlocks);
}

const CYRILLIC_TO_LATIN: Record<string, string> = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  е: "e",
  ё: "yo",
  ж: "zh",
  з: "z",
  и: "i",
  й: "y",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "kh",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "shch",
  ъ: "",
  ы: "y",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
};

export function slugifyTitle(title: string): string {
  const lower = title.toLowerCase().trim();
  const transliterated = Array.from(lower)
    .map((ch) => CYRILLIC_TO_LATIN[ch] ?? ch)
    .join("");

  const slug = transliterated
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);

  return slug || "urok";
}

export function generatePromptSlug(title: string): string {
  const base = slugifyTitle(title);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base}-${suffix}`;
}
