// Locais de utilização padronizados. Única fonte de verdade para rótulos e validação.
const LOCATION_LABELS = {
  PATRIMONIAL: "Patrimonial",
  PCM: "PCM",
  OUTROS: "Outros",
};

const LOCATIONS = Object.keys(LOCATION_LABELS);

// "Outros" mostra o texto informado; os demais, o rótulo padronizado.
function locationLabel(location, locationOther) {
  if (location === "OUTROS") return locationOther ? `Outros: ${locationOther}` : "Outros";
  return LOCATION_LABELS[location] ?? location;
}

module.exports = { LOCATIONS, LOCATION_LABELS, locationLabel };
