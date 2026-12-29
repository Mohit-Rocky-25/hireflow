"""Builds openSkills.json from the O*NET "Software Skills" file (CC BY 4.0, U.S. Department of Labor).
Run: python3 -I scripts/open-skills/import.py <Software Skills.txt> <known.json> <ordinary.txt> <out.json>
known.json is the skill list without this pack (scripts/open-skills/dump.ts). A name is kept only when it
cannot be read as an everyday word, because a false match costs more than a missed one."""
import csv, json, re, sys, site
sys.path += site.getsitepackages() + [site.getusersitepackages()]
from wordfreq import zipf_frequency

rows_file, known_file, ordinary_file, out_file = sys.argv[1:]
norm = lambda s: re.sub(r'[^a-z0-9+#]', '', s.lower())
known = {norm(a) for names in json.load(open(known_file)).values() for a in names}
ordinary = set(open(ordinary_file).read().split())

# Computer, engineering, analyst and design occupations; other jobs' software only when in demand.
TECH = ('15-', '17-', '11-3021', '27-1', '13-1111', '13-1161')
VENDORS = ('Microsoft', 'Apache', 'Oracle', 'IBM', 'Adobe', 'Autodesk', 'Amazon', 'Google', 'The MathWorks', 'Atlassian', 'Cisco', 'VMware', 'Red Hat', 'SAP', 'Dassault Systemes', 'Siemens', 'Salesforce')
CATEGORY = (('data base|database', 'databases'), ('analytical|business intelligence|mining|scientific', 'data_ml'),
            ('security|virus|authentication|intrusion', 'security'), ('cloud|configuration|server|network|operating system|storage|virtual', 'cloud_devops'),
            ('web platform|web page', 'frontend'), ('graphics|photo|design|publishing|video', 'design_ux'),
            ('development environment|object or component|compiler|program testing|application server', 'backend'),
            ('computer aided|industrial control|map creation|geographic', 'core_engineering'))

# Words that are a category, a vendor or a short acronym with other meanings.
BLOCK = {'middleware', 'timekeeping', 'videoconferencing', 'autodesk', 'esri', 'ipro', 'trac', 'chatbot'}
ACRONYMS = {'SSRS', 'SSAS', 'SSIS', 'RMAN', 'SVN', 'UML', 'SMTP', 'SNMP', 'HSRP', 'VNC', 'QNX', 'RACF', 'AMPL', 'DHTML', 'XHTML'}

def common(word):
    w = word.lower()
    return w in ordinary or zipf_frequency(w, 'en') >= 2.6

def specific(name):
    tokens = [t for t in re.split(r'[\s/()\-]+', name) if t]
    if name.lower() in BLOCK or (re.fullmatch(r'[A-Z0-9]{2,5}', name) and name not in ACRONYMS):
        return False
    if not tokens or len(tokens) > 4:
        return False
    if len(tokens) == 1:
        t = tokens[0]
        return 3 <= len(t) <= 24 and not common(t) and not t.isdigit()
    return any(not common(t) for t in tokens)

found = {}
for r in csv.DictReader(open(rows_file, encoding='utf-8'), delimiter='\t'):
    tech = r['O*NET-SOC Code'].startswith(TECH)
    if not (tech or r['In Demand'] == 'Y' or r['Hot Technology'] == 'Y'):
        continue
    full = re.sub(r'\s+', ' ', r['Workplace Example']).strip()
    full = re.sub(r'\s+software$', '', full, flags=re.I)
    names = [full]
    acronym = re.search(r'\s([A-Z][A-Z0-9]{2,6})$', full)  # "Amazon Web Services AWS"
    if acronym:
        names = [full[:acronym.start()], acronym.group(1)]
    for v in VENDORS:
        if names[0].startswith(v + ' '):
            names.append(names[0][len(v) + 1:])
            break
    names = [n for n in dict.fromkeys(names) if specific(n)]
    if not names or any(norm(n) in known for n in names + [full]):
        continue
    element = r['Element Name'].lower()
    category = next((c for pattern, c in CATEGORY if re.search(pattern, element)), 'business_ops')
    key = norm(names[0])
    if key and key not in found:
        found[key] = {'id': 'onet_' + key[:48].replace('+', 'plus').replace('#', 'sharp'), 'canonical': names[0], 'category': category, 'aliases': names}

# One name, one skill.
owner, out = set(), []
for row in sorted(found.values(), key=lambda x: x['id']):
    row['aliases'] = [a for a in row['aliases'] if norm(a) not in owner]
    if row['aliases'] and norm(row['canonical']) not in owner:
        owner.update(map(norm, row['aliases']))
        out.append(row)
json.dump(out, open(out_file, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'skills,', sum(len(r['aliases']) for r in out), 'names')
