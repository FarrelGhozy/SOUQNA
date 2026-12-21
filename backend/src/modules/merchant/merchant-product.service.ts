import { Prisma, ProductStatus } from '@prisma/client';
import { Errors } from '../../lib/errors.js';
import { slugify } from '../../utils/slug.js';
import { merchantRepository } from './merchant.repository.js';
import { merchantStoreService } from './merchant-store.service.js';

export type EditableProductStatus = 'DRAFT' | 'PUBLISHED' | 'HIDDEN';

export interface CreateProductInput {
  categoryId: string;
  name: string;
  description: string;
  status?: EditableProductStatus;
  variants: Array<{
    label: string;
    price: number;
    stockQuantity: number;
    sku?: string;
  }>;
  images?: Array<{
    imageUrl: string;
    sortOrder?: number;
  }>;
}

export interface UpdateProductInput {
  categoryId?: string;
  name?: string;
  description?: string;
  status?: EditableProductStatus;
  imageUrl?: string;
  images?: Array<{
    imageUrl: string;
    sortOrder?: number;
  }>;
}

export interface AddVariantInput {
  label: string;
  price: number;
  stockQuantity: number;
  sku?: string;
}

export interface UpdateVariantInput {
  label?: string;
  price?: number;
  stockQuantity?: number;
  sku?: string;
  isActive?: boolean;
}

export class MerchantProductService {
  async getProducts(userId: string) {
    const store = await merchantStoreService.requireOwnedStore(userId);
    const products = await merchantRepository.findProductsByStoreId(store.id);

    return products.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      description: p.description,
      status: p.status,
      category: {
        id: p.category.id,
        name: p.category.name,
      },
      images: p.images.map((img) => ({
        id: img.id,
        image_url: img.imageUrl,
        sort_order: img.sortOrder,
      })),
      variants: p.variants.map((v) => ({
        id: v.id,
        label: v.label,
        sku: v.sku,
        price: Number(v.price),
        stock_quantity: v.stockQuantity,
        is_active: v.isActive,
      })),
    }));
  }

  async createProduct(userId: string, input: CreateProductInput) {
    const store = await merchantStoreService.requireOwnedStore(userId);

    let baseSlug = slugify(input.name);
    if (!baseSlug) {
      baseSlug = 'produk-' + Math.random().toString(36).substring(2, 6);
    }

    let slug = baseSlug;
    let counter = 1;
    while (await merchantRepository.findProductBySlug(slug)) {
      slug = `${baseSlug}-${counter}`;
      counter++;
    }

    const product = await merchantRepository.runTransaction(async (tx) => {
      const prod = await tx.product.create({
        data: {
          storeId: store.id,
          categoryId: input.categoryId,
          name: input.name.trim(),
          slug,
          description: input.description.trim(),
          status: input.status || ProductStatus.DRAFT,
        },
      });

      if (input.variants && input.variants.length > 0) {
        for (const v of input.variants) {
          await tx.productVariant.create({
            data: {
              productId: prod.id,
              label: v.label.trim(),
              price: new Prisma.Decimal(v.price),
              stockQuantity: v.stockQuantity,
              sku: v.sku?.trim() || null,
            },
          });
        }
      }

      if (input.images && input.images.length > 0) {
        for (let i = 0; i < input.images.length; i++) {
          const img = input.images[i]!;
          await tx.productImage.create({
            data: {
              productId: prod.id,
              imageUrl: img.imageUrl.trim(),
              sortOrder: img.sortOrder ?? i,
            },
          });
        }
      }

      return prod;
    });

    return {
      id: product.id,
      name: product.name,
      slug: product.slug,
      status: product.status,
    };
  }

  async updateProduct(userId: string, productId: string, input: UpdateProductInput) {
    const store = await merchantStoreService.requireOwnedStore(userId);
    const product = await merchantRepository.findProductById(productId);

    if (!product || product.storeId !== store.id) {
      throw Errors.notFound('Produk tidak ditemukan di gerai toko Anda.');
    }

    const updateData: Prisma.ProductUncheckedUpdateInput = {};
    if (input.categoryId !== undefined) updateData.categoryId = input.categoryId;
    if (input.name !== undefined) updateData.name = input.name.trim();
    if (input.description !== undefined) updateData.description = input.description.trim();
    if (input.status !== undefined) updateData.status = input.status;

    const hasImageUpdate = input.images !== undefined || input.imageUrl !== undefined;
    const nextImages =
      input.images !== undefined
        ? input.images
            .map((img, idx) => ({ imageUrl: img.imageUrl.trim(), sortOrder: img.sortOrder ?? idx }))
            .filter((img) => img.imageUrl.length > 0)
        : input.imageUrl !== undefined && input.imageUrl.trim().length > 0
          ? [{ imageUrl: input.imageUrl.trim(), sortOrder: 0 }]
          : [];

    const updated = await merchantRepository.runTransaction(async (tx) => {
      const prod = await tx.product.update({
        where: { id: productId },
        data: updateData,
      });

      if (hasImageUpdate) {
        await tx.productImage.deleteMany({ where: { productId } });
        if (nextImages.length > 0) {
          await tx.productImage.createMany({
            data: nextImages.map((img, idx) => ({
              productId,
              imageUrl: img.imageUrl,
              sortOrder: img.sortOrder ?? idx,
            })),
          });
        }
      }

      const savedImages = await tx.productImage.findMany({
        where: { productId },
        orderBy: { sortOrder: 'asc' },
      });

      return { prod, savedImages };
    });

    return {
      id: updated.prod.id,
      name: updated.prod.name,
      status: updated.prod.status,
      images: updated.savedImages.map((img) => ({
        id: img.id,
        image_url: img.imageUrl,
        sort_order: img.sortOrder,
      })),
    };
  }

  async deleteProduct(userId: string, productId: string) {
    const store = await merchantStoreService.requireOwnedStore(userId);
    const product = await merchantRepository.findProductWithOrderItems(productId);

    if (!product || product.storeId !== store.id) {
      throw Errors.notFound('Produk tidak ditemukan di gerai toko Anda.');
    }

    if (product.orderItems.length > 0) {
      await merchantRepository.updateProductById(productId, {
        status: ProductStatus.HIDDEN,
      });
      return { success: true, message: 'Produk disembunyikan karena memiliki riwayat transaksi.' };
    }

    await merchantRepository.deleteProductById(productId);
    return { success: true, message: 'Produk berhasil dihapus.' };
  }

  async addVariant(userId: string, productId: string, input: AddVariantInput) {
    const store = await merchantStoreService.requireOwnedStore(userId);
    const product = await merchantRepository.findProductById(productId);

    if (!product || product.storeId !== store.id) {
      throw Errors.notFound('Produk tidak ditemukan di gerai Anda.');
    }

    const variant = await merchantRepository.createVariant({
      productId,
      label: input.label.trim(),
      price: new Prisma.Decimal(input.price),
      stockQuantity: input.stockQuantity,
      sku: input.sku?.trim() || null,
    });

    return {
      id: variant.id,
      label: variant.label,
      price: Number(variant.price),
      stock_quantity: variant.stockQuantity,
    };
  }

  async updateVariant(userId: string, variantId: string, input: UpdateVariantInput) {
    const store = await merchantStoreService.requireOwnedStore(userId);
    const variant = await merchantRepository.findVariantWithProduct(variantId);

    if (!variant || variant.product.storeId !== store.id) {
      throw Errors.notFound('Varian produk tidak ditemukan di gerai Anda.');
    }

    const updateData: Prisma.ProductVariantUpdateInput = {};
    if (input.label !== undefined) updateData.label = input.label.trim();
    if (input.price !== undefined) updateData.price = new Prisma.Decimal(input.price);
    if (input.stockQuantity !== undefined) updateData.stockQuantity = input.stockQuantity;
    if (input.sku !== undefined) updateData.sku = input.sku?.trim() || null;
    if (input.isActive !== undefined) updateData.isActive = input.isActive;

    const updated = await merchantRepository.updateVariantById(variantId, updateData);

    return {
      id: updated.id,
      label: updated.label,
      price: Number(updated.price),
      stock_quantity: updated.stockQuantity,
      is_active: updated.isActive,
    };
  }
}

export const merchantProductService = new MerchantProductService();
