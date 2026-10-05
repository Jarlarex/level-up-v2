import {
  AppleLogoIcon,
  BarbellIcon,
  BicycleIcon,
  BookOpenIcon,
  BrainIcon,
  BriefcaseIcon,
  CameraIcon,
  CodeIcon,
  CoinsIcon,
  CookingPotIcon,
  CrownIcon,
  FlameIcon,
  FlowerLotusIcon,
  GameControllerIcon,
  GiftIcon,
  GraduationCapIcon,
  GuitarIcon,
  HammerIcon,
  HeartIcon,
  HouseIcon,
  LeafIcon,
  LightningIcon,
  MedalIcon,
  MicrophoneIcon,
  MoonIcon,
  MountainsIcon,
  MusicNotesIcon,
  PaintBrushIcon,
  PaletteIcon,
  PenNibIcon,
  PianoKeysIcon,
  PiggyBankIcon,
  SneakerMoveIcon,
  SparkleIcon,
  StarIcon,
  SunHorizonIcon,
  SunIcon,
  SwordIcon,
  TranslateIcon,
  TrophyIcon,
  UsersThreeIcon,
  WavesIcon,
  WindIcon,
  type Icon,
} from '@phosphor-icons/react'

/**
 * Icons are stored by key, never by component name, so stored data doesn't depend on the icon
 * library. Add keys freely; never rename one.
 */
export const ICONS = {
  sparkles: SparkleIcon,
  star: StarIcon,
  dumbbell: BarbellIcon,
  footprints: SneakerMoveIcon,
  bike: BicycleIcon,
  waves: WavesIcon,
  mountain: MountainsIcon,
  wind: WindIcon,
  swords: SwordIcon,
  heart: HeartIcon,
  apple: AppleLogoIcon,
  sun: SunIcon,
  leaf: LeafIcon,
  flower: FlowerLotusIcon,
  brain: BrainIcon,
  book: BookOpenIcon,
  languages: TranslateIcon,
  cap: GraduationCapIcon,
  code: CodeIcon,
  pen: PenNibIcon,
  music: MusicNotesIcon,
  guitar: GuitarIcon,
  piano: PianoKeysIcon,
  mic: MicrophoneIcon,
  palette: PaletteIcon,
  brush: PaintBrushIcon,
  camera: CameraIcon,
  chef: CookingPotIcon,
  hammer: HammerIcon,
  home: HouseIcon,
  piggy: PiggyBankIcon,
  briefcase: BriefcaseIcon,
  users: UsersThreeIcon,
  gamepad: GameControllerIcon,
  zap: LightningIcon,
  trophy: TrophyIcon,
  medal: MedalIcon,
  crown: CrownIcon,
  moon: MoonIcon,
  sunrise: SunHorizonIcon,
  flame: FlameIcon,
  gift: GiftIcon,
  coins: CoinsIcon,
} satisfies Record<string, Icon>

export type IconKey = keyof typeof ICONS

export function iconFor(key: string): Icon {
  return ICONS[key as IconKey] ?? SparkleIcon
}

/**
 * Muted, earthy skill colours that hold up on both the graphite and the light page. Skills bring
 * the colour into the interface; the chrome itself stays neutral (see docs/DESIGN.md).
 */
export const SKILL_COLORS = [
  '#7d9b6a', // moss
  '#5b8db3', // lake
  '#c27a5a', // clay
  '#c49a45', // ochre
  '#9a74a6', // plum
  '#4c9a90', // teal
  '#c4677c', // rose
  '#7f8ea3', // slate
  '#a2a85a', // lichen
  '#b0613f', // rust
] as const

/** The first palette (Tailwind 400s), mapped to the new one by position for the DB migration. */
export const LEGACY_SKILL_COLORS: Record<string, string> = {
  '#8b7dff': SKILL_COLORS[4],
  '#60a5fa': SKILL_COLORS[1],
  '#34d399': SKILL_COLORS[5],
  '#a3e635': SKILL_COLORS[8],
  '#facc15': SKILL_COLORS[3],
  '#fb923c': SKILL_COLORS[2],
  '#f87171': SKILL_COLORS[9],
  '#f472b6': SKILL_COLORS[6],
  '#c084fc': SKILL_COLORS[4],
  '#2dd4bf': SKILL_COLORS[5],
  '#a78bfa': SKILL_COLORS[4],
}
