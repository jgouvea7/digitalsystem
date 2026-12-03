import {
  canTransition,
  FAILED_PAYMENT_STATUSES,
  PAGSMILE_STATUSES,
  PaymentStatus,
} from './payment-status';

describe('payment-status', () => {
  it('não permite transição para o mesmo status', () => {
    expect(
      canTransition(PaymentStatus.PROCESSING, PaymentStatus.PROCESSING),
    ).toBe(false);
    expect(canTransition(PaymentStatus.SUCCESS, PaymentStatus.SUCCESS)).toBe(
      false,
    );
  });

  it('não permite status desconhecido ou interno do PagSmile', () => {
    expect(canTransition(PaymentStatus.CREATING, PaymentStatus.CREATING)).toBe(
      false,
    );
    expect(canTransition(PaymentStatus.CREATING, 'INVALID')).toBe(false);
  });

  it('permite transições a partir de CREATING e UNKNOWN', () => {
    expect(
      canTransition(PaymentStatus.CREATING, PaymentStatus.PROCESSING),
    ).toBe(true);
    expect(canTransition(PaymentStatus.CREATING, PaymentStatus.SUCCESS)).toBe(
      true,
    );
    expect(canTransition(PaymentStatus.UNKNOWN, PaymentStatus.PROCESSING)).toBe(
      true,
    );
    expect(canTransition(PaymentStatus.UNKNOWN, PaymentStatus.EXPIRED)).toBe(
      true,
    );
  });

  it('permite PROCESSING para estados finais do gateway', () => {
    expect(canTransition(PaymentStatus.PROCESSING, PaymentStatus.SUCCESS)).toBe(
      true,
    );
    expect(canTransition(PaymentStatus.PROCESSING, PaymentStatus.REFUSED)).toBe(
      true,
    );
    expect(canTransition(PaymentStatus.PROCESSING, PaymentStatus.EXPIRED)).toBe(
      true,
    );
    expect(canTransition(PaymentStatus.PROCESSING, PaymentStatus.CANCEL)).toBe(
      true,
    );
  });

  it('não permite sair de PROCESSING para REFUNDED', () => {
    expect(
      canTransition(PaymentStatus.PROCESSING, PaymentStatus.REFUNDED),
    ).toBe(false);
  });

  it('permite reembolso apenas depois de SUCCESS', () => {
    expect(canTransition(PaymentStatus.SUCCESS, PaymentStatus.REFUNDED)).toBe(
      true,
    );
    expect(canTransition(PaymentStatus.SUCCESS, PaymentStatus.PROCESSING)).toBe(
      false,
    );
  });

  it('permite pagamento tardio depois de REFUSED, EXPIRED ou CANCEL', () => {
    expect(canTransition(PaymentStatus.REFUSED, PaymentStatus.SUCCESS)).toBe(
      true,
    );
    expect(canTransition(PaymentStatus.EXPIRED, PaymentStatus.SUCCESS)).toBe(
      true,
    );
    expect(canTransition(PaymentStatus.CANCEL, PaymentStatus.SUCCESS)).toBe(
      true,
    );
  });

  it('não permite transições depois de REFUNDED', () => {
    expect(canTransition(PaymentStatus.REFUNDED, PaymentStatus.SUCCESS)).toBe(
      false,
    );
    expect(
      canTransition(PaymentStatus.REFUNDED, PaymentStatus.PROCESSING),
    ).toBe(false);
  });

  it('mantém as listas de status esperadas', () => {
    expect(PAGSMILE_STATUSES).toEqual([
      PaymentStatus.PROCESSING,
      PaymentStatus.SUCCESS,
      PaymentStatus.REFUSED,
      PaymentStatus.EXPIRED,
      PaymentStatus.CANCEL,
      PaymentStatus.REFUNDED,
    ]);
    expect(FAILED_PAYMENT_STATUSES).toEqual([
      PaymentStatus.REFUSED,
      PaymentStatus.EXPIRED,
      PaymentStatus.CANCEL,
    ]);
  });
});
