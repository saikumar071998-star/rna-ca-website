/* ==========================================================================
   RNA & Associates - site behaviour (no dependencies)

   The Web3Forms access key is NOT set here. It is in contact.html, in the
   hidden field marked "WEB3FORMS ACCESS KEY".
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* Mobile navigation drawer ---------------------------------------------- */
  function initNav() {
    var toggle = $('.nav-toggle');
    var nav = $('#site-nav');
    if (!toggle || !nav) return;

    function setOpen(open) {
      document.body.classList.toggle('nav-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    }
    function isOpen() { return document.body.classList.contains('nav-open'); }

    toggle.addEventListener('click', function () { setOpen(!isOpen()); });
    $('.nav-overlay').addEventListener('click', function () { setOpen(false); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) setOpen(false); });

    document.addEventListener('keydown', function (e) {
      if (!isOpen()) return;
      if (e.key === 'Escape') { setOpen(false); toggle.focus(); return; }
      if (e.key !== 'Tab') return;
      // Keep Tab inside the drawer while it is open
      var stops = [toggle].concat($$('a', nav));
      var i = stops.indexOf(document.activeElement);
      e.preventDefault();
      stops[(i + (e.shiftKey ? -1 : 1) + stops.length) % stops.length].focus();
    });

    window.matchMedia('(min-width: 960px)').addEventListener('change', function (e) {
      if (e.matches) setOpen(false);
    });
  }

  /* Highlight the current page in the main navigation --------------------- */
  function initActivePage() {
    var clean = function (path) {
      return (path.split('/').pop() || 'index').replace(/\.html$/, '');
    };
    var here = clean(window.location.pathname);
    $$('#site-nav li a').forEach(function (a) {
      if (clean(a.pathname) === here) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }

  /* Smooth scrolling for in-page links ------------------------------------ */
  function initSmoothScroll() {
    document.addEventListener('click', function (e) {
      var link = e.target.closest('a[href^="#"]');
      if (!link || link.hash.length < 2) return;
      var target = document.getElementById(link.hash.slice(1));
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'start' });
      window.history.pushState(null, '', link.hash);
      // Move keyboard focus with the scroll
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    });
  }

  /* Services page: highlight the section being read ----------------------- */
  function initSubnav() {
    var links = $$('.subnav a');
    if (!links.length) return;
    var sections = links.map(function (a) { return document.getElementById(a.hash.slice(1)); });
    var list = $('.subnav ul');
    var current = -1, queued = false;

    function update() {
      queued = false;
      var line = $('.subnav').getBoundingClientRect().bottom + 80;
      var active = 0;
      sections.forEach(function (s, i) { if (s.getBoundingClientRect().top <= line) active = i; });
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) active = sections.length - 1;
      if (active === current) return;
      current = active;
      links.forEach(function (a, i) {
        a.classList.toggle('is-active', i === active);
        if (i === active) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
      // Keep the active tab in view on narrow screens
      list.scrollLeft = links[active].offsetLeft - list.offsetLeft - 24;
    }
    window.addEventListener('scroll', function () {
      if (!queued) { queued = true; window.requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  /* Home page: mark today, link the list to the calendar cells ------------- */
  function initMonth() {
    var cells = $$('.month-days li');
    if (!cells.length) return;
    var today = cells[new Date().getDate() - 1];
    today.classList.add('today');
    today.insertAdjacentHTML('beforeend', '<span class="visually-hidden"> (today)</span>');

    $$('.month-list li').forEach(function (item) {
      var days = (item.dataset.days || '').split(',');
      var mark = function (on) {
        days.forEach(function (d) { if (cells[d - 1]) cells[d - 1].classList.toggle('is-active', on); });
      };
      item.addEventListener('mouseenter', function () { mark(true); });
      item.addEventListener('mouseleave', function () { mark(false); });
    });
  }

  /* Insights page: filter the table, mark past and next dates ------------- */
  function initDueDates() {
    var rows = $$('.due-table tbody tr');
    if (!rows.length) return;

    var d = new Date();
    var today = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    var next = null;
    rows.forEach(function (row) {
      var date = row.dataset.date;
      if (date >= today && (!next || date < next)) next = date;
    });
    rows.forEach(function (row) {
      var label = row.dataset.date < today ? 'Passed' : (row.dataset.date === next ? 'Next due' : '');
      if (!label) return;
      row.classList.add(label === 'Passed' ? 'is-past' : 'is-next');
      var tag = document.createElement('span');
      tag.className = 'status';
      tag.textContent = label;
      row.cells[0].appendChild(tag);
    });

    var buttons = $$('.filters button');
    var count = $('#filter-status');
    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var type = btn.dataset.filter, shown = 0;
        buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
        rows.forEach(function (row) {
          row.hidden = type !== 'all' && row.dataset.type !== type;
          if (!row.hidden) shown++;
        });
        count.textContent = shown + ' due dates shown';
      });
    });
  }

  /* Contact form ----------------------------------------------------------- */
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  // Accepts 98765 43210, +91 98765-43210 or 098765 43210; returns the 10 digits
  function normalisePhone(value) {
    var trimmed = value.trim();
    if (!/^\+?[\d\s().-]+$/.test(trimmed)) return '';
    var digits = trimmed.replace(/\D/g, '');
    if (digits.length === 12 && digits.indexOf('91') === 0) digits = digits.slice(2);
    if (digits.length === 11 && digits.charAt(0) === '0') digits = digits.slice(1);
    return /^\d{10}$/.test(digits) ? digits : '';
  }

  var RULES = {
    name: function (v) {
      return v.trim().length >= 2 ? '' : 'Enter your full name.';
    },
    email: function (v) {
      if (!v.trim()) return 'Enter your email address.';
      return EMAIL_RE.test(v.trim()) ? '' : 'Enter an email address in the format name@example.com.';
    },
    phone: function (v) {
      if (!v.trim()) return 'Enter your phone number.';
      return normalisePhone(v) ? '' : 'Enter a 10-digit phone number.';
    },
    service: function (v) { return v ? '' : 'Select the service you need.'; },
    message: function (v) {
      return v.trim().length >= 10 ? '' : 'Tell us briefly what you need, in at least 10 characters.';
    }
  };

  function initContactForm() {
    var form = $('#contact-form');
    if (!form) return;
    form.noValidate = true; // our inline messages replace the browser pop-ups

    var button = $('button[type="submit"]', form);
    var buttonText = $('.btn-label', button);
    var spinner = $('.spinner', button);
    var success = $('#form-success');
    var failure = $('#form-failure');
    var failureText = $('#form-failure-text');
    var sending = false;

    // contact.html?service=Audit preselects the dropdown
    var wanted = new URLSearchParams(window.location.search).get('service');
    var select = form.elements.service;
    if (wanted && Array.prototype.some.call(select.options, function (o) { return o.value === wanted; })) {
      select.value = wanted;
    }

    function check(name) {
      var field = form.elements[name];
      var message = RULES[name](field.value);
      $('#' + name + '-error').textContent = message;
      if (message) field.setAttribute('aria-invalid', 'true');
      else field.removeAttribute('aria-invalid');
      return !message;
    }

    Object.keys(RULES).forEach(function (name) {
      var field = form.elements[name];
      field.addEventListener('blur', function () { if (field.value) check(name); });
      field.addEventListener('input', function () {
        if (field.getAttribute('aria-invalid')) check(name);
      });
    });

    function setSending(on) {
      sending = on;
      button.disabled = on;
      spinner.hidden = !on;
      buttonText.textContent = on ? 'Sending enquiry' : 'Send enquiry';
      form.setAttribute('aria-busy', String(on));
    }
    function showFailure(text) {
      failureText.textContent = text;
      failure.hidden = false;
      failure.focus();
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (sending) return;
      success.hidden = true;
      failure.hidden = true;

      var invalid = Object.keys(RULES).filter(function (name) { return !check(name); });
      if (invalid.length) { form.elements[invalid[0]].focus(); return; }

      var data = Object.fromEntries(new FormData(form).entries());
      if (data.botcheck) return; // honeypot ticked: a bot
      if (!data.access_key || data.access_key === 'YOUR_WEB3FORMS_ACCESS_KEY') {
        showFailure('This form is not connected yet. Please email info@rna-ca.com instead.');
        console.warn('Web3Forms: set your access key in contact.html.');
        return;
      }
      data.phone = '+91 ' + normalisePhone(data.phone);
      data.subject = 'Website enquiry: ' + data.service + ' - ' + data.name.trim();

      var controller = new AbortController();
      var timer = window.setTimeout(function () { controller.abort(); }, 20000);
      setSending(true);

      fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(data),
        signal: controller.signal
      })
        .then(function (res) {
          return res.json().then(function (body) {
            if (!res.ok || !body.success) throw new Error(body.message || 'HTTP ' + res.status);
          });
        })
        .then(function () {
          form.reset();
          success.hidden = false;
          success.focus();
        })
        .catch(function (err) {
          console.error('Contact form:', err);
          showFailure('Your details are still in the form. Check your connection and send again, or email info@rna-ca.com.');
        })
        .finally(function () {
          window.clearTimeout(timer);
          setSending(false);
        });
    });
  }

  initNav();
  initActivePage();
  initSmoothScroll();
  initSubnav();
  initMonth();
  initDueDates();
  initContactForm();

  $$('.js-year').forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
