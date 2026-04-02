// ── Tabs ──
document.querySelectorAll('.tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    const id = btn.dataset.tab;
    document.getElementById('tab-' + id).classList.add('active');
    if (id === 'mrp') loadMRP(currentUrun);
    if (id === 'siparisler') loadSiparisler();
    if (id === 'log') loadLog();
    if (id === 'raporlar') loadRaporlar();
  });
});

// ── Modal ──
function openModal(id) {
  document.getElementById('modal-overlay').classList.add('open');
  document.getElementById(id).classList.add('open');
}
function closeModal() {
  document.querySelectorAll('.modal').forEach(m => m.classList.remove('open'));
  document.getElementById('modal-overlay').classList.remove('open');
}

// ── KPI ──
async function loadKPI() {
  const d = await fetch('/api/kpi').then(r => r.json());
  document.getElementById('metrics').innerHTML = `
    <div class="metric-card"><div class="m-label">Aktif Malzeme</div><div class="m-val">${d.aktif_malzeme_sayisi}</div></div>
    <div class="metric-card"><div class="m-label">Kritik Stok</div><div class="m-val danger">${d.kritik_stok_sayisi}</div></div>
    <div class="metric-card"><div class="m-label">Sipariş Doluluk</div><div class="m-val ok">${d.siparis_doluluk_pct}%</div></div>
    <div class="metric-card"><div class="m-label">Stok Devir Hızı</div><div class="m-val">${d.stok_devir_hizi}x</div></div>
  `;
}

// ── STOK ──
let stokAll = [];
let stokChart = null;
let stokFilter = 'all';

async function loadStok() {
  stokAll = await fetch('/api/stok').then(r => r.json());
  renderStokTable();
  renderStokChart();
  loadKPI();
}

document.querySelectorAll('#tab-stok .filter-row .fbtn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#tab-stok .filter-row .fbtn').forEach(b => b.classList.remove('active'));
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
function barColor(d) { return d==='kritik'?'#E24B4A':d==='dusuk'?'#EF9F27':'#1D9E75'; }

function renderStokTable() {
  const filtered = stokAll.filter(m =>
    stokFilter==='all' ? true : stokFilter==='kritik' ? m.durum==='kritik' : m.durum!=='kritik');
  document.querySelector('#stok-table tbody').innerHTML = filtered.map(m => `
    <tr>
      <td><b>${m.name}</b></td>
      <td>${m.mevcut.toLocaleString('tr-TR')} ${m.birim}</td>
      <td>${m.min_seviye}</td>
      <td>
        <div class="bar-wrap"><div class="bar-fill" style="width:${Math.min(100,m.doluluk_pct)}%;background:${barColor(m.durum)};"></div></div>
        <span style="font-size:10px;color:#888;margin-left:3px;">${m.doluluk_pct}%</span>
      </td>
      <td>${durumPill(m.durum)}</td>
      <td>
        <button class="btn-icon blue" onclick="openHareketModal(${m.id},'${m.name}')">+/-</button>
        <button class="btn-icon blue" onclick="openStokEdit(${m.id})">Düzenle</button>
        <button class="btn-icon red" onclick="deleteStok(${m.id},'${m.name}')">Sil</button>
      </td>
    </tr>
  `).join('');
}

function renderStokChart() {
  const ctx = document.getElementById('stokChart').getContext('2d');
  if (stokChart) stokChart.destroy();
  stokChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: stokAll.map(m => m.name.length>12 ? m.name.slice(0,12)+'…' : m.name),
      datasets: [
        {label:'Doluluk %', data:stokAll.map(m=>m.doluluk_pct), backgroundColor:'#378ADD', borderRadius:4},
        {label:'Min %', data:stokAll.map(m=>Math.round(m.min_seviye/m.max_kapasite*100)),
         type:'line', borderColor:'#E24B4A', backgroundColor:'transparent', pointRadius:3, tension:0.3}
      ]
    },
    options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},
      scales:{y:{max:100,ticks:{callback:v=>v+'%',font:{size:10}},grid:{color:'#f0f0f0'}},x:{ticks:{font:{size:10}}}}}
  });
}

// Stok Modal
function openStokModal() {
  document.getElementById('modal-stok-title').textContent = 'Malzeme Ekle';
  document.getElementById('stok-edit-id').value = '';
  ['stok-name','stok-mevcut','stok-min','stok-max','stok-aciklama'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('stok-birim').value = 'adet';
  openModal('modal-stok');
}

function openStokEdit(id) {
  const m = stokAll.find(s => s.id === id);
  if (!m) return;
  document.getElementById('modal-stok-title').textContent = 'Malzeme Düzenle';
  document.getElementById('stok-edit-id').value = id;
  document.getElementById('stok-name').value = m.name;
  document.getElementById('stok-birim').value = m.birim;
  document.getElementById('stok-mevcut').value = m.mevcut;
  document.getElementById('stok-min').value = m.min_seviye;
  document.getElementById('stok-max').value = m.max_kapasite;
  document.getElementById('stok-aciklama').value = '';
  openModal('modal-stok');
}

async function saveStok() {
  const editId = document.getElementById('stok-edit-id').value;
  const data = {
    name: document.getElementById('stok-name').value,
    birim: document.getElementById('stok-birim').value,
    mevcut: document.getElementById('stok-mevcut').value,
    min_seviye: document.getElementById('stok-min').value,
    max_kapasite: document.getElementById('stok-max').value,
    aciklama: document.getElementById('stok-aciklama').value,
  };
  if (!data.name || !data.mevcut || !data.min_seviye || !data.max_kapasite) {
    alert('Lütfen tüm zorunlu alanları doldurun.'); return;
  }
  const url = editId ? `/api/stok/${editId}` : '/api/stok';
  const method = editId ? 'PUT' : 'POST';
  const res = await fetch(url, {method, headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)});
  const json = await res.json();
  if (json.success) { closeModal(); loadStok(); }
  else alert(json.error || 'Hata oluştu');
}

async function deleteStok(id, name) {
  if (!confirm(`"${name}" malzemesini silmek istediğinize emin misiniz?`)) return;
  const res = await fetch(`/api/stok/${id}`, {method:'DELETE'});
  const json = await res.json();
  if (json.success) loadStok();
}

// Hareket Modal
function openHareketModal(id, name) {
  document.getElementById('modal-hareket-title').textContent = `Stok Hareketi — ${name}`;
  document.getElementById('hareket-id').value = id;
  document.getElementById('hareket-miktar').value = '';
  document.getElementById('hareket-aciklama').value = '';
  document.getElementById('hareket-tip').value = 'giris';
  openModal('modal-hareket');
}

async function saveHareket() {
  const data = {
    id: document.getElementById('hareket-id').value,
    tip: document.getElementById('hareket-tip').value,
    miktar: document.getElementById('hareket-miktar').value,
    aciklama: document.getElementById('hareket-aciklama').value,
  };
  if (!data.miktar || data.miktar <= 0) { alert('Geçerli bir miktar girin.'); return; }
  const res = await fetch('/api/stok/hareket', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)});
  const json = await res.json();
  if (json.success) { closeModal(); loadStok(); }
  else alert(json.error || 'Hata oluştu');
}

// ── SİPARİŞ ──
let sipChart = null;

async function loadSiparisler() {
  const data = await fetch('/api/siparisler').then(r => r.json());
  const bgMap = {zamaninda:'#e1f5ee',riskli:'#faeeda',gecikme:'#fcebeb'};
  const pillMap = {zamaninda:'ok',riskli:'warn',gecikme:'danger'};
  const labelMap = {zamaninda:'Zamanında',riskli:'Riskli',gecikme:'Gecikme'};
  const iconMap = {'Üretim':'⚙','Satın Alma':'🛒','Sevkiyat':'📦'};
  document.getElementById('orders-list').innerHTML = data.map(o => `
    <div class="order-item">
      <div class="o-icon" style="background:${bgMap[o.durum]}">${iconMap[o.tip]||'📋'}</div>
      <div class="o-info">
        <div class="o-name">${o.id}</div>
        <div class="o-detail">${o.tip} · ${o.malzeme} · Termin: ${o.termin}</div>
      </div>
      <div class="o-right">
        <div class="o-amount">${o.miktar} ${o.birim}</div>
        <span class="pill pill-${pillMap[o.durum]}">${labelMap[o.durum]}</span>
        <div class="o-actions">
          <button class="btn-icon blue" onclick='openSiparisEdit(${JSON.stringify(o)})'>Düzenle</button>
          <button class="btn-icon red" onclick="deleteSiparis('${o.id}')">Sil</button>
        </div>
      </div>
    </div>
  `).join('');

  const counts = {zamaninda:0,riskli:0,gecikme:0};
  data.forEach(o => counts[o.durum]++);
  if (sipChart) sipChart.destroy();
  sipChart = new Chart(document.getElementById('sipChart').getContext('2d'), {
    type:'doughnut',
    data:{labels:['Zamanında','Riskli','Gecikme'],
          datasets:[{data:[counts.zamaninda,counts.riskli,counts.gecikme],
                     backgroundColor:['#1D9E75','#EF9F27','#E24B4A'],borderWidth:0,hoverOffset:4}]},
    options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},cutout:'65%'}
  });
}

function openSiparisModal() {
  document.getElementById('modal-siparis-title').textContent = 'Sipariş Ekle';
  document.getElementById('siparis-edit-id').value = '';
  ['siparis-malzeme','siparis-miktar','siparis-termin'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('siparis-tip').value = 'Üretim';
  document.getElementById('siparis-durum').value = 'zamaninda';
  document.getElementById('siparis-birim').value = 'adet';
  openModal('modal-siparis');
}

function openSiparisEdit(o) {
  document.getElementById('modal-siparis-title').textContent = 'Sipariş Düzenle';
  document.getElementById('siparis-edit-id').value = o.id;
  document.getElementById('siparis-tip').value = o.tip;
  document.getElementById('siparis-malzeme').value = o.malzeme;
  document.getElementById('siparis-miktar').value = o.miktar;
  document.getElementById('siparis-birim').value = o.birim;
  document.getElementById('siparis-termin').value = o.termin;
  document.getElementById('siparis-durum').value = o.durum;
  openModal('modal-siparis');
}

async function saveSiparis() {
  const editId = document.getElementById('siparis-edit-id').value;
  const data = {
    tip: document.getElementById('siparis-tip').value,
    malzeme: document.getElementById('siparis-malzeme').value,
    miktar: document.getElementById('siparis-miktar').value,
    birim: document.getElementById('siparis-birim').value,
    termin: document.getElementById('siparis-termin').value,
    durum: document.getElementById('siparis-durum').value,
  };
  if (!data.malzeme || !data.miktar || !data.termin) { alert('Lütfen zorunlu alanları doldurun.'); return; }
  const url = editId ? `/api/siparisler/${encodeURIComponent(editId)}` : '/api/siparisler';
  const method = editId ? 'PUT' : 'POST';
  const res = await fetch(url, {method, headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)});
  const json = await res.json();
  if (json.success) { closeModal(); loadSiparisler(); }
  else alert(json.error || 'Hata oluştu');
}

async function deleteSiparis(id) {
  if (!confirm(`"${id}" siparişini silmek istediğinize emin misiniz?`)) return;
  const res = await fetch(`/api/siparisler/${encodeURIComponent(id)}`, {method:'DELETE'});
  const json = await res.json();
  if (json.success) loadSiparisler();
}

// ── LOG ──
async function loadLog() {
  const data = await fetch('/api/stok/log').then(r => r.json());
  const empty = document.getElementById('log-empty');
  if (data.length === 0) { empty.style.display = 'block'; document.querySelector('#log-table tbody').innerHTML = ''; return; }
  empty.style.display = 'none';
  const tipMap = {giris:'<span class="pill pill-ok">Giriş</span>', cikis:'<span class="pill pill-danger">Çıkış</span>'};
  document.querySelector('#log-table tbody').innerHTML = data.map(l => `
    <tr>
      <td>${l.tarih}</td>
      <td>${l.malzeme}</td>
      <td>${tipMap[l.tip]||l.tip}</td>
      <td>${l.miktar}</td>
      <td>${l.aciklama||'—'}</td>
      <td><span class="pill pill-blue">${l.kullanici}</span></td>
    </tr>
  `).join('');
}

// ── MRP ──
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
      <div class="step-desc">Dönem talep planı</div>
      <span class="step-val"><b>${d.brut_gereksinim}</b> adet</span>
    </div></div>
    <div class="mrp-step"><div class="step-num">2</div><div>
      <div class="step-title">Elde Mevcut</div>
      <div class="step-desc">Eldeki: ${d.eldeki_stok} — Güvenlik: ${d.guvenlik_stogu}</div>
      <span class="step-val">Kullanılabilir: <b>${d.kullanilabilir}</b> adet</span>
    </div></div>
    <div class="mrp-step"><div class="step-num">3</div><div>
      <div class="step-title">Net Gereksinim</div>
      <div class="step-desc">${d.brut_gereksinim} − ${d.kullanilabilir}</div>
      <span class="step-val ${d.net_gereksinim>0?'warn':'ok'}"><b>${d.net_gereksinim}</b> adet ${d.net_gereksinim===0?'— yeterli':''}</span>
    </div></div>
    <div class="mrp-step"><div class="step-num">4</div><div>
      <div class="step-title">Sipariş/Üretim Emri</div>
      <div class="step-desc">Temin: ${d.temin_suresi_gun} gün — Tarih: ${d.siparis_verme_tarihi}</div>
      <span class="step-val"><b>${d.net_gereksinim>0?d.net_gereksinim+' adet sipariş emri':'Sipariş gerekmez'}</b></span>
    </div></div>
    <div class="mrp-step"><div class="step-num">5</div><div>
      <div class="step-title">BOM Patlatması</div>
      <div class="step-desc">Alt bileşenler (net=${d.net_gereksinim})</div>
      <div style="margin-top:5px;display:flex;flex-wrap:wrap;gap:5px;">
        ${d.bom_patlatma.map(b=>`<span class="step-val">${b.malzeme}: <b>${b.gereksinim}</b></span>`).join('')}
      </div>
    </div></div>
  `;
  if (mrpChart) mrpChart.destroy();
  mrpChart = new Chart(document.getElementById('mrpChart').getContext('2d'), {
    type:'bar',
    data:{labels:d.haftalik_talep.map(h=>h.hafta),
          datasets:[
            {label:'Brüt',data:d.haftalik_talep.map(h=>h.brut),backgroundColor:'#B5D4F4',borderRadius:4},
            {label:'Net', data:d.haftalik_talep.map(h=>h.net), backgroundColor:'#378ADD',borderRadius:4},
          ]},
    options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},
             scales:{y:{ticks:{font:{size:10}},grid:{color:'#f0f0f0'}},x:{ticks:{font:{size:10}}}}}
  });
}

// ── RAPORLAR ──
async function loadRaporlar() {
  const d = await fetch('/api/kpi').then(r => r.json());
  const h = d.aylik_hareket;
  new Chart(document.getElementById('hareketChart').getContext('2d'), {
    type:'line',
    data:{labels:h.aylar,datasets:[
      {label:'Giriş',data:h.giris,borderColor:'#378ADD',backgroundColor:'rgba(55,138,221,0.08)',tension:0.4,pointRadius:3,fill:true},
      {label:'Çıkış',data:h.cikis,borderColor:'#1D9E75',backgroundColor:'rgba(29,158,117,0.08)',tension:0.4,pointRadius:3,fill:true},
    ]},
    options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},
             scales:{y:{ticks:{font:{size:10}},grid:{color:'#f0f0f0'}},x:{ticks:{font:{size:10}}}}}
  });
  document.getElementById('kpi-list').innerHTML = [
    ['Stok Devir Hızı',d.stok_devir_hizi+'x'],
    ['Sipariş Doluluk',d.siparis_doluluk_pct+'%'],
    ['Ort. Temin Süresi',d.ort_temin_suresi_gun+' gün'],
    ['Kritik Stok',d.kritik_stok_sayisi+' kalem'],
    ['Aktif Malzeme',d.aktif_malzeme_sayisi+' kalem'],
  ].map(([l,v])=>`<div class="kpi-item"><span class="kpi-label">${l}</span><span class="kpi-val">${v}</span></div>`).join('');
}

// ── Init ──
loadKPI();
loadStok();
