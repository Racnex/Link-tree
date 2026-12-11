const DATA_URL = "data/mods.json";
const STORAGE_KEY = "nexDirectoryMods";
const FALLBACK_IMAGE = "assets/mods/test.png";
let mods = [];

const $ = (id) => document.getElementById(id);
const escapeHTML = (value="") => String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const imagePath = (path) => path || FALLBACK_IMAGE;

async function loadMods() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try { mods = JSON.parse(saved); if (!Array.isArray(mods)) mods = []; }
    catch { mods = []; }
  } else {
    try {
      const response = await fetch(DATA_URL);
      if (!response.ok) throw new Error("Could not load JSON");
      const data = await response.json();
      mods = Array.isArray(data.mods) ? data.mods : [];
    } catch {
      mods = [];
      showToast("Open through a local server to load the starter JSON.");
    }
  }
  renderMods();
}
function saveMods() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(mods, null, 2));
  renderMods();
}
function renderMods(filter="") {
  const grid = $("modGrid");
  const term = filter.trim().toLowerCase();
  const visible = mods.filter(m => `${m.title} ${m.description}`.toLowerCase().includes(term));
  $("modCount").textContent = String(mods.length).padStart(2,"0");
  grid.innerHTML = visible.map((m) => `
    <article class="mod-card" tabindex="0" role="button" data-id="${escapeHTML(m.id)}" aria-label="View ${escapeHTML(m.title)}">
      <div class="card-image"><img src="${escapeHTML(imagePath(m.image))}" alt="${escapeHTML(m.title)} cover" onerror="this.src='${FALLBACK_IMAGE}'"></div>
      <div class="card-body"><div class="card-kicker">BEDROCK ADD-ON <span class="card-arrow">↗</span></div><h3>${escapeHTML(m.title)}</h3><p>${escapeHTML(m.description)}</p></div>
    </article>`).join("");
  $("emptyState").hidden = visible.length !== 0;
  grid.querySelectorAll(".mod-card").forEach(card => {
    const open = () => openDetails(card.dataset.id);
    card.addEventListener("click", open);
    card.addEventListener("keydown", e => { if(e.key==="Enter" || e.key===" ") {e.preventDefault();open();} });
  });
}
function openDetails(id) {
  const mod = mods.find(m => m.id === id); if (!mod) return;
  $("detailTitle").textContent = mod.title;
  $("detailDescription").textContent = mod.description;
  $("detailImage").src = imagePath(mod.image);
  $("detailImage").onerror = () => {$("detailImage").src = FALLBACK_IMAGE;};
  $("downloadLink").href = mod.link || "#";
  $("downloadLink").style.pointerEvents = mod.link ? "auto" : "none";
  $("detailModal").classList.add("open");
  $("detailModal").setAttribute("aria-hidden","false");
}
function closeModal(name) {
  const modal = $(name+"Modal"); modal.classList.remove("open"); modal.setAttribute("aria-hidden","true");
}
function showToast(message) {
  const toast = $("toast"); toast.textContent = message; toast.classList.add("show");
  clearTimeout(showToast.timer); showToast.timer = setTimeout(()=>toast.classList.remove("show"),2600);
}
$("searchInput").addEventListener("input", e => renderMods(e.target.value));
$("adminOpen").addEventListener("click", () => {$("adminModal").classList.add("open");$("adminModal").setAttribute("aria-hidden","false");});
document.querySelectorAll("[data-close]").forEach(el => el.addEventListener("click",()=>closeModal(el.dataset.close)));
document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeModal("detail");closeModal("admin");}});

$("loginForm").addEventListener("submit",e=>{
  e.preventDefault();
  // Aesthetic-only gate: any non-empty entry opens the panel.
  if (!$("passwordInput").value.trim()) return;
  $("loginView").hidden=true; $("dashboardView").hidden=false; $("passwordInput").value="";
  renderManageList();
});
document.querySelectorAll(".tab").forEach(tab=>tab.addEventListener("click",()=>{
  document.querySelectorAll(".tab").forEach(t=>t.classList.toggle("active",t===tab));
  document.querySelectorAll(".tab-content").forEach(p=>p.hidden=p.id!==`tab-${tab.dataset.tab}`);
  if(tab.dataset.tab==="manage") renderManageList();
}));
$("modForm").addEventListener("submit",e=>{
  e.preventDefault();
  const title=$("modTitle").value.trim(), description=$("modDescription").value.trim(), link=$("modLink").value.trim();
  mods.unshift({id:crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),title,description,link,image:FALLBACK_IMAGE});
  saveMods(); e.target.reset(); renderManageList(); showToast("Mod added to your directory.");
});
function renderManageList(){
  $("manageList").innerHTML = mods.length ? mods.map(m=>`<div class="manage-item"><img src="${escapeHTML(imagePath(m.image))}" onerror="this.src='${FALLBACK_IMAGE}'" alt=""><div><strong>${escapeHTML(m.title)}</strong><small>${escapeHTML(m.link)}</small></div><button class="delete-button" data-delete="${escapeHTML(m.id)}">Delete</button></div>`).join("") : `<p class="muted">No mods in your collection yet.</p>`;
  $("manageList").querySelectorAll("[data-delete]").forEach(btn=>btn.addEventListener("click",()=>{
    if(!confirm("Delete this mod from the directory?")) return;
    mods=mods.filter(m=>m.id!==btn.dataset.delete); saveMods(); renderManageList(); showToast("Mod removed.");
  }));
}
$("exportButton").addEventListener("click",()=>{
  const blob=new Blob([JSON.stringify({mods},null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob); const a=document.createElement("a");a.href=url;a.download="nex-directory-mods.json";a.click();URL.revokeObjectURL(url);showToast("JSON database exported.");
});
$("importInput").addEventListener("change",async e=>{
  const file=e.target.files[0]; if(!file)return;
  try{
    const parsed=JSON.parse(await file.text()); const incoming=Array.isArray(parsed)?parsed:parsed.mods;
    if(!Array.isArray(incoming)) throw new Error("Expected a mods array");
    mods=incoming.map((m,i)=>({id:m.id||`import-${Date.now()}-${i}`,title:String(m.title||"Untitled mod"),description:String(m.description||""),link:String(m.link||""),image:m.image||FALLBACK_IMAGE}));
    saveMods();renderManageList();showToast("JSON database imported.");
  }catch(err){showToast("Import failed: invalid Nex Directory JSON.");}
  e.target.value="";
});
$("resetButton").addEventListener("click",async()=>{
  if(!confirm("Replace browser data with the bundled starter JSON?"))return;
  localStorage.removeItem(STORAGE_KEY);
  try{const r=await fetch(DATA_URL);const d=await r.json();mods=Array.isArray(d.mods)?d.mods:[];renderMods();renderManageList();showToast("Starter data restored.");}
  catch{showToast("Could not read data/mods.json. Use a local server.");}
});
loadMods();
