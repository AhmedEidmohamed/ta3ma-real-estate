import { FormEvent, useState } from 'react';
import { api, Customer, egp, number, Project, Unit, unitStatusLabel, UnitStatus } from '../api';
import { Badge, Card, EmptyState, ErrorBox, Field, FormError, Loading, Modal, PageHeader } from '../components/ui';
import { useFetch } from '../hooks';

const statusTone: Record<UnitStatus, string> = { available: 'green', reserved: 'amber', sold: 'blue' };

const emptyUnit = {
  code: '',
  type: 'شقة',
  areaSqm: '',
  price: '',
  floor: '',
  bedrooms: '',
  notes: '',
};

export default function Units() {
  const [projectId, setProjectId] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');

  const query = new URLSearchParams();
  if (projectId) query.set('projectId', projectId);
  if (status) query.set('status', status);
  if (search.trim()) query.set('search', search.trim());

  const { data, loading, error, reload } = useFetch<{ items: Unit[]; total: number }>(`/units?${query.toString()}`);
  const projects = useFetch<{ items: Project[] }>('/projects');
  const customers = useFetch<{ items: Customer[] }>('/customers');

  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState(emptyUnit);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [reserveUnit, setReserveUnit] = useState<Unit | null>(null);
  const [reserveForm, setReserveForm] = useState({ customerId: '', depositAmount: '', expiresAt: '' });
  const [reserveError, setReserveError] = useState<string | null>(null);
  const [reserveBusy, setReserveBusy] = useState(false);

  const submitUnit = async (event: FormEvent) => {
    event.preventDefault();
    if (!projectId) {
      setFormError('اختر المشروع أولاً من قائمة التصفية');
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      await api('/units', {
        method: 'POST',
        body: {
          projectId: Number(projectId),
          code: form.code,
          type: form.type,
          areaSqm: Number(form.areaSqm),
          price: Number(form.price),
          floor: form.floor === '' ? null : Number(form.floor),
          bedrooms: form.bedrooms === '' ? null : Number(form.bedrooms),
          notes: form.notes || null,
        },
      });
      setAddOpen(false);
      setForm(emptyUnit);
      reload();
      projects.reload();
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const submitReservation = async (event: FormEvent) => {
    event.preventDefault();
    if (!reserveUnit) return;
    setReserveBusy(true);
    setReserveError(null);
    try {
      await api('/reservations', {
        method: 'POST',
        body: {
          unitId: reserveUnit.id,
          customerId: Number(reserveForm.customerId),
          depositAmount: reserveForm.depositAmount === '' ? 0 : Number(reserveForm.depositAmount),
          expiresAt: reserveForm.expiresAt || null,
        },
      });
      setReserveUnit(null);
      setReserveForm({ customerId: '', depositAmount: '', expiresAt: '' });
      reload();
      projects.reload();
    } catch (err) {
      setReserveError((err as Error).message);
    } finally {
      setReserveBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="الوحدات"
        subtitle="قائمة الوحدات مع إمكانية التصفية حسب المشروع والحالة"
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setAddOpen(true)}>
            وحدة جديدة
          </button>
        }
      />

      <div className="toolbar">
        <select value={projectId} onChange={(event) => setProjectId(event.target.value)} aria-label="المشروع">
          <option value="">كل المشاريع</option>
          {projects.data?.items.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>

        <select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="الحالة">
          <option value="">كل الحالات</option>
          <option value="available">متاحة</option>
          <option value="reserved">محجوزة</option>
          <option value="sold">مبيعة</option>
        </select>

        <input
          className="search"
          placeholder="بحث بكود الوحدة أو المشروع"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        <span className="toolbar-count">{data ? `${number(data.total)} وحدة` : ''}</span>
      </div>

      {loading ? <Loading /> : null}
      {error ? <ErrorBox message={error} /> : null}

      {data ? (
        <Card padded={false}>
          {data.items.length === 0 ? (
            <EmptyState message="لا توجد وحدات مطابقة للتصفية الحالية" />
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>الكود</th>
                  <th>المشروع</th>
                  <th>النوع</th>
                  <th className="num">المساحة (م²)</th>
                  <th className="num">السعر</th>
                  <th>الدور</th>
                  <th>الحالة</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.items.map((unit) => (
                  <tr key={unit.id}>
                    <td className="mono">{unit.code}</td>
                    <td>{unit.projectName}</td>
                    <td>{unit.type}</td>
                    <td className="num">{number(unit.areaSqm)}</td>
                    <td className="num">{egp(unit.price)}</td>
                    <td>{unit.floor ?? '—'}</td>
                    <td>
                      <Badge tone={statusTone[unit.status]}>{unitStatusLabel[unit.status]}</Badge>
                    </td>
                    <td>
                      {unit.status === 'available' ? (
                        <button
                          type="button"
                          className="btn btn-small"
                          onClick={() => {
                            setReserveUnit(unit);
                            setReserveError(null);
                          }}
                        >
                          حجز
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      ) : null}

      <Modal
        open={addOpen}
        title="إضافة وحدة جديدة"
        onClose={() => setAddOpen(false)}
        width={560}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setAddOpen(false)}>
              إلغاء
            </button>
            <button type="submit" form="unit-form" className="btn btn-primary" disabled={busy}>
              {busy ? 'جارٍ الحفظ…' : 'حفظ الوحدة'}
            </button>
          </>
        }
      >
        <form id="unit-form" onSubmit={submitUnit} className="form form-grid">
          <Field label="المشروع" hint={projectId ? undefined : 'اختر المشروع من قائمة التصفية بالأعلى'}>
            <select value={projectId} onChange={(event) => setProjectId(event.target.value)} required>
              <option value="">اختر المشروع</option>
              {projects.data?.items.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="كود الوحدة">
            <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required />
          </Field>
          <Field label="النوع">
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option>شقة</option>
              <option>فيلا</option>
              <option>تاون هاوس</option>
              <option>مكتب إداري</option>
              <option>محل تجاري</option>
            </select>
          </Field>
          <Field label="المساحة (م²)">
            <input
              type="number"
              min="1"
              step="0.01"
              value={form.areaSqm}
              onChange={(e) => setForm({ ...form, areaSqm: e.target.value })}
              required
            />
          </Field>
          <Field label="السعر (ج.م)">
            <input
              type="number"
              min="1"
              step="0.01"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              required
            />
          </Field>
          <Field label="الدور">
            <input type="number" value={form.floor} onChange={(e) => setForm({ ...form, floor: e.target.value })} />
          </Field>
          <Field label="عدد غرف النوم">
            <input type="number" value={form.bedrooms} onChange={(e) => setForm({ ...form, bedrooms: e.target.value })} />
          </Field>
          <FormError message={formError} />
        </form>
      </Modal>

      <Modal
        open={Boolean(reserveUnit)}
        title={reserveUnit ? `حجز الوحدة ${reserveUnit.code}` : 'حجز وحدة'}
        onClose={() => setReserveUnit(null)}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setReserveUnit(null)}>
              إلغاء
            </button>
            <button type="submit" form="reserve-form" className="btn btn-primary" disabled={reserveBusy}>
              {reserveBusy ? 'جارٍ الحجز…' : 'تأكيد الحجز'}
            </button>
          </>
        }
      >
        <form id="reserve-form" onSubmit={submitReservation} className="form">
          <p className="muted">
            {reserveUnit?.projectName} · {reserveUnit ? egp(reserveUnit.price) : ''}
          </p>
          <Field label="العميل">
            <select
              value={reserveForm.customerId}
              onChange={(event) => setReserveForm({ ...reserveForm, customerId: event.target.value })}
              required
            >
              <option value="">اختر العميل</option>
              {customers.data?.items.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name} — {customer.phone}
                </option>
              ))}
            </select>
          </Field>
          <Field label="مبلغ الحجز (ج.م)">
            <input
              type="number"
              min="0"
              step="0.01"
              value={reserveForm.depositAmount}
              onChange={(event) => setReserveForm({ ...reserveForm, depositAmount: event.target.value })}
            />
          </Field>
          <Field label="تاريخ انتهاء الحجز">
            <input
              type="date"
              value={reserveForm.expiresAt}
              onChange={(event) => setReserveForm({ ...reserveForm, expiresAt: event.target.value })}
            />
          </Field>
          <FormError message={reserveError} />
        </form>
      </Modal>
    </>
  );
}
