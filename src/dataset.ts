import type { Item, Receipt, Source, Week } from './types'

// A fictional distributor of outdoor gear. Everything, including the names,
// quantities, dates and prices, is invented here. No external data source.
export const asOf = '2026-04-06' // Monday, before this week's activity

type Product = [sku: string, name: string, pack: number, caseCost: number, usualCasesPerWeek: number]
type Range = [
  category: string,
  group: string,
  vendor: string,
  source: Source,
  peakWeeksFromToday: number,
  products: Product[],
]

const catalog: Range[] = [
  [
    'Camp kitchen',
    'Tableware',
    'Dapple Creek',
    'Domestic',
    12,
    [
      ['TM-100', 'Trail Mug', 12, 48, 20],
      ['TM-110', 'Enamel Plate', 12, 54, 19],
      ['TM-120', 'Nesting Bowl Set', 6, 58, 14],
      ['TM-130', 'Foldaway Spork', 24, 42, 32],
    ],
  ],
  [
    'Lighting',
    'Lanterns',
    'Sunfinch Works',
    'Imported',
    21,
    [
      ['LT-210', 'Ridge Lantern', 6, 90, 10],
      ['LT-220', 'Lunar Tent Light', 8, 88, 16],
      ['LT-230', 'Dusk String Lights', 6, 72, 8],
      ['LT-240', 'Beacon Mini Lantern', 10, 65, 19],
    ],
  ],
  [
    'Packs',
    'Daypacks',
    'Balsam Arch',
    'Domestic',
    11,
    [
      ['PK-320', 'Summit Daypack', 4, 120, 12.5],
      ['PK-330', 'Reed Sling Pack', 8, 96, 11],
      ['PK-340', 'Loop Hip Pack', 12, 108, 24],
      ['PK-350', 'Cove Rolltop', 4, 116, 6],
    ],
  ],
  [
    'Shelter',
    'Tents',
    'Far Crest Gear',
    'Imported',
    14,
    [
      ['TN-410', 'Willow 2P Tent', 2, 156, 21],
      ['TN-420', 'Willow 4P Tent', 1, 138, 14],
      ['TN-430', 'Hollow Solo Tent', 2, 140, 9],
      ['TN-440', 'Bay Family Tent', 1, 192, 5],
    ],
  ],
  [
    'Hydration',
    'Bottles',
    'Dapple Creek',
    'Domestic',
    13,
    [
      ['HY-510', 'Frost Flask', 12, 112, 32],
      ['HY-520', 'Reef Sport Bottle', 16, 96, 45],
      ['HY-530', 'Short Steel Flask', 12, 105, 17],
      ['HY-540', 'Ripple Travel Cup', 24, 132, 29],
    ],
  ],
  [
    'Sleep systems',
    'Sleeping bags',
    'Sage Hollow',
    'Imported',
    6,
    [
      ['SB-610', 'Aspen Mummy Bag', 4, 192, 10],
      ['SB-620', 'Aspen Junior Bag', 6, 162, 8],
      ['SB-630', 'Crag Winter Bag', 2, 154, 5],
      ['SB-640', 'Hearth Double Bag', 2, 114, 6],
    ],
  ],
  [
    'Furniture',
    'Seating',
    'Sage Hollow',
    'Imported',
    12,
    [
      ['CH-710', 'Meadow Camp Chair', 4, 106, 28],
      ['CH-720', 'Cottonwood Bench', 2, 96, 8],
      ['CH-730', 'Pocket Trail Stool', 8, 76, 13],
      ['CH-740', 'Low Beach Seat', 4, 72, 17],
    ],
  ],
  [
    'Trail gear',
    'Navigation',
    'Kitebeam Supply',
    'Domestic',
    9,
    [
      ['NV-810', 'Pine Compass', 16, 116, 14],
      ['NV-820', 'Summit Map Sleeve', 24, 68, 8],
      ['NV-830', 'Pocket Trail Log', 24, 36, 31],
      ['NV-840', 'Pathfinder Compass', 12, 138, 7],
    ],
  ],
  [
    'Camp kitchen',
    'Cookware',
    'Far Crest Gear',
    'Imported',
    12,
    [
      ['CK-150', 'Copper Camp Kettle', 6, 96, 17],
      ['CK-160', 'Stacking Pot Set', 4, 132, 10],
      ['CK-170', 'Twin Burner Stove', 2, 124, 12],
      ['CK-180', 'Field Coffee Press', 6, 93, 14],
    ],
  ],
  [
    'Lighting',
    'Headlamps',
    'Sunfinch Works',
    'Imported',
    24,
    [
      ['HL-250', 'Vale Headlamp', 12, 142, 32],
      ['HL-260', 'Vale Pro Headlamp', 8, 156, 11],
      ['HL-270', 'Blink Clip Light', 16, 64, 24],
      ['HL-280', 'Headlamp Strap', 24, 54, 6],
    ],
  ],
  [
    'Packs',
    'Expedition packs',
    'Far Crest Gear',
    'Imported',
    10,
    [
      ['EX-360', 'Alpine Pack 45L', 2, 132, 18],
      ['EX-370', 'Alpine Pack 65L', 2, 168, 14],
      ['EX-380', 'Summit Rain Cover', 12, 82, 12],
      ['EX-390', 'Drift Dry Bag', 8, 85, 26],
    ],
  ],
  [
    'Shelter',
    'Tent accessories',
    'Kitebeam Supply',
    'Domestic',
    14,
    [
      ['TG-450', 'Alloy Stake Set', 20, 92, 17],
      ['TG-460', 'Reflective Guyline', 24, 58, 13],
      ['TG-470', 'Pine Tarp', 6, 72, 21],
      ['TG-480', 'Tent Repair Kit', 16, 54, 9],
    ],
  ],
  [
    'Hydration',
    'Water storage',
    'Balsam Arch',
    'Domestic',
    14,
    [
      ['WS-550', 'Bluff Water Tank', 4, 86, 19],
      ['WS-560', 'Reservoir 2L', 8, 88, 21],
      ['WS-570', 'Reservoir 3L', 6, 82, 17],
      ['WS-580', 'Spare Bite Valve', 24, 44, 6],
    ],
  ],
  [
    'Sleep systems',
    'Bedding',
    'Balsam Arch',
    'Domestic',
    9,
    [
      ['BD-650', 'Glen Sleep Pad', 4, 98, 19],
      ['BD-660', 'Foam Bedroll', 6, 79, 11],
      ['BD-670', 'Drift Camp Quilt', 4, 144, 14],
      ['BD-680', 'Puff Air Pillow', 12, 78, 18],
    ],
  ],
  [
    'Furniture',
    'Tables',
    'Sage Hollow',
    'Imported',
    13,
    [
      ['TB-750', 'Slat Camp Table', 2, 86, 11],
      ['TB-760', 'Mesa Picnic Table', 1, 76, 7],
      ['TB-770', 'Portable Cook Stand', 2, 112, 6],
      ['TB-780', 'Side Table Clip', 12, 56, 9],
    ],
  ],
  [
    'Trail gear',
    'Walking poles',
    'Sunfinch Works',
    'Imported',
    11,
    [
      ['WP-850', 'Birch Walking Pole', 8, 96, 15],
      ['WP-860', 'Crag Pole Pair', 4, 110, 13],
      ['WP-870', 'Folding Trek Poles', 6, 146, 11],
      ['WP-880', 'Rubber Pole Tips', 24, 48, 7],
    ],
  ],
]

function date(offsetDays: number) {
  return new Date(Date.parse(asOf) + offsetDays * 86_400_000).toISOString().slice(0, 10)
}

// A seeded sequence per SKU keeps the lesson reproducible on every reload.
function sequence(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2 ** 32
  }
}

// Three flat examples isolate arithmetic, timing and rounding from seasonality.
const exercises: Record<string, Pick<Item, 'onHand' | 'committed' | 'receipts'>> = {
  'TM-100': { onHand: 150, committed: 15, receipts: [{ id: 'PO-4100', eta: date(30), cases: 100 }] },
  'LT-210': {
    onHand: 105,
    committed: 20,
    receipts: [
      { id: 'PO-4200', eta: date(-7), cases: 40 },
      { id: 'PO-4201', eta: date(14), cases: 100 },
      { id: 'PO-4202', eta: null, cases: 25 },
    ],
  },
  'PK-320': { onHand: 72, committed: 10, receipts: [] },
}

function sales(product: Product, peak: number): Week[] {
  const [sku, , pack, cost, rate] = product
  const random = sequence(Number(sku.slice(3)))
  // Some products are recent launches. Never invent pre-launch zeroes.
  const weeks = ({ 'TG-480': 82, 'WP-870': 32, 'TB-780': 7 } as Record<string, number>)[sku] ?? 276
  return Array.from({ length: weeks }, (_, index) => {
    const ago = weeks - index
    const start = date(-7 * ago)
    if (sku === 'HL-280' && ago === 5) return { start, cases: null, revenue: null }

    const season = 1 + 0.38 * Math.cos(((ago + peak) * 2 * Math.PI) / 52)
    const noise = 0.78 + 0.44 * random()
    let cases = Math.round(rate * season * noise * pack) / pack
    if (random() < 0.012) cases = -1 / pack // one piece returned, no sales
    if (sku === 'WS-580' && ago <= 13) cases = 0
    if (sku === 'NV-820' && ago === 3) cases = -1.5
    if (exercises[sku]) cases = rate

    const revenue = Math.round(cases * cost * 1.52 * 100) / 100
    return { start, cases, revenue }
  })
}

function stock(index: number, sku: string, rate: number, source: Source, vendorId: number) {
  if (exercises[sku]) return exercises[sku]

  // Rotate through stockouts, thin coverage, near misses and generous reserves.
  const lead = source === 'Imported' ? 8 : 2
  const pattern = (index * 7) % 16
  const weeks = [
    0,
    0.3,
    0.8,
    lead,
    lead + 1,
    lead + 2,
    lead + 3,
    lead + 4,
    lead + 5,
    lead + 6,
    lead + 7,
    lead + 8,
    lead + 9,
    lead + 11,
    lead + 13,
    lead + 15,
  ]
  const committed = Math.round((rate * (index % 6)) / 5)
  const onHand = committed + Math.round(rate * weeks[pattern])

  // Share an order number across products from the same vendor and shipment.
  const receipts: Receipt[] = []
  function shipment(days: number | null, quantity: number) {
    const wave = [null, -4, 0, 9, 18, 35, 49, 65].indexOf(days)
    receipts.push({
      id: 'PO-' + (5000 + 100 * vendorId + wave),
      eta: days === null ? null : date(days),
      cases: quantity,
    })
  }
  if (index % 19 === 0) shipment(null, 20)
  if (index % 17 === 0) shipment(-4, 50)
  if (index % 23 === 0) shipment(0, 60)
  if (index % 3 !== 0) shipment([9, 18, 35, 49, 65][index % 5], Math.ceil(rate * 5))
  if (index % 7 === 0) shipment(index % 5 === 3 ? 65 : 49, Math.ceil(rate * 3))

  return {
    onHand: sku === 'TN-440' ? null : onHand,
    committed: sku === 'TM-130' ? null : committed,
    receipts,
  }
}

function buildCatalog(): Item[] {
  const vendors = [...new Set(catalog.map((range) => range[2]))]
  const result: Item[] = []
  for (const [category, group, vendor, source, peak, products] of catalog) {
    for (const product of products) {
      const [sku, name, pack, cost, rate] = product
      result.push({
        sku,
        name,
        category,
        group,
        vendor,
        source,
        pack,
        cost,
        history: sales(product, peak),
        ...stock(result.length, sku, rate, source, vendors.indexOf(vendor)),
      })
    }
  }
  // Start the watchlist with one example from each group so learners can
  // compare products, lead times and risk levels side by side.
  const byGroup = catalog.map(([, group]) => result.filter((item) => item.group === group))
  return Array.from({ length: Math.max(...byGroup.map((group) => group.length)) }, (_, index) =>
    byGroup.flatMap((group) => (group[index] ? [group[index]] : [])),
  ).flat()
}

export const items: Item[] = buildCatalog()
