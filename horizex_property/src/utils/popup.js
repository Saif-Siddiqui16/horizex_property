// Global imperative popup queue consumed by <GlobalPopup /> in App.jsx
const listeners = new Set();
const queue = [];
let activePopup = null;

function emit() {
  listeners.forEach((fn) => fn(activePopup));
}

function showNext() {
  if (activePopup || queue.length === 0) {
    emit();
    return;
  }
  activePopup = queue.shift();
  emit();
}

export function subscribePopup(listener) {
  listeners.add(listener);
  listener(activePopup);
  return () => listeners.delete(listener);
}

export function resolveActivePopup(result) {
  const current = activePopup;
  activePopup = null;
  if (current?.resolve) {
    current.resolve(result);
  }
  showNext();
}

function detectVariant(message) {
  const text = String(message || '').toLowerCase();
  if (
    text.includes('fail') ||
    text.includes('error') ||
    text.includes('could not') ||
    text.includes('unable') ||
    text.includes('invalid') ||
    text.includes('please ') ||
    text.includes('required') ||
    text.includes('cannot') ||
    text.includes('not found') ||
    text.includes('denied') ||
    text.includes('must ')
  ) {
    return 'error';
  }
  if (
    text.includes('success') ||
    text.includes('created') ||
    text.includes('updated') ||
    text.includes('saved') ||
    text.includes('deleted') ||
    text.includes('approved') ||
    text.includes('completed') ||
    text.includes('dispatched') ||
    text.includes('sent')
  ) {
    return 'success';
  }
  return 'info';
}

export function popupAlert(message, options = {}) {
  const text = typeof message === 'string' ? message : String(message ?? '');
  return new Promise((resolve) => {
    queue.push({
      mode: 'alert',
      message: text,
      title: options.title || '',
      variant: options.variant || detectVariant(text),
      confirmText: options.confirmText || 'OK',
      resolve,
    });
    showNext();
  });
}

export function popupConfirm(message, options = {}) {
  const text = typeof message === 'string' ? message : String(message ?? '');
  return new Promise((resolve) => {
    queue.push({
      mode: 'confirm',
      message: text,
      title: options.title || 'Please Confirm',
      variant: options.variant || 'warning',
      confirmText: options.confirmText || 'Confirm',
      cancelText: options.cancelText || 'Cancel',
      resolve,
    });
    showNext();
  });
}

export function popupPrompt(message, defaultValue = '', options = {}) {
  const text = typeof message === 'string' ? message : String(message ?? '');
  return new Promise((resolve) => {
    queue.push({
      mode: 'prompt',
      message: text,
      defaultValue: defaultValue ?? '',
      title: options.title || 'Input Required',
      variant: options.variant || 'info',
      confirmText: options.confirmText || 'Submit',
      cancelText: options.cancelText || 'Cancel',
      resolve,
    });
    showNext();
  });
}

