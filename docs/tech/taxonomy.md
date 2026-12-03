# Department and category taxonomy

> The single home for the v1 seeded departments and problem categories. Resolves [OQ-1](../decisions/open-questions.md).
> Stored as seeded rows in the `department` and `category` tables ([data-platform.md](data-platform.md#entities)), never
> hard-coded in application logic ([D23](../decisions/log.md)).

Four municipal departments, each owning four problem categories (**16 categories total**). Every key is lowercase
`snake_case` and stays stable across the citizen portal dropdown, the LangGraph classifier's `enum` constraint
([analysis-pipeline.md](analysis-pipeline.md#vocabulary)), manual reviewer overrides, and dashboard filters.

## 1. Water (`water`)

* **English label:** Water & Sanitation
* **Arabic label:** مياه الشرب والصرف الصحي

| Category key | English label | Arabic label |
|---|---|---|
| `pipe_leak` | Pipe Leak / Burst Main | كسر أو تسرب ماسورة مياه |
| `sewage_overflow` | Sewage Overflow | طفح صرف صحي |
| `water_outage` | Water Outage / Low Pressure | انقطاع أو ضعف المياه |
| `water_contamination` | Water Contamination | تلوث مياه الشرب |

## 2. Electricity (`electricity`)

* **English label:** Electricity & Street Lighting
* **Arabic label:** الكهرباء والإنارة العامة

| Category key | English label | Arabic label |
|---|---|---|
| `dead_streetlight` | Broken / Dead Streetlight | عطل عمود إنارة |
| `exposed_wiring` | Exposed Cable / Open Junction Box | أسلاك مكشوفة أو صندوق كهرباء مفتوح |
| `power_outage` | Area Power Outage | انقطاع التيار الكهربائي |
| `damaged_pole` | Leaning / Damaged Light Pole | عمود إنارة مائل أو تالف |

## 3. Roads (`roads`)

* **English label:** Roads & Sidewalks
* **Arabic label:** الطرق والأرصفة

| Category key | English label | Arabic label |
|---|---|---|
| `pothole` | Pothole / Road Damage | حفرة أو تآكل بالأسفلت |
| `road_subsidence` | Road Subsidence / Collapse | هبوط أرضي بالطريق |
| `blocked_drain` | Blocked Stormwater Drain | انسداد بالوعة أمطار |
| `damaged_sidewalk` | Broken Sidewalk / Curb | تلف رصيف أو إعاقة مشاة |

## 4. Garbage (`garbage`)

* **English label:** Garbage & Cleanliness
* **Arabic label:** النظافة والمخلفات

| Category key | English label | Arabic label |
|---|---|---|
| `uncollected_trash` | Uncollected Garbage Pile | تراكم قمامة غير مرفوعة |
| `overflowing_bin` | Overflowing Street Bin | امتلاء صندوق قمامة |
| `construction_debris` | Construction / Demolition Debris | مخلفات هدم وبناء |
| `illegal_dumping` | Illegal Dumping / Burning | إلقاء أو حرق مخلفات عشوائي |

## Usage rules

1. **Seed migration:** Inserted in Phase 0 (`task 0.2`) via an idempotent Alembic data migration.
2. **Classifier constraint:** When running the categorisation step in `agents/`, the JSON schema `enum` is dynamically
   populated with **only the 4 keys belonging to the ticket's chosen department**, guaranteeing an in-department key.
3. **Display localization:** Store keys only in the `ticket` table; translate display labels at render time using the
   table above.
