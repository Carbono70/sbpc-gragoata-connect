/** Publication copies do not carry operational accounts or fixed passwords. */
export function blockPublicationAccountSeeding(): never {
  throw new Error(
    "Bulk account provisioning is disabled in this source recovery. Provision accounts separately in an independent environment.",
  );
}
