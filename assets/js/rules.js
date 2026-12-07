/**
 * SupplierTrack - Quantity Conformity Business Rules Engine
 * Client: PT Jidoka Result Indonesia
 * Pure functions with zero side-effects.
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SupplierRules = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /**
   * Validates quantity value.
   * Requirement: integer >= 1 only (reject empty, 0, negative, decimal).
   * @param {any} value
   * @returns {{ isValid: boolean, message?: string, value?: number }}
   */
  function validateQty(value) {
    if (value === null || value === undefined) {
      return { isValid: false, message: 'Jumlah kuantitas tidak boleh kosong.' };
    }

    const strVal = String(value).trim();
    if (strVal === '') {
      return { isValid: false, message: 'Jumlah kuantitas tidak boleh kosong.' };
    }

    // Must be integer only: reject decimals, exponent, non-digits
    if (!/^-?\d+$/.test(strVal)) {
      return {
        isValid: false,
        message: 'Kuantitas harus berupa bilangan bulat positif (tanpa desimal/koma).'
      };
    }

    const num = Number(strVal);

    if (num <= 0) {
      return {
        isValid: false,
        message: 'Kuantitas harus lebih besar dari 0 (tidak boleh 0 atau bernilai negatif).'
      };
    }

    return {
      isValid: true,
      value: num
    };
  }

  /**
   * Helper shorthand returning boolean for validateQty.
   * @param {any} value 
   * @returns {boolean}
   */
  function isValidQty(value) {
    return validateQty(value).isValid;
  }

  /**
   * Calculates cumulative quantity received for a given po_detail_id.
   * Requirement: cumulative = sum of all receipt_detail for that po_detail_id.
   * @param {number|string} po_detail_id 
   * @param {Array<Object>} receiptDetailsList 
   * @returns {number}
   */
  function calculateCumulativeQty(po_detail_id, receiptDetailsList) {
    if (!Array.isArray(receiptDetailsList) || receiptDetailsList.length === 0) {
      return 0;
    }

    const targetId = Number(po_detail_id);
    return receiptDetailsList.reduce((acc, detail) => {
      if (Number(detail.po_detail_id) === targetId) {
        const qty = Number(detail.qty_diterima);
        return acc + (isNaN(qty) ? 0 : qty);
      }
      return acc;
    }, 0);
  }

  /**
   * Calculates conformity percentage between cumulative received and ordered quantity.
   * Requirement: percentage = received_cumulative / ordered * 100.
   * @param {number} received_cumulative 
   * @param {number} ordered 
   * @returns {number} Rounded to 2 decimal places.
   */
  function calculatePercentage(received_cumulative, ordered) {
    const r = Number(received_cumulative) || 0;
    const o = Number(ordered) || 0;

    if (o <= 0) {
      return 0;
    }

    const raw = (r / o) * 100;
    return Math.round((raw + Number.EPSILON) * 100) / 100;
  }

  /**
   * Calculates difference between cumulative received and ordered quantity.
   * Requirement: difference = received_cumulative - ordered.
   * @param {number} received_cumulative 
   * @param {number} ordered 
   * @returns {number}
   */
  function calculateDifference(received_cumulative, ordered) {
    const r = Number(received_cumulative) || 0;
    const o = Number(ordered) || 0;
    return r - o;
  }

  /**
   * Determines conformity status from percentage.
   * Requirement: 100 -> "Sesuai", <100 -> "Under-supply", >100 -> "Over-supply".
   * @param {number} percentage 
   * @returns {'Sesuai'|'Under-supply'|'Over-supply'}
   */
  function determineConformityStatus(percentage) {
    const p = Number(percentage);
    if (p === 100) {
      return 'Sesuai';
    } else if (p < 100) {
      return 'Under-supply';
    } else {
      return 'Over-supply';
    }
  }

  /**
   * Determines status from received, ordered, and isClosed flag.
   * @param {number} received 
   * @param {number} ordered 
   * @param {boolean} [isClosed] 
   * @returns {'Sesuai'|'Under-supply'|'Over-supply'|'Menunggu Penerimaan'}
   */
  function determineStatus(received, ordered, isClosed = false) {
    const r = Number(received) || 0;
    const o = Number(ordered) || 0;
    if (r === 0) return 'Menunggu Penerimaan';
    const p = o > 0 ? (r / o) * 100 : 0;
    return determineConformityStatus(p);
  }

  /**
   * Computes full evaluation record for a single po_detail item.
   * @param {Object} poDetail { po_detail_id, qty_dipesan, ... }
   * @param {Array<Object>} receiptDetailsList 
   * @param {string} [evaluationDate] ISO string or YYYY-MM-DD
   * @returns {Object} quantity_evaluation record
   */
  function evaluateLineItem(poDetail, receiptDetailsList, evaluationDate = new Date().toISOString().split('T')[0]) {
    const poDetailId = poDetail.po_detail_id;
    const totalDipesan = Number(poDetail.qty_dipesan) || 0;
    const cumulative = calculateCumulativeQty(poDetailId, receiptDetailsList);
    const selisih = calculateDifference(cumulative, totalDipesan);
    const persentase = calculatePercentage(cumulative, totalDipesan);
    const status = determineConformityStatus(persentase);

    return {
      po_detail_id: poDetailId,
      total_dipesan: totalDipesan,
      total_diterima_kumulatif: cumulative,
      selisih_qty: selisih,
      persentase_kesesuaian: persentase,
      status_kesesuaian: status,
      tanggal_evaluasi: evaluationDate
    };
  }

  /**
   * Evaluates whether a PO can be marked as Closed.
   * Requirement: a PO is closed when the warehouse user marks it done OR cumulative >= ordered on all lines.
   * @param {number|string} po_id 
   * @param {Array<Object>} poDetailsList lines belonging to this po_id
   * @param {Array<Object>} allReceiptDetails 
   * @param {boolean} warehouseMarkedDone 
   * @returns {boolean}
   */
  function isPOClosable(po_id, poDetailsList, allReceiptDetails, warehouseMarkedDone = false) {
    // If warehouse user explicitly marks done
    if (Boolean(warehouseMarkedDone)) {
      return true;
    }

    const lines = (poDetailsList || []).filter(
      (d) => Number(d.po_id) === Number(po_id)
    );

    if (lines.length === 0) {
      return false;
    }

    // Must satisfy cumulative >= ordered on ALL lines
    return lines.every((line) => {
      const cumulative = calculateCumulativeQty(line.po_detail_id, allReceiptDetails);
      const ordered = Number(line.qty_dipesan) || 0;
      return ordered > 0 && cumulative >= ordered;
    });
  }

  /**
   * Formats a number into Indonesian Rupiah currency string.
   * @param {number} amount
   * @returns {string}
   */
  function formatRupiah(amount) {
    const n = Number(amount);
    if (isNaN(n)) return 'Rp 0';
    const sign = n < 0 ? '-' : '';
    return `${sign}Rp ${Math.abs(Math.round(n)).toLocaleString('id-ID')}`;
  }

  /**
   * Validates unit price (> 0 integer/number).
   * @param {any} value
   * @param {boolean} [allowZero=false]
   */
  function validatePrice(value, allowZero = false) {
    if (value === null || value === undefined || String(value).trim() === '') {
      return { isValid: false, message: 'Harga satuan tidak boleh kosong.' };
    }
    const num = Number(value);
    if (isNaN(num) || (!allowZero && num <= 0) || (allowZero && num < 0)) {
      return { isValid: false, message: allowZero ? 'Harga tidak boleh negatif.' : 'Harga satuan harus lebih besar dari 0.' };
    }
    return { isValid: true, value: Math.round(num) };
  }

  /**
   * Calculates weighted average invoice price across all receipts for a po_detail_id.
   * @param {number|string} po_detail_id
   * @param {Array<Object>} receiptDetailsList
   * @param {number} [fallbackPrice=0]
   * @returns {{ avgPrice: number, totalReceivedValue: number, totalQty: number }}
   */
  function calculateWeightedAvgPrice(po_detail_id, receiptDetailsList, fallbackPrice = 0) {
    if (!Array.isArray(receiptDetailsList) || receiptDetailsList.length === 0) {
      return { avgPrice: Number(fallbackPrice) || 0, totalReceivedValue: 0, totalQty: 0 };
    }
    const targetId = Number(po_detail_id);
    let totalQty = 0;
    let totalVal = 0;
    receiptDetailsList.forEach((detail) => {
      if (Number(detail.po_detail_id) === targetId) {
        const qty = Number(detail.qty_diterima) || 0;
        const unitPrice = detail.harga_faktur !== undefined && detail.harga_faktur !== null
          ? Number(detail.harga_faktur)
          : (Number(fallbackPrice) || 0);
        totalQty += qty;
        totalVal += qty * unitPrice;
      }
    });
    const avgPrice = totalQty > 0 ? Math.round(totalVal / totalQty) : (Number(fallbackPrice) || 0);
    return { avgPrice, totalReceivedValue: totalVal, totalQty };
  }

  /**
   * Calculates percentage price variance: (actual - po) / po * 100.
   * @param {number} actualPrice
   * @param {number} poPrice
   * @returns {number}
   */
  function calculatePriceVariancePercent(actualPrice, poPrice) {
    const a = Number(actualPrice) || 0;
    const p = Number(poPrice) || 0;
    if (p <= 0) return 0;
    return Math.round((((a - p) / p) * 100 + Number.EPSILON) * 100) / 100;
  }

  /**
   * Determines price conformity status.
   * @param {number} actualPrice
   * @param {number} poPrice
   * @returns {'Sesuai'|'Over-price'|'Under-price'}
   */
  function determinePriceConformityStatus(actualPrice, poPrice) {
    const a = Math.round(Number(actualPrice) || 0);
    const p = Math.round(Number(poPrice) || 0);
    if (p <= 0 || a === p) return 'Sesuai';
    return a > p ? 'Over-price' : 'Under-price';
  }

  return {
    validateQty: validateQty,
    isValidQty: isValidQty,
    calculateCumulativeQty: calculateCumulativeQty,
    calculatePercentage: calculatePercentage,
    calculateDifference: calculateDifference,
    determineConformityStatus: determineConformityStatus,
    determineStatus: determineStatus,
    evaluateLineItem: evaluateLineItem,
    isPOClosable: isPOClosable,
    formatRupiah: formatRupiah,
    validatePrice: validatePrice,
    calculateWeightedAvgPrice: calculateWeightedAvgPrice,
    calculatePriceVariancePercent: calculatePriceVariancePercent,
    determinePriceConformityStatus: determinePriceConformityStatus
  };
});
