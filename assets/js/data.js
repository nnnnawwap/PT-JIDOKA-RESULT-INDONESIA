/**
 * SupplierTrack - Storage, Schema & Seed Data Layer
 * Client: PT Jidoka Result Indonesia
 * LocalStorage collections with complete CRUD and realistic industrial seed data.
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define(['./rules'], factory);
  } else if (typeof module === 'object' && module.exports) {
    const rules = require('./rules');
    module.exports = factory(rules);
  } else {
    root.SupplierDB = factory(root.SupplierRules);
  }
})(typeof self !== 'undefined' ? self : this, function (rulesModule) {
  'use strict';

  const PREFIX = 'suppliertrack_';

  // Primary key mapping per table
  const PRIMARY_KEYS = {
    role: 'role_id',
    users: 'user_id',
    supplier: 'supplier_id',
    item: 'item_id',
    purchase_order: 'po_id',
    po_detail: 'po_detail_id',
    goods_receipt: 'receipt_id',
    receipt_detail: 'receipt_detail_id',
    quantity_evaluation: 'evaluation_id'
  };

  /**
   * Generates initial seed data matching exact schema and relational requirements.
   */
  function getInitialSeed() {
    const roles = [
      { role_id: 1, nama_role: 'Admin Sistem' },
      { role_id: 2, nama_role: 'Staf Purchasing' },
      { role_id: 3, nama_role: 'Staf Gudang' },
      { role_id: 4, nama_role: 'Manajer Pengadaan' }
    ];

    const users = [
      // Akun Simulasi / Demo (is_demo: true)
      {
        user_id: 1,
        role_id: 1,
        nama_lengkap: 'Arya Pratama, S.Kom.',
        username: 'admin',
        email: 'arya.pratama@jidoka.co.id',
        no_hp: '0812-8800-1001',
        password: 'demo123',
        status_aktif: true,
        is_demo: true
      },
      {
        user_id: 2,
        role_id: 2,
        nama_lengkap: 'Siti Rahmawati, S.E.',
        username: 'purchasing',
        email: 'siti.rahmawati@jidoka.co.id',
        no_hp: '0812-8800-1002',
        password: 'demo123',
        status_aktif: true,
        is_demo: true
      },
      {
        user_id: 3,
        role_id: 3,
        nama_lengkap: 'Budi Santoso',
        username: 'gudang',
        email: 'budi.santoso@jidoka.co.id',
        no_hp: '0812-8800-1003',
        password: 'demo123',
        status_aktif: true,
        is_demo: true
      },
      {
        user_id: 4,
        role_id: 4,
        nama_lengkap: 'Ir. Hendra Wijaya, M.M.',
        username: 'manajer',
        email: 'hendra.wijaya@jidoka.co.id',
        no_hp: '0812-8800-1004',
        password: 'demo123',
        status_aktif: true,
        is_demo: true
      },
      // Akun Resmi Karyawan Terdaftar (is_demo: false)
      {
        user_id: 5,
        role_id: 2,
        nama_lengkap: 'Dewi Lestari, S.E.',
        username: 'dewi.purchasing',
        email: 'dewi.lestari@jidoka.co.id',
        no_hp: '0813-7700-2001',
        password: 'Jidoka#2026',
        security_question: 'Nama kota kelahiran Anda?',
        security_answer: 'bekasi',
        status_aktif: true,
        is_demo: false
      },
      {
        user_id: 6,
        role_id: 2,
        nama_lengkap: 'Rizky Ramadhan, S.M.',
        username: 'rizky.purchasing',
        email: 'rizky.ramadhan@jidoka.co.id',
        no_hp: '0813-7700-2002',
        password: 'Jidoka#2026',
        security_question: 'Nama kota kelahiran Anda?',
        security_answer: 'bandung',
        status_aktif: true,
        is_demo: false
      },
      {
        user_id: 7,
        role_id: 3,
        nama_lengkap: 'Agus Firmansyah',
        username: 'agus.gudang',
        email: 'agus.firmansyah@jidoka.co.id',
        no_hp: '0813-7700-2003',
        password: 'Jidoka#2026',
        security_question: 'Nama kota kelahiran Anda?',
        security_answer: 'cikarang',
        status_aktif: true,
        is_demo: false
      },
      {
        user_id: 8,
        role_id: 4,
        nama_lengkap: 'Ratna Kusumawati, M.M.',
        username: 'ratna.manajer',
        email: 'ratna.kusuma@jidoka.co.id',
        no_hp: '0813-7700-2004',
        password: 'Jidoka#2026',
        security_question: 'Nama kota kelahiran Anda?',
        security_answer: 'jakarta',
        status_aktif: true,
        is_demo: false
      },
      {
        user_id: 9,
        role_id: 1,
        nama_lengkap: 'Bima Nugraha, S.Kom.',
        username: 'bima.admin',
        email: 'bima.nugraha@jidoka.co.id',
        no_hp: '0813-7700-2005',
        password: 'Jidoka#2026',
        security_question: 'Nama kota kelahiran Anda?',
        security_answer: 'surabaya',
        status_aktif: true,
        is_demo: false
      }
    ];

    const suppliers = [
      {
        supplier_id: 1,
        nama_supplier: 'PT Jaya Abadi Teknik',
        alamat: 'Kawasan Industri Jababeka II Blok C-12, Cikarang, Bekasi',
        nama_kontak: 'Ir. Bambang Sujatmiko',
        no_telepon: '021-8934211',
        email: 'sales@jayaabaditeknik.co.id',
        status: 'Aktif'
      },
      {
        supplier_id: 2,
        nama_supplier: 'CV Makmur Logam Perkasa',
        alamat: 'Jl. Rungkut Industri Raya No. 45, Surabaya, Jawa Timur',
        nama_kontak: 'Maya Indrawati',
        no_telepon: '031-8439920',
        email: 'order@makmurlogam.com',
        status: 'Aktif'
      },
      {
        supplier_id: 3,
        nama_supplier: 'PT Prima Pelumas Nusantara',
        alamat: 'Kawasan Industri Manis, Jl. Manis Raya No. 8, Tangerang',
        nama_kontak: 'Dedi Supriyadi',
        no_telepon: '021-5918844',
        email: 'info@primapelumas.co.id',
        status: 'Aktif'
      },
      {
        supplier_id: 4,
        nama_supplier: 'PT Mitra Safety Mandiri',
        alamat: 'Komplek Daan Mogot Permai No. 18, Jakarta Barat',
        nama_kontak: 'Anita Kusuma',
        no_telepon: '021-5694200',
        email: 'sales@mitrasafety.co.id',
        status: 'Aktif'
      },
      {
        supplier_id: 5,
        nama_supplier: 'CV Box Indo Pack',
        alamat: 'Kawasan Industri KIIC Lot B-7, Karawang Barat',
        nama_kontak: 'Eko Wahyudi',
        no_telepon: '0267-845231',
        email: 'marketing@boxindopack.com',
        status: 'Aktif'
      },
      {
        supplier_id: 6,
        nama_supplier: 'PT Pallet Sarana Mandiri',
        alamat: 'Jl. Raya Narogong Km 14, Pangkalan 3, Bantar Gebang, Bekasi',
        nama_kontak: 'Agus Setiawan',
        no_telepon: '021-8241099',
        email: 'info@palletsarana.com',
        status: 'Aktif'
      }
    ];

    const items = [
      { item_id: 1, kode_barang: 'BRG-001', nama_barang: 'Deep Groove Ball Bearing 6204-2RS', satuan: 'Pcs', harga_standar: 45000 },
      { item_id: 2, kode_barang: 'BRG-002', nama_barang: 'Hex Bolt M10 x 50mm Grade 8.8 (Galvanized)', satuan: 'Pcs', harga_standar: 3800 },
      { item_id: 3, kode_barang: 'BRG-003', nama_barang: 'Oli Pelumas Industri ISO VG 68', satuan: 'Liter', harga_standar: 62000 },
      { item_id: 4, kode_barang: 'BRG-004', nama_barang: 'Sarung Tangan Nitrile Heavy Duty Industrial', satuan: 'Pasang', harga_standar: 25000 },
      { item_id: 5, kode_barang: 'BRG-005', nama_barang: 'Master Box Karton Corrugated A1 (Double Wall)', satuan: 'Pcs', harga_standar: 18500 },
      { item_id: 6, kode_barang: 'BRG-006', nama_barang: 'Wooden Pallet Standar ISPM-15 120x100 cm', satuan: 'Unit', harga_standar: 185000 },
      { item_id: 7, kode_barang: 'BRG-007', nama_barang: 'Amplas Roll Grid 120 Industrial 4 inch', satuan: 'Roll', harga_standar: 95000 },
      { item_id: 8, kode_barang: 'BRG-008', nama_barang: 'Kacamata Safety Clear UV Protection ANSI Z87', satuan: 'Pcs', harga_standar: 42000 },
      { item_id: 9, kode_barang: 'BRG-009', nama_barang: 'O-Ring Rubber NBR 70 Shore A (Size ID 40mm)', satuan: 'Pcs', harga_standar: 15000 },
      { item_id: 10, kode_barang: 'BRG-010', nama_barang: 'Lithium Complex Grease EP-2 (High Temp)', satuan: 'Tube', harga_standar: 78000 },
      { item_id: 11, kode_barang: 'BRG-011', nama_barang: 'Masker Respirator Partikulat KN95 Industri', satuan: 'Box', harga_standar: 65000 },
      { item_id: 12, kode_barang: 'BRG-012', nama_barang: 'Lakban OPP Bening Heavy Duty 48mm x 100m', satuan: 'Roll', harga_standar: 14500 }
    ];

    // 12 Purchase Orders across Aug-Nov 2026
    const purchaseOrders = [
      {
        po_id: 1,
        no_po: 'PO-2026-08-001',
        supplier_id: 1,
        user_id: 2,
        tanggal_po: '2026-08-05',
        status_po: 'Closed',
        keterangan: 'Pengadaan bearing berkala line perakitan 1'
      },
      {
        po_id: 2,
        no_po: 'PO-2026-08-002',
        supplier_id: 2,
        user_id: 2,
        tanggal_po: '2026-08-14',
        status_po: 'Closed',
        keterangan: 'Pengadaan baut baja perakitan conveyor motorik'
      },
      {
        po_id: 3,
        no_po: 'PO-2026-08-003',
        supplier_id: 5,
        user_id: 2,
        tanggal_po: '2026-08-22',
        status_po: 'Closed',
        keterangan: 'Karton box packaging akhir produk'
      },
      {
        po_id: 4,
        no_po: 'PO-2026-09-001',
        supplier_id: 3,
        user_id: 2,
        tanggal_po: '2026-09-02',
        status_po: 'Closed',
        keterangan: 'Oli hidrolik ISO VG 68 untuk unit mesin stamping (2 tahap penerimaan)'
      },
      {
        po_id: 5,
        no_po: 'PO-2026-09-002',
        supplier_id: 4,
        user_id: 2,
        tanggal_po: '2026-09-15',
        status_po: 'Open',
        keterangan: 'Pengadaan APD sarung tangan nitrile (parsial, masih menunggu kekurangan)'
      },
      {
        po_id: 6,
        no_po: 'PO-2026-09-003',
        supplier_id: 6,
        user_id: 2,
        tanggal_po: '2026-09-28',
        status_po: 'Closed',
        keterangan: 'Pallet kayu ISPM-15 sertifikasi ekspor'
      },
      {
        po_id: 7,
        no_po: 'PO-2026-10-001',
        supplier_id: 1,
        user_id: 2,
        tanggal_po: '2026-10-04',
        status_po: 'Closed',
        keterangan: 'Amplas roll dan grease pelumas high temperature'
      },
      {
        po_id: 8,
        no_po: 'PO-2026-10-002',
        supplier_id: 2,
        user_id: 2,
        tanggal_po: '2026-10-12',
        status_po: 'Closed',
        keterangan: 'O-Ring NBR rubber sealing pompa hidrolik'
      },
      {
        po_id: 9,
        no_po: 'PO-2026-10-003',
        supplier_id: 4,
        user_id: 2,
        tanggal_po: '2026-10-20',
        status_po: 'Open',
        keterangan: 'Pengadaan APD kacamata safety dan masker KN95'
      },
      {
        po_id: 10,
        no_po: 'PO-2026-11-001',
        supplier_id: 5,
        user_id: 2,
        tanggal_po: '2026-11-01',
        status_po: 'Closed',
        keterangan: 'Lakban OPP sealing karton logistik November'
      },
      {
        po_id: 11,
        no_po: 'PO-2026-11-002',
        supplier_id: 1,
        user_id: 2,
        tanggal_po: '2026-11-05',
        status_po: 'Closed',
        keterangan: 'Bearing ekstra perbaikan mesin darurat'
      },
      {
        po_id: 12,
        no_po: 'PO-2026-11-003',
        supplier_id: 3,
        user_id: 2,
        tanggal_po: '2026-11-08',
        status_po: 'Open',
        keterangan: 'Oli pelumas hidrolik drum batch kedua (belum lengkap)'
      }
    ];

    const poDetails = [
      { po_detail_id: 1, po_id: 1, item_id: 1, qty_dipesan: 100, harga_satuan: 45000 },
      { po_detail_id: 2, po_id: 2, item_id: 2, qty_dipesan: 500, harga_satuan: 3800 },
      { po_detail_id: 3, po_id: 3, item_id: 5, qty_dipesan: 200, harga_satuan: 18500 },
      { po_detail_id: 4, po_id: 4, item_id: 3, qty_dipesan: 100, harga_satuan: 62000 },
      { po_detail_id: 5, po_id: 5, item_id: 4, qty_dipesan: 300, harga_satuan: 25000 },
      { po_detail_id: 6, po_id: 6, item_id: 6, qty_dipesan: 50, harga_satuan: 185000 },
      { po_detail_id: 7, po_id: 7, item_id: 7, qty_dipesan: 30, harga_satuan: 95000 },
      { po_detail_id: 8, po_id: 7, item_id: 10, qty_dipesan: 40, harga_satuan: 78000 },
      { po_detail_id: 9, po_id: 8, item_id: 9, qty_dipesan: 150, harga_satuan: 15000 },
      { po_detail_id: 10, po_id: 9, item_id: 8, qty_dipesan: 60, harga_satuan: 42000 },
      { po_detail_id: 11, po_id: 9, item_id: 11, qty_dipesan: 50, harga_satuan: 65000 },
      { po_detail_id: 12, po_id: 10, item_id: 12, qty_dipesan: 120, harga_satuan: 14500 },
      { po_detail_id: 13, po_id: 11, item_id: 1, qty_dipesan: 80, harga_satuan: 45000 },
      { po_detail_id: 14, po_id: 12, item_id: 3, qty_dipesan: 200, harga_satuan: 62000 }
    ];

    // Goods Receipts (Includes partial receipts for PO 4 and PO 5)
    const goodsReceipts = [
      {
        receipt_id: 1,
        no_penerimaan: 'GR-2026-08-001',
        po_id: 1,
        user_id: 3,
        no_do: 'DO-JAT-8812',
        tanggal_terima: '2026-08-08',
        keterangan: 'Penerimaan bearing lengkap dan kemasan tersegel rapi'
      },
      {
        receipt_id: 2,
        no_penerimaan: 'GR-2026-08-002',
        po_id: 2,
        user_id: 3,
        no_do: 'DO-MLP-4310',
        tanggal_terima: '2026-08-18',
        keterangan: 'Supplier mengalami kekurangan stok baut 50 pcs, disepakati PO ditutup'
      },
      {
        receipt_id: 3,
        no_penerimaan: 'GR-2026-08-003',
        po_id: 3,
        user_id: 3,
        no_do: 'DO-BIP-9901',
        tanggal_terima: '2026-08-25',
        keterangan: 'Kardus diterima lebih 20 pcs sebagai proteksi cadangan produksi'
      },
      {
        receipt_id: 4,
        no_penerimaan: 'GR-2026-09-001A',
        po_id: 4,
        user_id: 3,
        no_do: 'DO-PPN-701A',
        tanggal_terima: '2026-09-05',
        keterangan: 'Pengiriman oli tahap 1 (40 Liter dari 100 Liter)'
      },
      {
        receipt_id: 5,
        no_penerimaan: 'GR-2026-09-001B',
        po_id: 4,
        user_id: 3,
        no_do: 'DO-PPN-701B',
        tanggal_terima: '2026-09-12',
        keterangan: 'Pengiriman oli tahap 2 pelunasan (60 Liter sisa), total 100 Liter'
      },
      {
        receipt_id: 6,
        no_penerimaan: 'GR-2026-09-002A',
        po_id: 5,
        user_id: 3,
        no_do: 'DO-MSM-1121',
        tanggal_terima: '2026-09-18',
        keterangan: 'Penerimaan tahap 1 sarung tangan nitrile (120 pasang)'
      },
      {
        receipt_id: 7,
        no_penerimaan: 'GR-2026-09-002B',
        po_id: 5,
        user_id: 3,
        no_do: 'DO-MSM-1145',
        tanggal_terima: '2026-09-26',
        keterangan: 'Penerimaan tahap 2 (130 pasang), kekurangan 50 pasang masih ditunggu'
      },
      {
        receipt_id: 8,
        no_penerimaan: 'GR-2026-09-003',
        po_id: 6,
        user_id: 3,
        no_do: 'DO-PSM-3342',
        tanggal_terima: '2026-10-02',
        keterangan: 'Pallet kayu diterima sesuai sertifikat kelayakan ISPM-15'
      },
      {
        receipt_id: 9,
        no_penerimaan: 'GR-2026-10-001',
        po_id: 7,
        user_id: 3,
        no_do: 'DO-JAT-9104',
        tanggal_terima: '2026-10-08',
        keterangan: 'Amplas roll dan grease pelumas lengkap sesuai pesanan'
      },
      {
        receipt_id: 10,
        no_penerimaan: 'GR-2026-10-002',
        po_id: 8,
        user_id: 3,
        no_do: 'DO-MLP-4889',
        tanggal_terima: '2026-10-16',
        keterangan: 'O-ring dikirim dalam kemasan utuh isi 165 pcs (lebih 15 pcs)'
      },
      {
        receipt_id: 11,
        no_penerimaan: 'GR-2026-10-003',
        po_id: 9,
        user_id: 3,
        no_do: 'DO-MSM-1290',
        tanggal_terima: '2026-10-25',
        keterangan: 'Kacamata safety lengkap (60), masker baru 40 box dari 50 box'
      },
      {
        receipt_id: 12,
        no_penerimaan: 'GR-2026-11-001',
        po_id: 10,
        user_id: 3,
        no_do: 'DO-BIP-1023',
        tanggal_terima: '2026-11-04',
        keterangan: 'Lakban OPP 120 roll diterima sesuai spesifikasi'
      },
      {
        receipt_id: 13,
        no_penerimaan: 'GR-2026-11-002',
        po_id: 11,
        user_id: 3,
        no_do: 'DO-JAT-9550',
        tanggal_terima: '2026-11-08',
        keterangan: 'Penerimaan bearing lebih 5 pcs sebagai toleransi uji presisi'
      },
      {
        receipt_id: 14,
        no_penerimaan: 'GR-2026-11-003',
        po_id: 12,
        user_id: 3,
        no_do: 'DO-PPN-890',
        tanggal_terima: '2026-11-10',
        keterangan: 'Penerimaan tahap awal 150 Liter dari 200 Liter, PO masih Open'
      }
    ];

    const receiptDetails = [
      { receipt_detail_id: 1, receipt_id: 1, po_detail_id: 1, qty_diterima: 100, harga_faktur: 45000 },
      { receipt_detail_id: 2, receipt_id: 2, po_detail_id: 2, qty_diterima: 450, harga_faktur: 4200 }, // Over-price (+10.5%)
      { receipt_detail_id: 3, receipt_id: 3, po_detail_id: 3, qty_diterima: 220, harga_faktur: 18500 },
      // PO 4 (Partial 1: 40 + 60 = 100)
      { receipt_detail_id: 4, receipt_id: 4, po_detail_id: 4, qty_diterima: 40, harga_faktur: 62000 },
      { receipt_detail_id: 5, receipt_id: 5, po_detail_id: 4, qty_diterima: 60, harga_faktur: 62000 },
      // PO 5 (Partial 2: 120 + 130 = 250 from 300; batch 2 price increased)
      { receipt_detail_id: 6, receipt_id: 6, po_detail_id: 5, qty_diterima: 120, harga_faktur: 25000 },
      { receipt_detail_id: 7, receipt_id: 7, po_detail_id: 5, qty_diterima: 130, harga_faktur: 27500 }, // Over-price
      { receipt_detail_id: 8, receipt_id: 8, po_detail_id: 6, qty_diterima: 50, harga_faktur: 185000 },
      // PO 7 (2 line items)
      { receipt_detail_id: 9, receipt_id: 9, po_detail_id: 7, qty_diterima: 30, harga_faktur: 95000 },
      { receipt_detail_id: 10, receipt_id: 9, po_detail_id: 8, qty_diterima: 40, harga_faktur: 78000 },
      { receipt_detail_id: 11, receipt_id: 10, po_detail_id: 9, qty_diterima: 165, harga_faktur: 13500 }, // Under-price (diskon -10%)
      // PO 9 (2 line items)
      { receipt_detail_id: 12, receipt_id: 11, po_detail_id: 10, qty_diterima: 60, harga_faktur: 42000 },
      { receipt_detail_id: 13, receipt_id: 11, po_detail_id: 11, qty_diterima: 40, harga_faktur: 65000 },
      { receipt_detail_id: 14, receipt_id: 12, po_detail_id: 12, qty_diterima: 120, harga_faktur: 14500 },
      { receipt_detail_id: 15, receipt_id: 13, po_detail_id: 13, qty_diterima: 85, harga_faktur: 48000 }, // Over-price
      { receipt_detail_id: 16, receipt_id: 14, po_detail_id: 14, qty_diterima: 150, harga_faktur: 62000 }
    ];

    // Quantity & Price evaluations computed consistently
    const evaluations = [];
    let evalCounter = 1;

    poDetails.forEach((line) => {
      const lineReceipts = receiptDetails.filter((r) => r.po_detail_id === line.po_detail_id);
      const cumulative = lineReceipts.reduce((sum, r) => sum + r.qty_diterima, 0);
      const ordered = line.qty_dipesan;
      const selisih = cumulative - ordered;
      const persentase = ordered > 0 ? Math.round(((cumulative / ordered) * 100 + Number.EPSILON) * 100) / 100 : 0;
      let status = 'Sesuai';
      if (persentase < 100) status = 'Under-supply';
      if (persentase > 100) status = 'Over-supply';

      const hargaPO = Number(line.harga_satuan) || 0;
      const totalNilaiPO = ordered * hargaPO;
      const totalNilaiAktual = lineReceipts.reduce((sum, r) => sum + (r.qty_diterima * (Number(r.harga_faktur) || hargaPO)), 0);
      const hargaAktualRata = cumulative > 0 ? Math.round(totalNilaiAktual / cumulative) : hargaPO;
      const selisihHarga = hargaAktualRata - hargaPO;
      const deviasiHargaPersen = hargaPO > 0 ? Math.round((((hargaAktualRata - hargaPO) / hargaPO) * 100 + Number.EPSILON) * 100) / 100 : 0;
      let statusHarga = 'Sesuai';
      if (selisihHarga > 0) statusHarga = 'Over-price';
      else if (selisihHarga < 0) statusHarga = 'Under-price';

      const lastReceiptDetail = lineReceipts[lineReceipts.length - 1];
      let evalDate = '2026-11-10';
      if (lastReceiptDetail) {
        const parentGr = goodsReceipts.find((gr) => gr.receipt_id === lastReceiptDetail.receipt_id);
        if (parentGr) evalDate = parentGr.tanggal_terima;
      }

      evaluations.push({
        evaluation_id: evalCounter++,
        po_detail_id: line.po_detail_id,
        total_dipesan: ordered,
        total_diterima_kumulatif: cumulative,
        selisih_qty: selisih,
        persentase_kesesuaian: persentase,
        status_kesesuaian: status,
        harga_po_satuan: hargaPO,
        harga_aktual_rata: hargaAktualRata,
        selisih_harga_satuan: selisihHarga,
        deviasi_harga_persen: deviasiHargaPersen,
        total_nilai_po: totalNilaiPO,
        total_nilai_aktual: totalNilaiAktual,
        status_harga: statusHarga,
        tanggal_evaluasi: evalDate
      });
    });

    return {
      role: roles,
      users: users,
      supplier: suppliers,
      item: items,
      purchase_order: purchaseOrders,
      po_detail: poDetails,
      goods_receipt: goodsReceipts,
      receipt_detail: receiptDetails,
      quantity_evaluation: evaluations
    };
  }

  // Cross-environment storage adapter (works with window.localStorage or memory map in node)
  const memoryStore = {};
  const isLocalStorageAvailable = typeof localStorage !== 'undefined';

  function getItem(key) {
    if (isLocalStorageAvailable) {
      return localStorage.getItem(key);
    }
    return Object.prototype.hasOwnProperty.call(memoryStore, key) ? memoryStore[key] : null;
  }

  function setItem(key, val) {
    if (isLocalStorageAvailable) {
      localStorage.setItem(key, val);
    } else {
      memoryStore[key] = String(val);
    }
  }

  function removeItem(key) {
    if (isLocalStorageAvailable) {
      localStorage.removeItem(key);
    } else {
      delete memoryStore[key];
    }
  }

  const SCHEMA_VERSION_KEY = PREFIX + 'schema_version';
  const CURRENT_SCHEMA_VERSION = '2.1-price-multi-auth';

  /**
   * Resets entire database to the initial seed.
   */
  function resetSeed() {
    const seed = getInitialSeed();
    Object.keys(seed).forEach((table) => {
      setItem(PREFIX + table, JSON.stringify(seed[table]));
    });
    setItem(SCHEMA_VERSION_KEY, CURRENT_SCHEMA_VERSION);
    return seed;
  }

  /**
   * Initializes storage if empty or outdated schema.
   */
  function initStorage() {
    const roleKey = PREFIX + 'role';
    const poKey = PREFIX + 'purchase_order';
    const supplierKey = PREFIX + 'supplier';
    if (!getItem(roleKey) || !getItem(poKey) || !getItem(supplierKey) || getItem(SCHEMA_VERSION_KEY) !== CURRENT_SCHEMA_VERSION) {
      resetSeed();
    }
  }

  // CRUD Operations
  function getAll(table) {
    initStorage();
    const raw = getItem(PREFIX + table);
    if (!raw) return [];
    try {
      return JSON.parse(raw);
    } catch (e) {
      console.error('Failed to parse table ' + table, e);
      return [];
    }
  }

  function saveAll(table, data) {
    setItem(PREFIX + table, JSON.stringify(data));
  }

  function getById(table, arg1, arg2) {
    const records = getAll(table);
    let key, targetId;
    if (arg2 === undefined) {
      key = PRIMARY_KEYS[table] || 'id';
      targetId = arg1;
    } else {
      key = arg1;
      targetId = arg2;
    }
    return records.find((item) => String(item[key]) === String(targetId)) || null;
  }

  function find(table, predicateFn) {
    const records = getAll(table);
    return records.filter(predicateFn);
  }

  function insert(table, record) {
    const records = getAll(table);
    const key = PRIMARY_KEYS[table] || 'id';
    
    // Auto-generate ID if not provided
    if (!record[key]) {
      const maxId = records.reduce((max, r) => {
        const val = Number(r[key]) || 0;
        return val > max ? val : max;
      }, 0);
      record[key] = maxId + 1;
    }

    records.push(record);
    saveAll(table, records);
    return record;
  }

  function update(table, arg1, arg2, arg3) {
    const records = getAll(table);
    let key, targetId, partialRecord;
    if (arg3 === undefined) {
      key = PRIMARY_KEYS[table] || 'id';
      targetId = arg1;
      partialRecord = arg2;
    } else {
      key = arg1;
      targetId = arg2;
      partialRecord = arg3;
    }

    const index = records.findIndex((item) => String(item[key]) === String(targetId));
    if (index === -1) {
      return null;
    }

    records[index] = { ...records[index], ...partialRecord };
    saveAll(table, records);
    return records[index];
  }

  function remove(table, arg1, arg2) {
    const records = getAll(table);
    let key, targetId;
    if (arg2 === undefined) {
      key = PRIMARY_KEYS[table] || 'id';
      targetId = arg1;
    } else {
      key = arg1;
      targetId = arg2;
    }

    const initialLen = records.length;
    const filtered = records.filter((item) => String(item[key]) !== String(targetId));

    if (filtered.length !== initialLen) {
      saveAll(table, filtered);
      return true;
    }
    return false;
  }

  // Auto-run initialization on load
  initStorage();

  return {
    PREFIX: PREFIX,
    PRIMARY_KEYS: PRIMARY_KEYS,
    getInitialSeed: getInitialSeed,
    initStorage: initStorage,
    resetSeed: resetSeed,
    getAll: getAll,
    getById: getById,
    find: find,
    insert: insert,
    update: update,
    delete: remove
  };
});
