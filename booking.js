/**
 * booking.js — логіка бронювання столика.
 *
 * Слоти генеруються з кроком 30 хвилин у робочі години.
 * Зайняті слоти зберігаються у BUSY_SLOTS (імітація бази даних):
 * для однієї й тієї ж зони та дати обрати зайнятий час неможливо.
 */

const WORK_HOURS = { from: 12, to: 22 }; // приймаємо бронювання з 12:00 до 22:00
const SLOT_STEP = 30;                     // крок слотів у хвилинах
const MAX_GUESTS = 12;

const ZONE_LABELS = {
  hall: 'Основний зал',
  terrace: 'Літня тераса',
  vip: 'VIP-кабінет',
};

/**
 * Імітація бази зайнятих слотів.
 * Ключ — "YYYY-MM-DD|zone", значення — масив зайнятих часів.
 * Заповнюється на найближчі дні у initBusySlots().
 */
const BUSY_SLOTS = {};

/** Дата у форматі YYYY-MM-DD (локальна, без зсуву часового поясу) */
function toDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Наповнюємо «базу» зайнятими слотами на найближчі 4 дні */
function initBusySlots() {
  const presets = [
    { offset: 0, hall: ['18:00', '18:30', '19:00', '20:00'], terrace: ['19:00', '19:30'], vip: ['19:00', '19:30', '20:00', '20:30'] },
    { offset: 1, hall: ['13:00', '19:30', '20:00'], terrace: ['18:00', '18:30', '21:00'], vip: ['18:00'] },
    { offset: 2, hall: ['14:00', '18:30'], terrace: ['12:30', '19:00', '19:30', '20:00'], vip: ['20:00', '20:30'] },
    { offset: 3, hall: ['19:00'], terrace: ['18:30'], vip: ['21:00', '21:30'] },
  ];

  presets.forEach((p) => {
    const d = new Date();
    d.setDate(d.getDate() + p.offset);
    const key = toDateKey(d);
    BUSY_SLOTS[`${key}|hall`] = p.hall;
    BUSY_SLOTS[`${key}|terrace`] = p.terrace;
    BUSY_SLOTS[`${key}|vip`] = p.vip;
  });
}

const Booking = {
  guests: 2,
  time: null,

  init() {
    initBusySlots();

    this.el = {
      form: document.getElementById('bookingForm'),
      date: document.getElementById('bkDate'),
      zone: document.getElementById('bkZone'),
      slots: document.getElementById('bkSlots'),
      hint: document.getElementById('bkSlotsHint'),
      guests: document.getElementById('bkGuests'),
      minus: document.getElementById('bkGuestMinus'),
      plus: document.getElementById('bkGuestPlus'),
      name: document.getElementById('bkName'),
      phone: document.getElementById('bkPhone'),
      note: document.getElementById('bkNote'),
      error: document.getElementById('bkError'),
      modal: document.getElementById('bookingModal'),
      summary: document.getElementById('bkSummary'),
    };

    // За замовчуванням — сьогоднішня дата; раніше сьогодні обрати не можна
    const today = toDateKey(new Date());
    this.el.date.min = today;
    // Якщо сьогодні кухня вже не приймає бронювань — одразу пропонуємо завтра
    const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
    const defaultDate = new Date();
    if (nowMin + 60 > WORK_HOURS.to * 60) defaultDate.setDate(defaultDate.getDate() + 1);
    this.el.date.value = toDateKey(defaultDate);

    const max = new Date();
    max.setDate(max.getDate() + 60);
    this.el.date.max = toDateKey(max);

    this.el.date.addEventListener('change', () => this.renderSlots());
    this.el.zone.addEventListener('change', () => this.renderSlots());
    this.el.minus.addEventListener('click', () => this.changeGuests(-1));
    this.el.plus.addEventListener('click', () => this.changeGuests(1));
    this.el.form.addEventListener('submit', (e) => this.submit(e));

    // Кнопки «Забронювати столик» у шапці/hero/про заклад — скрол до форми
    document.querySelectorAll('[data-open-booking]').forEach((b) =>
      b.addEventListener('click', () => {
        document.getElementById('booking').scrollIntoView({ behavior: 'smooth' });
      })
    );
    document.querySelectorAll('[data-close-booking]').forEach((b) =>
      b.addEventListener('click', () => this.closeModal())
    );

    this.renderSlots();
  },

  /** Усі можливі слоти робочого дня з кроком SLOT_STEP */
  allSlots() {
    const list = [];
    for (let m = WORK_HOURS.from * 60; m <= WORK_HOURS.to * 60; m += SLOT_STEP) {
      list.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
    }
    return list;
  },

  /** Малюємо слоти: зайняті для цієї дати+зони робимо недоступними */
  renderSlots() {
    const dateKey = this.el.date.value;
    const zone = this.el.zone.value;
    if (!dateKey) return;

    const busy = BUSY_SLOTS[`${dateKey}|${zone}`] || [];
    const isToday = dateKey === toDateKey(new Date());
    const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();

    this.time = null; // при зміні дати/зони скидаємо вибраний час

    this.el.slots.innerHTML = this.allSlots()
      .map((t) => {
        const [h, m] = t.split(':').map(Number);
        // Слот недоступний, якщо зайнятий або вже минув (для сьогодні — з запасом 60 хв)
        const passed = isToday && h * 60 + m < nowMinutes + 60;
        const disabled = busy.includes(t) || passed;
        return `<button type="button" class="slot" data-time="${t}" ${disabled ? 'disabled' : ''}>${t}</button>`;
      })
      .join('');

    this.el.slots.querySelectorAll('.slot').forEach((b) =>
      b.addEventListener('click', () => this.pickTime(b))
    );

    const free = this.el.slots.querySelectorAll('.slot:not(:disabled)').length;
    this.el.hint.textContent = free
      ? `Вільних слотів: ${free} · Зона: ${ZONE_LABELS[zone]}`
      : 'На цю дату у цій зоні вільних слотів немає. Спробуйте іншу дату або зону.';
  },

  pickTime(btn) {
    this.el.slots.querySelectorAll('.slot').forEach((s) => s.classList.remove('is-active'));
    btn.classList.add('is-active');
    this.time = btn.dataset.time;
  },

  changeGuests(delta) {
    this.guests = Math.min(MAX_GUESTS, Math.max(1, this.guests + delta));
    this.el.guests.textContent = this.guests;
  },

  /** Валідація та підтвердження бронювання */
  submit(e) {
    e.preventDefault();
    const { name, phone, date, error } = this.el;
    let msg = '';

    if (!date.value) msg = 'Оберіть дату візиту.';
    else if (!this.time) msg = 'Оберіть, будь ласка, час бронювання.';
    else if (name.value.trim().length < 2) msg = 'Вкажіть, будь ласка, ваше імʼя.';
    else if (!isValidPhone(phone.value)) msg = 'Вкажіть коректний номер телефону.';

    [name, phone].forEach((f) => f.classList.remove('is-invalid'));
    if (msg) {
      if (msg.includes('імʼя')) name.classList.add('is-invalid');
      if (msg.includes('телефону')) phone.classList.add('is-invalid');
      error.textContent = msg;
      error.hidden = false;
      return;
    }
    error.hidden = true;

    const zone = this.el.zone.value;

    // Записуємо слот у «базу», щоб його більше не можна було обрати
    const key = `${date.value}|${zone}`;
    if (!BUSY_SLOTS[key]) BUSY_SLOTS[key] = [];
    BUSY_SLOTS[key].push(this.time);

    this.showConfirmation({
      date: this.formatDate(date.value),
      time: this.time,
      zone: ZONE_LABELS[zone],
      guests: this.guests,
      name: name.value.trim(),
      phone: phone.value.trim(),
      note: this.el.note.value.trim(),
    });

    // Очищаємо лише текстові поля — дата та зона залишаються обраними,
    // щоб гість одразу бачив, що слот тепер зайнятий
    name.value = '';
    phone.value = '';
    this.el.note.value = '';
    this.guests = 2;
    this.el.guests.textContent = 2;
    this.renderSlots();
  },

  /** Дата словами українською: «5 серпня 2026, середа» */
  formatDate(key) {
    const [y, m, d] = key.split('-').map(Number);
    const months = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня',
      'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
    const days = ['неділя', 'понеділок', 'вівторок', 'середа', 'четвер', "п'ятниця", 'субота'];
    const date = new Date(y, m - 1, d);
    return `${d} ${months[m - 1]} ${y}, ${days[date.getDay()]}`;
  },

  showConfirmation(data) {
    const rows = [
      ['Дата', data.date],
      ['Час', data.time],
      ['Зона', data.zone],
      ['Гостей', `${data.guests}`],
      ['Імʼя', data.name],
      ['Телефон', data.phone],
    ];
    if (data.note) rows.push(['Побажання', data.note]);

    this.el.summary.innerHTML = rows
      .map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`)
      .join('');

    this.el.modal.hidden = false;
    document.body.classList.add('no-scroll');
  },

  closeModal() {
    this.el.modal.hidden = true;
    document.body.classList.remove('no-scroll');
  },
};
