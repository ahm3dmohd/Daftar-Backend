function getCurrencyDigits(currency) {
    return new Intl.NumberFormat("en", { style: "currency", currency })
        .resolvedOptions().maximumFractionDigits;
}

function validCash(value, currency) {
    const amount = Number(value);
    const digits = getCurrencyDigits(currency);

    return value !== "" && value !== null && value !== undefined &&
        Number.isFinite(amount) && amount >= 0 &&
        Number(amount.toFixed(digits)) === amount;
}

module.exports = { getCurrencyDigits, validCash };
