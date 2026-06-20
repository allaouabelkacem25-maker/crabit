import { supabase } from '../supabase/client.js';
import { appState } from '../state/appState.js';

const FINANCE_SELECT = `
  id,
  farm_id,
  type,
  category,
  amount,
  currency,
  date,
  description,
  reference_id,
  created_by,
  created_at,
  creator:users!created_by ( id, full_name, avatar_url )
`;

export async function getFinanceRecords({ type, category, dateFrom, dateTo, limit } = {}) {
  let query = supabase
    .from('finance_records')
    .select(FINANCE_SELECT)
    .eq('farm_id', appState.currentFarmId)
    .order('date', { ascending: false });

  if (type     && type     !== 'all') query = query.eq('type', type);
  if (category && category !== 'all') query = query.eq('category', category);
  if (dateFrom) query = query.gte('date', dateFrom);
  if (dateTo)   query = query.lte('date', dateTo);
  if (limit)    query = query.limit(limit);

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function getFinanceRecord(id) {
  const { data, error } = await supabase
    .from('finance_records')
    .select(FINANCE_SELECT)
    .eq('id', id)
    .eq('farm_id', appState.currentFarmId)
    .single();

  if (error) throw error;
  return data;
}

export async function createFinanceRecord(fields) {
  const { data, error } = await supabase
    .from('finance_records')
    .insert({
      farm_id:      appState.currentFarmId,
      type:         fields.type,
      category:     fields.category,
      amount:       fields.amount,
      currency:     fields.currency    || 'USD',
      date:         fields.date,
      description:  fields.description || null,
      reference_id: fields.referenceId || null,
      created_by:   appState.user.id,
    })
    .select(FINANCE_SELECT)
    .single();

  if (error) throw error;
  return data;
}

export async function updateFinanceRecord(id, fields) {
  const allowed = {};
  if (fields.type        !== undefined) allowed.type        = fields.type;
  if (fields.category    !== undefined) allowed.category    = fields.category;
  if (fields.amount      !== undefined) allowed.amount      = fields.amount;
  if (fields.currency    !== undefined) allowed.currency    = fields.currency;
  if (fields.date        !== undefined) allowed.date        = fields.date;
  if (fields.description !== undefined) allowed.description = fields.description;
  if (fields.referenceId !== undefined) allowed.reference_id = fields.referenceId;

  const { data, error } = await supabase
    .from('finance_records')
    .update(allowed)
    .eq('id', id)
    .eq('farm_id', appState.currentFarmId)
    .select(FINANCE_SELECT)
    .single();

  if (error) throw error;
  return data;
}

export async function deleteFinanceRecord(id) {
  const { error } = await supabase
    .from('finance_records')
    .delete()
    .eq('id', id)
    .eq('farm_id', appState.currentFarmId);

  if (error) throw error;
}

export async function getFinanceSummary({ dateFrom, dateTo } = {}) {
  let query = supabase
    .from('finance_records')
    .select('type, category, amount')
    .eq('farm_id', appState.currentFarmId);

  if (dateFrom) query = query.gte('date', dateFrom);
  if (dateTo)   query = query.lte('date', dateTo);

  const { data, error } = await query;
  if (error) throw error;

  const rows     = data ?? [];
  const income   = rows.filter(r => r.type === 'income');
  const expenses = rows.filter(r => r.type === 'expense');

  const totalIncome   = income.reduce((s, r)   => s + Number(r.amount), 0);
  const totalExpenses = expenses.reduce((s, r) => s + Number(r.amount), 0);
  const profit        = totalIncome - totalExpenses;

  const incomeByCategory   = groupByCategory(income);
  const expenseByCategory  = groupByCategory(expenses);

  return {
    totalIncome:        round2(totalIncome),
    totalExpenses:      round2(totalExpenses),
    profit:             round2(profit),
    profitMargin:       totalIncome > 0
      ? Math.round((profit / totalIncome) * 100)
      : null,
    incomeByCategory,
    expenseByCategory,
  };
}

export async function getMonthlyFinanceSeries(monthsBack = 12) {
  const dateFrom = new Date();
  dateFrom.setMonth(dateFrom.getMonth() - (monthsBack - 1));
  dateFrom.setDate(1);
  const from = dateFrom.toISOString().split('T')[0];

  const { data, error } = await supabase
    .from('finance_records')
    .select('type, amount, date')
    .eq('farm_id', appState.currentFarmId)
    .gte('date', from)
    .order('date', { ascending: true });

  if (error) throw error;

  const rows = data ?? [];
  const months = buildMonthKeys(monthsBack);

  const series = {};
  months.forEach(m => {
    series[m] = { income: 0, expenses: 0 };
  });

  rows.forEach(r => {
    const key = r.date.slice(0, 7);
    if (!series[key]) return;
    if (r.type === 'income')  series[key].income   += Number(r.amount);
    if (r.type === 'expense') series[key].expenses += Number(r.amount);
  });

  return Object.entries(series).map(([month, values]) => ({
    month,
    income:   round2(values.income),
    expenses: round2(values.expenses),
    profit:   round2(values.income - values.expenses),
  }));
}

export async function getCurrentMonthSummary() {
  const now       = new Date();
  const dateFrom  = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const dateTo    = now.toISOString().split('T')[0];
  return getFinanceSummary({ dateFrom, dateTo });
}

export async function getPreviousMonthSummary() {
  const now  = new Date();
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const last = new Date(now.getFullYear(), now.getMonth(), 0);

  const dateFrom = prev.toISOString().split('T')[0];
  const dateTo   = last.toISOString().split('T')[0];
  return getFinanceSummary({ dateFrom, dateTo });
}

function groupByCategory(rows) {
  const result = {};
  rows.forEach(r => {
    result[r.category] = round2((result[r.category] ?? 0) + Number(r.amount));
  });
  return result;
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function buildMonthKeys(count) {
  const keys = [];
  const now  = new Date();
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return keys;
}

export const FINANCE_CATEGORIES = {
  income:  ['sale', 'other'],
  expense: ['feed', 'medication', 'equipment', 'labor', 'other'],
  all:     ['sale', 'feed', 'medication', 'equipment', 'labor', 'other'],
};

export const FINANCE_CATEGORY_LABELS = {
  sale:       'Rabbit Sale',
  feed:       'Feed',
  medication: 'Medication',
  equipment:  'Equipment',
  labor:      'Labor',
  other:      'Other',
};
