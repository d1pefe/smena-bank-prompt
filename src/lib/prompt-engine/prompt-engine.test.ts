import { describe, expect, it } from "vitest";
import {
  AI_SERVICES,
  assemblePrompt,
  assembleTextPrompt,
  assembleVisualPrompt,
  diagnoseVariableSyntax,
  EMPTY_TEXT_BLOCKS,
  EMPTY_VISUAL_BLOCKS,
  extractVariables,
  extractVariablesFromPrompt,
  interpolateVariables,
  PROMPT_TYPES,
  scorePrompt,
  slugifyTitle,
  splitPromptSegments,
} from "./index";

describe("prompt-engine (ПромптХаб для учителя): variables", () => {
  it("extracts both {{curly}} and [bracket] variables without matching Markdown links", () => {
    const text =
      "Создай план урока по предмету {{предмет}} для [укажи класс] на тему [вставьте тему]. См. [пример ссылки](https://example.com) и повтор {{предмет}}.";
    expect(extractVariables(text)).toEqual([
      "предмет",
      "укажи класс",
      "вставьте тему",
    ]);
  });

  it("extracts variables from pedagogical blocks and compiled text", () => {
    const vars = extractVariablesFromPrompt(
      {
        teacherRole: "Учитель по {{предмет}}",
        subjectAndGrade: "[укажи класс]",
        hasOvz: true,
      },
      "Тема урока: {{тема}}",
    );
    expect(vars).toEqual(["предмет", "укажи класс", "тема"]);
  });

  it("interpolates both {{...}} and [...] placeholders", () => {
    const tpl =
      "Урок по предмету {{предмет}} для [укажи класс], тема: {{тема}}.";
    const filled = interpolateVariables(tpl, {
      предмет: "Биология",
      "укажи класс": "6 класс",
      тема: "",
    });
    expect(filled).toBe(
      "Урок по предмету Биология для 6 класс, тема: {{тема}}.",
    );
  });

  it("splits text into segments for safe UI highlighting of {{...}} and [...]", () => {
    const segments = splitPromptSegments("Предмет: {{предмет}}, класс: [5 класс].");
    expect(segments).toEqual([
      { type: "text", content: "Предмет: " },
      { type: "variable", content: "{{предмет}}", name: "предмет" },
      { type: "text", content: ", класс: " },
      { type: "variable", content: "[5 класс]", name: "5 класс" },
      { type: "text", content: "." },
    ]);
  });

  it("diagnoses broken curly braces", () => {
    const clean = diagnoseVariableSyntax("Тема {{тема}} для [укажи класс]");
    expect(clean.hasSyntaxIssues).toBe(false);
    expect(clean.validVariables).toEqual(["тема", "укажи класс"]);

    const broken = diagnoseVariableSyntax("Тест {{}} и {{незакрытая");
    expect(broken.hasSyntaxIssues).toBe(true);
    expect(broken.emptyBracesCount).toBe(1);
    expect(broken.unclosedCount).toBe(1);
  });
});

describe("prompt-engine (ПромптХаб для учителя): builder & catalog", () => {
  it("exposes 5 pedagogical prompt directions and all 17 AI services", () => {
    expect(PROMPT_TYPES.map((t) => t.id)).toEqual([
      "text",
      "image",
      "video",
      "mindmap",
      "speech",
    ]);
    expect(AI_SERVICES.length).toBe(17);
  });

  it("assembles pedagogical text prompt without IT jargon", () => {
    const result = assembleTextPrompt({
      teacherRole: "Учитель начальных классов",
      subjectAndGrade: "Окружающий мир, 2 класс",
      studentFeatures: "",
      hasOvz: true,
      goalAndTask: "Разработать увлекательный урок «Природа в нашем крае»",
      structureAndElements: "3 этапа, 2 формы активности, 1 итоговое задание",
      formatAndLength: "План урока на 40 минут",
      tone: "Увлекательный и понятный для детей",
      avoid: "Сложных академических терминов",
    });

    expect(result).toContain("### Роль педагога\nТы — Учитель начальных классов.");
    expect(result).toContain("Учитывать особенности обучающихся с ОВЗ");
    expect(result).toContain("### Цель и задача\nРазработать увлекательный урок");
    expect(result).toContain("### Чего избегать\nСложных академических терминов");
  });

  it("assembles mindmap and speech/OVZ prompts cleanly", () => {
    const mindmap = assembleVisualPrompt("mindmap", {
      visualFormat: "Интеллект-карта",
      topicOrPlot: "Здоровый образ жизни",
      visualStyle: "Цветные ветки с иконками",
      ageAndDetails: "5–7 классы, 5 основных разделов",
      avoid: "Перегруженного мелкого текста",
    });
    expect(mindmap).toContain("интеллект-карту по теме «Здоровый образ жизни»");

    const speech = assemblePrompt("speech", {
      visualFormat: "Доступная среда",
      topicOrPlot: "Озвучка параграфа по истории для 6 класса",
      visualStyle: "FreeTTS — спокойный темп речи",
      ageAndDetails: "Для учащихся с ослабленным зрением",
      avoid: "Быстрого темпа и фоновой музыки",
    });
    expect(speech).toContain("Сценарий доступной среды");
  });

  it("transliterates Russian titles into URL slugs", () => {
    expect(slugifyTitle("План урока по биологии 6 класс!")).toBe(
      "plan-uroka-po-biologii-6-klass",
    );
  });
});

describe("prompt-engine (ПромптХаб для учителя): pedagogical scorer", () => {
  it("scores empty text prompt as draft (0)", () => {
    const result = scorePrompt({
      type: "text",
      blocks: EMPTY_TEXT_BLOCKS,
      compiledPrompt: "",
    });
    expect(result.score).toBe(0);
    expect(result.level).toBe("draft");
    expect(result.label).toBe("Черновик");
  });

  it("scores complete pedagogical text prompt as 90+ (Отличный запрос)", () => {
    const result = scorePrompt({
      type: "text",
      blocks: {
        teacherRole: "Учитель начальных классов",
        subjectAndGrade: "Окружающий мир, 2 класс",
        studentFeatures: "Разноуровневый класс, 2 ученика с ОВЗ",
        hasOvz: true,
        goalAndTask:
          "Разработай подробный план урока по теме «{{тема}}» с вовлекающими заданиями.",
        structureAndElements:
          "3 этапа урока, 2 формы активности в парах и 1 итоговое мини-задание",
        formatAndLength: "Сценарий на 40 минут, до 450 слов",
        tone: "Дружелюбный и увлекательный для детей 8 лет",
        avoid: "Сложных терминов без объяснения",
      },
    });
    expect(result.score).toBeGreaterThanOrEqual(90);
    expect(result.level).toBe("ideal");
    expect(result.label).toBe("Отличный запрос");
  });

  it("gives methodologist-style feedback when grade/audience is missing", () => {
    const result = scorePrompt({
      type: "text",
      blocks: {
        ...EMPTY_TEXT_BLOCKS,
        teacherRole: "Учитель",
        goalAndTask: "Сделай тест по теме электричество",
      },
    });
    expect(
      result.suggestions.some((s) => s.includes("класс или возраст")),
    ).toBe(true);
  });

  it("scores complete visual/mindmap prompt as 90+", () => {
    const result = scorePrompt({
      type: "image",
      blocks: {
        ...EMPTY_VISUAL_BLOCKS,
        visualFormat: "Комикс",
        topicOrPlot: "Объяснение теоремы Пифагора для 8 класса в 4 кадрах",
        visualStyle: "Яркий образовательный комикс с понятными подписями",
        ageAndDetails: "Школьники 13–14 лет, египетский треугольник 3-4-5",
        avoid: "Искажённых формул и мелкого нечитаемого текста",
      },
    });
    expect(result.score).toBeGreaterThanOrEqual(90);
    expect(result.level).toBe("ideal");
  });
});
