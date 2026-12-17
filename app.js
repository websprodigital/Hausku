/* ==========================================================================
   HAUSKU — Interactive Single-Bottle Beverage Ordering Cart + Database Sync
   ========================================================================== */

const DEFAULT_PRODUCTS = [
  {
    id: 'green-detox',
    name: 'Green Detox Apple',
    category: 'cold-pressed',
    volume: '1 Botol • 300 ml',
    price: 18000,
    stock: 50,
    badge: 'Terlaris',
    desc: 'Perpaduan apel hijau segar, seledri organik, perasan jeruk nipis, dan madu hutan alami.',
    image: 'assets/green_detox.jpg',
  },
  {
    id: 'matcha-oat',
    name: 'Matcha Oat Latte',
    category: 'creamy',
    volume: '1 Botol • 250 ml',
    price: 22000,
    stock: 40,
    badge: 'Favorit',
    desc: 'Matcha ceremonial Uji Jepang berpadu susu oat creamy lembut dengan manis yang pas.',
    image: 'assets/matcha_oat.jpg',
  },
  {
    id: 'kiwi-mint',
    name: 'Kiwi Mint Splash',
    category: 'fruity',
    volume: '1 Botol • 300 ml',
    price: 19000,
    stock: 45,
    badge: 'Segar',
    desc: 'Sari buah kiwi segar dengan potongan bulir asli dan aroma daun mint dingin menyegarkan.',
    image: 'assets/kiwi_mint.jpg',
  },
  {
    id: 'honey-lemon',
    name: 'Honey Lemon Lime',
    category: 'cold-pressed',
    volume: '1 Botol • 300 ml',
    price: 15000,
    stock: 60,
    badge: 'Hemat',
    desc: 'Perasan lemon segar, jeruk nipis lokal, dan madu murni pilihan kaya vitamin C.',
    image: 'assets/honey_lemon.jpg',
  },
  {
    id: 'melon-lychee',
    name: 'Melon Lychee Fresh',
    category: 'fruity',
    volume: '1 Botol • 300 ml',
    price: 17000,
    stock: 45,
    badge: 'Baru',
    desc: 'Sari melon hijau manis dipadukan leci asli dan potongan nata de coco kenyal di dalam botol.',
    image: 'assets/melon_lychee.jpg',
  },
  {
    id: 'avocado-pistachio',
    name: 'Avocado Pistachio Cream',
    category: 'creamy',
    volume: '1 Botol • 250 ml',
    price: 24000,
    stock: 35,
    badge: 'Premium',
    desc: 'Alpukat mentega pilihan yang lembut berpadu gurihnya kacang pistachio panggang.',
    image: 'assets/avocado_pistachio.jpg',
  },
];

let PRODUCTS = [...DEFAULT_PRODUCTS];
let FREE_SHIPPING_MIN = 50000;
let SHIPPING_FEE = 8000;
let WHATSAPP_NUMBER = '';

const STORAGE_KEY = 'hausku_cart_v1';
const LOCAL_ORDERS_KEY = 'hausku_orders_v1';

let cart = loadCart();
let activeCategory = 'semua';
let drawerStep = 'cart'; // 'cart' | 'checkout'
let lastOrderText = '';
let toastTimer = null;

// DOM Elements
const productGrid = document.getElementById('product-grid');
const categoryTabs = document.getElementById('category-tabs');
const cartButton = document.getElementById('cart-button');
const cartCountBadge = document.getElementById('cart-count-badge');
const drawerBackdrop = document.getElementById('drawer-backdrop');
const cartDrawer = document.getElementById('cart-drawer');
const closeCartBtn = document.getElementById('close-cart-btn');
const browseMenuBtn = document.getElementById('browse-menu-btn');
const drawerItemSummary = document.getElementById('drawer-item-summary');
const shippingBarWrap = document.getElementById('shipping-bar-wrap');
const shippingBarText = document.getElementById('shipping-bar-text');
const shippingBarFill = document.getElementById('shipping-bar-fill');
const cartView = document.getElementById('cart-view');
const emptyCartState = document.getElementById('empty-cart-state');
const cartItemsList = document.getElementById('cart-items-list');
const drawerFooter = document.getElementById('drawer-footer');
const summaryQty = document.getElementById('summary-qty');
const summarySubtotal = document.getElementById('summary-subtotal');
const summaryShipping = document.getElementById('summary-shipping');
const summaryTotal = document.getElementById('summary-total');
const cartStepActions = document.getElementById('cart-step-actions');
const checkoutStepActions = document.getElementById('checkout-step-actions');
const clearCartBtn = document.getElementById('clear-cart-btn');
const proceedCheckoutBtn = document.getElementById('proceed-checkout-btn');
const backToCartBtn = document.getElementById('back-to-cart-btn');
const checkoutForm = document.getElementById('checkout-form');
const confirmOrderBtn = document.getElementById('confirm-order-btn');
const formError = document.getElementById('form-error');
const receiptModal = document.getElementById('receipt-modal');
const receiptDetails = document.getElementById('receipt-details');
const copyOrderBtn = document.getElementById('copy-order-btn');
const waOrderLink = document.getElementById('wa-order-link');
const newOrderBtn = document.getElementById('new-order-btn');
const toastEl = document.getElementById('toast');

function loadCart() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveCart() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
  } catch {
    // Ignore storage errors in sandboxed frames
  }
}

function saveLocalOrderBackup(order) {
  try {
    const raw = localStorage.getItem(LOCAL_ORDERS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    list.unshift(order);
    localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage errors
  }
}

async function loadProductsFromDatabase() {
  try {
    const res = await fetch('/api/products', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    if (Array.isArray(data.products) && data.products.length > 0) {
      PRODUCTS = data.products;
    }
    if (data.meta) {
      if (typeof data.meta.freeShippingMin === 'number') FREE_SHIPPING_MIN = data.meta.freeShippingMin;
      if (typeof data.meta.shippingFee === 'number') SHIPPING_FEE = data.meta.shippingFee;
      if (typeof data.meta.whatsappNumber === 'string') WHATSAPP_NUMBER = data.meta.whatsappNumber;
    }
    renderAll();
  } catch {
    // Fallback gracefully to DEFAULT_PRODUCTS when hosted as static files (e.g. GitHub Pages)
  }
}

function formatRupiah(amount) {
  return 'Rp ' + amount.toLocaleString('id-ID');
}

function getCartEntries() {
  return Object.entries(cart)
    .map(([id, qty]) => {
      const product = PRODUCTS.find((p) => p.id === id);
      return product && qty > 0 ? { product, qty } : null;
    })
    .filter(Boolean);
}

function getCartTotals() {
  const entries = getCartEntries();
  const totalQty = entries.reduce((sum, item) => sum + item.qty, 0);
  const subtotal = entries.reduce((sum, item) => sum + item.product.price * item.qty, 0);
  const isFreeShipping = subtotal >= FREE_SHIPPING_MIN || totalQty === 0;
  const shipping = totalQty === 0 ? 0 : isFreeShipping ? 0 : SHIPPING_FEE;
  return {
    entries,
    totalQty,
    subtotal,
    shipping,
    isFreeShipping,
    total: subtotal + shipping,
  };
}

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('show');
  }, 2400);
}

function triggerCartPop() {
  cartButton.classList.remove('cart-pop');
  void cartButton.offsetWidth;
  cartButton.classList.add('cart-pop');
  setTimeout(() => {
    cartButton.classList.remove('cart-pop');
  }, 500);
}

function updateQty(productId, delta) {
  const product = PRODUCTS.find((p) => p.id === productId);
  if (!product) return;

  const current = cart[productId] || 0;
  const next = current + delta;

  if (next <= 0) {
    delete cart[productId];
    showToast(`${product.name} dihapus dari keranjang`);
  } else {
    cart[productId] = next;
    if (delta > 0) {
      triggerCartPop();
      showToast(`${product.name} (+1 botol) masuk keranjang`);
    }
  }

  saveCart();
  renderAll();
}

function removeItem(productId) {
  const product = PRODUCTS.find((p) => p.id === productId);
  delete cart[productId];
  saveCart();
  if (product) showToast(`${product.name} dihapus dari keranjang`);
  renderAll();
}

function clearCart() {
  cart = {};
  saveCart();
  setDrawerStep('cart');
  renderAll();
  showToast('Keranjang pembelian dikosongkan');
}

function renderProducts() {
  const filtered =
    activeCategory === 'semua'
      ? PRODUCTS
      : PRODUCTS.filter((p) => p.category === activeCategory);

  productGrid.innerHTML = filtered
    .map((product) => {
      const qty = cart[product.id] || 0;
      const actionHtml =
        qty > 0
          ? `
            <div class="qty-stepper" aria-label="Jumlah ${product.name}">
              <button type="button" class="qty-btn" data-action="dec" data-id="${product.id}" aria-label="Kurangi ${product.name}">&minus;</button>
              <span class="qty-count">${qty}</span>
              <button type="button" class="qty-btn" data-action="inc" data-id="${product.id}" aria-label="Tambah ${product.name}">+</button>
            </div>
          `
          : `
            <button type="button" class="add-btn" data-action="add" data-id="${product.id}" id="add-btn-${product.id}">
              <span>+ Tambah</span>
            </button>
          `;

      return `
        <article class="product-card" data-product-id="${product.id}">
          <div class="product-media">
            <img src="${product.image}" alt="HAUSKU ${product.name} ${product.volume}" class="product-img" loading="lazy" />
            <span class="product-badge">${product.badge}</span>
            <span class="product-size-tag">${product.volume}</span>
          </div>
          <div class="product-content">
            <h3 class="product-name">${product.name}</h3>
            <p class="product-desc">${product.desc}</p>
            <div class="product-footer">
              <div class="price-block">
                <span class="price-value">${formatRupiah(product.price)}</span>
                <span class="price-unit">/ 1 botol</span>
              </div>
              ${actionHtml}
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

function renderHeaderCart() {
  const { totalQty } = getCartTotals();
  cartCountBadge.textContent = totalQty;

  if (totalQty > 0) {
    cartButton.classList.add('has-order');
    cartButton.setAttribute('aria-label', `Buka Keranjang Pembelian, ${totalQty} botol dipesan`);
  } else {
    cartButton.classList.remove('has-order');
    cartButton.setAttribute('aria-label', 'Buka Keranjang Pembelian, kosong');
  }
}

function renderCartDrawer() {
  const { entries, totalQty, subtotal, shipping, isFreeShipping, total } = getCartTotals();

  drawerItemSummary.textContent =
    totalQty > 0 ? `${totalQty} botol di keranjang` : 'Belum ada pesanan';

  if (totalQty === 0) {
    emptyCartState.hidden = false;
    cartItemsList.innerHTML = '';
    drawerFooter.hidden = true;
    shippingBarWrap.hidden = true;
    setDrawerStep('cart');
    return;
  }

  emptyCartState.hidden = true;
  drawerFooter.hidden = false;
  shippingBarWrap.hidden = false;

  const progress = Math.min(100, Math.round((subtotal / FREE_SHIPPING_MIN) * 100));
  shippingBarFill.style.width = `${progress}%`;
  if (isFreeShipping) {
    shippingBarText.textContent = 'Selamat! Pesanan HAUSKU Anda mendapatkan Gratis Ongkir.';
  } else {
    const remaining = FREE_SHIPPING_MIN - subtotal;
    shippingBarText.textContent = `Tambah ${formatRupiah(remaining)} lagi untuk Gratis Ongkir!`;
  }

  cartItemsList.innerHTML = entries
    .map(
      ({ product, qty }) => `
        <div class="cart-item">
          <img src="${product.image}" alt="${product.name}" class="cart-item-img" />
          <div class="cart-item-info">
            <div class="cart-item-top">
              <div>
                <h4 class="cart-item-name">${product.name}</h4>
                <span class="cart-item-meta">${product.volume} &bull; ${formatRupiah(product.price)}</span>
              </div>
              <button type="button" class="remove-item-btn" data-action="remove" data-id="${product.id}" aria-label="Hapus ${product.name}">
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M3.5 5.5h13M8 5.5V4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.5m-6.5 0l.7 10a1.5 1.5 0 0 0 1.5 1.5h4.6a1.5 1.5 0 0 0 1.5-1.5l.7-10"/>
                </svg>
              </button>
            </div>
            <div class="cart-item-bottom">
              <div class="qty-stepper">
                <button type="button" class="qty-btn" data-action="dec" data-id="${product.id}" aria-label="Kurangi">&minus;</button>
                <span class="qty-count">${qty}</span>
                <button type="button" class="qty-btn" data-action="inc" data-id="${product.id}" aria-label="Tambah">+</button>
              </div>
              <span class="cart-item-subtotal">${formatRupiah(product.price * qty)}</span>
            </div>
          </div>
        </div>
      `
    )
    .join('');

  summaryQty.textContent = totalQty;
  summarySubtotal.textContent = formatRupiah(subtotal);
  summaryShipping.textContent = shipping === 0 ? 'GRATIS' : formatRupiah(shipping);
  summaryTotal.textContent = formatRupiah(total);
}

function setDrawerStep(step) {
  drawerStep = step;
  const isCheckout = step === 'checkout';
  cartView.hidden = isCheckout;
  checkoutForm.hidden = !isCheckout;
  cartStepActions.hidden = isCheckout;
  checkoutStepActions.hidden = !isCheckout;
  formError.hidden = true;
}

function openDrawer() {
  drawerBackdrop.hidden = false;
  cartDrawer.hidden = false;
  requestAnimationFrame(() => {
    drawerBackdrop.classList.add('open');
    cartDrawer.classList.add('open');
  });
  cartButton.setAttribute('aria-expanded', 'true');
  document.body.style.overflow = 'hidden';
}

function closeDrawer() {
  drawerBackdrop.classList.remove('open');
  cartDrawer.classList.remove('open');
  cartButton.setAttribute('aria-expanded', 'false');
  document.body.style.overflow = '';
  setTimeout(() => {
    if (!cartDrawer.classList.contains('open')) {
      drawerBackdrop.hidden = true;
      cartDrawer.hidden = true;
    }
  }, 300);
}

async function handleCheckoutSubmit(event) {
  event.preventDefault();
  const { entries, totalQty, subtotal, shipping, total } = getCartTotals();
  if (totalQty === 0) return;

  const name = document.getElementById('customer-name').value.trim();
  const phone = document.getElementById('customer-phone').value.trim();
  const address = document.getElementById('customer-address').value.trim();
  const notes = document.getElementById('customer-notes').value.trim();
  const payment = checkoutForm.querySelector('input[name="payment"]:checked')?.value || 'QRIS';

  if (!name || !phone || !address) {
    formError.textContent = 'Mohon lengkapi Nama, Nomor WhatsApp, dan Alamat Pengiriman.';
    formError.hidden = false;
    return;
  }

  formError.hidden = true;
  confirmOrderBtn.disabled = true;
  confirmOrderBtn.textContent = 'Menyimpan Pesanan...';

  let savedOrder = null;
  let storageMode = 'Database Lokal';

  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: name,
        customerPhone: phone,
        customerAddress: address,
        paymentMethod: payment,
        notes,
        items: entries.map(({ product, qty }) => ({ productId: product.id, qty })),
      }),
    });
    if (res.ok) {
      const payload = await res.json();
      if (payload.order) {
        savedOrder = payload.order;
        storageMode = 'Database Server HAUSKU';
      }
    }
  } catch {
    // Fallback to client-side storage if opened statically without server.js
  }

  if (!savedOrder) {
    savedOrder = {
      orderId: 'HSK-' + Date.now().toString().slice(-6),
      createdAt: new Date().toISOString(),
      customerName: name,
      customerPhone: phone,
      customerAddress: address,
      paymentMethod: payment,
      notes,
      items: entries.map(({ product, qty }) => ({
        productId: product.id,
        name: product.name,
        volume: product.volume,
        unitPrice: product.price,
        qty,
        lineTotal: product.price * qty,
      })),
      totalBottles: totalQty,
      subtotal,
      shipping,
      total,
      status: 'Menunggu',
    };
  }

  saveLocalOrderBackup(savedOrder);

  confirmOrderBtn.disabled = false;
  confirmOrderBtn.textContent = 'Konfirmasi Pesanan';

  const itemsLinesHtml = savedOrder.items
    .map(
      (item) => `
        <div class="receipt-line">
          <span>${item.qty}x ${escapeHtml(item.name)}</span>
          <strong>${formatRupiah(item.lineTotal)}</strong>
        </div>
      `
    )
    .join('');

  receiptDetails.innerHTML = `
    <div class="receipt-line"><span>Kode Order</span><strong>${escapeHtml(savedOrder.orderId)}</strong></div>
    <div class="receipt-line"><span>Tersimpan di</span><strong>${escapeHtml(storageMode)}</strong></div>
    <div class="receipt-line"><span>Pemesan</span><strong>${escapeHtml(savedOrder.customerName)}</strong></div>
    <div class="receipt-line"><span>WhatsApp</span><span>${escapeHtml(savedOrder.customerPhone)}</span></div>
    <div class="receipt-line"><span>Pembayaran</span><strong>${escapeHtml(savedOrder.paymentMethod)}</strong></div>
    <div class="receipt-divider"></div>
    ${itemsLinesHtml}
    <div class="receipt-divider"></div>
    <div class="receipt-line"><span>Subtotal (${savedOrder.totalBottles} botol)</span><span>${formatRupiah(savedOrder.subtotal)}</span></div>
    <div class="receipt-line"><span>Ongkos Kirim</span><span>${savedOrder.shipping === 0 ? 'GRATIS' : formatRupiah(savedOrder.shipping)}</span></div>
    <div class="receipt-line"><strong>Total Bayar</strong><strong>${formatRupiah(savedOrder.total)}</strong></div>
    ${savedOrder.notes ? `<div class="receipt-divider"></div><div><strong>Catatan:</strong> ${escapeHtml(savedOrder.notes)}</div>` : ''}
  `;

  const plainItems = savedOrder.items
    .map((item) => `- ${item.qty}x ${item.name} (${item.volume}) = ${formatRupiah(item.lineTotal)}`)
    .join('\n');

  lastOrderText = [
    `Halo HAUSKU! Saya ingin konfirmasi pesanan:`,
    `Kode Order: ${savedOrder.orderId}`,
    `Nama: ${savedOrder.customerName}`,
    `WhatsApp: ${savedOrder.customerPhone}`,
    `Alamat: ${savedOrder.customerAddress}`,
    `Pembayaran: ${savedOrder.paymentMethod}`,
    savedOrder.notes ? `Catatan: ${savedOrder.notes}` : null,
    ``,
    `Pesanan (${savedOrder.totalBottles} botol):`,
    plainItems,
    ``,
    `Ongkir: ${savedOrder.shipping === 0 ? 'GRATIS' : formatRupiah(savedOrder.shipping)}`,
    `Total: ${formatRupiah(savedOrder.total)}`,
  ]
    .filter((line) => line !== null)
    .join('\n');

  const waBase = WHATSAPP_NUMBER ? `https://wa.me/${WHATSAPP_NUMBER}` : 'https://wa.me/';
  waOrderLink.href = `${waBase}?text=${encodeURIComponent(lastOrderText)}`;

  // Clear cart after order placed
  cart = {};
  saveCart();
  checkoutForm.reset();
  setDrawerStep('cart');
  closeDrawer();
  renderAll();

  receiptModal.hidden = false;
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function renderAll() {
  renderProducts();
  renderHeaderCart();
  renderCartDrawer();
}

// Event Listeners
categoryTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('.cat-tab');
  if (!btn) return;
  activeCategory = btn.dataset.category;
  categoryTabs.querySelectorAll('.cat-tab').forEach((tab) => {
    const isActive = tab === btn;
    tab.classList.toggle('active', isActive);
    tab.setAttribute('aria-selected', String(isActive));
  });
  renderProducts();
});

productGrid.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const { action, id } = btn.dataset;
  if (action === 'add' || action === 'inc') updateQty(id, 1);
  if (action === 'dec') updateQty(id, -1);
});

cartItemsList.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const { action, id } = btn.dataset;
  if (action === 'inc') updateQty(id, 1);
  if (action === 'dec') updateQty(id, -1);
  if (action === 'remove') removeItem(id);
});

cartButton.addEventListener('click', openDrawer);
closeCartBtn.addEventListener('click', closeDrawer);
drawerBackdrop.addEventListener('click', closeDrawer);

browseMenuBtn.addEventListener('click', () => {
  closeDrawer();
  document.getElementById('katalog').scrollIntoView({ behavior: 'smooth' });
});

clearCartBtn.addEventListener('click', clearCart);
proceedCheckoutBtn.addEventListener('click', () => setDrawerStep('checkout'));
backToCartBtn.addEventListener('click', () => setDrawerStep('cart'));
checkoutForm.addEventListener('submit', handleCheckoutSubmit);

copyOrderBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(lastOrderText);
    showToast('Ringkasan pesanan berhasil disalin!');
  } catch {
    showToast('Gagal menyalin otomatis, silakan gunakan tombol WhatsApp.');
  }
});

newOrderBtn.addEventListener('click', () => {
  receiptModal.hidden = true;
});

receiptModal.addEventListener('click', (e) => {
  if (e.target === receiptModal) receiptModal.hidden = true;
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!receiptModal.hidden) receiptModal.hidden = true;
    else if (cartDrawer.classList.contains('open')) closeDrawer();
  }
});

// Initial render + sync from database API if server is running
renderAll();
loadProductsFromDatabase();
