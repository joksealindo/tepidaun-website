const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
$('#year').textContent = new Date().getFullYear();

// Dropdown navigation
const menuToggle = $('#menu-toggle'), menuPanel = $('#menu-panel');
function closeMenu() {
  menuPanel.classList.remove('open');
  menuToggle.setAttribute('aria-expanded', 'false');
}
menuToggle.setAttribute('aria-controls', 'menu-panel');
menuToggle.addEventListener('click', () => {
  const open = menuPanel.classList.toggle('open');
  menuToggle.setAttribute('aria-expanded', String(open));
});
Array.from(menuPanel.querySelectorAll('a')).forEach(link => link.addEventListener('click', event => {
  closeMenu();
  const href = link.getAttribute('href') || '';
  if (href.startsWith('#')) {
    const target = document.querySelector(href);
    if (target) {
      event.preventDefault();
      history.replaceState(null, '', href);
      target.scrollIntoView({behavior:'smooth', block:'start'});
    }
  }
}));
document.addEventListener('click', event => {
  if (!menuPanel.contains(event.target) && !menuToggle.contains(event.target)) closeMenu();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    closeMenu();
    menuToggle.focus();
  }
});

// Hero carousel: autoplay every 5s; manual swipe/drag takes control and stops autoplay.
const slides = $$('.hero-slide'), dots = $$('#hero-dots button');
const heroTrack = $('#hero-track');
let activeSlide = 0;
let autoplayTimer = null;
let pointerId = null;
let pointerStartX = 0;
let dragDelta = 0;
let dragging = false;
let didDrag = false;

function paintHero(index, animate = true) {
  activeSlide = (index + slides.length) % slides.length;
  if (!animate) heroTrack.style.transition = 'none';
  heroTrack.style.transform = `translate3d(${-activeSlide * 100}%,0,0)`;
  dots.forEach((dot, i) => dot.classList.toggle('active', i === activeSlide));
  if (!animate) requestAnimationFrame(() => { heroTrack.style.transition = ''; });
}
function stopHeroAutoplay() {
  if (autoplayTimer !== null) {
    clearInterval(autoplayTimer);
    autoplayTimer = null;
  }
}
function showSlide(index) {
  stopHeroAutoplay();
  paintHero(index);
}
if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  autoplayTimer = setInterval(() => paintHero(activeSlide + 1), 5000);
}
dots.forEach((dot, i) => dot.addEventListener('click', () => showSlide(i)));

heroTrack.addEventListener('pointerdown', event => {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  stopHeroAutoplay();
  pointerId = event.pointerId;
  pointerStartX = event.clientX;
  dragDelta = 0;
  dragging = true;
  didDrag = false;
  heroTrack.classList.add('is-dragging');
  heroTrack.setPointerCapture(pointerId);
});
heroTrack.addEventListener('pointermove', event => {
  if (!dragging || event.pointerId !== pointerId) return;
  dragDelta = event.clientX - pointerStartX;
  if (Math.abs(dragDelta) > 4) didDrag = true;
  if (!didDrag) return;
  event.preventDefault();
  heroTrack.style.transform = `translate3d(calc(${-activeSlide * 100}% + ${dragDelta}px),0,0)`;
});
function finishHeroDrag(event) {
  if (!dragging || event.pointerId !== pointerId) return;
  dragging = false;
  heroTrack.classList.remove('is-dragging');
  const threshold = Math.max(45, heroTrack.clientWidth * 0.12);
  if (didDrag && Math.abs(dragDelta) > threshold) {
    paintHero(activeSlide + (dragDelta < 0 ? 1 : -1));
  } else {
    paintHero(activeSlide);
  }
  pointerId = null;
}
heroTrack.addEventListener('pointerup', finishHeroDrag);
heroTrack.addEventListener('pointercancel', finishHeroDrag);
heroTrack.addEventListener('lostpointercapture', event => {
  if (dragging) finishHeroDrag(event);
});
heroTrack.addEventListener('dragstart', event => event.preventDefault());

// Product catalog: public products are loaded from Supabase.
const SUPABASE_URL = 'https://woiwusrwbrsrabswjxal.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndvaXd1c3J3YnJzcmFic3dqeGFsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU2ODQwNjUsImV4cCI6MjExMTI2MDA2NX0.NIRo5YW2EeHYv5JvWRn8jhjsDIKrjcXKFSOqdqi04yE';
const catalogClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const products = [];
const cart = [];
const productSelect = $('#order-product');
const variantSelect = $('#order-variant');
const variantField = $('#order-variant-field');
const variantsByProduct = new Map();
function renderVariantOptions(preferred=''){
 const list=variantsByProduct.get(productSelect.value)||[];
 const previous=preferred||variantSelect.value;
 variantField.hidden=!list.length;
 variantField.closest('.form-grid').classList.toggle('has-variants',!!list.length);
 variantSelect.required=!!list.length;
 variantSelect.disabled=!list.length;
 variantSelect.innerHTML='<option value="">Pilih variasi</option>';
 list.forEach(v=>{const o=document.createElement('option');o.value=v.id;o.textContent=v.option_value;variantSelect.append(o)});
 variantSelect.value=list.some(v=>v.id===previous)?previous:'';
}
const formatPrice = value => new Intl.NumberFormat('id-ID', {style:'currency', currency:'IDR', maximumFractionDigits:0}).format(Number(value || 0));

function escapeAttribute(value=''){
  const entities={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
  return String(value).replace(/[&<>"']/g, character => entities[character]);
}

let expandedCategory = new URLSearchParams(location.search).get('category') || '';
function categorySlug(name) {
  return ({'Hasil Alam':'hasil-alam','Kebutuhan Tanam':'kebutuhan-tanam','Tanaman':'tanaman','Produk Pilihan':'produk-pilihan'})[name] || '';
}
function renderProducts(list = products) {
  $$('.category').forEach(section => {
    const category = section.dataset.category;
    const rail = section.querySelector('.product-rail');
    const heading = section.querySelector('.category-heading');
    const items = list.filter(p => p.category === category);
    const expanded = Boolean(expandedCategory) && expandedCategory === category;
    section.hidden = Boolean(expandedCategory) && !expanded;
    section.classList.toggle('category-expanded', expanded);
    if (expanded) {
      heading.innerHTML = '<div class="expanded-heading"><button type="button" class="category-back">← Semua kategori</button><h2></h2></div>';
      heading.querySelector('h2').textContent = category;
      heading.querySelector('.category-back').addEventListener('click', () => {
        expandedCategory = '';
        history.replaceState(null, '', location.pathname);
        renderProducts(list);
        document.querySelectorAll('.category').forEach(el => el.hidden = false);
      });
    } else {
      const title = heading.querySelector('h2');
      if (title) title.textContent = category;
      let explore = heading.querySelector('a');
      if (!explore) {
        explore = document.createElement('a');
        explore.innerHTML = 'Jelajahi <span>›</span>';
        heading.append(explore);
      }
      explore.href = '#' + categorySlug(category);
      explore.onclick = event => {
        event.preventDefault();
        expandedCategory = category;
        history.replaceState(null, '', '?category=' + encodeURIComponent(category));
        renderProducts(list);
        section.hidden = false;
        section.scrollIntoView({behavior:'smooth',block:'start'});
      };
    }
    rail.innerHTML = '';
    if (!items.length) {
      rail.innerHTML = '<div class="empty-state"><span class="empty-symbol">✳</span><p>Produk pada kategori ini akan ditampilkan di sini.</p></div>';
      return;
    }
    const visibleItems = expanded ? items : items.slice(0, 10);
    visibleItems.forEach(product => {
      const card = document.createElement('article');
      card.className = 'product-card';
      const href = 'product.html?id=' + encodeURIComponent(product.id) + '&category=' + encodeURIComponent(category);
      card.innerHTML = '<a class="product-detail-link" href="' + href + '" aria-label="Lihat detail produk"><div class="product-photo"><img alt=""></div></a><div class="product-info"><h3><a class="product-title-link" href="' + href + '"></a></h3><strong class="product-price"></strong><div class="product-actions"><button class="buy-now">Beli</button><button class="add-cart" aria-label="Tambah ke keranjang"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1"></circle><circle cx="18" cy="20" r="1"></circle><path d="M2 3h2l2.4 11.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6L22 7H5"></path></svg></button></div></div>';
      const img = card.querySelector('img');
      if (product.image) img.src = product.image;
      img.alt = product.name;
      card.querySelector('.product-title-link').textContent = product.name;
      const formattedPrice = formatPrice(product.price).replace(/^Rp\s*/, '');
      card.querySelector('.product-price').innerHTML = '<span class="price-currency">Rp</span><span class="price-amount">' + formattedPrice + '</span>';
      card.querySelector('.buy-now').addEventListener('click', () => buyNowProduct(product.id));
      card.querySelector('.add-cart').addEventListener('click', () => {
        const variants = variantsByProduct.get(product.id) || [];
        if (variants.length) openVariantPicker(product.id);
        else addToCart(product.id);
      });
      rail.append(card);
    });
    if (expanded && items.length > 10) {
      rail.insertAdjacentHTML('beforeend', '<p class="catalog-end-note">Menampilkan ' + items.length + ' produk dalam kategori ini.</p>');
    }
  });
  const oldProduct=productSelect.value;
  productSelect.innerHTML = '<option value="">Pilih produk</option>';
  products.forEach(p => {
    const option = document.createElement('option');
    option.value = p.id; option.textContent = p.name; productSelect.append(option);
  });
  if(products.some(p=>p.id===oldProduct))productSelect.value=oldProduct;
  renderVariantOptions();
}
async function loadProducts() {
  const [{data, error}, {data: variantRows, error: variantError}] = await Promise.all([
    catalogClient
      .from('products')
      .select('id,name,description,price,weight_grams,image_path,sort_order,product_categories!inner(name,is_active)')
      .eq('is_published', true)
      .eq('product_categories.is_active', true)
      .order('sort_order', {ascending:true}),
    catalogClient
      .from('product_variants')
      .select('id,product_id,option_value,price,stock,weight_grams,sort_order')
      .eq('is_active', true)
      .order('sort_order', {ascending:true})
  ]);
  if (error) {
    console.error('Tepinatura catalog:', error.message);
    $$('.product-rail').forEach(rail => {
      rail.innerHTML = '<div class="empty-state"><span class="empty-symbol">!</span><p>Katalog belum dapat dimuat. Silakan coba lagi nanti.</p></div>';
    });
    return;
  }
  variantsByProduct.clear();
  const firstVariantPrice = new Map();
  if (!variantError) {
    (variantRows || []).forEach(variant => {
      if(!variantsByProduct.has(variant.product_id))variantsByProduct.set(variant.product_id,[]);
      variantsByProduct.get(variant.product_id).push(variant);
      if (!firstVariantPrice.has(variant.product_id)) firstVariantPrice.set(variant.product_id, Number(variant.price || 0));
    });
  }
  products.splice(0, products.length, ...(data || []).map(row => ({
    id: row.id,
    name: row.name,
    category: row.product_categories.name,
    description: row.description || '',
    price: firstVariantPrice.has(row.id) ? firstVariantPrice.get(row.id) : Number(row.price || 0),
    weightGrams: row.weight_grams || 0,
    image: row.image_path ? catalogClient.storage.from('product-images').getPublicUrl(row.image_path).data.publicUrl : ''
  })));
  renderProducts();
  if (expandedCategory) {
    const target = document.querySelector('.category[data-category="' + expandedCategory + '"]');
    if (target) { target.hidden = false; target.scrollIntoView({block:'start'}); }
    else expandedCategory = '';
    renderProducts();
  }
  const requestedProduct=new URLSearchParams(location.search).get('product');
  if(requestedProduct&&products.some(p=>p.id===requestedProduct)){
    productSelect.value=requestedProduct;
    renderVariantOptions(new URLSearchParams(location.search).get('variant')||'');
    updateOrderSummary();
    if(location.hash==='#pemesanan') $('#pemesanan').scrollIntoView({behavior:'smooth'});
  }
}
function selectProduct(id, preferredVariant='') {
  productSelect.value = id;
  renderVariantOptions(preferredVariant);
  invalidateShippingQuote();
  $('#pemesanan').scrollIntoView({behavior:'smooth'});
}
function goToCheckout(items) {
  if (!Array.isArray(items) || !items.length) return;
  sessionStorage.setItem('tepidaun_checkout_items', JSON.stringify(items));
  location.href = 'checkout.html';
}
function buyNowProduct(id) {
  const variants = variantsByProduct.get(id) || [];
  if (variants.length) {
    openVariantPicker(id, 'checkout');
    return;
  }
  const product = products.find(item => item.id === id);
  if (!product) return;
  goToCheckout([{key:id+':',id,variantId:'',name:product.name,quantity:1,selected:true}]);
}

function addToCart(id, variantId='') {
  const product = products.find(p => p.id === id);
  if (!product) return;
  const variant = variantId ? (variantsByProduct.get(id) || []).find(v => v.id === variantId) : null;
  if (variantId && !variant) return;
  const itemKey = id + ':' + (variantId || '');
  const existing = cart.find(item => item.key === itemKey);
  const itemName = product.name + (variant ? ' — ' + variant.option_value : '');
  if (existing) { existing.quantity += 1; existing.selected = true; }
  else cart.push({key:itemKey, id, variantId:variant ? variant.id : '', name:itemName, quantity:1, selected:true});
  renderCart();
  $('#variant-picker').hidden = true;
}
function openVariantPicker(id, action='cart') {
  const product = products.find(p => p.id === id);
  const variants = variantsByProduct.get(id) || [];
  if (!product || !variants.length) { addToCart(id); return; }
  const picker = $('#variant-picker');
  const options = $('#cart-variant-options');
  options.innerHTML = '';
  picker.dataset.productId = id;
  picker.dataset.action = action;
  picker.dataset.selectedVariant = '';
  $('#cart-variant-add').textContent = action === 'checkout' ? 'Lanjut Checkout' : 'Tambah ke Keranjang';
  $('#variant-picker-title').textContent = product.name;
  variants.forEach(variant => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'variant-choice';
    button.textContent = variant.option_value;
    button.disabled = variant.stock != null && Number(variant.stock) <= 0;
    if (button.disabled) button.textContent += ' (Stok habis)';
    button.addEventListener('click', () => {
      options.querySelectorAll('.variant-choice').forEach(choice => choice.classList.remove('active'));
      button.classList.add('active');
      picker.dataset.selectedVariant = variant.id;
      $('#cart-variant-add').disabled = false;
    });
    options.append(button);
  });
  $('#cart-variant-add').disabled = true;
  picker.hidden = false;
}
$('#cart-variant-cancel').addEventListener('click', () => { $('#variant-picker').hidden = true; });
$('#variant-picker-cancel-button').addEventListener('click', () => { $('#variant-picker').hidden = true; });
$('#cart-variant-add').addEventListener('click', () => {
  const picker = $('#variant-picker');
  const id = picker.dataset.productId;
  const variantId = picker.dataset.selectedVariant;
  if (!variantId) return;
  if (picker.dataset.action === 'checkout') {
    const product = products.find(item => item.id === id);
    const variant = (variantsByProduct.get(id) || []).find(item => item.id === variantId);
    if (!product || !variant || (variant.stock != null && Number(variant.stock) <= 0)) return;
    goToCheckout([{key:id+':'+variantId,id,variantId,name:product.name+' — '+variant.option_value,quantity:1,selected:true}]);
    return;
  }
  addToCart(id, variantId);
  $('#cart-variant-add').textContent = 'Tambah ke Keranjang';
});
function getCartItemPricing(item) {
  const product = products.find(p => p.id === item.id);
  const variants = variantsByProduct.get(item.id) || [];
  const variant = variants.find(v => v.id === item.variantId) || null;
  const unitPrice = Number(variant ? variant.price : product?.price || 0);
  return {product, variant, unitPrice, subtotal:unitPrice * item.quantity};
}
function renderCart() {
  $('#cart-count').textContent = cart.reduce((sum, item) => sum + item.quantity, 0);
  const wrap = $('#cart-items');
  wrap.innerHTML = '';
  if (!cart.length) {
    wrap.innerHTML = '<p class="cart-empty">Keranjangmu masih kosong.</p>';
  } else {
    const selectAllRow = document.createElement('label');
    selectAllRow.className = 'cart-select-all';
    const selectAll = document.createElement('input');
    selectAll.type = 'checkbox';
    selectAll.checked = cart.every(item => item.selected !== false);
    selectAll.indeterminate = cart.some(item => item.selected !== false) && !selectAll.checked;
    selectAll.addEventListener('change', () => {
      cart.forEach(item => item.selected = selectAll.checked);
      renderCart();
    });
    const selectAllText = document.createElement('span');
    selectAllText.textContent = 'Pilih semua (' + cart.length + ')';
    selectAllRow.append(selectAll, selectAllText);
    wrap.append(selectAllRow);
  }

  let selectedTotal = 0;
  let selectedCount = 0;
  cart.forEach(item => {
    const pricing = getCartItemPricing(item);
    const selected = item.selected !== false;
    if (selected) { selectedTotal += pricing.subtotal; selectedCount += item.quantity; }

    const line = document.createElement('div');
    line.className = 'cart-line' + (selected ? ' is-selected' : '');
    const content = document.createElement('div');
    content.className = 'cart-line-content';
    const actions = document.createElement('div');
    actions.className = 'cart-swipe-actions';

    const check = document.createElement('input');
    check.type = 'checkbox';
    check.className = 'cart-item-check';
    check.checked = selected;
    check.setAttribute('aria-label', 'Pilih ' + (pricing.product?.name || item.name));
    check.addEventListener('change', () => { item.selected = check.checked; renderCart(); });

    const image = document.createElement('img');
    image.className = 'cart-item-image';
    image.alt = '';
    image.src = pricing.product?.image || '';
    image.hidden = !pricing.product?.image;

    const details = document.createElement('div');
    details.className = 'cart-item-details';
    const name = document.createElement('strong');
    name.className = 'cart-item-name';
    name.textContent = pricing.product?.name || item.name;
    details.append(name);

    const variants = variantsByProduct.get(item.id) || [];
    let variantControl;
    if (variants.length) {
      variantControl = document.createElement('select');
      variantControl.className = 'cart-variant-select';
      variantControl.setAttribute('aria-label', 'Variasi ' + (pricing.product?.name || item.name));
      variants.forEach(variant => {
        const option = document.createElement('option');
        option.value = variant.id;
        option.textContent = variant.option_value + (variant.stock != null && Number(variant.stock) <= 0 ? ' (Stok habis)' : '');
        option.disabled = variant.stock != null && Number(variant.stock) <= 0;
        variantControl.append(option);
      });
      variantControl.value = item.variantId || '';
      variantControl.addEventListener('change', () => {
        const nextVariant = variants.find(variant => variant.id === variantControl.value);
        if (!nextVariant) return;
        const duplicate = cart.find(other => other !== item && other.id === item.id && other.variantId === nextVariant.id);
        if (duplicate) {
          duplicate.quantity += item.quantity;
          duplicate.selected = duplicate.selected !== false || item.selected !== false;
          cart.splice(cart.indexOf(item), 1);
        } else {
          item.variantId = nextVariant.id;
          item.key = item.id + ':' + nextVariant.id;
          item.name = (pricing.product?.name || item.name) + ' — ' + nextVariant.option_value;
        }
        renderCart();
      });
    } else {
      variantControl = document.createElement('span');
      variantControl.className = 'cart-item-variant cart-no-variant';
      variantControl.textContent = 'Tanpa variasi';
    }



    const quantity = document.createElement('div');
    quantity.className = 'cart-quantity-control';
    const minus = document.createElement('button');
    minus.type = 'button'; minus.textContent = '−'; minus.setAttribute('aria-label', 'Kurangi jumlah');
    minus.disabled = item.quantity <= 1;
    minus.addEventListener('click', () => { item.quantity = Math.max(1, item.quantity - 1); renderCart(); });
    const quantityValue = document.createElement('span');
    quantityValue.textContent = String(item.quantity);
    const plus = document.createElement('button');
    plus.type = 'button'; plus.textContent = '+'; plus.setAttribute('aria-label', 'Tambah jumlah');
    plus.addEventListener('click', () => { item.quantity += 1; renderCart(); });
    quantity.append(minus, quantityValue, plus);

    const subtotal = document.createElement('strong');
    subtotal.className = 'cart-item-subtotal';
    const formattedSubtotal = formatPrice(pricing.subtotal);
    const currency = document.createElement('span');
    currency.className = 'cart-price-currency';
    currency.textContent = 'Rp';
    const amount = document.createElement('span');
    amount.className = 'cart-price-amount';
    amount.textContent = formattedSubtotal.replace(/^Rp\s*/, '');
    subtotal.append(currency, amount);

    const remove = document.createElement('button');
    remove.className = 'cart-remove';
    remove.type = 'button';
    remove.textContent = 'Hapus';
    remove.setAttribute('aria-label', 'Hapus ' + item.name);
    remove.addEventListener('click', () => { cart.splice(cart.indexOf(item), 1); renderCart(); });

    if (variantControl) details.append(variantControl);
    content.append(check, image, details, quantity, subtotal);
    actions.append(remove);
    line.append(content, actions);
    let swipeStartX = 0, swipeStartY = 0, swipeDeltaX = 0, swiping = false;
    const revealWidth = 104;
    content.addEventListener('pointerdown', event => {
      if (event.pointerType === 'mouse' || event.target.closest('button, input, select, a')) return;
      swipeStartX = event.clientX; swipeStartY = event.clientY; swipeDeltaX = 0; swiping = true;
      content.style.transition = 'none'; content.setPointerCapture(event.pointerId);
    });
    content.addEventListener('pointermove', event => {
      if (!swiping) return;
      const dx = event.clientX - swipeStartX, dy = event.clientY - swipeStartY;
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) { swiping = false; return; }
      if (Math.abs(dx) > 5) event.preventDefault();
      swipeDeltaX = Math.max(-revealWidth, Math.min(0, dx + (content.dataset.revealed === 'true' ? -revealWidth : 0)));
      content.style.transform = 'translateX(' + swipeDeltaX + 'px)';
    });
    const finishSwipe = () => {
      if (!swiping) return;
      swiping = false; content.style.transition = '';
      const reveal = swipeDeltaX < -revealWidth * 0.32;
      content.dataset.revealed = reveal ? 'true' : 'false';
      content.style.transform = reveal ? 'translateX(-' + revealWidth + 'px)' : '';
      line.classList.toggle('is-swiped', reveal);
    };
    content.addEventListener('pointerup', finishSwipe);
    content.addEventListener('pointercancel', finishSwipe);
    wrap.append(line);
  });

  const totalRow = $('.cart-total-row', $('#cart-drawer'));
  if (totalRow) totalRow.querySelector('span').textContent = 'Total (' + selectedCount + ' item)';
  const formattedTotal = formatPrice(selectedTotal).replace(/^Rp\s*/, '');
  $('#cart-subtotal').innerHTML = '<span class="cart-total-currency">Rp</span><span class="cart-total-amount">' + formattedTotal + '</span>';
  $('#cart-checkout').disabled = selectedCount === 0;
  $('#cart-checkout').textContent = 'Checkout';
}
function openCart(open) {
  $('#cart-drawer').classList.toggle('open', open);
  document.body.classList.toggle('cart-open', open);
  $('#cart-backdrop').classList.toggle('open', open);
  $('#cart-drawer').setAttribute('aria-hidden', String(!open));
}
$('#cart-open').addEventListener('click', () => openCart(true));
$('#cart-close').addEventListener('click', () => openCart(false));
$('#cart-backdrop').addEventListener('click', () => openCart(false));
document.addEventListener('keydown', event => { if (event.key === 'Escape') { openCart(false); $('#variant-picker').hidden = true; } });
let orderCartItems = null;
function renderOrderCartItems() {
  const wrap = $('#order-cart-items');
  const productField = $('.field-product');
  const variantLabel = $('#order-variant-field');
  const quantityField = $('.field-quantity');
  if (!orderCartItems || !orderCartItems.length) {
    wrap.hidden = true;
    const isDedicatedCheckout = document.body.classList.contains('checkout-page');
    productField.hidden = isDedicatedCheckout;
    variantLabel.hidden = isDedicatedCheckout || !(variantsByProduct.get(productSelect.value) || []).length;
    quantityField.hidden = isDedicatedCheckout;
    return;
  }
  wrap.hidden = false;
  productField.hidden = true;
  variantLabel.hidden = true;
  quantityField.hidden = true;
  wrap.innerHTML = '<h3>Daftar produk</h3>';
  orderCartItems.forEach(item => {
    const row = document.createElement('div');
    row.className = 'order-cart-line';
    const name = document.createElement('span');
    name.textContent = item.name;
    const qty = document.createElement('span');
    qty.textContent = '× ' + item.quantity;
    row.append(name, qty);
    wrap.append(row);
  });
}
$('#cart-checkout').addEventListener('click', () => {
  if (!cart.length || !cart.some(item => item.selected !== false)) return;
  orderCartItems = cart.filter(item => item.selected !== false).map(item => ({...item}));
  sessionStorage.setItem('tepidaun_checkout_items', JSON.stringify(orderCartItems));
  location.href = 'checkout.html';
});

// Close the expanded mobile search when tapping anywhere outside it.
document.addEventListener('pointerdown', event => {
  const searchForm = $('#search-form');
  if (searchForm.classList.contains('is-mobile-open') && !searchForm.contains(event.target)) {
    searchForm.classList.remove('is-mobile-open');
    $('#search-input').blur();
  }
});

// Search filters product records when catalog has been populated.
$('#search-form').addEventListener('submit', event => {
  if (window.matchMedia('(max-width: 720px)').matches && !$('#search-form').classList.contains('is-mobile-open')) {
    event.preventDefault();
    $('#search-form').classList.add('is-mobile-open');
    $('#search-input').focus();
    return;
  }
  event.preventDefault();
  $('#search-form').classList.remove('is-mobile-open');
  const q = $('#search-input').value.trim().toLowerCase();
  const filtered = q ? products.filter(p => (p.name + ' ' + (p.description || '')).toLowerCase().includes(q)) : products;
  renderProducts(filtered);
  document.querySelector('.category')?.scrollIntoView({behavior:'smooth'});
});

// Indonesian administrative areas: province -> regency/city -> district.
// Village data is not yet imported, so the village field remains a manual text input.
const provinceSelect = $('#province');
const citySelect = $('#city');
const districtSelect = $('#district');

function resetRegionSelect(select, placeholder) {
  select.innerHTML = '';
  const option = document.createElement('option');
  option.value = '';
  option.textContent = placeholder;
  select.append(option);
  select.value = '';
}
function fillRegionSelect(select, rows, placeholder) {
  resetRegionSelect(select, placeholder);
  rows.forEach(row => {
    const option = document.createElement('option');
    option.value = row.id;
    option.textContent = row.name;
    select.append(option);
  });
  select.disabled = rows.length === 0;
}
async function loadProvinces() {
  resetRegionSelect(provinceSelect, 'Memuat provinsi...');
  provinceSelect.disabled = true;
  const {data, error} = await catalogClient
    .from('regions_provinces')
    .select('id,name')
    .order('name', {ascending:true});
  if (error) {
    resetRegionSelect(provinceSelect, 'Provinsi gagal dimuat');
    console.error('Tepinatura regions (provinces):', error.message);
    $('#form-feedback').textContent = 'Data wilayah belum dapat dimuat. Silakan muat ulang halaman.';
    return;
  }
  fillRegionSelect(provinceSelect, data || [], 'Pilih provinsi');
}
provinceSelect.addEventListener('change', async () => {
  resetRegionSelect(citySelect, 'Memuat kabupaten/kota...');
  resetRegionSelect(districtSelect, 'Pilih kecamatan');
  citySelect.disabled = true;
  districtSelect.disabled = true;
  if (!provinceSelect.value) {
    resetRegionSelect(citySelect, 'Pilih kabupaten/kota');
    return;
  }
  const {data, error} = await catalogClient
    .from('regions_regencies')
    .select('id,name')
    .eq('province_id', provinceSelect.value)
    .order('name', {ascending:true});
  if (error) {
    resetRegionSelect(citySelect, 'Kabupaten/kota gagal dimuat');
    console.error('Tepinatura regions (regencies):', error.message);
    return;
  }
  fillRegionSelect(citySelect, data || [], 'Pilih kabupaten/kota');
});
citySelect.addEventListener('change', async () => {
  resetRegionSelect(districtSelect, 'Memuat kecamatan...');
  districtSelect.disabled = true;
  if (!citySelect.value) {
    resetRegionSelect(districtSelect, 'Pilih kecamatan');
    return;
  }
  const {data, error} = await catalogClient
    .from('regions_districts')
    .select('id,name')
    .eq('regency_id', citySelect.value)
    .order('name', {ascending:true});
  if (error) {
    resetRegionSelect(districtSelect, 'Kecamatan gagal dimuat');
    console.error('Tepinatura regions (districts):', error.message);
    return;
  }
  fillRegionSelect(districtSelect, data || [], 'Pilih kecamatan');
});
loadProvinces();


// Recipient pin map (Leaflet + OpenStreetMap).
let destinationMap = null;
let destinationMarker = null;
let destinationPoint = null;
const destinationLatInput = $('#destination-latitude');
const destinationLngInput = $('#destination-longitude');

function setDestinationPoint(latlng, panTo = false) {
  destinationPoint = { latitude: Number(latlng.lat), longitude: Number(latlng.lng) };
  destinationLatInput.value = destinationPoint.latitude.toFixed(6);
  destinationLngInput.value = destinationPoint.longitude.toFixed(6);
  $('#destination-coordinates').textContent = '';

  if (!destinationMarker) {
    destinationMarker = L.marker(latlng, { draggable: true }).addTo(destinationMap);
    destinationMarker.on('dragend', event => setDestinationPoint(event.target.getLatLng()));
  } else {
    destinationMarker.setLatLng(latlng);
  }
  if (panTo) destinationMap.panTo(latlng);
  invalidateShippingQuote('Titik lokasi penerima berubah. Klik Cek Ongkos Kirim untuk menghitung ulang.');
}

if (window.L && $('#destination-map')) {
  destinationMap = L.map('destination-map', { tap: true }).setView([-7.303345, 110.172946], 9);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap'
  }).addTo(destinationMap);
  destinationMap.on('click', event => setDestinationPoint(event.latlng));
  setTimeout(() => destinationMap.invalidateSize(true), 300);
  window.addEventListener('resize', () => destinationMap && destinationMap.invalidateSize());
} else {
  $('#destination-coordinates').textContent = 'Peta gagal dimuat. Periksa koneksi internet.';
}

$('#use-current-location').addEventListener('click', () => {
  if (!destinationMap) {
    $('#form-feedback').textContent = 'Peta belum berhasil dimuat.';
    return;
  }
  if (!navigator.geolocation) {
    $('#form-feedback').textContent = 'Browser ini tidak mendukung akses lokasi.';
    return;
  }
  navigator.geolocation.getCurrentPosition(position => {
    const point = {lat:position.coords.latitude,lng:position.coords.longitude};
    destinationMap.setView(point, 17);
    setDestinationPoint(point);
  }, () => {
    $('#form-feedback').textContent = 'Lokasi tidak berhasil diakses. Silakan ketuk peta untuk memasang pin.';
  }, {enableHighAccuracy:true,timeout:12000});
});

// Shipping quotes are requested only after the buyer presses the check button.
const quantityInput = $('#order-form [name="quantity"]');
const shippingSelect = $('#order-form [name="shipping"]');
const locationCache = new Map();
let currentShippingRate = null;
let availableShippingRates = [];
let shippingQuoteLoading = false;
let quoteInFlight = false;
const shippingCheckButton = $('#check-shipping-rate');
let quoteRequestId = 0;

function selectedProductAndQuantity() {
  if (orderCartItems && orderCartItems.length) {
    const items = orderCartItems.map(item => {
      const product = products.find(p => p.id === item.id);
      const variants = product ? (variantsByProduct.get(product.id) || []) : [];
      const variant = variants.find(v => v.id === item.variantId) || null;
      const unitPrice = product && (!variants.length || variant) ? Number(variant ? variant.price : product.price) : null;
      const unitWeight = variant ? Number(variant.weight_grams) : Number(product?.weightGrams || 0);
      return {product, variant, quantity:Math.max(1,Number(item.quantity)||1), unitPrice, unitWeight, name:item.name};
    });
    const valid = items.every(item => item.product && item.unitPrice !== null && Number.isFinite(item.unitWeight) && item.unitWeight > 0);
    return {items, product:items[0]?.product || null, quantity:items.reduce((sum,item)=>sum+item.quantity,0), variant:items[0]?.variant || null, unitPrice:valid?items[0].unitPrice:null, requiresVariant:false, productTotal:valid?items.reduce((sum,item)=>sum+item.unitPrice*item.quantity,0):null, totalWeight:valid?items.reduce((sum,item)=>sum+item.unitWeight*item.quantity,0):null, isCart:true};
  }
  const product = products.find(p => p.id === productSelect.value);
  const quantity = Math.max(1, Number(quantityInput.value) || 1);
  const list=product?(variantsByProduct.get(product.id)||[]):[];
  const variant=list.find(v=>v.id===variantSelect.value)||null;
  const unitPrice=product&&(!list.length||variant)?Number(variant?variant.price:product.price):null;
  const unitWeight=variant?Number(variant.weight_grams):Number(product?.weightGrams||0);
  return {items:[{product,variant,quantity,unitPrice,unitWeight,name:product?.name||''}],product,quantity,variant,unitPrice,requiresVariant:list.length>0,productTotal:unitPrice===null?null:unitPrice*quantity,totalWeight:unitWeight*quantity,isCart:false};
}
function updateOrderSummary() {
  const {productTotal} = selectedProductAndQuantity();
  const shippingCost = currentShippingRate
    ? Number(currentShippingRate.discounted_cost ?? currentShippingRate.cost)
    : null;
  $('#summary-product-price').textContent = productTotal === null ? '—' : formatPrice(productTotal);
  $('#summary-shipping').textContent = shippingCost === null
    ? (shippingQuoteLoading ? 'Mengambil tarif…' : 'Belum tersedia')
    : formatPrice(shippingCost);
  $('#summary-total').textContent = productTotal === null || shippingCost === null
    ? (productTotal === null ? '—' : 'Menunggu ongkir')
    : formatPrice(productTotal + shippingCost);
}
function resetShippingQuote(message = 'Pilih produk, wilayah tujuan, dan titik peta, lalu klik Cek Ongkos Kirim.') {
  currentShippingRate = null;
  availableShippingRates = [];
  shippingQuoteLoading = false;
  shippingCheckButton.disabled = quoteInFlight;
  shippingCheckButton.textContent = quoteInFlight ? 'Menyelesaikan permintaan…' : 'Cek Ongkos Kirim';
  shippingSelect.innerHTML = '<option value="">Menunggu pilihan layanan</option>';
  shippingSelect.disabled = true;
  $('#form-feedback').textContent = message;
  updateOrderSummary();
}
async function getDestinationSubdistrict() {
  const provinceName = provinceSelect.selectedOptions[0]?.textContent?.trim() || '';
  const cityName = citySelect.selectedOptions[0]?.textContent?.trim() || '';
  const districtName = districtSelect.selectedOptions[0]?.textContent?.trim() || '';
  if (!provinceSelect.value || !citySelect.value || !districtSelect.value) {
    throw new Error('Pilih provinsi, kabupaten/kota, dan kecamatan terlebih dahulu.');
  }
  const cacheKey = [provinceName, cityName, districtName].join('|').toLocaleLowerCase('id-ID');
  if (locationCache.has(cacheKey)) return locationCache.get(cacheKey);

  const response = await fetch(SUPABASE_URL + '/functions/v1/shipping-rates', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'apikey': SUPABASE_PUBLISHABLE_KEY,
      'Authorization': 'Bearer ' + SUPABASE_PUBLISHABLE_KEY
    },
    body: JSON.stringify({
      action: 'location_search',
      destination: { province: provinceName, city: cityName, district: districtName }
    })
  });
  const result = await response.json();
  if (!response.ok || !result.success || !result.destination?.district_id) {
    throw new Error(result.error || 'Kecamatan tidak ditemukan pada database RajaOngkir.');
  }
  locationCache.set(cacheKey, result.destination);
  return result.destination;
}
async function fetchShippingQuote() {
  if (quoteInFlight) return;
  const {product, quantity, variant, unitPrice, requiresVariant, totalWeight, items, isCart, productTotal} = selectedProductAndQuantity();
  if(requiresVariant&&!variant){resetShippingQuote('Pilih variasi produk terlebih dahulu.');return;}
  const requestId = ++quoteRequestId;
  if (!product) {
    resetShippingQuote();
    return;
  }
  if (!Number.isFinite(totalWeight) || totalWeight < 1) {
    resetShippingQuote('Berat salah satu produk atau variasinya belum diatur. Silakan hubungi admin.');
    return;
  }

  currentShippingRate = null;
  availableShippingRates = [];
  quoteInFlight = true;
  shippingQuoteLoading = true;
  shippingCheckButton.disabled = true;
  shippingCheckButton.textContent = 'Menghitung Ongkir…';
  shippingSelect.disabled = true;
  shippingSelect.innerHTML = '<option value="">Menghitung pilihan layanan…</option>';
  $('#form-feedback').textContent = 'Menghitung tarif pengiriman yang tersedia…';
  updateOrderSummary();

  const requestHeaders = {
    'Content-Type': 'application/json',
    'apikey': SUPABASE_PUBLISHABLE_KEY,
    'Authorization': 'Bearer ' + SUPABASE_PUBLISHABLE_KEY
  };
  const weight = Math.ceil(totalWeight);
  // Use Biteship for every cart item; default parcel dimensions are supplied below.
  const tasks = [];
  const errors = [];

  // SPX remains on RajaOngkir and does not depend on the map pin.
  if (provinceSelect.value && citySelect.value && districtSelect.value) {
    tasks.push((async () => {
      const destination = await getDestinationSubdistrict();
      const response = await fetch(SUPABASE_URL + '/functions/v1/shipping-rates', {
        method: 'POST',
        headers: requestHeaders,
        body: JSON.stringify({ action: 'rate', destination, weight })
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Tarif SPX belum dapat dihitung.');
      }
      return (result.rates || [])
        .filter(item => item.courier_code === 'spx' && Number.isFinite(Number(item.cost)))
        .map(item => ({...item, category:'Reguler', source:'rajaongkir'}));
    })().catch(error => {
      errors.push('SPX: ' + (error.message || 'gagal dihitung'));
      return [];
    }));
  } else {
    errors.push('SPX: pilih provinsi, kabupaten/kota, dan kecamatan.');
  }

  // Biteship is requested independently when the buyer explicitly checks shipping.
  if (destinationPoint) {
    tasks.push((async () => {
      const response = await fetch(SUPABASE_URL + '/functions/v1/shipping-rates', {
        method: 'POST',
        headers: requestHeaders,
        body: JSON.stringify({
          action: 'biteship_rate',
          destination: destinationPoint,
          weight,
          quantity: isCart ? 1 : quantity,
          item: {name: isCart ? items.map(item => item.name + ' × ' + item.quantity).join(', ') : product.name+(variant?' - '+variant.option_value:''), value: isCart ? productTotal : unitPrice},
          dimensions: {length:20, width:30, height:10}
        })
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Biteship belum dapat menghitung tarif.');
      }
      return (result.rates || []).map((rate, index) => {
        const courier = String(rate.courier_code || '').toLowerCase();
        const service = String(rate.service_name || rate.service_code || '').toLowerCase();
        const serviceType = String(rate.service_type || '').toLowerCase();
        const shippingType = String(rate.shipping_type || '').toLowerCase();
        let category = 'Reguler';
        if (shippingType === 'freight' || /cargo|jtr|gokil|big pack|jumbo|freight|truck/i.test(service+' '+courier)) category = 'Cargo';
        else if (serviceType === 'instant' || /instant|gosend|grab express|borzo/i.test(service+' '+courier)) category = 'Instant';
        else if (serviceType === 'same_day' || /same.?day|sds|sdp/i.test(service+' '+courier)) category = 'Same Day';
        else if (serviceType === 'economy' || /hemat|economy|eko|econom|halu/i.test(service+' '+courier)) category = 'Hemat';
        return {
          ...rate,
          service_code: 'biteship_' + courier + '_' + (rate.service_code || index) + '_' + index,
          category,
          source: 'biteship'
        };
      });
    })().catch(error => {
      errors.push('Ekspedisi lain: ' + (error.message || 'gagal dihitung'));
      return [];
    }));
  } else {
    errors.push('Ekspedisi Biteship: ketuk peta untuk memasang pin tujuan.');
  }

  const resultSets = await Promise.all(tasks);
  quoteInFlight = false;
  shippingCheckButton.disabled = false;
  shippingCheckButton.textContent = 'Cek Ongkos Kirim';
  if (requestId !== quoteRequestId) return;
  availableShippingRates = resultSets.flat().filter(item => Number.isFinite(Number(item.cost)));

  if (!availableShippingRates.length) {
    resetShippingQuote(errors.join(' '));
    return;
  }

  shippingQuoteLoading = false;
  shippingCheckButton.disabled = false;
  shippingCheckButton.textContent = 'Hitung Ulang Ongkir';
  shippingSelect.innerHTML = '';
  availableShippingRates.forEach((rate, index) => {
    const option = document.createElement('option');
    option.value = rate.service_code || ('shipping_service_' + index);
    const amount = Number(rate.discounted_cost ?? rate.cost);
    const serviceLabel = (rate.courier_name ? rate.courier_name + ' · ' : '') + (rate.service_name || 'Layanan');
    const etd = rate.etd_text ? ' · ' + rate.etd_text : '';
    option.textContent = (rate.category || 'Reguler') + ' · ' + serviceLabel + etd + ' — ' + formatPrice(amount);
    shippingSelect.append(option);
  });
  shippingSelect.disabled = false;
  shippingSelect.selectedIndex = 0;
  currentShippingRate = availableShippingRates[0];
  $('#form-feedback').textContent = availableShippingRates.length +
    ' pilihan layanan berhasil dihitung.' + (errors.length ? ' ' + errors.join(' ') : '');
  updateOrderSummary();
}
function invalidateShippingQuote(message = 'Pilihan berubah. Klik Cek Ongkos Kirim untuk menghitung ulang.') {
  quoteRequestId += 1;
  resetShippingQuote(message);
}
shippingCheckButton.addEventListener('click', fetchShippingQuote);
productSelect.addEventListener('change', () => {renderVariantOptions();invalidateShippingQuote()});
 variantSelect.addEventListener('change', () => invalidateShippingQuote());
quantityInput.addEventListener('input', () => {
  updateOrderSummary();
  invalidateShippingQuote();
});
provinceSelect.addEventListener('change', () => {
  locationCache.clear();
  invalidateShippingQuote('Provinsi berubah. Pilih kembali kabupaten/kota dan kecamatan, lalu klik Cek Ongkos Kirim.');
});
citySelect.addEventListener('change', () => {
  locationCache.clear();
  invalidateShippingQuote('Kabupaten/kota berubah. Pilih kecamatan, lalu klik Cek Ongkos Kirim.');
});
districtSelect.addEventListener('change', () => invalidateShippingQuote());
shippingSelect.addEventListener('change', () => {
  currentShippingRate = availableShippingRates.find(rate =>
    rate.service_code === shippingSelect.value
  ) || null;
  updateOrderSummary();
});

// Validate the live quote before accepting the order details.
$('#order-form').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  const feedback = $('#form-feedback');
  if (!orderCartItems || !orderCartItems.length) {
    feedback.textContent = 'Keranjang pesanan tidak ditemukan. Silakan kembali ke Tepinatura.';
    return;
  }
  if (!currentShippingRate) {
    feedback.textContent = 'Tarif pengiriman belum tersedia. Klik Cek Ongkos Kirim terlebih dahulu.';
    return;
  }
  const selected = selectedProductAndQuantity();
  if (selected.productTotal === null || !selected.items.length) {
    feedback.textContent = 'Periksa kembali produk, variasi, dan berat produk.';
    return;
  }
  const shippingCost = Number(currentShippingRate.discounted_cost ?? currentShippingRate.cost);
  if (!Number.isFinite(shippingCost) || shippingCost < 0) {
    feedback.textContent = 'Tarif pengiriman tidak valid. Silakan hitung ulang ongkir.';
    return;
  }
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  submitButton.textContent = 'Menyimpan pesanan…';
  feedback.textContent = 'Sedang membuat nomor pesanan. Mohon jangan tutup halaman ini.';
  try {
    const response = await fetch(SUPABASE_URL + '/functions/v1/create-order', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': SUPABASE_PUBLISHABLE_KEY,
        'Authorization': 'Bearer ' + SUPABASE_PUBLISHABLE_KEY
      },
      body: JSON.stringify({
        customer: {
          name: String(data.get('name') || '').trim(),
          phone: String(data.get('phone') || '').trim(),
          province_id: provinceSelect.value,
          regency_id: citySelect.value,
          district_id: districtSelect.value,
          address: String(data.get('address') || '').trim(),
          latitude: destinationLatInput.value,
          longitude: destinationLngInput.value
        },
        items: orderCartItems.map(item => ({
          product_id: item.id,
          variant_id: item.variantId || null,
          quantity: Number(item.quantity)
        })),
        shipping: {
          cost: shippingCost,
          courier_code: currentShippingRate.courier_code || currentShippingRate.courier || currentShippingRate.courier_name,
          courier_name: currentShippingRate.courier_name || currentShippingRate.courier_code || 'Kurir',
          service_code: currentShippingRate.service_code,
          service_name: currentShippingRate.service_name || currentShippingRate.service_code,
          etd: currentShippingRate.etd_text || currentShippingRate.etd || ''
        }
      })
    });
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.error || 'Pesanan gagal dibuat.');
    const paymentOrder = {
      id: result.order_id,
      number: result.order_number,
      total: Number(result.total_amount),
      createdAt: new Date().toISOString()
    };
    sessionStorage.setItem('tepidaun_payment_order', JSON.stringify(paymentOrder));
    sessionStorage.removeItem('tepidaun_checkout_items');
    window.location.href = 'payment.html';
  } catch (error) {
    feedback.textContent = error.message || 'Terjadi kesalahan. Silakan coba kembali.';
    submitButton.disabled = false;
    submitButton.textContent = 'Buat Pesanan';
  }
});
renderProducts();
renderCart();
loadProducts().then(() => {
  if (!document.body.classList.contains('checkout-page')) return;
  let savedItems = [];
  try { savedItems = JSON.parse(sessionStorage.getItem('tepidaun_checkout_items') || '[]'); } catch (_) {}
  if (!Array.isArray(savedItems) || !savedItems.length) {
    $('#form-feedback').textContent = 'Keranjang kosong. Silakan kembali ke Tepinatura dan pilih produk terlebih dahulu.';
    return;
  }
  orderCartItems = savedItems;
  const first = orderCartItems[0];
  productSelect.value = first.id;
  renderVariantOptions(first.variantId || '');
  quantityInput.value = String(first.quantity || 1);
  renderOrderCartItems();
  updateOrderSummary();
  invalidateShippingQuote('Produk dari keranjang sudah dimuat. Lengkapi alamat penerima, lalu cek ongkos kirim.');
  $('#pemesanan').scrollIntoView({behavior:'instant',block:'start'});
});
