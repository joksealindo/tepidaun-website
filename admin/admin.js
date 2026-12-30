const SUPABASE_URL="https://woiwusrwbrsrabswjxal.supabase.co";
const SUPABASE_PUBLISHABLE_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndvaXd1c3J3YnJzcmFic3dqeGFsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU2ODQwNjUsImV4cCI6MjExMTI2MDA2NX0.NIRo5YW2EeHYv5JvWRn8jhjsDIKrjcXKFSOqdqi04yE";
const client=window.supabase?.createClient ? window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY) : null;
const $=s=>document.querySelector(s);
const state={user:null,categories:[],products:[],imagePath:null,media:[],newMedia:[],variants:[],initialMediaPaths:[],initialVariantImagePaths:[]};
const money=n=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(n||0));
const slugify=s=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
function notify(msg){const t=$("#toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2600)}
function showLogin(message=""){$("#login-screen").hidden=false;$("#app-screen").hidden=true;$("#login-message").textContent=message}
function showApp(){ $("#login-screen").hidden=true;$("#app-screen").hidden=false;$("#signed-in-email").textContent=state.user?.email||"";$("#logout-button").hidden=false; }
async function verifyAdmin(session){
 if(!session?.user) return false;
 const {data:{user},error}=await client.auth.getUser();
 if(error||!user||user.app_metadata?.role!=="admin")return false;
 state.user=user;return true;
}
function showRecovery(message=""){
 $("#recovery-screen").hidden=false;
 $("#login-screen").hidden=true;
 $("#app-screen").hidden=true;
 if(message) $("#recovery-message").textContent=message;
}
async function boot(){
 if(!client){showLogin("Layanan autentikasi tidak termuat. Periksa koneksi internet lalu muat ulang halaman.");return;}
 try {
  const hashParams=new URLSearchParams(window.location.hash.replace(/^#/,""));
  const recoveryFromLink=hashParams.get("type")==="recovery";
  if(recoveryFromLink) showRecovery("Tautan pemulihan terdeteksi. Silakan buat password baru.");
  const {data:{session},error}=await client.auth.getSession();
  if(recoveryFromLink){
   if(error) $("#recovery-message").textContent="Sesi pemulihan tidak dapat dibaca. Minta tautan reset password yang baru.";
   return;
  }
  if(!session || !await verifyAdmin(session)){ if(session) await client.auth.signOut(); showLogin(); return; }
  showApp();
  await loadCatalog();
 } catch(error) { showLogin("Pemeriksaan sesi gagal: "+(error?.message||"Kesalahan tidak diketahui.")); }
}
$("#recovery-form").addEventListener("submit",async e=>{
 e.preventDefault();
 const password=$("#new-password").value;
 if(password.length<8){$("#recovery-message").textContent="Password minimal 8 karakter.";return;}
 if(password!==$("#confirm-password").value){$("#recovery-message").textContent="Konfirmasi password belum sama.";return;}
 const button=e.submitter;
 if(button){button.disabled=true;button.textContent="Menyimpan…";}
 $("#recovery-message").textContent="Menyimpan password baru…";
 try {
  if(!client) throw new Error("Layanan autentikasi tidak termuat.");
  const {error}=await client.auth.updateUser({password});
  if(error) throw error;
  history.replaceState(null,document.title,window.location.pathname+window.location.search);
  $("#recovery-screen").hidden=true;
  showApp();await loadCatalog();notify("Password baru berhasil disimpan.");
 } catch(error) {
  $("#recovery-message").textContent="Belum berhasil: "+(error?.message||"Periksa tautan dan coba lagi.");
  if(button){button.disabled=false;button.textContent="Simpan password baru";}
 }
});
$("#login-form").addEventListener("submit",async e=>{
 e.preventDefault();
 const button=$("#login-form button[type=submit]");
 button.disabled=true;button.textContent="Memeriksa…";
 $("#login-message").textContent="Memeriksa akun…";
 try {
  if(!client) throw new Error("Layanan autentikasi tidak termuat. Muat ulang halaman.");
  const {data,error}=await client.auth.signInWithPassword({email:$("#email").value.trim(),password:$("#password").value});
  if(error) throw error;
  if(!await verifyAdmin(data.session)){await client.auth.signOut();showLogin("Password diterima, tetapi akun ini tidak memiliki hak administrator.");return;}
  showApp();await loadCatalog();
 } catch(error) {
  $("#login-message").textContent="Login gagal: "+(error?.message||"Periksa koneksi dan coba lagi.");
 } finally {button.disabled=false;button.textContent="Masuk ke dashboard";}
});
$("#logout-button").addEventListener("click",async()=>{await client.auth.signOut();state.user=null;showLogin("Anda sudah keluar.")});
if(client) client.auth.onAuthStateChange((event,session)=>{
 if(event==="PASSWORD_RECOVERY") showRecovery("Tautan valid. Silakan buat password baru.");
 if(event==="SIGNED_OUT"){state.user=null;showLogin()}
});
function openView(name){
 document.querySelectorAll(".view").forEach(v=>v.hidden=true);
 $("#view-"+name).hidden=false;
 document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===name));
 $("#page-title").textContent=({overview:"Ringkasan",tepinatura:"Tepinatura",payments:"Verifikasi Pembayaran",orders:"Pesanan",navikita:"NAVIKITA","navikita-media":"NAVIKITA · Tampilan","navikita-events":"NAVIKITA · Katalog Event","navikita-monitoring":"Monitoring Peserta"})[name]||"Dashboard";
 if(name==="tepinatura")renderProducts();
 if(name==="payments")loadPaymentOrders();
 if(name==="orders")loadOrders();
 if(name==="navikita"&&!navikitaState.mountains.length)navikitaLoadMountains();
 if(name==="navikita-media")loadNavikitaAppMedia();
 if(name==="navikita-events")navikitaLoadEvents();
 if(name==="navikita-monitoring")loadLiveMonitoring();
}
document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>openView(b.dataset.view)));
document.querySelectorAll("[data-open]").forEach(b=>b.addEventListener("click",()=>openView(b.dataset.open)));
async function loadCatalog(){
 const categorySelect=$("#product-category");
 const filter=$("#category-filter");
 categorySelect.innerHTML='<option value="">Memuat kategori…</option>';
 filter.innerHTML='<option value="">Semua kategori</option>';
 const cats=await client.from("product_categories")
  .select("id,name,sort_order,is_active")
  .eq("is_active",true)
  .order("sort_order");
 const fallbackCategories=[
  {id:"aae1b87a-916d-498a-b454-42578424cefc",name:"Hasil Alam",sort_order:1},
  {id:"72cbb5d2-7a15-41f8-80a0-35b8384bb2f7",name:"Kebutuhan Tanam",sort_order:2},
  {id:"b4093078-00e7-45e9-85b4-f0fefc1afab8",name:"Tanaman",sort_order:3},
  {id:"ccee38b8-8e99-4f04-a8b9-00bc7e731822",name:"Produk Pilihan",sort_order:4}
 ];
 if(cats.error || !cats.data?.length){
  state.categories=fallbackCategories;
  categorySelect.innerHTML='<option value="">Pilih kategori</option>'+state.categories.map(c=>'<option value="'+c.id+'">'+escapeHtml(c.name)+'</option>').join("");
  filter.innerHTML='<option value="">Semua kategori</option>'+state.categories.map(c=>'<option value="'+c.id+'">'+escapeHtml(c.name)+'</option>').join("");
  notify("Daftar kategori memakai data cadangan. "+(cats.error?.message||""));
 }else{
  state.categories=cats.data;
 }
 categorySelect.innerHTML='<option value="">Pilih kategori</option>'+state.categories.map(c=>'<option value="'+c.id+'">'+escapeHtml(c.name)+'</option>').join("");
 filter.innerHTML='<option value="">Semua kategori</option>'+state.categories.map(c=>'<option value="'+c.id+'">'+escapeHtml(c.name)+'</option>').join("");
 const prods=await client.from("products")
  .select("*,product_categories(name)")
  .order("sort_order")
  .order("created_at",{ascending:false});
 if(prods.error){
  state.products=[];
  notify("Kategori sudah dimuat, tetapi daftar produk gagal dimuat: "+prods.error.message);
 }else{
  state.products=prods.data||[];
 }
 $("#stat-total").textContent=state.products.length;
 $("#stat-published").textContent=state.products.filter(p=>p.is_published).length;
 $("#stat-draft").textContent=state.products.filter(p=>!p.is_published).length;
 renderProducts();
}
function escapeHtml(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function renderProducts(){
 const q=$("#product-search").value.toLowerCase(),cat=$("#category-filter").value,status=$("#status-filter").value;
 const rows=state.products.filter(p=>(!q||p.name.toLowerCase().includes(q))&&(!cat||p.category_id===cat)&&(!status||(status==="published" ? p.is_published:!p.is_published)));
 $("#product-list").innerHTML=rows.length?rows.map(p=>{
  const image=p.image_path?client.storage.from("product-images").getPublicUrl(p.image_path).data.publicUrl:"";
  return '<article class="product-row"><img class="product-thumb" src="'+(image||"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='80'%3E%3Crect width='100%25' height='100%25' fill='%23eeede8'/%3E%3C/svg%3E")+'" alt=""><div><div class="product-name">'+escapeHtml(p.name)+'</div><div class="product-meta">'+escapeHtml(p.product_categories?.name||"Kategori")+' · Stok '+p.stock+'</div></div><div class="product-price">'+money(p.price)+'</div><span class="status '+(p.is_published?"live":"")+'">'+(p.is_published?"Ditampilkan":"Draft")+'</span><div class="row-actions"><button class="small-button" data-edit="'+p.id+'">Edit</button><button class="small-button delete" data-delete="'+p.id+'">Hapus</button></div></article>'
 }).join(""):'<div class="empty-list">Belum ada produk. Klik “Tambah produk” untuk mulai mengisi katalog.</div>';
 document.querySelectorAll("[data-edit]").forEach(b=>b.addEventListener("click",()=>editProduct(b.dataset.edit)));
 document.querySelectorAll("[data-delete]").forEach(b=>b.addEventListener("click",()=>deleteProduct(b.dataset.delete)));
}
$("#product-search").addEventListener("input",renderProducts);$("#category-filter").addEventListener("change",renderProducts);$("#status-filter").addEventListener("change",renderProducts);
function resetForm(){
 $("#product-form").reset();$("#product-id").value="";$("#form-message").textContent="";
 state.imagePath=null;state.media=[];state.newMedia=[];state.variants=[];state.initialMediaPaths=[];state.initialVariantImagePaths=[];
 $("#media-list").innerHTML='<p class="muted">Belum ada media. Anda bisa menambahkan hingga 5 foto/video.</p>';
 $("#variant-list").innerHTML='<p class="muted">Belum ada variasi. Produk tanpa variasi menggunakan harga dan stok utama.</p>';
 $("#media-count").textContent="0/5";$("#dialog-title").textContent="Tambah produk";updateVariantMode();
}
function openProductDialog(){resetForm();$("#product-dialog").showModal()}
$("#add-product").addEventListener("click",openProductDialog);
$("#close-dialog").addEventListener("click",()=>$("#product-dialog").close());
$("#cancel-dialog").addEventListener("click",()=>$("#product-dialog").close());
async function editProduct(id){
 const p=state.products.find(x=>x.id===id);if(!p)return;resetForm();
 $("#dialog-title").textContent="Edit produk";$("#product-id").value=p.id;$("#product-name").value=p.name;$("#product-seo-title").value=p.seo_title||"";
 $("#product-category").value=p.category_id;$("#product-sku").value=p.sku||"";$("#product-price").value=p.price;
 $("#product-stock").value=p.stock;$("#product-order").value=p.sort_order??"";$("#product-weight").value=p.weight_grams||"";
 $("#product-description").value=p.description||"";$("#product-published").checked=p.is_published;state.imagePath=p.image_path;
 const [mediaResult,variantResult]=await Promise.all([
  client.from("product_media").select("*").eq("product_id",id).order("sort_order"),
  client.from("product_variants").select("*").eq("product_id",id).order("sort_order")
 ]);
 if(mediaResult.error)throw mediaResult.error;
 state.media=mediaResult.data||[];
 if(!state.media.length&&p.image_path)state.media=[{id:null,media_type:"image",media_path:p.image_path,sort_order:0,legacy:true}];
 state.initialMediaPaths=state.media.map(m=>m.media_path).filter(Boolean);
 if(variantResult.error)throw variantResult.error;
 state.variants=(variantResult.data||[]).map(v=>({...v,imageFile:null,imagePreviewUrl:null}));
 state.initialVariantImagePaths=state.variants.map(v=>v.image_path).filter(Boolean);
 $("#variant-option-name").value=state.variants[0]?.option_name||"";
 updateVariantMode();renderMediaList();renderVariants();
 $("#product-dialog").showModal();
}
function mediaUrl(path){return client.storage.from("product-images").getPublicUrl(path).data.publicUrl}
function renderMediaList(){
 const all=state.media;
 $("#media-count").textContent=all.length+"/5";
 if(!all.length){$("#media-list").innerHTML='<p class="muted">Belum ada media. Anda bisa menambahkan hingga 5 foto/video.</p>';return}
 $("#media-list").innerHTML=all.map((m,i)=>{
  const url=m.previewUrl||(m.media_path?mediaUrl(m.media_path):"");
  const video=m.media_type==="video";
  const thumb=video?'<div class="media-thumb media-video">▶</div>':'<img class="media-thumb" src="'+url+'" alt="">';
  return '<div class="media-item">'+thumb+'<div><strong>Media '+(i+1)+'</strong><div class="media-kind">'+(video?"Video":"Foto")+(m.legacy?" · media lama":"")+'</div></div><div class="media-actions"><button type="button" data-media-up="'+i+'" '+(i===0?'disabled':'')+'>↑</button><button type="button" data-media-down="'+i+'" '+(i===all.length-1?'disabled':'')+'>↓</button><button type="button" class="remove-media" data-media-remove="'+i+'">Hapus</button></div></div>';
 }).join("");
}
$("#product-media-files").addEventListener("change",e=>{
 const files=Array.from(e.target.files||[]);
 for(const file of files){
  if(state.media.length>=5){$("#form-message").textContent="Maksimal 5 media per produk.";break}
  if(file.size>50*1024*1024){$("#form-message").textContent="Ukuran setiap media maksimal 50 MB.";continue}
  const isImage=["image/jpeg","image/png","image/webp"].includes(file.type);
  const isVideo=["video/mp4","video/webm"].includes(file.type);
  if(!isImage&&!isVideo){$("#form-message").textContent="Format media harus JPG, PNG, WebP, MP4, atau WebM.";continue}
  state.media.push({file,media_type:isVideo?"video":"image",previewUrl:URL.createObjectURL(file),media_path:null});
 }
 e.target.value="";renderMediaList();
});
$("#media-list").addEventListener("click",e=>{
 const up=e.target.closest("[data-media-up]"),down=e.target.closest("[data-media-down]"),remove=e.target.closest("[data-media-remove]");
 const all=state.media;
 if(up||down){
  const i=Number((up||down).dataset[up?"mediaUp":"mediaDown"]),j=i+(up?-1:1);
  if(j<0||j>=all.length)return;
  [all[i],all[j]]=[all[j],all[i]];
  state.media=all;renderMediaList();
 }else if(remove){
  const i=Number(remove.dataset.mediaRemove),m=all[i];
  if(m?.previewUrl)URL.revokeObjectURL(m.previewUrl);
  state.media=state.media.filter(x=>x!==m);
  renderMediaList();
 }
});
function updateVariantMode(){
 const active=state.variants.length>0;
 ["sku","price","stock","weight"].forEach(key=>{const input=$("#product-"+key),wrap=$("#"+key+"-field");input.disabled=active;if(wrap)wrap.classList.toggle("field-disabled",active)});
 $("#variant-option-name").disabled=!active;
 $("#variant-option-name").parentElement.classList.toggle("field-disabled",!active);
}
function renderVariants(){
 const list=$("#variant-list");
 if(!state.variants.length){list.innerHTML='<p class="muted">Belum ada variasi. Produk tanpa variasi menggunakan harga dan stok utama.</p>';updateVariantMode();return}
 list.innerHTML=state.variants.map((v,i)=>'<div class="variant-row" data-variant-row="'+i+'">'+
  '<label class="variant-value">Nama pilihan<input data-variant-field="option_value" value="'+escapeHtml(v.option_value||"")+'" placeholder="Misalnya: 150 gram"></label>'+
  '<label>Harga (Rp)<input data-variant-field="price" type="number" min="0" step="1" value="'+Number(v.price||0)+'"></label>'+
  '<label>Stok<input data-variant-field="stock" type="number" min="0" step="1" value="'+Number(v.stock||0)+'"></label>'+
  '<label>Berat (gram)<input data-variant-field="weight_grams" type="number" min="1" step="1" value="'+(v.weight_grams??'')+'" placeholder="Gram" required></label>'+
  '<label class="variant-image-field">Gambar pilihan<div class="variant-image-control">'+(v.imagePreviewUrl||v.image_path?'<img class="variant-thumb" src="'+(v.imagePreviewUrl||mediaUrl(v.image_path))+'" alt="Thumbnail variasi">':'<div class="variant-thumb variant-thumb-empty">＋</div>')+'<div><input data-variant-image type="file" accept="image/jpeg,image/png,image/webp"><span class="variant-image-note">'+(v.imageFile?"Gambar baru dipilih":v.image_path?"Gambar tersimpan":"Opsional")+'</span></div></div></label>'+
  '<label class="variant-active"><input data-variant-field="is_active" type="checkbox" '+(v.is_active!==false?"checked":"")+'> Aktif</label>'+
  '<button type="button" class="small-button remove-variant" data-variant-remove="'+i+'">Hapus</button></div>').join("");
}
$("#add-variant").addEventListener("click",()=>{
 if(state.variants.length>=30){$("#form-message").textContent="Maksimal 30 pilihan variasi.";return}
 state.variants.push({option_value:"",price:Number($("#product-price").value||0),stock:Number($("#product-stock").value||0),weight_grams:null,image_path:null,imageFile:null,is_active:true,sort_order:state.variants.length});
 renderVariants();updateVariantMode();
});
$("#variant-list").addEventListener("input",e=>{
 const row=e.target.closest("[data-variant-row]");if(!row)return;
 const v=state.variants[Number(row.dataset.variantRow)],field=e.target.dataset.variantField;if(!field)return;
 v[field]=e.target.type==="checkbox"?e.target.checked:e.target.type==="number"?Number(e.target.value):e.target.value;
});
$("#variant-list").addEventListener("change",e=>{
 const row=e.target.closest("[data-variant-row]");if(!row||!e.target.matches("[data-variant-image]"))return;
 const v=state.variants[Number(row.dataset.variantRow)],file=e.target.files[0];if(!file)return;
 if(file.size>5*1024*1024){$("#form-message").textContent="Gambar variasi maksimal 5 MB.";e.target.value="";return}
 if(!["image/jpeg","image/png","image/webp"].includes(file.type)){$("#form-message").textContent="Gambar variasi harus JPG, PNG, atau WebP.";e.target.value="";return}
 if(v.imagePreviewUrl)URL.revokeObjectURL(v.imagePreviewUrl);v.imageFile=file;v.imagePreviewUrl=URL.createObjectURL(file);renderVariants();
});
$("#variant-list").addEventListener("click",e=>{
 const b=e.target.closest("[data-variant-remove]");if(!b)return;
 const removed=state.variants.splice(Number(b.dataset.variantRemove),1)[0];if(removed?.imagePreviewUrl)URL.revokeObjectURL(removed.imagePreviewUrl);renderVariants();updateVariantMode();
});

async function deleteProduct(id){
 const p=state.products.find(x=>x.id===id);if(!p||!confirm('Hapus produk "'+p.name+'"? Tindakan ini tidak dapat dibatalkan.'))return;
 const [media,variants]=await Promise.all([
  client.from("product_media").select("media_path").eq("product_id",id),
  client.from("product_variants").select("image_path").eq("product_id",id)
 ]);
 const {error}=await client.from("products").delete().eq("id",id);
 if(error){notify("Produk belum dapat dihapus: "+error.message);return}
 const paths=[p.image_path,...(media.data||[]).map(x=>x.media_path),...(variants.data||[]).map(x=>x.image_path)].filter(Boolean);
 if(paths.length)await client.storage.from("product-images").remove([...new Set(paths)]);
 notify("Produk berhasil dihapus.");await loadCatalog();
}
$("#product-form").addEventListener("submit",async e=>{
 e.preventDefault();const save=$("#save-product");save.disabled=true;save.textContent="Menyimpan…";$("#form-message").textContent="";
 try{
  const name=$("#product-name").value.trim(),category_id=$("#product-category").value,id=$("#product-id").value||null;
  const weightGrams=Number($("#product-weight").value);
  if(!state.variants.length&&(!Number.isInteger(weightGrams)||weightGrams<1))throw new Error("Masukkan berat produk dalam gram (minimal 1 gram).");
  if(!category_id)throw new Error("Pilih kategori produk terlebih dahulu.");
  const optionName=$("#variant-option-name").value.trim();
  if(state.variants.length&&!optionName)throw new Error("Isi nama variasi, misalnya Warna atau Berat.");
  if(state.variants.some(v=>!String(v.option_value||"").trim()))throw new Error("Lengkapi nama setiap pilihan variasi.");
  if(state.variants.some(v=>!Number.isInteger(Number(v.weight_grams))||Number(v.weight_grams)<1))throw new Error("Masukkan berat setiap variasi dalam gram (minimal 1 gram).");
  let uploadedMedia=[...state.media];
  for(const m of uploadedMedia.filter(item=>item.file)){
   const file=m.file,ext=file.name.split(".").pop().toLowerCase(),path=Date.now()+"-"+Math.random().toString(36).slice(2,8)+"-"+slugify(name)+"."+ext;
   const {error:uploadError}=await client.storage.from("product-images").upload(path,file,{upsert:false,contentType:file.type});
   if(uploadError)throw uploadError;
   m.media_path=path;m.file=null;
  }
  let variantsToSave=[];
  for(let i=0;i<state.variants.length;i++){
   const v=state.variants[i];let image_path=v.image_path||null;
   if(v.imageFile){
    const file=v.imageFile,ext=file.name.split(".").pop().toLowerCase(),path=Date.now()+"-variant-"+Math.random().toString(36).slice(2,8)+"."+ext;
    const {error:uploadError}=await client.storage.from("product-images").upload(path,file,{upsert:false,contentType:file.type});
    if(uploadError)throw uploadError;image_path=path;
   }
   variantsToSave.push({option_name:optionName,option_value:String(v.option_value).trim(),price:Number(v.price||0),stock:Number(v.stock||0),weight_grams:Number(v.weight_grams),image_path,is_active:v.is_active!==false,sort_order:i});
  }
  const firstImage=uploadedMedia.find(m=>m.media_type==="image");
  const hasVariants=variantsToSave.length>0;
  const record={category_id,name,seo_title:$("#product-seo-title").value.trim()||null,slug:slugify(name)+(id?"-"+id.slice(0,6):""),sku:hasVariants?null:($("#product-sku").value.trim()||null),description:$("#product-description").value.trim()||null,price:hasVariants?0:Number($("#product-price").value),stock:hasVariants?0:Number($("#product-stock").value),weight_grams:hasVariants?0:weightGrams,image_path:firstImage?.media_path||null,is_published:$("#product-published").checked,sort_order:Number($("#product-order").value||0)};
  let productId=id;
  if(id){
   const result=await client.from("products").update(record).eq("id",id).select("id").single();
   if(result.error)throw result.error;
  }else{
   const result=await client.from("products").insert(record).select("id").single();
   if(result.error)throw result.error;productId=result.data.id;
  }
  const {error:clearMediaError}=await client.from("product_media").delete().eq("product_id",productId);
  if(clearMediaError)throw clearMediaError;
  if(uploadedMedia.length){
   const rows=uploadedMedia.map((m,i)=>({product_id:productId,media_type:m.media_type,media_path:m.media_path,sort_order:i}));
   const {error}=await client.from("product_media").insert(rows);if(error)throw error;
  }
  const {error:clearVariantError}=await client.from("product_variants").delete().eq("product_id",productId);
  if(clearVariantError)throw clearVariantError;
  if(variantsToSave.length){
   const {error}=await client.from("product_variants").insert(variantsToSave.map(v=>({...v,product_id:productId})));
   if(error)throw error;
  }
  const retainedPaths=new Set([...uploadedMedia.map(m=>m.media_path),...variantsToSave.map(v=>v.image_path)].filter(Boolean));
  const oldPaths=[...state.initialMediaPaths,...state.initialVariantImagePaths].filter(path=>!retainedPaths.has(path));
  if(oldPaths.length)await client.storage.from("product-images").remove([...new Set(oldPaths)]);
  $("#product-dialog").close();notify("Produk, galeri, dan variasi berhasil disimpan.");await loadCatalog();
 }catch(err){$("#form-message").textContent=err?.message||"Belum berhasil disimpan. Periksa data dan koneksi, lalu coba lagi."}
 finally{save.disabled=false;save.textContent="Simpan produk"}
});
boot();

$("#forgot-password").addEventListener("click",async()=>{
  const email=$("#email").value.trim();
  if(!email){$("#login-message").textContent="Masukkan alamat email akun admin terlebih dahulu.";$("#email").focus();return;}
  const button=$("#forgot-password");button.disabled=true;button.textContent="Mengirim tautan…";
  try {
    if(!client) throw new Error("Layanan autentikasi tidak termuat. Muat ulang halaman.");
    const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+window.location.pathname});
    if(error) throw error;
    $("#login-message").textContent="Permintaan reset diproses. Periksa kotak masuk dan folder spam email Anda.";
  } catch(error) {
    $("#login-message").textContent="Reset password gagal: "+(error?.message||"Periksa koneksi dan coba lagi.");
  } finally {
    button.disabled=false;button.textContent="Lupa password?";
  }
});

// Verifikasi pembayaran Tepinatura
let paymentOrders=[];
let selectedPaymentOrder=null;
function paymentDate(v){return v?new Date(v).toLocaleString("id-ID",{dateStyle:"medium",timeStyle:"short"}):"—"}
async function callPaymentAdmin(name,body){
 const {data:{session}}=await client.auth.getSession();
 if(!session)throw new Error("Sesi admin berakhir. Silakan masuk kembali.");
 const response=await fetch(SUPABASE_URL+"/functions/v1/"+name,{method:body?"POST":"GET",headers:{"Content-Type":"application/json","apikey":SUPABASE_PUBLISHABLE_KEY,"Authorization":"Bearer "+session.access_token},body:body?JSON.stringify(body):undefined});
 const result=await response.json();if(!response.ok||!result.success)throw new Error(result.error||"Permintaan gagal.");return result;
}
async function loadPaymentOrders(){
 const box=$("#payment-list");if(!box)return;box.innerHTML='<div class="loading">Memuat pesanan…</div>';$("#payment-message").textContent="";$("#refresh-payments").disabled=true;
 try{
  const result=await callPaymentAdmin("admin-orders");paymentOrders=result.orders||[];$("#payment-pending-count").textContent=paymentOrders.length;
  box.innerHTML=paymentOrders.length?paymentOrders.map(o=>'<article class="product-row payment-order-row"><div><div class="product-name">'+escapeHtml(o.order_number)+'</div><div class="product-meta">'+escapeHtml(o.customer_name)+' · '+escapeHtml(o.customer_phone)+'<br>'+escapeHtml(o.regency_name||"")+', '+escapeHtml(o.province_name||"")+' · '+paymentDate(o.created_at)+'</div></div><div class="product-price">'+money(o.total_amount)+'</div><span class="status">Menunggu</span><div class="row-actions"><button class="small-button" data-review-payment="'+o.id+'">Periksa bukti</button></div></article>').join(""):'<div class="empty-list">Tidak ada pembayaran yang menunggu verifikasi.</div>';
 }catch(e){box.innerHTML='<div class="empty-list">Daftar pembayaran belum dapat dimuat.</div>';$("#payment-message").textContent=e.message;}
 finally{$("#refresh-payments").disabled=false;}
}
function reviewPayment(id){
 selectedPaymentOrder=paymentOrders.find(o=>o.id===id);if(!selectedPaymentOrder)return;const o=selectedPaymentOrder,p=o.payment||{};
 $("#payment-dialog-title").textContent=o.order_number;$("#payment-admin-note").value="";$("#payment-action-message").textContent="";
 const items=(o.order_items||[]).map(i=>'<tr><td>'+escapeHtml(i.product_name)+(i.variant_name?'<br>'+escapeHtml(i.variant_name):'')+'</td><td>'+i.quantity+'</td><td>'+money(i.line_total)+'</td></tr>').join("");
 const proof=p.proof_url?(p.proof_url.toLowerCase().includes(".pdf")?'<a href="'+escapeHtml(p.proof_url)+'" target="_blank" rel="noopener">Buka bukti pembayaran (PDF)</a>':'<a href="'+escapeHtml(p.proof_url)+'" target="_blank" rel="noopener"><img class="payment-proof-image" src="'+escapeHtml(p.proof_url)+'" alt="Bukti pembayaran"></a>'):'<p class="muted">File bukti tidak tersedia.</p>';
 $("#payment-detail").innerHTML='<div class="payment-detail-grid"><div><small>PELANGGAN</small><strong>'+escapeHtml(o.customer_name)+'<br>'+escapeHtml(o.customer_phone)+'</strong></div><div><small>TOTAL TAGIHAN</small><strong>'+money(o.total_amount)+'</strong></div><div><small>ALAMAT</small><strong>'+escapeHtml(o.full_address)+'<br>'+escapeHtml(o.district_name)+', '+escapeHtml(o.regency_name)+', '+escapeHtml(o.province_name)+'</strong></div><div><small>PENGIRIMAN</small><strong>'+escapeHtml(o.courier_name)+' · '+escapeHtml(o.shipping_service_name)+'</strong></div></div><table class="payment-items-table"><thead><tr><th>Produk</th><th>Qty</th><th>Total</th></tr></thead><tbody>'+items+'</tbody></table><div class="payment-proof-wrap"><small>BUKTI DIUNGGAH · '+paymentDate(p.proof_uploaded_at)+'</small>'+proof+'</div>';
 $("#payment-dialog").showModal();
}
async function decidePayment(decision){
 if(!selectedPaymentOrder)return;
 const confirmText=decision==="approve"?"Pastikan dana benar-benar masuk ke rekening/merchant sebelum menerima pembayaran. Lanjutkan?":"Tolak bukti ini? Pelanggan dapat mengunggah ulang bukti pembayaran.";
 if(!confirm(confirmText))return;
 $("#approve-payment").disabled=true;$("#reject-payment").disabled=true;$("#payment-action-message").textContent="Menyimpan keputusan…";
 try{const r=await callPaymentAdmin("admin-payment-action",{order_id:selectedPaymentOrder.id,decision,note:$("#payment-admin-note").value.trim()});$("#payment-action-message").textContent=r.message;await loadPaymentOrders();setTimeout(()=>$("#payment-dialog").close(),650);}
 catch(e){$("#payment-action-message").textContent=e.message;}
 finally{$("#approve-payment").disabled=false;$("#reject-payment").disabled=false;}
}
$("#refresh-payments")?.addEventListener("click",loadPaymentOrders);
$("#payment-list")?.addEventListener("click",e=>{const b=e.target.closest("[data-review-payment]");if(b)reviewPayment(b.dataset.reviewPayment);});
$("#close-payment-dialog")?.addEventListener("click",()=>$("#payment-dialog").close());
$("#approve-payment")?.addEventListener("click",()=>decidePayment("approve"));
$("#reject-payment")?.addEventListener("click",()=>decidePayment("reject"));


// Penanganan pesanan: tahap awal, mulai proses
let managedOrders=[];
async function loadOrders(){
 const box=$("#orders-list");if(!box)return;
 box.innerHTML='<div class="loading">Memuat pesanan…</div>';$("#orders-message").textContent="";$("#refresh-orders").disabled=true;
 try{
  const result=await callPaymentAdmin("admin-order-processing");
  managedOrders=result.orders||[];
  const ready=managedOrders.filter(o=>o.order_status==="paid");
  const processing=managedOrders.filter(o=>o.order_status==="processing");
  const shipped=managedOrders.filter(o=>o.order_status==="shipped");
  $("#orders-ready-count").textContent=ready.length;
  $("#orders-processing-count").textContent=processing.length;
  $("#orders-shipped-count").textContent=shipped.length;
  box.innerHTML=managedOrders.length?managedOrders.map(o=>{
   const items=(o.order_items||[]).map(i=>escapeHtml(i.product_name)+(i.variant_name?" · "+escapeHtml(i.variant_name):"")+" × "+i.quantity).join("<br>");
   const isReady=o.order_status==="paid",isProcessing=o.order_status==="processing",isShipped=o.order_status==="shipped";
   const statusText=isReady?"Siap Diproses":isProcessing?"Sedang Diproses":"Dalam Pengiriman";
   const extra=isShipped?'<div class="product-meta">Kurir: '+escapeHtml(o.courier_name||"—")+'<br>Resi: <strong>'+escapeHtml(o.tracking_number||"—")+'</strong></div>':(isProcessing?'<div class="product-meta">Kurir: '+escapeHtml(o.courier_name||"—")+' · '+escapeHtml(o.shipping_service_name||"")+'</div>':'');
   const action=isReady?'<button class="small-button" data-start-order="'+o.id+'">Proses Pesanan</button>':isProcessing?'<button class="small-button" data-input-tracking="'+o.id+'">Input Resi</button>':'<span class="muted">Resi tersimpan</span>';
   return '<article class="product-row managed-order-row"><div><div class="product-name">'+escapeHtml(o.order_number)+'</div><div class="product-meta">'+escapeHtml(o.customer_name)+' · '+escapeHtml(o.customer_phone)+'<br>'+escapeHtml(o.regency_name||"")+', '+escapeHtml(o.province_name||"")+' · '+paymentDate(o.created_at)+'<br>'+items+'</div>'+extra+'</div><div class="product-price">'+money(o.total_amount)+'</div><span class="status '+(isReady?"":isShipped?"live":"")+'">'+statusText+'</span><div class="row-actions">'+action+'</div></article>';
  }).join(""):'<div class="empty-list">Belum ada pesanan yang perlu diproses.</div>';
 }catch(e){box.innerHTML='<div class="empty-list">Daftar pesanan belum dapat dimuat.</div>';$("#orders-message").textContent=e.message;}
 finally{$("#refresh-orders").disabled=false;}
}
async function startOrderProcessing(id){
 const order=managedOrders.find(o=>o.id===id);
 if(!order||order.order_status!=="paid")return;
 if(!confirm("Mulai proses pesanan "+order.order_number+"?"))return;
 const button=document.querySelector('[data-start-order="'+id+'"]');
 if(button){button.disabled=true;button.textContent="Menyimpan…";}
 $("#orders-message").textContent="Memperbarui status pesanan…";
 try{
  const result=await callPaymentAdmin("admin-order-processing",{order_id:id});
  $("#orders-message").textContent=result.message||"Pesanan berhasil diperbarui.";
  await loadOrders();
 }catch(e){
  $("#orders-message").textContent=e.message;
  if(button){button.disabled=false;button.textContent="Proses Pesanan";}
 }
}
async function inputOrderTracking(id){
 const order=managedOrders.find(o=>o.id===id);if(!order||order.order_status!=="processing")return;
 const tracking=prompt("Masukkan nomor resi untuk pesanan "+order.order_number+":");if(tracking===null)return;
 const clean=tracking.trim();if(!clean){alert("Nomor resi belum diisi.");return;}
 if(!confirm("Simpan nomor resi "+clean+" untuk pesanan "+order.order_number+" dan ubah status menjadi Dalam Pengiriman?"))return;
 const button=document.querySelector('[data-input-tracking="'+id+'"]');if(button){button.disabled=true;button.textContent="Menyimpan…";}
 $("#orders-message").textContent="Menyimpan nomor resi…";
 try{const result=await callPaymentAdmin("admin-order-processing",{order_id:id,tracking_number:clean});$("#orders-message").textContent=result.message||"Nomor resi tersimpan.";await loadOrders();}
 catch(e){$("#orders-message").textContent=e.message;if(button){button.disabled=false;button.textContent="Input Resi";}}
}

$("#refresh-orders")?.addEventListener("click",loadOrders);
$("#orders-list")?.addEventListener("click",e=>{const b=e.target.closest("[data-start-order]");if(b)startOrderProcessing(b.dataset.startOrder);const t=e.target.closest("[data-input-tracking]");if(t)inputOrderTracking(t.dataset.inputTracking);});



function navikitaOpenCatalogDialog(kind,record=null){
 const form=$("#navikita-catalog-form");form.reset();$("#navikita-catalog-kind").value=kind;$("#navikita-catalog-original-id").value=record?.id||"";
 $("#navikita-catalog-dialog-title").textContent=(record?"Edit ":"Tambah ")+(kind==="mountain"?"gunung":"jalur pendakian");
 document.querySelectorAll(".navikita-mountain-field").forEach(el=>el.hidden=kind!=="mountain");
 document.querySelectorAll(".navikita-route-field").forEach(el=>el.hidden=kind!=="route");
 $("#navikita-catalog-name").value=record?.name||"";
 $("#navikita-catalog-region").value=record?.region||"";$("#navikita-catalog-province").value=record?.province||"";
 navikitaCatalogThumbnailValue=record?.thumbnail||null;$("#navikita-catalog-thumbnail-file").value="";navikitaCatalogThumbnailFile=null;navikitaCatalogThumbnailPreviewUrl=null;renderNavikitaCatalogThumbnail(record?.thumbnail||"");
 $("#navikita-catalog-location").value=record?.location||"";
 navikitaCatalogGpxValue=record?.gpx_file||"";navikitaCatalogGpxFile=null;$("#navikita-catalog-gpx-file").value="";renderNavikitaCatalogGpx();$("#navikita-catalog-sort").value=record?.sort_order??0;
 $("#navikita-catalog-published").checked=record?!!record.is_published:true;$("#navikita-catalog-message").textContent="";
 $("#navikita-catalog-dialog").showModal();
}
function navikitaCatalogSlug(value){return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")}
let navikitaCatalogThumbnailFile=null,navikitaCatalogThumbnailPreviewUrl=null,navikitaCatalogThumbnailValue=null,navikitaCatalogGpxFile=null,navikitaCatalogGpxValue="";
function renderNavikitaCatalogThumbnail(url=""){
 const preview=$("#navikita-catalog-thumbnail-preview");if(!preview)return;
 const shown=navikitaCatalogThumbnailPreviewUrl||url;
 preview.innerHTML=shown?'<img src="'+escapeHtml(shown)+'" alt="Pratinjau thumbnail gunung">':'<span>Belum ada gambar</span>';
}
$("#navikita-catalog-thumbnail-file")?.addEventListener("change",()=>{
 const file=$("#navikita-catalog-thumbnail-file").files?.[0];if(!file)return;
 if(!/^image\/(jpeg|png|webp)$/.test(file.type)){notify("Format gambar harus JPG, PNG, atau WebP.");$("#navikita-catalog-thumbnail-file").value="";return}
 if(file.size>10*1024*1024){notify("Ukuran gambar maksimal 10 MB.");$("#navikita-catalog-thumbnail-file").value="";return}
 if(navikitaCatalogThumbnailPreviewUrl)URL.revokeObjectURL(navikitaCatalogThumbnailPreviewUrl);
 navikitaCatalogThumbnailFile=file;navikitaCatalogThumbnailPreviewUrl=URL.createObjectURL(file);renderNavikitaCatalogThumbnail();
});
function renderNavikitaCatalogGpx(){const el=$("#navikita-catalog-gpx-current");if(!el)return;el.textContent=navikitaCatalogGpxFile?"File dipilih: "+navikitaCatalogGpxFile.name:(navikitaCatalogGpxValue?"File saat ini: "+navikitaCatalogGpxValue.split("/").pop():"Belum ada file GPX.");}
$("#navikita-catalog-gpx-file")?.addEventListener("change",()=>{const file=$("#navikita-catalog-gpx-file").files?.[0];if(!file)return;if(!file.name.toLowerCase().endsWith(".gpx")){notify("Pilih file dengan ekstensi .gpx.");$("#navikita-catalog-gpx-file").value="";return}if(file.size>10*1024*1024){notify("Ukuran file GPX maksimal 10 MB.");$("#navikita-catalog-gpx-file").value="";return}navikitaCatalogGpxFile=file;renderNavikitaCatalogGpx();});
async function navikitaSaveCatalog(e){
 e.preventDefault();const kind=$("#navikita-catalog-kind").value,original=$("#navikita-catalog-original-id").value,name=$("#navikita-catalog-name").value.trim(),button=$("#navikita-catalog-save"),message=$("#navikita-catalog-message");
 if(!name){message.textContent="Nama wajib diisi.";return}
 button.disabled=true;button.textContent="Menyimpan…";message.textContent="Menyimpan data katalog…";
 try{
  const sort=Number($("#navikita-catalog-sort").value||0),published=$("#navikita-catalog-published").checked;
  let result;
  if(kind==="mountain"){
   const id=original||navikitaCatalogSlug(name);if(!id)throw new Error("ID gunung tidak valid.");
   let thumbnail=navikitaCatalogThumbnailValue;
   if(navikitaCatalogThumbnailFile){const file=navikitaCatalogThumbnailFile,ext=file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg",path="mountains/"+id+"-"+Date.now()+"."+ext;const {error:uploadError}=await client.storage.from(NAVIKITA_APP_MEDIA_BUCKET).upload(path,file,{contentType:file.type,cacheControl:"3600",upsert:false});if(uploadError)throw uploadError;thumbnail=client.storage.from(NAVIKITA_APP_MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;}
   const payload={id,name,region:$("#navikita-catalog-region").value.trim()||null,province:$("#navikita-catalog-province").value.trim()||null,country:"Indonesia",thumbnail,is_published:published,sort_order:sort,updated_at:new Date().toISOString()};
   result=await client.from("navikita_mountains").upsert(payload,{onConflict:"id"});
   if(result.error)throw result.error;
   await navikitaLoadMountains(id);navikitaCatalogThumbnailValue=thumbnail;navikitaCatalogThumbnailFile=null;if(navikitaCatalogThumbnailPreviewUrl)URL.revokeObjectURL(navikitaCatalogThumbnailPreviewUrl);navikitaCatalogThumbnailPreviewUrl=null;message.textContent="Data gunung berhasil disimpan.";
  }else{
   const mountainId=$("#navikita-mountain").value;if(!mountainId)throw new Error("Pilih gunung terlebih dahulu.");
   const id=original||navikitaCatalogSlug(name);if(!id)throw new Error("ID jalur tidak valid.");
   let gpx=navikitaCatalogGpxValue;if(navikitaCatalogGpxFile){const path="routes/"+mountainId+"/"+navikitaCatalogSlug(name)+".gpx";const gpxBody=new Blob([navikitaCatalogGpxFile],{type:"application/gpx+xml"});const {error:uploadError}=await client.storage.from(NAVIKITA_APP_MEDIA_BUCKET).upload(path,gpxBody,{contentType:"application/gpx+xml",cacheControl:"3600",upsert:true});if(uploadError)throw uploadError;gpx=client.storage.from(NAVIKITA_APP_MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;}
   if(!gpx||!gpx.toLowerCase().endsWith(".gpx"))throw new Error("Pilih file GPX terlebih dahulu.");
   const payload={id,mountain_id:mountainId,name,location:$("#navikita-catalog-location").value.trim()||null,gpx_file:gpx,status:"published",is_published:published,sort_order:sort,updated_at:new Date().toISOString()};
   // Update existing routes without touching legacy metadata columns; insert new routes with current fields only.
   result=original
     ? await client.from("navikita_routes").update(payload).eq("mountain_id",mountainId).eq("id",original)
     : await client.from("navikita_routes").insert(payload);
   if(result.error)throw result.error;
   await navikitaLoadRoutes(mountainId,id);message.textContent="Data jalur berhasil disimpan.";
  }
  notify(kind==="mountain"?"Data gunung tersimpan.":"Data jalur tersimpan.");setTimeout(()=>$("#navikita-catalog-dialog").close(),450);
 }catch(err){const detail=err?.message||String(err);message.textContent="GAGAL MENYIMPAN: "+detail;console.error("NAVIKITA event save failed:",err);notify("Gagal menyimpan event: "+detail)}
 finally{button.disabled=false;button.textContent="Simpan"}
}
async function navikitaDeleteCatalog(kind){
 const mountainId=$("#navikita-mountain").value,routeId=$("#navikita-route").value;
 if(kind==="mountain"){
  const m=navikitaState.mountains.find(x=>x.id===mountainId);if(!m)return;
  if(!confirm("Hapus "+m.name+" beserta seluruh data jalurnya? Konten waypoint terkait tidak ikut dihapus."))return;
  const {error}=await client.from("navikita_mountains").delete().eq("id",mountainId);if(error){notify("Gagal menghapus: "+error.message);return}
  $("#navikita-route").innerHTML='<option value="">Pilih gunung terlebih dahulu</option>';$("#navikita-route").disabled=true;navikitaState.routes=[];
  await navikitaLoadMountains();$("#navikita-waypoint-list").innerHTML='<div class="empty-list">Pilih gunung dan jalur untuk melihat waypoint.</div>';
 }else{
  const r=navikitaState.routes.find(x=>x.id===routeId);if(!r)return;
  if(!confirm("Hapus jalur "+r.name+"? Data konten waypoint pada jalur ini juga akan dihapus."))return;
  const {error:contentError}=await client.from("navikita_waypoint_contents").delete().eq("mountain_id",mountainId).eq("route_id",routeId);if(contentError){notify("Gagal menghapus konten waypoint: "+contentError.message);return}
  const {error}=await client.from("navikita_routes").delete().eq("mountain_id",mountainId).eq("id",routeId);if(error){notify("Gagal menghapus jalur: "+error.message);return}
  await navikitaLoadRoutes(mountainId);$("#navikita-waypoint-list").innerHTML='<div class="empty-list">Pilih jalur untuk memuat waypoint GPX.</div>';
 }
 navikitaUpdateCatalogButtons();notify(kind==="mountain"?"Gunung dihapus.":"Jalur dihapus.");
}
$("#navikita-add-mountain")?.addEventListener("click",()=>navikitaOpenCatalogDialog("mountain"));
$("#navikita-edit-mountain")?.addEventListener("click",()=>{const m=navikitaState.mountains.find(x=>x.id===$("#navikita-mountain").value);if(m)navikitaOpenCatalogDialog("mountain",m)});
$("#navikita-delete-mountain")?.addEventListener("click",()=>navikitaDeleteCatalog("mountain"));
$("#navikita-add-route")?.addEventListener("click",()=>navikitaOpenCatalogDialog("route"));
$("#navikita-edit-route")?.addEventListener("click",()=>{const r=navikitaState.routes.find(x=>x.id===$("#navikita-route").value);if(r)navikitaOpenCatalogDialog("route",r)});
$("#navikita-delete-route")?.addEventListener("click",()=>navikitaDeleteCatalog("route"));
$("#navikita-catalog-form")?.addEventListener("submit",navikitaSaveCatalog);
$("#navikita-catalog-close")?.addEventListener("click",()=>$("#navikita-catalog-dialog").close());
$("#navikita-catalog-cancel")?.addEventListener("click",()=>$("#navikita-catalog-dialog").close());

// NAVIKITA waypoint content manager
const NAVIKITA_CATALOG_BASE="https://raw.githubusercontent.com/joksealindo/navikita-maps/main/";
const navikitaState={mountains:[],routes:[],waypoints:[],contents:[],selected:null,images:[]};
function navikitaUpdateCatalogButtons(){
 const mountain=!!$("#navikita-mountain").value,route=!!$("#navikita-route").value;
 $("#navikita-edit-mountain").disabled=!mountain;$("#navikita-delete-mountain").disabled=!mountain;
 $("#navikita-add-route").disabled=!mountain;$("#navikita-edit-route").disabled=!route;$("#navikita-delete-route").disabled=!route;
}
async function navikitaLoadMountains(keepSelection=""){
 const sel=$("#navikita-mountain");if(!sel)return;sel.innerHTML='<option value="">Memuat gunung…</option>';
 try{
  const {data,error}=await client.from("navikita_mountains").select("*").order("sort_order").order("name");
  if(error)throw error;navikitaState.mountains=data||[];
  sel.innerHTML='<option value="">Pilih gunung</option>'+navikitaState.mountains.map(m=>'<option value="'+escapeHtml(m.id)+'">'+escapeHtml(m.name)+(m.is_published?"":" · Draft")+'</option>').join("");
  if(keepSelection&&navikitaState.mountains.some(m=>m.id===keepSelection)){sel.value=keepSelection;await navikitaLoadRoutes(keepSelection)}
  navikitaUpdateCatalogButtons();
 }catch(e){sel.innerHTML='<option value="">Gagal memuat katalog</option>';notify("Gagal memuat data gunung: "+e.message)}
}
async function navikitaLoadRoutes(mountainId,keepSelection=""){
 const sel=$("#navikita-route");sel.disabled=true;sel.innerHTML='<option value="">Memuat jalur…</option>';$("#navikita-waypoint-list").innerHTML='<div class="empty-list">Pilih jalur untuk melihat waypoint GPX.</div>';$("#navikita-editor-empty").hidden=false;$("#navikita-waypoint-form").hidden=true;
 if(!mountainId){sel.innerHTML='<option value="">Pilih gunung terlebih dahulu</option>';navikitaState.routes=[];navikitaUpdateCatalogButtons();return}
 try{
  const {data,error}=await client.from("navikita_routes").select("*").eq("mountain_id",mountainId).order("sort_order").order("name");
  if(error)throw error;navikitaState.routes=data||[];
  sel.innerHTML='<option value="">Pilih jalur pendakian</option>'+navikitaState.routes.map(r=>'<option value="'+escapeHtml(r.id)+'">'+escapeHtml(r.name)+(r.is_published?"":" · Draft")+'</option>').join("");sel.disabled=false;
  if(keepSelection&&navikitaState.routes.some(r=>r.id===keepSelection)){sel.value=keepSelection;await navikitaLoadWaypoints(keepSelection)}
  navikitaUpdateCatalogButtons();
 }catch(e){sel.innerHTML='<option value="">Gagal memuat jalur</option>';$("#navikita-waypoint-list").innerHTML='<div class="empty-list">'+escapeHtml(e.message)+'</div>';navikitaUpdateCatalogButtons()}
}

function waypointKey(w){return (w.name||"waypoint").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")+"_"+Number(w.lat).toFixed(6)+"_"+Number(w.lon).toFixed(6)}
async function navikitaLoadWaypoints(routeId){
 const mountainId=$("#navikita-mountain").value,route=navikitaState.routes.find(r=>r.id===routeId);if(!route)return;
 const box=$("#navikita-waypoint-list");box.innerHTML='<div class="loading">Membaca waypoint dari GPX…</div>';$("#navikita-editor-empty").hidden=false;$("#navikita-waypoint-form").hidden=true;
 try{const res=await fetch(NAVIKITA_CATALOG_BASE+route.gpx_file,{cache:"no-store"});if(!res.ok)throw new Error("File GPX tidak dapat dibaca.");const xml=new DOMParser().parseFromString(await res.text(),"application/xml");if(xml.querySelector("parsererror"))throw new Error("Format GPX tidak valid.");
 navikitaState.waypoints=[...xml.getElementsByTagNameNS("*","wpt")].map((w,i)=>{const name=w.getElementsByTagNameNS("*","name")[0]?.textContent?.trim()||("Waypoint "+(i+1));const lat=Number(w.getAttribute("lat")),lon=Number(w.getAttribute("lon"));return {name,lat,lon,key:waypointKey({name,lat,lon})}});
 const {data,error}=await client.from("navikita_waypoint_contents").select("*").eq("mountain_id",mountainId).eq("route_id",routeId);if(error)throw error;navikitaState.contents=data||[];
 $("#navikita-waypoint-count").textContent=navikitaState.waypoints.length+" waypoint ditemukan";
 box.innerHTML=navikitaState.waypoints.length?navikitaState.waypoints.map((w,i)=>{const c=navikitaState.contents.find(x=>x.waypoint_key===w.key);const ready=!!(c&&(c.description||c.image_paths?.length));return '<button type="button" class="navikita-waypoint-row" data-navikita-waypoint="'+i+'"><span class="navikita-waypoint-index">'+(i+1)+'</span><span class="navikita-waypoint-name">'+escapeHtml(w.name)+'<small>'+w.lat.toFixed(6)+', '+w.lon.toFixed(6)+'</small></span><span class="status '+(c?.is_published?"live":"")+'">'+(c?.is_published?"Tayang":ready?"Draft":"Kosong")+'</span></button>'}).join(""):'<div class="empty-list">Tidak ada waypoint (wpt) di file GPX ini.</div>';
 }catch(e){box.innerHTML='<div class="empty-list">Gagal membaca waypoint: '+escapeHtml(e.message)+'</div>'}
}
function navikitaRenderImages(){const box=$("#navikita-media-list");$("#navikita-media-count").textContent=navikitaState.images.length+"/3";box.innerHTML=navikitaState.images.length?navikitaState.images.map((p,i)=>'<div class="media-item"><img class="media-thumb" src="'+escapeHtml(client.storage.from("navikita-waypoints").getPublicUrl(p).data.publicUrl)+'" alt=""><div><strong>Foto '+(i+1)+'</strong><div class="media-kind">'+escapeHtml(p.split("/").pop())+'</div></div><div class="media-actions"><button type="button" data-navikita-remove-image="'+i+'" class="remove-media">Hapus</button></div></div>').join(""):'<p class="muted">Belum ada foto.</p>'}
function navikitaSelectWaypoint(index){const w=navikitaState.waypoints[index],mountainId=$("#navikita-mountain").value,routeId=$("#navikita-route").value,c=navikitaState.contents.find(x=>x.waypoint_key===w.key);navikitaState.selected={...w,mountainId,routeId};navikitaState.images=[...(c?.image_paths||[])];$("#navikita-content-id").value=c?.id||"";$("#navikita-waypoint-key").value=w.key;$("#navikita-waypoint-name").value=w.name;$("#navikita-latitude").value=w.lat;$("#navikita-longitude").value=w.lon;$("#navikita-editor-title").textContent=w.name;$("#navikita-editor-coords").textContent=w.lat.toFixed(6)+", "+w.lon.toFixed(6);$("#navikita-description").value=c?.description||"";$("#navikita-published").checked=!!c?.is_published;$("#navikita-editor-status").textContent=c?.is_published?"Tayang":c?"Draft":"Belum ada konten";$("#navikita-editor-empty").hidden=true;$("#navikita-waypoint-form").hidden=false;$("#navikita-form-message").textContent="";$("#navikita-media-files").value="";navikitaRenderImages();document.querySelectorAll(".navikita-waypoint-row").forEach((b,i)=>b.classList.toggle("active",i===index))}
async function navikitaSaveContent(e){e.preventDefault();const b=$("#navikita-save"),msg=$("#navikita-form-message"),s=navikitaState.selected;if(!s)return;b.disabled=true;b.textContent="Menyimpan…";msg.textContent="Mengunggah foto dan menyimpan konten…";
 try{const files=[...($("#navikita-media-files").files||[])];if(navikitaState.images.length+files.length>3)throw new Error("Maksimal 3 foto untuk satu waypoint.");for(const file of files){if(file.size>10*1024*1024)throw new Error("Ukuran setiap foto maksimal 10 MB.");if(!["image/jpeg","image/png","image/webp"].includes(file.type))throw new Error("Format foto harus JPG, PNG, atau WebP.");const ext=file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg";const path=s.mountainId+"/"+s.routeId+"/"+s.key+"/"+crypto.randomUUID()+"."+ext;const {error}=await client.storage.from("navikita-waypoints").upload(path,file,{contentType:file.type,cacheControl:"31536000",upsert:false});if(error)throw error;navikitaState.images.push(path)}
 const description=$("#navikita-description").value.trim();const isPublished=$("#navikita-published").checked;if(isPublished&&!description&&!navikitaState.images.length)throw new Error("Tambahkan deskripsi atau minimal satu foto sebelum memublikasikan waypoint.");const payload={mountain_id:s.mountainId,route_id:s.routeId,waypoint_key:s.key,waypoint_name:s.name,latitude:s.lat,longitude:s.lon,description:description||null,image_paths:navikitaState.images,is_published:isPublished,updated_at:new Date().toISOString()};
 const result=await client.from("navikita_waypoint_contents").upsert(payload,{onConflict:"mountain_id,route_id,waypoint_key"}).select().single();if(result.error)throw result.error;msg.textContent="Konten waypoint berhasil disimpan.";await navikitaLoadWaypoints(s.routeId);const idx=navikitaState.waypoints.findIndex(w=>w.key===s.key);if(idx>=0)navikitaSelectWaypoint(idx);notify("Konten waypoint tersimpan.");
 }catch(err){msg.textContent="Belum berhasil: "+err.message}finally{b.disabled=false;b.textContent="Simpan konten"}}
$("#navikita-mountain")?.addEventListener("change",e=>{navikitaLoadRoutes(e.target.value);navikitaUpdateCatalogButtons()});$("#navikita-route")?.addEventListener("change",e=>{navikitaLoadWaypoints(e.target.value);navikitaUpdateCatalogButtons()});$("#navikita-waypoint-list")?.addEventListener("click",e=>{const b=e.target.closest("[data-navikita-waypoint]");if(b)navikitaSelectWaypoint(Number(b.dataset.navikitaWaypoint))});$("#navikita-waypoint-form")?.addEventListener("submit",navikitaSaveContent);$("#navikita-media-files")?.addEventListener("change",()=>{const count=navikitaState.images.length+$("#navikita-media-files").files.length;if(count>3){notify("Maksimal 3 foto. Kurangi pilihan foto.");$("#navikita-media-files").value=""}});$("#navikita-media-list")?.addEventListener("click",e=>{const b=e.target.closest("[data-navikita-remove-image]");if(!b)return;navikitaState.images.splice(Number(b.dataset.navikitaRemoveImage),1);navikitaRenderImages()});$("#refresh-navikita")?.addEventListener("click",()=>{if($("#navikita-route").value)navikitaLoadWaypoints($("#navikita-route").value);else navikitaLoadMountains()});


/* NAVIKITA event catalog manager */
const NAVIKITA_EVENT_BUCKET="navikita-app-media";
let navikitaEvents=[],navikitaEventImagePath=null,navikitaEventPreviewUrl=null,navikitaEventImageFile=null,navikitaEventGpxPath=null,navikitaEventGpxFile=null;
function navikitaEventPublicUrl(path){return path?client.storage.from(NAVIKITA_EVENT_BUCKET).getPublicUrl(path).data.publicUrl:""}
function navikitaRenderEventImage(url=""){
 const preview=$("#navikita-event-image-preview");if(!preview)return;
 const shown=navikitaEventPreviewUrl||url;
 preview.innerHTML=shown?'<img src="'+escapeHtml(shown)+'" alt="Pratinjau thumbnail event">':'<span>Belum ada gambar</span>';
}
function navikitaRenderEvents(){
 const q=($("#navikita-event-search")?.value||"").trim().toLowerCase(),status=$("#navikita-event-status")?.value||"";
 const rows=navikitaEvents.filter(e=>(!q||(e.name+" "+e.location+" "+e.subtitle).toLowerCase().includes(q))&&(!status||(status==="published"?e.is_published:!e.is_published)));
 $("#event-stat-total").textContent=navikitaEvents.length;
 $("#event-stat-published").textContent=navikitaEvents.filter(e=>e.is_published).length;
 $("#event-stat-draft").textContent=navikitaEvents.filter(e=>!e.is_published).length;
 const list=$("#navikita-event-list");
 if(!rows.length){list.innerHTML='<div class="empty-list">'+(navikitaEvents.length?'Tidak ada event yang cocok dengan pencarian.':'Belum ada event. Klik “Tambah event” untuk mulai mengisi katalog.')+'</div>';return}
 list.innerHTML=rows.map(e=>'<article class="product-row navikita-event-row"><img class="product-thumb" src="'+escapeHtml(navikitaEventPublicUrl(e.thumbnail_path)||"")+'" alt="" onerror="this.style.visibility=\'hidden\'"><div><div class="product-name">'+escapeHtml(e.name)+'</div><div class="product-meta">'+escapeHtml([e.subtitle,e.location,e.gpx_path?"GPX tersedia":"GPX belum diunggah"].filter(Boolean).join(" · "))+'</div></div><span class="status '+(e.is_published?'live':'')+'">'+(e.is_published?'Dipublikasikan':'Draft')+'</span><div class="row-actions"><button type="button" class="small-button" data-event-waypoints="'+e.id+'" '+(e.gpx_path?"":"disabled title=\'Event belum memiliki GPX\'")+'>Waypoint</button><button type="button" class="small-button" data-event-edit="'+e.id+'">Edit</button><button type="button" class="small-button delete" data-event-delete="'+e.id+'">Hapus</button></div></article>').join("");
 list.querySelectorAll("[data-event-edit]").forEach(button=>button.addEventListener("click",()=>{
  const record=navikitaEvents.find(item=>item.id===button.dataset.eventEdit);
  if(!record){notify("Data event tidak ditemukan. Muat ulang katalog.");return}
  try{navikitaOpenEventDialog(record)}catch(error){console.error(error);notify("Editor event gagal dibuka: "+error.message)}
 }));
 list.querySelectorAll("[data-event-waypoints]").forEach(button=>button.addEventListener("click",async()=>{
  await navikitaShowEventWaypoints(button.dataset.eventWaypoints);
 }));
 list.querySelectorAll("[data-event-delete]").forEach(button=>button.addEventListener("click",async()=>{
  const record=navikitaEvents.find(item=>item.id===button.dataset.eventDelete);
  if(!record||!confirm('Hapus event "'+record.name+'"?'))return;
  const {error}=await client.from("navikita_events").delete().eq("id",record.id);
  if(error){notify("Gagal menghapus event: "+error.message);return}
  const paths=[record.thumbnail_path,record.gpx_path].filter(Boolean);
  if(paths.length){const {error:storageError}=await client.storage.from(NAVIKITA_EVENT_BUCKET).remove(paths);if(storageError)console.warn("File event belum terhapus:",storageError.message)}
  notify("Event dihapus.");await navikitaLoadEvents();
 }));
 list.querySelectorAll("[data-event-edit]").forEach(button=>{
  button.addEventListener("click",()=>{
   const record=navikitaEvents.find(item=>item.id===button.dataset.eventEdit);
   if(!record){notify("Data event tidak ditemukan. Muat ulang katalog.");return}
   try{navikitaOpenEventDialog(record)}
   catch(error){console.error("Gagal membuka editor event:",error);notify("Editor event gagal dibuka: "+error.message)}
  });
 });

}
function navikitaEventWaypointKey(w){
 const normalized=w.name.trim().toLocaleLowerCase("id-ID").replace(/\\s+/g," ");
 return normalized+"|"+w.lat.toFixed(6)+"|"+w.lon.toFixed(6);
}
async function navikitaShowEventWaypoints(eventId){
 const panel=$("#navikita-event-waypoints"),box=$("#navikita-event-waypoints-list");
 const record=navikitaEvents.find(x=>x.id===eventId);
 if(!record){notify("Data event tidak ditemukan. Muat ulang katalog.");return}
 panel.hidden=false;
 $("#navikita-event-waypoints-title").textContent="Waypoint — "+record.name;
 $("#navikita-event-waypoints-meta").textContent="Membaca daftar waypoint dari GPX event";
 box.innerHTML='<div class="loading">Membaca waypoint dari file GPX…</div>';
 panel.scrollIntoView({behavior:"smooth",block:"start"});
 try{
  if(!record.gpx_path)throw new Error("Event ini belum memiliki file GPX.");
  const response=await fetch(navikitaEventPublicUrl(record.gpx_path),{cache:"no-store"});
  if(!response.ok)throw new Error("File GPX tidak dapat diakses (HTTP "+response.status+").");
  const xml=new DOMParser().parseFromString(await response.text(),"application/xml");
  if(xml.querySelector("parsererror"))throw new Error("Format file GPX tidak valid.");
  const waypoints=[...xml.getElementsByTagNameNS("*","wpt")].map((w,i)=>{
   const name=w.getElementsByTagNameNS("*","name")[0]?.textContent?.trim()||("Waypoint "+(i+1));
   const lat=Number(w.getAttribute("lat")),lon=Number(w.getAttribute("lon"));
   if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat < -90||lat > 90||lon < -180||lon > 180)return null;
   const point={name,lat,lon};point.key=navikitaEventWaypointKey(point);return point;
  }).filter(Boolean);
  const {data:configs,error:configError}=await client.from("navikita_event_geofences")
   .select("waypoint_key,is_enabled").eq("event_id",eventId);
  if(configError)throw configError;
  const enabled=new Map((configs||[]).map(x=>[x.waypoint_key,!!x.is_enabled]));
  const trackPoints=[...xml.getElementsByTagNameNS("*","trkpt")];
  const lastTrackPoint=trackPoints[trackPoints.length-1];
  const defaultFinishLat=record.finish_latitude ?? (lastTrackPoint?Number(lastTrackPoint.getAttribute("lat")):null);
  const defaultFinishLon=record.finish_longitude ?? (lastTrackPoint?Number(lastTrackPoint.getAttribute("lon")):null);
  navikitaEventWaypointState={eventId,record,waypoints};
  $("#navikita-event-waypoints-meta").textContent=waypoints.length+" waypoint ditemukan · "+record.name;
  box.innerHTML=waypoints.length
   ?'<div class="navikita-finish-config"><div class="editor-heading"><div><strong>Konfigurasi garis finish</strong><span class="optional">Finish baru aktif setelah waypoint pemicu terlewati.</span></div></div><label>Waypoint pemicu finish<select id="navikita-finish-trigger"><option value="">Pilih waypoint pemicu</option>'+waypoints.map(w=>'<option value="'+escapeHtml(w.key)+'" '+(record.finish_trigger_waypoint_key===w.key?"selected":"")+'>'+escapeHtml(w.name)+'</option>').join("")+'</select></label><div class="form-grid"><label>Latitude finish<input id="navikita-finish-latitude" type="number" step="0.000001" min="-90" max="90" value="'+(defaultFinishLat!==null&&defaultFinishLat!==undefined&&Number.isFinite(Number(defaultFinishLat))?Number(defaultFinishLat):"")+'"></label><label>Longitude finish<input id="navikita-finish-longitude" type="number" step="0.000001" min="-180" max="180" value="'+(defaultFinishLon!==null&&defaultFinishLon!==undefined&&Number.isFinite(Number(defaultFinishLon))?Number(defaultFinishLon):"")+'"></label><label>Radius finish (meter)<input id="navikita-finish-radius" type="number" min="5" max="200" step="1" value="'+(record.finish_radius_meters||20)+'"></label></div><p class="optional">Titik awal dan finish boleh sama. Sistem akan menunggu peserta melewati waypoint pemicu, keluar dari radius finish, lalu masuk kembali.</p></div>'+waypoints.map((w,i)=>'<div class="navikita-event-waypoint-row navikita-geofence-row"><span class="navikita-waypoint-index">'+(i+1)+'</span><span class="navikita-waypoint-name">'+escapeHtml(w.name)+'<small>'+w.lat.toFixed(6)+', '+w.lon.toFixed(6)+'</small></span><label class="navikita-geofence-toggle"><input type="checkbox" data-geofence-key="'+escapeHtml(w.key)+'" '+(enabled.get(w.key)?"checked":"")+'><span class="navikita-geofence-status">'+(enabled.get(w.key)?"Geofence aktif":"Geofence nonaktif")+'</span></label></div>').join("")
    +'<div class="navikita-geofence-actions"><span class="optional" id="navikita-geofence-message">Status geofence belum diubah.</span><button type="button" class="button primary" id="navikita-geofence-save">Simpan</button></div>'
   :'<div class="empty-list">Tidak ada waypoint (wpt) di file GPX event ini.</div>';
  box.querySelectorAll("[data-geofence-key]").forEach(input=>{
   input.addEventListener("change",()=>{
    const status=input.closest(".navikita-geofence-toggle")?.querySelector(".navikita-geofence-status");
    if(status){
     status.textContent=input.checked?"Geofence aktif":"Geofence nonaktif";
     status.classList.toggle("is-active",input.checked);
    }
   });
  });
  const saveButton=$("#navikita-geofence-save");
  saveButton?.addEventListener("click",async()=>{
   const state=navikitaEventWaypointState;
   if(!state||!state.waypoints.length)return;
   const message=$("#navikita-geofence-message");
   const selected=new Set([...box.querySelectorAll("[data-geofence-key]:checked")].map(input=>input.dataset.geofenceKey));
   const triggerKey=$("#navikita-finish-trigger")?.value||null;
   const finishLatRaw=$("#navikita-finish-latitude")?.value.trim()||"";
   const finishLonRaw=$("#navikita-finish-longitude")?.value.trim()||"";
   const finishRadius=Number($("#navikita-finish-radius")?.value||20);
   const finishLat=finishLatRaw===""?null:Number(finishLatRaw);
   const finishLon=finishLonRaw===""?null:Number(finishLonRaw);
   if(triggerKey&&!selected.has(triggerKey)){message.textContent="Aktifkan geofence waypoint pemicu terlebih dahulu.";return}
   if((finishLat===null)!==(finishLon===null)|| (finishLat!==null&&(!Number.isFinite(finishLat)||finishLat < -90||finishLat > 90)) || (finishLon!==null&&(!Number.isFinite(finishLon)||finishLon < -180||finishLon > 180))){message.textContent="Koordinat finish tidak valid. Isi latitude dan longitude dengan benar.";return}
   if(!Number.isInteger(finishRadius)||finishRadius<5||finishRadius>200){message.textContent="Radius finish harus 5–200 meter.";return}
   if(triggerKey&&finishLat===null){message.textContent="Isi koordinat finish sebelum mengaktifkan pemicu finish.";return}
   saveButton.disabled=true;saveButton.textContent="Menyimpan…";
   message.textContent="Menyimpan konfigurasi geofence…";
   try{
    const rows=state.waypoints.map(w=>({event_id:state.eventId,waypoint_key:w.key,waypoint_name:w.name,latitude:w.lat,longitude:w.lon,is_enabled:selected.has(w.key),updated_at:new Date().toISOString()}));
    const {error}=await client.from("navikita_event_geofences").upsert(rows,{onConflict:"event_id,waypoint_key"});
    if(error)throw error;
    const {error:finishError}=await client.from("navikita_events").update({
     finish_trigger_waypoint_key:triggerKey,
     finish_latitude:finishLat,
     finish_longitude:finishLon,
     finish_radius_meters:finishRadius,
     updated_at:new Date().toISOString()
    }).eq("id",state.eventId);
    if(finishError)throw finishError;
    const eventRecord=navikitaEvents.find(item=>item.id===state.eventId);
    if(eventRecord)Object.assign(eventRecord,{finish_trigger_waypoint_key:triggerKey,finish_latitude:finishLat,finish_longitude:finishLon,finish_radius_meters:finishRadius});
    message.textContent="Konfigurasi waypoint dan finish berhasil disimpan.";
    notify("Pengaturan geofence dan garis finish event tersimpan.");
   }catch(error){
    message.textContent="Gagal menyimpan: "+error.message;
    console.error("Gagal menyimpan konfigurasi geofence:",error);
   }finally{
    saveButton.disabled=false;saveButton.textContent="Simpan";
   }
  });
 }catch(error){
  $("#navikita-event-waypoints-meta").textContent=record.name;
  box.innerHTML='<div class="empty-list">Gagal membaca waypoint: '+escapeHtml(error.message)+'</div>';
 }
}
let navikitaEventWaypointState=null;

$("#navikita-event-waypoints-close")?.addEventListener("click",()=>{$("#navikita-event-waypoints").hidden=true});
async function navikitaLoadEvents(){
 const list=$("#navikita-event-list");if(list)list.innerHTML='<div class="loading">Memuat katalog event…</div>';
 const {data,error}=await client.from("navikita_events").select("*").order("sort_order").order("created_at",{ascending:false});
 if(error){$("#navikita-event-message").textContent="Gagal memuat event: "+error.message;list.innerHTML='<div class="empty-list">Katalog event belum dapat dimuat.</div>';return}
 navikitaEvents=data||[];$("#navikita-event-message").textContent="";navikitaRenderEvents();
}
function navikitaOpenEventDialog(record=null){
 const form=$("#navikita-event-form");form.reset();
 $("#navikita-event-dialog-title").textContent=record?"Edit event":"Tambah event";
 $("#navikita-event-id").value=record?.id||"";
 $("#navikita-event-name").value=record?.name||"";
 $("#navikita-event-subtitle").value=record?.subtitle||"";
 $("#navikita-event-location").value=record?.location||"";
 $("#navikita-event-sort").value=record?.sort_order??0;
 $("#navikita-event-published").checked=!!record?.is_published;
 navikitaEventImagePath=record?.thumbnail_path||null;navikitaEventImageFile=null;
 navikitaEventGpxPath=record?.gpx_path||null;navikitaEventGpxFile=null;
 $("#navikita-event-gpx").value="";
 $("#navikita-event-gpx-current").textContent=navikitaEventGpxPath?"File tersimpan: "+navikitaEventGpxPath.split("/").pop():"Belum ada file GPX.";
 if(navikitaEventPreviewUrl)URL.revokeObjectURL(navikitaEventPreviewUrl);navikitaEventPreviewUrl=null;
 $("#navikita-event-image").value="";$("#navikita-event-form-message").textContent="";
 navikitaRenderEventImage(navikitaEventPublicUrl(navikitaEventImagePath)||"");
 $("#navikita-event-dialog").showModal();
}
async function navikitaSaveEvent(e){
 e.preventDefault();const button=$("#navikita-event-save"),message=$("#navikita-event-form-message");
 const id=$("#navikita-event-id").value||null,name=$("#navikita-event-name").value.trim();
 const file=navikitaEventImageFile,gpxFile=navikitaEventGpxFile;
 if(file&&file.size>10*1024*1024){message.textContent="Ukuran gambar maksimal 10 MB.";return}
 if(file&&!["image/jpeg","image/png","image/webp"].includes(file.type)){message.textContent="Format gambar harus JPG, PNG, atau WebP.";return}
 if(gpxFile&&gpxFile.size>10*1024*1024){message.textContent="Ukuran file GPX maksimal 10 MB.";return}
 if(gpxFile&&!gpxFile.name.toLowerCase().endsWith(".gpx")){message.textContent="Pilih file dengan ekstensi .gpx.";return}
 button.disabled=true;button.textContent="Menyimpan…";message.textContent="Menyimpan event dan mengunggah file…";
 try{
  let path=navikitaEventImagePath;
  if(file){
   const ext=file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg";
   path="events/"+crypto.randomUUID()+"."+ext;
   const {error:uploadError}=await client.storage.from(NAVIKITA_EVENT_BUCKET).upload(path,file,{contentType:file.type,cacheControl:"3600",upsert:false});
   if(uploadError)throw uploadError;
  }
  let gpxPath=navikitaEventGpxPath;
  if(gpxFile){
   gpxPath="events/gpx/"+crypto.randomUUID()+".gpx";
   // Some browsers report .gpx files as application/octet-stream.
   // Re-wrap the bytes with the GPX MIME type so Storage receives the allowed type.
   const gpxBody=new Blob([gpxFile],{type:"application/gpx+xml"});
   const {error:gpxUploadError}=await client.storage.from(NAVIKITA_EVENT_BUCKET).upload(gpxPath,gpxBody,{contentType:"application/gpx+xml",cacheControl:"3600",upsert:false});
   if(gpxUploadError)throw gpxUploadError;
  }
  const payload={name,subtitle:$("#navikita-event-subtitle").value.trim(),location:$("#navikita-event-location").value.trim(),thumbnail_path:path,gpx_path:gpxPath,is_published:$("#navikita-event-published").checked,sort_order:Number($("#navikita-event-sort").value||0),updated_at:new Date().toISOString()};
  const result=id
   ?await client.from("navikita_events").update(payload).eq("id",id).select("id").maybeSingle()
   :await client.from("navikita_events").insert(payload).select("id").maybeSingle();
  if(result.error)throw result.error;
  if(!result.data?.id)throw new Error("Database tidak mengonfirmasi perubahan. Tidak ada baris event yang diperbarui. Periksa izin admin (RLS) atau ID event.");
  if(id){
   const old=navikitaEvents.find(x=>x.id===id);
   const obsolete=[file&&old?.thumbnail_path&&old.thumbnail_path!==path?old.thumbnail_path:null,gpxFile&&old?.gpx_path&&old.gpx_path!==gpxPath?old.gpx_path:null].filter(Boolean);
   if(obsolete.length){const {error:removeError}=await client.storage.from(NAVIKITA_EVENT_BUCKET).remove(obsolete);if(removeError)console.warn("File lama belum terhapus:",removeError.message)}
  }
  message.textContent="Event berhasil disimpan.";notify("Katalog event diperbarui.");$("#navikita-event-dialog").close();await navikitaLoadEvents();
 }catch(err){message.textContent="Belum berhasil: "+err.message}
 finally{button.disabled=false;button.textContent="Simpan event"}
}
$("#navikita-event-add")?.addEventListener("click",()=>navikitaOpenEventDialog());
// Event save is handled by a direct click listener to avoid native dialog form submission.
document.addEventListener("click",event=>{
 const button=event.target.closest("#navikita-event-save");
 if(!button)return;
 event.preventDefault();
 event.stopPropagation();
 event.stopImmediatePropagation();
 navikitaSaveEvent({preventDefault(){}});
},true);
$("#navikita-event-close")?.addEventListener("click",()=>$("#navikita-event-dialog")?.close());
$("#navikita-event-cancel")?.addEventListener("click",()=>$("#navikita-event-dialog")?.close());

// Close and Cancel use native dialog formmethod="dialog" controls.
$("#navikita-event-gpx")?.addEventListener("change",()=>{const file=$("#navikita-event-gpx").files?.[0];if(!file)return;navikitaEventGpxFile=file;$("#navikita-event-gpx-current").textContent="File dipilih: "+file.name;});
$("#navikita-event-image")?.addEventListener("change",()=>{
 const file=$("#navikita-event-image").files?.[0];if(!file)return;
 if(navikitaEventPreviewUrl)URL.revokeObjectURL(navikitaEventPreviewUrl);
 navikitaEventImageFile=file;navikitaEventPreviewUrl=URL.createObjectURL(file);navikitaRenderEventImage();
});
$("#navikita-event-search")?.addEventListener("input",navikitaRenderEvents);
$("#navikita-event-status")?.addEventListener("change",navikitaRenderEvents);

 
// NAVIKITA public live event controls and private admin monitoring
async function loadLiveMonitoring(){
 const list=$("#live-monitoring-list"),message=$("#live-monitoring-message");
 if(!list)return;
 list.innerHTML='<div class="loading">Memuat event dan peserta aktif…</div>';message.textContent="";
 const {data:events,error}=await client.from("navikita_events").select("id,name,is_published,live_enabled").order("sort_order").order("created_at",{ascending:false});
 if(error){list.innerHTML='<div class="empty-list">Gagal memuat event.</div>';message.textContent=error.message;return}
 const rows=events||[];
 const reportSelect=$("#event-report-select");
 if(reportSelect){
  const current=reportSelect.value;
  reportSelect.innerHTML='<option value="">Pilih event untuk melihat laporan</option>'+rows.map(e=>'<option value="'+escapeHtml(e.id)+'">'+escapeHtml(e.name)+'</option>').join("");
  if(rows.some(e=>e.id===current))reportSelect.value=current;
 }
 const activeCounts={};
 let total=0;
 for(const event of rows){
  const {count,error:countError}=await client.from("event_sessions").select("id",{count:"exact",head:true}).eq("event_id",event.id).eq("status","active");
  if(!countError){activeCounts[event.id]=count||0;total+=count||0}else activeCounts[event.id]=null;
 }
 $("#live-event-total").textContent=rows.length;
 $("#live-event-enabled").textContent=rows.filter(e=>e.live_enabled).length;
 $("#live-participant-total").textContent=total;
 if(!rows.length){list.innerHTML='<div class="empty-list">Belum ada event di katalog.</div>';return}
 list.innerHTML=rows.map(e=>'<article class="product-row live-admin-row"><div class="live-admin-event"><div class="product-name">'+escapeHtml(e.name)+'</div><div class="product-meta">'+(e.is_published?'Dipublikasikan':'Belum dipublikasikan')+' · '+(activeCounts[e.id]===null?'Jumlah peserta tidak terbaca':activeCounts[e.id]+' sesi aktif')+'</div><div class="product-meta">'+(e.live_enabled?'Siaran publik aktif':'Siaran publik nonaktif')+'</div></div><span class="status '+(e.live_enabled?'live':'')+'">'+(e.live_enabled?'LIVE':'NONAKTIF')+'</span><button type="button" class="small-button '+(e.live_enabled?'delete':'')+'" data-live-toggle="'+e.id+'" data-live-next="'+(!e.live_enabled)+'" '+(!e.is_published?'disabled title="Publikasikan event terlebih dahulu"':'')+'>'+(e.live_enabled?'Matikan Live':'Aktifkan Live')+'</button></article>').join("");
 list.querySelectorAll("[data-live-toggle]").forEach(button=>button.addEventListener("click",async()=>{
  const id=button.dataset.liveToggle,next=button.dataset.liveNext==="true",event=rows.find(x=>x.id===id);
  if(!event)return;
  const prompt=next?'Aktifkan siaran lokasi publik untuk event "'+event.name+'"?':'Matikan siaran lokasi publik untuk event "'+event.name+'"?';
  if(!confirm(prompt))return;
  button.disabled=true;button.textContent="Menyimpan…";
  const {error:updateError}=await client.from("navikita_events").update({live_enabled:next}).eq("id",id);
  if(updateError){message.textContent="Gagal mengubah status Live: "+updateError.message;button.disabled=false;button.textContent=next?"Aktifkan Live":"Matikan Live";return}
  notify(next?"Siaran Live Event diaktifkan.":"Siaran Live Event dimatikan.");
  await loadLiveMonitoring();
 }));
}

function formatReportDuration(seconds){
 if(seconds===null||seconds===undefined||!Number.isFinite(Number(seconds)))return "—";
 const total=Math.max(0,Math.round(Number(seconds))),h=Math.floor(total/3600),m=Math.floor((total%3600)/60),sec=total%60;
 return h?h+" j "+m+" m":m?m+" m "+sec+" dtk":sec+" dtk";
}
function reportDate(value){
 if(!value)return "—";
 return new Date(value).toLocaleString("id-ID",{dateStyle:"medium",timeStyle:"short"});
}
async function loadEventReport(eventId){
 const table=$("#event-report-table"),message=$("#event-report-message");
 if(!eventId){table.innerHTML='<div class="empty-list">Pilih event untuk memuat laporan.</div>';["unique","attempt","finished","other"].forEach(k=>$("#report-"+k+"-count").textContent="0");return;}
 table.innerHTML='<div class="loading">Memuat seluruh percobaan peserta…</div>';message.textContent="";
 const {data:sessions,error}=await client.from("event_sessions").select("id,user_id,public_display_name,status,started_at,finished_at,activity_id").eq("event_id",eventId).order("started_at",{ascending:true});
 if(error){table.innerHTML='<div class="empty-list">Laporan tidak dapat dimuat.</div>';message.textContent=error.message;return;}
 const rows=sessions||[],activityIds=[...new Set(rows.map(x=>x.activity_id).filter(Boolean))];
 let activities=[];
 if(activityIds.length){
  const {data,error:activityError}=await client.from("recorded_activities").select("id,title,status,active_duration_seconds,distance_meters,elevation_gain_meters,started_at,finished_at").in("id",activityIds);
  if(activityError){table.innerHTML='<div class="empty-list">Data aktivitas tidak dapat dimuat.</div>';message.textContent=activityError.message;return;}
  activities=data||[];
 }
 const activityMap=new Map(activities.map(a=>[a.id,a]));
 const grouped=new Map();
 for(const session of rows){
  const key=session.user_id||("session:"+session.id);
  if(!grouped.has(key))grouped.set(key,{name:session.public_display_name||"Peserta tanpa nama",attempts:[]});
  grouped.get(key).attempts.push({...session,activity:activityMap.get(session.activity_id)||null});
 }
 const participants=[...grouped.values()].map(person=>{
  const completed=person.attempts.filter(x=>x.status==="completed"&&x.activity?.status==="completed"&&x.activity.active_duration_seconds!==null&&Number.isFinite(Number(x.activity.active_duration_seconds)));
  completed.sort((a,b)=>Number(a.activity.active_duration_seconds)-Number(b.activity.active_duration_seconds)||Number(b.activity.distance_meters||0)-Number(a.activity.distance_meters||0));
  return {...person,best:completed[0]||null};
 }).sort((a,b)=>a.name.localeCompare(b.name,"id"));
 const finished=rows.filter(x=>x.status==="completed").length;
 $("#report-unique-count").textContent=participants.length;
 $("#report-attempt-count").textContent=rows.length;
 $("#report-finished-count").textContent=finished;
 $("#report-other-count").textContent=rows.length-finished;
 if(!participants.length){table.innerHTML='<div class="empty-list">Belum ada peserta yang masuk ke event ini.</div>';return;}
 table.innerHTML='<table class="data-table"><thead><tr><th>Peserta</th><th>Percobaan</th><th>Hasil terbaik</th><th>Durasi</th><th>Jarak</th><th>Elevasi</th><th>Status</th></tr></thead><tbody>'+
 participants.map(person=>{
  const best=person.best,activity=best?.activity;
  const attemptRows=person.attempts.map((x,i)=>{
   const a=x.activity;
   return '<div class="report-attempt"><strong>Percobaan '+(i+1)+'</strong> · '+escapeHtml(x.status)+' · '+reportDate(x.started_at)+' · '+(a?formatReportDuration(a.active_duration_seconds)+' · '+(a.distance_meters==null?"—":(Number(a.distance_meters)/1000).toFixed(2)+" km"):"Belum ada rekaman aktivitas")+'</div>';
  }).join("");
  return '<tr><td>'+escapeHtml(person.name)+'</td><td>'+person.attempts.length+'</td><td>'+(best?'Percobaan '+(person.attempts.indexOf(best)+1):'—')+'</td><td>'+(activity?formatReportDuration(activity.active_duration_seconds):'—')+'</td><td>'+(activity?.distance_meters==null?'—':(Number(activity.distance_meters)/1000).toFixed(2)+' km')+'</td><td>'+(activity?.elevation_gain_meters==null?'—':Math.round(Number(activity.elevation_gain_meters))+' m')+'</td><td>'+(best?'Selesai':person.attempts.some(x=>x.status==="active")?'Aktif':'Belum ada hasil selesai')+'</td></tr><tr class="report-history-row"><td colspan="7"><details><summary>Lihat '+person.attempts.length+' riwayat percobaan</summary>'+attemptRows+'</details></td></tr>';
 }).join("")+'</tbody></table>';
}
$("#event-report-select")?.addEventListener("change",e=>loadEventReport(e.target.value));

$("#refresh-live-monitoring")?.addEventListener("click",loadLiveMonitoring);

// NAVIKITA application visual manager
const NAVIKITA_APP_MEDIA_BUCKET="navikita-app-media";
const navikitaAppMediaState={records:{},files:{},previewUrls:{}};
const appMediaKeys=["home_hero","profile_background"];
function appMediaPublicUrl(path){return client.storage.from(NAVIKITA_APP_MEDIA_BUCKET).getPublicUrl(path).data.publicUrl}
function renderNavikitaAppMedia(key){
 const record=navikitaAppMediaState.records[key],preview=$("#app-media-preview-"+key),toggle=$("#app-media-publish-"+key);
 if(!preview||!toggle)return;
 const file=navikitaAppMediaState.files[key],path=record?.media_path;
 const url=file?(navikitaAppMediaState.previewUrls[key]||""):(path?appMediaPublicUrl(path):"");
 preview.innerHTML=url?'<img src="'+escapeHtml(url)+'" alt="Pratinjau media NAVIKITA">' : '<span>Belum ada gambar tersimpan</span>';
 toggle.checked=!!record?.is_published;
}
async function loadNavikitaAppMedia(){
 for(const key of appMediaKeys){$("#app-media-message-"+key).textContent="Memuat data…";$("#app-media-preview-"+key).innerHTML='<span>Memuat pratinjau…</span>'}
 const {data,error}=await client.from("navikita_app_media").select("media_key,media_path,is_published,updated_at");
 if(error){for(const key of appMediaKeys)$("#app-media-message-"+key).textContent="Gagal memuat: "+error.message;return}
 navikitaAppMediaState.records=Object.fromEntries((data||[]).map(row=>[row.media_key,row]));
 for(const key of appMediaKeys){renderNavikitaAppMedia(key);$("#app-media-message-"+key).textContent=navikitaAppMediaState.records[key]?"Data berhasil dimuat.":"Belum ada gambar. Pilih file untuk memulai."}
}
async function saveNavikitaAppMedia(key){
 const button=document.querySelector('[data-save-app-media="'+key+'"]'),message=$("#app-media-message-"+key);
 const file=$("#app-media-file-"+key).files?.[0],published=true,old=navikitaAppMediaState.records[key];
 if(!file&&!old){message.textContent="Pilih gambar terlebih dahulu.";return}
 if(file&&file.size>10*1024*1024){message.textContent="Ukuran gambar maksimal 10 MB.";return}
 if(file&&!["image/jpeg","image/png","image/webp"].includes(file.type)){message.textContent="Format harus JPG, PNG, atau WebP.";return}
 button.disabled=true;button.textContent="Menyimpan…";message.textContent="Mengunggah dan menyimpan pengaturan…";
 try{
  let path=old?.media_path||null;
  if(file){
   const ext=file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg";
   path=key+"/"+Date.now()+"."+ext;
   const {error:uploadError}=await client.storage.from(NAVIKITA_APP_MEDIA_BUCKET).upload(path,file,{contentType:file.type,cacheControl:"3600",upsert:false});
   if(uploadError)throw uploadError;
  }
  const payload={media_key:key,media_path:path,is_published:published,updated_at:new Date().toISOString()};
  const {error:saveError}=await client.from("navikita_app_media").upsert(payload,{onConflict:"media_key"});
  if(saveError)throw saveError;
  if(file&&old?.media_path&&old.media_path!==path){const {error:removeError}=await client.storage.from(NAVIKITA_APP_MEDIA_BUCKET).remove([old.media_path]);if(removeError)console.warn("Media lama belum terhapus:",removeError.message)}
  navikitaAppMediaState.records[key]=payload;navikitaAppMediaState.files[key]=null;
  if(navikitaAppMediaState.previewUrls[key])URL.revokeObjectURL(navikitaAppMediaState.previewUrls[key]);
  navikitaAppMediaState.previewUrls[key]=null;
  renderNavikitaAppMedia(key);$("#app-media-file-"+key).value="";
  message.textContent=published?"Gambar berhasil disimpan dan dipublikasikan.":"Gambar tersimpan sebagai nonpublik.";
  notify("Pengaturan tampilan NAVIKITA tersimpan.");
 }catch(err){message.textContent="Belum berhasil: "+err.message}
 finally{button.disabled=false;button.textContent="Publikasikan"}
}
document.querySelectorAll("[data-save-app-media]").forEach(button=>button.addEventListener("click",()=>saveNavikitaAppMedia(button.dataset.saveAppMedia)));
appMediaKeys.forEach(key=>$("#app-media-file-"+key)?.addEventListener("change",()=>{
 const file=$("#app-media-file-"+key).files?.[0];if(!file)return;
 if(navikitaAppMediaState.previewUrls[key])URL.revokeObjectURL(navikitaAppMediaState.previewUrls[key]);
 navikitaAppMediaState.previewUrls[key]=URL.createObjectURL(file);navikitaAppMediaState.files[key]=file;renderNavikitaAppMedia(key);
 $("#app-media-message-"+key).textContent="Pratinjau file baru. Klik Publikasikan untuk mengunggah dan mengaktifkan gambar.";
}));
$("#refresh-navikita-media")?.addEventListener("click",loadNavikitaAppMedia);
