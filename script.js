/* ============================================================
   DATA AS A SERVICE LTD — Site Script
   Handles: sticky header state, mobile nav, scroll-reveal,
   active nav link, filters, and the appointment/partner/
   newsletter forms — all three post to the Node/Express
   backend in /server (see FORM_ENDPOINTS below).
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {

  /* ---------- Sticky header shrink ---------- */
  const header = document.querySelector('.site-header');
  if (header) {
    const onScroll = () => {
      header.classList.toggle('scrolled', window.scrollY > 12);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* ---------- Mobile nav toggle ---------- */
  const toggle = document.querySelector('.nav-toggle');
  const navLinks = document.querySelector('.nav-links');
  if (toggle && navLinks) {
    toggle.addEventListener('click', () => {
      const open = navLinks.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      document.body.style.overflow = open ? 'hidden' : '';
    });
    navLinks.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', () => {
        navLinks.classList.remove('open');
        document.body.style.overflow = '';
      });
    });
  }

  /* ---------- Active nav link (by filename) ---------- */
  const current = (location.pathname.split('/').pop() || 'index.html');
  document.querySelectorAll('.nav-links a').forEach(a => {
    const href = a.getAttribute('href');
    if (href === current || (current === '' && href === 'index.html')) {
      a.classList.add('active');
    }
  });

  /* ---------- Scroll reveal ---------- */
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && revealEls.length) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15 });
    revealEls.forEach(el => io.observe(el));
  } else {
    revealEls.forEach(el => el.classList.add('in'));
  }

  /* ---------- Generic filter buttons (Projects / News pages) ---------- */
  document.querySelectorAll('[data-filter-group]').forEach(group => {
    const buttons = group.querySelectorAll('.filter-btn');
    const targetSelector = group.getAttribute('data-filter-group');
    const items = document.querySelectorAll(targetSelector);
    buttons.forEach(btn => {
      btn.addEventListener('click', () => {
        buttons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const cat = btn.getAttribute('data-cat');
        items.forEach(item => {
          const show = cat === 'all' || item.getAttribute('data-cat') === cat;
          item.style.display = show ? '' : 'none';
        });
      });
    });
  });

  /* ---------- Time slot picker (Appointment page) ---------- */
  const slotGrid = document.querySelector('.slot-grid');
  const dateInput = document.querySelector('#a-date');
  let selectedSlot = null;

  // Ask the backend which slots are already booked for the chosen date,
  // and grey out anything taken. Falls back to "everything available"
  // if the API isn't reachable (e.g. you're only viewing the static files).
  async function refreshAvailability(date) {
    if (!slotGrid || !date) return;
    slotGrid.querySelectorAll('.slot').forEach(s => {
      s.removeAttribute('disabled');
      s.classList.remove('selected');
    });
    selectedSlot = null;
    try {
      const res = await fetch(`/api/appointments/availability?date=${encodeURIComponent(date)}`);
      if (!res.ok) return;
      const data = await res.json();
      slotGrid.querySelectorAll('.slot').forEach(s => {
        if (data.booked && data.booked.includes(s.textContent.trim())) {
          s.setAttribute('disabled', '');
        }
      });
    } catch (err) {
      // Backend not running — leave all slots selectable.
      console.warn('Could not reach availability API:', err.message);
    }
  }

  if (dateInput) {
    dateInput.addEventListener('change', () => refreshAvailability(dateInput.value));
  }

  if (slotGrid) {
    slotGrid.addEventListener('click', (e) => {
      const slot = e.target.closest('.slot');
      if (!slot || slot.hasAttribute('disabled')) return;
      slotGrid.querySelectorAll('.slot').forEach(s => s.classList.remove('selected'));
      slot.classList.add('selected');
      selectedSlot = slot.textContent.trim();
      const slotError = document.querySelector('#slot-error');
      if (slotError) slotError.style.display = 'none';
    });
  }

  /* ---------- Form validation + submit ---------- */
  // Each data-validate value maps to a real backend endpoint (see /server).
  const FORM_ENDPOINTS = {
    appointment: {
      url: '/api/appointments',
      buildPayload: (form) => ({
        name: form.querySelector('#a-name').value.trim(),
        organization: form.querySelector('#a-org').value.trim(),
        email: form.querySelector('#a-email').value.trim(),
        phone: form.querySelector('#a-phone').value.trim(),
        interest: form.querySelector('#a-interest').value,
        date: form.querySelector('#a-date').value,
        time_slot: selectedSlot,
        message: form.querySelector('#a-message').value.trim(),
      }),
      sendingText: 'Sending…',
      idleText: 'Request appointment',
      onFailure: (res, payload) => {
        if (res.status === 409) refreshAvailability(payload.date); // slot taken — refresh grid
      },
    },
    partner: {
      url: '/api/partners',
      buildPayload: (form) => ({
        name: form.querySelector('#p-name').value.trim(),
        organization: form.querySelector('#p-org').value.trim(),
        email: form.querySelector('#p-email').value.trim(),
        partnership_type: form.querySelector('#p-type').value,
        message: form.querySelector('#p-message').value.trim(),
      }),
      sendingText: 'Sending…',
      idleText: 'Send partnership inquiry',
    },
    newsletter: {
      url: '/api/newsletter',
      buildPayload: (form) => ({
        email: form.querySelector('input[type="email"]').value.trim(),
      }),
      sendingText: 'Subscribing…',
      idleText: 'Subscribe',
    },
  };

  const forms = document.querySelectorAll('form[data-validate]');
  forms.forEach(form => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      let valid = true;

      // Required field check
      form.querySelectorAll('[required]').forEach(input => {
        const field = input.closest('.field');
        if (!field) return;
        const isEmpty = !input.value || !input.value.trim();
        field.classList.toggle('invalid', isEmpty);
        if (isEmpty) valid = false;
      });

      // Appointment page: require a time slot too
      if (form.dataset.validate === 'appointment') {
        const slotError = document.querySelector('#slot-error');
        if (!selectedSlot) {
          valid = false;
          if (slotError) slotError.style.display = 'block';
        }
      }

      if (!valid) return;

      const submitBtn = form.querySelector('button[type="submit"]');
      const showError = (msg) => {
        let banner = form.querySelector('.form-api-error');
        if (!banner) {
          banner = document.createElement('div');
          banner.className = 'field-error form-api-error';
          banner.style.display = 'block';
          banner.style.marginTop = '14px';
          form.appendChild(banner);
        }
        banner.textContent = msg;
      };

      const config = FORM_ENDPOINTS[form.dataset.validate];
      if (!config) return; // unknown form type — nothing to submit to

      const payload = config.buildPayload(form);

      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = config.sendingText; }

      try {
        const res = await fetch(config.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          showError(data.error || 'Something went wrong. Please try again.');
          if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = config.idleText; }
          if (config.onFailure) config.onFailure(res, payload);
          return;
        }

        form.style.display = 'none';
        const success = form.parentElement.querySelector('.form-success');
        if (success) success.classList.add('show');
      } catch (err) {
        showError('Could not reach the server. Is it running?');
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = config.idleText; }
      }
    });

    // clear invalid state as user types
    form.querySelectorAll('input, textarea, select').forEach(input => {
      input.addEventListener('input', () => {
        const field = input.closest('.field');
        if (field) field.classList.remove('invalid');
      });
    });
  });

  /* ---------- Footer year ---------- */
  document.querySelectorAll('.year').forEach(el => {
    el.textContent = new Date().getFullYear();
  });

});
