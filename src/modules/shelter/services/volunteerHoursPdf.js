/**
 * Declaração de horas em PDF, uma por abrigo, para a equipe assinar. É gerada
 * no navegador do voluntário com os registros dele: nada é gravado nem enviado.
 */
import { plural } from '@/core/utils/plural';

const number = (value) => value.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const day = (iso) => new Date(iso).toLocaleDateString('pt-BR');
const time = (iso) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

/** Participações concluídas de cada abrigo, da mais antiga para a mais nova. */
export function hoursByShelter(participations) {
  const byShelter = new Map();
  participations
    .filter((p) => p.check_in && p.check_out && p.hours_logged > 0)
    .sort((a, b) => a.check_in.localeCompare(b.check_in))
    .forEach((p) => {
      const entry = byShelter.get(p.shelter_club_id) || { clubId: p.shelter_club_id, hours: 0, visits: [] };
      entry.hours += p.hours_logged;
      entry.visits.push(p);
      byShelter.set(p.shelter_club_id, entry);
    });
  return [...byShelter.values()];
}

export function declarationText({ name, clubName, hours, visits }) {
  return `Declaramos que ${name} ajudou ${clubName} como pessoa voluntária em ${plural(visits.length, 'ocasião', 'ocasiões')}, `
    + `entre ${day(visits[0].check_in)} e ${day(visits.at(-1).check_in)}, somando ${number(hours)} ${hours < 2 ? 'hora' : 'horas'}, `
    + 'conforme as chegadas e saídas registradas na Viralata e listadas abaixo.';
}

export async function downloadVolunteerHours({ name, participations, shelterNames }) {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  hoursByShelter(participations).forEach((shelter, index) => {
    const clubName = shelterNames.get(shelter.clubId) || 'o abrigo';
    if (index > 0) pdf.addPage();
    pdf.setFont('helvetica', 'bold').setFontSize(18).text('Declaração de horas de voluntariado', 105, 30, { align: 'center' });
    pdf.setFont('helvetica', 'normal').setFontSize(12);
    const text = pdf.splitTextToSize(declarationText({ name, clubName, ...shelter }), 170);
    pdf.text(text, 20, 46, { lineHeightFactor: 1.5 });
    let y = 46 + text.length * 6.5 + 8;
    pdf.setFontSize(10);
    shelter.visits.forEach((v) => {
      if (y > 270) { pdf.addPage(); y = 25; }
      pdf.text(`${day(v.check_in)}   ${time(v.check_in)} às ${time(v.check_out)}`, 20, y);
      pdf.text(pdf.splitTextToSize(v.event_label || 'Ajuda no abrigo', 85)[0], 75, y);
      pdf.text(`${number(v.hours_logged)} h`, 190, y, { align: 'right' });
      y += 6;
    });
    if (y > 235) { pdf.addPage(); y = 25; }
    pdf.setLineWidth(0.3).line(55, y + 28, 155, y + 28);
    pdf.text(`Assinatura e nome de quem responde por ${clubName}`, 105, y + 34, { align: 'center', maxWidth: 160 });
    pdf.text(`Emitida em ${day(new Date().toISOString())}. Só vale com a assinatura do abrigo.`, 105, y + 48, { align: 'center' });
  });
  pdf.save('declaracao-de-horas.pdf');
}
