export interface Partner {
  id: string;
  name: string;
  phone: string;
  address: string;
  createdAt?: string;
}

export type PartnerInput = Omit<Partner, "id">;

export type HandlingType = "INTERNAL" | "PARTNER";

export type PartnerStatus =
  | "PENDING_SEND"
  | "IN_TRANSIT"
  | "RECEIVED_BY_PARTNER"
  | "REPAIRED"
  | "RETURN_IN_TRANSIT"
  | "RETURNED_TO_STORE"
  | "COMPLAINT_RETURN";

export type ServiceStatus =
  | "QUEUED"
  | "PROCESSING"
  | "COMPLAINT"
  | "COMPLETED"
  | "CANCELLED";

/** Status garansi untuk tiket servis / komplain */
export type WarrantyStatus = "warranty" | "paid" | "non_warranty";

/** Kelengkapan unit yang diterima saat intake */
export type ServiceAccessory = "UNIT" | "CHARGER" | "BOX";

export interface ServiceTicket {
  id: string;
  ticketNo: string;
  customerName: string;
  customerPhone: string;
  deviceName: string;
  serialNumber?: string;
  problem: string;
  /** Catatan pengerjaan teknisi / mitra — bisa diperbarui kapan saja */
  workNotes?: string;
  handlingType: HandlingType;
  partnerId?: string;
  partnerStatus?: PartnerStatus;
  partnerFee: number;
  customerFee: number;
  /** Unit komplain / garansi ulang — jangan klaim ongkos ganda */
  isComplaint: boolean;
  /** ID tiket servis rujukan di database jika terhubung ke tiket lama */
  parentServiceId?: string;
  /** Nomor nota fisik lama / manual jika tiket sebelumnya belum ada di database */
  legacyReferenceNo?: string;
  /** Status garansi: 'warranty' (Rp 0), 'paid' (berbayar/kasus baru), 'non_warranty' (reguler) */
  warrantyStatus?: WarrantyStatus;
  /** Nomor tiket / nota servis sebelumnya (jika komplain) */
  originalTicketNo?: string;
  /** Kelengkapan diterima (minimal UNIT) */
  accessories?: ServiceAccessory[];
  /** Estimasi tanggal selesai (YYYY-MM-DD atau ISO) */
  estimatedCompletionDate?: string;
  /** Biaya komponen dari toko (jika ada) */
  sparepartCost?: number;
  /** Margin murni: customerFee - partnerFee - sparepartCost */
  netProfit?: number;
  /** Sudah dilunasi & unit diambil di kasir */
  isPaid?: boolean;
  /** ID transaksi kas tipe SERVICE saat pelunasan */
  paymentTransactionId?: string;
  collectedAt?: string;
  status: ServiceStatus;
  createdAt: string;
  updatedAt: string;
}

export type ServiceTicketInput = Omit<
  ServiceTicket,
  | "id"
  | "ticketNo"
  | "createdAt"
  | "updatedAt"
  | "netProfit"
  | "isPaid"
  | "paymentTransactionId"
  | "collectedAt"
>;
