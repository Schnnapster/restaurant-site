/**
 * cart.js — логіка кошика замовлення та оформлення.
 *
 * Кошик — бокова панель (drawer), яка на мобільних стає повноекранною.
 * Має три кроки: список страв → форма оформлення → підтвердження.
 */

const DELIVERY_PRICE = 60;        // вартість доставки, ₴
const FREE_DELIVERY_FROM = 700;   // сума, від якої доставка безкоштовна, ₴

const Cart = {
  items: [],            // [{ id, name, price, emoji, photo, qty }]
  mode: 'delivery',     // 'delivery' | 'pickup'
  step: 'cart',         // 'cart' | 'checkout' | 'success'

  /** Ініціалізація: збираємо DOM-посилання та вішаємо обробники */
  init() {
    this.el = {
      drawer: document.getElementById('cartDrawer'),
      openBtn: document.getElementById('cartBtn'),
      count: document.getElementById('cartCount'),
      list: document.getElementById('cartList'),
      cartStep: document.getElementById('cartStep'),
      checkoutStep: document.getElementById('checkoutStep'),
      successStep: document.getElementById('successStep'),
      foot: document.getElementById('cartFoot'),
      mainBtn: document.getElementById('cartMainBtn'),
      backBtn: document.getElementById('backToCart'),
      switch: document.getElementById('deliverySwitch'),
      addressField: document.getElementById('addressField'),
      address: document.getElementById('cartAddress'),
      pickupField: document.getElementById('pickupField'),
      pickupTime: document.getElementById('cartPickupTime'),
      sumItems: document.getElementById('sumItems'),
      sumDelivery: document.getElementById('sumDelivery'),
      sumDeliveryRow: document.getElementById('sumDeliveryRow'),
      sumTotal: document.getElementById('sumTotal'),
      form: document.getElementById('checkoutForm'),
      error: document.getElementById('ckError'),
      orderNumber: document.getElementById('orderNumber'),
      orderEta: document.getElementById('orderEta'),
    };

    this.el.openBtn.addEventListener('click', () => this.open());
    document.querySelectorAll('[data-close-cart]').forEach((b) =>
      b.addEventListener('click', () => this.close())
    );

    // Перемикач доставка / самовивіз
    this.el.switch.addEventListener('click', (e) => {
      const btn = e.target.closest('.switch__btn');
      if (btn) this.setMode(btn.dataset.mode);
    });

    // Головна кнопка: на кроці кошика веде до форми, на формі — відправляє
    this.el.mainBtn.addEventListener('click', () => {
      if (this.step === 'cart') this.goToCheckout();
      else if (this.step === 'checkout') this.submit();
    });
    this.el.backBtn.addEventListener('click', () => this.setStep('cart'));

    this.fillPickupTimes();
    this.render();
  },

  /** Додати страву (або збільшити кількість, якщо вона вже є) */
  add(dish, qty = 1) {
    const found = this.items.find((i) => i.id === dish.id);
    if (found) {
      found.qty += qty;
    } else {
      this.items.push({
        id: dish.id, name: dish.name, price: dish.price,
        emoji: dish.emoji, photo: dish.photo, qty,
      });
    }
    this.render();
    this.bump();
    showToast(`«${dish.name}» додано в кошик`);
  },

  /** Змінити кількість на delta; при нулі — прибрати позицію */
  changeQty(id, delta) {
    const item = this.items.find((i) => i.id === id);
    if (!item) return;
    item.qty += delta;
    if (item.qty <= 0) this.remove(id);
    else this.render();
  },

  remove(id) {
    this.items = this.items.filter((i) => i.id !== id);
    this.render();
  },

  /** Сума за страви, без доставки */
  subtotal() {
    return this.items.reduce((s, i) => s + i.price * i.qty, 0);
  },

  /** Вартість доставки: 0 при самовивозі або при сумі від FREE_DELIVERY_FROM */
  deliveryCost() {
    if (this.mode === 'pickup' || this.subtotal() === 0) return 0;
    return this.subtotal() >= FREE_DELIVERY_FROM ? 0 : DELIVERY_PRICE;
  },

  total() {
    return this.subtotal() + this.deliveryCost();
  },

  count() {
    return this.items.reduce((s, i) => s + i.qty, 0);
  },

  setMode(mode) {
    this.mode = mode;
    this.el.switch.querySelectorAll('.switch__btn').forEach((b) =>
      b.classList.toggle('is-active', b.dataset.mode === mode)
    );
    this.el.addressField.hidden = mode !== 'delivery';
    this.el.pickupField.hidden = mode !== 'pickup';
    this.render();
  },

  /** Слоти часу готовності для самовивозу — з кроком 15 хв на найближчі 3 години */
  fillPickupTimes() {
    const now = new Date();
    const start = new Date(now.getTime() + 30 * 60000); // мінімум +30 хв на приготування
    start.setMinutes(Math.ceil(start.getMinutes() / 15) * 15, 0, 0);

    let html = '';
    for (let i = 0; i < 12; i++) {
      const t = new Date(start.getTime() + i * 15 * 60000);
      const label = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
      html += `<option value="${label}">${label}</option>`;
    }
    this.el.pickupTime.innerHTML = html;
  },

  open() {
    this.el.drawer.hidden = false;
    document.body.classList.add('no-scroll');
    if (this.step === 'success') this.setStep('cart'); // після успіху повертаємось до кошика
  },

  close() {
    this.el.drawer.hidden = true;
    document.body.classList.remove('no-scroll');
    if (this.step === 'success') {
      this.items = [];
      this.setStep('cart');
      this.render();
    }
  },

  setStep(step) {
    this.step = step;
    this.el.cartStep.hidden = step !== 'cart';
    this.el.checkoutStep.hidden = step !== 'checkout';
    this.el.successStep.hidden = step !== 'success';
    this.el.foot.hidden = step === 'success';
    this.el.mainBtn.textContent = step === 'checkout' ? 'Підтвердити замовлення' : 'Оформити замовлення';
    this.el.error.hidden = true;
  },

  /** Перехід до форми: спершу перевіряємо адресу для доставки */
  goToCheckout() {
    if (!this.items.length) return;
    if (this.mode === 'delivery' && !this.el.address.value.trim()) {
      this.el.address.classList.add('is-invalid');
      this.el.address.focus();
      showToast('Вкажіть адресу доставки');
      return;
    }
    this.el.address.classList.remove('is-invalid');
    this.setStep('checkout');
  },

  /** Відправка замовлення: валідація → номер замовлення → підтвердження */
  submit() {
    const name = document.getElementById('ckName');
    const phone = document.getElementById('ckPhone');
    let error = '';

    if (name.value.trim().length < 2) error = 'Вкажіть, будь ласка, ваше імʼя.';
    else if (!isValidPhone(phone.value)) error = 'Вкажіть коректний номер телефону.';

    [name, phone].forEach((f) => f.classList.remove('is-invalid'));
    if (error) {
      (name.value.trim().length < 2 ? name : phone).classList.add('is-invalid');
      this.el.error.textContent = error;
      this.el.error.hidden = false;
      return;
    }

    // Номер замовлення — псевдовипадковий, як імітація серверної відповіді
    const num = String(Math.floor(1000 + Math.random() * 9000));
    this.el.orderNumber.textContent = num;
    this.el.orderEta.textContent =
      this.mode === 'delivery'
        ? `Курʼєр буде у вас приблизно за 40–50 хвилин.`
        : `Замовлення буде готове о ${this.el.pickupTime.value}, вул. Ярославів Вал, 21.`;

    this.el.form.reset();
    this.setStep('success');
  },

  /** Анімація лічильника при додаванні */
  bump() {
    const c = this.el.count;
    c.classList.remove('is-bump');
    void c.offsetWidth; // рестарт анімації
    c.classList.add('is-bump');
  },

  /** Перемалювати список, лічильник і підсумки */
  render() {
    const count = this.count();
    this.el.count.textContent = count;
    this.el.count.classList.toggle('is-visible', count > 0);
    this.el.drawer.classList.toggle('is-empty', count === 0);

    this.el.list.innerHTML = this.items
      .map(
        (i) => `
      <div class="cart-item">
        <div class="photo photo--thumb">
          <div class="photo__ph"><span>${i.emoji}</span></div>
          <img src="${dishPhoto(i.photo, 160, 1)}" alt="${i.name}" loading="lazy"
               onload="this.classList.add('is-loaded')" onerror="this.remove()">
        </div>
        <div>
          <div class="cart-item__name">${i.name}</div>
          <div class="cart-item__price">${i.price} ₴ / порція</div>
          <div class="counter">
            <button type="button" class="counter__btn" data-qty="-1" data-id="${i.id}" aria-label="Менше">−</button>
            <span class="counter__value">${i.qty}</span>
            <button type="button" class="counter__btn" data-qty="1" data-id="${i.id}" aria-label="Більше">+</button>
          </div>
        </div>
        <div class="cart-item__right">
          <span class="cart-item__sum">${i.price * i.qty} ₴</span>
          <button type="button" class="cart-item__del" data-remove="${i.id}">Видалити</button>
        </div>
      </div>`
      )
      .join('');

    // Обробники кнопок усередині щойно згенерованих карток
    this.el.list.querySelectorAll('[data-qty]').forEach((b) =>
      b.addEventListener('click', () => this.changeQty(b.dataset.id, Number(b.dataset.qty)))
    );
    this.el.list.querySelectorAll('[data-remove]').forEach((b) =>
      b.addEventListener('click', () => this.remove(b.dataset.remove))
    );

    const delivery = this.deliveryCost();
    this.el.sumItems.textContent = `${this.subtotal()} ₴`;
    this.el.sumDelivery.textContent = delivery === 0 ? 'безкоштовно' : `${delivery} ₴`;
    this.el.sumDeliveryRow.hidden = this.mode === 'pickup';
    this.el.sumTotal.textContent = `${this.total()} ₴`;
  },
};

/** Проста перевірка телефону: щонайменше 9 цифр */
function isValidPhone(value) {
  return (value.match(/\d/g) || []).length >= 9;
}
