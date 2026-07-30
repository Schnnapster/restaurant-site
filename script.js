/**
 * script.js — загальна логіка сторінки:
 * рендер меню з табами категорій, модальне вікно страви,
 * мобільна навігація, toast-повідомлення.
 */

let activeCategory = MENU_CATEGORIES[0].key; // поточна вкладка меню
let modalDish = null;                        // страва, відкрита у модалці
let modalQty = 1;                            // кількість у модалці

/* ── Таби категорій ───────────────────────────────────────── */
function renderTabs() {
  const wrap = document.getElementById('menuTabs');
  wrap.innerHTML = MENU_CATEGORIES.map(
    (c) => `<button class="tab ${c.key === activeCategory ? 'is-active' : ''}"
              role="tab" data-cat="${c.key}">${c.label}</button>`
  ).join('');

  wrap.querySelectorAll('.tab').forEach((btn) =>
    btn.addEventListener('click', () => switchCategory(btn.dataset.cat))
  );
}

/** Перемикання категорії з плавним затуханням сітки */
function switchCategory(cat) {
  if (cat === activeCategory) return;
  activeCategory = cat;

  document.querySelectorAll('.tab').forEach((t) =>
    t.classList.toggle('is-active', t.dataset.cat === cat)
  );

  const grid = document.getElementById('menuGrid');
  grid.classList.add('is-fading');
  setTimeout(() => {
    renderDishes();
    grid.classList.remove('is-fading');
  }, 200);
}

/* ── Картки страв ─────────────────────────────────────────── */
function badgesHtml(dish) {
  return dish.badges
    .map((b) => `<span class="badge ${MENU_BADGES[b].className}">${MENU_BADGES[b].label}</span>`)
    .join('');
}

/**
 * Фото страви. Поки воно вантажиться (або якщо не завантажилось узагалі),
 * під ним видно заглушку з емодзі — сторінка ніколи не лишається порожньою.
 * onerror ховає картинку, залишаючи заглушку.
 */
function photoHtml(dish, width) {
  return `
    <div class="photo photo--${width > 700 ? 'lg' : 'sm'}">
      <div class="photo__ph"><span>${dish.emoji}</span></div>
      <img src="${dishPhoto(dish.photo, width)}" alt="${dish.name}"
           loading="lazy" decoding="async"
           onload="this.classList.add('is-loaded')"
           onerror="this.remove()">
    </div>`;
}

function renderDishes() {
  const grid = document.getElementById('menuGrid');
  const dishes = MENU_ITEMS.filter((d) => d.category === activeCategory);

  grid.innerHTML = dishes
    .map(
      (d) => `
    <article class="dish" data-id="${d.id}">
      <div class="dish__photo">
        ${photoHtml(d, 600)}
        <div class="badges">${badgesHtml(d)}</div>
      </div>
      <div class="dish__body">
        <div class="dish__top">
          <h3 class="dish__name">${d.name}</h3>
          <span class="dish__weight">${d.weight}</span>
        </div>
        <p class="dish__desc">${d.short}</p>
        <div class="dish__foot">
          <span class="dish__price">${d.price} ₴</span>
          <button class="dish__add" data-add="${d.id}">Додати в кошик</button>
        </div>
      </div>
    </article>`
    )
    .join('');

  // Клік по картці — відкриває модальне вікно страви
  grid.querySelectorAll('.dish').forEach((card) =>
    card.addEventListener('click', () => openDishModal(card.dataset.id))
  );

  // Клік по кнопці «Додати в кошик» не повинен відкривати модалку
  grid.querySelectorAll('[data-add]').forEach((btn) =>
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const dish = MENU_ITEMS.find((d) => d.id === btn.dataset.add);
      Cart.add(dish, 1);
    })
  );
}

/* ── Модальне вікно страви ────────────────────────────────── */
function openDishModal(id) {
  modalDish = MENU_ITEMS.find((d) => d.id === id);
  if (!modalDish) return;
  modalQty = 1;

  document.getElementById('dmName').textContent = modalDish.name;
  document.getElementById('dmWeight').textContent = `Порція: ${modalDish.weight}`;
  document.getElementById('dmDesc').textContent = modalDish.full;
  document.getElementById('dmBadges').innerHTML = badgesHtml(modalDish);
  document.getElementById('dmPhoto').innerHTML = photoHtml(modalDish, 900);
  updateModalPrice();

  document.getElementById('dishModal').hidden = false;
  document.body.classList.add('no-scroll');
}

function closeDishModal() {
  document.getElementById('dishModal').hidden = true;
  document.body.classList.remove('no-scroll');
  modalDish = null;
}

/** Оновлення кількості та підсумкової ціни в модалці */
function updateModalPrice() {
  document.getElementById('dmQty').textContent = modalQty;
  document.getElementById('dmPrice').textContent = `${modalDish.price * modalQty} ₴`;
}

function initDishModal() {
  document.querySelectorAll('[data-close-modal]').forEach((b) =>
    b.addEventListener('click', closeDishModal)
  );
  document.getElementById('dmMinus').addEventListener('click', () => {
    if (modalQty > 1) { modalQty--; updateModalPrice(); }
  });
  document.getElementById('dmPlus').addEventListener('click', () => {
    if (modalQty < 20) { modalQty++; updateModalPrice(); }
  });
  document.getElementById('dmAdd').addEventListener('click', () => {
    Cart.add(modalDish, modalQty);
    closeDishModal();
  });
}

/* ── Toast-повідомлення ───────────────────────────────────── */
let toastTimer = null;
function showToast(text) {
  const toast = document.getElementById('toast');
  toast.textContent = text;
  toast.hidden = false;
  requestAnimationFrame(() => toast.classList.add('is-visible'));

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('is-visible');
    setTimeout(() => { toast.hidden = true; }, 300);
  }, 2400);
}

/* ── Навігація та дрібниці ────────────────────────────────── */
function initNav() {
  const burger = document.getElementById('burger');
  const nav = document.getElementById('nav');
  const header = document.getElementById('header');

  burger.addEventListener('click', () => {
    burger.classList.toggle('is-open');
    nav.classList.toggle('is-open');
  });

  // Закриваємо мобільне меню після переходу за посиланням
  nav.querySelectorAll('.nav__link').forEach((l) =>
    l.addEventListener('click', () => {
      burger.classList.remove('is-open');
      nav.classList.remove('is-open');
    })
  );

  // Тінь у шапки при прокрутці
  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 20);
  window.addEventListener('scroll', onScroll);
  onScroll();

  // Esc закриває будь-яке відкрите вікно
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!document.getElementById('dishModal').hidden) closeDishModal();
    if (!document.getElementById('cartDrawer').hidden) Cart.close();
    if (!document.getElementById('bookingModal').hidden) Booking.closeModal();
  });
}

/* ── Старт ────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  renderTabs();
  renderDishes();
  initDishModal();
  initNav();
  Cart.init();
  Booking.init();
});
