import { FormEvent, useState } from 'react';
import { api, number, Project } from '../api';
import { Badge, Card, EmptyState, ErrorBox, Field, FormError, Loading, Modal, PageHeader } from '../components/ui';
import { useFetch } from '../hooks';

const emptyForm = { name: '', city: '', address: '', description: '' };

export default function Projects() {
  const { data, loading, error, reload } = useFetch<{ items: Project[] }>('/projects');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setFormError(null);
    try {
      await api('/projects', { method: 'POST', body: form });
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
        title="المشاريع"
        subtitle="المشاريع العقارية المسجلة وعدد الوحدات في كل مشروع"
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
            مشروع جديد
          </button>
        }
      />

      {loading ? <Loading /> : null}
      {error ? <ErrorBox message={error} /> : null}

      {data && data.items.length === 0 ? (
        <Card>
          <EmptyState message="لا توجد مشاريع بعد. ابدأ بإضافة مشروع." />
        </Card>
      ) : null}

      <div className="project-grid">
        {data?.items.map((project) => (
          <article className="project-card" key={project.id}>
            <header>
              <h3>{project.name}</h3>
              <Badge tone={project.status === 'active' ? 'green' : 'gray'}>
                {project.status === 'active' ? 'قيد التنفيذ' : project.status === 'completed' ? 'مكتمل' : 'متوقف'}
              </Badge>
            </header>
            <p className="muted">
              {project.city ?? '—'} {project.address ? `· ${project.address}` : ''}
            </p>
            {project.description ? <p className="project-desc">{project.description}</p> : null}
            <div className="project-counts">
              <div>
                <span className="muted">إجمالي</span>
                <strong>{number(project.unitCounts.total)}</strong>
              </div>
              <div>
                <span className="muted">متاحة</span>
                <strong>{number(project.unitCounts.available)}</strong>
              </div>
              <div>
                <span className="muted">محجوزة</span>
                <strong>{number(project.unitCounts.reserved)}</strong>
              </div>
              <div>
                <span className="muted">مبيعة</span>
                <strong>{number(project.unitCounts.sold)}</strong>
              </div>
            </div>
          </article>
        ))}
      </div>

      <Modal
        open={open}
        title="إضافة مشروع جديد"
        onClose={() => setOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
              إلغاء
            </button>
            <button type="submit" form="project-form" className="btn btn-primary" disabled={busy}>
              {busy ? 'جارٍ الحفظ…' : 'حفظ المشروع'}
            </button>
          </>
        }
      >
        <form id="project-form" onSubmit={submit} className="form">
          <Field label="اسم المشروع">
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </Field>
          <Field label="المدينة">
            <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
          </Field>
          <Field label="العنوان">
            <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </Field>
          <Field label="وصف مختصر">
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </Field>
          <FormError message={formError} />
        </form>
      </Modal>
    </>
  );
}
