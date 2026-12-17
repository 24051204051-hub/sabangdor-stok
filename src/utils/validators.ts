export interface ValidationResult<T> {
  valid: boolean;
  value?: T;
  message?: string;
}

export function normalizeDecimalInput(raw: string): string {
  return raw.trim().replace(',', '.');
}

export function validatePositiveNumber(
  raw: string | number,
  options: { allowZero?: boolean; label?: string } = {}
): ValidationResult<number> {
  const { allowZero = false, label = 'Jumlah' } = options;
  const cleaned = normalizeDecimalInput(String(raw ?? ''));

  if (!cleaned) {
    return { valid: false, message: `${label} tidak boleh kosong.` };
  }

  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) {
    return {
      valid: false,
      message: `${label} harus berupa angka valid (contoh: 10 atau 0.5).`,
    };
  }

  const num = Number(cleaned);
  if (!Number.isFinite(num)) {
    return { valid: false, message: `${label} tidak valid.` };
  }

  if (num < 0 || (!allowZero && num === 0)) {
    return {
      valid: false,
      message: allowZero
        ? `${label} tidak boleh bernilai negatif.`
        : `${label} harus lebih besar dari 0.`,
    };
  }

  return { valid: true, value: Math.round(num * 1000) / 1000 };
}

export function validateRequiredText(raw: string, label = 'Isian'): ValidationResult<string> {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) {
    return {
      valid: false,
      message: `${label} wajib diisi (tidak boleh kosong atau spasi saja).`,
    };
  }
  return { valid: true, value: trimmed };
}
