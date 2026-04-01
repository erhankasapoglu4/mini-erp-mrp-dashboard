# Mini ERP & MRP Dashboard

Üretim ortamlarında kullanılan ERP sistemlerinin temel mantığını (stok yönetimi, MRP hesaplama, sipariş takibi) simüle eden, **Python Flask + pandas** ile geliştirilmiş interaktif bir dashboard projesi.

## Özellikler

- **Stok Yönetimi** — Malzeme seviyeleri, kritik stok uyarıları, doluluk görselleştirmesi
- **MRP Hesaplama** — Brüt gereksinim → Net gereksinim → BOM patlatması → Sipariş emri akışı
- **Sipariş Takibi** — Üretim / satın alma / sevkiyat emirleri ve durum yönetimi
- **KPI Raporları** — Stok devir hızı, sipariş doluluk oranı, temin süresi analizi

## Teknoloji Stack

| Katman | Teknoloji |
|---|---|
| Backend | Python 3.10+, Flask |
| Veri İşleme | pandas |
| Frontend | Vanilla JS, Chart.js 4 |
| Stil | CSS3 (framework bağımsız) |

## Kurulum

```bash
# 1. Repoyu klonla
git clone https://github.com/KULLANICI_ADIN/mini-erp-dashboard.git
cd mini-erp-dashboard

# 2. Sanal ortam oluştur
python -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate

# 3. Bağımlılıkları yükle
pip install -r requirements.txt

# 4. Uygulamayı çalıştır
python app.py
```

Tarayıcında `http://localhost:5000` adresini aç.

## MRP Mantığı

```
Brüt Gereksinim
    − Kullanılabilir Stok (Eldeki − Güvenlik Stoğu)
    = Net Gereksinim
        → Sipariş/Üretim Emri
        → BOM Patlatması (alt bileşen gereksinimleri)
```

## API Endpoints

| Endpoint | Açıklama |
|---|---|
| `GET /api/stok` | Tüm malzemelerin stok seviyeleri |
| `GET /api/mrp/<urun>` | Seçili ürün için MRP hesaplama (A/B/C) |
| `GET /api/siparisler` | Açık sipariş listesi |
| `GET /api/kpi` | KPI metrikleri ve aylık hareket |

## Proje Yapısı

```
mini-erp-dashboard/
├── app.py                  # Flask uygulaması & API
├── requirements.txt
├── templates/
│   └── index.html          # Ana dashboard şablonu
└── static/
    ├── css/style.css
    └── js/dashboard.js     # Chart.js görselleştirme
```

---

> Bu proje, ERP sistemleri ve MRP hesaplama mantığını öğrenme/gösterme amaçlı geliştirilmiştir.
