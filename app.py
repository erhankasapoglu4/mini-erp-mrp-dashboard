from flask import Flask, jsonify, render_template
import pandas as pd
from datetime import datetime, timedelta
import random

app = Flask(__name__)

# ─── Simulated Data (gerçek projede veritabanından gelir) ───

STOK_DATA = [
    {"id": 1, "name": "Çelik Plaka",      "birim": "kg",   "mevcut": 1240, "min_seviye": 500,  "max_kapasite": 3000},
    {"id": 2, "name": "Motor Gövdesi",    "birim": "adet", "mevcut": 38,   "min_seviye": 50,   "max_kapasite": 200},
    {"id": 3, "name": "Vida M8",           "birim": "adet", "mevcut": 4200, "min_seviye": 1000, "max_kapasite": 8000},
    {"id": 4, "name": "Kablo Demeti",     "birim": "adet", "mevcut": 62,   "min_seviye": 80,   "max_kapasite": 300},
    {"id": 5, "name": "Yağ Filtresi",     "birim": "adet", "mevcut": 15,   "min_seviye": 30,   "max_kapasite": 120},
    {"id": 6, "name": "Alüminyum Profil", "birim": "mt",   "mevcut": 320,  "min_seviye": 100,  "max_kapasite": 600},
]

MRP_URUNLER = {
    "A": {
        "ad": "Montaj A",
        "talep": 200,
        "eldeki": 38,
        "guvenlik_stogu": 20,
        "temin_suresi_gun": 7,
        "bom": [
            {"malzeme": "Motor Gövdesi", "miktar": 1},
            {"malzeme": "Vida M8",       "miktar": 8},
            {"malzeme": "Kablo Demeti",  "miktar": 2},
        ]
    },
    "B": {
        "ad": "Montaj B",
        "talep": 150,
        "eldeki": 85,
        "guvenlik_stogu": 15,
        "temin_suresi_gun": 5,
        "bom": [
            {"malzeme": "Çelik Plaka",       "miktar": 3},
            {"malzeme": "Alüminyum Profil",  "miktar": 2},
            {"malzeme": "Vida M8",            "miktar": 12},
        ]
    },
    "C": {
        "ad": "Montaj C",
        "talep": 90,
        "eldeki": 22,
        "guvenlik_stogu": 10,
        "temin_suresi_gun": 10,
        "bom": [
            {"malzeme": "Yağ Filtresi",  "miktar": 1},
            {"malzeme": "Motor Gövdesi", "miktar": 2},
            {"malzeme": "Kablo Demeti",  "miktar": 1},
        ]
    },
}

# ─── Routes ───

@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/stok")
def api_stok():
    df = pd.DataFrame(STOK_DATA)
    df["doluluk_pct"] = (df["mevcut"] / df["max_kapasite"] * 100).round(1)
    df["durum"] = df.apply(
        lambda r: "kritik" if r["mevcut"] < r["min_seviye"]
        else ("dusuk" if r["mevcut"] / r["max_kapasite"] < 0.3 else "normal"),
        axis=1
    )
    return jsonify(df.to_dict(orient="records"))


@app.route("/api/mrp/<urun_kodu>")
def api_mrp(urun_kodu):
    urun = MRP_URUNLER.get(urun_kodu.upper())
    if not urun:
        return jsonify({"error": "Ürün bulunamadı"}), 404

    brut = urun["talep"]
    kullanilabilir = max(0, urun["eldeki"] - urun["guvenlik_stogu"])
    net = max(0, brut - kullanilabilir)
    siparis_tarihi = (datetime.now() - timedelta(days=urun["temin_suresi_gun"])).strftime("%d.%m.%Y")

    bom_patlatma = [
        {"malzeme": b["malzeme"], "gereksinim": net * b["miktar"]}
        for b in urun["bom"]
    ]

    return jsonify({
        "urun": urun["ad"],
        "brut_gereksinim": brut,
        "eldeki_stok": urun["eldeki"],
        "guvenlik_stogu": urun["guvenlik_stogu"],
        "kullanilabilir": kullanilabilir,
        "net_gereksinim": net,
        "siparis_verme_tarihi": siparis_tarihi,
        "temin_suresi_gun": urun["temin_suresi_gun"],
        "bom_patlatma": bom_patlatma,
        "haftalik_talep": [
            {"hafta": f"Haf {i+1}", "brut": int(brut * r), "net": max(0, int(brut * r) - kullanilabilir)}
            for i, r in enumerate([1.0, 0.85, 1.1, 0.95])
        ]
    })


@app.route("/api/siparisler")
def api_siparisler():
    siparisler = [
        {"id": "SİP-2024-0841", "tip": "Üretim",     "miktar": "200 adet", "termin": "15 Nis", "durum": "zamaninda"},
        {"id": "SİP-2024-0842", "tip": "Satın Alma", "miktar": "500 kg",   "termin": "18 Nis", "durum": "riskli"},
        {"id": "SİP-2024-0843", "tip": "Üretim",     "miktar": "90 adet",  "termin": "22 Nis", "durum": "zamaninda"},
        {"id": "SİP-2024-0844", "tip": "Satın Alma", "miktar": "200 adet", "termin": "20 Nis", "durum": "gecikme"},
        {"id": "SİP-2024-0845", "tip": "Sevkiyat",   "miktar": "150 adet", "termin": "17 Nis", "durum": "zamaninda"},
    ]
    return jsonify(siparisler)


@app.route("/api/kpi")
def api_kpi():
    return jsonify({
        "stok_devir_hizi": 4.2,
        "siparis_doluluk_pct": 94,
        "ort_temin_suresi_gun": 7.3,
        "kritik_stok_sayisi": sum(1 for s in STOK_DATA if s["mevcut"] < s["min_seviye"]),
        "aktif_malzeme_sayisi": len(STOK_DATA),
        "aylik_hareket": {
            "aylar": ["Kas", "Ara", "Oca", "Şub", "Mar", "Nis"],
            "giris": [420, 380, 510, 470, 550, 490],
            "cikis": [350, 410, 460, 420, 500, 450],
        }
    })


if __name__ == "__main__":
    app.run(debug=True)
