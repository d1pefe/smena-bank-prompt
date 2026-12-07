import type {
  PromptType,
  TargetServiceId,
  TeacherTextBlocks,
  TeacherVisualBlocks,
  VisualFormatKind,
} from "@/types/prompt";

export interface PromptTypeMeta {
  id: PromptType;
  label: string;
  shortLabel: string;
  description: string;
}

export const PROMPT_TYPES: PromptTypeMeta[] = [
  {
    id: "text",
    label: "Текст и методика",
    shortLabel: "Текст и методика",
    description:
      "Планы уроков, рабочие листы, отчёты, посты для соцсетей, планы самообразования",
  },
  {
    id: "image",
    label: "Изображения и наглядность",
    shortLabel: "Изображения",
    description:
      "Иллюстрации к урокам, обложки, логотипы, комиксы и персонажи для сторителлинга",
  },
  {
    id: "video",
    label: "Видеоматериалы",
    shortLabel: "Видео",
    description:
      "Короткие объясняющие ролики, визуализация опытов и реставрация архивных видео",
  },
  {
    id: "mindmap",
    label: "Интеллект-карты",
    shortLabel: "Интеллект-карты",
    description:
      "Структурные схемы, конспекты тем и визуальные карты связей для класса",
  },
  {
    id: "speech",
    label: "Речь и инклюзия",
    shortLabel: "Речь и ОВЗ",
    description:
      "Озвучка текста, расшифровка аудио и субтитры для доступной образовательной среды",
  },
];

export const PROMPT_TYPE_MAP: Record<PromptType, PromptTypeMeta> =
  Object.fromEntries(PROMPT_TYPES.map((item) => [item.id, item])) as Record<
    PromptType,
    PromptTypeMeta
  >;

export interface AIServiceInfo {
  id: TargetServiceId;
  name: string;
  categories: PromptType[];
  badge: string;
  ruFriendly: boolean;
  description: string;
  teacherUseCase: string;
  url: string;
}

export const AI_SERVICES: AIServiceInfo[] = [
  {
    id: "gigachat",
    name: "GigaChat",
    categories: ["text", "image"],
    badge: "Текст и картинки • РФ",
    ruFriendly: true,
    description:
      "Российская нейросеть от Сбера с отличным пониманием школьных стандартов и ФГОС, а также встроенной генерацией иллюстраций.",
    teacherUseCase:
      "Планы уроков, отчёты классного руководителя, посты для соцсетей и наглядные иллюстрации на русском языке.",
    url: "https://giga.chat/",
  },
  {
    id: "yandexgpt",
    name: "YandexGPT",
    categories: ["text"],
    badge: "Текст • РФ",
    ruFriendly: true,
    description:
      "Языковая модель Яндекса, удобная для составления методических документов, писем родителям и редактирования текстов.",
    teacherUseCase:
      "Сценарии внеклассных мероприятий, памятки, тексты выступлений и родительских сообщений.",
    url: "https://ya.ru/ai/gpt",
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    categories: ["text"],
    badge: "Текст и логика",
    ruFriendly: true,
    description:
      "Мощная бесплатная нейросеть для глубокой методической проработки, логических задач, таблиц и разбора сложных тем.",
    teacherUseCase:
      "Системы мониторинга, таблицы критериев, задания повышенной сложности и ИТ-уроки.",
    url: "https://chat.deepseek.com/",
  },
  {
    id: "qwen",
    name: "Qwen",
    categories: ["text", "image", "video"],
    badge: "Текст, фото, видео",
    ruFriendly: true,
    description:
      "Универсальный помощник от Alibaba: пишет методические материалы, рисует иллюстрации и генерирует короткие учебные видео.",
    teacherUseCase:
      "Разработка карточек, наглядных материалов, сценариев игр и коротких роликов к уроку.",
    url: "https://chat.qwen.ai/",
  },
  {
    id: "gemini",
    name: "Gemini",
    categories: ["text"],
    badge: "Текст и анализ",
    ruFriendly: true,
    description:
      "Нейросеть от Google для структурирования больших объёмов информации, составления курсов и подборок ресурсов.",
    teacherUseCase:
      "Планы самообразования, концепции элективных курсов, интеграция с Google Документами и Таблицами.",
    url: "https://gemini.google.com/",
  },
  {
    id: "diffit",
    name: "Diffit (For Teachers)",
    categories: ["text"],
    badge: "Спец. для учителей",
    ruFriendly: true,
    description:
      "Образовательная платформа для адаптации текстов под нужный уровень чтения класса и автоматического создания тестов.",
    teacherUseCase:
      "Дифференцированные задания для одного класса, словарики терминов и вопросы на понимание текста.",
    url: "https://app.diffit.me/",
  },
  {
    id: "magicschool",
    name: "MagicSchool",
    categories: ["text", "image"],
    badge: "60+ инструментов учителя",
    ruFriendly: true,
    description:
      "Специализированный ИИ-конструктор для педагогов: планы уроков, рубрики оценивания, адаптации под ОВЗ и визуалы.",
    teacherUseCase:
      "Поддержка инклюзивного образования, критериальное оценивание и быстрая подготовка дидактики.",
    url: "https://www.magicschool.ai/",
  },
  {
    id: "twee",
    name: "Twee",
    categories: ["text"],
    badge: "Для уроков и языков",
    ruFriendly: true,
    description:
      "ИИ-сервис для создания упражнений, диалогов, вопросов к видео и игровых заданий для уроков.",
    teacherUseCase:
      "Задания для парной работы, викторины, обсуждения и разминки в начале урока.",
    url: "https://twee.com/",
  },
  {
    id: "supa",
    name: "SUPA",
    categories: ["text"],
    badge: "Контент и дизайн • РФ",
    ruFriendly: true,
    description:
      "Российский онлайн-конструктор с ИИ для оформления презентаций, постов для школьных соцсетей и афиш.",
    teacherUseCase:
      "Оформление школьного Telegram/ВК, афиши мероприятий, карточки и памятки.",
    url: "https://supa.ru/",
  },
  {
    id: "monica",
    name: "Monica",
    categories: ["text", "mindmap"],
    badge: "Текст и интеллект-карты",
    ruFriendly: true,
    description:
      "Умный ассистент, который умеет автоматически строить наглядные интеллект-карты (mind maps) по любой учебной теме.",
    teacherUseCase:
      "Создание интеллект-карт, например по теме «Здоровый образ жизни», конспектов и шпаргалок для учеников.",
    url: "https://monica.im/",
  },
  {
    id: "flyvi",
    name: "Flyvi",
    categories: ["image"],
    badge: "Дизайн и обложки • РФ",
    ruFriendly: true,
    description:
      "Российский графический редактор с ИИ-генерацией картинок и готовыми шаблонами для школы.",
    teacherUseCase:
      "Обложки для выпускных альбомов, логотипы школьных конкурсов, грамоты и афиши.",
    url: "https://flyvi.io/",
  },
  {
    id: "kandinsky",
    name: "Kandinsky 3.1",
    categories: ["image", "video"],
    badge: "Картинки и видео • РФ",
    ruFriendly: true,
    description:
      "Бесплатная нейросеть от Сбера для генерации художественных иллюстраций, комиксов и коротких анимаций на русском языке.",
    teacherUseCase:
      "Картина к рассказу «Каштанка» в стиле Репина, герои для сторителлинга и учебные клипы.",
    url: "https://fusionbrain.ai/",
  },
  {
    id: "shedevrum",
    name: "Шедеврум",
    categories: ["image", "video"],
    badge: "Картинки и видео • РФ",
    ruFriendly: true,
    description:
      "Сервис Яндекса для создания ярких иллюстраций, обложек и коротких видеороликов по текстовому описанию на русском.",
    teacherUseCase:
      "Наглядные иллюстрации к урокам окружающего мира и литературы, персонажи и школьные обложки.",
    url: "https://shedevrum.ai/",
  },
  {
    id: "leonardo",
    name: "Leonardo.AI",
    categories: ["image", "video"],
    badge: "Детальная графика и видео",
    ruFriendly: false,
    description:
      "Платформа для генерации детализированных персонажей, образовательных комиксов и анимации наглядных сцен.",
    teacherUseCase:
      "Образовательные комиксы (например, по теореме Пифагора), единый персонаж для серии уроков и видеообъяснения.",
    url: "https://leonardo.ai/",
  },
  {
    id: "soundtype",
    name: "Sound Type AI",
    categories: ["speech"],
    badge: "Аудио → Текст (ОВЗ)",
    ruFriendly: true,
    description:
      "Преобразование аудиозаписей уроков и объяснений учителя в точный текстовый конспект.",
    teacherUseCase:
      "Доступная среда: подготовка текстовой расшифровки аудиоматериалов для учащихся с ослабленным слухом.",
    url: "https://soundtype.ai/",
  },
  {
    id: "freetts",
    name: "FreeTTS",
    categories: ["speech"],
    badge: "Текст → Аудио (ОВЗ)",
    ruFriendly: true,
    description:
      "Преобразование учебного текста, инструкций и конспектов в чёткую голосовую аудиозапись.",
    teacherUseCase:
      "Доступная среда: озвучка параграфов, карточек и заданий для учащихся с ослабленным зрением.",
    url: "https://freetts.com/",
  },
  {
    id: "clipchamp",
    name: "Clipchamp",
    categories: ["speech"],
    badge: "Автосубтитры для видео (ОВЗ)",
    ruFriendly: true,
    description:
      "Видеоредактор от Microsoft со встроенным автоматическим распознаванием речи и генерацией субтитров.",
    teacherUseCase:
      "Доступная среда: добавление точных субтитров к учебным видеороликам для учащихся с ослабленным слухом.",
    url: "https://clipchamp.com/",
  },
];

export const AI_SERVICE_MAP: Record<TargetServiceId, AIServiceInfo> =
  Object.fromEntries(AI_SERVICES.map((s) => [s.id, s])) as Record<
    TargetServiceId,
    AIServiceInfo
  >;

export function getServicesForType(type: PromptType): AIServiceInfo[] {
  return AI_SERVICES.filter((service) => service.categories.includes(type));
}

export function getDefaultServiceForType(type: PromptType): TargetServiceId {
  switch (type) {
    case "text":
      return "gigachat";
    case "image":
      return "kandinsky";
    case "video":
      return "shedevrum";
    case "mindmap":
      return "monica";
    case "speech":
      return "soundtype";
  }
}

export const PEDAGOGICAL_CATEGORIES = [
  "Методическая работа учителя",
  "Разработка обучающих материалов",
  "Работа с документами школы",
  "Информационные технологии в школе",
  "Ведение социальных сетей школы",
  "Самообразование педагога школы",
  "Наглядность, видео, речь и интеллект-карты",
] as const;

export const TEACHER_ROLE_PRESETS = [
  "Учитель-предметник",
  "Учитель начальных классов",
  "Классный руководитель",
  "Методист",
  "Педагог-психолог",
  "Зам. директора по ВР / инклюзии",
  "Педагог-организатор",
  "ИТ-наставник",
] as const;

export const GRADE_AUDIENCE_CHIPS = [
  "1–4 классы",
  "5–7 классы",
  "8–9 классы",
  "10–11 классы",
  "Родители",
  "Коллеги / педсовет",
] as const;

export const TONE_PRESETS = [
  "Методический и деловой",
  "Увлекательный и понятный для детей",
  "Искренний и поддерживающий (для родителей и подростков)",
] as const;

export const FORMAT_PRESETS = [
  "План урока на 40 минут",
  "Таблица",
  "Структурированный план из 7–10 пунктов",
  "Карточки для работы в парах",
  "Пост для Telegram / ВКонтакте",
  "Памятка до 300 слов",
] as const;

export const VISUAL_FORMAT_PRESETS: VisualFormatKind[] = [
  "Иллюстрация",
  "Обложка",
  "Логотип",
  "Комикс",
  "Учебное видео",
  "Интеллект-карта",
  "Доступная среда",
];

export const VISUAL_STYLE_PRESETS = [
  "Классическая живопись / книжная иллюстрация",
  "Образовательный комикс с понятными сценами",
  "Добрый 3D-персонаж для школьной аудитории",
  "Минималистичный векторный логотип / эмблема",
  "Наглядная схема / интеллект-карта с ветками",
  "Короткое объясняющее учебное видео",
] as const;

export const VARIABLE_QUICK_CHIPS: Record<string, string[]> = {
  класс: ["2 класс", "5 класс", "7 класс", "9 класс", "11 класс"],
  класс_или_возраст: [
    "2 класс (8–9 лет)",
    "5–6 класс (11–12 лет)",
    "8–9 класс (14–15 лет)",
    "10–11 класс",
  ],
  возраст: ["8–9 лет", "11–12 лет", "14–15 лет", "16–17 лет"],
  предмет: [
    "Русский язык и литература",
    "Математика",
    "Окружающий мир",
    "Физика",
    "Биология",
    "История",
    "Информатика",
  ],
};

export const EMPTY_TEXT_BLOCKS: TeacherTextBlocks = {
  teacherRole: "",
  subjectAndGrade: "",
  studentFeatures: "",
  hasOvz: false,
  goalAndTask: "",
  structureAndElements: "",
  formatAndLength: "",
  tone: "",
  avoid: "",
};

export const EMPTY_VISUAL_BLOCKS: TeacherVisualBlocks = {
  visualFormat: "Иллюстрация",
  topicOrPlot: "",
  visualStyle: "",
  ageAndDetails: "",
  avoid: "",
};

export function isTextBlocks(
  blocks: TeacherTextBlocks | TeacherVisualBlocks,
): blocks is TeacherTextBlocks {
  return "goalAndTask" in blocks || "teacherRole" in blocks;
}
