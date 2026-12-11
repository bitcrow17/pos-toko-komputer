"use client";

import { useEffect, useState } from "react";
import { SERVICE_ACCESSORY_LABEL } from "@/lib/service";
import CustomerAutocomplete from "@/src/components/CustomerAutocomplete";
import type {
  Partner,
  ServiceAccessory,
  ServiceTicketInput,
} from "@/types/service";

const INPUT_CLASS =
  "w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500";

const ACCESSORY_OPTIONS: ServiceAccessory[] = ["UNIT", "CHARGER", "BOX"];

interface ServiceFormModalProps {
  open: boolean;
  partners: Partner[];
  onClose: () => void;
  onSave: (input: ServiceTicketInput) => void | Promise<void>;
}

function parseRupiahInput(value: string): number {
  const digits = value.replace(/\D/g, "");
  return digits ? Number(digits) : 0;
}

export default function ServiceFormModal({
  open,
  partners,
  onClose,
  onSave,
}: ServiceFormModalProps) {
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deviceName, setDeviceName] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [problem, setProblem] = useState("");
  const [handlingType, setHandlingType] = useState<"INTERNAL" | "PARTNER">(
    "INTERNAL",
  );
  const [partnerId, setPartnerId] = useState("");
  const [customerFeeInput, setCustomerFeeInput] = useState("");
  const [isComplaint, setIsComplaint] = useState(false);
  const [originalTicketNo, setOriginalTicketNo] = useState("");
  const [accessories, setAccessories] = useState<ServiceAccessory[]>(["UNIT"]);
  const [estimatedCompletionDate, setEstimatedCompletionDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCustomerName("");
    setCustomerPhone("");
    setDeviceName("");
    setSerialNumber("");
    setProblem("");
    setHandlingType("INTERNAL");
    setPartnerId(partners[0]?.id ?? "");
    setCustomerFeeInput("");
    setIsComplaint(false);
    setOriginalTicketNo("");
    setAccessories(["UNIT"]);
    setEstimatedCompletionDate("");
    setError(null);
    setIsSaving(false);
  }, [open, partners]);

  if (!open) return null;

  function toggleAccessory(item: ServiceAccessory) {
    if (item === "UNIT") return;
    setAccessories((prev) =>
      prev.includes(item)
        ? prev.filter((a) => a !== item)
        : [...prev, item],
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSaving) return;
    setError(null);
    setIsSaving(true);

    try {
      await onSave({
        customerName,
        customerPhone,
        deviceName,
        serialNumber: serialNumber.trim() || undefined,
        problem,
        handlingType,
        partnerId: handlingType === "PARTNER" ? partnerId : undefined,
        partnerStatus: handlingType === "PARTNER" ? "PENDING_SEND" : undefined,
        partnerFee: 0,
        customerFee: isComplaint ? 0 : parseRupiahInput(customerFeeInput),
        isComplaint,
        originalTicketNo: isComplaint ? originalTicketNo.trim() : undefined,
        accessories,
        estimatedCompletionDate: estimatedCompletionDate || undefined,
        sparepartCost: 0,
        status: "QUEUED",
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan servis.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="service-form-title"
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
          <h2 id="service-form-title" className="text-lg font-bold text-slate-900">
            Input Servis Baru
          </h2>
          <p className="mt-1 text-xs font-medium text-slate-600">
            Data pelanggan, perangkat, dan tipe penanganan servis.
          </p>
        </div>

        <div className="space-y-4 px-5 py-4">
          {error && (
            <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
              {error}
            </p>
          )}

          <label className="flex items-start gap-3 rounded-xl border border-red-300 bg-red-50 p-3 text-sm">
            <input
              type="checkbox"
              checked={isComplaint}
              onChange={(e) => {
                setIsComplaint(e.target.checked);
                if (e.target.checked) setCustomerFeeInput("0");
              }}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
            />
            <span>
              <span className="font-bold text-red-900">
                Barang Komplain / Garansi Ulang
              </span>
              <span className="mt-0.5 block text-xs font-medium text-red-800">
                Biaya pelanggan otomatis Rp 0 — anti double-payment.
              </span>
            </span>
          </label>

          {isComplaint && (
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
              Nomor Nota / Tiket Servis Sebelumnya
              <input
                type="text"
                required
                value={originalTicketNo}
                onChange={(e) => setOriginalTicketNo(e.target.value)}
                placeholder="Contoh: SVC-2026-0001"
                className={`${INPUT_CLASS} mt-1.5`}
              />
            </label>
          )}

          <fieldset className="space-y-3">
            <legend className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Data Pelanggan
            </legend>
            <CustomerAutocomplete
              layout="grid"
              name={customerName}
              phone={customerPhone}
              onNameChange={setCustomerName}
              onPhoneChange={setCustomerPhone}
              nameRequired
              phoneRequired
              nameLabel="Nama Pelanggan"
              phoneLabel="Nomor HP"
              inputClassName={INPUT_CLASS}
              labelClassName="text-xs font-bold uppercase tracking-wider text-slate-700"
            />
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Detail Perangkat
            </legend>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
              Nama Perangkat
              <input
                type="text"
                required
                value={deviceName}
                onChange={(e) => setDeviceName(e.target.value)}
                className={`${INPUT_CLASS} mt-1.5`}
              />
            </label>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
              Serial Number (opsional)
              <input
                type="text"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                className={`${INPUT_CLASS} mt-1.5`}
              />
            </label>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
              Keluhan / Masalah
              <textarea
                required
                rows={3}
                value={problem}
                onChange={(e) => setProblem(e.target.value)}
                className={`${INPUT_CLASS} mt-1.5 resize-none`}
              />
            </label>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Kelengkapan Unit Diterima
            </legend>
            <div className="flex flex-wrap gap-2">
              {ACCESSORY_OPTIONS.map((item) => {
                const checked = accessories.includes(item);
                const locked = item === "UNIT";
                return (
                  <label
                    key={item}
                    className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold cursor-pointer transition ${
                      checked
                        ? "border-indigo-300 bg-indigo-50 text-indigo-900"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={locked}
                      onChange={() => toggleAccessory(item)}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    {SERVICE_ACCESSORY_LABEL[item]}
                  </label>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Penanganan
            </legend>
            <div
              className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1"
              role="group"
              aria-label="Tipe penanganan servis"
            >
              <button
                type="button"
                onClick={() => setHandlingType("INTERNAL")}
                aria-pressed={handlingType === "INTERNAL"}
                className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
                  handlingType === "INTERNAL"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-700 hover:bg-white hover:text-slate-900"
                }`}
              >
                Internal
              </button>
              <button
                type="button"
                onClick={() => setHandlingType("PARTNER")}
                aria-pressed={handlingType === "PARTNER"}
                className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
                  handlingType === "PARTNER"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-700 hover:bg-white hover:text-slate-900"
                }`}
              >
                Kirim ke Toko Rekan
              </button>
            </div>

            {handlingType === "PARTNER" && (
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                Mitra Rekan
                <select
                  required
                  value={partnerId}
                  onChange={(e) => setPartnerId(e.target.value)}
                  className={`${INPUT_CLASS} mt-1.5`}
                >
                  {partners.length === 0 ? (
                    <option value="">Belum ada mitra terdaftar</option>
                  ) : (
                    partners.map((partner) => (
                      <option key={partner.id} value={partner.id}>
                        {partner.name}
                      </option>
                    ))
                  )}
                </select>
              </label>
            )}
          </fieldset>

          {!isComplaint && (
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
              Estimasi Biaya Pelanggan (opsional)
              <input
                type="text"
                inputMode="numeric"
                value={customerFeeInput}
                onChange={(e) => setCustomerFeeInput(e.target.value)}
                placeholder="0"
                className={`${INPUT_CLASS} mt-1.5`}
              />
            </label>
          )}

          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
            Estimasi Tanggal Selesai (opsional)
            <input
              type="date"
              value={estimatedCompletionDate}
              onChange={(e) => setEstimatedCompletionDate(e.target.value)}
              className={`${INPUT_CLASS} mt-1.5`}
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
            disabled={
              isSaving || (handlingType === "PARTNER" && partners.length === 0)
            }
            className="flex-1 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSaving ? "Menyimpan…" : "Simpan Servis"}
          </button>
        </div>
      </form>
    </div>
  );
}
