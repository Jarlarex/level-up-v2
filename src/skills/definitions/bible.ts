/** Books of the Bible with their chapter counts, for Scripture coverage and "continue at". */
export interface Book {
  id: string
  name: string
  chapters: number
  section: 'Old Testament' | 'New Testament' | 'Deuterocanonical'
}

const ot: [string, number][] = [
  ['Genesis', 50],
  ['Exodus', 40],
  ['Leviticus', 27],
  ['Numbers', 36],
  ['Deuteronomy', 34],
  ['Joshua', 24],
  ['Judges', 21],
  ['Ruth', 4],
  ['1 Samuel', 31],
  ['2 Samuel', 24],
  ['1 Kings', 22],
  ['2 Kings', 25],
  ['1 Chronicles', 29],
  ['2 Chronicles', 36],
  ['Ezra', 10],
  ['Nehemiah', 13],
  ['Esther', 10],
  ['Job', 42],
  ['Psalms', 150],
  ['Proverbs', 31],
  ['Ecclesiastes', 12],
  ['Song of Songs', 8],
  ['Isaiah', 66],
  ['Jeremiah', 52],
  ['Lamentations', 5],
  ['Ezekiel', 48],
  ['Daniel', 12],
  ['Hosea', 14],
  ['Joel', 3],
  ['Amos', 9],
  ['Obadiah', 1],
  ['Jonah', 4],
  ['Micah', 7],
  ['Nahum', 3],
  ['Habakkuk', 3],
  ['Zephaniah', 3],
  ['Haggai', 2],
  ['Zechariah', 14],
  ['Malachi', 4],
]
const nt: [string, number][] = [
  ['Matthew', 28],
  ['Mark', 16],
  ['Luke', 24],
  ['John', 21],
  ['Acts', 28],
  ['Romans', 16],
  ['1 Corinthians', 16],
  ['2 Corinthians', 13],
  ['Galatians', 6],
  ['Ephesians', 6],
  ['Philippians', 4],
  ['Colossians', 4],
  ['1 Thessalonians', 5],
  ['2 Thessalonians', 3],
  ['1 Timothy', 6],
  ['2 Timothy', 4],
  ['Titus', 3],
  ['Philemon', 1],
  ['Hebrews', 13],
  ['James', 5],
  ['1 Peter', 5],
  ['2 Peter', 3],
  ['1 John', 5],
  ['2 John', 1],
  ['3 John', 1],
  ['Jude', 1],
  ['Revelation', 22],
]
const deutero: [string, number][] = [
  ['Tobit', 14],
  ['Judith', 16],
  ['Wisdom', 19],
  ['Sirach', 51],
  ['Baruch', 6],
  ['1 Maccabees', 16],
  ['2 Maccabees', 15],
]

const toBooks = (list: [string, number][], section: Book['section']): Book[] =>
  list.map(([name, chapters]) => ({
    id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    name,
    chapters,
    section,
  }))

export const BOOKS: Book[] = [
  ...toBooks(ot, 'Old Testament'),
  ...toBooks(nt, 'New Testament'),
  ...toBooks(deutero, 'Deuterocanonical'),
]
export const BOOK_BY_ID = new Map(BOOKS.map((b) => [b.id, b]))
export const GOSPELS = ['matthew', 'mark', 'luke', 'john']
export const chaptersIn = (section: Book['section']) =>
  BOOKS.filter((b) => b.section === section).reduce((n, b) => n + b.chapters, 0)
