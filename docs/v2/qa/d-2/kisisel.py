"""D-2a ek ölçü (PM, D-2a görevi içinde): öğrencinin kendi bilgisini isteyen adımlar.
Tanım: öğrencinin ÜRETTİĞİ adımın beklenen cevabında profil yuvası varsa ({name}, {meslek}, {yas}, {diller}, {sehir}, {ulke}, {hobi},
"(adın)" türü). Senaryonun verdiği bilgi ("Mein Vater ist krank") istenen kişisel bilgi sayılmaz.
Üretim adımı: akış üretimi (gap, order, tr_de, soyle, dikte değil), tekrar üretimi, prova turu, medya "cevapla", okuma yazma, ders üretim maddesi.
Prova: yürünen her tur, karşı tarafın cümlesine en çok benzeyen düğüme bağlanır; düğümün uygun seçeneklerinden biri yuvalıysa kişisel.
  python3 docs/v2/qa/d-2/kisisel.py /tmp/d2a 08 09 …   → /tmp/d2a/kisisel.json + metin"""
import json, os, re, sys, glob, collections
K = sys.argv[1]; gunler = sys.argv[2:]
KOK = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
YUVA = {"ad": r"\{name\}|\(adın\)|\(ad\)", "meslek": r"\{meslek\}|\(mesleğin\)", "yaş": r"\{yas\}|\(yaşın\)", "diller": r"\{diller\}|\(dillerin\)",
        "şehir": r"\{sehir\}|\(şehrin\)", "ülke": r"\{ulke\}|\(ülken\)", "hobi": r"\{hobi\}|\(hobin\)", "aile": r"\{aile\}|\(ailen\)"}
URETIM_PLAN = {"gap", "order", "tr_de", "soyle", "ders_madde", "serbest_konus", "transform"}
def tur_kategori(s):
    return [k for k, p in YUVA.items() if re.search(p, s or "")]
def toks(s): return set(re.sub(r"[^\wäöüß ]", " ", (s or "").lower()).split())
def norm(s): return re.sub(r"\s+", " ", re.sub(r"[.,!?]", "", (s or "").lower())).strip()
birikim = collections.defaultdict(list)   # kategori → [(gün, bağlam, biçim, cümle)]
bicim_say = collections.Counter()         # (kategori, biçim, cümle) → kaç kez
sonuc = []
for g in gunler:
    d = os.path.join(K, "g" + g)
    try: k = json.load(open(os.path.join(d, "kayit.json"))); o = json.load(open(os.path.join(d, "ozet.json")))
    except Exception: continue
    G = json.load(open(os.path.join(KOK, f"content/v2/m1/gun-{int(g[:2]):02d}.json")))
    plan = {a["id"]: (a, du) for du in ((o.get("akis_kayit") or {}).get("plan") or {}).get("duraklar", []) for a in du["adimlar"]}
    P = G.get("prova") or {}
    uretim, kisisel, durumlar_dis, durumlar_kis = 0, [], set(), set()
    for r in k:
        beklenen, baglam, bicim = None, r.get("durak"), r.get("govde")
        a = plan.get(r.get("adim") or "", (None, None))[0]
        if r.get("yer") == "akis" and a and a.get("tur") in URETIM_PLAN:
            beklenen = " ".join([a.get("cumle") or ""] + (a.get("satirlar") or [] if a.get("tur") == "serbest_konus" else []))
            bicim = a["tur"]
            if a.get("tur") == "serbest_konus": beklenen += " " + json.dumps(a, ensure_ascii=False)
        elif r.get("plan_tur") == "tekrar" and r.get("tur") == "uretim":
            beklenen = r.get("yazilan") or " ".join(r.get("gerekli") or []); bicim = "tekrar"
        elif r.get("govde") == "prova-konusma":
            st = toks((r.get("karsi") or "").split("\n")[-1] if "\n" in (r.get("karsi") or "") else r.get("karsi"))
            dug = max(P.get("dugumler", []), key=lambda x: len(st & toks(x["de"])), default=None)
            if dug:
                beklenen = " ¦ ".join(s["de"] + " " + " ".join(s.get("accepted") or []) for s in dug.get("secenekler", []) if s.get("uygun"))
                baglam = f"prova:{P.get('karsi') or P.get('title_tr')}"; bicim = "prova:" + dug["id"]
        elif r.get("govde") == "adim-cevapla":
            beklenen = " ".join(r.get("gerekli") or []); baglam = f"medya:{r.get('medya')}"
            for m in ([G.get("video")] if G.get("video") else []) + G.get("sesler", []):
                if m and m["id"] == r.get("medya"):
                    for b in m.get("bolumler", []):
                        if b.get("cevapla"): beklenen = " ".join(b["cevapla"].get("accepted", []))
        elif r.get("govde") == "okuma-yaz":
            beklenen = ((G.get("okuma_yazma") or {}).get("yazma") or {}).get("ornek_de") or " ".join(r.get("gerekli") or []); baglam = "okuma"
        elif r.get("tur") in ("dril",) and r.get("govde") != "drill-pick":
            beklenen = r.get("yazilan") or " ".join(r.get("gerekli") or []); bicim = r.get("govde")
        if beklenen is None: continue
        uretim += 1
        kat = tur_kategori(beklenen)
        if kat:
            cumle = norm(re.split(r" ¦ ", beklenen)[0])[:90]
            for c in kat:
                bicim_say[(c, bicim.split(":")[0], cumle)] += 1
                birikim[c].append((g, baglam, bicim, cumle))
            kisisel.append({"n": r["n"], "kat": kat, "baglam": baglam, "bicim": bicim, "cumle": cumle, "kez": [bicim_say[(c, bicim.split(':')[0], cumle)] for c in kat]})
            durumlar_kis.add(baglam)
        else: durumlar_dis.add(baglam)
    sonuc.append({"gun": g, "uretim": uretim, "kisisel": len(kisisel), "yuzde": round(100 * len(kisisel) / uretim, 1) if uretim else 0,
                  "kategori": dict(collections.Counter(c for x in kisisel for c in x["kat"])), "adimlar": kisisel,
                  "dis_durum": len(durumlar_dis - {None}), "dis_durumlar": sorted(x for x in durumlar_dis if x)})
uc = [(c, b, s, n) for (c, b, s), n in bicim_say.items() if n >= 3]
json.dump({"gunler": sonuc, "ucuncu_kez": uc, "birikim": birikim}, open(os.path.join(K, "kisisel.json"), "w"), ensure_ascii=False, indent=1)
for s in sonuc:
    print(f"gün {s['gun']}: üretim {s['uretim']} · kişisel {s['kisisel']} (%{s['yuzde']}) {s['kategori']} · kendi hayatı dışı durum {s['dis_durum']}")
    for x in s["adimlar"]: print(f"    [{x['n']}] {x['kat']} {x['bicim']} @ {x['baglam']}: {x['cumle'][:70]} (kez {x['kez']})")
print("birikimli:", {c: len(v) for c, v in birikim.items()})
print("aynı bilgi aynı biçimde ≥3 kez:", uc)
