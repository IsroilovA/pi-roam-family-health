"""Makes body-golden.json from other people's Python, and compares body/xiaomi.ts with it over many inputs.

    git clone https://github.com/watchingdogs/xiaomi-s400-re && git -C xiaomi-s400-re checkout 0a5e41c
    git clone https://github.com/dckiller51/bodymiscale && git -C bodymiscale checkout 339cb33
    python3 test/body-golden.py <xiaomi-s400-re> <bodymiscale> && npm run format

Also counts how far these two agree with each other and with the app values in bodymiscale's tests. body/README.md says
what the results mean.
"""

import enum
import json
import random
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).parent
S400, BODYMISCALE = Path(sys.argv[1]), Path(sys.argv[2])
sys.path.insert(0, str(S400 / "tools"))
import s400_model  # noqa: E402


class Gender(enum.Enum):
    FEMALE = "female"
    MALE = "male"


# Its one import that would need Home Assistant is this enum.
home: dict = {"Gender": Gender}
source = (BODYMISCALE / "custom_components/bodymiscale/metrics/xiaomi_home.py").read_text()
exec(source.replace("from ..models import Gender", ""), home)

NAMES = {
    "fatPercent": "fat_percent", "muscleKg": "muscle_kg", "waterPercent": "water_percent", "boneKg": "bone_kg",
    "visceralFat": "visceral", "proteinPercent": "protein_percent", "skeletalMuscleKg": "skeletal_muscle_kg",
    "bmi": "bmi", "idealWeightKg": "ideal_weight_kg", "bmrKcal": "bmr_kcal", "fatMassKg": "fat_mass_kg",
    "fatFreeMassKg": "fat_free_mass_kg", "waterMassKg": "water_mass_kg", "proteinMassKg": "protein_mass_kg",
}


def by_s400(i: dict) -> dict:
    values = s400_model.panel(i["heightCm"], i["weightKg"], i["age"], int(i["sex"] == "male"), i["z50"], i["z250"])
    return {ours: values[theirs] for ours, theirs in NAMES.items()}


def by_bodymiscale(i: dict) -> dict:
    h, w, z50, z250 = i["heightCm"], i["weightKg"], i["z50"], i["z250"]
    one = (Gender(i["sex"]), h, w, i["age"], z50)
    both = (*one, z250)
    tenth = home["_round_01"]
    return {
        "fatPercent": tenth(home["body_fat"](*one)),
        "muscleKg": tenth(home["muscle_mass"](*both)),
        "waterPercent": tenth(home["water_percentage"](*both)),
        "boneKg": tenth(home["bone_mass"](h, w, z50, z250)),
        "visceralFat": int(home["visceral_fat"](h, w, z50, z250)),
        "proteinPercent": tenth(home["protein_percentage"](*both)),
        "skeletalMuscleKg": tenth(home["skeletal_muscle_mass"](*both)),
        "bmrKcal": int(home["basal_metabolism"](*one) + 0.5),
        "fatFreeMassKg": tenth(home["lean_body_mass"](*one)),
        "waterMassKg": tenth(home["water_mass"](*both)),
    }


def by_ours(inputs: list) -> list:
    script = (
        f"import {{ xiaomiBody }} from {json.dumps((HERE.parent / 'body/xiaomi.ts').as_uri())};"
        "import { readFileSync } from 'node:fs';"
        "console.log(JSON.stringify(JSON.parse(readFileSync(0, 'utf8')).map(xiaomiBody)));"
    )
    run = subprocess.run(["node", "--input-type=module", "-e", script], input=json.dumps(inputs), capture_output=True,
                         text=True, check=True, timeout=120)
    return json.loads(run.stdout)


def person(sex: str, age: int, height: float, weight: float, z50: float, z250: float) -> dict:
    return {"heightCm": height, "weightKg": weight, "age": age, "sex": sex, "z50": z50, "z250": z250}


def some_people(count: int, wide: bool) -> list:
    pick = random.Random(400)
    people = []
    for _ in range(count):
        if wide:
            height, bmi = pick.randint(100, 210), pick.uniform(12, 45)
            z50, ratio, age = pick.uniform(250, 950), pick.uniform(0.8, 0.98), pick.randint(6, 95)
        else:
            height, bmi = pick.randint(150, 195), pick.uniform(18.5, 33)
            z50, ratio, age = pick.uniform(400, 650), pick.uniform(0.87, 0.93), pick.randint(18, 80)
        weight = round(bmi * (height / 100) ** 2, 1)
        people.append(person(pick.choice(["female", "male"]), age, height, weight, round(z50, 1), round(z50 * ratio, 1)))
    return people


def compare(label: str, inputs: list, ours: list, theirs: list) -> None:
    differ: Counter = Counter()
    most: dict = {}
    for i, one, other in zip(inputs, ours, theirs, strict=True):
        for name, value in other.items():
            gap = round(abs(one[name] - value), 6)
            if gap:
                differ[name] += 1
                most[name] = max(most.get(name, 0), gap)
    print(f"{label}, {len(inputs)} inputs:", {n: f"{c} differ, by up to {most[n]}" for n, c in differ.items()} or "equal")


# None of them is a real person.
GOLDEN = {
    "a man": person("male", 38, 180, 75, 520, 475),
    "a woman": person("female", 30, 165, 60, 600, 540),
    "a child": person("female", 11, 145, 38, 650, 590),
    "fat at its lowest": person("male", 12, 167, 41.4, 701, 640),
    "fat at its highest": person("female", 60, 150, 130, 500, 450),
    "bone too light to count": person("female", 40, 118, 34.3, 917.2, 765),
    "bone and visceral fat at their highest": person("male", 45, 200, 250, 450, 400),
    "protein at its lowest, water takes less": person("female", 50, 180, 65, 420, 370),
    "protein at its highest": person("male", 12, 130, 40, 600, 591),
    "skeletal muscle at its least": person("male", 25, 170, 80, 600, 585),
    "skeletal muscle at its most": person("female", 30, 185, 62, 480, 400),
    "over 100 kg, water a tenth off its first value": person("male", 37, 187, 103.1, 608.1, 545.3),
    "a half rounded up": person("male", 33, 162, 72, 498, 471),
}

expected = [{**by_s400(i), **by_bodymiscale(i)} for i in GOLDEN.values()]
rows = [
    f'\t{json.dumps(name)}: {{\n\t\t"input": {json.dumps(i)},\n\t\t"values": {json.dumps(values)}\n\t}}'
    for (name, i), values in zip(GOLDEN.items(), expected, strict=True)
]
(HERE / "body-golden.json").write_text("{\n" + ",\n".join(rows) + "\n}\n")
compare("golden", list(GOLDEN.values()), by_ours(list(GOLDEN.values())), expected)

for label, wide in (("plausible", False), ("wide", True)):
    people = some_people(100_000, wide)
    ours, s400, bodymiscale = by_ours(people), [by_s400(i) for i in people], [by_bodymiscale(i) for i in people]
    compare(f"{label}: ours and bodymiscale", people, ours, bodymiscale)
    compare(f"{label}: ours and s400_model", people, ours, s400)
    free = [n for n, one in enumerate(ours) if 5 < one["proteinPercent"] < 32 and people[n]["weightKg"] <= 100]
    print(f"  {len(people) - len(free)} have protein at a limit or weigh over 100 kg. The rest:")
    compare("  ours and s400_model", [people[n] for n in free], [ours[n] for n in free], [s400[n] for n in free])

APP = ("fatPercent", "muscleKg", "waterPercent", "boneKg", "proteinPercent", "bmrKcal", "visceralFat")
tests = (BODYMISCALE / "tests/components/bodymiscale/test_xiaomi_home.py").read_text()
weighings = eval(re.search(r"^WEIGHINGS.*?= (\[.*?^\])", tests, re.M | re.S)[1], {"Gender": Gender})
for name, sex, age, height, weight, z50, z250, app in weighings:
    values = by_ours([person(sex.value, age, height, weight, z50, z250)])[0]
    gaps = {k: round(values[k] - shown, 1) for k, shown in zip(APP, app) if values[k] != shown}
    print("app", name, "ours minus the app:" if gaps else "equal", gaps or "")
