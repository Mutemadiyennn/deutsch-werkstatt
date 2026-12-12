#!/usr/bin/env python3
"""ci-v2.yml'den kapı adımlarını çıkarır (kapi.sh kullanır; PM 7046691693 "Actionssız düzen").

Amaç: kapi.sh, ci-v2.yml'in koştuğunu AYNI SIRAYLA koşsun ve iki liste birbirinden kaymasın.
Tek doğruluk kaynağı ci-v2.yml'dir; bu betik yalnız okur.

Kullanım:
  kapi_adimlar.py [ci-v2.yml]                      bütün liste (aşağıdaki biçim)
  kapi_adimlar.py [ci-v2.yml] --duman <fark>       duman turunun adımları (K-21 md. 1): webkit satırlarının alt kümesi + cihazlar.
                                                   <fark>: satır başına bir değişen dosya yolu ("-" = stdin). Ön uçuş da bunu okur.
  kapi_adimlar.py [ci-v2.yml] --sira-disi          yalnız sıra dışı test uyarıları (K-21 md. 6); uyarı varsa çıkış 1
  kapi_adimlar.py --bol <N> [--sureler <ozet.json>]  stdin'deki "<sıra>\\t<ad>\\t<komut-b64>" satırlarını N şeride böler (K-21 md. 3);
                                                   çıktı "<sıra>\\t<şerit>" (şerit 1..N). Süre tablosu yoksa kapi_sureler.tsv, o da
                                                   yoksa her adım 60 sn sayılır. En uzun adım önce en boş şeride; şerit içinde sıra korunur.
  kapi_adimlar.py [ci-v2.yml] --dilim <i>/<N>      (K-45a) denetimin i. dilimi, N = 2–6: biçim varsayılan listeyle aynı; webkit adımları N
                                                   dilime paylaştırılır, check satırları (ucuz adımlar) yalnız 1. dilimde, cihaz satırları hepsinde.
                                                   Paylaştırma belirleyicidir: süre tablosu KAPI_SURELER (ozet.json ya da tsv), yoksa
                                                   kapi_sureler.tsv; süresi bilinmeyen adım tablodaki ortanca süreyle sayılır; en uzun adım
                                                   önce en boş dilime (eşitlikte ci sırası, eşit yükte küçük dilim). Tablodaki check süreleri
                                                   1. dilimin başlangıç yüküdür. stderr: dilim yükleri ve paylaştırma imzası (bütün dilimlerin
                                                   ataması; aynı ağaç + aynı tablo → aynı imza). Geçersiz <i>/<N>: çıkış 2.

Çıktı (stdout, her satır sekmeyle ayrılmış):  <iş>\\t<ad>\\t<komut>
  iş: "check"  — check işinin `run:` adımları (npm ci hariç; kapi.sh onu kendisi koşar)
      "webkit" — webkit işinin "Playwright + WebKit" kurulumundan SONRAKİ `run:` adımları
      "cihaz"  — webkit matrisindeki cihaz adları (kapi.sh "tam" listesini buradan alır; elle kopya yok)
Okunamazsa ya da beklenen adım/matris yoksa çıkış ≠ 0: kapi.sh bunu DÜŞTÜ sayar (sessizce az adım koşulmaz).
Komutlar tek satıra indirilmez; çok satırlı `run:` olduğu gibi base64 ile verilir (bash çözer).
Sıra dışı uyarısı (tests/e2e altında ci-v2.yml'de koşmayan ve tests/e2e/SIRA_DISI.txt'te de olmayan .py) stderr'e yazılır;
çıkış kodunu değiştirmez.
"""
import base64
import hashlib
import json
import os
import pathlib
import re
import sys

import yaml

ATLA_CHECK = {"npm ci"}
KURULUM_ADI = "Playwright + WebKit"
# Duman turunun sabit çekirdeği (K-21 md. 1): çekirdek akış, yükleme sınırı, uçak modu günü, veri güvenliği;
# K-86: + gezgin (her ekranda her düğme; en geniş birleşim adımı, birleşik ağaçtaki gerilemeyi duman turunda yakalar)
DUMAN_TABAN = ("v2_core.py", "yukleme.py", "ucak.py", "v2_veri.py", "gezgin.py")
# Bu yollar değişince kitap adımları da dumana girer
KITAP_YOL = re.compile(r"^(web/src/ui/kitap/|web/src/screens/Kitap|web/src/services/kitap)")
VARSAYILAN_SURE = 60


def calistirilan(komut):
    """Komutun koştuğu tests/e2e dosyaları (python/python3 <dosya>.py)."""
    return set(re.findall(r"\bpython3?\s+([A-Za-z0-9_]+\.py)\b", komut))


def oku(yol):
    belge = yaml.safe_load(yol.read_text(encoding="utf-8"))
    check, webkit = [], []
    for a in belge["jobs"]["check"]["steps"]:
        if "run" in a and a["run"].strip() not in ATLA_CHECK:
            check.append((a.get("name") or a["run"].strip().splitlines()[0], a["run"]))
    kurulum_gecti = False
    for a in belge["jobs"]["webkit"]["steps"]:
        if "run" not in a:
            continue
        ad = a.get("name") or a["run"].strip().splitlines()[0]
        if ad == KURULUM_ADI:
            kurulum_gecti = True
            continue
        if kurulum_gecti:
            webkit.append((ad, a["run"]))
    if not kurulum_gecti:
        sys.exit(f"ci-v2.yml'de '{KURULUM_ADI}' adımı bulunamadı; kapi_adimlar.py güncellenmeli")
    cihazlar = belge["jobs"]["webkit"].get("strategy", {}).get("matrix", {}).get("device", [])
    if not cihazlar:
        sys.exit("ci-v2.yml webkit matrisinde cihaz yok")
    return check, webkit, cihazlar


def satir(is_, ad, komut=""):
    b = base64.b64encode(komut.encode()).decode() if komut else ""
    return f"{is_}\t{ad}\t{b}"


def duman_sec(webkit, degisen):
    """Duman turunun adımları, ci-v2.yml sırasıyla. degisen: değişen dosya yolları."""
    istenen = set(DUMAN_TABAN)
    kitap = False
    for f in degisen:
        f = f.strip()
        if not f:
            continue
        m = re.match(r"^tests/e2e/([A-Za-z0-9_]+\.py)$", f)
        if m:
            istenen.add(m.group(1))
        if KITAP_YOL.match(f):
            kitap = True
    secilen = []
    for ad, komut in webkit:
        dosyalar = calistirilan(komut)
        if dosyalar & istenen or (kitap and any(d.startswith("v2_kitap") for d in dosyalar)):
            secilen.append((ad, komut))
    return secilen


def sira_disi(yol, webkit):
    """Uyarı satırları: sırada olmayan ve SIRA_DISI.txt'te de olmayan test dosyaları; listede olup artık sırada olan ya da olmayan dosya."""
    kok = yol.resolve().parents[2]
    e2e = kok / "tests" / "e2e"
    if not e2e.is_dir():
        return []
    sirada = set()
    for _, komut in webkit:
        sirada |= calistirilan(komut)
    liste = {}
    ld = e2e / "SIRA_DISI.txt"
    if ld.exists():
        for s in ld.read_text(encoding="utf-8").splitlines():
            s = s.strip()
            if s and not s.startswith("#"):
                liste[s.split()[0]] = s
    uyari = []
    for f in sorted(p.name for p in e2e.glob("*.py")):
        if f not in sirada and f not in liste:
            uyari.append(f"UYARI: sıra dışı test dosyası: {f} (ci-v2.yml'de koşmuyor, tests/e2e/SIRA_DISI.txt'te de yok)")
    for f in sorted(liste):
        if f in sirada:
            uyari.append(f"UYARI: {f} hem sırada hem SIRA_DISI.txt'te; listeden çıkarın")
        elif not (e2e / f).exists():
            uyari.append(f"UYARI: SIRA_DISI.txt'teki {f} tests/e2e altında yok")
    return uyari


def sureler_oku(yol):
    """Adım adı → saniye. ozet.json (kapi.sh çıktısı; "ad · cihaz" satırları, cihazlar ortalanır) ya da "ad\\tsaniye" tablosu."""
    s = {}
    if not yol or not pathlib.Path(yol).exists():
        return s
    metin = pathlib.Path(yol).read_text(encoding="utf-8")
    try:
        belge = json.loads(metin)
    except ValueError:
        for r in metin.splitlines():
            if r.strip() and not r.startswith("#") and "\t" in r:
                ad, sn = r.rsplit("\t", 1)
                try:
                    s[ad] = float(sn)
                except ValueError:
                    pass
        return s
    toplam = {}
    for a in belge.get("adimlar", []):
        ad = a.get("adim", "").rsplit(" · ", 1)[0]
        if a.get("sonuc") in ("geçti", "DÜŞTÜ") and a.get("sure_sn"):
            toplam.setdefault(ad, []).append(float(a["sure_sn"]))
    return {k: sum(v) / len(v) for k, v in toplam.items()}


def bol(n, satirlar, sureler):
    """En uzun adım önce en az yüklü şeride (LPT). Dönüş: {sıra: şerit}."""
    adimlar = []
    for r in satirlar:
        p = r.rstrip("\n").split("\t")
        if len(p) >= 2 and p[0].strip():
            adimlar.append((int(p[0]), p[1]))
    yuk = [0.0] * n
    atama = {}
    for sira, ad in sorted(adimlar, key=lambda x: (-sureler.get(x[1], VARSAYILAN_SURE), x[0])):
        k = min(range(n), key=lambda i: (yuk[i], i))
        yuk[k] += sureler.get(ad, VARSAYILAN_SURE)
        atama[sira] = k + 1
    return atama, yuk


def dilim_coz(deger):
    """ "i/N" → (i, N); geçersizse None. N 2–6, 1 ≤ i ≤ N."""
    m = re.fullmatch(r"([1-9][0-9]*)/([1-9][0-9]*)", deger or "")
    if not m:
        return None
    i, n = int(m.group(1)), int(m.group(2))
    return (i, n) if 2 <= n <= 6 and 1 <= i <= n else None


def dilimle(webkit, check, n, sureler):
    """Webkit adımlarını n dilime böler (K-45a). Dönüş: (dilim no listesi [1..n], adım başına; dilim yükleri sn).
    Bilinmeyen adım = tablodaki ortanca (tablo boşsa VARSAYILAN_SURE). 1. dilim, tablodaki check sürelerini önceden taşır."""
    bilinen = sorted(sureler.values())
    if bilinen:
        orta = len(bilinen) // 2
        ortanca = bilinen[orta] if len(bilinen) % 2 else (bilinen[orta - 1] + bilinen[orta]) / 2
    else:
        ortanca = VARSAYILAN_SURE
    sure = [sureler.get(ad, ortanca) for ad, _ in webkit]
    yuk = [0.0] * n
    yuk[0] = sum(sureler.get(ad, 0.0) for ad, _ in check)
    atama = [0] * len(webkit)
    for k in sorted(range(len(webkit)), key=lambda k: (-sure[k], k)):
        d = min(range(n), key=lambda i: (yuk[i], i))
        yuk[d] += sure[k]
        atama[k] = d + 1
    return atama, yuk


def main():
    argv = sys.argv[1:]
    dilim = None
    if "--dilim" in argv:
        i = argv.index("--dilim")
        dilim = dilim_coz(argv[i + 1] if i + 1 < len(argv) else "")
        if dilim is None or "--duman" in argv or "--bol" in argv or "--sira-disi" in argv:
            print("--dilim <i>/<N> ister (N 2–6, 1 ≤ i ≤ N); --duman, --bol ve --sira-disi ile birlikte kullanılmaz", file=sys.stderr)
            sys.exit(2)
        del argv[i:i + 2]
    if "--bol" in argv:
        i = argv.index("--bol")
        n = max(1, int(argv[i + 1]))
        sur_yol = argv[argv.index("--sureler") + 1] if "--sureler" in argv else None
        sureler = sureler_oku(pathlib.Path(__file__).with_name("kapi_sureler.tsv"))
        sureler.update(sureler_oku(sur_yol))
        atama, yuk = bol(n, sys.stdin.readlines(), sureler)
        for sira in sorted(atama):
            print(sira, atama[sira], sep="\t")
        print("şerit yükü (tahmini sn): " + ", ".join(str(round(y)) for y in yuk), file=sys.stderr)
        return
    duman = None
    if "--duman" in argv:
        i = argv.index("--duman")
        f = argv[i + 1] if i + 1 < len(argv) else None
        if f is None:
            sys.exit("--duman bir fark dosyası ister (\"-\" = stdin)")
        duman = (sys.stdin.read() if f == "-" else pathlib.Path(f).read_text(encoding="utf-8")).splitlines()
        del argv[i:i + 2]
    yalniz_sira = "--sira-disi" in argv
    argv = [a for a in argv if a != "--sira-disi"]
    yol = pathlib.Path(argv[0] if argv else ".github/workflows/ci-v2.yml")
    check, webkit, cihazlar = oku(yol)
    uyari = sira_disi(yol, webkit)
    if yalniz_sira:
        for u in uyari:
            print(u)
        sys.exit(1 if uyari else 0)
    for u in uyari:
        print(u, file=sys.stderr)
    if dilim is not None:
        i, n = dilim
        sureler = sureler_oku(pathlib.Path(__file__).with_name("kapi_sureler.tsv"))
        ozel = os.environ.get("KAPI_SURELER")
        if ozel and pathlib.Path(ozel).exists():
            sureler = sureler_oku(ozel)
        atama, yuk = dilimle(webkit, check, n, sureler)
        imza = hashlib.sha256("\n".join(f"{d}\t{ad}" for d, (ad, _) in zip(atama, webkit)).encode()).hexdigest()[:12]
        print("dilim yükü (tahmini sn): " + ", ".join(str(round(y)) for y in yuk) + f" · paylaştırma imzası {imza}", file=sys.stderr)
        if i == 1:
            for ad, komut in check:
                print(satir("check", ad, komut))
        for d, (ad, komut) in zip(atama, webkit):
            if d == i:
                print(satir("webkit", ad, komut))
    elif duman is not None:
        for ad, komut in duman_sec(webkit, duman):
            print(satir("webkit", ad, komut))
    else:
        for ad, komut in check:
            print(satir("check", ad, komut))
        for ad, komut in webkit:
            print(satir("webkit", ad, komut))
    for c in cihazlar:
        print(satir("cihaz", c))


if __name__ == "__main__":
    main()
