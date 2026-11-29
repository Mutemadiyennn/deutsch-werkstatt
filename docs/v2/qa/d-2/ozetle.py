"""D-2b: yuru2.py çıktılarını gün tablosuna indirger.  python3 ozetle.py /tmp/d2b/k64 /tmp/d2b/k65 ...  (--json: ayrıntı)"""
import json, sys, os, collections
SORU = {"secmeli", "uretim", "bosluk", "yapboz", "eslestir", "resim", "dril", "m-soru", "m-dikte", "m-cevapla", "o-soru", "sahne"}
def satir(d):
    o = json.load(open(os.path.join(d, "ozet.json"))); K = json.load(open(os.path.join(d, "kayit.json")))
    plan = ((o.get("akis_kayit") or {}).get("plan") or {})
    plan_dk = round(sum(x.get("tahmini_dk", 0) for x in plan.get("duraklar", [])), 1)
    ekran_dk = round(sum(r["sn"] for r in K) / 60, 1)
    isk = sum(1 for r in K if r["govde"] == "akis-yer-tutucu" or any("iskelet" in n or "boş ekran" in n for n in (r.get("notlar") or [])))
    yer = sorted({n for r in K for n in (r.get("notlar") or []) if "yer tutucu" in n or "(adın)" in n or "**" in n})
    isin = [x for x in plan.get("duraklar", []) if x.get("tur") in ("isinma", "tekrar") or "isinma" in x["id"]]
    isin_n = sum(len(x["adimlar"]) for x in isin); isin_dk = round(sum(x.get("tahmini_dk", 0) for x in isin), 1)
    tekrar_tur = sum(1 for x in plan.get("duraklar", []) for a in x["adimlar"] if a.get("tur") == "tekrar")
    anah = collections.Counter()
    for r in K:
        if r["tur"] in SORU:
            k = (r["govde"], (r.get("istem") or r.get("soru") or r.get("yazilan") or r.get("cumle") or "")[:80])
            if k[1]: anah[k] += 1
    tekrar_soru = [(k, v) for k, v in anah.items() if v > 1]
    kes = o["ogretilmeden_istenen_kesin"]; sin = o["ogretilmeden_istenen_sinirda"]
    return {"gun": o["gun"], "kip": o.get("kip"), "profil": o.get("profil"), "tespit": o.get("tespit"), "bitti": o["bitti"], "ekran": o["ekran"],
            "ekran_dk": ekran_dk, "plan_dk": plan_dk, "iskelet": isk, "sayfa_hatasi": len(o["sayfa_hatasi"]), "h4xx": len(o.get("h4xx", [])),
            "yukleme": [(y["hash"], y["sn"]) for y in o["yukleme"]], "kesin": len(kes), "sinirda": len(sin), "anlama_eksik": len(o["anlama_eksik"]),
            "reddedilen": len(o["reddedilen"]), "takilan": len(o["takilan"]), "tekrar_soru": len(tekrar_soru), "yer_tutucu": yer,
            "isinma_adim": isin_n, "isinma_dk": isin_dk, "tekrar_adim": tekrar_tur, "basla": o.get("bugun_ilk_href"), "hat": o.get("bugun_ilk_hat"),
            "_kes": [(r["n"], r["govde"], r.get("kesin"), (r.get("istem") or r.get("soru") or "")[:70]) for r in kes],
            "_sin": [(r["n"], r["govde"], r.get("sinirda"), (r.get("istem") or r.get("soru") or "")[:70]) for r in sin],
            "_red": [(r["n"], r["govde"], r.get("yazilan"), (r.get("istem") or r.get("karsi") or "")[:70], (r.get("geri") or "")[:120]) for r in o["reddedilen"]],
            "_tak": o["takilan"], "_tekrar": tekrar_soru, "_4xx": o.get("h4xx", [])[:5], "_hata": o["sayfa_hatasi"][:3],
            "_dur": [(x["id"], x.get("seans"), x.get("tahmini_dk"), len(x["adimlar"])) for x in plan.get("duraklar", [])]}

if __name__ == "__main__":
    js = "--json" in sys.argv
    print("| gün | kip/profil | bitti | ekran | süre ekran/plan dk | iskelet | hata/4xx | ≥1 sn | öğretilmeden kesin/sınırda (anlama) | ret | tekrar soru | ısınma adım (tekrar) |")
    print("|---|---|---|---|---|---|---|---|---|---|---|---|")
    for d in [a for a in sys.argv[1:] if not a.startswith("--")]:
        try: s = satir(d)
        except Exception as e: print(f"| {d} | okunamadı: {e} |"); continue
        print(f"| {s['gun']} | {s['kip']}/{s['profil']}{'/tespit' if s['tespit'] else ''} | {'evet' if s['bitti'] else 'HAYIR'} | {s['ekran']} | {s['ekran_dk']} / {s['plan_dk']} | {s['iskelet']} | {s['sayfa_hatasi']}/{s['h4xx']} | {len(s['yukleme'])} | {s['kesin']}/{s['sinirda']} ({s['anlama_eksik']}) | {s['reddedilen']} | {s['tekrar_soru']} | {s['isinma_adim']} ({s['tekrar_adim']}) |")
        if js:
            for k in ("basla", "hat", "yukleme", "yer_tutucu", "_kes", "_sin", "_red", "_tak", "_tekrar", "_4xx", "_hata", "_dur"): print("   ", k, s[k])
