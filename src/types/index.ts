// ─── Shared Types (aligned with Supabase schema) ────────────────────────────

export interface Branch {
  id: string;
  name: string;
  code: string;
}

export interface BranchStock {
  id: string;
  item_id: string;
  branch_id: string;
  stock: number;
  branch?: Branch;
}

export interface Item {
  item_id: string;
  name: string;
  item_code: string;        // barcode
  category: string;
  cost_price: number;
  selling_price: number;
  stock: number;            // total across all branches
  low_stock_threshold: number;
  supplier_id: string | null;
  notes: string;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
  // joined
  supplier?: Supplier;
  branch_stocks?: BranchStock[];
}

export interface Supplier {
  id: string;
  name: string;
  contact: string;
  email: string;
  address: string;
  notes: string;
  created_at: string;
  is_deleted: boolean;
}

export interface Sale {
  id: string;
  item_id: string;
  item_name: string;
  branch_id: string | null;
  quantity: number;
  cost_price: number;
  sale_price: number;
  discount: number;
  total_amount: number;
  sold_by: string;
  created_at: string;
  branch?: Branch;
}

export interface PurchaseOrderItem {
  id?: string;
  purchase_order_id?: string;
  item_name: string;
  quantity: number;
  unit_cost: number;
  subtotal: number;
}

export interface PurchaseOrder {
  id: string;
  supplier_id: string;
  supplier_name: string;
  invoice_number: string;
  purchase_date: string;
  items?: PurchaseOrderItem[];
  total_amount: number;
  status: 'PENDING' | 'RECEIVED' | 'PARTIAL';
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface FinanceEntry {
  id: string;
  type: 'INCOME' | 'EXPENSE';
  category: string;
  amount: number;
  description: string;
  date: string;
  recorded_by: string;
  created_at: string;
}

export interface FootCount {
  id: string;
  date: string;
  count: number;
  notes: string;
  recorded_by: string;
  created_at: string;
}

export interface ReturnedProduct {
  id: string;
  item_id: string | null;
  item_name: string;
  quantity: number;
  reason: string;
  status: 'PENDING' | 'RESTOCKED' | 'DISCARDED';
  returned_by: string;
  created_at: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'USER' | 'DOCTOR' | 'LAB';
  notes: string;
  is_active: boolean;
  created_at: string;
}

export interface DashboardStats {
  totalProducts: number;
  lowStockProducts: number;
  outOfStockProducts: number;
  todayRevenue: number;
  todaySalesCount: number;
  monthIncome: number;
  monthExpense: number;
  monthProfit: number;
  todayFootCount: number;
}
