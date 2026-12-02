import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { resolveActivePopup, subscribePopup } from '../utils/popup';

const VARIANT_STYLES = {
  success: {
    icon: CheckCircle2,
    iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    btn: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    defaultTitle: 'Success',
  },
  error: {
    icon: AlertCircle,
    iconBg: 'bg-rose-50 text-rose-600 border-rose-100',
    btn: 'bg-rose-600 hover:bg-rose-700 text-white',
    defaultTitle: 'Notice',
  },
  warning: {
    icon: AlertTriangle,
    iconBg: 'bg-amber-50 text-amber-600 border-amber-100',
    btn: 'bg-slate-900 hover:bg-slate-800 text-white',
    defaultTitle: 'Please Confirm',
  },
  info: {
    icon: Info,
    iconBg: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    btn: 'bg-slate-900 hover:bg-slate-800 text-white',
    defaultTitle: 'Information',
  },
};

export const GlobalPopup = () => {
  const [popup, setPopup] = useState(null);
  const [inputVal, setInputVal] = useState('');

  useEffect(() => {
    return subscribePopup((next) => {
      setPopup(next);
      if (next?.mode === 'prompt') {
        setInputVal(next.defaultValue ?? '');
      }
    });
  }, []);

  useEffect(() => {
    if (!popup) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (popup.mode === 'confirm') resolveActivePopup(false);
        else if (popup.mode === 'prompt') resolveActivePopup(null);
        else resolveActivePopup(undefined);
      } else if (e.key === 'Enter' && popup.mode !== 'prompt') {
        if (popup.mode === 'confirm') resolveActivePopup(true);
        else resolveActivePopup(undefined);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [popup]);

  if (!popup) return null;

  const style = VARIANT_STYLES[popup.variant] || VARIANT_STYLES.info;
  const Icon = style.icon;
  const title = popup.title || style.defaultTitle;

  const handleCancel = () => {
    if (popup.mode === 'confirm') resolveActivePopup(false);
    else if (popup.mode === 'prompt') resolveActivePopup(null);
    else resolveActivePopup(undefined);
  };

  const handleConfirm = (e) => {
    if (e) e.preventDefault();
    if (popup.mode === 'confirm') resolveActivePopup(true);
    else if (popup.mode === 'prompt') resolveActivePopup(inputVal);
    else resolveActivePopup(undefined);
  };

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
      onClick={handleCancel}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 p-5 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${style.iconBg}`}>
              <Icon size={20} />
            </div>
            <h3 className="text-base font-bold text-slate-900">{title}</h3>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleConfirm}>
          <div className="p-5 space-y-4">
            <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">{popup.message}</p>
            {popup.mode === 'prompt' && (
              <input
                type="text"
                autoFocus
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            )}
          </div>

          <div className="px-5 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
            {popup.mode !== 'alert' && (
              <button
                type="button"
                onClick={handleCancel}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                {popup.cancelText || 'Cancel'}
              </button>
            )}
            <button
              type="submit"
              autoFocus={popup.mode !== 'prompt'}
              className={`px-5 py-2 rounded-xl text-sm font-semibold shadow-sm transition-colors cursor-pointer ${style.btn}`}
            >
              {popup.confirmText || 'OK'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

