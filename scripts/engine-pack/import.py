#!/usr/bin/env python3
"""Turns the engineering data pack into the engine's skill file and the test fixtures.
Run:  python3 scripts/engine-pack/import.py <pack folder>
Writes src/features/ats/knowledge/taxonomy/engineeringPack.json and tests/fixtures/engine-pack/*.jsonl.gz"""
import gzip, json, sys, os, re
from collections import defaultdict

pack = sys.argv[1]
rows = lambda n: [json.loads(l) for l in open(os.path.join(pack, n), encoding="utf-8") if l.strip()]

# Pack skills that are the same thing as an engine skill whose bundle is split in engineeringPack.ts.
SAME = {"abaqus_solver": "abaqus", "revit": "revit_bim", "food_safety_haccp": "food_safety", "supply_chain_management": "supply_chain",
        # I2C, SPI, UART and CAN have always been "Hardware Communication Protocols" in the engine.
        "serial_protocols": "hardware_protocols",
        # The id the V5.1 shadow engine already uses.
        "threat_modeling": "threat_modelling",
        "wireshark": "security_tools"}
# Not something a resume line can fairly prove, or a phrase every post uses.
LEAVE_OUT_NAMES = {
    "construction_safety": {"Risk Assessment", "Risk Assessments", "OSHA"},
    # Its own service, long read as an ETL tool by the engine; Fabric is a different product.
    "microsoft_fabric": {"Azure Data Factory"},
    # In a comma list "RESTful/SOAP APIs" asks for web services, which rest_apis answers.
    # These stay with the skill that already owned them.
    "detection_engineering": {"Microsoft Sentinel"},
    "data_acquisition": {"Experimentation"},
    "quantity_estimation": {"Valuation"},
    "design_of_experiments": {"ANOVA"},
    "project_scheduling": {"Project Planning", "Project Schedules"},
    "image_processing": {"Image Segmentation"},
    "siemens_eda": {"ModelSim", "QuestaSim"},
    "synopsys_tools": {"Synopsys VCS", "VCS", "Verdi"},
    "cadence_tools": {"Xcelium"},
    "enterprise_integration": {"SOAP Services", "SOAP Web Services"},
}
FIELD = {"SEC": "security", "AI": "data_ml", "MBL": "mobile", "EC": "embedded", "VLSI": "embedded", "EMB": "embedded", "CS": "cloud_devops"}

skills = rows("skills.jsonl")
# A short name with sentences that prove the skill is one of its names ("FEED", "MRO", "SEM").
for t in rows("traps.jsonl"):
    for s in skills:
        if t["is_skill"] and s["id"] == t["skill"] and t["name"].lower() not in {n.lower() for n in [s["name"], *s["names"]]}: s["names"].append(t["name"])
ident = lambda i: SAME.get(i, i)
out = []
for s in skills:
    known = SAME.get(s["id"]) or (s["engine"].split(":")[1] if s["engine"] != "new" else None)
    names = [n for n in dict.fromkeys([s["name"], *s["names"]]) if n not in LEAVE_OUT_NAMES.get(s["id"], ())]
    row = {"id": known or s["id"], "canonical": s["name"], "category": FIELD.get(s["branches"][0], "core_engineering"), "aliases": names, "branches": s["branches"]}
    if known and known != "threat_modelling": row["adds"] = True
    if s.get("part_of"): row["implies"] = [ident(p) for p in s["part_of"] if ident(p) != row["id"]]
    out.append(row)
out.sort(key=lambda r: r["id"])
target = "src/features/ats/knowledge/taxonomy/engineeringPack.json"
with open(target, "w", encoding="utf-8") as f:
    f.write("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in out) + "\n]\n")

fix = "tests/fixtures/engine-pack"
os.makedirs(fix, exist_ok=True)
def save(name, rs):
    with gzip.GzipFile(f"{fix}/{name}.jsonl.gz", "wb", mtime=0) as f:
        f.write(("\n".join(json.dumps(r, ensure_ascii=False) for r in rs) + "\n").encode())
def fix_ids(r):
    for a in r.get("answers", []): a["skill"] = ident(a["skill"])
    if "skill" in r: r["skill"] = ident(r["skill"])
    for k in ("should_read", "should_not_read"):
        if k in r: r[k] = [ident(x) for x in r[k]]
    return r
for name in ("pairs", "projects"):
    rs = [fix_ids(r) for r in rows(name + ".jsonl")]
    for split in ("tune", "final"): save(f"{name}.{split}", [r for r in rs if r["split"] == split])
save("traps", [fix_ids(r) for r in rows("traps.jsonl")])
save("reading", [fix_ids(r) for r in rows("reading.jsonl")])
print(len(out), "skills,", sum(len(r["aliases"]) for r in out), "names,", os.path.getsize(target) // 1024, "KB")
