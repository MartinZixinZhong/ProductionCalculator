(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.MaterialCalculator = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const DENSITY_GRAMS_PER_ML = 0.845;
  const FRAGRANCE_NAME = '香精';

  const PRODUCT_LABELS = {
    candle: '香薰蜡烛',
    liquid: '香薰液',
  };

  const LIQUID_TYPE_LABELS = {
    reed: '藤条香薰',
    oil: '香薰精油 / 扩香机精油',
  };

  const SYSTEM_LABELS = {
    isoparaffin: '异构体系',
    dpg: 'DPM/DPG 体系',
    acm: 'ACM体系',
  };

  const INGREDIENTS = {
    candle: [
      '52°大豆蜡',
      '45°大豆蜡',
      '白蜂蜡',
      '椰子蜡',
      '微晶蜡',
      '硬脂酸',
      'PE400',
      'AC-6',
      'Vybar260',
      FRAGRANCE_NAME,
    ],
    isoparaffin: [
      '异构十二',
      '异构十六',
      'MMB',
      'IPM',
      '三乙酸乙酯',
      FRAGRANCE_NAME,
      'BHT',
      '分析纯乙醇',
    ],
    dpg: [
      'DPM',
      'DPG',
      'MMB',
      'IPM',
      '无水乙醇',
      '三乙酸乙酯',
      FRAGRANCE_NAME,
      '异构十二',
      'BHT',
      '分析纯乙醇',
    ],
    acm: [
      '异构十二',
      '异构十六',
      'MMB',
      'IPM',
      '三乙酸乙酯',
      FRAGRANCE_NAME,
      'BHT',
      '分析纯乙醇',
    ],
  };

  function normalizeNumber(value) {
    if (value === '' || value == null) return 0;
    const number = Number(value);
    return Number.isFinite(number) ? number : NaN;
  }

  function ceilToOneDecimal(value) {
    return Math.ceil((Number(value) - 1e-9) * 10) / 10;
  }

  function roundForDisplay(value) {
    return Math.round((Number(value) + Number.EPSILON) * 1000) / 1000;
  }

  function getToday() {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function getDefaultLossRate(selection) {
    return selection.productType === 'liquid' ? 4 : 2;
  }

  function getIngredients(selection) {
    if (!selection || selection.productType === 'candle') {
      return INGREDIENTS.candle.slice();
    }
    return (INGREDIENTS[selection.system] || []).slice();
  }

  function getRecipeScope(selection) {
    const scope = { productType: selection.productType };
    if (selection.productType === 'liquid') {
      scope.liquidType = selection.liquidType;
      scope.system = selection.system;
    }
    return scope;
  }

  function sameScope(left, right) {
    return left.productType === right.productType
      && (left.productType !== 'liquid'
        || (left.liquidType === right.liquidType && left.system === right.system));
  }

  function filterRecipesForSelection(recipes, selection) {
    const scope = getRecipeScope(selection);
    return (recipes || []).filter((recipe) => recipe.scope && sameScope(recipe.scope, scope));
  }

  function validatePercentages(percentages, ingredients) {
    const rows = ingredients.map((name) => ({
      name,
      percent: normalizeNumber(percentages[name]),
    }));

    const invalid = rows.find((row) => Number.isNaN(row.percent) || row.percent < 0);
    if (invalid) {
      return {
        valid: false,
        total: NaN,
        difference: NaN,
        message: `${invalid.name} 的百分比必须为 0 或正数`,
      };
    }

    const total = roundForDisplay(rows.reduce((sum, row) => sum + row.percent, 0));
    const difference = roundForDisplay(100 - total);
    const valid = Math.abs(difference) < 0.0001;
    return {
      valid,
      total,
      difference,
      message: valid ? '百分比合计为 100%' : `百分比合计必须为 100%，当前为 ${total}%`,
    };
  }

  function getLabels(selection) {
    return {
      productType: PRODUCT_LABELS[selection.productType] || '',
      liquidType: selection.productType === 'liquid' ? LIQUID_TYPE_LABELS[selection.liquidType] || '' : '',
      system: selection.productType === 'liquid' ? SYSTEM_LABELS[selection.system] || '' : '',
    };
  }

  function calculateBatch(input) {
    const selection = input.selection || {};
    const ingredients = getIngredients(selection);
    const capacity = normalizeNumber(input.capacity);
    const quantity = normalizeNumber(input.quantity);
    const lossRate = input.lossRate === undefined || input.lossRate === ''
      ? getDefaultLossRate(selection)
      : normalizeNumber(input.lossRate);

    if (!selection.productType) throw new Error('请选择生产类型');
    if (selection.productType === 'liquid' && !selection.liquidType) throw new Error('请选择香薰液细分类');
    if (selection.productType === 'liquid' && !selection.system) throw new Error('请选择体系');
    if (!Number.isFinite(capacity) || capacity <= 0) throw new Error('容器容量必须大于 0');
    if (!Number.isFinite(quantity) || quantity <= 0) throw new Error('生产数量必须大于 0');
    if (!Number.isFinite(lossRate) || lossRate < 0) throw new Error('损耗率不能小于 0');

    const validation = validatePercentages(input.percentages || {}, ingredients);
    if (!validation.valid) {
      throw new Error(validation.message);
    }

    const theoreticalTotal = selection.productType === 'liquid'
      ? capacity * quantity * DENSITY_GRAMS_PER_ML
      : capacity * quantity;
    const lossMultiplier = 1 + (lossRate / 100);

    const rows = ingredients.map((name) => {
      const percent = normalizeNumber((input.percentages || {})[name]);
      const theoreticalGrams = theoreticalTotal * (percent / 100);
      const lossApplied = name !== FRAGRANCE_NAME && percent > 0;
      const finalRaw = lossApplied ? theoreticalGrams * lossMultiplier : theoreticalGrams;
      return {
        name,
        percent,
        theoreticalGrams: ceilToOneDecimal(theoreticalGrams),
        lossApplied,
        finalGrams: ceilToOneDecimal(finalRaw),
      };
    });

    const materialTotal = ceilToOneDecimal(rows.reduce((sum, row) => sum + row.finalGrams, 0));

    return {
      date: input.date || getToday(),
      selection: Object.assign({}, selection),
      labels: getLabels(selection),
      unit: selection.productType === 'liquid' ? 'ml' : 'g',
      capacity,
      quantity,
      density: selection.productType === 'liquid' ? DENSITY_GRAMS_PER_ML : null,
      lossRate,
      theoreticalTotal: ceilToOneDecimal(theoreticalTotal),
      materialTotal,
      validation,
      rows,
    };
  }

  return {
    DENSITY_GRAMS_PER_ML,
    FRAGRANCE_NAME,
    INGREDIENTS,
    PRODUCT_LABELS,
    LIQUID_TYPE_LABELS,
    SYSTEM_LABELS,
    ceilToOneDecimal,
    calculateBatch,
    filterRecipesForSelection,
    getDefaultLossRate,
    getIngredients,
    getRecipeScope,
    validatePercentages,
  };
});
