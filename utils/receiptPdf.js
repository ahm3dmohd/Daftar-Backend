const PDFDocument = require("pdfkit");
const { getCurrencyDigits } = require("./money");

function buildReceipt(order, res) {
  // order.currency was saved at checkout, so old receipts keep their currency
  const digits = getCurrencyDigits(order.currency);
  const money = (n) => Number(n).toFixed(digits) + " " + order.currency;
  const line = "-".repeat(45);

  // 80mm thermal roll width
  const doc = new PDFDocument({ size: [226, 600], margin: 10 });
  doc.pipe(res);

  // header text was copied from the company when the order was paid
  doc.fontSize(12).text(order.receipt_header, { align: "center" });
  doc.moveDown();

  doc.fontSize(8);
  doc.text("Receipt: " + order.receipt_number);
  doc.text("Date: " + new Date(order.paid_at).toLocaleString("en-GB"));
  doc.text("Cashier: " + order.cashier_id.username);
  doc.text(line);

  order.order_items.forEach((item) => {
    doc.text(item.name + " (" + item.sku + ")");
    doc.text(item.quantity + " x " + money(item.price) + "   " + money(item.line_total), { align: "right" });
  });
  doc.text(line);

  // totals come from the saved order, never recalculated here
  doc.text("Subtotal: " + money(order.subtotal), { align: "right" });
  doc.text("VAT: " + money(order.tax_total), { align: "right" });
  doc.fontSize(10).text("TOTAL: " + money(order.total_amount), { align: "right" });
  doc.fontSize(8).text("Paid by: " + order.payment_method.replace("_", " "), { align: "right" });

  if (order.payment_method === "cash") {
    doc.text("Cash: " + money(order.amount_tendered), { align: "right" });
    doc.text("Change: " + money(order.change_due), { align: "right" });
  }

  doc.moveDown();
  if (order.receipt_footer) doc.text(order.receipt_footer, { align: "center" });

  doc.end();
}

module.exports = buildReceipt;
