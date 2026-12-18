/** A demonstração permite explorar as telas, mas não aciona serviços reais. */
export const MODO_DEMONSTRACAO = true;

export const MENSAGEM_DEMONSTRACAO =
  "Os serviços de apoio foram oferecidos durante a SBPC, de 26/07 a 01/08/2026, e não estão mais disponíveis. Este site permanece acessível apenas para demonstração. Você pode navegar pelas telas e conhecer os formulários, mas não enviar solicitações ou acionar equipes.";

export function envioPublicoPermitido(demonstracao: boolean = MODO_DEMONSTRACAO): boolean {
  return !demonstracao;
}