const SUPABASE_URL = "https://woiwusrwbrsrabswjxal.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdWIiLCJyZWYiOiJ3b2l3dXNy d2Jyc3JhYnN3anlhbCIsInJvbGUiOiJhbm9uIiwiaWF0IjoxNzk1Njg0MDY1LCJleHAiOjIxMTEyNjAwNjV9.NIRo5YW2EeHYv5JvWRn8jhjsDIKrjcXKFSOqdqi04yE".replaceAll(" ","");
const client = window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
const $ = s => document.querySelector(s);
let currentOrders = [];
let selectedOrder = null;
const money = n => new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(n)||0);
const date = v => v ? new Date(v).toLocaleString("id-ID",{dateStyle:"medium",timeStyle:"short"}) : "—";
const esc = v => String(v ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

function showLoggedIn(session) {
  $("#login-panel").hidden = !!session;
  $("#dashboard-panel").hidden = !session;
  $("#logout-button").hidden = !session;
}
async function callAdminFunction(name,body) {
  const {data:{session}} = await client.auth.getSession();
  if (!session) throw new Error("Sesi berakhir. Silakan masuk kembali.");
  const response = await fetch(SUPABASE_URL+"/functions/v1/"+name,{
    method:body ? "POST":"GET",
    headers:{"Content-Type":"application/json","apikey":SUPABASE_ANON_KEY,"Authorization":"Bearer "+session.access_token},
    body:body ? JSON.stringify(body):undefined
  });
  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(result.error || "Permintaan gagal.");
  return result;
}
async function loadOrders() {
  $("#dashboard-message").textContent = "Memuat daftar pesanan…";
  $("#refresh-button").disabled = true;
  try {
    const result = await callAdminFunction("admin-orders");
    currentOrders = result.orders || [];
    $("#pending-count").textContent = currentOrders.length;
    $("#orders-list").innerHTML = currentOrders.length ? currentOrders.map(o=>`
      <article class="order-card">
        <div><h3>${esc(o.order_number)}</h3><p>${esc(o.customer_name)} · ${esc(o.customer_phone)}</p><p>${esc(o.regency_name)}, ${esc(o.province_name)} · ${date(o.created_at)}</p><strong>${money(o.total_amount)}</strong></div>
        <button class="button button-primary" data-open-order="${esc(o.id)}">Periksa Bukti</button>
      </article>`).join("") : '<div class="empty-state">Belum ada bukti pembayaran yang menunggu verifikasi.</div>';
    $("#dashboard-message").textContent = "";
  } catch(error) { $("#dashboard-message").textContent = error.message; }
  finally { $("#refresh-button").disabled = false; }
}
function openOrder(id) {
  selectedOrder = currentOrders.find(o=>o.id===id);
  if (!selectedOrder) return;
  const o=selectedOrder, p=o.payment||{};
  $("#dialog-order-number").textContent=o.order_number;
  $("#admin-note").value="";
  $("#action-message").textContent="";
  const items=(o.order_items||[]).map(i=>`<tr><td>${esc(i.product_name)}${i.variant_name ? "<br>"+esc(i.variant_name):""}</td><td>${i.quantity}</td><td>${money(i.line_total)}</td></tr>`).join("");
  const proof=p.proof_url ? (p.proof_url.toLowerCase().includes(".pdf") ? `<a class="proof-link" href="${esc(p.proof_url)}" target="_blank" rel="noopener">Buka bukti pembayaran (PDF)</a>` : `<a href="${esc(p.proof_url)}" target="_blank" rel="noopener"><img class="proof-preview" src="${esc(p.proof_url)}" alt="Bukti pembayaran"></a>`) : '<p class="message">File bukti tidak tersedia.</p>';
  $("#dialog-content").innerHTML=`
    <div class="detail-grid">
      <div class="detail-block"><small>PELANGGAN</small><strong>${esc(o.customer_name)}<br>${esc(o.customer_phone)}</strong></div>
      <div class="detail-block"><small>TOTAL TAGIHAN</small><strong>${money(o.total_amount)}</strong></div>
      <div class="detail-block"><small>ALAMAT</small><strong>${esc(o.full_address)}<br>${esc(o.district_name)}, ${esc(o.regency_name)}, ${esc(o.province_name)}</strong></div>
      <div class="detail-block"><small>PENGIRIMAN</small><strong>${esc(o.courier_name)} · ${esc(o.shipping_service_name)}</strong></div>
      <div class="detail-block"><small>SUBTOTAL PRODUK</small><strong>${money(o.subtotal)}</strong></div>
      <div class="detail-block"><small>ONGKOS KIRIM</small><strong>${money(o.shipping_fee)}</strong></div>
    </div>
    <table class="items-table"><thead><tr><th>Produk</th><th>Qty</th><th>Total</th></tr></thead><tbody>${items}</tbody></table>
    <div class="detail-block"><small>BUKTI DIUNGGAH · ${date(p.proof_uploaded_at)}</small>${proof}</div>`;
  $("#order-dialog").showModal();
}
async function decide(decision) {
  if (!selectedOrder) return;
  const label=decision==="approve"?"Terima pembayaran ini? Pastikan dana benar-benar masuk ke rekening/merchant.":"Tolak bukti pembayaran ini?";
  if (!confirm(label)) return;
  $("#approve-button").disabled=true;$("#reject-button").disabled=true;
  $("#action-message").textContent="Menyimpan keputusan…";
  try {
    const result=await callAdminFunction("admin-payment-action",{order_id:selectedOrder.id,decision,note:$("#admin-note").value.trim()});
    $("#action-message").textContent=result.message;
    await loadOrders();
    setTimeout(()=>$("#order-dialog").close(),650);
  } catch(error) { $("#action-message").textContent=error.message; }
  finally { $("#approve-button").disabled=false;$("#reject-button").disabled=false; }
}
$("#login-form").addEventListener("submit",async e=>{
  e.preventDefault();$("#login-message").textContent="Memeriksa akun…";
  const {error}=await client.auth.signInWithPassword({email:$("#login-email").value.trim(),password:$("#login-password").value});
  if(error){$("#login-message").textContent="Email atau password tidak valid, atau akun belum diaktifkan.";return;}
  const {data:{session}}=await client.auth.getSession();
  const role=session?.user?.app_metadata?.role;
  if(role!=="admin"){await client.auth.signOut();$("#login-message").textContent="Akun berhasil masuk, tetapi belum memiliki hak akses admin.";return;}
  showLoggedIn(session);await loadOrders();
});
$("#logout-button").addEventListener("click",async()=>{await client.auth.signOut();showLoggedIn(null);});
$("#refresh-button").addEventListener("click",loadOrders);
$("#orders-list").addEventListener("click",e=>{const b=e.target.closest("[data-open-order]");if(b)openOrder(b.dataset.openOrder);});
$("#close-dialog").addEventListener("click",()=>$("#order-dialog").close());
$("#approve-button").addEventListener("click",()=>decide("approve"));
$("#reject-button").addEventListener("click",()=>decide("reject"));
client.auth.onAuthStateChange((_event,session)=>{
  if(!session){showLoggedIn(null);return;}
  if(session.user.app_metadata?.role==="admin"){showLoggedIn(session);loadOrders();}
});
(async()=>{const {data:{session}}=await client.auth.getSession();if(session?.user?.app_metadata?.role==="admin"){showLoggedIn(session);await loadOrders();}else if(session){await client.auth.signOut();}})();