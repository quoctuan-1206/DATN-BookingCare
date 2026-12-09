export function hasPaidClinicFee(appointment) {
  return (appointment?.invoices || []).some(
    (invoice) =>
      invoice.invoice_type === "CLINIC_FEE" && invoice.payment_status === "PAID",
  );
}
