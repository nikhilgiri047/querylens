'use strict';

function queryPlanAnalysis(query) {
  const plan = { query, steps: [], estimatedCost: 0, complexity: 'low' };
  const upper = query.toUpperCase();
  if (upper.includes('SELECT *')) { plan.steps.push({ type: 'FULL_SCAN', cost: 10, message: 'SELECT * may fetch unnecessary columns' }); plan.estimatedCost += 10; }
  if (upper.includes('JOIN')) { const joins = (upper.match(/JOIN/g) || []).length; plan.steps.push({ type: 'JOIN', count: joins, cost: joins * 5 }); plan.estimatedCost += joins * 5; }
  if (upper.includes('ORDER BY')) { plan.steps.push({ type: 'SORT', cost: 8 }); plan.estimatedCost += 8; }
  if (upper.includes('GROUP BY')) { plan.steps.push({ type: 'GROUP', cost: 7 }); plan.estimatedCost += 7; }
  if (upper.includes('DISTINCT')) { plan.steps.push({ type: 'DISTINCT', cost: 6 }); plan.estimatedCost += 6; }
  if (upper.includes('LIKE') && upper.includes('%')) { plan.steps.push({ type: 'WILDCARD_LIKE', cost: 5, message: 'Leading wildcard prevents index usage' }); plan.estimatedCost += 5; }
  if (!upper.includes('WHERE')) { plan.steps.push({ type: 'NO_FILTER', cost: 15, message: 'No WHERE clause - full table scan' }); plan.estimatedCost += 15; }
  plan.complexity = plan.estimatedCost > 20 ? 'high' : plan.estimatedCost > 10 ? 'medium' : 'low';
  return plan;
}

function indexRecommendation(query, schema) {
  const recommendations = [];
  const upper = query.toUpperCase();
  // Extract WHERE conditions
  const whereMatch = upper.match(/WHERE\s+(.+?)(?:ORDER|GROUP|LIMIT|$)/i);
  if (whereMatch) {
    const conditions = whereMatch[1].split(/AND|OR/i);
    for (const cond of conditions) {
      const colMatch = cond.match(/(\w+)\s*[=<>]/);
      if (colMatch) recommendations.push({ column: colMatch[1], type: 'btree', reason: 'Used in WHERE clause' });
    }
  }
  // ORDER BY
  const orderMatch = upper.match(/ORDER\s+BY\s+(\w+)/i);
  if (orderMatch) recommendations.push({ column: orderMatch[1], type: 'btree', reason: 'Used in ORDER BY' });
  // GROUP BY
  const groupMatch = upper.match(/GROUP\s+BY\s+(\w+)/i);
  if (groupMatch) recommendations.push({ column: groupMatch[1], type: 'hash', reason: 'Used in GROUP BY' });
  return { recommendations, unique: [...new Set(recommendations.map(r => r.column))] };
}

function queryOptimization(query) {
  const suggestions = [];
  const upper = query.toUpperCase();
  if (upper.includes('SELECT *')) suggestions.push({ type: 'COLUMN_PRUNING', message: 'Replace SELECT * with specific columns' });
  if (upper.includes('OR') && upper.includes('LIKE')) suggestions.push({ type: 'FULL_TEXT_SEARCH', message: 'Consider full-text search instead of LIKE' });
  if (!upper.includes('LIMIT') && upper.includes('SELECT')) suggestions.push({ type: 'ADD_LIMIT', message: 'Add LIMIT to prevent large result sets' });
  if (upper.includes('DISTINCT') && upper.includes('GROUP BY')) suggestions.push({ type: 'REDUNDANT', message: 'DISTINCT may be redundant with GROUP BY' });
  if (upper.includes('NOT IN')) suggestions.push({ type: 'NOT_IN_PERF', message: 'NOT IN can be slow; consider NOT EXISTS' });
  return { suggestions, count: suggestions.length };
}

// ====== ADVANCED SQL ANALYSIS ======

// SQL complexity scoring based on Halstead metrics
function sqlComplexity(query) {
  const upper = query.toUpperCase();
  let n1 = 0, n2 = 0, N1 = 0, N2 = 0, length = 0;
  const operators = ['SELECT', 'FROM', 'WHERE', 'JOIN', 'GROUP', 'ORDER', 'HAVING', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'DROP', 'ALTER', 'INTO', 'VALUES', 'SET'];
  const operands = ['TABLE', 'COLUMN', 'VALUE', 'VARIABLE', 'PARAMETER'];
  
  // Simple token counts
  const tokens = upper.match(/[A-Za-z_][A-Za-z0-9_]*/g) || [];
  for (const token of tokens) {
    length++;
    if (operators.includes(token)) { n1++; N1++; }
    else if (operands.includes(token)) { n2++; N2++; }
  }
  
  const vocabulary = new Set(tokens).size;
  const volume = (N1 + N2) > 0 ? (N1 + N2) * Math.log2(vocabulary) : 0;
  const difficulty = n2 > 0 ? (n1 / 2) * (n2 / n2) : 0;
  const effort = difficulty * volume;
  const estimatedBugs = Math.round(vocabulary / 3000);
  
  return {
    query,
    vocabulary,
    volume: Math.round(volume),
    difficulty: Math.round(difficulty * 100) / 100,
    effort: Math.round(effort),
    estimated_bugs: estimatedBugs,
    complexity: volume > 50 ? 'high' : volume > 20 ? 'medium' : 'low'
  };
}

// Execution plan simulation (without actual database)
function executionPlan(query, tableStats) {
  const plan = { query, operations: [], estimatedRows: 0, cost: 0 };
  const upper = query.toUpperCase();
  const fromMatch = upper.match(/FROM\s+(\w+)/i);
  const table = fromMatch ? fromMatch[1] : 'unknown';
  
  if (upper.includes('SELECT *')) {
    plan.operations.push({ type: 'FULL_SCAN', estimatedRows: tableStats?.[table]?.totalRows || 0, cost: 10 });
    plan.estimatedRows += plan.operations[0]?.estimatedRows || 0;
    plan.cost += plan.operations[0]?.cost || 0;
  }
  if (upper.includes('WHERE')) {
    const whereCols = (query.match(/WHERE\s+.+?(?:ORDER|GROUP|LIMIT|$)/i) || [])[0] || '';
    plan.operations.push({ type: 'FILTER', condition: whereCols.substring(0, 50), estimatedRows: Math.round((tableStats?.[table]?.totalRows || 0) * 0.1), cost: 5 });
    plan.estimatedRows += plan.operations[plan.operations.length - 1].estimatedRows;
    plan.cost += plan.operations[plan.operations.length - 1].cost;
  }
  if (upper.includes('JOIN')) {
    const joinCount = (upper.match(/JOIN/g) || []).length;
    plan.operations.push({ type: 'JOIN', count: joinCount, estimatedRows: Math.round((tableStats?.[table]?.totalRows || 0) * 0.05), cost: joinCount * 3 });
    plan.estimatedRows += plan.operations[plan.operations.length - 1].estimatedRows;
    plan.cost += plan.operations[plan.operations.length - 1].cost;
  }
  if (upper.includes('ORDER BY')) {
    plan.operations.push({ type: 'SORT', estimatedRows: Math.round((tableStats?.[table]?.totalRows || 0) * 0.1), cost: 8 });
    plan.estimatedRows += plan.operations[plan.operations.length - 1].estimatedRows;
    plan.cost += plan.operations[plan.operations.length - 1].cost;
  }
  if (upper.includes('GROUP BY')) {
    plan.operations.push({ type: 'GROUP', estimatedRows: Math.round((tableStats?.[table]?.totalRows || 0) * 0.1), cost: 7 });
    plan.estimatedRows += plan.operations[plan.operations.length - 1].estimatedRows;
    plan.cost += plan.operations[plan.operations.length - 1].cost;
  }
  
  plan.estimatedRows = Math.max(1, plan.estimatedRows);
  plan.cost = Math.round(plan.cost);
  return plan;
}

// Query pattern detection (anti-patterns)
function antiPatternDetection(query) {
  const patterns = [];
  const upper = query.toUpperCase();
  
  // SELECT * pattern
  if (upper.includes('SELECT *')) patterns.push({ pattern: 'SELECT_*', severity: 'medium', message: 'SELECT * may fetch unnecessary columns' });
  
  // LIKE with leading wildcard
  if (upper.includes('LIKE') && upper.includes('%%')) patterns.push({ pattern: 'LIKE_WILDCARD', severity: 'high', message: 'Leading wildcard prevents index usage' });

  // NOT IN with subquery
  if (upper.includes('NOT IN') && upper.includes('SELECT')) patterns.push({ pattern: 'NOT_IN_SUBQUERY', severity: 'medium', message: 'NOT IN with subquery can be slow' });
  
  // DISTINCT with potentially unique column
  if (upper.includes('DISTINCT')) patterns.push({ pattern: 'DISTINCT', severity: 'low', message: 'Verify DISTINCT is necessary' });
  
  // Missing WHERE on large tables
  if (!upper.includes('WHERE') && upper.includes('SELECT')) patterns.push({ pattern: 'NO_FILTER', severity: 'high', message: 'No WHERE clause on SELECT may scan entire table' });
  
  return { patterns, count: patterns.length };
}

// Index usage analysis
function indexUsageAnalysis(query, existingIndexes) {
  const analysis = { usedIndexes: [], missingIndexes: [], recommendations: [] };
  const upper = query.toUpperCase();
  
  // Extract columns used in WHERE
  const whereMatch = upper.match(/WHERE\s+(.+?)(?:ORDER|GROUP|LIMIT|$)/i);
  if (whereMatch) {
    const cols = whereMatch[1].match(/(\w+)\s*[=<>]/g) || [];
    for (const col of cols) {
      const m = col.match(/(\w+)/);
      if (!m) continue;
      const columnName = m[1];
      const found = existingIndexes.some(idx => idx.columns.includes(columnName));
      if (found) analysis.usedIndexes.push(columnName);
      else analysis.missingIndexes.push(columnName);
    }
  }
  
  // ORDER BY columns
  const orderMatch = upper.match(/ORDER\s+BY\s+(\w+)/i);
  if (orderMatch) {
    const col = orderMatch[1];
    const found = existingIndexes.some(idx => idx.columns.includes(col));
    if (found) analysis.usedIndexes.push(col);
    else analysis.missingIndexes.push(col);
  }
  
  // Recommend composite indexes for multiple WHERE columns
  if (analysis.missingIndexes.length > 1) {
    analysis.recommendations.push({ type: 'COMPOSITE_INDEX', message: `Consider composite index on ${analysis.missingIndexes.join(', ')}` });
  }
  
  return analysis;
}

// Generate comprehensive advanced report
function generateAdvancedReport(query, tableStats, existingIndexes) {
  return {
    plan: executionPlan(query, tableStats),
    complexity: sqlComplexity(query),
    antiPatterns: antiPatternDetection(query),
    indexAnalysis: indexUsageAnalysis(query, existingIndexes || []),
    optimizationSuggestions: queryOptimization(query)
  };
}

export { queryPlanAnalysis, indexRecommendation, sqlComplexity, executionPlan, antiPatternDetection, indexUsageAnalysis, generateAdvancedReport };