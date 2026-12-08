import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/knex';
import { HttpError, wrap } from '../lib/http';
import { serializeUnit } from '../lib/serialize';
import { insertReturningId } from '../lib/insert';

const router = Router();

const unitSchema = z.object({
  projectId: z.number().int().positive('المشروع مطلوب'),
  code: z.string().trim().min(1, 'كود الوحدة مطلوب'),
  type: z.string().trim().min(1, 'نوع الوحدة مطلوب'),
  areaSqm: z.number().positive('المساحة يجب أن تكون أكبر من صفر'),
  price: z.number().positive('السعر يجب أن يكون أكبر من صفر'),
  status: z.enum(['available', 'reserved', 'sold']).optional(),
  floor: z.number().int().optional().nullable(),
  bedrooms: z.number().int().optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
});

router.get(
  '/',
  wrap(async (req, res) => {
    const projectId = req.query.projectId ? Number(req.query.projectId) : undefined;
    const status = typeof req.query.status === 'string' && req.query.status ? req.query.status : undefined;
    const search = typeof req.query.search === 'string' && req.query.search.trim() ? req.query.search.trim() : undefined;

    const query = db('units as u')
      .join('projects as p', 'p.id', 'u.project_id')
      .select('u.*', 'p.name as project_name')
      .orderBy('u.id', 'desc');

    if (projectId) query.where('u.project_id', projectId);
    if (status) query.where('u.status', status);
    if (search) {
      query.where((builder) => {
        builder.where('u.code', 'like', `%${search}%`).orWhere('p.name', 'like', `%${search}%`);
      });
    }

    const rows = await query;
    res.json({ items: rows.map(serializeUnit), total: rows.length });
  }),
);

router.get(
  '/:id',
  wrap(async (req, res) => {
    const id = Number(req.params.id);
    const row = await db('units as u')
      .join('projects as p', 'p.id', 'u.project_id')
      .select('u.*', 'p.name as project_name')
      .where('u.id', id)
      .first();
    if (!row) throw new HttpError(404, 'الوحدة غير موجودة');
    res.json({ unit: serializeUnit(row) });
  }),
);

router.post(
  '/',
  wrap(async (req, res) => {
    const data = unitSchema.parse(req.body);
    const project = await db('projects').where({ id: data.projectId }).first();
    if (!project) throw new HttpError(400, 'المشروع غير موجود');

    const duplicate = await db('units').where({ project_id: data.projectId, code: data.code }).first();
    if (duplicate) throw new HttpError(409, 'يوجد وحدة بنفس الكود في هذا المشروع');

    const id = await insertReturningId(db, 'units', {
      project_id: data.projectId,
      code: data.code,
      type: data.type,
      area_sqm: data.areaSqm,
      price: data.price,
      status: data.status ?? 'available',
      floor: data.floor ?? null,
      bedrooms: data.bedrooms ?? null,
      notes: data.notes ?? null,
    });

    const row = await db('units as u')
      .join('projects as p', 'p.id', 'u.project_id')
      .select('u.*', 'p.name as project_name')
      .where('u.id', id)
      .first();
    res.status(201).json({ unit: serializeUnit(row) });
  }),
);

router.patch(
  '/:id',
  wrap(async (req, res) => {
    const id = Number(req.params.id);
    const data = unitSchema.partial().omit({ projectId: true }).parse(req.body);
    const existing = await db('units').where({ id }).first();
    if (!existing) throw new HttpError(404, 'الوحدة غير موجودة');

    await db('units')
      .where({ id })
      .update({
        ...(data.code !== undefined ? { code: data.code } : {}),
        ...(data.type !== undefined ? { type: data.type } : {}),
        ...(data.areaSqm !== undefined ? { area_sqm: data.areaSqm } : {}),
        ...(data.price !== undefined ? { price: data.price } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.floor !== undefined ? { floor: data.floor } : {}),
        ...(data.bedrooms !== undefined ? { bedrooms: data.bedrooms } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
        updated_at: db.fn.now(),
      });

    const row = await db('units as u')
      .join('projects as p', 'p.id', 'u.project_id')
      .select('u.*', 'p.name as project_name')
      .where('u.id', id)
      .first();
    res.json({ unit: serializeUnit(row) });
  }),
);

export default router;
