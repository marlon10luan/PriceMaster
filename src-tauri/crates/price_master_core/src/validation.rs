use rust_decimal::prelude::*;
use serde::{Deserialize, Serialize};
use thiserror::Error;

/// Erros de validação e consistência matemática do motor PriceMaster.
#[derive(Debug, Clone, PartialEq, Eq, Error, Serialize, Deserialize)]
pub enum ValidationError {
    #[error("O campo '{field}' não pode ser negativo (valor informado: {value}).")]
    NegativeValue { field: String, value: String },

    #[error("O campo '{field}' deve ser maior que zero (valor informado: {value}).")]
    MustBePositive { field: String, value: String },

    #[error("Percentual inválido para '{field}': {value}%. Deve estar entre 0% e 100%.")]
    InvalidPercentage { field: String, value: String },

    #[error("Divisão por zero evitada em '{context}'.")]
    DivisionByZero { context: String },

    #[error(
        "Markup divisor inválido ({divisor}): a soma dos percentuais incidentes sobre a venda ({total_percent}%) atingiu ou ultrapassou 100%, impossibilitando atingir a margem desejada."
    )]
    InvalidMarkupDivisor {
        divisor: String,
        total_percent: String,
    },

    #[error("Custo efetivo de aquisição negativo ({value}) após deduções/créditos.")]
    NegativeEffectiveCost { value: String },

    #[error("Dados obrigatórios ausentes para '{mode}': {detail}")]
    MissingRequiredInput { mode: String, detail: String },
}

/// Arredondamento comercial padrão (MidpointAwayFromZero) para uma quantidade arbitrária de casas decimais.
pub fn round_scale(value: Decimal, scale: u32) -> Decimal {
    value.round_dp_with_strategy(scale, RoundingStrategy::MidpointAwayFromZero)
}

/// Arredonda valor monetário para 2 casas decimais (centavos).
pub fn round_currency(value: Decimal) -> Decimal {
    round_scale(value, 2)
}

/// Arredonda percentual/índice para 4 casas decimais para preservar precisão em auditoria.
pub fn round_percent(value: Decimal) -> Decimal {
    round_scale(value, 4)
}

pub fn validate_non_negative(field: &str, value: Decimal) -> Result<(), ValidationError> {
    if value < Decimal::ZERO {
        return Err(ValidationError::NegativeValue {
            field: field.to_string(),
            value: value.to_string(),
        });
    }
    Ok(())
}

pub fn validate_positive(field: &str, value: Decimal) -> Result<(), ValidationError> {
    if value <= Decimal::ZERO {
        return Err(ValidationError::MustBePositive {
            field: field.to_string(),
            value: value.to_string(),
        });
    }
    Ok(())
}

pub fn validate_percent_0_to_100(field: &str, value: Decimal) -> Result<(), ValidationError> {
    if value < Decimal::ZERO || value > Decimal::from(100) {
        return Err(ValidationError::InvalidPercentage {
            field: field.to_string(),
            value: value.to_string(),
        });
    }
    Ok(())
}
