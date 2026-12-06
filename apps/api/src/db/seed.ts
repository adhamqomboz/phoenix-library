// npm run db:seed
//
// Idempotent: run it as often as you like. Existing rows (matched by slug, key,
// inventory code or email) are left untouched, so staff edits survive a re-run.
// Content is copied from the old project's migration 0000 and stays marked
// is_demo = true, so the site keeps showing the "demo data" badge.

import type { SiteSettings } from "@phoenix/shared";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { hashPassword } from "../lib/password";
import { db, pool } from "./index";
import {
  articles,
  bookCopies,
  books,
  categories,
  events,
  profiles,
  rescuedBooks,
  siteSettings,
  userRoles,
  users,
} from "./schema";

const days = (n: number) => new Date(Date.now() + n * 24 * 60 * 60 * 1000);

// ---------------------------------------------------------------------------
// Site settings
// ---------------------------------------------------------------------------

const settings: SiteSettings = {
  borrowing_duration_days: { days: 14 },
  max_renewals: { count: 2 },
  max_active_loans: { count: 3 },
  reservation_pickup_days: { days: 3 },
  // Real links, as described in the old project.
  official_donation_url: {
    url: "https://chuffed.org/project/200344-emergency-appeal-save-the-phoenix-library-in-gaza-keep-the-sanctuary-of-reading-and-hope-alive",
  },
  instagram_url: { url: "https://www.instagram.com/phoenix_library1/" },
  // Placeholder until the library confirms them.
  contact_info: {
    email: "contact@phoenixlibrary-gaza.org (تجريبي / Demo)",
    working_hours_ar: "سيتم اعتماد ساعات العمل الرسمية من إدارة المكتبة",
    working_hours_en: "Official opening hours to be confirmed by library administration",
    location_ar: "قطاع غزة، فلسطين (يُنشر الموقع التفصيلي بعد الاعتماد)",
    location_en: "Gaza Strip, Palestine (exact address published upon approval)",
  },
};

// ---------------------------------------------------------------------------
// Demo catalog
// ---------------------------------------------------------------------------

const CAT = {
  palestinianCulture: "11111111-1111-1111-1111-111111111101",
  literature: "11111111-1111-1111-1111-111111111102",
  history: "11111111-1111-1111-1111-111111111103",
  children: "11111111-1111-1111-1111-111111111104",
  science: "11111111-1111-1111-1111-111111111105",
  law: "11111111-1111-1111-1111-111111111106",
};

const BOOK = {
  menInTheSun: "22222222-2222-2222-2222-222222222201",
  kalila: "22222222-2222-2222-2222-222222222202",
  muqaddimah: "22222222-2222-2222-2222-222222222203",
  littlePrince: "22222222-2222-2222-2222-222222222204",
  presenceOfAbsence: "22222222-2222-2222-2222-222222222205",
  anatomy: "22222222-2222-2222-2222-222222222206",
};

const demoCategories: (typeof categories.$inferInsert)[] = [
  {
    id: CAT.palestinianCulture,
    slug: "palestinian-culture",
    nameAr: "الثقافة الفلسطينية",
    nameEn: "Palestinian Culture",
    descriptionAr: "الأدب والتاريخ والذاكرة الفلسطينية",
    descriptionEn: "Palestinian literature, history, and cultural memory",
    sortOrder: 1,
  },
  {
    id: CAT.literature,
    slug: "literature",
    nameAr: "الأدب والروايات",
    nameEn: "Literature & Novels",
    descriptionAr: "الروايات العربية والعالمية والشعر",
    descriptionEn: "Arabic and world fiction and poetry",
    sortOrder: 2,
  },
  {
    id: CAT.history,
    slug: "history",
    nameAr: "التاريخ والفكر",
    nameEn: "History & Thought",
    descriptionAr: "التاريخ الاجتماعي والفلسفة والعلوم الإنسانية",
    descriptionEn: "Social history, philosophy, and humanities",
    sortOrder: 3,
  },
  {
    id: CAT.children,
    slug: "children",
    nameAr: "كتب الأطفال",
    nameEn: "Children's Books",
    descriptionAr: "قصص وحكايات مصورة للأجيال الناشئة",
    descriptionEn: "Illustrated stories for young readers",
    sortOrder: 4,
  },
  {
    id: CAT.science,
    slug: "science-medicine",
    nameAr: "العلوم والطب",
    nameEn: "Science & Medicine",
    descriptionAr: "مراجع علمية وطبية لطلاب الجامعات",
    descriptionEn: "Academic science and medical references",
    sortOrder: 5,
  },
  {
    id: CAT.law,
    slug: "law-society",
    nameAr: "القانون والمجتمع",
    nameEn: "Law & Society",
    descriptionAr: "القانون الدولي وحقوق الإنسان والدراسات الاجتماعية",
    descriptionEn: "International law, human rights, and social studies",
    sortOrder: 6,
  },
];

const demoBooks: (typeof books.$inferInsert)[] = [
  {
    id: BOOK.menInTheSun,
    slug: "men-in-the-sun",
    titleAr: "رجال في الشمس",
    titleEn: "Men in the Sun",
    authorNameAr: "غسان كنفاني",
    authorNameEn: "Ghassan Kanafani",
    categoryId: CAT.palestinianCulture,
    language: "ar",
    isbn: "978-9953-89-001-2",
    publicationYear: 1963,
    descriptionAr:
      "رواية فلسطينية كلاسيكية تروي رحلة ثلاثة رجال فلسطينيين بحثاً عن الأمان والكرامة في المنفى. (بيانات تجريبية)",
    descriptionEn:
      "A landmark Palestinian novella portraying three refugees navigating exile, memory, and survival. (Demo record)",
    isRare: false,
    isFeatured: true,
    isRescued: true,
    rescueStoryAr:
      "نموذج تجريبي لقصة إنقاذ: أُنقذت هذه النسخة من مكتبة منزلية متضررة وتم تنظيف أوراقها وإعادة تجليدها لتعود إلى أيدي القراء.",
    rescueStoryEn:
      "Demo rescue story: Recovered from a damaged family library, carefully cleaned and rebound to return to readers.",
    isDemo: true,
  },
  {
    id: BOOK.kalila,
    slug: "kalila-wa-dimna",
    titleAr: "كليلة ودمنة",
    titleEn: "Kalila and Dimna",
    authorNameAr: "عبد الله بن المقفع",
    authorNameEn: "Ibn al-Muqaffa",
    categoryId: CAT.literature,
    language: "ar",
    isbn: "978-977-09-1234-5",
    publicationYear: 1978,
    descriptionAr: "مجموعة من الحكايات الأدبية والفلسفية الكلاسيكية في الحكمة والعدالة والسياسة. (بيانات تجريبية)",
    descriptionEn:
      "A timeless collection of classical Arabic literary fables exploring wisdom, ethics, and governance. (Demo record)",
    isRare: false,
    isFeatured: true,
    isRescued: false,
    isDemo: true,
  },
  {
    id: BOOK.muqaddimah,
    slug: "muqaddimah-ibn-khaldun",
    titleAr: "مقدمة ابن خلدون (طبعة نادرة)",
    titleEn: "The Muqaddimah (Rare Edition)",
    authorNameAr: "عبد الرحمن بن خلدون",
    authorNameEn: "Ibn Khaldun",
    categoryId: CAT.history,
    language: "ar",
    isbn: "978-9953-21-088-4",
    publicationYear: 1957,
    descriptionAr:
      "العمل التأسيسي في علم الاجتماع والتاريخ والعمران البشري. نسخة نادرة للمطالعة داخل المكتبة فقط. (بيانات تجريبية)",
    descriptionEn:
      "The foundational treatise on sociology, historiography, and civilization. Rare edition restricted to in-library reading. (Demo record)",
    isRare: true,
    isFeatured: true,
    isRescued: true,
    rescueStoryAr:
      "نموذج تجريبي لقصة إنقاذ: طبعة قديمة تحمل حواشي بخط يد قارئ غزي، حُفظت بعناية في جناح المقتنيات النادرة.",
    rescueStoryEn:
      "Demo rescue story: An heirloom edition bearing handwritten notes from a Gaza reader, preserved in the rare collection.",
    isDemo: true,
  },
  {
    id: BOOK.littlePrince,
    slug: "the-little-prince",
    titleAr: "الأمير الصغير",
    titleEn: "The Little Prince",
    authorNameAr: "أنطوان دو سانت إكزوبيري",
    authorNameEn: "Antoine de Saint-Exupéry",
    categoryId: CAT.children,
    language: "bilingual",
    isbn: "978-0-15-601219-5",
    publicationYear: 1943,
    descriptionAr: "حكاية إنسانية شاعرية للأطفال والكبار عن الصداقة والأمل ورؤية الجمال بالقلب. (بيانات تجريبية)",
    descriptionEn:
      "A poetic fable for children and adults alike about friendship, wonder, and seeing with the heart. (Demo record)",
    isRare: false,
    isFeatured: true,
    isRescued: false,
    isDemo: true,
  },
  {
    id: BOOK.presenceOfAbsence,
    slug: "in-the-presence-of-absence",
    titleAr: "في حضرة الغياب",
    titleEn: "In the Presence of Absence",
    authorNameAr: "محمود درويش",
    authorNameEn: "Mahmoud Darwish",
    categoryId: CAT.palestinianCulture,
    language: "ar",
    isbn: "978-9953-21-390-8",
    publicationYear: 2006,
    descriptionAr: "نص نثري شعري يستحضر الذاكرة والمكان والهوية بلغة أدبية آسرة. (بيانات تجريبية)",
    descriptionEn: "A lyrical prose-poetry meditation on memory, homeland, and enduring voice. (Demo record)",
    isRare: false,
    isFeatured: true,
    isRescued: true,
    rescueStoryAr:
      "نموذج تجريبي لقصة إنقاذ: جُمع من بين بقايا مكتبة جامعية وأُعيد ترميم غلافه ليعود إلى رف الأدب الفلسطيني.",
    rescueStoryEn:
      "Demo rescue story: Gathered from the remains of a university bookshelf and restored to the Palestinian literature shelf.",
    isDemo: true,
  },
  {
    id: BOOK.anatomy,
    slug: "gray-anatomy-students",
    titleAr: "أساسيات التشريح السريري لطلاب الطب",
    titleEn: "Clinical Anatomy Essentials for Medical Students",
    authorNameAr: "فريق التحرير الطبي",
    authorNameEn: "Medical Editorial Board",
    categoryId: CAT.science,
    language: "en",
    isbn: "978-0-7020-7705-0",
    publicationYear: 2021,
    descriptionAr: "مرجع أكاديمي لدعم طلاب الطب والعلوم الصحية في الدراسة والمراجعة. (بيانات تجريبية)",
    descriptionEn:
      "Academic reference supporting medical and health sciences students with structured study material. (Demo record)",
    isRare: false,
    isFeatured: false,
    isRescued: false,
    isDemo: true,
  },
];

const demoCopies: (typeof bookCopies.$inferInsert)[] = [
  {
    bookId: BOOK.menInTheSun,
    inventoryCode: "PHX-PAL-001-A",
    condition: "restored",
    shelfCode: "A-01",
    status: "available",
    notes: "نسخة مرممة - تجريبية / Demo",
  },
  {
    bookId: BOOK.menInTheSun,
    inventoryCode: "PHX-PAL-001-B",
    condition: "good",
    shelfCode: "A-01",
    status: "available",
    notes: "نسخة إضافية - تجريبية / Demo",
  },
  {
    bookId: BOOK.kalila,
    inventoryCode: "PHX-LIT-002-A",
    condition: "excellent",
    shelfCode: "B-04",
    status: "available",
    notes: "نسخة تجريبية / Demo",
  },
  {
    bookId: BOOK.muqaddimah,
    inventoryCode: "PHX-RAR-003-A",
    condition: "fragile",
    shelfCode: "R-01",
    status: "reference_only",
    notes: "نسخة نادرة للمطالعة الداخلية فقط / Rare reference only",
  },
  {
    bookId: BOOK.littlePrince,
    inventoryCode: "PHX-CHD-004-A",
    condition: "good",
    shelfCode: "C-02",
    status: "available",
    notes: "نسخة تجريبية / Demo",
  },
  {
    bookId: BOOK.littlePrince,
    inventoryCode: "PHX-CHD-004-B",
    condition: "fair",
    shelfCode: "C-02",
    status: "available",
    notes: "نسخة تجريبية / Demo",
  },
  {
    bookId: BOOK.presenceOfAbsence,
    inventoryCode: "PHX-PAL-005-A",
    condition: "restored",
    shelfCode: "A-03",
    status: "available",
    notes: "نسخة مرممة - تجريبية / Demo",
  },
  {
    bookId: BOOK.anatomy,
    inventoryCode: "PHX-MED-006-A",
    condition: "good",
    shelfCode: "S-01",
    status: "available",
    notes: "نسخة تجريبية / Demo",
  },
];

const demoRescuedBooks: (typeof rescuedBooks.$inferInsert)[] = [
  {
    bookId: BOOK.muqaddimah,
    slug: "rescued-muqaddimah-1957",
    titleAr: "مقدمة ابن خلدون — طبعة ١٩٥٧ (مثال تجريبي)",
    titleEn: "The Muqaddimah — 1957 Edition (Demo Entry)",
    authorAr: "عبد الرحمن بن خلدون",
    authorEn: "Ibn Khaldun",
    originLocationAr: "مكتبة منزلية — مدينة غزة (بيانات تجريبية)",
    originLocationEn: "Private home library — Gaza City (Demo)",
    rescuedDate: "2026-02-14",
    conditionAr: "غلاف جلدي متآكل وأوراق محفوظة بعد الترميم",
    conditionEn: "Worn leather spine, pages stabilized after conservation",
    culturalSignificanceAr:
      "يمثل هذا المجلد امتداداً لتقليد اقتناء أمهات الكتب في المكتبات العائلية الفلسطينية مع هوامش قراءة متوارثة.",
    culturalSignificanceEn:
      "Represents the enduring tradition of family scholarly libraries in Gaza, carrying handwritten margin notes across generations.",
    rescueStoryAr:
      "نموذج توثيقي تجريبي يوضح كيفية عرض قصة إنقاذ الكتاب ومصدره ومراحل تنظيفه وتثبيت أوراقه قبل إتاحته للمطالعة الداخلية.",
    rescueStoryEn:
      "Demo archival story illustrating how Phoenix Library documents each book's provenance, conservation state, and survival journey.",
    approvedForPublication: true,
    isDemo: true,
  },
  {
    bookId: BOOK.menInTheSun,
    slug: "rescued-men-in-the-sun",
    titleAr: "رجال في الشمس — نسخة مكتبة عائلية (مثال تجريبي)",
    titleEn: "Men in the Sun — Family Copy (Demo Entry)",
    authorAr: "غسان كنفاني",
    authorEn: "Ghassan Kanafani",
    originLocationAr: "حي الرمال — غزة (بيانات تجريبية)",
    originLocationEn: "Al-Rimal neighborhood — Gaza (Demo)",
    rescuedDate: "2026-03-04",
    conditionAr: "أوراق متضررة من الغبار، أُعيد تجليدها يدوياً",
    conditionEn: "Dust-weathered pages, hand-rebound for circulation",
    culturalSignificanceAr: "أحد أبرز نصوص الأدب الفلسطيني الحديث التي تظل حاضرة في ذاكرة القراء الشباب والباحثين.",
    culturalSignificanceEn:
      "One of the defining texts of modern Palestinian literature, kept alive for young readers and researchers.",
    rescueStoryAr:
      "مثال توثيقي تجريبي: أُخرجت النسخة من بين الأنقاض، وجرى تنظيف صفحاتها ورقةً ورقة قبل إدراجها في فهرس الإعارة.",
    rescueStoryEn:
      "Demo archival entry: Retrieved from damaged shelves, cleaned page by page, and returned to active community reading.",
    approvedForPublication: true,
    isDemo: true,
  },
  {
    bookId: BOOK.presenceOfAbsence,
    slug: "rescued-presence-of-absence",
    titleAr: "في حضرة الغياب — طبعة أدبية (مثال تجريبي)",
    titleEn: "In the Presence of Absence — Literary Edition (Demo Entry)",
    authorAr: "محمود درويش",
    authorEn: "Mahmoud Darwish",
    originLocationAr: "مكتبة طلابية — قطاع غزة (بيانات تجريبية)",
    originLocationEn: "Student bookshelf — Gaza Strip (Demo)",
    rescuedDate: "2026-03-20",
    conditionAr: "آثار طيّ ورطوبة خفيفة على الحواف، النص سليم بالكامل",
    conditionEn: "Light edge wear and moisture marks, text fully legible",
    culturalSignificanceAr: "شاهد حي على علاقة الطلبة بالشعر الفلسطيني بوصفه مساحة للتعبير والصمود الثقافي.",
    culturalSignificanceEn:
      "A living testament to students' bond with Palestinian poetry as a space of expression and cultural resilience.",
    rescueStoryAr: "مثال توثيقي تجريبي يوثق استعادة الديوان وإعادة ترميم كعبه ليصبح متاحاً مجدداً في حلقات القراءة.",
    rescueStoryEn:
      "Demo archival entry recording how the volume was recovered, stabilized, and returned to community reading circles.",
    approvedForPublication: true,
    isDemo: true,
  },
];

const demoEvents = (): (typeof events.$inferInsert)[] => [
  {
    slug: "gaza-reading-circle-demo",
    titleAr: "حلقة قراءة ومناقشة: الأدب الفلسطيني المعاصر (تجريبي)",
    titleEn: "Reading Circle: Contemporary Palestinian Literature (Demo)",
    category: "reading_circle",
    descriptionAr:
      "لقاء أدبي مفتوح لمناقشة نصوص مختارة من الرواية والشعر الفلسطيني وتبادل القراءات بين الشباب. (فعالية تجريبية)",
    descriptionEn:
      "An open literary gathering exploring selected Palestinian novels and poetry with young readers. (Demo event)",
    eventDate: days(10),
    locationAr: "قاعة القراءة — مكتبة العنقاء، غزة",
    locationEn: "Reading Hall — Phoenix Library, Gaza",
    targetAudienceAr: "الطلاب والقراء (١٦+ سنة)",
    targetAudienceEn: "Students & readers (16+)",
    capacity: 25,
    status: "upcoming",
    isDemo: true,
  },
  {
    slug: "children-storytelling-demo",
    titleAr: "صباح الحكاية: ورشة سرد ورسم للأطفال (تجريبي)",
    titleEn: "Story Morning: Children's Reading & Drawing Workshop (Demo)",
    category: "children",
    descriptionAr: "مساحة آمنة ودافئة للأطفال للاستماع إلى القصص والتعبير بالرسم والألوان. (فعالية تجريبية)",
    descriptionEn:
      "A warm, welcoming morning for children to enjoy storytelling and expressive illustration. (Demo event)",
    eventDate: days(17),
    locationAr: "ركن الأطفال — مكتبة العنقاء، غزة",
    locationEn: "Children's Corner — Phoenix Library, Gaza",
    targetAudienceAr: "الأطفال (٦–١٢ سنة)",
    targetAudienceEn: "Children (ages 6–12)",
    capacity: 20,
    status: "upcoming",
    isDemo: true,
  },
  {
    slug: "book-conservation-workshop-demo",
    titleAr: "ورشة تمهيدية: مبادئ ترميم الكتب وحفظ الورق (تجريبي)",
    titleEn: "Intro Workshop: Community Book Care & Paper Preservation (Demo)",
    category: "workshop",
    descriptionAr: "تعرّف على الطرق العملية البسيطة لتنظيف الكتب المتضررة وحماية المقتنيات العائلية. (فعالية تجريبية)",
    descriptionEn:
      "Practical hands-on basics for gently cleaning weathered books and preserving family collections. (Demo event)",
    eventDate: days(24),
    locationAr: "طاولة الترميم — مكتبة العنقاء، غزة",
    locationEn: "Restoration Table — Phoenix Library, Gaza",
    targetAudienceAr: "المتطوعون ومحبو الكتب",
    targetAudienceEn: "Volunteers & book lovers",
    capacity: 18,
    status: "upcoming",
    isDemo: true,
  },
];

const demoArticles: (typeof articles.$inferInsert)[] = [
  {
    slug: "why-a-community-library-matters-demo",
    kind: "article",
    titleAr: "لماذا نعيد بناء المكتبة الآن؟ (مقال تجريبي)",
    titleEn: "Why Rebuilding a Community Library Matters Now (Demo Article)",
    excerptAr: "تأمل ثقافي حول دور الكتاب والمكتبة المجتمعية في حفظ الذاكرة وفتح نافذة للأمل أمام الطلاب والقراء.",
    excerptEn:
      "A cultural reflection on the role of community libraries in safeguarding memory and sustaining hope for students and readers.",
    contentAr:
      "تأسست مكتبة العنقاء في قطاع غزة في أبريل ٢٠٢٦ بمبادرة ثقافية من عمر حمد وإبراهيم المصري انطلاقاً من جهود إنقاذ الكتب من تحت الأنقاض. هذا النص التوضيحي نموذج لكيفية نشر المقالات الثقافية ومراجعات الكتب عبر منصة المكتبة، ويمكن لفريق التحرير تعديله أو استبداله من لوحة التحكم.",
    contentEn:
      "Phoenix Library opened in Gaza in April 2026 through a community cultural initiative founded by Omar Hamad and Ibrahim Al-Masri to rescue books from beneath the rubble. This demo article illustrates the editorial layout and can be edited or replaced anytime from the Admin Dashboard.",
    authorNameAr: "فريق مكتبة العنقاء (تجريبي)",
    authorNameEn: "Phoenix Library Editorial (Demo)",
    published: true,
    isDemo: true,
  },
  {
    slug: "book-review-men-in-the-sun-demo",
    kind: "review",
    titleAr: "قراءة في «رجال في الشمس»: أسئلة الذاكرة والنجاة (مراجعة تجريبية)",
    titleEn: 'Reading "Men in the Sun": Memory and Survival (Demo Review)',
    excerptAr: "مراجعة أدبية موجزة حول القيمة الإنسانية والفنية لرواية غسان كنفاني وحضورها في حلقات القراءة.",
    excerptEn:
      "A concise literary review examining the enduring human resonance of Ghassan Kanafani's novella in community reading circles.",
    contentAr:
      "تظل رواية «رجال في الشمس» من أكثر الأعمال الأدبية التي تثير نقاشاً حياً بين القراء الشباب في المكتبة. هذا المحتوى تجريبي لعرض قسم مراجعات الكتب وقصص القراء.",
    contentEn:
      "Men in the Sun continues to spark deeply engaged discussion among young readers. This sample entry demonstrates the book reviews section.",
    authorNameAr: "نادي القراءة — العنقاء (تجريبي)",
    authorNameEn: "Phoenix Reading Club (Demo)",
    published: true,
    isDemo: true,
  },
  {
    slug: "podcast-ep1-voices-from-the-shelves-demo",
    kind: "podcast",
    titleAr: "الحلقة ١: أصوات من بين الرفوف — قصة إنقاذ الكتب (حلقة تجريبية)",
    titleEn: "Episode 1: Voices From the Shelves — Rescuing Gaza's Books (Demo Episode)",
    excerptAr: "حلقة تمهيدية ضمن مساحة البودكاست المخطط لها داخل مكتبة العنقاء، تروي حكاية المبادرة وحلم القرّاء.",
    excerptEn:
      "An introductory episode for Phoenix Library's planned in-house podcast studio, sharing the story behind the initiative.",
    contentAr:
      "أشارت التغطيات الصحفية إلى خطة مكتبة العنقاء لإنشاء مساحة لتسجيل البودكاست داخل المكتبة. هذا القسم جاهز لاستقبال الحلقات الصوتية المعتمدة وروابط الاستماع وتفريغ النصوص من لوحة التحكم.",
    contentEn:
      "Media coverage highlighted Phoenix Library's plans to build an in-library podcast recording corner. This section is ready for approved audio episodes, listening links, and transcripts managed from the Admin Dashboard.",
    authorNameAr: "بودكاست العنقاء (تجريبي)",
    authorNameEn: "Phoenix Podcast (Demo)",
    durationMinutes: 18,
    published: true,
    isDemo: true,
  },
  {
    slug: "podcast-ep2-young-readers-demo",
    kind: "podcast",
    titleAr: "الحلقة ٢: ماذا يقرأ طلاب غزة اليوم؟ (حلقة تجريبية)",
    titleEn: "Episode 2: What Are Gaza's Students Reading Today? (Demo Episode)",
    excerptAr: "حوار مع طلاب وباحثين حول الكتب التي يبحثون عنها وأهمية الإعارة المجانية.",
    excerptEn: "Conversations with students and researchers on the books they seek and why free lending matters.",
    contentAr: "حلقة نموذجية قابلة للتعديل من لوحة الإدارة لإضافة رابط الملف الصوتي وتفاصيل الضيوف.",
    contentEn:
      "Sample podcast episode ready to be updated from the Admin Dashboard with official audio links and guest notes.",
    authorNameAr: "بودكاست العنقاء (تجريبي)",
    authorNameEn: "Phoenix Podcast (Demo)",
    durationMinutes: 24,
    published: true,
    isDemo: true,
  },
];

// ---------------------------------------------------------------------------
// First admin account
// ---------------------------------------------------------------------------

const adminEnv = z
  .object({
    SEED_ADMIN_EMAIL: z.email().trim().toLowerCase().optional(),
    SEED_ADMIN_PASSWORD: z.string().min(12, "SEED_ADMIN_PASSWORD must be at least 12 characters").optional(),
  })
  .parse({
    SEED_ADMIN_EMAIL: process.env.SEED_ADMIN_EMAIL || undefined,
    SEED_ADMIN_PASSWORD: process.env.SEED_ADMIN_PASSWORD || undefined,
  });

async function seedAdmin() {
  const { SEED_ADMIN_EMAIL: email, SEED_ADMIN_PASSWORD: password } = adminEnv;
  if (!email || !password) {
    console.warn("  admin: skipped (set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in apps/api/.env)");
    return;
  }

  const passwordHash = await hashPassword(password);

  await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(users)
      .values({ email, passwordHash, emailVerifiedAt: new Date() })
      .onConflictDoNothing({ target: users.email })
      .returning({ id: users.id });

    // An existing account keeps its password; it only gets the admin role.
    const userId = created?.id ?? (await tx.select({ id: users.id }).from(users).where(eq(users.email, email)))[0]!.id;

    await tx.insert(profiles).values({ id: userId, fullName: "Administrator" }).onConflictDoNothing();
    await tx
      .insert(userRoles)
      .values([
        { userId, role: "reader" },
        { userId, role: "admin" },
      ])
      .onConflictDoNothing();

    console.log(`  admin: ${email} ${created ? "created" : "already exists, admin role ensured"}`);
  });
}

// ---------------------------------------------------------------------------

async function main() {
  console.log("Seeding database...");

  await db
    .insert(siteSettings)
    .values(Object.entries(settings).map(([key, value]) => ({ key, value })))
    .onConflictDoNothing();
  console.log("  site settings");

  await db.insert(categories).values(demoCategories).onConflictDoNothing();
  await db.insert(books).values(demoBooks).onConflictDoNothing();
  await db.insert(bookCopies).values(demoCopies).onConflictDoNothing();
  await db.insert(rescuedBooks).values(demoRescuedBooks).onConflictDoNothing();
  // Events are only seeded once (by slug), so their relative dates do not move on re-runs.
  await db.insert(events).values(demoEvents()).onConflictDoNothing();
  await db.insert(articles).values(demoArticles).onConflictDoNothing();
  console.log("  demo catalog, events and articles");

  await seedAdmin();

  console.log("Done.");
}

try {
  await main();
} finally {
  await pool.end();
}
