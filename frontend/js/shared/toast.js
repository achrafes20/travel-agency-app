/**
 * Atlas Voyage — Gestionnaire de toasts unifié et accessible
 * frontend/js/shared/toast.js
 */
(function (root) {
  'use strict';

  let container = null;

  function ensureContainer() {
    if (container && document.body.contains(container)) return container;
    container = document.querySelector('#toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'unified-toast-container';
      container.setAttribute('role', 'region');
      container.setAttribute('aria-label', 'Notifications');
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }
    return container;
  }

  function getToneIcon(tone) {
    switch (tone) {
      case 'success':
      case 'green':
        return '<i class="av-icon fa-solid fa-circle-check" style="font-size:17px" aria-hidden="true"></i>';
      case 'error':
      case 'danger':
      case 'red':
        return '<i class="av-icon fa-solid fa-circle-xmark" style="font-size:17px" aria-hidden="true"></i>';
      case 'warning':
      case 'amber':
        return '<i class="av-icon fa-solid fa-triangle-exclamation" style="font-size:17px" aria-hidden="true"></i>';
      default:
        return '<i class="av-icon fa-solid fa-circle-info" style="font-size:17px" aria-hidden="true"></i>';
    }
  }

  function show(title, message = '', tone = 'info', duration = 4000) {
    if (typeof tone === 'number') {
      duration = tone;
      tone = 'info';
    }
    const c = ensureContainer();
    const toast = document.createElement('div');
    const normalizedTone = ['success', 'error', 'danger', 'warning', 'info'].includes(tone) ? tone : 'info';
    toast.className = `unified-toast toast-${normalizedTone}`;
    toast.setAttribute('role', normalizedTone === 'error' ? 'alert' : 'status');

    const iconHtml = getToneIcon(normalizedTone);
    const esc = root.escapeHtml || (s => String(s || ''));

    toast.innerHTML = `
      <div class="toast-icon">${iconHtml}</div>
      <div class="toast-content">
        <strong class="toast-title">${esc(title)}</strong>
        ${message ? `<p class="toast-message">${esc(message)}</p>` : ''}
      </div>
      <button type="button" class="toast-close" aria-label="Fermer la notification">&times;</button>
    `;

    function dismiss() {
      toast.classList.add('toast-exit');
      toast.addEventListener('animationend', () => toast.remove(), { once: true });
      setTimeout(() => toast.remove(), 300);
    }

    toast.querySelector('.toast-close').addEventListener('click', dismiss);

    c.appendChild(toast);

    if (duration > 0) {
      setTimeout(dismiss, duration);
    }

    return toast;
  }

  const Toast = {
    show,
    success: (title, msg, dur) => show(title, msg, 'success', dur),
    error: (title, msg, dur) => show(title, msg, 'error', dur || 5000),
    warning: (title, msg, dur) => show(title, msg, 'warning', dur),
    info: (title, msg, dur) => show(title, msg, 'info', dur),
  };

  root.Toast = Toast;
  root.showToast = (title, message, tone) => Toast.show(title, message, tone);
  root.toast = (title, message, tone) => Toast.show(title, message, tone);
})(typeof window !== 'undefined' ? window : globalThis);

