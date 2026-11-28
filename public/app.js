'use strict';

const state = {
  products: [],
  cart: loadCart(),
  filter: 'All',
  search: '',
};

function loadCart() {
  try {
    const raw = JSON.parse(localStorage.getItem('gc-cart') || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch (_) { return []; }
}
function saveCart() {
  localStorage.setItem('gc-cart', JSON.stringify(state.cart));
  renderCart();
}
function clearCart() {
  localStorage.removeItem('gc-cart');
  state.cart = [];
  renderCart();
}
function money(kes) { return 'KSh ' + Number(kes).toLocaleString('en-KE'); }
function esc(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function notifyUrl(name) {
  return 'https://wa.me/254759899617?text=' + encodeURIComponent('Hi Georgina Collections! Notify me when ' + name + ' is available.');
}
function tileInitial(p) {
  const src = (p.category || p.name || 'G').trim();
  return esc((src.charAt(0) || 'G').toUpperCase());
}
// Derive availability from either the current flag or the legacy one so an
// old cached /api/products response cannot add an unavailable item.
function isAvailable(p) {
  return p && p.available !== false && !p.comingSoon;
}

function renderFilters() {
  const el = document.getElementById('filters');
  const seen = new Set();
  const cats = [];
  state.products.forEach((p) => {
    if (p.category && !seen.has(p.category)) { seen.add(p.category); cats.push(p.category); }
  });
  const all = ['All', ...cats];
  el.innerHTML = all.map((c) => `<button class="filter${c === state.filter ? ' active' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
  el.querySelectorAll('.filter').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.filter = btn.dataset.cat;
      renderFilters();
      renderProducts();
    });
  });
}

function matchesSearch(p) {
  const q = state.search.trim().toLowerCase();
  if (!q) return true;
  return (p.name + ' ' + p.category).toLowerCase().includes(q);
}

function renderProducts() {
  const grid = document.getElementById('productGrid');
  const list = state.products.filter((p) => (state.filter === 'All' || p.category === state.filter) && matchesSearch(p));
  if (!list.length) {
    grid.innerHTML = '<p>No pieces match your search. Try another word or category.</p>';
    return;
  }
  grid.innerHTML = list.map((p) => {
    const media = p.image
      ? `<img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">`
      : `<div class="product-placeholder" aria-hidden="true"><span>${tileInitial(p)}</span></div>`;
    const available = isAvailable(p);
    const badge = !available ? 'Coming soon' : (p.stockPhoto ? 'Representative photo' : p.badge);
    const action = !available
      ? `<a class="notify-button" href="${esc(notifyUrl(p.name))}" target="_blank" rel="noopener">Notify me</a>`
      : `<button class="add-button" data-add="${esc(p.id)}">Add to bag — ${money(p.price)}</button>`;
    return `
    <article class="product-card">
      <div class="product-media">
        ${media}
        ${badge ? `<span class="product-badge">${esc(badge)}</span>` : ''}
        ${action}
      </div>
      <div class="product-info">
        <span class="product-category">${esc(p.category)}</span>
        <h3 class="product-name">${esc(p.name)}</h3>
        <span class="product-price">${money(p.price)}</span>
      </div>
    </article>`;
  }).join('');
  grid.querySelectorAll('[data-add]').forEach((btn) => {
    btn.addEventListener('click', () => addToCart(btn.dataset.add));
  });
}

function addToCart(id) {
  const product = state.products.find((p) => p.id === id);
  if (!isAvailable(product)) return;
  const line = state.cart.find((l) => l.id === id);
  if (line) line.quantity += 1;
  else state.cart.push({ id, quantity: 1 });
  saveCart();
  openDrawer();
}

function cartTotal() {
  return state.cart.reduce((sum, l) => {
    const p = state.products.find((x) => x.id === l.id);
    return sum + (p ? p.price * l.quantity : 0);
  }, 0);
}
function cartCount() { return state.cart.reduce((s, l) => s + l.quantity, 0); }

function renderCart() {
  const count = cartCount();
  document.getElementById('cartCount').textContent = count;
  document.getElementById('drawerCount').textContent = '(' + count + ')';
  document.getElementById('cartTotal').textContent = money(cartTotal());
  const body = document.getElementById('cartItems');
  const foot = document.getElementById('drawerFoot');
  if (!state.cart.length) {
    body.innerHTML = '<div class="empty-cart"><strong>Your bag is empty</strong>Good style starts somewhere — pick a piece you love.</div>';
    foot.hidden = true;
    return;
  }
  foot.hidden = false;
  body.innerHTML = state.cart.map((l) => {
    const p = state.products.find((x) => x.id === l.id);
    if (!p) return '';
    const thumb = p.image
      ? `<img src="${esc(p.image)}" alt="${esc(p.name)}">`
      : `<div class="cart-placeholder" aria-hidden="true"><span>${tileInitial(p)}</span></div>`;
    return `<div class="cart-line">
      ${thumb}
      <div class="cart-line-info">
        <strong>${esc(p.name)}</strong>
        <small>${money(p.price)} each</small>
        <div class="qty">
          <button data-dec="${esc(p.id)}" aria-label="Decrease quantity">−</button>
          <span>${l.quantity}</span>
          <button data-inc="${esc(p.id)}" aria-label="Increase quantity">+</button>
        </div>
      </div>
      <button class="remove-line" data-remove="${esc(p.id)}">Remove</button>
    </div>`;
  }).join('');
  body.querySelectorAll('[data-inc]').forEach((b) => b.addEventListener('click', () => changeQty(b.dataset.inc, 1)));
  body.querySelectorAll('[data-dec]').forEach((b) => b.addEventListener('click', () => changeQty(b.dataset.dec, -1)));
  body.querySelectorAll('[data-remove]').forEach((b) => b.addEventListener('click', () => removeLine(b.dataset.remove)));
}

function changeQty(id, delta) {
  const line = state.cart.find((l) => l.id === id);
  if (!line) return;
  line.quantity += delta;
  if (line.quantity <= 0) state.cart = state.cart.filter((l) => l.id !== id);
  saveCart();
}
function removeLine(id) {
  state.cart = state.cart.filter((l) => l.id !== id);
  saveCart();
}

function openDrawer() {
  const drawer = document.getElementById('drawer');
  drawer.classList.add('open');
  drawer.setAttribute('aria-hidden', 'false');
  document.getElementById('cartButton').setAttribute('aria-expanded', 'true');
  document.getElementById('drawerBackdrop').hidden = false;
  requestAnimationFrame(() => document.getElementById('drawerBackdrop').classList.add('show'));
  document.getElementById('closeDrawer').focus();
}
function closeDrawer() {
  const drawer = document.getElementById('drawer');
  drawer.classList.remove('open');
  drawer.setAttribute('aria-hidden', 'true');
  document.getElementById('cartButton').setAttribute('aria-expanded', 'false');
  const bd = document.getElementById('drawerBackdrop');
  bd.classList.remove('show');
  setTimeout(() => { bd.hidden = true; }, 250);
  document.getElementById('cartButton').focus();
}

function openCheckout() {
  if (!state.cart.length) return;
  closeDrawer();
  const summary = document.getElementById('orderSummary');
  summary.innerHTML = state.cart.map((l) => {
    const p = state.products.find((x) => x.id === l.id);
    if (!p) return '';
    return `<div><span>${l.quantity} × ${esc(p.name)}</span><span>${money(p.price * l.quantity)}</span></div>`;
  }).join('') + `<div class="total"><span>Total</span><span>${money(cartTotal())}</span></div>`;
  document.getElementById('payAmount').textContent = money(cartTotal());
  updateContactField();
  document.getElementById('checkoutModal').hidden = false;
}
function closeCheckout() { document.getElementById('checkoutModal').hidden = true; }

function updateContactField() {
  const method = document.querySelector('input[name="method"]:checked').value;
  const label = document.getElementById('contactLabel');
  const input = document.getElementById('contactInput');
  if (method === 'mpesa') {
    label.textContent = 'M-Pesa phone number';
    input.placeholder = '0712 345 678';
    input.setAttribute('inputmode', 'tel');
    input.setAttribute('autocomplete', 'tel');
  } else {
    label.textContent = 'Email address';
    input.placeholder = 'you@example.com';
    input.setAttribute('inputmode', 'email');
    input.setAttribute('autocomplete', 'email');
  }
  input.value = '';
  document.getElementById('formError').hidden = true;
}

function showStatus({ mode, title, text, url }) {
  document.getElementById('checkoutModal').hidden = true;
  const modal = document.getElementById('statusModal');
  modal.hidden = false;
  const spinner = document.getElementById('statusSpinner');
  const icon = document.getElementById('statusIcon');
  const actions = document.getElementById('statusActions');
  const payLink = document.getElementById('openPaymentUrl');
  const closeBtn = document.getElementById('statusClose');
  spinner.hidden = mode !== 'loading';
  icon.hidden = mode === 'loading';
  icon.textContent = mode === 'success' ? '🔒' : '⚠️';
  document.getElementById('statusTitle').textContent = title;
  document.getElementById('statusText').textContent = text;
  actions.hidden = mode !== 'success' || !url;
  payLink.hidden = !url;
  if (url) payLink.href = url;
  closeBtn.textContent = 'Back to shop';
}

function showPaid(invoiceId) {
  const ref = String(invoiceId).slice(0, 8);
  clearCart();
  document.getElementById('checkoutModal').hidden = true;
  const modal = document.getElementById('statusModal');
  modal.hidden = false;
  document.getElementById('statusSpinner').hidden = true;
  const icon = document.getElementById('statusIcon');
  icon.hidden = false;
  icon.textContent = '✅';
  document.getElementById('statusTitle').textContent = 'Payment confirmed — Order ' + ref;
  document.getElementById('statusText').textContent = 'Thank you! Your order is confirmed. We will be in touch shortly.';
  const actions = document.getElementById('statusActions');
  actions.hidden = false;
  document.getElementById('openPaymentUrl').hidden = true;
  document.getElementById('statusClose').textContent = 'Back to shop';
}

async function pollOrderStatus(invoiceId, paymentUrl) {
  for (let attempt = 0; attempt < 15; attempt += 1) {
    await new Promise((r) => setTimeout(r, 4000));
    if (document.getElementById('statusModal').hidden) return;
    try {
      const res = await fetch('/api/order-status?invoiceId=' + encodeURIComponent(invoiceId));
      const data = await res.json();
      // Lago payment_status is 'succeeded' once settled. Never treat
      // invoice status 'finalized' as paid — it is set before payment.
      if (data && (data.paymentStatus === 'succeeded' || data.paymentStatus === 'paid')) {
        showPaid(invoiceId);
        return;
      }
    } catch (_) { /* keep polling */ }
  }
  showWaiting(paymentUrl, true);
}

function showWaiting(url, timedOut = false) {
  document.getElementById('statusText').textContent = timedOut
    ? 'Payment confirmation is taking longer than usual. If you have completed payment, check again below — the order reference is ' + (document.getElementById('statusTitle').textContent.match(/Order ([A-Za-z0-9-]+)/) || [])[1] + '.'
    : 'Still waiting — complete payment in the other tab, then come back.';
  const actions = document.getElementById('statusActions');
  actions.hidden = false;
  const payLink = document.getElementById('openPaymentUrl');
  payLink.hidden = !url;
  if (url) payLink.href = url;
  if (timedOut) {
    let recheck = document.getElementById('recheckButton');
    if (!recheck) {
      recheck = document.createElement('button');
      recheck.id = 'recheckButton';
      recheck.className = 'text-link';
      recheck.type = 'button';
      recheck.textContent = 'Check payment again';
      document.getElementById('statusActions').appendChild(recheck);
    }
    recheck.hidden = false;
    recheck.onclick = async () => {
      const invoiceId = document.getElementById('statusTitle').textContent.match(/Order ([A-Za-z0-9-]+)/);
      if (!invoiceId) return;
      try {
        const res = await fetch('/api/order-status?invoiceId=' + encodeURIComponent(invoiceId[1]));
        const data = await res.json();
        if (data && (data.paymentStatus === 'succeeded' || data.paymentStatus === 'paid')) {
          showPaid(invoiceId[1]);
        } else {
          document.getElementById('statusText').textContent = 'Not confirmed yet. If you just paid, give it a moment and check again. You can also WhatsApp us with your order reference.';
        }
      } catch (_) {
        document.getElementById('statusText').textContent = 'Could not reach the server. Please try again.';
      }
    };
  }
}

async function submitCheckout(event) {
  event.preventDefault();
  const errEl = document.getElementById('formError');
  const method = document.querySelector('input[name="method"]:checked').value;
  const contact = document.getElementById('contactInput').value.trim();
  if (!contact) {
    errEl.textContent = method === 'mpesa' ? 'Enter your M-Pesa phone number.' : 'Enter your email address.';
    errEl.hidden = false;
    return;
  }
  const btn = document.getElementById('payButton');
  btn.disabled = true;
  btn.textContent = 'Opening checkout…';
  errEl.hidden = true;
  showStatus({ mode: 'loading', title: 'Opening secure checkout…', text: 'Creating your order with the payment gateway. Please wait a moment.' });
  try {
    const res = await fetch('/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: state.cart, method, contact }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Checkout failed');
    showStatus({
      mode: 'success',
      title: method === 'mpesa' ? 'Check your phone 📲' : 'Ready to pay 💳',
      text: method === 'mpesa'
        ? 'An M-Pesa STK push has been sent. Enter your PIN on your phone to complete payment.'
        : 'Your secure Paystack checkout page is ready. Complete payment there to confirm your order.',
      url: data.paymentUrl,
    });
    if (data.invoiceId) pollOrderStatus(data.invoiceId, data.paymentUrl);
  } catch (e) {
    showStatus({
      mode: 'error',
      title: 'Could not start checkout',
      text: e.message || 'Something went wrong. Please try again or WhatsApp us for help.',
    });
  } finally {
    btn.disabled = false;
    btn.textContent = 'Pay ' + money(cartTotal()) + ' →';
  }
}

async function init() {
  document.getElementById('year').textContent = new Date().getFullYear();
  try {
    const res = await fetch('/api/products');
    const data = await res.json();
    state.products = data.products || [];
    renderFilters();
    renderProducts();
    renderCart();
  } catch (_) {
    document.getElementById('productGrid').innerHTML = '<p>Could not load products. Please refresh.</p>';
  }

  document.getElementById('cartButton').addEventListener('click', openDrawer);
  document.getElementById('closeDrawer').addEventListener('click', closeDrawer);
  document.getElementById('drawerBackdrop').addEventListener('click', closeDrawer);
  document.getElementById('checkoutButton').addEventListener('click', openCheckout);
  document.getElementById('clearBag').addEventListener('click', () => {
    if (!state.cart.length) return;
    if (window.confirm('Clear your bag?')) clearCart();
  });
  document.getElementById('searchInput').addEventListener('input', (e) => {
    state.search = e.target.value;
    renderProducts();
  });
  document.getElementById('closeCheckout').addEventListener('click', closeCheckout);
  document.getElementById('checkoutModal').addEventListener('click', (e) => {
    if (e.target.id === 'checkoutModal') closeCheckout();
  });
  document.getElementById('statusClose').addEventListener('click', () => {
    document.getElementById('statusModal').hidden = true;
  });
  document.querySelectorAll('input[name="method"]').forEach((r) => r.addEventListener('change', updateContactField));
  document.getElementById('checkoutForm').addEventListener('submit', submitCheckout);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!document.getElementById('statusModal').hidden) document.getElementById('statusModal').hidden = true;
    closeDrawer();
    closeCheckout();
  });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
