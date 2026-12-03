'use client';

import { useEffect } from 'react';

/**
 * Переход из уведомления: находит строку платежа, прокручивает к ней
 * и включает пульсацию. Если строки нет — ничего не делает.
 */
export default function FinanceFocus({ paymentId }: { paymentId?: string }) {
  useEffect(() => {
    if (!paymentId) return;
    const el = [...document.querySelectorAll<HTMLElement>('[data-payment]')].find(
      (row) => row.dataset.payment === paymentId,
    );
    if (!el) return;

    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.classList.remove('is-flash');
    // перезапуск анимации, если пользователь вернулся на тот же адрес
    void el.offsetWidth;
    el.classList.add('is-flash');

    const timer = window.setTimeout(() => el.classList.remove('is-flash'), 4000);
    return () => window.clearTimeout(timer);
  }, [paymentId]);

  return null;
}
