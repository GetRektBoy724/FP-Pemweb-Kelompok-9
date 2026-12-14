import { createContext, useCallback, useContext, useEffect, useState } from "react";

const ToastContext = createContext(null);
let nextToastId = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  useEffect(() => {
    const handleToast = (event) => {
      const { type = "success", message = "Permintaan selesai." } = event.detail ?? {};
      const id = ++nextToastId;
      setToasts((current) => [...current, { id, type, message }].slice(-4));
      window.setTimeout(() => dismiss(id), 4500);
    };
    window.addEventListener("ruangaksi:toast", handleToast);
    return () => window.removeEventListener("ruangaksi:toast", handleToast);
  }, [dismiss]);

  return (
    <ToastContext.Provider value={{ dismiss }}>
      {children}
      <div
        className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[min(92vw,380px)] flex-col gap-2"
        aria-live="polite"
        aria-relevant="additions"
        aria-label="Notifikasi aplikasi"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.type === "error" ? "alert" : "status"}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg ${
              toast.type === "error"
                ? "border-red-200 bg-red-50 text-red-900"
                : "border-emerald-200 bg-emerald-50 text-emerald-900"
            }`}
          >
            <span aria-hidden="true" className="text-base font-bold">{toast.type === "error" ? "!" : "✓"}</span>
            <p className="min-w-0 flex-1 font-medium">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Tutup notifikasi"
              className="rounded px-1 font-bold opacity-70 hover:opacity-100"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast harus digunakan di dalam ToastProvider");
  return context;
}
