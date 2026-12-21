import type { Prisma } from '@prisma/client';
import { Errors } from '../../lib/errors.js';
import { slugify } from '../../utils/slug.js';
import { adminRepository } from './admin.repository.js';

export interface CreateCategoryInput {
  name: string;
  description?: string;
}

export interface UpdateCategoryInput {
  name?: string;
  description?: string;
  isActive?: boolean;
}

function mapAdminCategory(cat: {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
  _count?: { products: number };
}) {
  return {
    id: cat.id,
    name: cat.name,
    slug: cat.slug,
    description: cat.description,
    is_active: cat.isActive,
    ...(cat._count ? { product_count: cat._count.products } : {}),
  };
}

export class AdminCategoryService {
  async getCategories() {
    const categories = await adminRepository.findCategories();
    return categories.map(mapAdminCategory);
  }

  async createCategory(adminUserId: string, input: CreateCategoryInput) {
    const name = input.name.trim();
    if (name.length < 2) {
      throw Errors.validation('Nama kategori minimal 2 karakter.');
    }

    let baseSlug = slugify(name);
    if (!baseSlug) {
      baseSlug = `kategori-${Math.random().toString(36).slice(2, 6)}`;
    }

    let slug = baseSlug;
    let counter = 1;
    while (await adminRepository.findCategoryBySlug(slug)) {
      slug = `${baseSlug}-${counter}`;
      counter++;
    }

    const created = await adminRepository.runTransaction(async (tx) => {
      const cat = await tx.category.create({
        data: {
          name,
          slug,
          description: input.description?.trim() || null,
          isActive: true,
        },
        include: {
          _count: { select: { products: true } },
        },
      });

      await tx.adminAuditLog.create({
        data: {
          adminUserId,
          action: 'create_category',
          targetType: 'category',
          targetId: cat.id,
          metadata: JSON.stringify({ name: cat.name, slug: cat.slug }),
        },
      });

      return cat;
    });

    return mapAdminCategory(created);
  }

  async updateCategory(adminUserId: string, categoryId: string, input: UpdateCategoryInput) {
    const existing = await adminRepository.findCategoryById(categoryId);
    if (!existing) {
      throw Errors.notFound('Kategori tidak ditemukan.');
    }

    const updateData: Prisma.CategoryUpdateInput = {};
    if (input.name !== undefined) {
      const trimmed = input.name.trim();
      if (trimmed.length < 2) {
        throw Errors.validation('Nama kategori minimal 2 karakter.');
      }
      updateData.name = trimmed;
    }
    if (input.description !== undefined) {
      updateData.description = input.description.trim() || null;
    }
    if (input.isActive !== undefined) {
      updateData.isActive = input.isActive;
    }

    if (Object.keys(updateData).length === 0) {
      return mapAdminCategory(existing);
    }

    const updated = await adminRepository.runTransaction(async (tx) => {
      const cat = await tx.category.update({
        where: { id: categoryId },
        data: updateData,
        include: {
          _count: { select: { products: true } },
        },
      });

      await tx.adminAuditLog.create({
        data: {
          adminUserId,
          action: 'update_category',
          targetType: 'category',
          targetId: cat.id,
          metadata: JSON.stringify(updateData),
        },
      });

      return cat;
    });

    return mapAdminCategory(updated);
  }

  async deleteCategory(adminUserId: string, categoryId: string) {
    const existing = await adminRepository.findCategoryById(categoryId);
    if (!existing) {
      throw Errors.notFound('Kategori tidak ditemukan.');
    }

    const updated = await adminRepository.runTransaction(async (tx) => {
      const cat = await tx.category.update({
        where: { id: categoryId },
        data: { isActive: false },
        include: {
          _count: { select: { products: true } },
        },
      });

      await tx.adminAuditLog.create({
        data: {
          adminUserId,
          action: 'deactivate_category',
          targetType: 'category',
          targetId: cat.id,
          metadata: JSON.stringify({ is_active: false, name: cat.name }),
        },
      });

      return cat;
    });

    return mapAdminCategory(updated);
  }
}

export const adminCategoryService = new AdminCategoryService();
