export type UnitStatus = 'available' | 'reserved' | 'sold';

export interface Project {
  id: number;
  name: string;
  city: string | null;
  address: string | null;
  status: string;
  description: string | null;
  unitCounts: { total: number; available: number; reserved: number; sold: number };
}

export interface Unit {
  id: number;
  projectId: number;
  projectName: string | null;
  code: string;
  type: string;
  areaSqm: number;
  price: number;
  status: UnitStatus;
  floor: number | null;
  bedrooms: number | null;
  notes: string | null;
}

export interface Customer {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  notes: string | null;
}

export interface Reservation {
  id: number;
  status: 'active' | 'converted' | 'cancelled';
  unitId: number;
  unitCode: string | null;
  unitPrice: number | null;
  projectName: string | null;
  customerId: number;
  customerName: string | null;
  customerPhone: string | null;
  depositAmount: number;
  reservedAt: string | null;
  expiresAt: string | null;
  notes: string | null;
}

export interface Installment {
  id: number;
  seq: number;
  dueDate: string;
  amount: number;
  paidAmount: number;
  paidAt: string | null;
  remaining: number;
  status: 'paid' | 'partial' | 'pending' | 'overdue';
}

export interface Contract {
  id: number;
  contractNo: string;
  reservationId: number | null;
  unitId: number;
  unitCode: string | null;
  projectName: string | null;
  customerId: number;
  customerName: string | null;
  customerPhone: string | null;
  totalPrice: number;
  downPayment: number;
  months: number;
  startDate: string;
  status: string;
  notes: string | null;
  createdAt: string;
  installmentsTotal: number;
  paidTotal: number;
  collected: number;
  outstanding: number;
  overdueAmount: number;
  installments?: Installment[];
}

export interface Dashboard {
  units: { total: number; available: number; reserved: number; sold: number };
  contracts: { count: number; totalValue: number; collected: number; outstanding: number; overdue: number };
  customers: number;
  projects: number;
  reservations: { active: number };
  upcomingInstallments: {
    id: number;
    seq: number;
    dueDate: string;
    amount: number;
    remaining: number;
    contractNo: string;
    customerName: string;
    unitCode: string;
  }[];
  recentContracts: {
    id: number;
    contractNo: string;
    totalPrice: number;
    customerName: string;
    unitCode: string;
    projectName: string;
    createdAt: string;
  }[];
}

export type Role = 'admin' | 'user';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: Role;
  isActive?: boolean;
}

export interface UserRecord {
  id: number;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
}

export const roleLabel = (role: string) => (role === 'admin' ? 'مدير النظام' : 'مستخدم');

const TOKEN_KEY = 'aqar_erp_token';
const USER_KEY = 'aqar_erp_user';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
};

export const userStore = {
  get: (): AuthUser | null => {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  },
  set: (user: AuthUser) => localStorage.setItem(USER_KEY, JSON.stringify(user)),
};

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = tokenStore.get();
  const response = await fetch(`/api${path}`, {
    method: options.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  const text = await response.text();
  const payload = text ? JSON.parse(text) : {};

  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/auth/login')) {
      tokenStore.clear();
      window.location.href = '/login';
    }
    throw new ApiError(response.status, payload.error ?? 'حدث خطأ غير متوقع', payload.details);
  }

  return payload as T;
}

const numberFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export const egp = (value: number | null | undefined): string =>
  `${numberFormat.format(Math.round(value ?? 0))} ج.م`;

export const number = (value: number | null | undefined): string => numberFormat.format(value ?? 0);

export const formatDate = (value: string | null | undefined): string => {
  if (!value) return '—';
  const [year, month, day] = value.slice(0, 10).split('-');
  return `${day}/${month}/${year}`;
};

export const todayIso = (): string => new Date().toISOString().slice(0, 10);

export const unitStatusLabel: Record<UnitStatus, string> = {
  available: 'متاحة',
  reserved: 'محجوزة',
  sold: 'مبيعة',
};

export const installmentStatusLabel: Record<Installment['status'], string> = {
  paid: 'مسدد',
  partial: 'سداد جزئي',
  pending: 'مستحق',
  overdue: 'متأخر',
};

export const reservationStatusLabel: Record<string, string> = {
  active: 'نشط',
  converted: 'تم التعاقد',
  cancelled: 'ملغي',
};

export const contractStatusLabel: Record<string, string> = {
  active: 'ساري',
  completed: 'مكتمل',
  cancelled: 'ملغي',
};
