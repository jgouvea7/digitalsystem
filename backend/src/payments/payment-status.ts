export const PaymentStatus = {
  CREATING: 'CREATING',
  UNKNOWN: 'UNKNOWN',
  PROCESSING: 'PROCESSING',
  SUCCESS: 'SUCCESS',
  REFUSED: 'REFUSED',
  EXPIRED: 'EXPIRED',
  CANCEL: 'CANCEL',
  REFUNDED: 'REFUNDED',
} as const

export type PaymentStatusValue = typeof PaymentStatus[keyof typeof PaymentStatus]

export const PAGSMILE_STATUSES: string[] = [
  PaymentStatus.PROCESSING,
  PaymentStatus.SUCCESS,
  PaymentStatus.REFUSED,
  PaymentStatus.EXPIRED,
  PaymentStatus.CANCEL,
  PaymentStatus.REFUNDED,
]

export const ACTIVE_PAYMENT_STATUSES: string[] = [
  PaymentStatus.CREATING,
  PaymentStatus.UNKNOWN,
  PaymentStatus.PROCESSING,
]

export const BLOCKING_PAYMENT_STATUSES: string[] = [
  PaymentStatus.CREATING,
  PaymentStatus.UNKNOWN,
  PaymentStatus.PROCESSING,
  PaymentStatus.SUCCESS,
  PaymentStatus.REFUNDED,
]

export const FAILED_PAYMENT_STATUSES: string[] = [
  PaymentStatus.REFUSED,
  PaymentStatus.EXPIRED,
  PaymentStatus.CANCEL,
]

const transitions: Record<string, string[]> = {
  [PaymentStatus.CREATING]: [
    PaymentStatus.PROCESSING,
    PaymentStatus.SUCCESS,
    PaymentStatus.REFUSED,
    PaymentStatus.EXPIRED,
    PaymentStatus.CANCEL,
  ],
  [PaymentStatus.UNKNOWN]: [
    PaymentStatus.PROCESSING,
    PaymentStatus.SUCCESS,
    PaymentStatus.REFUSED,
    PaymentStatus.EXPIRED,
    PaymentStatus.CANCEL,
  ],
  [PaymentStatus.PROCESSING]: [
    PaymentStatus.SUCCESS,
    PaymentStatus.REFUSED,
    PaymentStatus.EXPIRED,
    PaymentStatus.CANCEL,
  ],
  [PaymentStatus.SUCCESS]: [
    PaymentStatus.REFUNDED,
  ],
  [PaymentStatus.REFUSED]: [
    PaymentStatus.SUCCESS,
  ],
  [PaymentStatus.EXPIRED]: [
    PaymentStatus.SUCCESS,
  ],
  [PaymentStatus.CANCEL]: [
    PaymentStatus.SUCCESS,
  ],
  [PaymentStatus.REFUNDED]: [],
}

export function canTransition(current: string, next: string) {
  if(current === next) {
    return false
  }

  if(!PAGSMILE_STATUSES.includes(next)) {
    return false
  }

  return transitions[current]?.includes(next) ?? false
}
