const $=s=>document.querySelector(s);
const SUPABASE_URL='https://woiwusrwbrsrabswjxal.supabase.co';
const SUPABASE_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndvaXd1c3J3YnJzcmFic3dqeGFsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU2ODQwNjUsImV4cCI6MjExMTI2MDA2NX0.NIRo5YW2EeHYv5JvWRn8jhjsDIKrjcXKFSOqdqi04yE';
const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
const money=n=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(Number(n||0));
let product=null,variants=[],selected=null;
function showError(message){$('#detail-loading').textContent=message}
function selectVariant(v){
 selected=v;
 document.querySelectorAll('[data-variant-id]').forEach(b=>b.classList.toggle('active',b.dataset.variantId===v.id));
 $('#detail-price').textContent=money(v.price);
 $('#detail-stock').textContent=v.stock>0?'Stok tersedia: '+v.stock:'Stok habis';
}
function renderGallery(media){
 const images=media.filter(m=>m.media_type==='image'&&m.media_path).map(m=>db.storage.from('product-images').getPublicUrl(m.media_path).data.publicUrl);
 if(!images.length&&product.image_path)images.push(db.storage.from('product-images').getPublicUrl(product.image_path).data.publicUrl);
 if(!images.length){$('#detail-image').alt='Gambar belum tersedia';$('#detail-image').src='';return}
 $('#detail-image').src=images[0];
 $('#detail-thumbnails').innerHTML=images.map((url,i)=>'<button type="button" class="'+(i===0?'active':'')+'" data-image-index="'+i+'" aria-label="Lihat foto '+(i+1)+'"><img src="'+url+'" alt=""></button>').join('');
 $('#detail-thumbnails').addEventListener('click',e=>{const b=e.target.closest('[data-image-index]');if(!b)return;const i=Number(b.dataset.imageIndex);$('#detail-image').src=images[i];document.querySelectorAll('[data-image-index]').forEach(x=>x.classList.toggle('active',x===b))});
}
async function load(){
 const id=new URLSearchParams(location.search).get('id');
 if(!id){showError('Produk tidak ditemukan.');return}
 const {data:p,error}=await db.from('products').select('*,product_categories(name)').eq('id',id).eq('is_published',true).single();
 if(error||!p){showError('Produk tidak ditemukan atau belum tersedia.');return}
 product=p;$('#detail-category').textContent=p.product_categories?.name||'Produk';$('#detail-name').textContent=p.name;$('#detail-description').textContent=p.short_description||p.description||'';
 $('#detail-long-description').textContent=p.description||p.short_description||'Informasi produk belum tersedia.';$('#detail-description-section').hidden=false;document.title=p.name+' — Tepinatura';
 const [m,v]=await Promise.all([db.from('product_media').select('*').eq('product_id',id).order('sort_order'),db.from('product_variants').select('*').eq('product_id',id).eq('is_active',true).order('sort_order')]);
 if(m.error){showError('Galeri produk belum dapat dimuat.');return}
 renderGallery(m.data||[]);
 if(!v.error&&v.data?.length){
  variants=v.data;$('#detail-variant-wrap').hidden=false;$('#detail-option-label').textContent=variants[0].option_name||'Pilih variasi';
  $('#detail-variant-list').innerHTML=variants.map(x=>'<button type="button" data-variant-id="'+x.id+'">'+x.option_value+'</button>').join('');
  $('#detail-variant-list').addEventListener('click',e=>{const b=e.target.closest('[data-variant-id]');if(!b)return;const x=variants.find(y=>y.id===b.dataset.variantId);if(x)selectVariant(x)});
  selectVariant(variants[0]);
 }else{$('#detail-price').textContent=money(p.price);$('#detail-stock').textContent=p.stock>0?'Stok tersedia: '+p.stock:'Stok habis'}
 $('#detail-loading').hidden=true;$('#detail-content').hidden=false;
}
$('#detail-buy').addEventListener('click',()=>{
 if(variants.length&&!selected){alert('Silakan pilih variasi terlebih dahulu.');return}
 const url=new URL('./',location.href);url.hash='pemesanan';url.searchParams.set('product',product.id);
 if(selected)url.searchParams.set('variant',selected.id);
 location.href=url.toString();
});
$('#year').textContent=new Date().getFullYear();load();
