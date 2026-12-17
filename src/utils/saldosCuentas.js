// Funciones centrales para consultar y actualizar los saldos.
// Los pesos (ARS) y los dólares (USD) se mantienen separados.

export function saldoARS(cuenta = {}) {
  if (cuenta.saldoARS !== undefined && cuenta.saldoARS !== null) {
    return Number(cuenta.saldoARS) || 0
  }

  // Compatibilidad con cuentas del modelo anterior.
  return cuenta.moneda === 'ARS' ? Number(cuenta.saldo || 0) : 0
}

export function saldoUSD(cuenta = {}) {
  if (cuenta.saldoUSD !== undefined && cuenta.saldoUSD !== null) {
    return Number(cuenta.saldoUSD) || 0
  }

  // Compatibilidad con cuentas del modelo anterior.
  return cuenta.moneda === 'USD' ? Number(cuenta.saldo || 0) : 0
}

export function actualizarSaldoARS(cuenta, variacion) {
  return {
    ...cuenta,
    saldoARS: saldoARS(cuenta) + Number(variacion || 0),
  }
}

export function actualizarSaldoUSD(cuenta, variacion) {
  return {
    ...cuenta,
    saldoUSD: saldoUSD(cuenta) + Number(variacion || 0),
  }
}

export function normalizarCuenta(cuenta = {}) {
  return {
    ...cuenta,
    saldoARS: saldoARS(cuenta),
    saldoUSD: saldoUSD(cuenta),
  }
}