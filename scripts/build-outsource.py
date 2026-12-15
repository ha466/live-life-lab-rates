"""Build outsource.js from the parsed 2023 master price list.

    python scripts/build-outsource.py

Reads data/pricelist-2023.json (one row per test from the lab's PDF, MRP column
only) and writes outsource.js, which the app loads as window.OUTSOURCE_DATA.
Categories, names, and column-wrapped PDF fields are cleaned up here; the PDF
rows in data/pricelist-2023.json remain the source of truth for tests and rates.
"""
import json
import re
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "pricelist-2023.json"
OUT = ROOT / "outsource.js"

rows = [r for r in json.loads(SRC.read_text(encoding="utf-8")) if r["sno"] != 592]

CAT_ORDER = [
    "Haematology", "Biochemistry", "Serology", "Hormones", "Thyroid", "Vitamins",
    "Tumour markers", "Autoimmune", "Allergy", "Molecular", "Microbiology",
    "Urine", "Motion", "Semen", "Pathology", "Special test",
]


def matcher(s):
    def hit(words):
        for w in words:
            if w.endswith("*"):
                pat = re.escape(w[:-1]) + r"[a-z0-9]*"
                if re.search(r"(?<![a-z0-9])" + pat, s):
                    return True
            else:
                if re.search(r"(?<![a-z0-9])" + re.escape(w) + r"(?![a-z0-9])", s):
                    return True
        return False
    return hit


def classify(name):
    s = name.lower()
    h = matcher(s)

    if h(["prenatal screening"]):
        return "Special test"
    if h(["allerg*", "immunocap", "phadiatop", "tryptase"]):
        return "Allergy"
    if h(["pcr", "dna", "genotyp*", "mutation", "sequenc*", "karyotype",
          "chromosom*", "bcr-abl", "jak2*", "mthfr", "hla-b27", "hla b27",
          "hlab27", "viral load", "microdeletion", "fish", "gene rearrangement",
          "bcr abl", "hsvdna", "hla-b*", "hla b*", "hla-dr*", "hla dr*"]):
        if h(["ds dna", "dsdna", "dnase", "hsdna", "hbv dna", "cmv dna", "hsv dna"]):
            if "pcr" in s or "quantitative" in s:
                return "Molecular"
        else:
            return "Molecular"
    if h(["biopsy", "fnac", "cytolog*", "pap smear", "histopath*", "cell block"]) and not h(["blood group"]):
        return "Pathology"
    if h(["culture", "c/s", "stain*", "gram", "afb", "koh",
          "india ink", "swab", "anaerobic", "bacterial", "fungal", "mycobacter*",
          "hanging drop", "surveillance", "gonococci"]):
        return "Microbiology"
    if h(["semen", "sperm*"]):
        return "Semen"
    if h(["stool", "motion", "occult", "reducing substance", "fat globule",
          "apt test", "fecal", "calprotectin"]):
        return "Motion"
    if h(["tsh*", "t3*", "t4*", "thyro*", "tpo", "anti-tg", "anti tg",
          "thyroxine", "triiodothyronine", "tbg", "thyroglobulin"]):
        return "Thyroid"
    if h(["hormone*", "testosteron*", "cortisol", "estradiol", "estriol", "progesteron*",
          "prolactin", "fsh", "lh*", "hcg", "bhcg", "amh", "mullerian", "dhea",
          "androstenedion*", "aldosterone", "renin", "acth", "adrenocortic*",
          "growth hormone", "somatotropin", "igf", "insulin", "c-peptide",
          "gastrin", "parathyroid", "pth", "calcitonin", "metanephrin*",
          "catecholamin*", "vma", "serotonin", "inhibin", "osteocalcin",
          "leptin", "erythropoietin", "angiotensin", "17-hydroxy*", "17 hydroxy*",
          "17- ketosteroid*", "17 ketosteroid*", "17-ketosteroid*", "5 alpha", "dht", "hpl",
          "placental lactogen", "sex hormone", "shbg", "free androgen",
          "anti diuretic", "h cg", "beta h cg", "igfbp*"]):
        return "Hormones"
    if h(["vitamin*", "vit b*", "vit d*", "vit k*", "vit a*", "vit c*", "vit e*",
          "b12", "folate", "folic*", "homocystein*", "thiamin*", "riboflavin",
          "pyridoxine", "ascorbic", "tocopherol", "retinol", "25 hydroxy*",
          "1,25 dihydroxy*", "dihydroxyvitamin", "1, 25 dihydroxy*",
          "homocystine"]):
        return "Vitamins"
    if h(["afp", "alpha fetoprotein", "cea", "carcino*", "ca-125", "ca 125",
          "ca-15", "ca 15", "ca-19", "ca 19", "ca-72", "ca 72", "psa", "he4",
          "nse", "neuron specific", "cyfra", "chromogranin", "beta-2-microglobulin",
          "free light chain", "kappa", "lambda", "paraprotein", "tumour marker",
          "tumor marker"]):
        return "Tumour markers"
    if h(["ana", "anca", "autoantibod*", "rheumatoid", "ra factor", "ccp",
          "ds dna", "dsdna", "scl-70", "scl 70", "jo-1", "jo 1", "lkm",
          "ama", "asma", "smooth muscle", "mitochondrial", "parietal",
          "intrinsic factor", "endomysial", "transglutaminase", "gliadin",
          "asca", "saccharomyces", "cardiolipin", "cardio lipin", "phospholipid",
          "phospho lipid", "beta-2-glycoprotein", "beta 2 glycoprotein",
          "beta2 glycoprotein", "lupus", "histone", "smith", "rnp", "ssa", "ssb",
          "desmoglein", "myositis", "nmo", "aquaporin", "mog", "musk",
          "acetyl choline", "acetylcholine", "achr", "ganglioside", "gm1", "gbm",
          "basement membrane", "anti-nuclear", "anti nuclear", "anti sperm",
          "anti-sperm", "anti thyroid", "anti-thyroid", "anti microsomal",
          "anti-microsomal", "anti adrenal", "anti-adrenal", "anti parietal",
          "anti-parietal", "anti gliadin", "anti-gliadin", "anti mitochondrial",
          "anti-mitochondrial", "anti smooth", "anti-smooth", "anti liver",
          "anti-liver", "anti kidney", "anti-kidney", "anti heart", "anti-heart",
          "anti skin", "anti-skin", "anti platelet", "anti-platelet",
          "anti neutrophil", "anti-neutrophil", "anti glomerular",
          "anti-glomerular", "anti saccharomyces", "anti-saccharomyces",
          "anti cyclic", "anti-cyclic", "anti histone", "anti-histone", "anti rnp",
          "anti-rnp", "anti smith", "anti-smith", "anti ssa", "anti-ssa",
          "anti ssb", "anti-ssb", "anti scl", "anti-scl", "anti jo", "anti-jo",
          "anti ku", "anti-ku", "anti mi", "anti-mi", "anti ri", "anti-ri",
          "anti mag", "anti-mag", "pla2 receptor", "pla2",
          "islet cell", "gad-65", "ia2", "soluble liver antigen"]):
        return "Autoimmune"
    if h(["hiv*", "hbsag", "hbc", "hbe", "hbs", "hbv", "hcv", "hav", "hev",
          "hdv", "ebv", "cmv", "hsv", "htlv", "dengue", "chikungunya", "widal",
          "typhoid", "typhi", "vdrl", "syphilis", "tpha", "leptospira", "brucella",
          "toxoplasma", "rubella", "measles", "mumps", "varicella", "parvovirus",
          "mycoplasma", "chlamydia*", "helicobacter", "h pylori", "borrelia",
          "lyme", "malaria*", "filaria*", "echinococcus", "hydatid",
          "cysticercosis", "aspergill*", "cryptococc*", "candida", "influenza",
          "encephalitis", "scrub typhus", "rickettsia", "fever", "infection",
          "crp", "c reactive", "aso", "antistreptolysin", "procalcitonin",
          "interferon", "tb gold", "igra", "amoebic", "antibody", "antibodies",
          "ig g", "ig a", "ig m", "ig e", "ig d", "igg", "iga", "igm", "ige",
          "complement", "c3", "c4", "cold agglutinin", "cryoglobulin",
          "immunofixation", "immunoglobulin", "weil felix", "paul bunnel",
          "salmonella", "sars", "corona", "h bc", "h be", "h bs", "anti h b",
          "d nase", "anti d nase", "igg4", "microfilaria*"]):
        return "Serology"
    if h(["hba1c", "glycosylated"]):
        return "Biochemistry"
    if h(["cbc", "haemoglobin", "hemoglobin", "platelet", "esr", "reticulocyte",
          "pcv", "mcv", "mch", "wbc", "differential", "absolute", "coagul*",
          "anticoag*", "prothrombin", "aptt", "thrombin", "fibrinogen", "d-dimer",
          "factor", "willebrand", "protein c", "protein s", "antithrombin",
          "bleeding", "clot", "blood group", "rh antibody", "coombs", "combs",
          "g6pd*", "sickling", "thalassemia", "electrophoresis hb", "haemogram",
          "hemogram", "eosinophil*", "basophil*", "lymphocyte*", "monocyte*",
          "neutrophil*", "immature platelet", "hb electrophoresis", "hb variant",
          "peripheral smear", "fragility", "sucrose lysis", "hemosiderin",
          "cell count", "cellcount", "crystals", "le cell", "fdp", "vw ",
          "vonwillbrand", "cd4", "cd8", "cd19", "cd20", "cd 20", "rvvt",
          "viper venom"]):
        return "Haematology"
    if h(["glucose", "urea", "creatinine", "cholesterol", "lipid", "triglyceride",
          "hdl", "ldl", "vldl", "bilirubin", "albumin", "protein", "enzyme",
          "alt", "ast", "sgpt", "sgot", "alkaline phosphatase", "ggt",
          "gamma gt", "amylase", "lipase", "ldh", "cpk", "ck*", "ck-mb", "uric",
          "lactate", "ammonia", "hba1c", "fructosamine", "iron", "ferritin",
          "tibc", "transferrin", "bile acid*", "amino acid*", "aminogram",
          "porphyrin", "porphobilinogen", "oxalate", "citrate", "stone",
          "electrolyte*", "sodium", "potassium", "chloride", "bicarbonate",
          "calcium", "phosphorus", "magnesium", "lithium", "osmolality",
          "globulin", "ag ratio", "creatine kinase", "troponin", "homocystein*",
          "acid phosphatase", "ada", "aldolase", "antitripsin", "antitrypsin",
          "amyloid", "apolipoprotein*", "bun", "bnp", "ntpro", "ceruloplasmin",
          "cholinesterase", "chylomicron", "cystatin", "gfr", "gtt", "ketone",
          "liver function", "methyl malonic", "myoglobin", "ornithine", "pyruvate",
          "p1np", "crosslaps", "lipoprotein", "alpha 1", "bile acids",
          "toxic element*", "lead", "mercury", "arsenic", "aluminium", "chromium",
          "copper", "zinc", "selenium", "nickel", "alcohol", "biotinidase",
          "c1 esterase", "amino leveulinic", "amino levulinic", "haptoglobin",
          "phenyl alanine"]):
        return "Biochemistry"
    if h(["urine", "urinary", "bence jones", "microalbumin", "chyluria",
          "urobilinogen"]):
        return "Urine"
    return "Special test"


# Protect standard mixed-case medical tokens before spacing CamelCase PDF joins.
PROTECTED_TOKENS = [
    "HbA1C", "HbA1c", "HBsAg", "HBeAg", "IgG4", "IgG", "IgM", "IgA", "IgE",
    "IgD", "HBc", "HBe", "HBs", "dsDNA", "DNase", "eGFR", "iPTH", "NTpro",
    "PAPPa", "BhCG", "tTG", "uE3", "Lgi1", "CoV", "p24", "p53",
]

NAME_FIXES = [
    (r"Allergy\s*pane\s*l\b", "Allergy panel"),
    (r"Agglutination\s*T\s*est\b", "Agglutination Test"),
    (r"Scrub\s*Typhus\s*I\s*gM\b", "Scrub Typhus IgM"),
    (r"\bthyrogobulin\b", "Thyroglobulin"),
    (r"\banibody\b", "antibody"),
    (r"\bsurviellance\b", "surveillance"),
    (r"\bh\s*pylri\b", "H pylori"),
    (r"\btrachamatis\b", "trachomatis"),
    (r"\bleveulinic\b", "levulinic"),
    (r"\bantitripsin\b", "antitrypsin"),
    (r"\bvonwillbrand\b", "von Willebrand"),
    (r"\bindirect\s*combs\b", "Indirect Coombs"),
    (r"\bcholestrol\b", "Cholesterol"),
    (r"\bendomycial\b", "Endomysial"),
    (r"\balkaptanuria\b", "Alkaptonuria"),
    (r"\bcystoplasmic\b", "Cytoplasmic"),
    (r"\bricketssia\b", "Rickettsia"),
    (r"\bmutatant\b", "Mutant"),
    (r"\banti\s+depressants\b", "Antidepressants"),
    (r"\banti\s+coagulation\b", "Anticoagulation"),
    (r"\bcellcount\b", "Cell Count"),
    (r"\bg6pdlevel\b", "G6PD Level"),
    (r"\bhivp24antigen\b", "HIV P24 Antigen"),
    (r"\bgramstaining\b", "Gram staining"),
    (r"\bfree\s*b\s*hcg\b", "Free beta hCG"),
    (r"\bCMVandHSV", "CMV and HSV"),
    (r"\bTIBCand%", "TIBC and % "),
    (r"\b2HRS75Gm", "2 Hrs 75 gm "),
    (r"\b3HRS100gm", "3 Hrs 100 gm "),
    (r"(\d+)\s*(hrs|hr|gm)\b", r"\1 \2"),
    (r"\b2ndTRIMESTER\b", "2nd Trimester"),
    (r"\bhighsensitive\b", "high sensitive"),
    (r"\bRBCINDICES\b", "RBC Indices"),
    (r"\bRNAPCR\b", "RNA PCR"),
    (r"\bDNAPCR\b", "DNA PCR"),
    (r"\bHSVDNA\b", "HSV DNA"),
    (r"\bProviralDNA\b", "Proviral DNA"),
    (r"\bQualitativePCR\b", "Qualitative PCR"),
    (r"\bTroponinT\b", "Troponin T"),
    (r"\bTyphiDot\b", "Typhi Dot"),
    (r"\bVitaminB", "Vitamin B"),
    (r"\bForHIV", "For HIV"),
    (r"\bBlood\s+Group\s*&\s*RH\s+BIOPSY$", "Blood Group & RH"),
]


def clean_name(s):
    s = s.replace("\ufffd", " ").replace("\u2013", "-").replace("\u2014", "-")
    for pat, repl in NAME_FIXES:
        s = re.sub(pat, repl, s, flags=re.I)

    # Temporarily mask protected mixed-case symbols so camelCase splitting spares them.
    placeholders = {}
    for idx, tok in enumerate(PROTECTED_TOKENS):
        if tok in s:
            key = f"\x00{idx}\x00"
            placeholders[key] = tok
            s = s.replace(tok, key)

    s = re.sub(r"([a-z])([A-Z])", r"\1 \2", s)
    s = re.sub(r"([A-Z]{2,})([A-Z][a-z]{2,})", r"\1 \2", s)
    s = re.sub(r"(\d)([A-Z][a-z])", r"\1 \2", s)
    s = re.sub(r"([A-Za-z])(24\s*hrs?|24\s*H\b)", r"\1 \2", s, flags=re.I)
    s = re.sub(r"(24\s*hrs?)(Urine)\b", r"\1 \2", s, flags=re.I)

    for key, tok in placeholders.items():
        s = s.replace(key, tok)

    # Ensure spaces around known glued tokens without touching acronyms like (F)/(PP)/(PCR).
    s = re.sub(r"([A-Za-z])(Ig[GMAED]\b)", r"\1 \2", s)
    s = re.sub(r"\b(Ig[GMAED])([A-Z][a-z])", r"\1 \2", s)
    s = re.sub(r",\s*", ", ", s)
    s = re.sub(r"\s*&\s*", " & ", s)
    s = re.sub(r"([a-z]{2,}|[A-Z]{2,})(\([^)]{3,}\))", r"\1 \2", s)
    s = re.sub(r"(\))([A-Za-z])", r"\1 \2", s)
    s = re.sub(r"\s*-\s*(?=[A-Za-z0-9])", "-", s)
    s = re.sub(r"\s+", " ", s).strip(" -,.")
    s = s[:1].upper() + s[1:]
    return s


def clean_duration(s):
    s = re.sub(r"\s+", " ", (s or "")).strip(" .")
    if not s:
        return ""
    s = re.sub(r"(?<=[a-z])(?=\d)", " ", s, flags=re.I)
    s = re.sub(r"(?<=\d)(?=[a-z])", " ", s, flags=re.I)
    s = re.sub(r"(\d)\s*(st|nd|rd|th)", r"\1\2", s, flags=re.I)
    s = re.sub(r"(?<=\d)(st|nd|rd|th)(?=day)", r"\1 ", s, flags=re.I)
    s = re.sub(r"same\s*day", "same day", s, flags=re.I)
    s = re.sub(r"(\d)\.00", r"\1", s)
    low = s.lower()
    if re.fullmatch(r"dai?ly", low):
        return "Same day"
    if re.match(r"^evening \d", low):
        s = "Same day " + s
        low = s.lower()
    if re.match(r"^day\b", low):
        s = "Next " + s
        low = s.lower()
    if low.startswith("same day evening 6") and not re.search(r"\d\s*(am|pm)$", low):
        s += " pm"
    s = re.sub(r"(\d)\s*(am|pm)\b", lambda m: f"{m.group(1)} {m.group(2).lower()}", s, flags=re.I)
    s = re.sub(r"(\d)\.(\d{2})\s*(am|pm)", lambda m: f"{m.group(1)}.{m.group(2)} {m.group(3).lower()}", s, flags=re.I)
    s = re.sub(r"\b(\d+)\s*hrs?\b", lambda m: f"{m.group(1)} hours", s, flags=re.I)
    s = re.sub(r"\b1 hours\b", "1 hour", s, flags=re.I)
    s = re.sub(r"\b(\d+)\s*days\b", lambda m: f"{m.group(1)} day" if m.group(1) == "1" else f"{m.group(1)} days", s, flags=re.I)
    s = re.sub(r"\b(\d+)\s*weeks?\b", lambda m: f"{m.group(1)} week" if m.group(1) == "1" else f"{m.group(1)} weeks", s, flags=re.I)
    s = re.sub(r"\b7 day\b", "7 days", s, flags=re.I)
    s = re.sub(r"^same day evening", "Same day", s, flags=re.I)
    s = s.lower()
    s = s[:1].upper() + s[1:]
    s = re.sub(r"\b(mon|tue|wed|thu|fri|sat|sun)\b", lambda m: m.group(1).capitalize(), s, flags=re.I)
    return s


# Targeted fixes for multi-column PDF wrap bleeds that cannot be inferred locally.
ROW_OVERRIDES = {
    15: {"method": "Ziehl-Neelsen Stain", "sample": "Other than respiratory specimen", "volume": "-"},
    16: {"method": "Ziehl-Neelsen Stain", "sample": "Respiratory specimen", "volume": "3ml"},
    19: {"method": "Coagulation", "sample": "3.2% Citrate Plasma"},
    21: {"method": "Biochemical", "sample": "Serum / Body Fluids"},
    22: {"method": "LJ Medium / Manual / Conventional", "sample": "Whatever applicable"},
    23: {"method": "Automated (MGIT)", "sample": "Whatever applicable"},
    49: {"method": "Column Chromatography", "sample": "24 hrs / Random Urine"},
    51: {"sample": ""},
    56: {"method": "Enzymatic IFCC", "sample": "Body Fluid (ALL or Pleural fluid)"},
    62: {"volume": "1ml", "schedule": "Tue, Thu & Sat (Cut off 1 pm)", "report": "Next day 6 pm"},
    63: {"volume": "1ml", "schedule": "Tue, Thu & Sat (Cut off 1 pm)", "report": "Next day 6 pm"},
    132: {"method": "Enzymatic", "sample": "Serum & Heparin Plasma"},
    133: {"method": "Real-Time PCR", "sample": "EDTA Whole Blood / Plasma / Urine"},
    142: {"method": "LJ Medium", "sample": "Sputum / Fluids / Urine / Tissue / Body Fluids"},
    143: {"sample": "Whole blood", "volume": "Adult: 5-20ml, Paediatric: 1-5ml"},
    144: {"sample": "Whole blood", "volume": "Adult: 5ml"},
    148: {"schedule": ""},
    165: {"method": "Flowcytometry", "sample": "EDTA Whole Blood & Heparin"},
    209: {"method": "Biochemical / Calculation", "sample": "24 hrs Urine & Serum"},
    217: {"method": "Automated", "sample": "Sputum / Fluids / Urine / Tissue / Body Fluids"},
    223: {"method": "Papanicolaou", "sample": "Whatever applicable"},
    256: {"method": "Westergren / Automated", "sample": "Citrate Blood / EDTA"},
    283: {"method": "KOH Preparation", "sample": "Scrapings of skin, nail and hair", "volume": "2ml"},
    284: {"method": "Culture / Identification - Plated to Mycobiotic Agar", "sample": "Sputum, Nail, Skin, Hair"},
    304: {"method": "Christian Gram Stain", "sample": "Genital discharge / swab", "volume": "-"},
    308: {"method": "GOD-POD / Hexokinase", "sample": "Fluoride plasma / Urine"},
    309: {"method": "GOD-POD / Hexokinase", "sample": "Fluoride plasma / Urine"},
    315: {"method": "Chemiluminescence Immunoassay", "sample": "Serum / EDTA Plasma"},
    329: {"method": "PCR", "sample": "Serum & EDTA Whole Blood"},
    330: {"method": "Real-Time PCR", "sample": "Serum / EDTA Plasma"},
    331: {"method": "Fluorescence in situ Hybridization (FISH)", "sample": "Tissue Sample / Block"},
    341: {"method": "Flowcytometry", "sample": "EDTA Whole Blood", "volume": "2ml", "schedule": "Daily cut off 1 pm; Mon to Sat cut off 12 pm"},
    376: {"method": "Enzyme Immunoassay", "sample": "Blood in Special Tube", "volume": "-", "schedule": "3 days after sample received, cut off 10 am"},
    384: {"sample": "Plasma"},
    423: {"method": "ICPMS", "sample": "EDTA Whole Blood"},
    426: {"method": "PCR", "sample": "Serum & Spot Urine"},
    460: {"method": "Polymerase Chain Reaction", "sample": "EDTA Whole Blood"},
    471: {"method": "ICP-MS", "sample": "Blood / Serum / Random Urine"},
    489: {"volume": "2ml", "schedule": "1st & 3rd Fri, Cut off 6 pm"},
    493: {"method": "Liquid based cytology (LBC)", "sample": "Specimen in LBC medium"},
    501: {"method": "Automated Cell Counter", "sample": "EDTA Whole Blood"},
    513: {"method": "Automated Cell Counter / Manual", "sample": "EDTA Whole Blood"},
    521: {"volume": "2ml", "schedule": "2 days after billing"},
    539: {"volume": "2ml", "schedule": "Tue & Fri, cut off 11 am"},
    564: {"volume": "1ml", "schedule": "Mon, Wed & Fri, cut off 2 pm"},
    565: {"method": "ICP-MS", "sample": "EDTA Whole Blood / Serum / Urine"},
    579: {"method": "FTIR", "sample": "Entire Calculi (other than renal)", "volume": "-"},
    591: {"method": "Qualitative Polymerase Chain Reaction", "sample": "Sputum, Tissue, Body fluids (BAL/CSF)", "volume": "1ml (BAL/CSF), 2ml (other fluids except blood)", "schedule": "Mon to Saturday within 12 hr"},
    611: {"method": "Real-Time PCR", "sample": "EDTA Whole Blood / Amniotic, Spinal & Ocular Fluid / Tissue", "volume": "Blood: 3ml, Fluid: 1ml"},
    631: {"method": "Kinetic test with urease and glutamate dehydrogenase", "sample": "24 hrs Urine / Serum"},
    636: {"method": "Chemical Analysis", "sample": "Entire Renal Calculi"},
    651: {"method": "Real-Time PCR", "sample": "EDTA Whole Blood"},
    671: {"schedule": "Daily, cut off 5 pm"},
}


METHOD_FIXES = [
    (r"ColumnChromatography", "Column Chromatography"),
    (r"ZiehlNeelsenStain|ZiehlNeelsen Stain", "Ziehl-Neelsen Stain"),
    (r"Polymerase Chainreaction", "Polymerase Chain Reaction"),
    (r"Real-?TimePCR", "Real-Time PCR"),
    (r"Quantitaive", "Quantitative"),
    (r"QuantitativeChemiluminescent\s*Immuno\s*assay", "Quantitative Chemiluminescent Immunoassay"),
    (r"QuantitativeChemiluminescent", "Quantitative Chemiluminescent"),
    (r"QuantitativeElectrochemiluminescent", "Quantitative Electrochemiluminescent"),
    (r"Enzyme-Linked FluorescentAssay", "Enzyme-Linked Fluorescent Assay"),
    (r"ImmunoturbidimetricAssay", "Immunoturbidimetric Assay"),
    (r"FluorescentAssay", "Fluorescent Assay"),
    (r"Immuno\s*assay", "Immunoassay"),
    (r"CELLCOUNTER", "Cell Counter"),
    (r"Kinetictestwithureaseand\s*glutamatedehydrogenase", "Kinetic test with urease and glutamate dehydrogenase"),
    (r"Enzymaticcolorimetric", "Enzymatic colorimetric"),
    (r"Manual/Columnagglutination", "Manual / Column Agglutination"),
    (r"Tube/Column AgglutinationMethod", "Tube / Column Agglutination Method"),
    (r"End PointMethod", "End Point Method"),
    (r"Microscopy/ManualMethod", "Microscopy / Manual Method"),
    (r"Brilliant CresolBlue", "Brilliant Cresol Blue"),
    (r"AlkaliDenaturation", "Alkali Denaturation"),
    (r"UVKINETIC/MODIFIEDIFCC|UVKinetic/Modified IFCC", "UV Kinetic / Modified IFCC"),
    (r"Referindividualtest", "Refer individual test"),
    (r"Sodium Metabisulfite", "Sodium Metabisulfite"),
    (r"QualitativeImmunochromatography", "Qualitative Immunochromatography"),
]


def clean_method_and_sample(method, sample):
    m = re.sub(r"\s+", " ", (method or "")).strip()
    s = re.sub(r"\s+", " ", (sample or "")).strip()

    # Pull trailing/leading EDTA out of method into sample when it clearly describes the blood sample.
    if re.search(r"\bEDTA\b", m) and re.search(r"whole\s*blood", s, re.I):
        m = re.sub(r"\bEDTA\b", "", m).strip(" /,-")
        if not re.search(r"\bEDTA\b", s, re.I):
            s = f"EDTA {s}"

    for pat, repl in METHOD_FIXES:
        m = re.sub(pat, repl, m, flags=re.I)

    m = re.sub(r"\s+", " ", m).strip(" /")
    if m.isupper() and len(m) > 10:
        m = m.title()

    s = re.sub(r"([a-z])([A-Z])", r"\1 \2", s)
    s = re.sub(r"\b24\s*hrs?\s*Urine\b", "24 hrs Urine", s, flags=re.I)
    s = re.sub(r"\bRandomUrine\b", "Random Urine", s, flags=re.I)
    s = re.sub(r"\bSpotUrine\b", "Spot Urine", s, flags=re.I)
    s = re.sub(r"\bVaginalswab\b", "Vaginal swab", s, flags=re.I)
    s = re.sub(r"\bSynovialfluid\b", "Synovial fluid", s, flags=re.I)
    s = re.sub(r"\bHeparinPlasma\b", "Heparin Plasma", s, flags=re.I)
    s = re.sub(r"\bEDTAPlasma\b", "EDTA Plasma", s, flags=re.I)
    s = re.sub(r"\bBodyFluids\b", "Body Fluids", s, flags=re.I)
    s = re.sub(r"\s*&\s*", " & ", s)
    s = re.sub(r"\s+", " ", s).strip(" .")
    return m, s


DAY_PREFIX_RE = re.compile(
    r"^(?:(?:mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun|daily|monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?:\s*[,&/-]\s*|\s+))+",
    re.I,
)
DAY_SUFFIX_RE = re.compile(
    r"\s+\b(daily|mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun|monday|tuesday|wednesday|thursday|friday|saturday|saturdays|sunday|1st|2nd|3rd)\b.*$",
    re.I,
)


def split_volume_and_schedule(volume, schedule, report):
    v = re.sub(r"\s+", " ", (volume or "")).strip()
    sc = re.sub(r"\s+", " ", (schedule or "")).replace("\ufffd", " ").strip(" ,")
    rp = re.sub(r"\s+", " ", (report or "")).strip(" .")

    # Fix OCR 'l0ml' -> '10ml' and '10GMS' -> '10g'
    v = re.sub(r"\bl0\s*ml\b", "10ml", v, flags=re.I)
    v = re.sub(r"(\d+)\s*GMS?\b", r"\1g", v, flags=re.I)
    v = re.sub(r"(\d+)\s+(ml|g)\b", r"\1\2", v, flags=re.I)

    # Pull leading "Next " out of schedule when it belongs to "day ..." in report.
    if re.match(r"^day\b", rp, re.I) and re.search(r"\bNext$", sc, re.I):
        sc = re.sub(r"\bNext$", "", sc, flags=re.I).strip(" ,")
        rp = "Next " + rp
    elif re.match(r"^day\b", rp, re.I) and re.match(r"^Next\s+(.+)$", sc, re.I):
        sc = re.sub(r"^Next\s+", "", sc, flags=re.I).strip(" ,")
        rp = "Next " + rp

    # Recover day names that bled into the left side of volume.
    m_pre = DAY_PREFIX_RE.match(v)
    if m_pre and v[m_pre.end():].strip():
        prefix = m_pre.group(0).strip(" ,")
        v = v[m_pre.end():].strip()
        if prefix.lower() == "daily" and sc and not sc.lower().startswith("daily"):
            sc = f"Daily, {sc}"
        elif sc.startswith(","):
            sc = f"{prefix}{sc}"
        elif sc and not re.match(r"^(and|&|to)\b", sc, re.I):
            sc = f"{prefix}, {sc}"
        elif sc:
            sc = f"{prefix} {sc}"
        else:
            sc = prefix

    # Recover day/cutoff tails that bled from schedule into the right side of volume.
    m_suf = DAY_SUFFIX_RE.search(v)
    if m_suf:
        tail = m_suf.group(0).strip()
        v = v[:m_suf.start()].strip()
        if re.match(r"^saturdays?\b", tail, re.I) and sc.lower().startswith("monday to"):
            sc = re.sub(r"^monday to\b", "Monday to Saturday", sc, flags=re.I)
            extra = re.sub(r"^saturdays?\s*", "", tail, flags=re.I).strip()
            if extra and extra.lower() == "time":
                extra = ""
            if extra and extra.lower() not in sc.lower():
                sc = f"{sc} {extra}"
        elif sc:
            sc = f"{tail} {sc}".strip()
        else:
            sc = tail

    # Clean schedule capitalization and cutoff punctuation.
    sc = re.sub(r"\s*,\s*", ", ", sc)
    sc = re.sub(r",\s*&", " &", sc)
    sc = re.sub(r"cut\s*off\s*(?:time)?\s*", "cut off ", sc, flags=re.I)
    sc = re.sub(r"cut\s*time\s*", "cut off ", sc, flags=re.I)
    sc = re.sub(r"cut off(\d)", r"cut off \1", sc, flags=re.I)
    sc = re.sub(r"(\d)\s*:\s*(\d{2})(?::00)?\s*(am|pm)", r"\1.\2 \3", sc, flags=re.I)
    sc = re.sub(r"(\d)\.00\s*(am|pm)\b", r"\1 \2", sc, flags=re.I)
    sc = re.sub(r"(\d)\.(\d{2})\.00\s*(am|pm)\b", r"\1.\2 \3", sc, flags=re.I)
    sc = re.sub(r"(\d)\s*(am|pm)\b", lambda m: f"{m.group(1)} {m.group(2).lower()}", sc, flags=re.I)
    sc = re.sub(r"\s+time$", "", sc, flags=re.I)
    sc = re.sub(r"\bDAILY\b", "Daily", sc)
    sc = re.sub(r"\btues\b", "Tue", sc, flags=re.I)
    sc = re.sub(r"\bthur\b", "Thu", sc, flags=re.I)
    sc = re.sub(r"\b(mon|tue|wed|thu|fri|sat|sun)\b", lambda m: m.group(1).capitalize(), sc, flags=re.I)
    sc = re.sub(r"\s+", " ", sc).strip(" ,")
    if sc:
        sc = sc[:1].upper() + sc[1:]

    return v, sc, rp


for r in rows:
    ov = ROW_OVERRIDES.get(r["sno"], {})
    r["name"] = clean_name(r["name"])
    r["cat"] = classify(r["name"])
    method = ov.get("method", r["method"])
    sample = ov.get("sample", r["sample"])
    volume = ov.get("volume", r["volume"])
    schedule = ov.get("schedule", r["schedule"])
    report = ov.get("report", r["report"])

    volume, schedule, report = split_volume_and_schedule(volume, schedule, report)
    if "schedule" in ov:
        schedule = ov["schedule"]
    if "volume" in ov:
        volume = ov["volume"]
    if "report" in ov:
        report = ov["report"]

    method, sample = clean_method_and_sample(method, sample)
    if "method" in ov:
        method = ov["method"]
    if "sample" in ov:
        sample = ov["sample"]

    r["duration"] = clean_duration(report)
    r["method"] = method
    r["sample"] = sample
    r["volume"] = volume
    r["schedule"] = schedule

by_name = defaultdict(list)
for r in rows:
    by_name[r["name"].lower()].append(r)
for name, group in by_name.items():
    if len(group) < 2:
        continue
    for r in group:
        suffix = r["sample"] if len({g["sample"] for g in group}) > 1 else r["method"]
        suffix = suffix.strip()
        if suffix and suffix.lower() not in r["name"].lower():
            r["name"] = f'{r["name"]} ({suffix})'

out = []
for r in rows:
    out.append({
        "id": f'out-{r["sno"]}',
        "name": r["name"],
        "cat": r["cat"],
        "price": r["mrp"],
        "plan": "outsource",
        "duration": r["duration"],
        "sample": r["sample"],
        "method": r["method"],
        "volume": r["volume"],
        "schedule": r["schedule"],
    })

lines = [json.dumps(x, ensure_ascii=False, separators=(",", ":")) for x in out]
body = ",\n".join(lines)

OUT.write_text(
    "/* Generated by scripts/build-outsource.py from data/pricelist-2023.json.\n"
    "   Do not edit by hand; change the parser and rerun it instead. */\n"
    "window.OUTSOURCE_DATA = {\n"
    '  "source": "PRICELIST - REVISED 2023.pdf, Amendment 03 (27.01.2023) - MRP column",\n'
    '  "tests": [\n' + body + "\n  ]\n};\n",
    encoding="utf-8",
)

print("wrote", OUT.name, "-", len(out), "tests")
print("unique names", len({x["name"].lower() for x in out}))
for c in CAT_ORDER:
    group = [x for x in out if x["cat"] == c]
    print(f"  {c:16} {len(group):3}")
print("missing duration", sum(1 for x in out if not x["duration"]))
print("durations", Counter(x["duration"] for x in out).most_common(12))
