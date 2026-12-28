"""Add CNMH's pre-GED armed actions to Colombia's replay. Run from repo root."""
from datetime import date
import json
from pathlib import Path
import subprocess
from urllib.parse import urlencode

LAYER = 'https://serviciosgiscnmh.centrodememoriahistorica.gov.co/agccnmh/rest/services/OMC/Acciones_Belicas/FeatureServer/1'
CACHE = Path("work/coverage/colombia-early.json")
FIELDS = ("IdCaso,Anio_hecho,mes_hecho,dia_hecho,Nombre_Municipio,Nombre_Departamento,"
          "Grupo_Armado_1,Grupo_Armado_2,Grupo_Armado_3,Modalidad,Latitud,Longitud")
START = date(1964, 5, 27)  # Reference point for replay, not an onset estimate for all groups.
ACTIONS = {
    "COMBATE Y/O CONTACTO ARMADO": "Armed clash",
    "HOSTIGAMIENTO": "Harassing fire",
    "EMBOSCADA": "Ambush",
    "OPERACIÓN MILITAR": "Military operation",
    "ATAQUE A INSTALACIÓN DE LAS FUERZAS ARMADAS ESTATALES": "Attack on a military installation",
    "COMBATIENTE MUERTO EN CIRCUNSTANCIA NO DETERMINADA": "Combatant killed in unclear circumstances",
    "OTRA": "Other military action",
    "BOMBARDEO (ATAQUE AÉREO)": "Air raid",
    "ATAQUE A POBLACIÓN": "Attack on a town",
    "AMETRALLAMIENTO DESDE EL AIRE": "Aerial strafing",
}
PARTIES = {
    "AGENTE DEL ESTADO": "State forces", "GUERRILLA": "Guerrillas",
    "GRUPO PARAMILITAR": "Paramilitaries", "BANDOLERISMO": "Armed bands",
    "AGENTE EXTRANJERO": "Foreign forces", "CRIMEN ORGANIZADO": "Organized crime",
    "GRUPO ARMADO NO IDENTIFICADO": "Unidentified armed group",
    "DESCONOCIDO": "Unknown party", "OTRO ¿CUÁL?": "Other party",
}


def source_rows():
    if not CACHE.exists():
        CACHE.parent.mkdir(parents=True, exist_ok=True)
        args = dict(where="Anio_hecho BETWEEN '1964' AND '1988'", outFields=FIELDS,
                    returnGeometry="false", f="json")
        payload = subprocess.check_output(["curl", "-fsSL", "--retry", "3", "--max-time", "90",
                                           LAYER + "/query?" + urlencode(args)])
    else:
        payload = CACHE.read_bytes()
    data = json.loads(payload)
    if "error" in data or data.get("exceededTransferLimit") or not data.get("features"):
        raise ValueError("Incomplete CNMH response")
    if not CACHE.exists():
        CACHE.write_bytes(payload)
    return sorted((f["attributes"] for f in data["features"]), key=lambda r: int(r["IdCaso"]))


def extend_colombia():
    target = Path("public/history/colombia.json")
    pack = json.loads(target.read_text())
    rows, names, seen = [], {}, set()
    before = uncertain = unmapped = month_only = year_only = 0

    def intern(s):
        return names.setdefault(s, len(names))

    for r in source_rows():
        key = int(r["IdCaso"])
        if key in seen:
            raise ValueError(f"Duplicate CNMH case {key}")
        seen.add(key)
        y, m, d = (int(r[k]) for k in ("Anio_hecho", "mes_hecho", "dia_hecho"))
        if not m:  # Nine cases specify a day number but no month.
            d = 0
        first = date(y, m or 1, d or 1)
        if first < START:
            if not m or (not d and m == START.month):
                uncertain += 1
            else:
                before += 1
            continue
        # The source sometimes specifies only a month or year. Preserve that exact precision.
        date_key = first.isoformat()[:10 if d else 7 if m else 4]
        month_only += int(bool(m and not d))
        year_only += int(not m)
        town, dept = r["Nombre_Municipio"], r["Nombre_Departamento"]
        location = ", ".join(dict.fromkeys(v.title() for v in (town, dept) if v and v != "SIN INFORMACION"))
        if dept == "EXTERIOR" or town.startswith("FRONTERA"):
            location = {"FRONTERA VENEZUELA": "Venezuelan border",
                        "FRONTERA ECUADOR": "Ecuadorian border"}.get(town, "Border area")
        x, y = r["Longitud"], r["Latitud"]
        if (town and town != "SIN INFORMACION" and dept != "EXTERIOR" and not town.startswith("FRONTERA") and (x, y) != (-72, 4)
                and x and y is not None and -82 < x < -66 and -5 < y < 14):
            x, y = round(x * 4) / 4, round(y * 4) / 4
        else:
            x = y = None
            unmapped += 1
        groups = [r[f"Grupo_Armado_{i}"] for i in (1, 2, 3)]
        actors = " · ".join(dict.fromkeys(PARTIES[v] for v in groups if v and v != "-"))
        rows.append([key, date_key, x, y, intern(location), intern(actors), intern(ACTIONS[r["Modalidad"]])])
    rows.sort(key=lambda row: row[1])
    if {int(row[1][:4]) for row in rows} != set(range(1964, 1989)):
        raise ValueError("Missing year in Colombian history")
    pack["regional"] = dict(names=list(names), rows=rows)
    target.write_text(json.dumps(pack, ensure_ascii=False, separators=(",", ":")) + "\n")
    meta = dict(url=LAYER, start=START.isoformat(), count=len(rows), monthOnly=month_only,
                yearOnly=year_only, unmapped=unmapped, before=before, overlapsStart=uncertain)
    Path("data/conflicts/colombia.json").write_text(json.dumps(meta, indent=2) + "\n")
    print("Colombia regional coverage", meta)


if __name__ == "__main__":
    extend_colombia()
