const sanitizePdfText = (value) =>
  String(value ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');

/**
 * Generates a valid single-page PDF 1.4 buffer with zero external dependencies.
 * Suitable for structured payslips, invoices, and summary receipts.
 */
export const buildSimplePdfBuffer = ({ title, subtitle = '', lines = [] }) => {
  const ops = [];
  ops.push('BT');
  ops.push('/F2 18 Tf');
  ops.push('50 755 Td');
  ops.push(`(${sanitizePdfText(title)}) Tj`);
  ops.push('ET');

  if (subtitle) {
    ops.push('BT');
    ops.push('/F1 10 Tf');
    ops.push('50 735 Td');
    ops.push(`(${sanitizePdfText(subtitle)}) Tj`);
    ops.push('ET');
  }

  ops.push('0.8 w 50 722 m 562 722 l S');

  let y = 700;
  for (const row of lines) {
    if (y < 50) break;
    if (row === '---') {
      ops.push(`0.5 w 50 ${y + 4} m 562 ${y + 4} l S`);
      y -= 14;
      continue;
    }
    const isBold = typeof row === 'object' && row?.bold;
    const text = typeof row === 'object' ? row?.text : row;
    ops.push('BT');
    ops.push(`${isBold ? '/F2' : '/F1'} 10.5 Tf`);
    ops.push(`50 ${y} Td`);
    ops.push(`(${sanitizePdfText(text)}) Tj`);
    ops.push('ET');
    y -= 16;
  }

  const streamContent = ops.join('\n');
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    `6 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
};

export const buildPayslipPdf = (payslip) => {
  const emp = payslip.employeeId || {};
  const fullName = `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || 'Employee';
  const period = `${String(payslip.month).padStart(2, '0')}/${payslip.year}`;
  const cur = payslip.currency || 'USD';

  return buildSimplePdfBuffer({
    title: 'PeopleHub - Official Monthly Payslip',
    subtitle: `Pay Period: ${period} | Status: ${String(payslip.status || '').toUpperCase()}`,
    lines: [
      { text: `Employee: ${fullName} (${emp.employeeCode || 'N/A'})`, bold: true },
      `Designation: ${emp.designation || 'N/A'} | Department: ${emp.departmentId?.name || 'N/A'}`,
      `Attendance: ${payslip.presentDays} present / ${payslip.workingDays} working days | Pro-Rata: ${Math.round((payslip.prorationFactor ?? 1) * 100)}%`,
      '---',
      { text: 'EARNINGS', bold: true },
      `Base Salary:           ${cur} ${Number(payslip.baseSalary || 0).toFixed(2)}`,
      `HRA:                   ${cur} ${Number(payslip.hra || 0).toFixed(2)}`,
      `Allowances:            ${cur} ${Number(payslip.allowances || 0).toFixed(2)}`,
      `Overtime (${payslip.overtimeMinutes || 0}m):       ${cur} ${Number(payslip.overtimePay || 0).toFixed(2)}`,
      `Bonus:                 ${cur} ${Number(payslip.bonus || 0).toFixed(2)}`,
      { text: `Gross Pay:             ${cur} ${Number(payslip.grossPay || 0).toFixed(2)}`, bold: true },
      '---',
      { text: `DEDUCTIONS (Tax Mode: ${payslip.taxMode || 'flat'})`, bold: true },
      `PF Deduction:          ${cur} ${Number(payslip.pfDeduction || 0).toFixed(2)}`,
      `Tax Deduction:         ${cur} ${Number(payslip.taxDeduction || 0).toFixed(2)}`,
      `Unpaid Leave Ded.:     ${cur} ${Number(payslip.unpaidLeaveDeduction || 0).toFixed(2)}`,
      `Other Deductions:      ${cur} ${Number(payslip.otherDeductions || 0).toFixed(2)}`,
      '---',
      { text: `NET PAYABLE:           ${cur} ${Number(payslip.netPay || 0).toFixed(2)}`, bold: true },
      payslip.notes ? `Notes: ${payslip.notes}` : '',
    ].filter(Boolean),
  });
};

export const buildInvoicePdf = (invoice) => {
  const cur = invoice.currency || 'USD';
  const issue = invoice.issueDate ? new Date(invoice.issueDate).toISOString().slice(0, 10) : '';
  const due = invoice.dueDate ? new Date(invoice.dueDate).toISOString().slice(0, 10) : '';

  const itemLines = (invoice.items || []).map(
    (it, idx) =>
      `${idx + 1}. ${it.description} (Qty: ${it.quantity} x ${cur} ${Number(it.unitPrice).toFixed(2)}) = ${cur} ${(
        Number(it.quantity) * Number(it.unitPrice)
      ).toFixed(2)}`
  );

  return buildSimplePdfBuffer({
    title: `PeopleHub Invoice ${invoice.invoiceNumber}`,
    subtitle: `Status: ${String(invoice.status || '').toUpperCase()} | Issued: ${issue} | Due: ${due}`,
    lines: [
      { text: `Bill To: ${invoice.clientName}`, bold: true },
      `Client Email: ${invoice.clientEmail || 'N/A'}`,
      '---',
      { text: 'LINE ITEMS', bold: true },
      ...itemLines,
      '---',
      `Subtotal:              ${cur} ${Number(invoice.subtotal || 0).toFixed(2)}`,
      `Tax (${invoice.taxRate || 0}%):             ${cur} ${Number(invoice.taxAmount || 0).toFixed(2)}`,
      { text: `TOTAL AMOUNT:          ${cur} ${Number(invoice.totalAmount || 0).toFixed(2)}`, bold: true },
      invoice.notes ? `Notes: ${invoice.notes}` : '',
    ].filter(Boolean),
  });
};
