// Form validation. The pure functions (validateField, validateForm) have no DOM
// dependency and are unit tested in Node. initForm wires them to a form in the browser.
// Validation here is a convenience for visitors. Always validate again on the server side
// for any custom backend. Netlify Forms plus the honeypot is the default pattern.

export const MESSAGES = {
  required: (label) => label + ' is required.',
  email: () => 'Enter a valid email address, like name@example.com.',
  tel: () => 'Enter a valid phone number (7 to 15 digits).',
  minLength: (label, n) => label + ' must be at least ' + n + ' characters.',
  maxLength: (label, n) => label + ' must be at most ' + n + ' characters.',
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TEL_RE = /^[0-9 ()+.\-]+$/;

export function validateField(rawValue, rules = {}) {
  const label = rules.label || 'This field';
  const value = typeof rawValue === 'string' ? rawValue.trim() : '';
  if (value === '') return rules.required ? MESSAGES.required(label) : '';
  if (rules.type === 'email' && (!EMAIL_RE.test(value) || value.length > 254)) return MESSAGES.email();
  if (rules.type === 'tel') {
    const digits = value.replace(/\D/g, '');
    if (!TEL_RE.test(value) || digits.length < 7 || digits.length > 15) return MESSAGES.tel();
  }
  if (rules.minLength && value.length < rules.minLength) return MESSAGES.minLength(label, rules.minLength);
  if (rules.maxLength && value.length > rules.maxLength) return MESSAGES.maxLength(label, rules.maxLength);
  return '';
}

export function validateForm(values, schema) {
  const errors = {};
  for (const name of Object.keys(schema)) {
    const message = validateField(values[name], schema[name]);
    if (message) errors[name] = message;
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

// ---- Browser wiring (not used by tests) ----

function readSchema(form) {
  const schema = {};
  for (const el of form.elements) {
    if (!el.name || el.type === 'hidden' || el.type === 'submit' || el.name === 'bot-field') continue;
    const labelEl = form.querySelector('label[for="' + el.id + '"]');
    const label = labelEl ? labelEl.firstChild.textContent.trim() : el.name;
    schema[el.name] = {
      label,
      required: el.required,
      type: el.type === 'email' || el.type === 'tel' ? el.type : 'text',
      minLength: el.minLength > 0 ? el.minLength : 0,
      maxLength: el.maxLength > 0 ? el.maxLength : 0,
    };
  }
  return schema;
}

export function initForm(form) {
  form.noValidate = true; // JS shows its own messages; without JS the browser's native validation still protects the form
  const schema = readSchema(form);
  const summary = form.parentElement.querySelector('[data-form-errors]');
  const button = form.querySelector('button[type="submit"]');
  const originalLabel = button ? button.textContent : '';

  function showFieldError(name, message) {
    const el = form.elements[name];
    const out = document.getElementById(name + '-error');
    if (!el || !out) return;
    el.setAttribute('aria-invalid', message ? 'true' : 'false');
    out.textContent = message;
    out.hidden = !message;
  }

  function values() {
    const v = {};
    for (const name of Object.keys(schema)) v[name] = form.elements[name].value;
    return v;
  }

  // Errors are shown on submit and cleared while the visitor types. They are NOT changed on blur:
  // a blur-time change shifts the layout between mouse-down and mouse-up, so the click on "Send" is lost.
  for (const name of Object.keys(schema)) {
    form.elements[name].addEventListener('input', function () {
      if (form.elements[name].getAttribute('aria-invalid') === 'true') {
        showFieldError(name, validateField(form.elements[name].value, schema[name]));
      }
    });
  }

  form.addEventListener('submit', function (event) {
    const result = validateForm(values(), schema);
    for (const name of Object.keys(schema)) showFieldError(name, result.errors[name] || '');
    if (!result.valid) {
      event.preventDefault();
      if (summary) {
        const items = Object.keys(result.errors).map(function (name) {
          return '<li><a href="#' + name + '">' + escapeHtml(result.errors[name]) + '</a></li>';
        });
        summary.innerHTML = '<h2>Please fix the following</h2><ul>' + items.join('') + '</ul>';
        summary.focus();
      }
      form.elements[Object.keys(result.errors)[0]].focus();
      return;
    }
    if (summary) summary.innerHTML = '';
    if (button) { button.disabled = true; button.textContent = 'Sending...'; }
    if (window.blyntTrack) window.blyntTrack('form_submit', { form: form.getAttribute('name') });
  });

  // Back/forward cache: re-enable the button if the visitor returns to the page.
  window.addEventListener('pageshow', function () {
    if (button) { button.disabled = false; button.textContent = originalLabel; }
  });
}

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

if (typeof document !== 'undefined') {
  document.querySelectorAll('form[data-validate]').forEach(initForm);
}
