import type { CategoryKey, DepartmentKey, Locale } from '../types';

export interface LocalizedLabel {
  readonly en: string;
  readonly ar: string;
}

export interface CategoryDefinition {
  readonly key: CategoryKey;
  readonly department: DepartmentKey;
  readonly label: LocalizedLabel;
}

export interface DepartmentDefinition {
  readonly key: DepartmentKey;
  readonly label: LocalizedLabel;
  readonly categories: readonly CategoryDefinition[];
}

const WATER_CATEGORIES = [
  {
    key: 'pipe_leak',
    department: 'water',
    label: {
      en: 'Pipe Leak / Burst Main',
      ar: 'كسر أو تسرب ماسورة مياه',
    },
  },
  {
    key: 'sewage_overflow',
    department: 'water',
    label: {
      en: 'Sewage Overflow',
      ar: 'طفح صرف صحي',
    },
  },
  {
    key: 'water_outage',
    department: 'water',
    label: {
      en: 'Water Outage / Low Pressure',
      ar: 'انقطاع أو ضعف المياه',
    },
  },
  {
    key: 'water_contamination',
    department: 'water',
    label: {
      en: 'Water Contamination',
      ar: 'تلوث مياه الشرب',
    },
  },
] as const satisfies readonly CategoryDefinition[];

const ELECTRICITY_CATEGORIES = [
  {
    key: 'dead_streetlight',
    department: 'electricity',
    label: {
      en: 'Broken / Dead Streetlight',
      ar: 'عطل عمود إنارة',
    },
  },
  {
    key: 'exposed_wiring',
    department: 'electricity',
    label: {
      en: 'Exposed Cable / Open Junction Box',
      ar: 'أسلاك مكشوفة أو صندوق كهرباء مفتوح',
    },
  },
  {
    key: 'power_outage',
    department: 'electricity',
    label: {
      en: 'Area Power Outage',
      ar: 'انقطاع التيار الكهربائي',
    },
  },
  {
    key: 'damaged_pole',
    department: 'electricity',
    label: {
      en: 'Leaning / Damaged Light Pole',
      ar: 'عمود إنارة مائل أو تالف',
    },
  },
] as const satisfies readonly CategoryDefinition[];

const ROADS_CATEGORIES = [
  {
    key: 'pothole',
    department: 'roads',
    label: {
      en: 'Pothole / Road Damage',
      ar: 'حفرة أو تآكل بالأسفلت',
    },
  },
  {
    key: 'road_subsidence',
    department: 'roads',
    label: {
      en: 'Road Subsidence / Collapse',
      ar: 'هبوط أرضي بالطريق',
    },
  },
  {
    key: 'blocked_drain',
    department: 'roads',
    label: {
      en: 'Blocked Stormwater Drain',
      ar: 'انسداد بالوعة أمطار',
    },
  },
  {
    key: 'damaged_sidewalk',
    department: 'roads',
    label: {
      en: 'Broken Sidewalk / Curb',
      ar: 'تلف رصيف أو إعاقة مشاة',
    },
  },
] as const satisfies readonly CategoryDefinition[];

const GARBAGE_CATEGORIES = [
  {
    key: 'uncollected_trash',
    department: 'garbage',
    label: {
      en: 'Uncollected Garbage Pile',
      ar: 'تراكم قمامة غير مرفوعة',
    },
  },
  {
    key: 'overflowing_bin',
    department: 'garbage',
    label: {
      en: 'Overflowing Street Bin',
      ar: 'امتلاء صندوق قمامة',
    },
  },
  {
    key: 'construction_debris',
    department: 'garbage',
    label: {
      en: 'Construction / Demolition Debris',
      ar: 'مخلفات هدم وبناء',
    },
  },
  {
    key: 'illegal_dumping',
    department: 'garbage',
    label: {
      en: 'Illegal Dumping / Burning',
      ar: 'إلقاء أو حرق مخلفات عشوائي',
    },
  },
] as const satisfies readonly CategoryDefinition[];

/**
 * Locked 4 departments × 4 categories taxonomy (`docs/tech/taxonomy.md`).
 */
export const TAXONOMY_DEPARTMENTS: Readonly<Record<DepartmentKey, DepartmentDefinition>> = {
  water: {
    key: 'water',
    label: {
      en: 'Water & Sanitation',
      ar: 'مياه الشرب والصرف الصحي',
    },
    categories: WATER_CATEGORIES,
  },
  electricity: {
    key: 'electricity',
    label: {
      en: 'Electricity & Street Lighting',
      ar: 'الكهرباء والإنارة العامة',
    },
    categories: ELECTRICITY_CATEGORIES,
  },
  roads: {
    key: 'roads',
    label: {
      en: 'Roads & Sidewalks',
      ar: 'الطرق والأرصفة',
    },
    categories: ROADS_CATEGORIES,
  },
  garbage: {
    key: 'garbage',
    label: {
      en: 'Garbage & Cleanliness',
      ar: 'النظافة والمخلفات',
    },
    categories: GARBAGE_CATEGORIES,
  },
};

export const TAXONOMY_LIST: readonly DepartmentDefinition[] = [
  TAXONOMY_DEPARTMENTS.water,
  TAXONOMY_DEPARTMENTS.electricity,
  TAXONOMY_DEPARTMENTS.roads,
  TAXONOMY_DEPARTMENTS.garbage,
];

const ALL_CATEGORIES: readonly CategoryDefinition[] = [
  ...WATER_CATEGORIES,
  ...ELECTRICITY_CATEGORIES,
  ...ROADS_CATEGORIES,
  ...GARBAGE_CATEGORIES,
];

export const TAXONOMY_CATEGORIES: Readonly<Record<CategoryKey, CategoryDefinition>> = {
  pipe_leak: WATER_CATEGORIES[0],
  sewage_overflow: WATER_CATEGORIES[1],
  water_outage: WATER_CATEGORIES[2],
  water_contamination: WATER_CATEGORIES[3],
  dead_streetlight: ELECTRICITY_CATEGORIES[0],
  exposed_wiring: ELECTRICITY_CATEGORIES[1],
  power_outage: ELECTRICITY_CATEGORIES[2],
  damaged_pole: ELECTRICITY_CATEGORIES[3],
  pothole: ROADS_CATEGORIES[0],
  road_subsidence: ROADS_CATEGORIES[1],
  blocked_drain: ROADS_CATEGORIES[2],
  damaged_sidewalk: ROADS_CATEGORIES[3],
  uncollected_trash: GARBAGE_CATEGORIES[0],
  overflowing_bin: GARBAGE_CATEGORIES[1],
  construction_debris: GARBAGE_CATEGORIES[2],
  illegal_dumping: GARBAGE_CATEGORIES[3],
};

export const ALL_CATEGORY_DEFINITIONS: readonly CategoryDefinition[] = ALL_CATEGORIES;

export function getDepartmentCategories(department: DepartmentKey): readonly CategoryDefinition[] {
  return TAXONOMY_DEPARTMENTS[department].categories;
}

const UNCLASSIFIED_DEPARTMENT_LABEL: Readonly<Record<Locale, string>> = {
  en: 'Unclassified',
  ar: 'غير مصنّف',
};

/**
 * Department label, tolerant of an untriaged ticket whose `department` is null
 * (a citizen's freshly submitted complaint has no department until triage).
 */
export function getDepartmentLabel(
  department: DepartmentKey | null | undefined,
  locale: Locale = 'en',
): string {
  if (!department) {
    return UNCLASSIFIED_DEPARTMENT_LABEL[locale];
  }
  return TAXONOMY_DEPARTMENTS[department].label[locale];
}

export function getCategoryLabel(category: CategoryKey, locale: Locale = 'en'): string {
  return TAXONOMY_CATEGORIES[category].label[locale];
}

export function isCategoryInDepartment(department: DepartmentKey, category: CategoryKey): boolean {
  return TAXONOMY_CATEGORIES[category].department === department;
}
