"use client";

import { useEffect, useRef, type ReactNode } from "react";

type ModalProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
};

/**
 * Native <dialog>: focus is trapped, Escape closes it, and focus returns to
 * the opener, all handled by the browser.
 */
export default function Modal({ open, title, onClose, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl p-0 shadow-xl backdrop:bg-slate-950/50"
    >
      {open ? (
        <div className="p-5 sm:p-6">
          <h2
            id="modal-title"
            className="mb-4 text-xl font-semibold tracking-tight text-slate-950"
          >
            {title}
          </h2>
          {children}
        </div>
      ) : null}
    </dialog>
  );
}
