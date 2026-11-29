"""D-2a: /tmp/d2a/gNN[-dolu]/ozet.json + kayit.json → gün tablosu ve bulgu adayları (JSON + metin).
  python3 docs/v2/qa/d-2/ozetle.py /tmp/d2a [gün ...]"""
import json, os, sys, collections
K = sys.argv[1]
gunler = [a for a in sys.argv[2:]] or sorted(d[1:] for d in os.listdir(K) if d.startswith("g") and os.path.isdir(os.path.join(K, d)))
satirlar = []
for g in gunler:
    d = os.path.join(K, "g" + g)
    try: o = json.load(open(os.path.join(d, "ozet.json"))); k = json.load(open(os.path.join(d, "kayit.json")))
    except Exception as e: print(g, "yok", e); continue
    plan_dk = sum(z["plan_sn"] for z in o["seans"].values()) / 60
    ekran_dk = sum(z["ekran_sn"] for z in o["seans"].values()) / 60
    isinma = [r for r in k if (r.get("durak") or "").endswith(":isinma")]
    tekrar = [r for r in k if r.get("plan_tur") == "tekrar"]
    iskelet = [r for r in k if r.get("cevap") == "iskelet" or any("iskelet" in x for x in r.get("notlar") or [])]
    # aynı gün tekrar eden soru: üretim/tanıma ekranında aynı istem + aynı gövde
    imz = collections.Counter()
    for r in k:
        if r["tur"] in ("uretim", "bosluk", "yapboz", "secmeli", "dril", "resim") and (r.get("istem") or r.get("soru")):
            imz[(r["govde"], (r.get("istem") or r.get("soru") or "")[:70], tuple(r.get("gerekli") or []))] += 1
    tekrar_eden = [(x, n) for x, n in imz.items() if n > 1]
    notlu = collections.Counter(n.split(":")[0] for r in k for n in (r.get("notlar") or []))
    yuva = [(r["n"], n) for r in k for n in (r.get("notlar") or []) if n.startswith("de-parantez") or "yer tutucu" in n or "{" in n or "(adın)" in n]
    s = {
        "gun": g, "bitti": o["bitti"], "ekran": o["ekran"], "ekran_dk": round(ekran_dk), "plan_dk": round(plan_dk),
        "seans_dk": {s: round(z["ekran_sn"] / 60) for s, z in o["seans"].items()},
        "iskelet": len(iskelet), "sayfa_hatasi": len(o["sayfa_hatasi"]), "iptal_4xx": o.get("iptal_istek"),
        "yukleme": [(y["hash"], y["sn"]) for y in o["yukleme"]],
        "kesin": [(r["n"], r["govde"], r.get("kesin"), (r.get("istem") or r.get("soru") or r.get("yazilan") or "")[:60]) for r in o["ogretilmeden_istenen_kesin"]],
        "sinirda": [(r["n"], r["govde"], r.get("sinirda"), (r.get("istem") or r.get("soru") or "")[:60]) for r in o["ogretilmeden_istenen_sinirda"]],
        "reddedilen": [(r["n"], r["govde"], r.get("yazilan"), (r.get("geri") or "")[:60], r.get("goruntu")) for r in o["reddedilen"]],
        "takilan": [(t["n"], t["ne"][:80], t["hash"]) for t in o["takilan"]],
        "isinma": len(isinma), "tekrar_adim": len(tekrar), "tekrar_dogru": sum(1 for r in tekrar if r.get("cevap") == "dogru"),
        "tekrar_govde": dict(collections.Counter(r["govde"] for r in tekrar)),
        "tekrar_eden": tekrar_eden[:8], "yuva": yuva[:10], "notlar": dict(notlu),
        "uyarlanan_dikte": [r.get("uyarlandi") for r in k if r.get("uyarlandi")],
        "yol_disi": [(y["n"], y["basla"]) for y in o.get("yol_disi", [])],
        "p_dongu": sum(1 for r in k if r["tur"] == "p-tur"),
        "bilinmeyen": [(r["n"], r["govde"], (r.get("metin") or "")[:60]) for r in k if r["govde"] in ("BILINMEYEN", "?") or r.get("cevap") == "?"],
    }
    satirlar.append(s)
json.dump(satirlar, open(os.path.join(K, "tablo.json"), "w"), ensure_ascii=False, indent=1)
for s in satirlar:
    print(f"== gün {s['gun']}: bitti {s['bitti']} · ekran {s['ekran']} · {s['ekran_dk']}/{s['plan_dk']} dk {s['seans_dk']} · iskelet {s['iskelet']} · hata {s['sayfa_hatasi']} · 4xx/iptal {s['iptal_4xx']} · ısınma {s['isinma']} (tekrar {s['tekrar_adim']}, doğru {s['tekrar_dogru']}) {s['tekrar_govde']}")
    for a in ("yukleme", "kesin", "sinirda", "reddedilen", "takilan", "tekrar_eden", "yuva", "uyarlanan_dikte", "yol_disi", "bilinmeyen"):
        if s[a]: print(f"   {a}: {s[a]}")
    if s["notlar"]: print(f"   notlar: {s['notlar']}")
