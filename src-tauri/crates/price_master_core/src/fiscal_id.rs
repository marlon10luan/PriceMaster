use serde::{Deserialize, Serialize};

use crate::tax_engine::{
    resolve_tax_plan, ResolvedTaxPlan, TaxProfileConfig, TaxRegime,
};
use crate::validation::ValidationError;
use rust_decimal::prelude::*;

/// Níveis de confiabilidade da identificação fiscal (Seção 6.9).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum ConfidenceLevel {
    Confirmed,
    Suggested,
    NeedsValidation,
    InsufficientInfo,
    RuleNotFound,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum CustomerType {
    PessoaFisica,
    PessoaJuridica,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum OperationPurpose {
    ConsumidorFinal,
    Revenda,
}

/// Características da operação comercial (Seção 6.5).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OperationContext {
    pub origin_uf: String,
    pub destination_uf: String,
    pub customer_type: CustomerType,
    pub is_icms_taxpayer: bool,
    pub purpose: OperationPurpose,
    pub is_import: bool,
}

impl Default for OperationContext {
    fn default() -> Self {
        Self {
            origin_uf: "SP".to_string(),
            destination_uf: "SP".to_string(),
            customer_type: CustomerType::PessoaFisica,
            is_icms_taxpayer: false,
            purpose: OperationPurpose::ConsumidorFinal,
            is_import: false,
        }
    }
}

/// Regra fiscal estruturada armazenada na base local SQLite.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FiscalRuleEntry {
    pub id: Option<i64>,
    pub ncm: String,
    pub cest: String,
    pub description: String,
    pub keywords: String,
    pub sample_eans: String,
    pub origin_code: String,
    pub cst_icms: String,
    pub csosn: String,
    pub cst_pis_cofins: String,
    pub is_monophasic_pis_cofins: bool,
    pub has_icms_st_regime: bool,
    pub ipi_applicable: bool,
    pub cclass_trib: String,
    pub legal_source: String,
    pub effective_from: String,
    pub notes: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProductLookupQuery {
    pub name: String,
    pub description: String,
    pub sku: String,
    pub ean: String,
    pub ncm: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FiscalCandidate {
    pub rule: FiscalRuleEntry,
    pub match_reason: String,
    pub score: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FiscalIdentificationResult {
    pub confidence: ConfidenceLevel,
    pub message: String,
    pub selected_rule: Option<FiscalRuleEntry>,
    pub candidates: Vec<FiscalCandidate>,
    pub suggested_cfop: String,
    pub difal_applicable: bool,
    pub pending_info: Vec<String>,
    pub resolved_tax_plan: Option<ResolvedTaxPlan>,
}

fn normalize_digits(s: &str) -> String {
    s.chars().filter(|c| c.is_ascii_digit()).collect()
}

fn normalize_text(s: &str) -> String {
    s.to_lowercase()
        .replace(['á', 'à', 'ã', 'â'], "a")
        .replace(['é', 'ê'], "e")
        .replace('í', "i")
        .replace(['ó', 'ô', 'õ'], "o")
        .replace(['ú', 'ü'], "u")
        .replace('ç', "c")
}

/// Determina o CFOP adequado conforme regra fiscal e contexto da operação.
pub fn determine_cfop(rule: &FiscalRuleEntry, op: &OperationContext) -> (String, bool) {
    let internal = op.origin_uf.trim().eq_ignore_ascii_case(op.destination_uf.trim());
    let difal = !internal && !op.is_icms_taxpayer && op.purpose == OperationPurpose::ConsumidorFinal;

    let cfop = if rule.has_icms_st_regime {
        if internal {
            "5405".to_string()
        } else if op.is_icms_taxpayer {
            "6403".to_string()
        } else {
            "6404".to_string()
        }
    } else if internal {
        "5102".to_string()
    } else if !op.is_icms_taxpayer && op.purpose == OperationPurpose::ConsumidorFinal {
        "6108".to_string()
    } else {
        "6102".to_string()
    };

    (cfop, difal)
}

/// Versão com string decimal para integração direta com comandos Tauri.
pub fn identify_fiscal_classification_str(
    query: &ProductLookupQuery,
    rules: &[FiscalRuleEntry],
    base_tax_profile: &TaxProfileConfig,
    op: &OperationContext,
    eligible_purchase: &str,
    user_confirmed_ncm: Option<&str>,
) -> Result<FiscalIdentificationResult, ValidationError> {
    let trimmed = eligible_purchase.trim().replace(',', ".");
    let val = if trimmed.is_empty() {
        Decimal::ZERO
    } else {
        Decimal::from_str(&trimmed).unwrap_or(Decimal::ZERO)
    };
    identify_fiscal_classification(query, rules, base_tax_profile, op, val, user_confirmed_ncm)
}

/// Identifica classificação fiscal na base local sem inventar alíquotas ou forçar NCM ambíguo.
pub fn identify_fiscal_classification(
    query: &ProductLookupQuery,
    rules: &[FiscalRuleEntry],
    base_tax_profile: &TaxProfileConfig,
    op: &OperationContext,
    eligible_purchase: Decimal,
    user_confirmed_ncm: Option<&str>,
) -> Result<FiscalIdentificationResult, ValidationError> {
    let ncm_digits = normalize_digits(&query.ncm);
    let ean_digits = normalize_digits(&query.ean);
    let text_combined = normalize_text(&format!("{} {}", query.name, query.description));
    let tokens: Vec<String> = text_combined
        .split(|c: char| !c.is_alphanumeric())
        .filter(|t| t.len() >= 3)
        .map(|s| s.to_string())
        .collect();

    let mut pending_info = Vec::new();
    if op.origin_uf.trim().is_empty() || op.destination_uf.trim().is_empty() {
        pending_info.push("Informe UF de origem e UF de destino da operação.".to_string());
    }

    // Se usuário confirmou explicitamente um NCM específico
    if let Some(conf_ncm) = user_confirmed_ncm {
        let conf_digits = normalize_digits(conf_ncm);
        if let Some(rule) = rules.iter().find(|r| normalize_digits(&r.ncm) == conf_digits) {
            return build_result(
                ConfidenceLevel::Confirmed,
                "Classificação fiscal confirmada pelo usuário.",
                Some(rule.clone()),
                vec![FiscalCandidate {
                    rule: rule.clone(),
                    match_reason: "NCM confirmado".to_string(),
                    score: 100,
                }],
                base_tax_profile,
                op,
                eligible_purchase,
                pending_info,
            );
        }
    }

    // 1. Verificação de informação insuficiente
    if ncm_digits.is_empty() && ean_digits.is_empty() && tokens.is_empty() {
        return Ok(FiscalIdentificationResult {
            confidence: ConfidenceLevel::InsufficientInfo,
            message: "Informe ao menos o nome/descrição detalhada, código de barras EAN ou NCM para identificar o produto.".to_string(),
            selected_rule: None,
            candidates: vec![],
            suggested_cfop: String::new(),
            difal_applicable: false,
            pending_info,
            resolved_tax_plan: None,
        });
    }

    // 2. Busca exata por EAN/GTIN
    if !ean_digits.is_empty() {
        let ean_matches: Vec<FiscalCandidate> = rules
            .iter()
            .filter(|r| {
                r.sample_eans
                    .split([',', ';', ' '])
                    .map(normalize_digits)
                    .any(|e| !e.is_empty() && e == ean_digits)
            })
            .map(|r| FiscalCandidate {
                rule: r.clone(),
                match_reason: format!("Correspondência exata por EAN/GTIN ({})", ean_digits),
                score: 100,
            })
            .collect();

        if ean_matches.len() == 1 {
            let rule = ean_matches[0].rule.clone();
            return build_result(
                ConfidenceLevel::Confirmed,
                "Produto identificado pelo código de barras EAN/GTIN na base local.",
                Some(rule),
                ean_matches,
                base_tax_profile,
                op,
                eligible_purchase,
                pending_info,
            );
        }
    }

    // 3. Busca por NCM (exato ou prefixo)
    if !ncm_digits.is_empty() {
        let exact_ncm: Vec<FiscalCandidate> = rules
            .iter()
            .filter(|r| normalize_digits(&r.ncm) == ncm_digits)
            .map(|r| FiscalCandidate {
                rule: r.clone(),
                match_reason: format!("NCM exato ({})", r.ncm),
                score: 95,
            })
            .collect();

        if exact_ncm.len() == 1 {
            let rule = exact_ncm[0].rule.clone();
            return build_result(
                ConfidenceLevel::Suggested,
                "Regra localizada pelo NCM informado. Confira os dados antes de aplicar.",
                Some(rule),
                exact_ncm,
                base_tax_profile,
                op,
                eligible_purchase,
                pending_info,
            );
        } else if exact_ncm.len() > 1 {
            return Ok(FiscalIdentificationResult {
                confidence: ConfidenceLevel::NeedsValidation,
                message: "Mais de uma regra encontrada para o NCM informado. Selecione a opção correta.".to_string(),
                selected_rule: None,
                candidates: exact_ncm,
                suggested_cfop: String::new(),
                difal_applicable: false,
                pending_info,
                resolved_tax_plan: None,
            });
        }
    }

    // 4. Busca textual por nome e descrição nas palavras-chave e descrição da base
    let mut scored: Vec<FiscalCandidate> = Vec::new();
    for rule in rules {
        let haystack = normalize_text(&format!("{} {}", rule.description, rule.keywords));
        let mut hits = 0u32;
        for tok in &tokens {
            if haystack.contains(tok.as_str()) {
                hits += 1;
            }
        }
        if hits > 0 {
            let score = (hits * 30).min(90);
            scored.push(FiscalCandidate {
                rule: rule.clone(),
                match_reason: format!("Correspondência por nome/descrição ({} termo(s))", hits),
                score,
            });
        }
    }

    scored.sort_by(|a, b| b.score.cmp(&a.score));

    if scored.is_empty() {
        return Ok(FiscalIdentificationResult {
            confidence: ConfidenceLevel::RuleNotFound,
            message: "Nenhuma regra fiscal correspondente foi encontrada na base local. Você pode informar o NCM ou preencher os tributos manualmente.".to_string(),
            selected_rule: None,
            candidates: vec![],
            suggested_cfop: String::new(),
            difal_applicable: false,
            pending_info,
            resolved_tax_plan: None,
        });
    }

    // Se houver empate no topo ou múltiplos candidatos relevantes => ambiguidade!
    let top_score = scored[0].score;
    let top_candidates: Vec<FiscalCandidate> = scored
        .iter()
        .filter(|c| c.score + 15 >= top_score)
        .take(5)
        .cloned()
        .collect();

    if top_candidates.len() > 1 {
        return Ok(FiscalIdentificationResult {
            confidence: ConfidenceLevel::NeedsValidation,
            message: format!(
                "Classificação ambígua: {} possíveis enquadramentos fiscais encontrados. Confirme qual corresponde ao produto.",
                top_candidates.len()
            ),
            selected_rule: None,
            candidates: top_candidates,
            suggested_cfop: String::new(),
            difal_applicable: false,
            pending_info,
            resolved_tax_plan: None,
        });
    }

    // Candidato único encontrado por texto => Sugerido (nunca Confirmed sem revisão!)
    let rule = top_candidates[0].rule.clone();
    build_result(
        ConfidenceLevel::Suggested,
        "Classificação sugerida com base no nome/descrição. Valide antes de aplicar na calculadora.",
        Some(rule),
        top_candidates,
        base_tax_profile,
        op,
        eligible_purchase,
        pending_info,
    )
}

fn build_result(
    confidence: ConfidenceLevel,
    message: &str,
    selected_rule: Option<FiscalRuleEntry>,
    candidates: Vec<FiscalCandidate>,
    base_tax_profile: &TaxProfileConfig,
    op: &OperationContext,
    eligible_purchase: Decimal,
    mut pending_info: Vec<String>,
) -> Result<FiscalIdentificationResult, ValidationError> {
    let Some(rule) = selected_rule else {
        return Ok(FiscalIdentificationResult {
            confidence,
            message: message.to_string(),
            selected_rule: None,
            candidates,
            suggested_cfop: String::new(),
            difal_applicable: false,
            pending_info,
            resolved_tax_plan: None,
        });
    };

    let (cfop, difal) = determine_cfop(&rule, op);

    // Adapta o perfil tributário ao produto identificado sem inventar alíquotas estaduais
    let mut effective_cfg = base_tax_profile.clone();
    if rule.is_monophasic_pis_cofins {
        effective_cfg.simples_monophasic_pis_cofins = true;
        effective_cfg.monophasic_pis_cofins_zero = true;
    }
    if rule.has_icms_st_regime {
        effective_cfg.simples_icms_st_segregation = true;
    }

    if effective_cfg.regime != TaxRegime::SimplesNacional && effective_cfg.icms_rate_pct.is_none() {
        pending_info.push(
            "Alíquota de ICMS da UF/operação não informada na Gestão Tributária (não presumida automaticamente).".to_string(),
        );
    }
    if difal && effective_cfg.difal_rate_pct.is_none() {
        pending_info.push(
            "Operação interestadual para consumidor final não contribuinte: informe a alíquota de DIFAL aplicável se não for Simples Nacional dispensado.".to_string(),
        );
    }
    if rule.ipi_applicable && effective_cfg.ipi_rate_pct.is_none() {
        pending_info.push(
            "Produto sujeito a IPI (TIPI): informe a alíquota específica se for contribuinte industrial/equiparado.".to_string(),
        );
    }

    let plan = resolve_tax_plan(&effective_cfg, eligible_purchase)?;

    Ok(FiscalIdentificationResult {
        confidence,
        message: message.to_string(),
        selected_rule: Some(rule),
        candidates,
        suggested_cfop: cfop,
        difal_applicable: difal,
        pending_info,
        resolved_tax_plan: Some(plan),
    })
}

/// Base inicial oficial offline com classificações reais brasileiras para início imediato.
pub fn default_brazilian_fiscal_rules() -> Vec<FiscalRuleEntry> {
    vec![
        FiscalRuleEntry {
            id: None,
            ncm: "6109.10.00".into(),
            cest: "28.059.00".into(),
            description: "Camisetas de malha, de algodão".into(),
            keywords: "camiseta t-shirt camisa malha algodao vestuario roupa".into(),
            sample_eans: "7891000100101".into(),
            origin_code: "0".into(),
            cst_icms: "00".into(),
            csosn: "102".into(),
            cst_pis_cofins: "01".into(),
            is_monophasic_pis_cofins: false,
            has_icms_st_regime: false,
            ipi_applicable: false,
            cclass_trib: "000001".into(),
            legal_source: "TIPI / Tabela NCM Receita Federal".into(),
            effective_from: "2025-01-01".into(),
            notes: "Vestuário tributado normalmente (PIS/COFINS CST 01).".into(),
        },
        FiscalRuleEntry {
            id: None,
            ncm: "8708.99.90".into(),
            cest: "01.999.00".into(),
            description: "Outras partes e acessórios dos veículos automóveis (Autopeças)".into(),
            keywords: "autopeca peca automotiva filtro pastilha freio amortecedor carro".into(),
            sample_eans: "7891000200202".into(),
            origin_code: "0".into(),
            cst_icms: "60".into(),
            csosn: "500".into(),
            cst_pis_cofins: "04".into(),
            is_monophasic_pis_cofins: true,
            has_icms_st_regime: true,
            ipi_applicable: true,
            cclass_trib: "000001".into(),
            legal_source: "Lei 10.485/2002 (Monofásico) e Convênio ICMS 142/2018 (CEST)".into(),
            effective_from: "2025-01-01".into(),
            notes: "Tributação monofásica de PIS/COFINS na revenda (CST 04) e sujeito a ICMS-ST.".into(),
        },
        FiscalRuleEntry {
            id: None,
            ncm: "3303.00.10".into(),
            cest: "20.007.00".into(),
            description: "Perfumes (extratos)".into(),
            keywords: "perfume colonia fragrancia cosmetico perfumaria".into(),
            sample_eans: "7891000300303".into(),
            origin_code: "0".into(),
            cst_icms: "60".into(),
            csosn: "500".into(),
            cst_pis_cofins: "04".into(),
            is_monophasic_pis_cofins: true,
            has_icms_st_regime: true,
            ipi_applicable: true,
            cclass_trib: "000001".into(),
            legal_source: "Lei 10.147/2000 (Monofásico) e Convênio ICMS 142/2018".into(),
            effective_from: "2025-01-01".into(),
            notes: "Perfumaria/cosméticos com PIS/COFINS monofásico na revenda e ICMS-ST.".into(),
        },
        FiscalRuleEntry {
            id: None,
            ncm: "2202.10.00".into(),
            cest: "03.010.00".into(),
            description: "Águas, incluídas as águas minerais e as águas gaseificadas, adicionadas de açúcar (Refrigerantes)".into(),
            keywords: "refrigerante bebida fria agua gaseificada energetico".into(),
            sample_eans: "7891000400404".into(),
            origin_code: "0".into(),
            cst_icms: "60".into(),
            csosn: "500".into(),
            cst_pis_cofins: "04".into(),
            is_monophasic_pis_cofins: true,
            has_icms_st_regime: true,
            ipi_applicable: true,
            cclass_trib: "200001".into(),
            legal_source: "Lei 13.097/2015 (Bebidas Frias) e Convênio ICMS 142/2018".into(),
            effective_from: "2025-01-01".into(),
            notes: "Bebida fria sujeita a regime monofásico/ST; atenção ao Imposto Seletivo na Reforma.".into(),
        },
        FiscalRuleEntry {
            id: None,
            ncm: "3004.90.99".into(),
            cest: "13.001.00".into(),
            description: "Outros medicamentos constituídos por produtos misturados ou não misturados".into(),
            keywords: "medicamento remedio farmacia farmaco comprimido".into(),
            sample_eans: "7891000500505".into(),
            origin_code: "0".into(),
            cst_icms: "60".into(),
            csosn: "500".into(),
            cst_pis_cofins: "04".into(),
            is_monophasic_pis_cofins: true,
            has_icms_st_regime: true,
            ipi_applicable: false,
            cclass_trib: "200009".into(),
            legal_source: "Lei 10.147/2000 (Fármacos) e Convênio ICMS 142/2018".into(),
            effective_from: "2025-01-01".into(),
            notes: "Medicamento com PIS/COFINS monofásico na revenda.".into(),
        },
        FiscalRuleEntry {
            id: None,
            ncm: "8517.13.00".into(),
            cest: "21.053.00".into(),
            description: "Telefones inteligentes (Smartphones)".into(),
            keywords: "smartphone celular telefone iphone samsung eletronico".into(),
            sample_eans: "7891000600606".into(),
            origin_code: "0".into(),
            cst_icms: "60".into(),
            csosn: "500".into(),
            cst_pis_cofins: "01".into(),
            is_monophasic_pis_cofins: false,
            has_icms_st_regime: true,
            ipi_applicable: true,
            cclass_trib: "000001".into(),
            legal_source: "TIPI / Convênio ICMS 142/2018".into(),
            effective_from: "2025-01-01".into(),
            notes: "Eletrônico sujeito a ICMS-ST em diversos estados.".into(),
        },
        FiscalRuleEntry {
            id: None,
            ncm: "8471.30.12".into(),
            cest: "21.028.00".into(),
            description: "Máquinas automáticas para processamento de dados, portáteis (Notebooks)".into(),
            keywords: "notebook laptop computador informatica eletronico".into(),
            sample_eans: "7891000700707".into(),
            origin_code: "0".into(),
            cst_icms: "00".into(),
            csosn: "102".into(),
            cst_pis_cofins: "01".into(),
            is_monophasic_pis_cofins: false,
            has_icms_st_regime: false,
            ipi_applicable: true,
            cclass_trib: "000001".into(),
            legal_source: "TIPI / Receita Federal".into(),
            effective_from: "2025-01-01".into(),
            notes: "Equipamento de informática; verificar benefício PPB/Lei de Informática.".into(),
        },
        FiscalRuleEntry {
            id: None,
            ncm: "1006.30.21".into(),
            cest: "17.001.00".into(),
            description: "Arroz semibranqueado ou branqueado, mesmo polido ou brunido".into(),
            keywords: "arroz alimento cesta basica grao supermercado".into(),
            sample_eans: "7891000800808".into(),
            origin_code: "0".into(),
            cst_icms: "20".into(),
            csosn: "102".into(),
            cst_pis_cofins: "06".into(),
            is_monophasic_pis_cofins: true,
            has_icms_st_regime: false,
            ipi_applicable: false,
            cclass_trib: "300001".into(),
            legal_source: "Lei 10.925/2004 (Alíquota Zero PIS/COFINS) e Cesta Básica".into(),
            effective_from: "2025-01-01".into(),
            notes: "Alíquota zero de PIS/COFINS (CST 06) e previsão de alíquota zero na Cesta Básica Nacional (EC 132/2023).".into(),
        },
    ]
}

#[cfg(test)]
mod tests {
    use super::*;
    use rust_decimal_macros::dec;

    #[test]
    fn test_identificacao_por_nome_e_descricao() {
        let rules = default_brazilian_fiscal_rules();
        let cfg = TaxProfileConfig::default();
        let op = OperationContext::default();
        let q = ProductLookupQuery {
            name: "Camiseta Básica".into(),
            description: "Camiseta de algodão gola redonda".into(),
            sku: "".into(),
            ean: "".into(),
            ncm: "".into(),
        };
        let res = identify_fiscal_classification(&q, &rules, &cfg, &op, dec!(50), None).unwrap();
        assert_eq!(res.confidence, ConfidenceLevel::Suggested);
        assert_eq!(res.selected_rule.unwrap().ncm, "6109.10.00");
        assert_eq!(res.suggested_cfop, "5102");
    }

    #[test]
    fn test_identificacao_por_ean_e_ncm() {
        let rules = default_brazilian_fiscal_rules();
        let cfg = TaxProfileConfig::default();
        let op = OperationContext {
            origin_uf: "SP".into(),
            destination_uf: "MG".into(),
            customer_type: CustomerType::PessoaFisica,
            is_icms_taxpayer: false,
            purpose: OperationPurpose::ConsumidorFinal,
            is_import: false,
        };

        // Por EAN exato
        let q_ean = ProductLookupQuery {
            name: "".into(),
            description: "".into(),
            sku: "".into(),
            ean: "7891000200202".into(),
            ncm: "".into(),
        };
        let res_ean = identify_fiscal_classification(&q_ean, &rules, &cfg, &op, dec!(100), None).unwrap();
        assert_eq!(res_ean.confidence, ConfidenceLevel::Confirmed);
        assert_eq!(res_ean.selected_rule.unwrap().ncm, "8708.99.90");
        assert_eq!(res_ean.suggested_cfop, "6404");
        assert!(res_ean.difal_applicable);

        // Por NCM exato
        let q_ncm = ProductLookupQuery {
            name: "".into(),
            description: "".into(),
            sku: "".into(),
            ean: "".into(),
            ncm: "3303.00.10".into(),
        };
        let res_ncm = identify_fiscal_classification(&q_ncm, &rules, &cfg, &op, dec!(100), None).unwrap();
        assert_eq!(res_ncm.confidence, ConfidenceLevel::Suggested);
        assert!(res_ncm.resolved_tax_plan.unwrap().simples_details.unwrap().segregated_rate_pct > Decimal::ZERO);
    }

    #[test]
    fn test_classificacao_ambigua_nao_encontrada_e_incompleta() {
        let rules = default_brazilian_fiscal_rules();
        let cfg = TaxProfileConfig::default();
        let op = OperationContext::default();

        // Ambíguo ("eletronico" aparece em smartphone e notebook)
        let q_amb = ProductLookupQuery {
            name: "Produto eletronico".into(),
            description: "".into(),
            sku: "".into(),
            ean: "".into(),
            ncm: "".into(),
        };
        let res_amb = identify_fiscal_classification(&q_amb, &rules, &cfg, &op, dec!(100), None).unwrap();
        assert_eq!(res_amb.confidence, ConfidenceLevel::NeedsValidation);
        assert!(res_amb.candidates.len() >= 2);
        assert!(res_amb.selected_rule.is_none());

        // Sem classificação encontrada
        let q_none = ProductLookupQuery {
            name: "Escultura artesanal exclusiva xyz".into(),
            description: "".into(),
            sku: "".into(),
            ean: "".into(),
            ncm: "".into(),
        };
        let res_none = identify_fiscal_classification(&q_none, &rules, &cfg, &op, dec!(100), None).unwrap();
        assert_eq!(res_none.confidence, ConfidenceLevel::RuleNotFound);

        // Informação insuficiente
        let q_empty = ProductLookupQuery {
            name: "".into(),
            description: "".into(),
            sku: "".into(),
            ean: "".into(),
            ncm: "".into(),
        };
        let res_empty = identify_fiscal_classification(&q_empty, &rules, &cfg, &op, dec!(100), None).unwrap();
        assert_eq!(res_empty.confidence, ConfidenceLevel::InsufficientInfo);
    }
}
