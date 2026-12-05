import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { cx } from "./classes";
import { CloseIcon } from "./icons";
import { IconButton } from "./IconButton";

export type ToastTone = "info" | "success" | "danger";

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

type Notify = (message: string, tone?: ToastTone) => void;

const ToastContext = createContext<Notify | null>(null);

const TONES: Record<ToastTone, string> = {
  info: "border-primary",
  success: "border-success",
  danger: "border-danger",
};

/** Shows short messages in a polite live region; each closes by itself after `duration` milliseconds. */
export function ToastProvider({
  children,
  duration = 5000,
}: {
  children: ReactNode;
  duration?: number;
}): ReactNode {
  const [items, setItems] = useState<ToastItem[]>([]);
  const dismiss = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);
  const notify = useCallback<Notify>(
    (message, tone = "info") => {
      const id = Date.now() + Math.random();
      setItems((current) => [...current, { id, message, tone }]);
      setTimeout(() => {
        dismiss(id);
      }, duration);
    },
    [dismiss, duration],
  );
  const value = useMemo(() => notify, [notify]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="fixed right-4 bottom-20 left-4 z-50 flex flex-col items-end gap-2 sm:bottom-4"
      >
        {items.map((item) => (
          <div
            key={item.id}
            className={cx(
              "toast-in flex items-center gap-3 rounded-card border-l-4 bg-white py-2 pr-2 pl-4 shadow-float",
              TONES[item.tone],
            )}
          >
            <p>{item.message}</p>
            <IconButton
              label="Dismiss"
              icon={<CloseIcon />}
              onClick={() => {
                dismiss(item.id);
              }}
            />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/** The function that shows a toast; components use it inside `ToastProvider`. */
export function useToast(): Notify {
  const notify = useContext(ToastContext);
  if (notify === null) throw new Error("useToast needs a ToastProvider.");
  return notify;
}
