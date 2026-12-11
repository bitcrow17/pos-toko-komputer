-- ==============================================================================
-- Migrasi: Penambahan Kolom Tiket Komplain Servis & Index Pencarian
-- Tanggal: 2026-11-29
-- ==============================================================================

-- 1. Tambah kolom is_complaint jika belum ada
ALTER TABLE services
  ADD COLUMN IF NOT EXISTS is_complaint BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Tambah kolom parent_service_id (referensi tiket servis asal di database jika ada)
ALTER TABLE services
  ADD COLUMN IF NOT EXISTS parent_service_id TEXT NULL REFERENCES services(id) ON DELETE SET NULL;

-- 3. Tambah kolom legacy_reference_no (nomor nota fisik lama / manual jika tiket sebelumnya belum ada di database)
ALTER TABLE services
  ADD COLUMN IF NOT EXISTS legacy_reference_no TEXT NULL;

-- 4. Tambah kolom warranty_status ('warranty' / 'paid' / 'non_warranty')
ALTER TABLE services
  ADD COLUMN IF NOT EXISTS warranty_status TEXT NOT NULL DEFAULT 'non_warranty';

-- 5. Tambah kolom original_ticket_no jika belum ada (menyimpan kode tiket SVC-xxx sebelumnya)
ALTER TABLE services
  ADD COLUMN IF NOT EXISTS original_ticket_no TEXT NULL;

-- 6. Index pencarian performa tinggi (Idempotent: CREATE INDEX IF NOT EXISTS)
-- Menjamin pencarian live search/typeahead tetap instan pada ribuan data servis
CREATE INDEX IF NOT EXISTS idx_services_customer_name ON services (customer_name);
CREATE INDEX IF NOT EXISTS idx_services_customer_phone ON services (customer_phone);
CREATE INDEX IF NOT EXISTS idx_services_ticket_no ON services (ticket_no);
CREATE INDEX IF NOT EXISTS idx_services_is_complaint ON services (is_complaint);
CREATE INDEX IF NOT EXISTS idx_services_parent_service_id ON services (parent_service_id);
CREATE INDEX IF NOT EXISTS idx_services_legacy_reference_no ON services (legacy_reference_no);
CREATE INDEX IF NOT EXISTS idx_services_warranty_status ON services (warranty_status);
