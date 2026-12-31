// Everything a student sends to Canada in a year, and what the exchange markup takes.
export function yearMap({ tuition, gic, rent, living, months }, markup, alternativeMarkup) {
  const lines = [
    { label: 'Tuition', cad: tuition },
    { label: 'Proof of funds / GIC', cad: gic },
    { label: 'Rent', cad: rent * months },
    { label: 'Monthly money', cad: living * months },
  ];
  const totalCad = lines.reduce((sum, line) => sum + line.cad, 0);
  const lost = totalCad * markup;
  const lostWithAlternative = alternativeMarkup === null ? null : totalCad * alternativeMarkup;
  return { lines, totalCad, lost, lostWithAlternative, saving: lostWithAlternative === null ? null : lost - lostWithAlternative };
}
