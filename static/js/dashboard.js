// ─── Tabs ───
document.querySelectorAll('.tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    const panel = document.getElementById('tab-' + btn.dataset.tab);
    panel.classList.add('active');
    if (btn.dataset.tab === 'mrp') loadMRP(currentUrun);
    if (btn.dataset.tab === 'siparisler') loadSiparisler();
    if (btn.dataset.tab === 'raporlar') loadRaporlar();
  });
});

// ─── KPI Cards ───
async function loadKPI() {
  const d = await fetch('/api/kpi').then(r => r.json());
  document.getElementById('m-aktif').textContent = d.aktif_malzeme_sayisi;
  document.getElementById('m-kritik').textContent = d.kritik_stok_sayisi;
  document.getElementById('m-doluluk').textContent = d.siparis_doluluk_pct + '%';
  document.getElementById('m-devir').textContent = d.stok_devir_hizi + 'x';
}

// ─── STOK ───
let stokAll = [];
let stokChart = null;
let stokFilter = 'all';

async function loadStok() {
  stokAll = await fetch('/api/stok').then(r => r.json());
  renderStokTable();
  renderStokChart();
}

document.querySelectorAll('#tab-stok .fbtn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#tab-stok .fbtn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    stokFilter = btn.dataset.f;
    renderStokTable();
  });
});

function durumPill(d) {
  if (d === 'kritik') return '<span class="pill pill-danger">Kritik</span>';
  if (d === 'dusuk')  return '<span class="pill pill-warn">Düşük</span>';
  return '<span class="pill pill-ok">Normal</span>';
}
function barColor(d) {
  return d === 'kritik' ? '#E24B4A' : d === 'dusuk' ? '#EF9F27' : '#1D9E75';
}

function renderStokTable() {
  const filtered = stokAll.filter(m =>
    stokFilter === 'all' ? true :
    stokFilter === 'kritik' ? m.durum === 'kritik' : m.durum !== 'kritik'
  );
  document.querySelector('#stok-table tbody').innerHTML = filtered.map(m => `
    <tr>
      <td>${m.name}</td>
      <td>${m.mevcut.toLocaleString('tr-TR')} ${m.birim}</td>
      <td>${m.min_seviye}</td>
      <td>
        <div class="bar-wrap"><div class="bar-fill" style="width:${Math.min(100,m.doluluk_pct)}%;background:${barColor(m.durum)};"></div></div>
        <span style="font-size:11px;color:#888;margin-left:4px;">${m.doluluk_pct}%</span>
      </td>
      <td>${durumPill(m.durum)}</td>
    </tr>
  `).join('');
}

function renderStokChart() {
  const ctx = document.getElementById('stokChart').getContext('2d');
  if (stokChart) stokChart.destroy();
  stokChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: stokAll.map(m => m.name.length > 12 ? m.name.slice(0,12)+'…' : m.name),
      datasets: [
        { label: 'Doluluk %', data: stokAll.map(m => m.doluluk_pct), backgroundColor: '#378ADD', borderRadius: 4 },
        { label: 'Min Seviye %', data: stokAll.map(m => Math.round(m.min_seviye/m.max_kapasite*100)),
          type: 'line', borderColor: '#E24B4A', backgroundColor: 'transparent', pointRadius: 3, tension: 0.3 }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { max: 100, ticks: { callback: v => v+'%', font: {size:11} }, grid: { color: '#f0f0f0' } },
        x: { ticks: { font: {size:10} } }
      }
    }
  });
}

// ─── MRP ───
let currentUrun = 'A';
let mrpChart = null;

document.querySelectorAll('#urun-tabs .fbtn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#urun-tabs .fbtn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentUrun = btn.dataset.urun;
    loadMRP(currentUrun);
  });
});

async function loadMRP(urun) {
  const d = await fetch('/api/mrp/' + urun).then(r => r.json());

  document.getElementById('mrp-steps').innerHTML = `
    <div class="mrp-step"><div class="step-num">1</div><div>
      <div class="step-title">Brüt Gereksinim</div>
      <div class="step-desc">Dönem talep planından gelen üretim hedefi</div>
      <span class="step-val"><b>${d.brut_gereksinim}</b> adet</span>
    </div></div>
    <div class="mrp-step"><div class="step-num">2</div><div>
      <div class="step-title">Elde Mevcut Kontrol</div>
      <div class="step-desc">Mevcut: ${d.eldeki_stok} — Güvenlik stoğu: ${d.guvenlik_stogu}</div>
      <span class="step-val">Kullanılabilir: <b>${d.kullanilabilir}</b> adet</span>
    </div></div>
    <div class="mrp-step"><div class="step-num">3</div><div>
      <div class="step-title">Net Gereksinim</div>
      <div class="step-desc">${d.brut_gereksinim} − ${d.kullanilabilir} = ${d.net_gereksinim}</div>
      <span class="step-val ${d.net_gereksinim > 0 ? 'warn' : 'ok'}"><b>${d.net_gereksinim}</b> adet ${d.net_gereksinim === 0 ? '— stok yeterli' : 'eksik'}</span>
    </div></div>
    <div class="mrp-step"><div class="step-num">4</div><div>
      <div class="step-title">Sipariş/Üretim Emri</div>
      <div class="step-desc">Temin süresi: ${d.temin_suresi_gun} gün — Sipariş tarihi: ${d.siparis_verme_tarihi}</div>
      <span class="step-val"><b>${d.net_gereksinim > 0 ? d.net_gereksinim + ' adet sipariş emri' : 'Sipariş gerekmez'}</b></span>
    </div></div>
    <div class="mrp-step"><div class="step-num">5</div><div>
      <div class="step-title">BOM Patlatması</div>
      <div class="step-desc">Alt bileşen gereksinimleri (net=${d.net_gereksinim} adet için)</div>
      <div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:6px;">
        ${d.bom_patlatma.map(b => `<span class="step-val">${b.malzeme}: <b>${b.gereksinim}</b></span>`).join('')}
      </div>
    </div></div>
  `;

  const labels = d.haftalik_talep.map(h => h.hafta);
  const brutVals = d.haftalik_talep.map(h => h.brut);
  const netVals = d.haftalik_talep.map(h => h.net);

  if (mrpChart) mrpChart.destroy();
  mrpChart = new Chart(document.getElementById('mrpChart').getContext('2d'), {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Brüt', data: brutVals, backgroundColor: '#B5D4F4', borderRadius: 4 },
        { label: 'Net',  data: netVals,  backgroundColor: '#378ADD', borderRadius: 4 },
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { y: { ticks: { font:{size:11} }, grid:{color:'#f0f0f0'} }, x: { ticks: { font:{size:11} } } }
    }
  });
}

// ─── SİPARİŞLER ───
let sipChart = null;

async function loadSiparisler() {
  const data = await fetch('/api/siparisler').then(r => r.json());
  const iconMap = { 'Üretim': '⚙', 'Satın Alma': '🛒', 'Sevkiyat': '📦' };
  const bgMap = { zamaninda: '#e1f5ee', riskli: '#faeeda', gecikme: '#fcebeb' };
  const pillMap = { zamaninda: 'ok', riskli: 'warn', gecikme: 'danger' };
  const labelMap = { zamaninda: 'Zamanında', riskli: 'Riskli', gecikme: 'Gecikme' };

  document.getElementById('orders-list').innerHTML = data.map(o => `
    <div class="order-item">
      <div class="o-icon" style="background:${bgMap[o.durum]}">${iconMap[o.tip] || '📋'}</div>
      <div class="o-info">
        <div class="o-name">${o.id}</div>
        <div class="o-detail">${o.tip} · Termin: ${o.termin}</div>
      </div>
      <div class="o-right">
        <div class="o-amount">${o.miktar}</div>
        <span class="pill pill-${pillMap[o.durum]}">${labelMap[o.durum]}</span>
      </div>
    </div>
  `).join('');

  const counts = { zamaninda: 0, riskli: 0, gecikme: 0 };
  data.forEach(o => counts[o.durum]++);
  if (sipChart) sipChart.destroy();
  sipChart = new Chart(document.getElementById('sipChart').getContext('2d'), {
    type: 'doughnut',
    data: {
      labels: ['Zamanında', 'Riskli', 'Gecikme'],
      datasets: [{ data: [counts.zamaninda, counts.riskli, counts.gecikme],
        backgroundColor: ['#1D9E75','#EF9F27','#E24B4A'], borderWidth: 0, hoverOffset: 4 }]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, cutout: '65%' }
  });
}

// ─── RAPORLAR ───
async function loadRaporlar() {
  const d = await fetch('/api/kpi').then(r => r.json());
  const h = d.aylik_hareket;
  new Chart(document.getElementById('hareketChart').getContext('2d'), {
    type: 'line',
    data: {
      labels: h.aylar,
      datasets: [
        { label: 'Giriş', data: h.giris, borderColor: '#378ADD', backgroundColor: 'rgba(55,138,221,0.08)', tension: 0.4, pointRadius: 3, fill: true },
        { label: 'Çıkış', data: h.cikis, borderColor: '#1D9E75', backgroundColor: 'rgba(29,158,117,0.08)', tension: 0.4, pointRadius: 3, fill: true },
      ]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } },
      scales: { y: { ticks:{font:{size:11}}, grid:{color:'#f0f0f0'} }, x: { ticks:{font:{size:11}} } } }
  });

  document.getElementById('kpi-list').innerHTML = [
    ['Stok Devir Hızı', d.stok_devir_hizi + 'x'],
    ['Sipariş Doluluk', d.siparis_doluluk_pct + '%'],
    ['Ort. Temin Süresi', d.ort_temin_suresi_gun + ' gün'],
    ['Kritik Stok Kalemi', d.kritik_stok_sayisi + ' kalem'],
    ['Aktif Malzeme', d.aktif_malzeme_sayisi + ' kalem'],
  ].map(([l, v]) => `
    <div class="kpi-item"><span class="kpi-label">${l}</span><span class="kpi-val">${v}</span></div>
  `).join('');
}

// ─── Init ───
loadKPI();
loadStok();
