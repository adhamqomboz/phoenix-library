// Real photographs of Phoenix Library. The default files live in public/images; their alt text and
// captions live in src/messages under "media", and admins can replace any photo or its text from the
// "Site Content" panel. Request-time overrides arrive through the messages as `media.<key>.url`.

export const PHOTO_URLS = {
  logo: "/images/phoenix-official-logo.jpg",
  childrenHall: "/images/phoenix-children-hall.jpg",
  emblemWall: "/images/phoenix-emblem-wall.jpg",
  shelvesDesk: "/images/phoenix-shelves-desk.jpg",
  cinemaNight: "/images/phoenix-cinema-night.jpg",
  interiorDetails: "/images/phoenix-interior-details.jpg",
  litBookcase: "/images/phoenix-lit-bookcase.jpg",
  foundersFlag: "/images/phoenix-founders-flag.jpg",
  candlelightBooks: "/images/phoenix-candlelight-books.jpg",
  rescueHall: "/images/phoenix-rescue-hall.jpg",
  rubbleBooks: "/images/phoenix-rubble-books.jpg",
  rescueShelves: "/images/phoenix-rescue-shelves.jpg",
  displacementCart: "/images/phoenix-displacement-cart.jpg",
  packingBooks: "/images/phoenix-packing-books.jpg",
  tentBooks: "/images/phoenix-tent-books.jpg",
  readerCoffee: "/images/phoenix-reader-coffee.jpg",
  bookShelves: "/images/phoenix-book-shelves.jpg",
  studyTable: "/images/phoenix-study-table.jpg",
  youngReaders: "/images/phoenix-young-readers.jpg",
  coffeeHeadphones: "/images/phoenix-coffee-headphones.jpg",
  openBooksArt: "/images/phoenix-open-books-art.jpg",
} as const;

export type PhotoKey = keyof typeof PHOTO_URLS;
export const PHOTO_KEYS = Object.keys(PHOTO_URLS) as PhotoKey[];

/** A photo with its text already in the visitor's language. */
export interface PhoenixPhoto {
  key: PhotoKey;
  url: string;
  alt: string;
  caption: string;
}

export type PhotoSet = Record<PhotoKey, PhoenixPhoto>;

/** The slice of a next-intl translator scoped to "media" that this file needs (server or client). */
interface MediaTranslator {
  (key: string): string;
  raw(key: string): unknown;
  has(key: string): boolean;
}

/** Builds every photo from the "media" messages. Pass `getTranslations("media")` or `useTranslations("media")`. */
export function buildPhotos(t: MediaTranslator): PhotoSet {
  const entries = PHOTO_KEYS.map((key) => {
    const override = t.has(`${key}.url`) ? t.raw(`${key}.url`) : undefined;
    const url = typeof override === "string" && override ? override : PHOTO_URLS[key];
    return [key, { key, url, alt: t(`${key}.alt`), caption: t(`${key}.caption`) }] as const;
  });
  return Object.fromEntries(entries) as PhotoSet;
}

const rescuedPool: PhotoKey[] = ["rescueHall", "candlelightBooks", "rubbleBooks", "rescueShelves", "tentBooks", "packingBooks"];
const catalogPool: PhotoKey[] = ["shelvesDesk", "bookShelves", "coffeeHeadphones", "studyTable", "litBookcase", "openBooksArt"];
const journalPool: PhotoKey[] = ["coffeeHeadphones", "readerCoffee", "openBooksArt", "studyTable", "interiorDetails"];

const fromPool = (photos: PhotoSet, pool: PhotoKey[], index: number) => photos[pool[Math.abs(index) % pool.length]!];

export function getRescuedPhoto(photos: PhotoSet, index: number): PhoenixPhoto {
  return fromPool(photos, rescuedPool, index);
}

export function getCatalogPhoto(photos: PhotoSet, index: number): PhoenixPhoto {
  return fromPool(photos, catalogPool, index);
}

export function getJournalPhoto(photos: PhotoSet, index: number): PhoenixPhoto {
  return fromPool(photos, journalPool, index);
}

export function getEventPhoto(photos: PhotoSet, category: string, index: number): PhoenixPhoto {
  const even = index % 2 === 0;
  if (category === "children") return even ? photos.childrenHall : photos.youngReaders;
  if (category === "reading_circle") return even ? photos.cinemaNight : photos.readerCoffee;
  if (category === "workshop") return even ? photos.interiorDetails : photos.litBookcase;
  return fromPool(photos, ["cinemaNight", "childrenHall", "youngReaders"], index);
}

/** The memories ribbon: which photo, and its frame. Chapter and story text live in messages under "memories.items". */
export interface LibraryMemory {
  key: PhotoKey;
  aspect: "portrait" | "landscape" | "square";
}

export const libraryMemoriesRowOne: LibraryMemory[] = [
  { key: "childrenHall", aspect: "landscape" },
  { key: "cinemaNight", aspect: "portrait" },
  { key: "emblemWall", aspect: "square" },
  { key: "youngReaders", aspect: "portrait" },
  { key: "readerCoffee", aspect: "landscape" },
  { key: "shelvesDesk", aspect: "square" },
  { key: "coffeeHeadphones", aspect: "portrait" },
  { key: "interiorDetails", aspect: "landscape" },
  { key: "litBookcase", aspect: "portrait" },
  { key: "studyTable", aspect: "square" },
];

export const libraryMemoriesRowTwo: LibraryMemory[] = [
  { key: "foundersFlag", aspect: "portrait" },
  { key: "rescueHall", aspect: "landscape" },
  { key: "candlelightBooks", aspect: "square" },
  { key: "displacementCart", aspect: "portrait" },
  { key: "rubbleBooks", aspect: "landscape" },
  { key: "tentBooks", aspect: "square" },
  { key: "rescueShelves", aspect: "portrait" },
  { key: "packingBooks", aspect: "landscape" },
  { key: "bookShelves", aspect: "portrait" },
  { key: "openBooksArt", aspect: "square" },
];

export const allLibraryMemories: LibraryMemory[] = [...libraryMemoriesRowOne, ...libraryMemoriesRowTwo];
