import { FormEvent, useState } from 'react';
import { api, Customer } from '../api';
import { Card, EmptyState, ErrorBox, Field, FormError, Loading, Modal, PageHeader } from '../components/ui';
import { useFetch } from '../hooks';

const emptyForm = { name: '', phone: '', email: '', notes: '' };

export default function Customers() {
  const [search, setSearch] = useState('');
  const { data, loading, error, reload } = useFetch<{ items: Customer[]; total: number }>(
    `/customers${search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ''}`,
  );

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setFormError(null);
    try {
      await api('/customers', { method: 'POST', body: form });
      setOpen(false);
      setForm(emptyForm);
      reload();
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="العملاء"
        subtitle="بيانات العملاء وأرقام التواصل والملاحظات"
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
            عميل جديد
          </button>
        }
      />

      <div className="toolbar">
        <input
          className="search"
          placeholder="بحث بالاسم أو رقم الهاتف"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <span className="toolbar-count">{data ? `${data.total} عميل` : ''}</span>
      </div>

      {loading ? <Loading /> : null}
      {error ? <ErrorBox message={error} /> : null}

      {data ? (
        <Card padded={false}>
          {data.items.length === 0 ? (
            <EmptyState message="لا يوجد عملاء مطابقون" />
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>الاسم</th>
                  <th>الهاتف</th>
                  <th>البريد الإلكتروني</th>
                  <th>ملاحظات</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((customer) => (
                  <tr key={customer.id}>
                    <td className="strong">{customer.name}</td>
                    <td className="mono" dir="ltr">
                      {customer.phone}
                    </td>
                    <td className="muted" dir="ltr">
                      {customer.email ?? '—'}
                    </td>
                    <td className="muted">{customer.notes ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      ) : null}

      <Modal
        open={open}
        title="إضافة عميل جديد"
        onClose={() => setOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
              إلغاء
            </button>
            <button type="submit" form="customer-form" className="btn btn-primary" disabled={busy}>
              {busy ? 'جارٍ الحفظ…' : 'حفظ العميل'}
            </button>
          </>
        }
      >
        <form id="customer-form" onSubmit={submit} className="form">
          <Field label="اسم العميل">
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </Field>
          <Field label="رقم الهاتف">
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required dir="ltr" />
          </Field>
          <Field label="البريد الإلكتروني">
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} dir="ltr" />
          </Field>
          <Field label="ملاحظات">
            <textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
          <FormError message={formError} />
        </form>
      </Modal>
    </>
  );
}
