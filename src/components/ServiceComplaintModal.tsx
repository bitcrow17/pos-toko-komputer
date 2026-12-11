"use client";

import { useEffect, useRef, useState } from "react";
import { searchServiceTicketsForComplaint } from "@/lib/supabase-db";
import { SERVICE_ACCESSORY_LABEL } from "@/lib/service";
import CustomerAutocomplete from "@/src/components/CustomerAutocomplete";
import type {
  Partner,
  ServiceAccessory,
  ServiceTicket,
  ServiceTicketInput,
  WarrantyStatus,
} from "@/types/service";

const ACCESSORY_OPTIONS: ServiceAccessory[] = ["UNIT", "CHARGER", "BOX"];

interface ServiceComplaintModalProps {
  open: boolean;
  partners: Partner[];
  existingServices?: ServiceTicket[];
  onClose: () => void;
  onSave: (input: ServiceTicketInput) => void | Promise<void>;
}

function parseRupiahInput(value: string): number {
  const digits = value.replace(/\D/g, "");
  return digits ? Number(digits) : 0;
}

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      dateStyle: "medium",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default function ServiceComplaintModal({
  open,
  partners,
  existingServices = [],
  onClose,
  onSave,
}: ServiceComplaintModalProps) {
  // Step: "search" (Cari tiket asal) | "form" (Formulir komplain)
  const [step, setStep] = useState<"search" | "form">("search");

  // State pencarian
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<ServiceTicket[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Data tiket induk rujukan (jika komplain merujuk ke tiket database)
  const [parentTicket, setParentTicket] = useState<ServiceTicket | null>(null);

  // Form Fields
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deviceName, setDeviceName] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [accessories, setAccessories] = useState<ServiceAccessory[]>(["UNIT"]);
  const [problem, setProblem] = useState("");
  const [workNotes, setWorkNotes] = useState("");
  const [legacyReferenceNo, setLegacyReferenceNo] = useState("");
  const [warrantyStatus, setWarrantyStatus] = useState<WarrantyStatus>("warranty");
  const [customerFeeInput, setCustomerFeeInput] = useState("");
  const [handlingType, setHandlingType] = useState<"INTERNAL" | "PARTNER">("INTERNAL");
  const [partnerId, setPartnerId] = useState(partners[0]?.id ?? "");

  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Reset modal state saat dibuka
  useEffect(() => {
    if (!open) return;
    setStep("search");
    setSearchQuery("");
    setSearchResults([]);
    setIsSearching(false);
    setParentTicket(null);
    setCustomerName("");
    setCustomerPhone("");
    setDeviceName("");
    setSerialNumber("");
    setAccessories(["UNIT"]);
    setProblem("");
    setWorkNotes("");
    setLegacyReferenceNo("");
    setWarrantyStatus("warranty");
    setCustomerFeeInput("");
    setHandlingType("INTERNAL");
    setPartnerId(partners[0]?.id ?? "");
    setError(null);
    setIsSaving(false);
  }, [open, partners]);

  // Live search / typeahead dengan debounce ~300ms
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    setIsSearching(true);
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(async () => {
      try {
        // Query ke Supabase terlebih dahulu
        const dbResults = await searchServiceTicketsForComplaint(q, 15);
        if (cancelled) return;

        if (dbResults.length > 0) {
          setSearchResults(dbResults);
        } else {
          // Fallback pencarian lokal in-memory dari existingServices
          const lowerQ = q.toLowerCase();
          const fallback = existingServices
            .filter(
              (s) =>
                s.ticketNo.toLowerCase().includes(lowerQ) ||
                s.customerName.toLowerCase().includes(lowerQ) ||
                s.customerPhone.toLowerCase().includes(lowerQ) ||
                s.deviceName.toLowerCase().includes(lowerQ)
            )
            .slice(0, 15);
          setSearchResults(fallback);
        }
      } catch (err) {
        if (cancelled) return;
        console.warn("Search complaint error:", err);
        // Fallback filter lokal
        const lowerQ = q.toLowerCase();
        const fallback = existingServices
          .filter(
            (s) =>
              s.ticketNo.toLowerCase().includes(lowerQ) ||
              s.customerName.toLowerCase().includes(lowerQ) ||
              s.customerPhone.toLowerCase().includes(lowerQ) ||
              s.deviceName.toLowerCase().includes(lowerQ)
          )
          .slice(0, 15);
        setSearchResults(fallback);
      } finally {
        if (!cancelled) {
          setIsSearching(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [searchQuery, existingServices]);

  if (!open) return null;

  // Aksi 1: Pilih Tiket Riwayat dari Hasil Pencarian
  function handleSelectExistingTicket(ticket: ServiceTicket) {
    setParentTicket(ticket);
    setCustomerName(ticket.customerName);
    setCustomerPhone(ticket.customerPhone);
    setDeviceName(ticket.deviceName);
    setSerialNumber(ticket.serialNumber ?? "");
    setAccessories(ticket.accessories && ticket.accessories.length > 0 ? ticket.accessories : ["UNIT"]);
    setLegacyReferenceNo("");
    setWarrantyStatus("warranty");
    setCustomerFeeInput("0");
    setProblem("");
    setWorkNotes(
      ticket.workNotes ? `Keluhan sebelumnya: ${ticket.problem}\nCatatan teknisi lama: ${ticket.workNotes}` : ""
    );
    setHandlingType(ticket.handlingType);
    setPartnerId(ticket.partnerId ?? partners[0]?.id ?? "");
    setStep("form");
  }

  // Aksi 2: Buat Komplain Baru (Belum ada di sistem / Nota lama)
  function handleCreateManualComplaint() {
    setParentTicket(null);
    setCustomerName("");
    setCustomerPhone("");
    setDeviceName("");
    setSerialNumber("");
    setAccessories(["UNIT"]);
    setLegacyReferenceNo("");
    setWarrantyStatus("warranty");
    setCustomerFeeInput("0");
    setProblem("");
    setWorkNotes("");
    setHandlingType("INTERNAL");
    setPartnerId(partners[0]?.id ?? "");
    setStep("form");
  }

  function toggleAccessory(item: ServiceAccessory) {
    if (item === "UNIT") return;
    setAccessories((prev) =>
      prev.includes(item) ? prev.filter((a) => a !== item) : [...prev, item]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSaving) return;
    setError(null);

    const trimmedCustName = customerName.trim();
    const trimmedCustPhone = customerPhone.trim();
    const trimmedDevice = deviceName.trim();
    const trimmedProblem = problem.trim();

    if (!trimmedCustName) {
      setError("Nama pelanggan wajib diisi.");
      return;
    }
    if (!trimmedCustPhone) {
      setError("Nomor HP / WhatsApp pelanggan wajib diisi.");
      return;
    }
    if (!trimmedDevice) {
      setError("Nama / tipe perangkat wajib diisi.");
      return;
    }
    if (!trimmedProblem) {
      setError("Rincian komplain / kendala saat ini wajib diisi.");
      return;
    }

    setIsSaving(true);
    try {
      const isWarranty = warrantyStatus === "warranty";
      const finalFee = isWarranty ? 0 : parseRupiahInput(customerFeeInput);

      await onSave({
        customerName: trimmedCustName,
        customerPhone: trimmedCustPhone,
        deviceName: trimmedDevice,
        serialNumber: serialNumber.trim() || undefined,
        problem: trimmedProblem,
        workNotes: workNotes.trim() || undefined,
        handlingType,
        partnerId: handlingType === "PARTNER" ? partnerId : undefined,
        partnerStatus: handlingType === "PARTNER" ? "PENDING_SEND" : undefined,
        partnerFee: 0,
        customerFee: finalFee,
        isComplaint: true,
        parentServiceId: parentTicket?.id ?? undefined,
        originalTicketNo:
          parentTicket?.ticketNo || legacyReferenceNo.trim() || undefined,
        legacyReferenceNo: legacyReferenceNo.trim() || undefined,
        warrantyStatus,
        accessories,
        sparepartCost: 0,
        status: "COMPLAINT",
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan tiket komplain.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="complaint-modal-title"
    >
      <div className="fixed inset-0" aria-hidden="true" onClick={onClose} />

      <div className="relative z-10 w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl my-auto flex flex-col max-h-[92vh] overflow-hidden">
        {/* Modal Header */}
        <div className="border-b border-red-100 bg-red-50/80 px-6 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-600 text-white shadow-sm font-bold text-sm">
              ⚠️
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="complaint-modal-title" className="text-base font-bold text-slate-900">
                  Input Tiket Komplain Servis
                </h2>
                <span className="rounded-md border border-red-300 bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-800">
                  TIKET KOMPLAIN
                </span>
              </div>
              <p className="mt-0.5 text-xs font-medium text-slate-600">
                {step === "search"
                  ? "Langkah 1: Cari riwayat tiket servis sebelumnya atau input komplain baru nota manual."
                  : "Langkah 2: Lengkapi detail keluhan komplain dan tentukan status garansi."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-red-100 hover:text-slate-800 transition"
            aria-label="Tutup"
          >
            &times;
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {error && (
            <div className="rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm font-semibold text-red-800">
              {error}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAHAP 1: PENCARIAN CERDAS TIKET RIWAYAT */}
          {/* ============================================================== */}
          {step === "search" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-4">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-800">
                  Cari Riwayat Servis Pelanggan
                </label>
                <p className="mt-0.5 text-xs text-slate-600 font-medium">
                  Ketik nama pelanggan, nomor HP / WhatsApp, atau kode tiket (misal: <em>Budi</em>, <em>0812</em>, atau <em>SVC-</em>).
                </p>
                <div className="relative mt-2">
                  <input
                    type="search"
                    autoFocus
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Ketik minimal 2 karakter untuk mencari..."
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm font-medium text-slate-900 placeholder:text-slate-500 outline-none transition focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20"
                  />
                  <svg
                    className="absolute left-3 top-3 h-4 w-4 text-slate-500"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    aria-hidden
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                  {isSearching && (
                    <div className="absolute right-3 top-3">
                      <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
                    </div>
                  )}
                </div>
              </div>

              {/* Hasil Pencarian */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Hasil Pencarian ({searchResults.length})
                  </span>
                  {searchQuery.trim().length >= 2 && (
                    <span className="text-xs font-medium text-slate-600">
                      Maksimal 15 data teratas
                    </span>
                  )}
                </div>

                {searchQuery.trim().length < 2 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center bg-slate-50/50">
                    <p className="text-sm font-semibold text-slate-700">
                      Silakan ketik nama pelanggan atau nomor tiket di atas
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      Atau gunakan tombol di bawah jika komplain berasal dari nota manual lama yang belum masuk database.
                    </p>
                  </div>
                ) : searchResults.length === 0 && !isSearching ? (
                  <div className="rounded-xl border border-slate-200 p-6 text-center bg-slate-50">
                    <p className="text-sm font-bold text-slate-800">
                      Tidak ditemukan riwayat servis untuk "{searchQuery}"
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      Periksa ejaan nama/HP, atau langsung buat tiket komplain baru di bawah.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
                    {searchResults.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs hover:border-indigo-400 hover:shadow-md transition flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-violet-700 bg-violet-50 border border-violet-200 px-2 py-0.5 rounded-md">
                              {item.ticketNo}
                            </span>
                            <span className="text-xs font-bold text-slate-900">
                              {item.customerName}
                            </span>
                            <span className="text-xs font-medium text-slate-600">
                              &bull; {item.customerPhone}
                            </span>
                            <span className="text-[11px] font-medium text-slate-600">
                              &bull; {formatDate(item.createdAt)}
                            </span>
                          </div>

                          <div className="text-xs">
                            <span className="font-bold text-slate-800">
                              {item.deviceName}
                            </span>
                            {item.serialNumber && (
                              <span className="font-mono text-slate-600 ml-1">
                                (SN: {item.serialNumber})
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-slate-600 font-medium line-clamp-1 italic">
                            Keluhan lalu: {item.problem}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSelectExistingTicket(item)}
                          className="shrink-0 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 active:scale-98 transition flex items-center justify-center gap-1.5"
                        >
                          <span>Pilih Tiket Ini</span>
                          <span aria-hidden>&rarr;</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Opsi 2: Tombol Buat Komplain Baru (Belum ada di sistem) */}
              <div className="pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={handleCreateManualComplaint}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 py-3 px-4 text-xs font-bold text-slate-800 hover:bg-slate-100 hover:border-slate-400 transition flex items-center justify-center gap-2"
                >
                  <span className="text-base font-bold text-amber-600">+</span>
                  <span>Buat Komplain Baru (Nota Fisik / Belum Ada di Sistem)</span>
                </button>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAHAP 2: FORMULIR INPUT KOMPLAIN */}
          {/* ============================================================== */}
          {step === "form" && (
            <form id="complaint-form" onSubmit={handleSubmit} className="space-y-4">
              {/* Banner Referensi Tiket Asal */}
              {parentTicket ? (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50/70 p-3.5 flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-emerald-700 text-white px-2 py-0.5 text-[10px] font-bold">
                        TERHUBUNG TIKET LAMA
                      </span>
                      <span className="font-mono text-xs font-bold text-emerald-900">
                        {parentTicket.ticketNo}
                      </span>
                    </div>
                    <p className="text-xs text-emerald-900 font-semibold">
                      {parentTicket.customerName} &bull; {parentTicket.deviceName}
                    </p>
                    <p className="text-[11px] text-emerald-800 italic line-clamp-1">
                      Keluhan sebelumnya: {parentTicket.problem}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep("search")}
                    className="shrink-0 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition"
                  >
                    Ganti Tiket
                  </button>
                </div>
              ) : (
                <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-amber-700 text-white px-2 py-0.5 text-[10px] font-bold">
                      KOMPLAIN NOTA MANUAL
                    </span>
                    <button
                      type="button"
                      onClick={() => setStep("search")}
                      className="text-xs font-bold text-amber-900 underline hover:text-amber-950"
                    >
                      &larr; Cari di database
                    </button>
                  </div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-amber-950">
                    No. Nota Fisik / Tanggal Servis Sebelumnya (Opsional)
                    <input
                      type="text"
                      value={legacyReferenceNo}
                      onChange={(e) => setLegacyReferenceNo(e.target.value)}
                      placeholder="Contoh: Nota Toko #1042 atau Servis tgl 15 Oktober 2026"
                      className="mt-1 w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-500 outline-none focus:border-amber-600 focus:ring-1 focus:ring-amber-600"
                    />
                  </label>
                </div>
              )}

              {/* Data Pelanggan */}
              <CustomerAutocomplete
                name={customerName}
                phone={customerPhone}
                onNameChange={setCustomerName}
                onPhoneChange={setCustomerPhone}
                nameRequired
                phoneRequired
                nameLabel="Nama Pelanggan *"
                phoneLabel="Nomor HP / WhatsApp *"
                namePlaceholder="Nama pelanggan..."
                phonePlaceholder="08xxxxxxxxxx"
                layout="grid"
                labelClassName="text-xs font-bold uppercase tracking-wider text-slate-700"
                inputClassName="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 placeholder:text-slate-500 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
              />

              {/* Data Perangkat */}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                  Perangkat / Tipe Unit <span className="text-red-600">*</span>
                  <input
                    type="text"
                    required
                    value={deviceName}
                    onChange={(e) => setDeviceName(e.target.value)}
                    placeholder="Contoh: Asus Vivobook A412DA / PC Rakitan"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 placeholder:text-slate-500 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
                  />
                </label>

                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                  Nomor Seri (Serial Number / SN)
                  <input
                    type="text"
                    value={serialNumber}
                    onChange={(e) => setSerialNumber(e.target.value)}
                    placeholder="Nomor seri unit (opsional)..."
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 placeholder:text-slate-500 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
                  />
                </label>
              </div>

              {/* Kelengkapan Unit */}
              <div>
                <span className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Kelengkapan Unit yang Diterima
                </span>
                <div className="flex flex-wrap gap-2">
                  {ACCESSORY_OPTIONS.map((item) => {
                    const checked = accessories.includes(item);
                    const locked = item === "UNIT";
                    return (
                      <label
                        key={item}
                        className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${checked
                          ? "border-red-300 bg-red-50 text-red-900"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          } ${locked ? "cursor-default" : "cursor-pointer"}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={locked}
                          onChange={() => toggleAccessory(item)}
                          className="rounded border-slate-300 text-red-600 focus:ring-red-500"
                        />
                        <span>{SERVICE_ACCESSORY_LABEL[item]}</span>
                        {locked && (
                          <span className="text-[10px] text-slate-500 font-normal">(wajib)</span>
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Detail Komplain Saat Ini */}
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                Detail Komplain / Kendala Saat Ini <span className="text-red-600">*</span>
                <textarea
                  required
                  rows={3}
                  value={problem}
                  onChange={(e) => setProblem(e.target.value)}
                  placeholder="Jelaskan kendala yang dialami setelah servis sebelumnya (misal: Unit kembali mati total setelah 3 hari, atau kendala bluescreen yang sama kambuh lagi)..."
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-500 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/20"
                />
              </label>

              {/* Catatan Teknisi */}
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                Catatan Pemeriksaan Teknisi (Opsional)
                <textarea
                  rows={2}
                  value={workNotes}
                  onChange={(e) => setWorkNotes(e.target.value)}
                  placeholder="Catatan awal pemeriksaan fisik, segel baut utuh/rusak, dsb..."
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-500 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
                />
              </label>

              {/* Status Garansi & Biaya */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                <span className="block text-xs font-bold uppercase tracking-wider text-slate-800">
                  Status Garansi & Estimasi Biaya
                </span>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setWarrantyStatus("warranty");
                      setCustomerFeeInput("0");
                    }}
                    className={`rounded-xl border p-3 text-left transition ${warrantyStatus === "warranty"
                      ? "border-emerald-500 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-500/20"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                      }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">Garansi Servis</span>
                      <span className="rounded bg-emerald-700 px-1.5 py-0.2 text-[10px] font-bold text-white">
                        Rp 0 (GRATIS)
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600 font-medium leading-snug">
                      Masih dalam masa garansi toko. Biaya servis digratiskan.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setWarrantyStatus("paid");
                      if (!customerFeeInput || customerFeeInput === "0") {
                        setCustomerFeeInput("50000");
                      }
                    }}
                    className={`rounded-xl border p-3 text-left transition ${warrantyStatus === "paid"
                      ? "border-amber-500 bg-amber-50 text-amber-950 ring-2 ring-amber-500/20"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                      }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">Berbayar / Kasus Baru</span>
                      <span className="rounded bg-amber-700 px-1.5 py-0.2 text-[10px] font-bold text-white">
                        BERBAYAR
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600 font-medium leading-snug">
                      Garansi habis atau kerusakan komponen baru di luar cakupan garansi.
                    </p>
                  </button>
                </div>

                {/* Input Estimasi Biaya */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                    Estimasi Biaya Servis (Rp)
                  </label>
                  {warrantyStatus === "warranty" ? (
                    <div className="mt-1 flex items-center justify-between rounded-xl border border-emerald-300 bg-emerald-50/60 px-3.5 py-2 text-sm font-bold text-emerald-900">
                      <span>Rp 0 (Gratis Garansi)</span>
                      <span className="text-xs font-semibold text-emerald-700">Terkunci</span>
                    </div>
                  ) : (
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      value={customerFeeInput}
                      onChange={(e) => setCustomerFeeInput(e.target.value)}
                      placeholder="Masukkan nominal biaya..."
                      className="mt-1 w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 outline-none focus:border-amber-600 focus:ring-1 focus:ring-amber-600"
                    />
                  )}
                </div>
              </div>

              {/* Tipe Penanganan */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                    Tipe Penanganan Servis
                  </label>
                  <select
                    value={handlingType}
                    onChange={(e) => setHandlingType(e.target.value as "INTERNAL" | "PARTNER")}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
                  >
                    <option value="INTERNAL">Ditangani Teknisi Internal Toko</option>
                    <option value="PARTNER">Diteruskan ke Mitra Luar</option>
                  </select>
                </div>

                {handlingType === "PARTNER" && (
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                      Pilih Mitra Luar
                    </label>
                    <select
                      value={partnerId}
                      onChange={(e) => setPartnerId(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
                    >
                      {partners.length === 0 ? (
                        <option value="">Belum ada data mitra terdaftar</option>
                      ) : (
                        partners.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.phone})
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                )}
              </div>
            </form>
          )}
        </div>

        {/* Modal Footer */}
        <div className="border-t border-slate-200 bg-slate-50/80 px-6 py-4 flex items-center justify-between shrink-0">
          {step === "search" ? (
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 transition"
            >
              Tutup
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStep("search")}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 transition"
            >
              &larr; Kembali ke Pencarian
            </button>
          )}

          {step === "form" && (
            <button
              type="submit"
              form="complaint-form"
              disabled={isSaving}
              className="rounded-xl bg-red-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-red-700 active:scale-98 transition disabled:opacity-50 flex items-center gap-2"
            >
              {isSaving ? (
                <>
                  <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>Menyimpan...</span>
                </>
              ) : (
                <>
                  <span>⚠️</span>
                  <span>Simpan Tiket Komplain</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
