from flask import Flask, jsonify, render_template, request, session, redirect, url_for
from functools import wraps
import pandas as pd
from datetime import datetime, timedelta

app = Flask(__name__)
app.secret_key = "samm-erp-demo-secret-2024"

USERS = {
    "erhan": {"password": "erp2024", "role": "admin", "ad": "Erhan Kasapoğlu"},
    "demo":  {"password": "demo123", "role": "viewer", "ad": "Demo Kullanıcı"},
}

STOK_DATA = [
    {"id": 1, "name": "Çelik Plaka",      "birim": "kg",   "mevcut": 1240, "min_seviye": 500,  "max_kapasite": 3000},
    {"id": 2, "name": "Motor Gövdesi",    "birim": "adet", "mevcut": 38,   "min_seviye": 50,   "max_kapasite": 200},
    {"id": 3, "name": "Vida M8",          "birim": "adet", "mevcut": 4200, "min_seviye": 1000, "max_kapasite": 8000},
    {"id": 4, "name": "Kablo Demeti",     "birim": "adet", "mevcut": 62,   "min_seviye": 80,   "max_kapasite": 300},
    {"id": 5, "name": "Yağ Filtresi",     "birim": "adet", "mevcut": 15,   "min_seviye": 30,   "max_kapasite": 120},
    {"id": 6, "name": "Alüminyum Profil", "birim": "mt",   "mevcut": 320,  "min_seviye": 100,  "max_kapasite": 600},
]

ORDERS_DATA = [
    {"id": "SİP-2024-0841", "tip": "Üretim",     "malzeme": "Motor Gövdesi", "miktar": 200, "birim": "adet", "termin": "2024-04-15", "durum": "zamaninda"},
    {"id": "SİP-2024-0842", "tip": "Satın Alma", "malzeme": "Çelik Plaka",   "miktar": 500, "birim": "kg",   "termin": "2024-04-18", "durum": "riskli"},
    {"id": "SİP-2024-0843", "tip": "Üretim",     "malzeme": "Yağ Filtresi",  "miktar": 90,  "birim": "adet", "termin": "2024-04-22", "durum": "zamaninda"},
    {"id": "SİP-2024-0844", "tip": "Satın Alma", "malzeme": "Kablo Demeti",  "miktar": 200, "birim": "adet", "termin": "2024-04-20", "durum": "gecikme"},
    {"id": "SİP-2024-0845", "tip": "Sevkiyat",   "malzeme": "Vida M8",       "miktar": 150, "birim": "adet", "termin": "2024-04-17", "durum": "zamaninda"},
]

HAREKET_LOG = []

MRP_URUNLER = {
    "A": {"ad": "Montaj A", "talep": 200, "eldeki": 38,  "guvenlik_stogu": 20, "temin_suresi_gun": 7,
          "bom": [{"malzeme":"Motor Gövdesi","miktar":1},{"malzeme":"Vida M8","miktar":8},{"malzeme":"Kablo Demeti","miktar":2}]},
    "B": {"ad": "Montaj B", "talep": 150, "eldeki": 85,  "guvenlik_stogu": 15, "temin_suresi_gun": 5,
          "bom": [{"malzeme":"Çelik Plaka","miktar":3},{"malzeme":"Alüminyum Profil","miktar":2},{"malzeme":"Vida M8","miktar":12}]},
    "C": {"ad": "Montaj C", "talep": 90,  "eldeki": 22,  "guvenlik_stogu": 10, "temin_suresi_gun": 10,
          "bom": [{"malzeme":"Yağ Filtresi","miktar":1},{"malzeme":"Motor Gövdesi","miktar":2},{"malzeme":"Kablo Demeti","miktar":1}]},
}

def login_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if "user" not in session:
            return redirect(url_for("login"))
        return f(*args, **kwargs)
    return decorated

def admin_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if "user" not in session:
            return jsonify({"error": "Giriş gerekli"}), 401
        if USERS[session["user"]]["role"] != "admin":
            return jsonify({"error": "Bu işlem için yetkiniz yok"}), 403
        return f(*args, **kwargs)
    return decorated

def _log(malzeme, tip, miktar, aciklama=""):
    HAREKET_LOG.append({
        "tarih": datetime.now().strftime("%d.%m.%Y %H:%M"),
        "malzeme": malzeme, "tip": tip, "miktar": miktar,
        "aciklama": aciklama, "kullanici": session.get("user", "sistem")
    })

# ── Auth ──
@app.route("/login", methods=["GET","POST"])
def login():
    error = None
    if request.method == "POST":
        u = request.form.get("username","").strip()
        p = request.form.get("password","").strip()
        if u in USERS and USERS[u]["password"] == p:
            session["user"] = u
            return redirect(url_for("index"))
        error = "Kullanıcı adı veya şifre hatalı."
    return render_template("login.html", error=error)

@app.route("/logout")
def logout():
    session.clear()
    return redirect(url_for("login"))

@app.route("/")
@login_required
def index():
    return render_template("index.html", user=USERS[session["user"]])

# ── Stok CRUD ──
@app.route("/api/stok", methods=["GET"])
@login_required
def api_stok():
    df = pd.DataFrame(STOK_DATA)
    df["doluluk_pct"] = (df["mevcut"] / df["max_kapasite"] * 100).round(1)
    df["durum"] = df.apply(lambda r: "kritik" if r["mevcut"] < r["min_seviye"]
                           else ("dusuk" if r["mevcut"]/r["max_kapasite"] < 0.3 else "normal"), axis=1)
    return jsonify(df.to_dict(orient="records"))

@app.route("/api/stok", methods=["POST"])
@admin_required
def api_stok_ekle():
    d = request.json
    new_id = max(s["id"] for s in STOK_DATA) + 1
    item = {"id": new_id, "name": d["name"], "birim": d["birim"],
            "mevcut": int(d["mevcut"]), "min_seviye": int(d["min_seviye"]), "max_kapasite": int(d["max_kapasite"])}
    STOK_DATA.append(item)
    _log(item["name"], "giris", int(d["mevcut"]), "Yeni malzeme eklendi")
    return jsonify({"success": True, "item": item})

@app.route("/api/stok/<int:item_id>", methods=["PUT"])
@admin_required
def api_stok_guncelle(item_id):
    d = request.json
    for s in STOK_DATA:
        if s["id"] == item_id:
            eski = s["mevcut"]
            for k in ["name","birim","mevcut","min_seviye","max_kapasite"]:
                if k in d:
                    s[k] = int(d[k]) if k in ["mevcut","min_seviye","max_kapasite"] else d[k]
            fark = s["mevcut"] - eski
            if fark != 0:
                _log(s["name"], "giris" if fark > 0 else "cikis", abs(fark), d.get("aciklama","Manuel güncelleme"))
            return jsonify({"success": True, "item": s})
    return jsonify({"error": "Bulunamadı"}), 404

@app.route("/api/stok/<int:item_id>", methods=["DELETE"])
@admin_required
def api_stok_sil(item_id):
    global STOK_DATA
    STOK_DATA = [s for s in STOK_DATA if s["id"] != item_id]
    return jsonify({"success": True})

@app.route("/api/stok/hareket", methods=["POST"])
@admin_required
def api_stok_hareket():
    d = request.json
    for s in STOK_DATA:
        if s["id"] == int(d["id"]):
            miktar = int(d["miktar"])
            if d["tip"] == "giris":
                s["mevcut"] += miktar
            else:
                if s["mevcut"] < miktar:
                    return jsonify({"error": "Yetersiz stok"}), 400
                s["mevcut"] -= miktar
            _log(s["name"], d["tip"], miktar, d.get("aciklama",""))
            return jsonify({"success": True, "yeni_miktar": s["mevcut"]})
    return jsonify({"error": "Bulunamadı"}), 404

@app.route("/api/stok/log")
@login_required
def api_log():
    return jsonify(list(reversed(HAREKET_LOG[-50:])))

# ── Sipariş CRUD ──
@app.route("/api/siparisler", methods=["GET"])
@login_required
def api_siparisler():
    return jsonify(ORDERS_DATA)

@app.route("/api/siparisler", methods=["POST"])
@admin_required
def api_siparis_ekle():
    d = request.json
    nums = [int(o["id"].split("-")[-1]) for o in ORDERS_DATA]
    new_id = f"SİP-2024-{str(max(nums)+1).zfill(4)}"
    item = {"id": new_id, "tip": d["tip"], "malzeme": d["malzeme"],
            "miktar": int(d["miktar"]), "birim": d["birim"], "termin": d["termin"], "durum": "zamaninda"}
    ORDERS_DATA.append(item)
    return jsonify({"success": True, "item": item})

@app.route("/api/siparisler/<path:sip_id>", methods=["PUT"])
@admin_required
def api_siparis_guncelle(sip_id):
    d = request.json
    for o in ORDERS_DATA:
        if o["id"] == sip_id:
            for k in ["tip","malzeme","miktar","birim","termin","durum"]:
                if k in d: o[k] = int(d[k]) if k == "miktar" else d[k]
            return jsonify({"success": True, "item": o})
    return jsonify({"error": "Bulunamadı"}), 404

@app.route("/api/siparisler/<path:sip_id>", methods=["DELETE"])
@admin_required
def api_siparis_sil(sip_id):
    global ORDERS_DATA
    ORDERS_DATA = [o for o in ORDERS_DATA if o["id"] != sip_id]
    return jsonify({"success": True})

# ── MRP ──
@app.route("/api/mrp/<urun_kodu>")
@login_required
def api_mrp(urun_kodu):
    urun = MRP_URUNLER.get(urun_kodu.upper())
    if not urun: return jsonify({"error": "Bulunamadı"}), 404
    brut = urun["talep"]
    kullan = max(0, urun["eldeki"] - urun["guvenlik_stogu"])
    net = max(0, brut - kullan)
    return jsonify({
        "urun": urun["ad"], "brut_gereksinim": brut, "eldeki_stok": urun["eldeki"],
        "guvenlik_stogu": urun["guvenlik_stogu"], "kullanilabilir": kullan, "net_gereksinim": net,
        "siparis_verme_tarihi": (datetime.now()-timedelta(days=urun["temin_suresi_gun"])).strftime("%d.%m.%Y"),
        "temin_suresi_gun": urun["temin_suresi_gun"],
        "bom_patlatma": [{"malzeme":b["malzeme"],"gereksinim":net*b["miktar"]} for b in urun["bom"]],
        "haftalik_talep": [{"hafta":f"Haf {i+1}","brut":int(brut*r),"net":max(0,int(brut*r)-kullan)}
                           for i,r in enumerate([1.0,0.85,1.1,0.95])]
    })

@app.route("/api/kpi")
@login_required
def api_kpi():
    return jsonify({
        "stok_devir_hizi": 4.2, "siparis_doluluk_pct": 94, "ort_temin_suresi_gun": 7.3,
        "kritik_stok_sayisi": sum(1 for s in STOK_DATA if s["mevcut"] < s["min_seviye"]),
        "aktif_malzeme_sayisi": len(STOK_DATA),
        "aylik_hareket": {"aylar":["Kas","Ara","Oca","Şub","Mar","Nis"],
                          "giris":[420,380,510,470,550,490],"cikis":[350,410,460,420,500,450]}
    })

if __name__ == "__main__":
    app.run(debug=True)
