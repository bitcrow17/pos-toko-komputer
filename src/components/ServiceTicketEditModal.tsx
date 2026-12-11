"use client";

import { useEffect, useState } from "react";
import {
  SERVICE_STATUS_LABEL,
  SERVICE_STATUS_ORDER,
} from "@/lib/service";
import { INPUT_CLASS } from "@/lib/ui-classes";
import type { ServiceStatus, ServiceTicket, WarrantyStatus } from "@/types/service";

interface ServiceTicketEditModalProps {
  open: boolean;
  ticket: ServiceTicket | null;
  onClose: () => void;
  onSave: (updates: {
    problem: string;
    workNotes: string;
    status: ServiceStatus;
    isComplaint: boolean;
    originalTicketNo?: string;
    legacyReferenceNo?: string;
    warrantyStatus?: WarrantyStatus;
  }) => void | Promise<void>;
}

export default function ServiceTicketEditModal({
  open,
  ticket,
  onClose,
  onSave,
}: ServiceTicketEditModalProps) {
  const [problem, setProblem] = useState("");
  const [workNotes, setWorkNotes] = useState("");
  const [status, setStatus] = useState<ServiceStatus>("QUEUED");
  const [isComplaint, setIsComplaint] = useState(false);
  const [originalTicketNo, setOriginalTicketNo] = useState("");
  const [legacyReferenceNo, setLegacyReferenceNo] = useState("");
  const [warrantyStatus, setWarrantyStatus] = useState<WarrantyStatus>("warranty");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!open || !ticket) return;
    setProblem(ticket.problem);
    setWorkNotes(ticket.workNotes ?? "");
    setStatus(ticket.status);
    setIsComplaint(ticket.isComplaint || ticket.status === "COMPLAINT");
    setOriginalTicketNo(ticket.originalTicketNo ?? "");
    setLegacyReferenceNo(ticket.legacyReferenceNo ?? "");
    setWarrantyStatus(ticket.warrantyStatus ?? "warranty");
    setError(null);
    setIsSaving(false);
  }, [open, ticket]);

  if (!open || !ticket) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSaving || !ticket) return;
    setError(null);

    const trimmedProblem = problem.trim();
    if (!trimmedProblem) {
      setError("Catatan kerusakan / keluhan tidak boleh kosong.");
      return;
    }
    setIsSaving(true);
    try {
      await onSave({
        problem: trimmedProblem,
        workNotes: workNotes.trim(),
        status: isComplaint && status !== "CANCELLED" ? "COMPLAINT" : status,
        isComplaint,
        originalTicketNo: isComplaint
          ? originalTicketNo.trim() || ticket.ticketNo
          : undefined,
        legacyReferenceNo: isComplaint
          ? legacyReferenceNo.trim() || undefined
          : undefined,
        warrantyStatus: isComplaint ? warrantyStatus : "non_warranty",
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memperbarui tiket servis.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="service-edit-title"
    >
      <button
        type="button"
        aria-label="Tutup modal"
        className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm"
        onClick={onClose}
      />

      <form
        onSubmit={handleSubmit}
        className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="border-b border-slate-200 bg-slate-50/80 px-5 py-4">
          <h2 id="service-edit-title" className="text-lg font-bold text-slate-900">
            Update Catatan & Status
          </h2>
          <p className="mt-1 font-mono text-sm font-bold text-indigo-700">{ticket.ticketNo}</p>
          <p className="mt-0.5 text-xs font-medium text-slate-600">
            Catatan kerusakan dan pengerjaan bisa diubah kapan saja, termasuk
            catatan mitra.
          </p>
        </div>

        <div className="space-y-4 px-5 py-4">
          {error && (
            <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
              {error}
            </p>
          )}

          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
            Status Pengerjaan
            <select
              value={status}
              onChange={(e) => {
                const next = e.target.value as ServiceStatus;
                setStatus(next);
                if (next === "COMPLAINT") setIsComplaint(true);
              }}
              className={`${INPUT_CLASS} mt-1.5`}
            >
              {SERVICE_STATUS_ORDER.map((item) => (
                <option key={item} value={item}>
                  {SERVICE_STATUS_LABEL[item]}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-start gap-3 rounded-xl border border-red-300 bg-red-50 p-3 text-sm">
            <input
              type="checkbox"
              checked={isComplaint}
              onChange={(e) => {
                const checked = e.target.checked;
                setIsComplaint(checked);
                if (checked && status !== "CANCELLED") setStatus("COMPLAINT");
              }}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
            />
            <span>
              <span className="font-bold text-red-900">
                Komplain / Retur Barang
              </span>
              <span className="mt-0.5 block text-xs font-medium text-red-800">
                Bisa dicatat langsung tanpa menunggu status selesai. Untuk
                mitra, status partner otomatis menjadi retur komplain.
              </span>
            </span>
          </label>

          {isComplaint && (
            <div className="space-y-3 rounded-xl border border-red-200 bg-red-50/60 p-3.5">
              <div className="flex items-center gap-2">
                <span className="rounded bg-red-700 text-white px-2 py-0.5 text-[10px] font-bold">
                  INFO RUJUKAN KOMPLAIN
                </span>
                {warrantyStatus === "paid" ? (
                  <span className="rounded bg-amber-100 text-amber-800 border border-amber-300 px-1.5 py-0.2 text-[10px] font-bold">
                    Kasus Baru (Berbayar)
                  </span>
                ) : (
                  <span className="rounded bg-emerald-100 text-emerald-800 border border-emerald-300 px-1.5 py-0.2 text-[10px] font-bold">
                    Garansi (Rp 0)
                  </span>
                )}
              </div>

              {ticket.parentServiceId && (
                <p className="text-xs font-bold text-red-900">
                  ID Tiket Database Asal: <span className="font-mono">{ticket.parentServiceId}</span>
                </p>
              )}

              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                  Nomor Tiket Servis Asal
                  <input
                    type="text"
                    value={originalTicketNo}
                    onChange={(e) => setOriginalTicketNo(e.target.value)}
                    placeholder={`e.g. ${ticket.ticketNo}`}
                    className={`${INPUT_CLASS} mt-1`}
                  />
                </label>

                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                  No. Nota Fisik Lama / Manual
                  <input
                    type="text"
                    value={legacyReferenceNo}
                    onChange={(e) => setLegacyReferenceNo(e.target.value)}
                    placeholder="e.g. Nota #1024 manual"
                    className={`${INPUT_CLASS} mt-1`}
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Status Garansi Komplain
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setWarrantyStatus("warranty")}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                      warrantyStatus === "warranty"
                        ? "bg-emerald-600 text-white"
                        : "border border-slate-300 bg-white text-slate-700"
                    }`}
                  >
                    Garansi (Rp 0)
                  </button>
                  <button
                    type="button"
                    onClick={() => setWarrantyStatus("paid")}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                      warrantyStatus === "paid"
                        ? "bg-amber-600 text-white"
                        : "border border-slate-300 bg-white text-slate-700"
                    }`}
                  >
                    Kasus Baru (Berbayar)
                  </button>
                </div>
              </div>
            </div>
          )}

          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
            Catatan Kerusakan / Keluhan
            <textarea
              required
              rows={3}
              value={problem}
              onChange={(e) => setProblem(e.target.value)}
              className={`${INPUT_CLASS} mt-1.5 resize-y`}
            />
          </label>

          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
            Catatan Pengerjaan (Teknisi / Mitra)
            <textarea
              rows={4}
              value={workNotes}
              onChange={(e) => setWorkNotes(e.target.value)}
              placeholder="Diagnosa, sparepart, catatan tambahan mitra…"
              className={`${INPUT_CLASS} mt-1.5 resize-y`}
            />
          </label>
        </div>

        <div className="flex gap-3 border-t border-slate-200 bg-slate-50/80 px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-slate-300 bg-white py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 shadow-sm"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="flex-1 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 shadow-sm disabled:opacity-60"
          >
            {isSaving ? "Menyimpan…" : "Simpan Perubahan"}
          </button>
        </div>
      </form>
    </div>
  );
}
