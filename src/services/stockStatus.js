// AI-IMPLEMENTED
// Regra única para classificar a situação do estoque de um material:
//   OUT  -> saldo zerado
//   LOW  -> saldo maior que zero, porém menor ou igual ao mínimo configurado
//   OK   -> saldo acima do mínimo
// Qualquer tela, filtro ou indicador deve reutilizar esta função (evita regras divergentes).
function getStockStatus(currentQuantity, minimumQuantity) {
  if (currentQuantity <= 0) return "OUT";
  if (currentQuantity <= minimumQuantity) return "LOW";
  return "OK";
}

module.exports = { getStockStatus };
