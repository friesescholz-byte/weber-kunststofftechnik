import React, { useEffect, useRef } from 'react';

export const TURNSTILE_SITEKEY = '0x4AAAAAAFlh0mSR0eMxTxR9';

export default function TurnstileWidget({ onToken, onError, className = '' }) {
  const containerRef = useRef(null);

  useEffect(() => {
    let widgetId = null;
    let isCancelled = false;

    const renderWidget = () => {
      if (isCancelled || !containerRef.current) return;
      if (window.turnstile) {
        containerRef.current.innerHTML = '';
        try {
          widgetId = window.turnstile.render(containerRef.current, {
            sitekey: TURNSTILE_SITEKEY,
            theme: 'light',
            callback: (token) => {
              if (onToken) onToken(token);
              if (onError) onError('');
            },
            'error-callback': (code) => {
              console.warn('Turnstile Challenge Status:', code);
            },
            'expired-callback': () => {
              if (onToken) onToken('');
            }
          });
        } catch (e) {
          console.warn('Turnstile render warning:', e);
        }
      }
    };

    const timer = setTimeout(renderWidget, 150);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
      if (widgetId && window.turnstile) {
        try {
          window.turnstile.remove(widgetId);
        } catch {
          // ignore cleanup errors
        }
      }
    };
  }, [onToken, onError]);

  return (
    <div className={`flex justify-center ${className}`}>
      <div ref={containerRef} className="min-h-[65px] flex items-center justify-center" />
    </div>
  );
}
