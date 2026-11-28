'use strict';

const state = {
  products: [],
  cart: loadCart(),
  filter: 'All',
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
function money(kes) { return 'KSh ' + Number(kes).toLocaleString('en-KE'); }
function esc(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function renderFilters() {
  const el = document.getElementById('filters');
  const cats = ['All', ...new Set(state.products.map((p) => p.category))];
  el.innerHTML = cats.map((c) => `<button class="filter${c === state.filter ? ' active' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
  el.querySelectorAll('.filter').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.filter = btn.dataset.cat;
      renderFilters();
      renderProducts();
    });
  });
}

function renderProducts() {
  const grid = document.getElementById('productGrid');
  const list = state.products.filter((p) => state.filter === 'All' || p.category === state.filter);
  grid.innerHTML = list.map((p) => `
    <article class="product-card">
      <div class="product-media">
        <img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">
        ${p.badge ? `<span class="product-badge">${esc(p.badge)}</span>` : ''}
        <button class="add-button" data-add="${esc(p.id)}">Add to bag — ${money(p.price)}</button>
      </div>
      <div class="product-info">
        <span class="product-category">${esc(p.category)}</span>
        <h3 class="product-name">${esc(p.name)}</h3>
        <span class="product-price">${money(p.price)}</span>
      </div>
    </article>`).join('');
  grid.querySelectorAll('[data-add]').forEach((btn) => {
    btn.addEventListener('click', () => addToCart(btn.dataset.add));
  });
}

function addToCart(id) {
  const product = state.products.find((p) => p.id === id);
  if (!product) return;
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
    return `<div class="cart-line">
      <img src="${esc(p.image)}" alt="${esc(p.name)}">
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
  document.getElementById('drawer').classList.add('open');
  document.getElementById('drawer').setAttribute('aria-hidden', 'false');
  document.getElementById('drawerBackdrop').hidden = false;
  requestAnimationFrame(() => document.getElementById('drawerBackdrop').classList.add('show'));
}
function closeDrawer() {
  document.getElementById('drawer').classList.remove('open');
  document.getElementById('drawer').setAttribute('aria-hidden', 'true');
  const bd = document.getElementById('drawerBackdrop');
  bd.classList.remove('show');
  setTimeout(() => { bd.hidden = true; }, 250);
}

function openCheckout() {
  if (!state.cart.length) return;
  closeDrawer();
  const summary = document.getElementById('orderSummary');
  summary.innerHTML = state.cart.map((l) => {
    const p = state.products.find((x) => x.id === l.id);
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
  spinner.hidden = mode !== 'loading';
  icon.hidden = mode === 'loading';
  icon.textContent = mode === 'success' ? '🔒' : '⚠️';
  document.getElementById('statusTitle').textContent = title;
  document.getElementById('statusText').textContent = text;
  actions.hidden = mode !== 'success' || !url;
  if (url) document.getElementById('openPaymentUrl').href = url;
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
    localStorage.removeItem('gc-cart');
    state.cart = [];
    renderCart();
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
    closeDrawer();
    closeCheckout();
  });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
