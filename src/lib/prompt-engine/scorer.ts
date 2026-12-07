import type {
  PromptScoreResult,
  PromptType,
  QualityLevel,
  ScoreCheckItem,
  TargetServiceId,
  TeacherTextBlocks,
  TeacherVisualBlocks,
} from "@/types/prompt";
import { diagnoseVariableSyntax } from "./variables";

export interface ScorePromptInput {
  type: PromptType;
  targetModel?: TargetServiceId;
  blocks: TeacherTextBlocks | TeacherVisualBlocks;
  compiledPrompt?: string;
}

function getLevelMeta(score: number): { level: QualityLevel; label: string } {
  if (score >= 90) return { level: "ideal", label: "Отличный запрос" };
  if (score >= 70) return { level: "strong", label: "Готов к уроку" };
  if (score >= 40) return { level: "basic", label: "Базовый" };
  return { level: "draft", label: "Черновик" };
}

function scoreLengthTier(
  text: string | undefined,
  maxPoints: number,
  minFullChars: number,
  minPartialChars = 4,
): number {
  const len = (text ?? "").trim().length;
  if (len === 0) return 0;
  if (len >= minFullChars) return maxPoints;
  if (len >= minPartialChars) return Math.round(maxPoints * 0.55);
  return Math.max(2, Math.round(maxPoints * 0.25));
}

function scorePedagogicalTextPrompt(
  input: ScorePromptInput,
): PromptScoreResult {
  const b = input.blocks as TeacherTextBlocks;
  const allText = [
    b.teacherRole,
    b.subjectAndGrade,
    b.studentFeatures,
    b.goalAndTask,
    b.structureAndElements,
    b.formatAndLength,
    b.tone,
    b.avoid,
    input.compiledPrompt ?? "",
  ]
    .filter((v): v is string => typeof v === "string" && v.length > 0)
    .join("\n");

  const varDiag = diagnoseVariableSyntax(allText);

  const rolePts = scoreLengthTier(b.teacherRole, 20, 10);

  const audienceRaw = [
    b.subjectAndGrade,
    b.studentFeatures,
    b.hasOvz ? "ОВЗ" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const audiencePts = scoreLengthTier(audienceRaw, 20, 10);

  const goalPts = scoreLengthTier(b.goalAndTask, 25, 22);

  const structureCombined = [b.structureAndElements, b.formatAndLength]
    .filter(Boolean)
    .join(" ");
  const structurePts = scoreLengthTier(structureCombined, 20, 16);

  const toneCombined = [b.tone, b.avoid].filter(Boolean).join(" ");
  const tonePts = scoreLengthTier(toneCombined, 10, 8);

  const totalBlockChars =
    (b.teacherRole ?? "").trim().length +
    audienceRaw.trim().length +
    (b.goalAndTask ?? "").trim().length +
    structureCombined.trim().length +
    toneCombined.trim().length;

  const effectiveChars = Math.max(
    totalBlockChars,
    (input.compiledPrompt ?? "").trim().length,
  );

  const varPts =
    effectiveChars > 0 && !varDiag.hasSyntaxIssues
      ? varDiag.validVariables.length > 0
        ? 5
        : 4
      : 0;

  const checklist: ScoreCheckItem[] = [
    {
      id: "teacherRole",
      label: "Задана роль педагога",
      passed: rolePts >= 15,
      points: rolePts,
      maxPoints: 20,
      hint: "Укажите позицию автора, например: «Учитель начальных классов» или «Методист» — нейросеть сразу попадёт в нужную методику.",
    },
    {
      id: "audience",
      label: "Указан предмет, класс и особенности учеников",
      passed: audiencePts >= 15,
      points: audiencePts,
      maxPoints: 20,
      hint: "Укажите класс или возраст учеников (или аудиторию — родители/коллеги, учёт ОВЗ) — так нейросеть подберёт подходящую лексику и сложность заданий.",
    },
    {
      id: "goalAndTask",
      label: "Сформулирована учебная или рабочая цель",
      passed: goalPts >= 20,
      points: goalPts,
      maxPoints: 25,
      hint: "Конкретизируйте тему и ожидаемый результат: план урока, карточки, отчёт или пост.",
    },
    {
      id: "structure",
      label: "Задана структура и объём ответа",
      passed: structurePts >= 15,
      points: structurePts,
      maxPoints: 20,
      hint: "Уточните этапы урока, количество пунктов, таблицу, время (40 минут) или предел в словах (например, до 300 слов).",
    },
    {
      id: "tone",
      label: "Указаны тон общения или ограничения",
      passed: tonePts >= 8,
      points: tonePts,
      maxPoints: 10,
      hint: "Добавьте тон (деловой, увлекательный для детей, поддерживающий для родителей) или что важно исключить.",
    },
    {
      id: "variables",
      label: "Подстановки {{предмет}} / [тема] без ошибок",
      passed: effectiveChars > 0 && !varDiag.hasSyntaxIssues,
      points: varPts,
      maxPoints: 5,
      hint: varDiag.hasSyntaxIssues
        ? "Проверьте скобки у переменных: используйте формат {{предмет}} или [укажи тему] без лишних незакрытых {{."
        : "Можно добавить {{предмет}} или {{класс}}, чтобы шаблон легко переиспользовался коллегами.",
    },
  ];

  const rawLen = (input.compiledPrompt ?? "").trim().length;
  let rawBonus = 0;
  if (totalBlockChars === 0 && rawLen > 0) {
    rawBonus = Math.min(40, Math.round(rawLen / 8));
  }

  const syntaxPenalty = varDiag.hasSyntaxIssues ? 10 : 0;
  const rawSum =
    checklist.reduce((sum, item) => sum + item.points, 0) +
    rawBonus -
    syntaxPenalty;

  const score = Math.max(0, Math.min(100, rawSum));
  const { level, label } = getLevelMeta(score);

  const suggestions = checklist
    .filter((item) => !item.passed && item.hint)
    .map((item) => item.hint as string);

  return {
    score,
    level,
    label,
    checklist,
    suggestions,
    variableDiagnostic: varDiag,
  };
}

function scorePedagogicalVisualPrompt(
  input: ScorePromptInput,
): PromptScoreResult {
  const b = input.blocks as TeacherVisualBlocks;
  const allText = [
    b.visualFormat,
    b.topicOrPlot,
    b.visualStyle,
    b.ageAndDetails,
    b.avoid,
    input.compiledPrompt ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  const varDiag = diagnoseVariableSyntax(allText);

  const topicPts = scoreLengthTier(b.topicOrPlot, 35, 16);
  const styleRaw = [b.visualFormat, b.visualStyle].filter(Boolean).join(" ");
  const stylePts =
    scoreLengthTier(b.visualStyle, 25, 10) || (b.visualFormat ? 10 : 0);
  const contextPts = scoreLengthTier(b.ageAndDetails, 20, 12);
  const avoidPts = scoreLengthTier(b.avoid, 15, 8);

  const totalBlockChars =
    (b.topicOrPlot ?? "").trim().length +
    styleRaw.trim().length +
    (b.ageAndDetails ?? "").trim().length +
    (b.avoid ?? "").trim().length;

  const effectiveChars = Math.max(
    totalBlockChars,
    (input.compiledPrompt ?? "").trim().length,
  );

  const varPts =
    effectiveChars > 0 && !varDiag.hasSyntaxIssues
      ? varDiag.validVariables.length > 0
        ? 5
        : 4
      : 0;

  const checklist: ScoreCheckItem[] = [
    {
      id: "topicOrPlot",
      label: "Определена учебная тема или сюжет",
      passed: topicPts >= 25,
      points: topicPts,
      maxPoints: 35,
      hint: "Опишите, какой объект, явление, герой рассказа или тема (например, закон Ома, ЗОЖ) должны быть в центре внимания.",
    },
    {
      id: "visualStyle",
      label: "Задан стиль и формат подачи",
      passed: stylePts >= 20,
      points: stylePts,
      maxPoints: 25,
      hint: "Уточните формат и стиль: образовательный комикс, картина в стиле Репина, 3D-персонаж, видеообъяснение или интеллект-карта.",
    },
    {
      id: "ageAndDetails",
      label: "Указан школьный контекст и детали",
      passed: contextPts >= 15,
      points: contextPts,
      maxPoints: 20,
      hint: "Добавьте возрастную уместность (для начальной школы / старшеклассников), важные элементы сцены или ветки карты.",
    },
    {
      id: "avoid",
      label: "Заданы ограничения «чего избегать»",
      passed: avoidPts >= 10,
      points: avoidPts,
      maxPoints: 15,
      hint: "Попросите избегать искажённого текста на картинке, лишних мелких деталей или пугающих образов.",
    },
    {
      id: "variables",
      label: "Корректные переменные {{тема}} / [класс]",
      passed: effectiveChars > 0 && !varDiag.hasSyntaxIssues,
      points: varPts,
      maxPoints: 5,
      hint: "Проверьте парность фигурных скобок {{...}}, если используете шаблонные поля.",
    },
  ];

  const rawLen = (input.compiledPrompt ?? "").trim().length;
  let rawBonus = 0;
  if (totalBlockChars === 0 && rawLen > 0) {
    rawBonus = Math.min(40, Math.round(rawLen / 7));
  }

  const syntaxPenalty = varDiag.hasSyntaxIssues ? 10 : 0;
  const rawSum =
    checklist.reduce((sum, item) => sum + item.points, 0) +
    rawBonus -
    syntaxPenalty;

  const score = Math.max(0, Math.min(100, rawSum));
  const { level, label } = getLevelMeta(score);

  const suggestions = checklist
    .filter((item) => !item.passed && item.hint)
    .map((item) => item.hint as string);

  return {
    score,
    level,
    label,
    checklist,
    suggestions,
    variableDiagnostic: varDiag,
  };
}

/**
 * Детерминированный анализатор качества педагогического запроса (0–100 баллов).
 * Работает мгновенно на клиенте без обращений к внешним API.
 */
export function scorePrompt(input: ScorePromptInput): PromptScoreResult {
  if (input.type === "text") {
    return scorePedagogicalTextPrompt(input);
  }
  return scorePedagogicalVisualPrompt(input);
}
