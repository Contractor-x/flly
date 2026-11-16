import type {
  AnyRecord,
  DataProvenance,
  VerificationStatus
} from './types.js';

/**
 * Provenance helpers.
 *
 * Manufacturer-published and independently-verified are distinct states.
 * An estimate can never be promoted by presentation.
 */

export const VERIFICATION_RANK: Record<VerificationStatus, number> = {
  'manufacturer-published': 0,
  'independently-verified': 1,
  'secondary-source': 2,
  experimental: 3,
  estimated: 4,
  unverified: 5
};

export function strongestVerification(
  statuses: readonly VerificationStatus[]
): VerificationStatus {
  if (statuses.length === 0) {
    return 'unverified';
  }
  return [...statuses].sort(
    (left, right) => VERIFICATION_RANK[left] - VERIFICATION_RANK[right]
  )[0] as VerificationStatus;
}

export function provenanceSources(provenance: readonly DataProvenance[]) {
  return provenance.map((entry) => ({
    sourceId: entry.sourceId,
    sourceTitle: entry.sourceTitle,
    ...(entry.organization ? { organization: entry.organization } : {}),
    ...(entry.url ? { url: entry.url } : {})
  }));
}

export function recordProvenance(record: AnyRecord): DataProvenance[] {
  return record.provenance;
}

export function isVerifiedStatus(status: VerificationStatus): boolean {
  return status === 'manufacturer-published' || status === 'independently-verified';
}

export const VERIFICATION_DISCLAIMER =
  'Verification status describes the source record only. It does not establish that a design is airworthy, safe, or suitable for operation.';
