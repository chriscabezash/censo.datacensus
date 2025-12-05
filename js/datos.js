/* FIREBASE + LOGIC (no cambia la conexión) */
/* Firebase (sin cambios en la conexión) */
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { getFirestore, collection, onSnapshot } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDDfK_Nh8ee-wTD-IG6KAZkFURzTgP-r5k",
  authDomain: "datacensus-bd.firebaseapp.com",
  projectId: "datacensus-bd",
  storageBucket: "datacensus-bd.firebasestorage.app",
  messagingSenderId: "340893642969",
  appId: "1:340893642969:web:23a6236b947a6041ca0ec8",
  measurementId: "G-F65G8VFLKE"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

/* UI refs */
const selectCollection = document.getElementById('select-collection');
const selectFilterField = document.getElementById('select-filter-field');
const selectFilterValue = document.getElementById('select-filter-value');
const selectCategoryField = document.getElementById('select-category-field');
const selectNumericField = document.getElementById('select-numeric-field');
const selectChartMode = document.getElementById('select-chart-mode');

const btnApply = document.getElementById('btn-apply-filter');
const btnClear = document.getElementById('btn-clear-filter');
const btnExportCSV = document.getElementById('btn-export-csv');
const btnExportChart = document.getElementById('btn-export-chart');

const chartTitleEl = document.getElementById('chart-title');
const summaryEl = document.getElementById('summary');
const tableHeadTop = document.getElementById('table-head-top');
const tableBodyTop = document.getElementById('table-body-top');
const tableHead = document.getElementById('table-head');
const tableBody = document.getElementById('table-body');

const errorLog = document.getElementById('error-log');
const errorList = document.getElementById('error-list');

let activeUnsub = null;
let lastLoadedDocs = []; // {id, data}
let currentCollection = null;
let lastProcessedHash = null;

/* Known root collections */
const ROOT_COLLECTIONS = [
  "agua_vivienda","discapacidad","educacion","genero",
  "materiales_vivienda","migracion","poblacion_chile",
  "pueblos_indigenas","religion","servicios","topologia_vivienda"
];

/* Chart.js init - single instance reused */
const ctx = document.getElementById('mainChart').getContext('2d');
let chart = new Chart(ctx, {
  type: 'bar',
  data: { labels: [], datasets: [{ label: 'Valores', data: [], backgroundColor: '#3b82f6' }] },
  options: {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: 'y', // default horizontal
    plugins: { legend: { display: false }, tooltip: { mode: 'nearest' } },
    scales: {
      x: { grid: { display: true }, ticks: { callback: function(v){ return Number(v).toLocaleString(); } } },
      y: { grid: { display: false } }
    },
    elements: {
      bar: {
        borderRadius: 6,
        borderSkipped: false,
        maxBarThickness: 36,
        barPercentage: 0.8,
        categoryPercentage: 0.85
      }
    }
  }
});

/* INITIAL UI SETUP */
function initUI(){
  // collections
  selectCollection.innerHTML = ROOT_COLLECTIONS.map(c => `<option value="${c}">${c.replace(/_/g,' ')}</option>`).join('');
  selectCollection.value = 'poblacion_chile';

  // events
  selectCollection.addEventListener('change', ()=> subscribeToCollection(selectCollection.value));
  selectFilterField.addEventListener('change', onFilterFieldChange);
  btnApply.addEventListener('click', applyFilter);
  btnClear.addEventListener('click', clearFilter);
  selectChartMode.addEventListener('change', updateChartFromDataDebounced);
  selectCategoryField.addEventListener('change', updateChartFromDataDebounced);
  selectNumericField.addEventListener('change', updateChartFromDataDebounced);
  btnExportCSV.addEventListener('click', exportCSV);
  btnExportChart.addEventListener('click', exportChartPNG);
}

/* Sign in anonymously and subscribe */
signInAnonymously(auth).then(()=> {
  initUI();
  subscribeToCollection(selectCollection.value);
}).catch(err => showError('Error de autenticación: ' + (err.message || err)));

/* Subscribe to collection with onSnapshot, optimized */
function subscribeToCollection(colName){
  currentCollection = colName;
  if (activeUnsub) { try{ activeUnsub(); }catch(e){} activeUnsub=null; }
  // clear UI quickly
  lastLoadedDocs = []; lastProcessedHash = null;
  tableHeadTop.innerHTML = ''; tableBodyTop.innerHTML = '';
  tableHead.innerHTML = ''; tableBody.innerHTML = '';
  summaryEl.textContent = 'Cargando...';

  const colRef = collection(db, colName);
  activeUnsub = onSnapshot(colRef, snap => {
    // Convert docs to lightweight objects
    const docs = snap.docs.map(d => ({ id: d.id, data: d.data() }));
    // Compute a simple hash to avoid re-rendering if identical payload
    const h = stableHash(docs);
    if (h === lastProcessedHash) return; // no change -> skip
    lastProcessedHash = h;
    lastLoadedDocs = docs;
    // Populate UI
    renderTop5(docs);
    populateFilterFields(docs);
    populateChartFieldSelectors(docs);
    updateSummary(docs);
    // Auto-select the defaults we want on first load
    if (!selectCategoryField.value) { try{ selectCategoryField.value = 'region'; }catch(e){} }
    if (!selectNumericField.value) { try{ selectNumericField.value = 'poblacion_censada'; }catch(e){} }
    // Update chart (debounced)
    updateChartFromDataDebounced();
  }, err => {
    showError('Error al obtener datos: ' + (err.message || err));
  });
}

/* Simple stable hash function for array of docs (deterministic) */
function stableHash(arr){
  try{
    // We only need detect changes; stringify of mapped minimal fields is fine
    const minimal = arr.map(d => ({id:d.id, keys: Object.keys(d.data).sort(), values: Object.values(d.data)}));
    return JSON.stringify(minimal);
  }catch(e){
    return String(Math.random());
  }
}

/* Render top 5 */
function renderTop5(docs){
  const keys = collectKeys(docs, 20);
  tableHeadTop.innerHTML = keys.map(k => `<th>${escapeHtml(k==='id'?'ID Documento':k.replace(/_/g,' '))}</th>`).join('');
  const rows = docs.slice(0,5).map(d => {
    return `<tr>${keys.map(k=>`<td>${escapeHtml(String(k==='id'?d.id:(d.data[k] ?? '')))}</td>`).join('')}</tr>`;
  }).join('');
  tableBodyTop.innerHTML = rows;

  // Full table head/body prepared (hidden by default)
  tableHead.innerHTML = tableHeadTop.innerHTML;
  tableBody.innerHTML = docs.map(d => `<tr>${collectKeys(docs,20).map(k=>`<td>${escapeHtml(String(k==='id'?d.id:(d.data[k] ?? '')))}</td>`).join('')}</tr>`).join('');
}

/* Collect keys from docs */
function collectKeys(docs, limit=50){
  const keys = new Set();
  for (let i=0;i<Math.min(docs.length, limit);i++){
    Object.keys(docs[i].data || {}).forEach(k => keys.add(k));
  }
  return ['id', ...Array.from(keys).filter(k=>k!=='id')];
}

/* Populate filter fields */
function populateFilterFields(docs){
  const sample = docs[0]?.data || {};
  const candidates = Object.keys(sample).filter(k => typeof sample[k] === 'string' || typeof sample[k] === 'number');
  const priority = ['region','provincia','comuna','cod_region','cod_provincia','cod_comuna'];
  const ordered = [...priority.filter(p=>candidates.includes(p)), ...candidates.filter(k=>!priority.includes(k))];
  selectFilterField.innerHTML = ordered.map(f=>`<option value="${f}">${f.replace(/_/g,' ')}</option>`).join('');
  onFilterFieldChange(); // populate values
}

/* When filter field changes, populate values */
function onFilterFieldChange(){
  const field = selectFilterField.value;
  const values = new Set();
  lastLoadedDocs.forEach(d => {
    const v = d.data[field];
    if (v !== undefined && v !== null) values.add(String(v));
  });
  const sorted = Array.from(values).sort();
  selectFilterValue.innerHTML = `<option value="">-- Todos --</option>` + sorted.map(v=>`<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join('');
}

/* Populate chart selectors */
function populateChartFieldSelectors(docs){
  const sample = docs[0]?.data || {};
  const keys = Object.keys(sample || {});
  const catPriority = ['region','provincia','comuna','grupos_edad'];
  const catCandidates = keys.filter(k=>typeof sample[k] === 'string');
  const catOrdered = [...catPriority.filter(p=>catCandidates.includes(p)), ...catCandidates.filter(k=>!catPriority.includes(k))];
  selectCategoryField.innerHTML = catOrdered.length ? catOrdered.map(k=>`<option value="${k}">${k.replace(/_/g,' ')}</option>`).join('') : '<option value="">(ninguno)</option>';

  const numCandidates = keys.filter(k => typeof sample[k] === 'number');
  selectNumericField.innerHTML = numCandidates.length ? numCandidates.map(k=>`<option value="${k}">${k.replace(/_/g,' ')}</option>`).join('') : '<option value="">(ninguno)</option>';
}

/* Update summary */
function updateSummary(docs){
  if (!docs.length){ summaryEl.textContent='No hay documentos en esta colección.'; return; }
  const totals = {};
  docs.forEach(d => {
    Object.entries(d.data).forEach(([k,v]) => {
      if (typeof v === 'number') totals[k] = (totals[k]||0) + v;
    });
  });
  const lines = Object.entries(totals).slice(0,3).map(([k,v]) => `${k.replace(/_/g,' ')}: ${Number(v).toLocaleString()}`);
  summaryEl.textContent = `Total de documentos: ${docs.length.toLocaleString()} · ${lines.join(' · ')}`;
}

/* Chart building - debounce to avoid flurry updates */
let chartUpdateTimer = null;
function updateChartFromDataDebounced(){
  if (chartUpdateTimer) clearTimeout(chartUpdateTimer);
  chartUpdateTimer = setTimeout(()=>{ updateChartFromLastData(); }, 150);
}

/* Update chart from current data (uses lastLoadedDocs but preserves filter behavior) */
function updateChartFromLastData(){
  // alias
  const mode = selectChartMode.value || 'bar';
  const categoryField = selectCategoryField.value || 'region';
  const numericField = selectNumericField.value || 'poblacion_censada';

  if (!lastLoadedDocs.length){
    chart.data.labels = []; chart.data.datasets[0].data = []; chart.update(); chartTitleEl.textContent='Gráfico (sin datos)'; return;
  }

  // aggregate
  const map = new Map();
  lastLoadedDocs.forEach(d => {
    const key = String(d.data[categoryField] ?? 'Sin valor');
    const val = Number(d.data[numericField] ?? 0);
    map.set(key, (map.get(key)||0) + (isNaN(val)?0:val));
  });

  // sort desc and keep top 15 for clarity
  const sorted = Array.from(map.entries()).sort((a,b)=>b[1]-a[1]);
  const top = sorted.slice(0,15);
  const labels = top.map(e=>e[0]);
  const data = top.map(e=>e[1]);

  const labelText = `${numericField.replace(/_/g,' ')} por ${categoryField.replace(/_/g,' ')}`;
  chartTitleEl.textContent = labelText;

  renderChart(mode, labels, data, labelText);
}

/* Render chart efficiently (update datasets instead of recreating) */
function renderChart(type, labels, data, label){
  // decide orientation: if many labels, use horizontal (y-axis)
  const useHorizontal = (type === 'bar' && labels.length > 4);
  chart.options.indexAxis = useHorizontal ? 'y' : 'x';

  // adjust bar thickness depending on number of items
  const maxBar = labels.length <= 5 ? 64 : (labels.length <= 10 ? 44 : 36);
  chart.options.elements.bar.maxBarThickness = maxBar;

  // update color palette
  const palette = [
    '#3b82f6','#06b6d4','#10b981','#f59e0b','#ef4444','#a78bfa','#f97316','#ec4899','#60a5fa','#34d399'
  ];

  // update config
  chart.config.type = type;
  chart.data.labels = labels;
  chart.data.datasets = [{
    label: label || 'Valores',
    data: data,
    backgroundColor: type === 'pie' ? palette.slice(0, labels.length) : '#2563eb',
    borderColor: type === 'pie' ? '#fff' : 'transparent',
    borderWidth: type === 'pie' ? 1 : 0
  }];
  chart.update();
}

/* Apply filter (client-side) */
function applyFilter(){
  const field = selectFilterField.value;
  const val = selectFilterValue.value;
  let docs = lastLoadedDocs;
  if (field && val !== '') docs = docs.filter(d => String(d.data[field]) === String(val));
  renderTop5(docs);
  updateSummary(docs);
  // For the chart, temporarily use filtered docs: create a small snapshot, update chart from it
  const prev = lastLoadedDocs;
  lastLoadedDocs = docs;
  updateChartFromDataDebounced();
  lastLoadedDocs = prev;
}

/* Clear filter */
function clearFilter(){
  selectFilterValue.value = '';
  renderTop5(lastLoadedDocs);
  updateSummary(lastLoadedDocs);
  updateChartFromDataDebounced();
}

/* Export CSV */
function exportCSV(){
  const keys = collectKeys(lastLoadedDocs);
  const rows = [keys.map(k => k==='id'?'ID Documento':k.replace(/_/g,' '))];
  // consider applied filter
  const field = selectFilterField.value, val = selectFilterValue.value;
  let docs = lastLoadedDocs;
  if (field && val !== '') docs = docs.filter(d => String(d.data[field]) === String(val));
  docs.forEach(d => {
    rows.push(keys.map(k => {
      if (k === 'id') return d.id;
      const v = d.data[k];
      return v === undefined || v === null ? '' : String(v);
    }));
  });
  const csv = rows.map(r=>r.map(c=>`"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = `${currentCollection || 'export'}.csv`; a.click(); URL.revokeObjectURL(url);
}

/* Export chart PNG */
function exportChartPNG(){
  // force light background for export
  const url = chart.toBase64Image('image/png', 1);
  const a = document.createElement('a'); a.href = url; a.download = `${currentCollection || 'chart'}.png`; a.click();
}

/* Utilities */
function escapeHtml(s){ return String(s).replace(/[&<>"']/g, m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }
function showError(msg){ errorLog.classList.remove('hidden'); const li=document.createElement('li'); li.textContent=msg; errorList.appendChild(li); console.error(msg); }
