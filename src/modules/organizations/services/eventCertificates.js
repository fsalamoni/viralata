/**
 * Certificados de participação em PDF, uma página por pessoa. São gerados no
 * navegador de quem cuida do evento: nada é gravado nem enviado.
 */
export function certificateText({ clubName, title, name, date, location }) {
  const day = new Date(date).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
  return `${clubName} certifica que ${name} participou de "${title}", em ${day}${location ? `, em ${location}` : ''}.`;
}

export async function downloadEventCertificates({ names, ...event }) {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  names.forEach((name, index) => {
    if (index > 0) pdf.addPage();
    pdf.setDrawColor(194, 85, 38).setLineWidth(1).rect(12, 12, 273, 186);
    pdf.setFont('helvetica', 'bold').setFontSize(28).text('Certificado de participação', 148.5, 55, { align: 'center' });
    pdf.setFont('helvetica', 'normal').setFontSize(16)
      .text(pdf.splitTextToSize(certificateText({ ...event, name }), 220), 148.5, 85, { align: 'center', lineHeightFactor: 1.6 });
    pdf.setLineWidth(0.3).line(98, 160, 199, 160);
    pdf.setFontSize(12).text(event.clubName, 148.5, 168, { align: 'center' });
  });
  pdf.save('certificados.pdf');
}
