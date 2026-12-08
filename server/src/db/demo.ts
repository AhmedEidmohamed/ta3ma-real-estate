import { db, closeDb } from './knex';
import { buildSchedule } from '../lib/schedule';
import { round2 } from '../lib/money';
import { insertReturningId } from '../lib/insert';

/**
 * Demo dataset for a fresh database: 3 projects, 13 units, 4 customers,
 * 2 contracts with payment history and 1 reservation waiting to be contracted.
 * Idempotent: it does nothing when the projects table already has rows.
 */
const projects = [
  {
    name: 'كمبوند النخيل',
    city: 'الشيخ زايد، الجيزة',
    address: 'الحي الأول، الشيخ زايد',
    description: 'كمبوند سكني متكامل على مساحة 42 فدان مع نادي ومساحات خضراء.',
    units: [
      { code: 'A-101', type: 'شقة', area_sqm: 120, price: 3500000, floor: 1, bedrooms: 3 },
      { code: 'A-102', type: 'شقة', area_sqm: 135, price: 3900000, floor: 1, bedrooms: 3 },
      { code: 'A-103', type: 'شقة', area_sqm: 95, price: 2850000, floor: 2, bedrooms: 2 },
      { code: 'A-201', type: 'شقة', area_sqm: 150, price: 4300000, floor: 3, bedrooms: 4 },
      { code: 'V-01', type: 'فيلا', area_sqm: 320, price: 12500000, floor: null, bedrooms: 5 },
      { code: 'V-02', type: 'فيلا', area_sqm: 360, price: 14200000, floor: null, bedrooms: 6 },
      { code: 'S-01', type: 'محل تجاري', area_sqm: 60, price: 2100000, floor: 0, bedrooms: null },
    ],
  },
  {
    name: 'أبراج النيل',
    city: 'المعادي، القاهرة',
    address: 'كورنيش المعادي، برج 12',
    description: 'برج سكني إداري بإطلالة مباشرة على النيل.',
    units: [
      { code: 'N-801', type: 'شقة', area_sqm: 110, price: 5200000, floor: 8, bedrooms: 3 },
      { code: 'N-802', type: 'شقة', area_sqm: 90, price: 4100000, floor: 9, bedrooms: 2 },
      { code: 'N-1001', type: 'مكتب إداري', area_sqm: 200, price: 7800000, floor: 10, bedrooms: null },
    ],
  },
  {
    name: 'بيت الوطن',
    city: 'القاهرة الجديدة',
    address: 'التجمع الخامس، الحي الثالث',
    description: 'توين هاوس وتاون هاوس بمستوى تشطيب فاخر.',
    units: [
      { code: 'T-11', type: 'تاون هاوس', area_sqm: 240, price: 8400000, floor: null, bedrooms: 4 },
      { code: 'T-12', type: 'تاون هاوس', area_sqm: 240, price: 8600000, floor: null, bedrooms: 4 },
      { code: 'T-15', type: 'تاون هاوس', area_sqm: 265, price: 9100000, floor: null, bedrooms: 4 },
    ],
  },
];

const customers = [
  { name: 'أحمد محمود عبد الرحمن', phone: '01001234567', email: 'ahmed.mahmoud@example.com', notes: 'يفضل الوحدات المواجهة للحديقة.' },
  { name: 'منة الله سيد إبراهيم', phone: '01112223344', email: 'menna.sayed@example.com', notes: 'سددت مقدم فيلا النخيل.' },
  { name: 'شركة الرواد للاستثمار العقاري', phone: '0223456789', email: 'info@rowad.example.com', notes: 'عميل مؤسسي - مهتم بالوحدات الإدارية.' },
  { name: 'كريم هشام فؤاد', phone: '01098765432', email: null, notes: 'حجز شقة A-201 لمدة شهر.' },
];

async function createContract(input: {
  unitId: number;
  customerId: number;
  reservationId: number | null;
  totalPrice: number;
  downPayment: number;
  months: number;
  startDate: string;
  notes: string;
}) {
  const maxRow = await db('contracts').max('id as maxId').first();
  const contractNo = `C-${input.startDate.slice(0, 4)}-${String(Number(maxRow?.maxId ?? 0) + 1).padStart(4, '0')}`;
  const contractId = await insertReturningId(db, 'contracts', {
    contract_no: contractNo,
    reservation_id: input.reservationId,
    unit_id: input.unitId,
    customer_id: input.customerId,
    total_price: input.totalPrice,
    down_payment: input.downPayment,
    months: input.months,
    start_date: input.startDate,
    status: 'active',
    notes: input.notes,
  });
  const schedule = buildSchedule(input.totalPrice, input.downPayment, input.months, input.startDate);
  await db('installments').insert(
    schedule.map((row) => ({
      contract_id: Number(contractId),
      seq: row.seq,
      due_date: row.due_date,
      amount: row.amount,
      paid_amount: 0,
      paid_at: null,
    })),
  );
  await db('units').where({ id: input.unitId }).update({ status: 'sold', updated_at: db.fn.now() });
  if (input.reservationId) {
    await db('reservations').where({ id: input.reservationId }).update({ status: 'converted' });
  }
  const installments = await db('installments').where({ contract_id: contractId }).orderBy('seq');
  return { contractNo, contractId: Number(contractId), installments };
}

export async function seedDemo(): Promise<void> {
  const existing = await db('projects').count('* as total').first();
  if (Number(existing?.total ?? 0) > 0) {
    console.log('Demo data skipped: projects already exist');
    return;
  }

  const unitIds: Record<string, number> = {};
  for (const project of projects) {
    const projectId = await insertReturningId(db, 'projects', {
      name: project.name,
      city: project.city,
      address: project.address,
      description: project.description,
      status: 'active',
    });
    for (const unit of project.units) {
      const unitId = await insertReturningId(db, 'units', {
        project_id: Number(projectId),
        code: unit.code,
        type: unit.type,
        area_sqm: unit.area_sqm,
        price: unit.price,
        status: 'available',
        floor: unit.floor,
        bedrooms: unit.bedrooms,
      });
      unitIds[unit.code] = Number(unitId);
    }
    console.log(`demo: project ${project.name} with ${project.units.length} units`);
  }

  const customerIds: Record<string, number> = {};
  for (const customer of customers) {
    const customerId = await insertReturningId(db, 'customers', customer);
    customerIds[customer.phone] = Number(customerId);
  }

  const villaReservationId = await insertReturningId(db, 'reservations', {
    unit_id: unitIds['V-01'],
    customer_id: customerIds['01112223344'],
    status: 'active',
    reserved_at: '2026-05-20',
    expires_at: '2026-06-05',
    deposit_amount: 100000,
  });
  await db('units').where({ id: unitIds['V-01'] }).update({ status: 'reserved' });

  const villa = await createContract({
    unitId: unitIds['V-01'],
    customerId: customerIds['01112223344'],
    reservationId: Number(villaReservationId),
    totalPrice: 12500000,
    downPayment: 2500000,
    months: 24,
    startDate: '2026-06-01',
    notes: 'عقد بيع فيلا V-01 - كمبوند النخيل',
  });

  const payInstallment = async (installmentId: number, amount: number | null, paidAt: string) => {
    const row = await db('installments').where({ id: installmentId }).first();
    const paid = amount ?? Number(row.amount);
    await db('installments')
      .where({ id: installmentId })
      .update({ paid_amount: round2(paid), paid_at: paid >= Number(row.amount) - 0.005 ? paidAt : null });
  };

  await payInstallment(villa.installments[0].id, null, '2026-07-05');
  await payInstallment(villa.installments[1].id, null, '2026-08-03');
  await payInstallment(villa.installments[2].id, 200000, '2026-09-01');
  console.log(`demo: contract ${villa.contractNo} with 24 installments and 3 payments`);

  const apartmentReservationId = await insertReturningId(db, 'reservations', {
    unit_id: unitIds['A-101'],
    customer_id: customerIds['01001234567'],
    status: 'active',
    reserved_at: '2026-11-25',
    expires_at: null,
    deposit_amount: 50000,
  });
  await db('units').where({ id: unitIds['A-101'] }).update({ status: 'reserved' });

  const apartment = await createContract({
    unitId: unitIds['A-101'],
    customerId: customerIds['01001234567'],
    reservationId: Number(apartmentReservationId),
    totalPrice: 3500000,
    downPayment: 700000,
    months: 12,
    startDate: '2026-12-01',
    notes: 'عقد بيع شقة A-101',
  });
  console.log(`demo: contract ${apartment.contractNo} with 12 installments`);

  await db('reservations').insert({
    unit_id: unitIds['A-201'],
    customer_id: customerIds['01098765432'],
    status: 'active',
    reserved_at: new Date().toISOString().slice(0, 10),
    expires_at: '2027-01-15',
    deposit_amount: 50000,
    notes: 'حجز مبدئي - العميل يراجع خطة السداد',
  });
  await db('units').where({ id: unitIds['A-201'] }).update({ status: 'reserved' });
  console.log('demo: pending reservation on unit A-201');
}

if (require.main === module) {
  seedDemo()
    .then(() => closeDb())
    .catch(async (error) => {
      console.error(error);
      await closeDb();
      process.exit(1);
    });
}
