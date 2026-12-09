"""Locked 4 x 4 department/category taxonomy (mirror of docs/tech/taxonomy.md).

Pure data — no framework imports — so both schemas and services may depend on it.
"""

from __future__ import annotations

from typing import Final

DEPARTMENT_METADATA: Final[dict[str, dict[str, object]]] = {
    "water": {
        "en": "Water & Sanitation",
        "ar": "مياه الشرب والصرف الصحي",
        "categories": {
            "pipe_leak": ("Pipe Leak / Burst Main", "كسر أو تسرب ماسورة مياه"),
            "sewage_overflow": ("Sewage Overflow", "طفح صرف صحي"),
            "water_outage": ("Water Outage / Low Pressure", "انقطاع أو ضعف المياه"),
            "water_contamination": ("Water Contamination", "تلوث مياه الشرب"),
        },
    },
    "electricity": {
        "en": "Electricity & Street Lighting",
        "ar": "الكهرباء والإنارة العامة",
        "categories": {
            "dead_streetlight": ("Broken / Dead Streetlight", "عطل عمود إنارة"),
            "exposed_wiring": (
                "Exposed Cable / Open Junction Box",
                "أسلاك مكشوفة أو صندوق كهرباء مفتوح",
            ),
            "power_outage": ("Area Power Outage", "انقطاع التيار الكهربائي"),
            "damaged_pole": ("Leaning / Damaged Light Pole", "عمود إنارة مائل أو تالف"),
        },
    },
    "roads": {
        "en": "Roads & Sidewalks",
        "ar": "الطرق والأرصفة",
        "categories": {
            "pothole": ("Pothole / Road Damage", "حفرة أو تآكل بالأسفلت"),
            "road_subsidence": ("Road Subsidence / Collapse", "هبوط أرضي بالطريق"),
            "blocked_drain": ("Blocked Stormwater Drain", "انسداد بالوعة أمطار"),
            "damaged_sidewalk": ("Broken Sidewalk / Curb", "تلف رصيف أو إعاقة مشاة"),
        },
    },
    "garbage": {
        "en": "Garbage & Cleanliness",
        "ar": "النظافة والمخلفات",
        "categories": {
            "uncollected_trash": ("Uncollected Garbage Pile", "تراكم قمامة غير مرفوعة"),
            "overflowing_bin": ("Overflowing Street Bin", "امتلاء صندوق قمامة"),
            "construction_debris": (
                "Construction / Demolition Debris",
                "مخلفات هدم وبناء",
            ),
            "illegal_dumping": ("Illegal Dumping / Burning", "إلقاء أو حرق مخلفات عشوائي"),
        },
    },
}

CATEGORY_TO_DEPARTMENT: Final[dict[str, str]] = {
    cat_key: dept_key
    for dept_key, meta in DEPARTMENT_METADATA.items()
    for cat_key in meta["categories"]  # type: ignore[attr-defined]
}
