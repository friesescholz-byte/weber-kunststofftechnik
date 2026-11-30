#!/usr/bin/env python3
"""
Automatischer Parser für die offiziellen DIBt Medienlisten 40 (PDF -> JSON).
Liest per pdftohtml (XML-Textkoordinaten) und pdftoppm (exakte Tabellen-Zellgrenzen)
sämtliche relevanten Listen für Weber Kunststofftechnik deterministisch aus:
  - 40-1.1  PE
  - 40-1.2  PP
  - 40-1.3  PVDF
  - 40-1.4  PVC-U
  - 40-1.5  PVC-C (inkl. Fußnote a)
  - 40-3.2  GFK/PP
  - 40-3.4  GFK/PVC-U

Verwendung:
  python3 scripts/import_dibt40.py --pdf /pfad/zur/Medienlisten_40.pdf \
      --out src/data/dibtMedien40.json
"""

import argparse
import json
import os
import re
import subprocess
import tempfile
import unicodedata
import xml.etree.ElementTree as ET
from datetime import datetime
from PIL import Image

SUB_MAP = str.maketrans("0123456789+-=()n", "₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₙ")
SUP_MAP = str.maketrans("0123456789+-", "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻")
UNSUB_MAP = str.maketrans("₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₙ⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻", "0123456789+-=()n0123456789+-")

TOP_MEDIA_KEYS = {
    "salzsaeure",
    "schwefelsaeure",
    "natronlauge",
    "natronlaugenatriumhydroxid",
    "kalilauge",
    "kalilaugekaliumhydroxid",
    "salpetersaeure",
    "flusssaeure",
    "phosphorsaeure",
    "natriumhypochlorit",
    "eiseniiichlorid",
    "wasserstoffperoxid",
    "ammoniakwasser",
    "essigsaeure",
}


def clean_sym(txt: str) -> str:
    return (
        txt.replace("\uf0a3", "≤")
        .replace("\uf0b0", "°")
        .replace("\uf0b9", "≠")
        .replace("\uf0be", "—")
        .replace("\uf02d", "−")
        .replace("\uf02a", "*")
        .replace("\uf06a", "")
        .replace("\uf029", "")
        .replace("₎", "*")
        .replace("", "*")
        .replace("*₎", "*")
        .replace("\u2212", "-")
    )


def cluster(vals, tol=4):
    res = []
    for v in sorted(vals):
        if not res or v - res[-1] > tol:
            res.append(v)
    return res


def slugify(text: str) -> str:
    s = (
        text.lower()
        .replace("ä", "ae")
        .replace("ö", "oe")
        .replace("ü", "ue")
        .replace("ß", "ss")
    )
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode("ascii")
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s or "medium"


def extract_cell_lines(els, apply_sub=False):
    if not els:
        return []
    main_els = [e for e in els if e["h"] >= 11]
    src = main_els if main_els else els
    lines = []
    for e in sorted(src, key=lambda x: x["top"]):
        if lines and abs(e["top"] - lines[-1]["baseline"]) <= 7:
            lines[-1]["items"].append(e)
        else:
            lines.append({"baseline": e["top"], "items": [e]})
    if main_els:
        for se in els:
            if se["h"] < 11:
                best = min(lines, key=lambda ln: abs((se["top"] - 3) - ln["baseline"]))
                best["items"].append(se)

    out = []
    for ln in lines:
        ln["items"].sort(key=lambda x: x["left"])
        s = ""
        prev_end = None
        for it in ln["items"]:
            t = it["txt"]
            if not t:
                continue
            if apply_sub and it["h"] < 11:
                stripped = t.strip()
                if stripped and stripped not in ("*", "*)"):
                    table = SUP_MAP if it["top"] < ln["baseline"] - 1 else SUB_MAP
                    t = t.replace(stripped, stripped.translate(table))
            if (
                prev_end is not None
                and (it["left"] - prev_end) >= 3
                and not s.endswith(" ")
                and not t.startswith(" ")
            ):
                s += " "
            s += t
            prev_end = it["left"] + it["w"]
        s = re.sub(r"\s+", " ", s).strip()
        if s:
            out.append(s)
    return out


def is_formula_line(ln: str) -> bool:
    """Heuristik zur sauberen Trennung zwischen Stoffname und chemischer Formel."""
    if not ln:
        return False
    low = ln.lower()
    if any(
        w in low
        for w in [
            "%",
            "ph-wert",
            "oxid)",
            "säure",
            "lösung",
            "siehe",
            "oder",
            "bzw.",
            "mischung",
            "betreiber",
            "flammpunkt",
            "herkunft",
            "nachgewiesen",
            "wässrig",
            "gemisch",
            "aktivchlor",
            "kraftstoff",
            "öl",
            "din ",
            "trilon",
            "jgs",
            "vol.-teil",
        ]
    ):
        return False
    if re.search(r"[äöüß]", low):
        return False
    if re.search(r"[₀₁₂₃₄₅₆₇₈₉⁰¹²³⁴⁵⁶⁷⁸⁹•]", ln):
        return True
    if re.match(
        r"^(?:[A-Z][a-z]?(?:[0-9₀-₉]*)|[()\[\]])(?:[A-Za-z0-9₀-₉()\[\]•·+\-, =/]*)$",
        ln.strip(),
    ) and not re.search(r"[a-z]{5,}", ln):
        return True
    return False


def split_name_formula(lines):
    """Trennt eine Zellenzeilenliste sauber in Anzeigenamen, Formel und ggf. Verweis."""
    if not lines:
        return "", "", None

    joined = " ".join(lines)
    if joined.startswith("Referenzflüssigkeit") or joined.startswith("*)"):
        return "", "", None

    m_ref = re.match(r"^(.*?):\s*siehe\s+(.+)$", joined, re.IGNORECASE)
    if m_ref:
        alias = m_ref.group(1).strip()
        target = m_ref.group(2).strip()
        return alias, "", target

    if lines[0].lower().startswith("pflanzenöle"):
        return (
            "Pflanzenöle ("
            + ", ".join(l for l in lines[1:] if l.lower() != "nur")
            + ")",
            "",
            None,
        )

    formula_parts = []
    name_parts = list(lines)
    while len(name_parts) > 1 and is_formula_line(name_parts[-1]):
        formula_parts.insert(0, name_parts.pop())

    name = " ".join(name_parts).strip()
    formula = " ".join(formula_parts).strip()

    # Falls die letzte Namenszeile "... ) <FORMEL>" kombiniert hat (z. B. Chromsäure / Stärkelösung)
    if not formula:
        m_tail = re.match(r"^(.*?\))\s+([A-Z(][A-Za-z0-9₀-₉()\[\]•·+\-ₙ]*)$", name)
        if m_tail and (
            re.search(r"[₀₁₂₃₄₅₆₇₈₉ₙ]", m_tail.group(2))
            or len(m_tail.group(2)) <= 10
        ):
            name = m_tail.group(1).strip()
            formula = m_tail.group(2).strip()

    name = name.replace("(Bleichweiß)", "(Bleiweiß)")
    name = name.replace("Tertrafluoroborsäure", "Tetrafluoroborsäure")
    name = re.sub(r"\s+", " ", name).strip()
    return name, formula, None


def normalize_merge_key(name: str, formula: str = "") -> str:
    """Bildet einen eindeutigen, über alle DIBt-Listen konsistenten Zusammenführungsschlüssel."""
    s = name.lower().strip()
    m_act = re.search(r"(≤\s*\d+\s*%\s*aktivchlor)", s, re.IGNORECASE)
    if m_act:
        s = s.replace(m_act.group(1), "")

    replacements = [
        (r"\(auch akkusäure\)", ""),
        (r"\(-lösung\)", ""),
        (r"\(bleichlauge\)", ""),
        (r"\(wässrige lösung von chrom\(vi\)-oxid\)", ""),
        (r"\(pH-wert 5-8\)", ""),
        (r"\(z\.?\s*b\. als trilon [bcd]\)", ""),
        (r"\(ch₃coo\)₂pb", ""),
        (r"pbch₃coo", ""),
        (r"bleichweiß", "bleiweiß"),
    ]
    for pat, rep in replacements:
        s = re.sub(pat, rep, s, flags=re.IGNORECASE)

    # Vereinheitliche Eisen-III- / Zinn-II- <-> Eisen(III)- / Zinn(II)-
    s = re.sub(r"-(i{1,3}|iv|v|vi)-", r"(\1)-", s, flags=re.IGNORECASE)

    # Sonderfall: Natriumhypochlorit / Chlorwasser / Natriumperborat Schreibweisen
    if s.startswith("pflanzenöle"):
        return "pflanzenoele"

    s = s.replace("ä", "ae").replace("ö", "oe").replace("ü", "ue").replace("ß", "ss")
    key = re.sub(r"[^a-z0-9]+", "", s)
    # Harmonisiere Natronlauge / Natriumhydroxid vs Kalilauge / Kaliumhydroxid bleiben jeweils wie im DIBt
    return key


def detect_section_pages(root):
    sec_pages = {}
    for p in root.findall("page"):
        pno = int(p.attrib["number"])
        head = " ".join(
            "".join(t.itertext()).strip()
            for t in p.findall("text")
            if int(t.attrib["top"]) < 150
        )
        for sec in ["40-1.1", "40-1.2", "40-1.3", "40-1.4", "40-1.5", "40-3.2", "40-3.4"]:
            if f"Medienliste {sec}" in head:
                has_hdr = any(
                    "".join(t.itertext()).strip() == "Lagermedium"
                    and 170 <= int(t.attrib["top"]) <= 240
                    for t in p.findall("text")
                )
                if has_hdr:
                    sec_pages.setdefault(sec, []).append(pno)
    return sec_pages


def extract_page_rows(root, img_dir, pno, sec):
    img = Image.open(os.path.join(img_dir, f"page-{pno:02d}.pgm"))
    w, h = img.size
    px = img.load()
    p = root.find(f"page[@number='{pno}']")
    els = []
    for t in p.findall("text"):
        raw = clean_sym("".join(t.itertext()))
        if not raw.strip():
            continue
        top_v = int(t.attrib["top"])
        left_v = int(t.attrib["left"])
        w_v = max(1, int(t.attrib["width"]))
        h_v = int(t.attrib["height"])
        # Falls pdftohtml zwei Tabellenspalten per Doppel-Leerzeichen zu einem Knoten zusammenfasst (z. B. PP '1,4/1,2  1,4/1,2')
        if left_v > 340 and "  " in raw.strip():
            total_len = max(1, len(raw))
            for m_tok in re.finditer(r"\S+", raw):
                tok = m_tok.group(0)
                sub_left = left_v + w_v * (m_tok.start() / total_len)
                sub_w = max(1.0, w_v * (len(tok) / total_len))
                els.append(
                    {
                        "top": top_v,
                        "left": sub_left,
                        "w": sub_w,
                        "h": h_v,
                        "cx": sub_left + sub_w / 2.0,
                        "txt": tok,
                    }
                )
        else:
            els.append(
                {
                    "top": top_v,
                    "left": left_v,
                    "w": w_v,
                    "h": h_v,
                    "cx": left_v + w_v / 2.0,
                    "txt": raw,
                }
            )

    halves = [(112, 442), (482, 815)] if sec == "40-1.5" else [(105, 815)]
    extracted = []

    for hx1, hx2 in halves:
        span = hx2 - hx1
        full_ys = cluster(
            [
                y
                for y in range(150, h - 40)
                if sum(1 for x in range(hx1, min(w, hx2)) if px[x, y] < 200) > span * 0.65
            ]
        )
        if len(full_ys) < 3:
            continue
        vxs = cluster(
            [
                x
                for x in range(hx1 - 5, min(w, hx2 + 5))
                if sum(1 for y in range(full_ys[0], full_ys[-1]) if px[x, y] < 200)
                > max(100, (full_ys[-1] - full_ys[0]) * 0.6)
            ]
        )
        if len(vxs) < 4:
            continue

        # Teil-Trennlinien für mehrere Konzentrationen pro Medium (Spalte Konzentration: vxs[1]..vxs[2])
        cx1, cx2 = vxs[1] + 2, vxs[2] - 2
        cspan = max(10, cx2 - cx1)
        part_ys = cluster(
            [
                y
                for y in range(full_ys[1], full_ys[-1])
                if sum(1 for x in range(cx1, cx2) if px[x, y] < 200) > cspan * 0.78
            ]
        )

        # Prüfen ob die letzte Spalte (Bemerkungen) ebenfalls Teil-Trennlinien hat
        has_notes_col = sec != "40-1.5"
        if has_notes_col:
            nx1, nx2 = vxs[-2] + 3, vxs[-1] - 3
            nspan = max(10, nx2 - nx1)
            notes_part_ys = cluster(
                [
                    y
                    for y in range(full_ys[1], full_ys[-1])
                    if sum(1 for x in range(nx1, nx2) if px[x, y] < 200) > nspan * 0.78
                ]
            )
        else:
            notes_part_ys = []

        for i in range(1, len(full_ys) - 1):
            y0, y1 = full_ys[i], full_ys[i + 1]
            name_els = [
                e
                for e in els
                if y0 - 2 <= e["top"] < y1 - 2 and vxs[0] - 2 <= e["cx"] < vxs[1]
            ]
            name_lines = extract_cell_lines(name_els, apply_sub=True)
            name, formula, xref_target = split_name_formula(name_lines)
            if not name and not xref_target:
                continue

            extracted_conc_hint = ""
            m_act = re.search(r"(≤\s*\d+\s*%\s*Aktivchlor)", name, re.IGNORECASE)
            if m_act:
                extracted_conc_hint = m_act.group(1).strip()

            sub_bounds = [y0] + [y for y in part_ys if y0 + 8 < y < y1 - 8] + [y1]

            # Falls die Bemerkungs-Spalte KEINE eigene Sub-Linie zwischen y0..y1 besitzt,
            # gilt die Bemerkung für den gesamten Eintrag (z. B. Ameisensäure/Essigsäure)!
            full_row_note = ""
            if has_notes_col:
                row_notes_splits = [y for y in notes_part_ys if y0 + 8 < y < y1 - 8]
                if not row_notes_splits:
                    n_els = [
                        e
                        for e in els
                        if y0 - 2 <= e["top"] < y1 - 2 and vxs[-2] <= e["cx"] <= vxs[-1] + 5
                    ]
                    full_row_note = " ".join(extract_cell_lines(n_els, apply_sub=False)).strip()

            sub_rows = []
            for j in range(len(sub_bounds) - 1):
                sy0, sy1 = sub_bounds[j], sub_bounds[j + 1]
                cols = []
                # Werte-Spalten per Element-Mittelpunkt cx zuordnen (verhindert Überläufe bei 1,4/1,2)
                for c_idx in range(1, len(vxs) - 1):
                    x_start = vxs[c_idx]
                    x_end = vxs[c_idx + 1] + (5 if c_idx == len(vxs) - 2 else 0)
                    c_els = [
                        e
                        for e in els
                        if sy0 - 3 <= e["top"] < sy1 - 2 and x_start <= e["cx"] < x_end
                    ]
                    if has_notes_col and c_idx == len(vxs) - 2 and full_row_note:
                        cols.append(full_row_note)
                    else:
                        # Zeilenweise behalten für spätere PVDF-Multi-Temp-Erkennung
                        cols.append(extract_cell_lines(c_els, apply_sub=False))
                sub_rows.append(cols)

            extracted.append(
                {
                    "sec": sec,
                    "page": pno,
                    "name": name,
                    "formula": formula,
                    "xref": xref_target,
                    "concHint": extracted_conc_hint,
                    "subRows": sub_rows,
                }
            )
    return extracted


def classify_category(name: str) -> str:
    low = name.lower()
    if any(w in low for w in ["säure", "königswasser", "mischsäure"]):
        return "Säuren"
    if any(w in low for w in ["lauge", "hydroxid", "ammoniak"]):
        return "Laugen & Basen"
    if any(
        w in low
        for w in [
            "öl",
            "diesel",
            "heizöl",
            "fett",
            "ester",
            "wachs",
            "glycerin",
            "glykol",
            "alkohol",
            "ethanol",
            "methanol",
            "phenol",
            "benz",
            "chlorbenzol",
            "toluol",
            "hexan",
            "ether",
            "aceton",
            "keton",
            "formaldehyd",
            "butan",
            "ethan",
            "propen",
            "styrol",
        ]
    ):
        return "Organische Medien, Lösemittel & Öle"
    if any(
        w in low
        for w in [
            "chlorid",
            "sulfat",
            "nitrat",
            "nitrit",
            "phosphat",
            "carbonat",
            "fluorid",
            "bromid",
            "bromat",
            "iodid",
            "cyanid",
            "chrom",
            "borat",
            "acetat",
            "hypochlorit",
            "chlorat",
            "chlorit",
            "peroxid",
            "persulfat",
            "permanganat",
            "silikat",
            "sulfit",
            "sulfid",
            "sole",
            "salz",
        ]
    ):
        return "Salze, Bäder & Anorganika"
    return "Sonstige Industriemedien"


def max_temp_from_a2_cols(cols, temps):
    best_t = None
    for idx, t in enumerate(temps):
        val = cols[idx] if idx < len(cols) else ""
        if val and val not in ("—", "-"):
            best_t = t
    return best_t


def col_str(col_val):
    if isinstance(col_val, list):
        s = " ".join(col_val).strip()
    else:
        s = (col_val or "").strip()
    return re.sub(r"(\d)/\s+(\d)", r"\1/\2", s)


def build_dataset(pdf_path: str):
    with tempfile.TemporaryDirectory() as tmpdir:
        xml_path = os.path.join(tmpdir, "dibt.xml")
        subprocess.run(
            ["pdftohtml", "-xml", "-i", "-stdout", pdf_path],
            check=True,
            stdout=open(xml_path, "wb"),
        )
        subprocess.run(
            ["pdftoppm", "-r", "108", "-gray", pdf_path, os.path.join(tmpdir, "page")],
            check=True,
        )

        for fn in os.listdir(tmpdir):
            m = re.match(r"^page-(\d+)\.pgm$", fn)
            if m and len(m.group(1)) == 1:
                os.rename(
                    os.path.join(tmpdir, fn),
                    os.path.join(tmpdir, f"page-{int(m.group(1)):02d}.pgm"),
                )

        tree = ET.parse(xml_path)
        root = tree.getroot()
        sec_pages = detect_section_pages(root)

        media_map = {}
        xrefs = []

        list_key_map = {
            "40-1.1": "pe",
            "40-1.2": "pp",
            "40-1.3": "pvdf",
            "40-1.4": "pvcu",
            "40-1.5": "pvcc",
            "40-3.2": "gfk_pp",
            "40-3.4": "gfk_pvcu",
        }

        raw_counts = {}

        for sec in ["40-1.1", "40-1.2", "40-1.3", "40-1.4", "40-1.5", "40-3.2", "40-3.4"]:
            pnos = sec_pages.get(sec, [])
            lkey = list_key_map[sec]
            sec_count = 0
            for pno in pnos:
                rows = extract_page_rows(root, tmpdir, pno, sec)
                sec_count += len(rows)
                for row in rows:
                    if row["xref"]:
                        xrefs.append((row["name"], row["xref"]))
                        continue

                    mkey = normalize_merge_key(row["name"], row["formula"])
                    if not mkey:
                        continue

                    if mkey not in media_map:
                        disp_name = row["name"]
                        disp_name = re.sub(
                            r"\s*≤\s*\d+\s*%\s*Aktivchlor", "", disp_name, flags=re.IGNORECASE
                        ).strip()
                        disp_name = re.sub(r"-(I{1,3}|IV|V|VI)-", r"(\1)-", disp_name)
                        # Einheitlicher Name für Chromsäure
                        if disp_name.startswith("Chromsäure"):
                            disp_name = "Chromsäure"
                        media_map[mkey] = {
                            "id": slugify(disp_name),
                            "mergeKey": mkey,
                            "name": disp_name,
                            "formula": row["formula"],
                            "formulaAscii": row["formula"].translate(UNSUB_MAP)
                            if row["formula"]
                            else "",
                            "aliases": [],
                            "category": classify_category(disp_name),
                            "isTop": mkey in TOP_MEDIA_KEYS,
                            "lists": {},
                        }
                    else:
                        if not media_map[mkey]["formula"] and row["formula"]:
                            media_map[mkey]["formula"] = row["formula"]
                            media_map[mkey]["formulaAscii"] = row["formula"].translate(UNSUB_MAP)
                        if (
                            "(auch Akkusäure)" in row["name"]
                            and "(auch Akkusäure)" not in media_map[mkey]["name"]
                        ):
                            media_map[mkey]["name"] = row["name"]

                    entry = media_map[mkey]["lists"].setdefault(lkey, [])
                    for cols in row["subRows"]:
                        conc = col_str(cols[0]) if len(cols) > 0 else ""
                        if not conc and row["concHint"]:
                            conc = row["concHint"]
                        elif row["concHint"] and row["concHint"] not in conc:
                            conc = f"{conc} ({row['concHint']})".strip()

                        if sec == "40-1.1":
                            t30, t40, t60 = col_str(cols[1]), col_str(cols[2]), col_str(cols[3])
                            notes = col_str(cols[4]) if len(cols) > 4 else ""
                            entry.append(
                                {
                                    "conc": conc or "—",
                                    "t30": t30,
                                    "t40": t40,
                                    "t60": t60,
                                    "maxTemp": max_temp_from_a2_cols([t30, t40, t60], [30, 40, 60]),
                                    "notes": notes,
                                }
                            )
                        elif sec == "40-1.2":
                            t30, t40, t60, t80 = (
                                col_str(cols[1]),
                                col_str(cols[2]),
                                col_str(cols[3]),
                                col_str(cols[4]),
                            )
                            notes = col_str(cols[5]) if len(cols) > 5 else ""
                            entry.append(
                                {
                                    "conc": conc or "—",
                                    "t30": t30,
                                    "t40": t40,
                                    "t60": t60,
                                    "t80": t80,
                                    "maxTemp": max_temp_from_a2_cols([t30, t40, t60, t80], [30, 40, 60, 80]),
                                    "notes": notes,
                                }
                            )
                        elif sec == "40-1.3":
                            t_lines = cols[1] if isinstance(cols[1], list) else [cols[1]]
                            a2_lines = cols[2] if isinstance(cols[2], list) else [cols[2]]
                            n_raw = cols[3] if len(cols) > 3 else ""
                            notes_all = col_str(n_raw)
                            # Falls innerhalb einer ungeteilten PVDF-Konzentrationszelle mehrere Temperatur/A2-Paare stehen (z. B. Flusssäure 40/60 °C):
                            if len(t_lines) >= 2 and len(t_lines) == len(a2_lines):
                                for idx_line in range(len(t_lines)):
                                    tmax_raw = t_lines[idx_line].strip()
                                    a2_raw = a2_lines[idx_line].strip()
                                    note_line = (
                                        n_raw[idx_line].strip()
                                        if isinstance(n_raw, list) and len(n_raw) == len(t_lines)
                                        else notes_all
                                    )
                                    m_num = re.search(r"(\d+)", tmax_raw)
                                    entry.append(
                                        {
                                            "conc": conc or "—",
                                            "maxTemp": int(m_num.group(1)) if m_num else None,
                                            "maxTempText": tmax_raw,
                                            "a2": a2_raw,
                                            "notes": note_line,
                                        }
                                    )
                            else:
                                tmax_raw = col_str(t_lines)
                                a2_raw = col_str(a2_lines)
                                m_num = re.search(r"(\d+)", tmax_raw)
                                entry.append(
                                    {
                                        "conc": conc or "—",
                                        "maxTemp": int(m_num.group(1)) if m_num else None,
                                        "maxTempText": tmax_raw,
                                        "a2": a2_raw,
                                        "notes": notes_all,
                                    }
                                )
                        elif sec == "40-1.4":
                            t30, t40, t60 = col_str(cols[1]), col_str(cols[2]), col_str(cols[3])
                            notes = col_str(cols[4]) if len(cols) > 4 else ""
                            entry.append(
                                {
                                    "conc": conc or "—",
                                    "t30": t30,
                                    "t40": t40,
                                    "t60": t60,
                                    "maxTemp": max_temp_from_a2_cols([t30, t40, t60], [30, 40, 60]),
                                    "notes": notes,
                                }
                            )
                        elif sec == "40-1.5":
                            has_a = bool(re.search(r"\ba\)$", conc))
                            conc_clean = re.sub(r"\s*a\)$", "", conc).strip()
                            tmax_raw = col_str(cols[1]) if len(cols) > 1 else ""
                            m_num = re.search(r"(\d+)", tmax_raw)
                            entry.append(
                                {
                                    "conc": conc_clean or "—",
                                    "maxTemp": int(m_num.group(1)) if m_num else None,
                                    "maxTempText": tmax_raw,
                                    "a2": "1,0",
                                    "notes": "WP, diffundiert" if has_a else "",
                                }
                            )
                        elif sec in ("40-3.2", "40-3.4"):
                            tb_raw = col_str(cols[1]) if len(cols) > 1 else ""
                            notes = col_str(cols[2]) if len(cols) > 2 else ""
                            m_num = re.search(r"(\d+)", tb_raw)
                            default_t = 80 if sec == "40-3.2" else 60
                            ref_list = "40-1.2" if sec == "40-3.2" else "40-1.4"
                            entry.append(
                                {
                                    "conc": conc or "—",
                                    "maxTemp": int(m_num.group(1)) if m_num else default_t,
                                    "maxTempText": tb_raw
                                    if tb_raw
                                    else f"gemäß {ref_list} (max. {default_t} °C)",
                                    "notes": notes,
                                }
                            )
            raw_counts[sec] = sec_count

        for alias, target in xrefs:
            tkey = normalize_merge_key(target)
            matched = media_map.get(tkey)
            if not matched:
                for mk, item in media_map.items():
                    if tkey in mk or mk in tkey:
                        matched = item
                        break
            if matched and alias not in matched["aliases"]:
                matched["aliases"].append(alias)

        extra_aliases = {
            "natriumhypochlorit": ["Chlorbleichlauge", "Bleichlauge", "Javelle"],
            "kaliumhydroxid": ["Kalilauge", "Ätzkali"],
            "kalilauge": ["Kaliumhydroxid", "Ätzkali"],
            "natronlauge": ["Natriumhydroxid", "Ätznatron"],
            "calciumhydroxid": ["Kalkmilch"],
            "calciumsulfat": ["Gips"],
            "kaliumcarbonat": ["Pottasche"],
            "natriumcarbonat": ["Soda"],
            "harnstoff": ["AdBlue", "Urea"],
            "salzsaeure": ["Chlorwasserstoffsäure"],
            "flusssaeure": ["Fluorwasserstoffsäure"],
            "jgs": ["Jauche", "Gülle", "Silagesickersaft"],
        }
        for mk, item in media_map.items():
            item["name"] = re.sub(r"\*[₎\)]+", "*", item["name"])
            for key_part, als in extra_aliases.items():
                if mk == key_part or mk.startswith(key_part):
                    for a in als:
                        if (
                            a not in item["aliases"]
                            and a.lower() not in item["name"].lower()
                        ):
                            item["aliases"].append(a)

        used_ids = set()
        media_list = sorted(media_map.values(), key=lambda x: x["name"].lower())
        for item in media_list:
            base_id = item["id"]
            uid = base_id
            idx = 2
            while uid in used_ids:
                uid = f"{base_id}-{idx}"
                idx += 1
            item["id"] = uid
            used_ids.add(uid)
            item.pop("mergeKey", None)

        return {
            "meta": {
                "source": "DIBt Medienlisten 40 für Behälter, Auffangvorrichtungen und Rohre aus Kunststoff",
                "edition": "Juni 2025",
                "generatedAt": datetime.now().strftime("%Y-%m-%d"),
                "totalMedia": len(media_list),
                "sectionRowCounts": raw_counts,
                "sectionPages": sec_pages,
            },
            "media": media_list,
        }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--pdf", required=True, help="Pfad zur offiziellen DIBt Medienlisten-40-PDF")
    parser.add_argument("--out", required=True, help="Ziel-JSON-Pfad")
    args = parser.parse_args()

    data = build_dataset(args.pdf)
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

    print(
        f"✅ Extraktion abgeschlossen: {data['meta']['totalMedia']} eindeutige Medien gespeichert in {args.out}"
    )
    print("   Roh-Einträge je DIBt-Liste:", data["meta"]["sectionRowCounts"])


if __name__ == "__main__":
    main()
