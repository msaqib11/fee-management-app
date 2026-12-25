import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { format, parseISO } from 'date-fns'
import { calculateDues, formatCurrency } from './feeCalculations'

export function generateStudentPdf(student) {
  const dues = calculateDues(student.admission_date, Number(student.monthly_fee), student.payments || [])
  const doc = new jsPDF()

  doc.setFillColor(30, 41, 59)
  doc.rect(0, 0, 210, 32, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(18)
  doc.text('Student Fee Report', 14, 14)
  doc.setFontSize(10)
  doc.text(format(new Date(), 'dd MMM yyyy'), 196, 14, { align: 'right' })

  doc.setTextColor(30, 41, 59)
  autoTable(doc, {
    startY: 40,
    theme: 'plain',
    head: [['Name', 'DOA', 'Monthly Fee']],
    body: [[
      student.name,
      format(parseISO(student.admission_date), 'dd MMM yyyy'),
      formatCurrency(Number(student.monthly_fee)),
    ]],
    styles: { fontSize: 10, cellPadding: 4, lineWidth: 0.2, lineColor: [226, 232, 240] },
    headStyles: { fillColor: [79, 70, 229], textColor: [255, 255, 255], fontStyle: 'bold' },
  })

  const monthStartY = doc.lastAutoTable.finalY + 12
  doc.setFontSize(12)
  doc.setTextColor(30, 41, 59)
  doc.text('Monthly Fee Status', 14, monthStartY)

  autoTable(doc, {
    startY: monthStartY + 4,
    theme: 'striped',
    head: [['Month', 'Monthly Fee', 'Paid', 'Balance', 'Status', 'Payment Date']],
    body: dues.months
      .filter((month) => !month.isBeforeAdmission)
      .map((month) => {
        const monthBalance = Math.max(month.fee - month.amountPaid, 0)
        const status = month.status === 'green'
          ? 'Paid'
          : month.amountPaid > 0
            ? 'Partial'
            : 'Unpaid'

        return [
          month.label,
          formatCurrency(month.fee),
          formatCurrency(month.amountPaid),
          formatCurrency(monthBalance),
          status,
          month.paymentDate ? format(parseISO(month.paymentDate), 'dd MMM yyyy') : '-',
        ]
      }),
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [79, 70, 229] },
    didParseCell: (data) => {
      if (data.section === 'body' && data.row.raw?.[4] === 'Unpaid') {
        data.cell.styles.fillColor = [254, 226, 226]
        data.cell.styles.textColor = [153, 27, 27]
        data.cell.styles.lineColor = [248, 113, 113]
      }
    },
  })

  const safeName = student.name
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'Student'

  doc.save(`${safeName}-fee-report.pdf`)
}
