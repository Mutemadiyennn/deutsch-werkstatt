"""D-2b (PM ek ölçümü): öğrencinin KENDİ bilgisini isteyen adımlar. Yürünen planın üretim adımları + gün içeriğindeki prova düğümleri,
okuma-yazma görevi, ses "cevapla" maddeleri; serbest konuşma (policy'de kapalı, yürüyüşte yok) ayrı sütunda.
  kişisel = beklenen cevapta profil yuvası ({ulke} {sehir} {yas} {diller} {meslek} {hobi} {aile} {name}, "(adın)") ya da
            birinci tekil kendini tanıtma kalıbı (yuvasız; ör. "Ich heiße", "Ich komme aus", "Ich wohne in", "Mein Hobby").
  Birikimli sayaç: (bilgi, biçim) çifti; biçim = yuva/özel ad silinmiş, küçük harfli beklenen cümle.
  python3 kisisel.py /tmp/d2b/a31 ... [--json]"""
import json, os, re, sys, collections
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "..", "tests", "e2e"))
from common import content_file
YUVA = re.compile(r"\{(ulke|sehir|yas|diller|meslek|hobi|aile|name)\}|\((adın)\)")
KALIP = [("ad", r"\bich heiße\b|\bmein name ist\b|\bhier ist \{name\}"), ("ulke", r"\bich komme aus\b"), ("sehir", r"\bich wohne in\b"),
         ("yas", r"\bjahre alt\b"), ("meslek", r"\bich bin von beruf\b|\bich arbeite als\b"), ("diller", r"\bich spreche\b"),
         ("hobi", r"\bmein hobby\b|\bmeine hobbys\b|\bin der freizeit\b"), ("aile", r"\bich bin (verheiratet|ledig|geschieden)\b|\bich habe (ein kind|kinder|zwei kinder)\b")]
URETIM = {"order", "gap", "tr_de", "dikte", "soyle", "ders_madde"}
def bilgi(metinler):
    """metinlerde (beklenen cevaplar) geçen kişisel bilgi türleri: {tür: 'yuva'|'kalip'}"""
    out = {}
    for m in metinler:
        if not isinstance(m, str): continue
        for x in YUVA.finditer(m):
            k = x.group(1) or "ad"; out[{"name": "ad", "adın": "ad"}.get(k, k)] = "yuva"
        for k, r in KALIP:
            if re.search(r, m.lower()) and k not in out: out[k] = "kalip"
    return out
def bicim(m): return re.sub(r"\s+", " ", YUVA.sub("_", m or "").lower()).strip(" .!?")
def gun(d):
    o = json.load(open(os.path.join(d, "ozet.json"))); g = o["gun"]
    G = content_file(f"m1/gun-{g:02d}.json"); plan = o["akis_kayit"]["plan"]
    sinav = {x.get("id"): x for x in (G.get("gun_sinavi") or {}).get("maddeler", G.get("gun_sinavi") or []) if isinstance(x, dict)} if G.get("gun_sinavi") else {}
    kayitlar = []  # (kaynak, bağlam, karakter, metinler)
    for du in plan["duraklar"]:
        for a in du["adimlar"]:
            if a["tur"] not in URETIM: continue
            m = [a.get("cumle")] if a.get("cumle") else []
            if a["tur"] == "ders_madde":
                it = sinav.get((a.get("ders") or {}).get("oge")) or {}
                m = (it.get("accepted") or []) + [it.get("ornek_de", "")]
            h = next((x for x in G.get("halkalar", []) if x["id"] == du["id"]), None)
            kayitlar.append(("akis", (h or {}).get("title_tr") or du["id"], "", m))
    P = G.get("prova") or {}
    for n in P.get("dugumler", []):
        uy = [s for s in n.get("secenekler", []) if s.get("uygun")]
        if not uy: continue
        m = [x for s in uy for x in ([s.get("de")] + (s.get("accepted") or []))]
        kayitlar.append(("prova", P.get("title_tr", ""), str(P.get("karsi", "")), m))
    Y = (G.get("okuma_yazma") or {}).get("yazma") or {}
    if Y: kayitlar.append(("yazma", (G.get("okuma_yazma") or {}).get("title_tr", ""), "", [Y.get("ornek_de", ""), Y.get("gorev_tr", "") if "adın" in Y.get("gorev_tr", "") else ""]))
    for med in ([G["video"]] if G.get("video") else []) + G.get("sesler", []):
        for b in med.get("bolumler", []):
            c = b.get("cevapla")
            if c: kayitlar.append(("cevapla", med.get("title_tr", ""), "", (c.get("accepted") or [])))
    serbest = [(k.get("id"), bilgi([k.get("ornek_de", "")] + [y for h in k.get("hedefler", []) for y in ([h.get("yuva")] and [f"{{{h['yuva']}}}"] if h.get("yuva") else [])])) for k in G.get("serbest_konus", []) or []]
    return g, kayitlar, serbest, G
if __name__ == "__main__":
    dirs = [a for a in sys.argv[1:] if not a.startswith("--")]
    say = collections.Counter(); tur_say = collections.Counter(); baglamlar = collections.defaultdict(list); P1 = []
    print("| gün | üretim adımı | kişisel (yuvalı / yuvasız) | % | bilgiler (birikimli kez) | kendi hayatı dışı durum | serbest konuşma (kapalı) kişisel |")
    print("|---|---|---|---|---|---|---|")
    for d in sorted(dirs, key=lambda x: int(re.sub(r"\D", "", os.path.basename(x)) or 0)):
        g, K, serbest, G = gun(d)
        if g == 64 or g < 31: say.clear(); tur_say.clear(); baglamlar.clear()  # Ü2 ayrı sayaç
        top = len(K); kis = []; disi = set()
        for kay, bag, kar, m in K:
            b = bilgi(m)
            if b:
                kis.append((kay, bag, b, m))
                for t, cins in b.items():
                    form = bicim(next((x for x in m if x), ""))
                    say[(t, form)] += 1; tur_say[t] += 1; baglamlar[t].append((g, kay, bag))
                    if say[(t, form)] == 3: P1.append(f"{g}. gün: '{t}' aynı biçimde 3. kez ({kay}: {form[:60]})")
            else: disi.add(f"{kay}:{bag}")
        yuv = sum(1 for k in kis if "yuva" in k[2].values()); yz = len(kis) - yuv
        oran = round(100 * len(kis) / top) if top else 0
        if oran > 25: P1.append(f"{g}. gün: üretim adımlarının %{oran}'i kişisel bilgiye dayanıyor")
        bl = sorted({t for k in kis for t in k[2]})
        print(f"| {g} | {top} | {len(kis)} ({yuv} / {yz}) | {oran} | {', '.join(f'{t} ({tur_say[t]})' for t in bl) or '—'} | {len(disi)} | {', '.join(f'{i}: {sorted(b)}' for i, b in serbest if b) or '—'} |")
        if "--json" in sys.argv:
            for kay, bag, b, m in kis: print(f"    - {kay} · {bag[:50]} · {b} · {next((x for x in m if x), '')[:80]}")
    print("\nP1 adayları:", P1 or "yok")
    print("bilgi başına bağlamlar:", {t: [(g, k, b[:30]) for g, k, b in v] for t, v in baglamlar.items()})
