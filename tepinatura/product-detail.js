const $=s=>document.querySelector(s);
const SUPABASE_URL='https://woiwusrwbrsrabswjxal.supabase.co';
const SUPABASE_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndvaXd1c3J3YnJzcmFic3dqeGFsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU2ODQwNjUsImV4cCI6MjExMTI2MDA2NX0.NIRo5YW2EeHYv5JvWRn8jhjsDIKrjcXKFSOqdqi04yE';
const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
const money=n=>new Intl.NumberFormat('id-ID',{maximumFractionDigits:0}).format(Number(n||0));
const renderPrice=n=>'<span class="price-currency">Rp</span><span class="price-amount">'+money(n)+'</span>';
let product=null,variants=[],selected=null,variantImageLayer=null;
const categoryNames=['Hasil Alam','Kebutuhan Tanam','Tanaman','Produk Pilihan'];
const categorySlug=name=>({'Hasil Alam':'hasil-alam','Kebutuhan Tanam':'kebutuhan-tanam','Tanaman':'tanaman','Produk Pilihan':'produk-pilihan'})[name]||'';
const detailParams=new URLSearchParams(location.search);
let sourceCategory=detailParams.get('category')||'';
function showError(message){$('#detail-loading').textContent=message}
function setVariantImage(path){
 if(!variantImageLayer)return;
 if(!path){variantImageLayer.hidden=true;return}
 const url=db.storage.from('product-images').getPublicUrl(path).data.publicUrl;
 const image=variantImageLayer.querySelector('img');image.src=url;image.alt='Gambar variasi '+(selected?.option_value||'produk');variantImageLayer.hidden=false;
}
function selectVariant(v){
 selected=v;
 document.querySelectorAll('[data-variant-id]').forEach(b=>b.classList.toggle('active',b.dataset.variantId===v.id));
 $('#detail-price').innerHTML=renderPrice(v.price);
 $('#detail-stock').textContent=v.stock>0?'Stok tersedia: '+v.stock:'Stok habis';
}
function renderGallery(media){
 const images=media.filter(m=>m.media_type==='image'&&m.media_path).map(m=>db.storage.from('product-images').getPublicUrl(m.media_path).data.publicUrl);
 if(!images.length&&product.image_path)images.push(db.storage.from('product-images').getPublicUrl(product.image_path).data.publicUrl);
 const gallery=$('.detail-main-image');
 if(!images.length){gallery.innerHTML='<div class="detail-gallery-empty">Gambar belum tersedia</div><div class="detail-variant-image" hidden><img alt=""><span class="detail-variant-hint">Klik lagi balik ke gambar awal</span></div>';variantImageLayer=gallery.querySelector('.detail-variant-image');return}
 gallery.innerHTML='<div class="detail-image-track">'+images.map((url,i)=>'<div class="detail-image-slide"><img src="'+url+'" alt="'+(product.name||'Foto produk')+'"></div>').join('')+'</div><span class="detail-image-count" aria-live="polite">1 / '+images.length+'</span><div class="detail-variant-image" hidden><img alt=""><span class="detail-variant-hint">Klik lagi balik ke gambar awal</span></div>';
 variantImageLayer=gallery.querySelector('.detail-variant-image');
 const track=gallery.querySelector('.detail-image-track');
 const count=gallery.querySelector('.detail-image-count');
 let current=0,startX=0,startY=0,dragging=false;
 const show=(index)=>{
  current=Math.max(0,Math.min(images.length-1,index));
  track.style.transform='translate3d(-'+(current*100)+'%,0,0)';
  count.textContent=(current+1)+' / '+images.length;
 };
 gallery.addEventListener('touchstart',e=>{if(images.length<2)return;startX=e.touches[0].clientX;startY=e.touches[0].clientY;dragging=true;},{passive:true});
 gallery.addEventListener('touchend',e=>{
  if(!dragging||images.length<2)return;dragging=false;
  const dx=e.changedTouches[0].clientX-startX,dy=e.changedTouches[0].clientY-startY;
  if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy))show(current+(dx<0?1:-1));
 },{passive:true});
 // Desktop: klik-tahan lalu tarik dengan mouse untuk berpindah gambar.
 let mouseDown=false,mouseStartX=0,mouseStartY=0,mouseMoved=false;
 gallery.addEventListener('mousedown',e=>{
  if(e.button!==0||images.length<2)return;
  mouseDown=true;mouseMoved=false;mouseStartX=e.clientX;mouseStartY=e.clientY;
  gallery.classList.add('is-dragging');
 });
 window.addEventListener('mousemove',e=>{
  if(!mouseDown)return;
  const dx=e.clientX-mouseStartX,dy=e.clientY-mouseStartY;
  if(Math.abs(dx)>Math.abs(dy)&&Math.abs(dx)>8)mouseMoved=true;
 });
 window.addEventListener('mouseup',e=>{
  if(!mouseDown)return;
  const dx=e.clientX-mouseStartX,dy=e.clientY-mouseStartY;
  mouseDown=false;gallery.classList.remove('is-dragging');
  if(mouseMoved&&Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy))show(current+(dx<0?1:-1));
 });
 gallery.addEventListener('dragstart',e=>e.preventDefault());
 gallery.addEventListener('keydown',e=>{if(e.key==='ArrowRight')show(current+1);if(e.key==='ArrowLeft')show(current-1)});
 gallery.tabIndex=0;
 show(0);
}
async function load(){
 const id=new URLSearchParams(location.search).get('id');
 if(!id){showError('Produk tidak ditemukan.');return}
 const {data:p,error}=await db.from('products').select('*,product_categories(name)').eq('id',id).eq('is_published',true).single();
 if(error||!p){showError('Produk tidak ditemukan atau belum tersedia.');return}
 product=p;
 const actualCategory=p.product_categories?.name||'Produk';
 if(!sourceCategory||!categoryNames.includes(sourceCategory)) sourceCategory=actualCategory;
$('#detail-name').textContent=p.name;$('#detail-description').textContent=p.description||'';
 $('#detail-long-description').textContent='';$('#detail-description-section').hidden=false;document.title=p.name+' — Tepinatura';
 const [m,v]=await Promise.all([db.from('product_media').select('*').eq('product_id',id).order('sort_order'),db.from('product_variants').select('*').eq('product_id',id).eq('is_active',true).order('sort_order')]);
 if(m.error){showError('Galeri produk belum dapat dimuat.');return}
 renderGallery(m.data||[]);
 if(!v.error&&v.data?.length){
  variants=v.data;$('#detail-variant-wrap').hidden=false;$('#detail-option-label').textContent=variants[0].option_name||'Pilih variasi';
  $('#detail-variant-list').innerHTML=variants.map(x=>'<button type="button" data-variant-id="'+x.id+'">'+x.option_value+'</button>').join('');
  $('#detail-variant-list').addEventListener('click',e=>{const b=e.target.closest('[data-variant-id]');if(!b)return;const x=variants.find(y=>y.id===b.dataset.variantId);if(!x)return;if(selected?.id===x.id){if(x.image_path){const isVisible=variantImageLayer&&!variantImageLayer.hidden;setVariantImage(isVisible?null:x.image_path)}return}selectVariant(x);setVariantImage(x.image_path)});
  selectVariant(variants[0]);
 }else{$('#detail-price').innerHTML=renderPrice(p.price);$('#detail-stock').textContent=p.stock>0?'Stok tersedia: '+p.stock:'Stok habis'}
 $('#detail-loading').hidden=true;$('#detail-content').hidden=false;
}
$('#detail-buy').addEventListener('click',()=>{
 if(variants.length&&!selected){alert('Silakan pilih variasi terlebih dahulu.');return}
 if(selected&&selected.stock!=null&&Number(selected.stock)<=0){alert('Variasi ini sedang habis. Silakan pilih variasi lain.');return}
 if(!selected&&product.stock!=null&&Number(product.stock)<=0){alert('Produk ini sedang habis.');return}
 const item={key:product.id+':'+(selected?.id||''),id:product.id,variantId:selected?.id||'',name:product.name+(selected?' — '+selected.option_value:''),quantity:1,selected:true};
 sessionStorage.setItem('tepidaun_checkout_items',JSON.stringify([item]));
 location.href='checkout.html';
});
$('#year').textContent=new Date().getFullYear();
$('#detail-back-button').addEventListener('click',()=>{
 if(history.length>1){history.back();}
 else {location.href='./';}
});
const menuToggle=$('#detail-menu-toggle'),menuPanel=$('#detail-menu-panel');
menuToggle.addEventListener('click',()=>{
 const open=menuPanel.classList.toggle('open');
 menuToggle.setAttribute('aria-expanded',String(open));
});
document.addEventListener('click',event=>{
 if(!menuPanel.contains(event.target)&&!menuToggle.contains(event.target)){
  menuPanel.classList.remove('open');menuToggle.setAttribute('aria-expanded','false');
 }
});
load();
