export interface PhoneValidationResult {
  valid: boolean;
  normalized: string;
  error?: string;
}

const ASCENDING_DIGITS = '01234567890123456789';
const DESCENDING_DIGITS = '98765432109876543210';

function hasSequentialRun(digits: string, minRunLength = 6): boolean {
  for (let i = 0; i <= digits.length - minRunLength; i += 1) {
    const slice = digits.slice(i, i + minRunLength);
    if (ASCENDING_DIGITS.includes(slice) || DESCENDING_DIGITS.includes(slice)) {
      return true;
    }
  }
  return false;
}

function isFakeDigitPattern(coreDigits: string): boolean {
  // Reject 5+ identical consecutive digits (e.g. 9999999999, 9800000123)
  if (/(\d)\1{4,}/.test(coreDigits)) {
    return true;
  }

  // Reject numbers made from fewer than 4 distinct digits (e.g. 9898989898, 9900990099)
  if (new Set(coreDigits.split('')).size < 4) {
    return true;
  }

  // Reject repeating block patterns (e.g. 9876598765)
  if (/^(\d{2,5})\1+$/.test(coreDigits)) {
    return true;
  }

  // Reject sequential runs (e.g. 9876543210, 6789012345)
  if (hasSequentialRun(coreDigits, 6)) {
    return true;
  }

  return false;
}

/**
 * Validates that a customer phone number is a realistic mobile/contact number
 * and rejects dummy, repeated, or sequential fake numbers.
 */
export function validateCustomerPhone(raw: string): PhoneValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, normalized: '', error: 'Please enter your phone number.' };
  }

  const compact = trimmed.replace(/[\s\-().]+/g, '');
  if (!/^\+?\d+$/.test(compact)) {
    return {
      valid: false,
      normalized: '',
      error: 'Phone number can only contain digits and an optional + country code.',
    };
  }

  let coreTen = '';
  let normalized = '';

  if (compact.startsWith('+91')) {
    coreTen = compact.slice(3);
    if (!/^[6-9]\d{9}$/.test(coreTen)) {
      return {
        valid: false,
        normalized: '',
        error: 'Please enter a valid 10-digit Indian mobile number starting with 6–9.',
      };
    }
    normalized = `+91 ${coreTen.slice(0, 5)} ${coreTen.slice(5)}`;
  } else if (compact.startsWith('91') && compact.length === 12) {
    coreTen = compact.slice(2);
    if (!/^[6-9]\d{9}$/.test(coreTen)) {
      return {
        valid: false,
        normalized: '',
        error: 'Please enter a valid 10-digit Indian mobile number starting with 6–9.',
      };
    }
    normalized = `+91 ${coreTen.slice(0, 5)} ${coreTen.slice(5)}`;
  } else if (compact.startsWith('0') && compact.length === 11) {
    coreTen = compact.slice(1);
    if (!/^[6-9]\d{9}$/.test(coreTen)) {
      return {
        valid: false,
        normalized: '',
        error: 'Please enter a valid 10-digit mobile number starting with 6–9.',
      };
    }
    normalized = `+91 ${coreTen.slice(0, 5)} ${coreTen.slice(5)}`;
  } else if (compact.startsWith('+')) {
    const intlDigits = compact.slice(1);
    if (!/^[1-9]\d{9,13}$/.test(intlDigits)) {
      return {
        valid: false,
        normalized: '',
        error: 'Please enter a valid international phone number (10–14 digits).',
      };
    }
    coreTen = intlDigits.slice(-10);
    normalized = compact;
  } else {
    if (!/^[6-9]\d{9}$/.test(compact)) {
      return {
        valid: false,
        normalized: '',
        error: 'Please enter a valid 10-digit mobile number starting with 6–9.',
      };
    }
    coreTen = compact;
    normalized = `+91 ${coreTen.slice(0, 5)} ${coreTen.slice(5)}`;
  }

  if (isFakeDigitPattern(coreTen)) {
    return {
      valid: false,
      normalized: '',
      error: 'Please enter a real active phone number (fake or repeated numbers are not allowed).',
    };
  }

  return { valid: true, normalized };
}
