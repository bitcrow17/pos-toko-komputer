import type {
  Partner,
  PartnerInput,
  PartnerStatus,
  ServiceAccessory,
  ServiceStatus,
  ServiceTicket,
  ServiceTicketInput,
} from "@/types/service";

export function generatePartnerId(): string {
  return `PTR-${Date.now()}`;
}

export function generateServiceId(): string {
  return `SRV-${Date.now()}`;
}

export function generateTicketNo(sequence: number): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const seq = Math.max(1, sequence);
  return `SVC-${yyyy}${mm}${dd}-${String(seq).padStart(3, "0")}`;
}

export function validatePartnerInput(input: PartnerInput): string | null {
  if (!input.name?.trim()) return "Nama mitra wajib diisi.";
  if (!input.phone?.trim()) return "Nomor HP mitra wajib diisi.";
  if (!input.address?.trim()) return "Alamat mitra wajib diisi.";
  return null;
}

export function computeServiceNetProfit(
  customerFee: number,
  partnerFee: number,
  sparepartCost = 0,
): number {
  return customerFee - partnerFee - (sparepartCost || 0);
}

/**
 * Mengembalikan true jika tiket adalah komplain garansi gratis (Rp 0).
 * Tiket komplain dengan warrantyStatus === "paid" (Kasus Baru / Berbayar) mengembalikan false.
 */
export function isWarrantyComplaint(
  ticket: Pick<ServiceTicket, "isComplaint" | "warrantyStatus">,
): boolean {
  if (!ticket.isComplaint) return false;
  return ticket.warrantyStatus !== "paid";
}

export function parseServiceAccessories(raw: unknown): ServiceAccessory[] {
  if (!raw) return [];

  let items: unknown[] = [];

  if (Array.isArray(raw)) {
    items = raw;
  } else if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          items = parsed;
        }
      } catch {
        items = trimmed
          .slice(1, -1)
          .split(",")
          .map((s) => s.replace(/['"]/g, "").trim());
      }
    } else if (trimmed.includes(",")) {
      items = trimmed.split(",").map((s) => s.trim());
    } else {
      items = [trimmed];
    }
  }

  const validAccessories: ServiceAccessory[] = ["UNIT", "CHARGER", "BOX"];
  const result: ServiceAccessory[] = [];

  for (const item of items) {
    if (typeof item === "string") {
      const upper = item.toUpperCase().trim() as ServiceAccessory;
      if (validAccessories.includes(upper) && !result.includes(upper)) {
        result.push(upper);
      }
    }
  }

  return result;
}

export function normalizeServiceAccessories(
  accessories?: unknown,
): ServiceAccessory[] {
  const parsed = parseServiceAccessories(accessories);
  const set = new Set<ServiceAccessory>(parsed.length > 0 ? parsed : ["UNIT"]);
  set.add("UNIT");
  const order: ServiceAccessory[] = ["UNIT", "CHARGER", "BOX"];
  return order.filter((item) => set.has(item));
}

export const SERVICE_ACCESSORY_LABEL: Record<ServiceAccessory, string> = {
  UNIT: "Unit",
  CHARGER: "Charger",
  BOX: "Dus / Box",
};

export function formatServiceAccessoriesLabel(
  accessories?: ServiceAccessory[],
): string {
  const items = normalizeServiceAccessories(accessories);
  if (items.length === 1) return "Unit saja";
  return items.map((item) => SERVICE_ACCESSORY_LABEL[item]).join(" + ");
}

export function validateServiceInput(input: ServiceTicketInput): string | null {
  if (!input.customerName?.trim()) return "Nama pelanggan wajib diisi.";
  if (!input.customerPhone?.trim()) return "Nomor HP pelanggan wajib diisi.";
  if (!input.deviceName?.trim()) return "Nama perangkat wajib diisi.";
  if (!input.problem?.trim()) return "Keluhan / masalah wajib diisi.";
  if (input.handlingType !== "INTERNAL" && input.handlingType !== "PARTNER") {
    return "Tipe penanganan tidak valid.";
  }
  if (input.handlingType === "PARTNER" && !input.partnerId?.trim()) {
    return "Pilih mitra rekan untuk penanganan eksternal.";
  }
  if (!Number.isFinite(input.partnerFee) || input.partnerFee < 0) {
    return "Biaya mitra harus angka ≥ 0.";
  }
  if (!Number.isFinite(input.customerFee) || input.customerFee < 0) {
    return "Biaya pelanggan harus angka ≥ 0.";
  }
  if (
    input.sparepartCost != null &&
    (!Number.isFinite(input.sparepartCost) || input.sparepartCost < 0)
  ) {
    return "Biaya sparepart harus angka ≥ 0.";
  }
  return null;
}

export function buildPartnerFromInput(
  _existing: Partner[],
  input: PartnerInput,
): Partner {
  const error = validatePartnerInput(input);
  if (error) throw new Error(error);

  return {
    id: generatePartnerId(),
    name: input.name.trim(),
    phone: input.phone.trim(),
    address: input.address.trim(),
    createdAt: new Date().toISOString(),
  };
}

export function buildServiceFromInput(
  existing: ServiceTicket[],
  input: ServiceTicketInput,
  options?: { ticketNo?: string },
): ServiceTicket {
  const error = validateServiceInput(input);
  if (error) throw new Error(error);

  const now = new Date().toISOString();
  const isPartner = input.handlingType === "PARTNER";
  const isComplaint = Boolean(input.isComplaint);
  const warrantyStatus = isComplaint
    ? (input.warrantyStatus ?? "warranty")
    : "non_warranty";
  const sparepartCost = input.sparepartCost ?? 0;
  // Jika komplain berstatus garansi, biaya customer selalu 0 (gratis).
  // Jika komplain berbayar / servis reguler, gunakan biaya input.
  const customerFee =
    isComplaint && warrantyStatus === "warranty" ? 0 : input.customerFee;
  const partnerFee = input.partnerFee;
  const estimatedCompletionDate = input.estimatedCompletionDate?.trim() || undefined;

  return {
    id: generateServiceId(),
    ticketNo: options?.ticketNo ?? generateTicketNo(existing.length + 1),
    customerName: input.customerName.trim(),
    customerPhone: input.customerPhone.trim(),
    deviceName: input.deviceName.trim(),
    serialNumber: input.serialNumber?.trim() || undefined,
    problem: input.problem.trim(),
    workNotes: input.workNotes?.trim() || undefined,
    handlingType: input.handlingType,
    partnerId: isPartner ? input.partnerId : undefined,
    partnerStatus: isPartner ? (input.partnerStatus ?? "PENDING_SEND") : undefined,
    partnerFee,
    customerFee,
    isComplaint,
    parentServiceId: isComplaint ? input.parentServiceId?.trim() || undefined : undefined,
    legacyReferenceNo: isComplaint ? input.legacyReferenceNo?.trim() || undefined : undefined,
    warrantyStatus,
    originalTicketNo: isComplaint
      ? input.originalTicketNo?.trim() || input.legacyReferenceNo?.trim() || undefined
      : undefined,
    accessories: normalizeServiceAccessories(input.accessories),
    estimatedCompletionDate,
    sparepartCost,
    netProfit: computeServiceNetProfit(customerFee, partnerFee, sparepartCost),
    isPaid: false,
    status: input.status,
    createdAt: now,
    updatedAt: now,
  };
}

/** Label status ringkas untuk layar Kasir */
export type ServiceKasirStatus =
  | "PENDING"
  | "AT_PARTNER"
  | "READY_PICKUP"
  | "COLLECTED"
  | "CANCELLED";

export function getServiceKasirStatus(
  ticket: ServiceTicket,
): ServiceKasirStatus {
  if (ticket.status === "CANCELLED") return "CANCELLED";
  if (ticket.isPaid) return "COLLECTED";

  if (ticket.status === "COMPLAINT") {
    const atPartner =
      ticket.handlingType === "PARTNER" &&
      ticket.partnerStatus &&
      ticket.partnerStatus !== "PENDING_SEND" &&
      ticket.partnerStatus !== "RETURNED_TO_STORE";
    return atPartner ? "AT_PARTNER" : "READY_PICKUP";
  }

  const readyForPickup =
    ticket.status === "COMPLETED" ||
    ticket.partnerStatus === "RETURNED_TO_STORE";

  if (readyForPickup) return "READY_PICKUP";

  if (
    ticket.handlingType === "PARTNER" &&
    ticket.partnerStatus &&
    ticket.partnerStatus !== "PENDING_SEND" &&
    ticket.partnerStatus !== "RETURNED_TO_STORE"
  ) {
    return "AT_PARTNER";
  }

  return "PENDING";
}

export const SERVICE_KASIR_STATUS_LABEL: Record<ServiceKasirStatus, string> = {
  PENDING: "Pending / Antrian",
  AT_PARTNER: "Dikerjakan Mitra",
  READY_PICKUP: "Siap Diambil",
  COLLECTED: "Sudah Diambil",
  CANCELLED: "Batal",
};

export const SERVICE_KASIR_STATUS_BADGE: Record<ServiceKasirStatus, string> = {
  PENDING:
    "rounded-lg border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700",
  AT_PARTNER:
    "rounded-lg border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700",
  READY_PICKUP:
    "rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700",
  COLLECTED:
    "rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600",
  CANCELLED:
    "rounded-lg border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700",
};

export function getComplaintWarning(ticket: ServiceTicket): string | null {
  if (!ticket.isComplaint) return null;
  const ref =
    ticket.originalTicketNo?.trim() ||
    ticket.legacyReferenceNo?.trim() ||
    "Nota Manual";
  if (ticket.warrantyStatus === "paid") {
    return `Komplain Berbayar / Kasus Baru (Rujukan: ${ref}).`;
  }
  return `Unit ini adalah garansi ulang (Rujukan: ${ref}). Pastikan tidak ada klaim ongkos ganda!`;
}

export const SERVICE_STATUS_ORDER: ServiceStatus[] = [
  "QUEUED",
  "PROCESSING",
  "COMPLAINT",
  "COMPLETED",
  "CANCELLED",
];

export const SERVICE_STATUS_LABEL: Record<ServiceStatus, string> = {
  QUEUED: "Antrian",
  PROCESSING: "Diproses",
  COMPLAINT: "Komplain / Retur",
  COMPLETED: "Selesai",
  CANCELLED: "Batal",
};

export const SERVICE_STATUS_BADGE: Record<ServiceStatus, string> = {
  QUEUED:
    "rounded-lg border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700",
  PROCESSING:
    "rounded-lg border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700",
  COMPLAINT:
    "rounded-lg border border-red-300 bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700",
  COMPLETED:
    "rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700",
  CANCELLED:
    "rounded-lg border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700",
};

export const PARTNER_STATUS_LABEL: Record<PartnerStatus, string> = {
  PENDING_SEND: "Menunggu Kirim",
  IN_TRANSIT: "Dalam Pengiriman",
  RECEIVED_BY_PARTNER: "Diterima Mitra",
  REPAIRED: "Selesai Diperbaiki",
  RETURN_IN_TRANSIT: "Pengembalian",
  RETURNED_TO_STORE: "Kembali ke Toko",
  COMPLAINT_RETURN: "Retur Komplain dari Mitra",
};

export const PARTNER_STATUS_BADGE: Record<PartnerStatus, string> = {
  PENDING_SEND:
    "rounded-lg border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700",
  IN_TRANSIT:
    "rounded-lg border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700",
  RECEIVED_BY_PARTNER:
    "rounded-lg border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700",
  REPAIRED:
    "rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700",
  RETURN_IN_TRANSIT:
    "rounded-lg border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700",
  RETURNED_TO_STORE:
    "rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700",
  COMPLAINT_RETURN:
    "rounded-lg border border-red-300 bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700",
};

export function isActiveServiceStatus(status: ServiceStatus): boolean {
  return status !== "COMPLETED" && status !== "CANCELLED";
}

export function applyServiceStatusSideEffects(
  ticket: ServiceTicket,
  status: ServiceStatus,
): Pick<ServiceTicket, "isComplaint" | "partnerStatus" | "originalTicketNo"> {
  if (status !== "COMPLAINT") {
    return {
      isComplaint: ticket.isComplaint,
      partnerStatus: ticket.partnerStatus,
      originalTicketNo: ticket.originalTicketNo,
    };
  }

  return {
    isComplaint: true,
    originalTicketNo: ticket.originalTicketNo?.trim() || ticket.ticketNo,
    partnerStatus:
      ticket.handlingType === "PARTNER"
        ? "COMPLAINT_RETURN"
        : ticket.partnerStatus,
  };
}

/** Status tiket tidak direset ke PROCESSING jika sedang komplain/batal. */
export function preserveServiceWorkflowStatus(
  current: ServiceStatus,
  fallback: ServiceStatus,
): ServiceStatus {
  if (current === "COMPLAINT" || current === "CANCELLED") return current;
  return fallback;
}

export function normalizeWorkNotes(value?: string | null): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export const HANDLING_TYPE_LABEL: Record<
  ServiceTicket["handlingType"],
  string
> = {
  INTERNAL: "Internal",
  PARTNER: "Mitra Rekan",
};
