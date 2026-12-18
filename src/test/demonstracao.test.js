import { describe, it, expect } from 'vitest';
import { envioPublicoPermitido } from '../lib/demonstracao';

describe('Envios públicos na demonstração', () => {
  it('não permite solicitações reais no modo padrão de demonstração', () => {
    expect(envioPublicoPermitido()).toBe(false);
  });
  it('não permite solicitações quando a demonstração está ativa', () => {
    expect(envioPublicoPermitido(true)).toBe(false);
  });
  it('não altera a permissão quando a demonstração está desativada', () => {
    expect(envioPublicoPermitido(false)).toBe(true);
  });
});
