import { FormEvent, useState } from 'react';
import { api, Role, roleLabel, UserRecord } from '../api';
import { Badge, Card, EmptyState, ErrorBox, Field, FormError, Loading, Modal, PageHeader } from '../components/ui';
import { useAuth } from '../auth';
import { useFetch } from '../hooks';

const emptyCreate = { name: '', email: '', password: '', role: 'user' as Role };

export default function Users() {
  const { user: currentUser } = useAuth();
  const { data, loading, error, reload } = useFetch<{ items: UserRecord[]; total: number }>('/users');

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(emptyCreate);
  const [createError, setCreateError] = useState<string | null>(null);

  const [editing, setEditing] = useState<UserRecord | null>(null);
  const [editForm, setEditForm] = useState({ name: '', email: '', role: 'user' as Role });
  const [editError, setEditError] = useState<string | null>(null);

  const [resetting, setResetting] = useState<UserRecord | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetError, setResetError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<unknown>, onDone?: () => void) => {
    setBusy(true);
    try {
      await action();
      onDone?.();
      reload();
    } finally {
      setBusy(false);
    }
  };

  const submitCreate = async (event: FormEvent) => {
    event.preventDefault();
    setCreateError(null);
    try {
      await run(
        () => api('/users', { method: 'POST', body: createForm }),
        () => {
          setCreateOpen(false);
          setCreateForm(emptyCreate);
          setNotice('تم إنشاء المستخدم');
        },
      );
    } catch (err) {
      setCreateError((err as Error).message);
    }
  };

  const submitEdit = async (event: FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    setEditError(null);
    try {
      await run(
        () => api(`/users/${editing.id}`, { method: 'PATCH', body: editForm }),
        () => {
          setEditing(null);
          setNotice('تم تحديث بيانات المستخدم');
        },
      );
    } catch (err) {
      setEditError((err as Error).message);
    }
  };

  const submitPassword = async (event: FormEvent) => {
    event.preventDefault();
    if (!resetting) return;
    setResetError(null);
    try {
      await run(
        () => api(`/users/${resetting.id}/password`, { method: 'POST', body: { password: newPassword } }),
        () => {
          setResetting(null);
          setNewPassword('');
          setNotice('تم تغيير كلمة المرور');
        },
      );
    } catch (err) {
      setResetError((err as Error).message);
    }
  };

  const toggleStatus = async (record: UserRecord) => {
    setNotice(null);
    try {
      await run(() => api(`/users/${record.id}/status`, { method: 'POST', body: { isActive: !record.isActive } }));
    } catch (err) {
      setNotice((err as Error).message);
    }
  };

  return (
    <>
      <PageHeader
        title="المستخدمون"
        subtitle="حسابات الدخول وصلاحياتها: مدير النظام يرى كل شيء، والمستخدم يعمل على البيانات دون إدارة المستخدمين"
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            مستخدم جديد
          </button>
        }
      />

      {notice ? <div className="notice">{notice}</div> : null}
      {loading ? <Loading /> : null}
      {error ? <ErrorBox message={error} /> : null}

      {data ? (
        <Card padded={false}>
          {data.items.length === 0 ? (
            <EmptyState message="لا يوجد مستخدمون" />
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>الاسم</th>
                  <th>البريد الإلكتروني</th>
                  <th>الصلاحية</th>
                  <th>الحالة</th>
                  <th>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((record) => (
                  <tr key={record.id}>
                    <td className="strong">
                      {record.name}
                      {record.id === currentUser?.id ? <span className="muted"> (أنت)</span> : null}
                    </td>
                    <td className="mono" dir="ltr">
                      {record.email}
                    </td>
                    <td>
                      <Badge tone={record.role === 'admin' ? 'blue' : 'gray'}>{roleLabel(record.role)}</Badge>
                    </td>
                    <td>
                      <Badge tone={record.isActive ? 'green' : 'red'}>{record.isActive ? 'نشط' : 'موقوف'}</Badge>
                    </td>
                    <td>
                      <div className="actions">
                        <button
                          type="button"
                          className="btn btn-small"
                          onClick={() => {
                            setEditing(record);
                            setEditForm({ name: record.name, email: record.email, role: record.role });
                            setEditError(null);
                          }}
                        >
                          تعديل
                        </button>
                        <button
                          type="button"
                          className="btn btn-small"
                          onClick={() => {
                            setResetting(record);
                            setNewPassword('');
                            setResetError(null);
                          }}
                        >
                          كلمة المرور
                        </button>
                        <button
                          type="button"
                          className="btn btn-small"
                          disabled={busy}
                          onClick={() => toggleStatus(record)}
                        >
                          {record.isActive ? 'إيقاف' : 'تنشيط'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      ) : null}

      <Modal
        open={createOpen}
        title="إضافة مستخدم"
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setCreateOpen(false)}>
              إلغاء
            </button>
            <button type="submit" form="user-create-form" className="btn btn-primary" disabled={busy}>
              {busy ? 'جارٍ الحفظ…' : 'حفظ المستخدم'}
            </button>
          </>
        }
      >
        <form id="user-create-form" onSubmit={submitCreate} className="form">
          <Field label="الاسم">
            <input value={createForm.name} onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })} required />
          </Field>
          <Field label="البريد الإلكتروني">
            <input
              type="email"
              dir="ltr"
              value={createForm.email}
              onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
              required
            />
          </Field>
          <Field label="كلمة المرور" hint="8 أحرف على الأقل">
            <input
              type="password"
              dir="ltr"
              value={createForm.password}
              onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
              required
            />
          </Field>
          <Field label="الصلاحية">
            <select value={createForm.role} onChange={(e) => setCreateForm({ ...createForm, role: e.target.value as Role })}>
              <option value="user">مستخدم</option>
              <option value="admin">مدير النظام</option>
            </select>
          </Field>
          <FormError message={createError} />
        </form>
      </Modal>

      <Modal
        open={Boolean(editing)}
        title="تعديل المستخدم"
        onClose={() => setEditing(null)}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>
              إلغاء
            </button>
            <button type="submit" form="user-edit-form" className="btn btn-primary" disabled={busy}>
              {busy ? 'جارٍ الحفظ…' : 'حفظ التعديلات'}
            </button>
          </>
        }
      >
        <form id="user-edit-form" onSubmit={submitEdit} className="form">
          <Field label="الاسم">
            <input value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} required />
          </Field>
          <Field label="البريد الإلكتروني">
            <input
              type="email"
              dir="ltr"
              value={editForm.email}
              onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
              required
            />
          </Field>
          <Field label="الصلاحية">
            <select value={editForm.role} onChange={(e) => setEditForm({ ...editForm, role: e.target.value as Role })}>
              <option value="user">مستخدم</option>
              <option value="admin">مدير النظام</option>
            </select>
          </Field>
          <FormError message={editError} />
        </form>
      </Modal>

      <Modal
        open={Boolean(resetting)}
        title="تغيير كلمة المرور"
        onClose={() => setResetting(null)}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setResetting(null)}>
              إلغاء
            </button>
            <button type="submit" form="user-password-form" className="btn btn-primary" disabled={busy}>
              {busy ? 'جارٍ الحفظ…' : 'تغيير كلمة المرور'}
            </button>
          </>
        }
      >
        <form id="user-password-form" onSubmit={submitPassword} className="form">
          <Field label={`كلمة مرور جديدة لـ ${resetting?.name ?? ''}`} hint="8 أحرف على الأقل">
            <input
              type="password"
              dir="ltr"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </Field>
          <FormError message={resetError} />
        </form>
      </Modal>
    </>
  );
}
