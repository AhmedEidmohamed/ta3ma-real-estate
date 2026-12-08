import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/knex';
import { HttpError, wrap } from '../lib/http';
import { num } from '../lib/money';
import { toIsoString } from '../lib/dates';
import { insertReturningId } from '../lib/insert';

const router = Router();

const projectSchema = z.object({
  name: z.string().trim().min(2, 'اسم المشروع مطلوب'),
  city: z.string().trim().max(120).optional().nullable(),
  address: z.string().trim().max(255).optional().nullable(),
  status: z.enum(['active', 'completed', 'on_hold']).optional(),
  description: z.string().trim().max(2000).optional().nullable(),
});

router.get(
  '/',
  wrap(async (_req, res) => {
    const projects = await db('projects').orderBy('id', 'desc');
    const counts = await db('units')
      .select('project_id', 'status')
      .count('* as total')
      .groupBy('project_id', 'status');

    const byProject = new Map<number, { total: number; available: number; reserved: number; sold: number }>();
    for (const row of counts as any[]) {
      const entry = byProject.get(row.project_id) ?? { total: 0, available: 0, reserved: 0, sold: 0 };
      const count = num(row.total);
      entry.total += count;
      if (row.status === 'available') entry.available += count;
      if (row.status === 'reserved') entry.reserved += count;
      if (row.status === 'sold') entry.sold += count;
      byProject.set(row.project_id, entry);
    }

    res.json({
      items: projects.map((project: any) => ({
        id: project.id,
        name: project.name,
        city: project.city ?? null,
        address: project.address ?? null,
        status: project.status,
        description: project.description ?? null,
        createdAt: toIsoString(project.created_at),
        unitCounts: byProject.get(project.id) ?? { total: 0, available: 0, reserved: 0, sold: 0 },
      })),
    });
  }),
);

router.post(
  '/',
  wrap(async (req, res) => {
    const data = projectSchema.parse(req.body);
    const id = await insertReturningId(db, 'projects', {
      name: data.name,
      city: data.city ?? null,
      address: data.address ?? null,
      status: data.status ?? 'active',
      description: data.description ?? null,
    });
    const project = await db('projects').where({ id }).first();
    res.status(201).json({ project: { ...project, id: Number(id) } });
  }),
);

router.patch(
  '/:id',
  wrap(async (req, res) => {
    const id = Number(req.params.id);
    const data = projectSchema.partial().parse(req.body);
    const existing = await db('projects').where({ id }).first();
    if (!existing) throw new HttpError(404, 'المشروع غير موجود');
    await db('projects').where({ id }).update({
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.city !== undefined ? { city: data.city } : {}),
      ...(data.address !== undefined ? { address: data.address } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
    });
    res.json({ project: await db('projects').where({ id }).first() });
  }),
);

router.get(
  '/:id',
  wrap(async (req, res) => {
    const id = Number(req.params.id);
    const project = await db('projects').where({ id }).first();
    if (!project) throw new HttpError(404, 'المشروع غير موجود');
    const units = await db('units').where({ project_id: id }).orderBy('code');
    res.json({ project, units });
  }),
);

export default router;
