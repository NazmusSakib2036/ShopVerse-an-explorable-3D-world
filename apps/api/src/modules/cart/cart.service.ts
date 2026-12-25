import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { AddToCartInput, CartDto } from '@shopverse/shared-types';
import { PrismaService } from '../../prisma/prisma.service';
import { CouponsService } from '../coupons/coupons.service';

@Injectable()
export class CartService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly coupons: CouponsService,
  ) {}

  private async ensureCart(userId: string) {
    let cart = await this.prisma.cart.findUnique({ where: { userId } });
    if (!cart) {
      cart = await this.prisma.cart.create({ data: { userId } });
    }
    return cart;
  }

  async getCart(userId: string): Promise<CartDto> {
    const cart = await this.ensureCart(userId);
    const full = await this.prisma.cart.findUniqueOrThrow({
      where: { id: cart.id },
      include: {
        coupon: true,
        items: {
          orderBy: { createdAt: 'asc' },
          include: {
            product: { select: { id: true, slug: true, nameEn: true, nameBn: true } },
            variant: { include: { inventory: true } },
          },
        },
      },
    });

    const items = full.items.map((item) => {
      const unitPrice = Number(item.variant.price);
      const stockAvailable = Math.max(
        0,
        (item.variant.inventory?.quantityOnHand ?? 0) - (item.variant.inventory?.quantityReserved ?? 0),
      );
      return {
        id: item.id,
        productId: item.productId,
        productSlug: item.product.slug,
        productNameEn: item.product.nameEn,
        productNameBn: item.product.nameBn,
        variantId: item.variantId,
        variantTitle: item.variant.title,
        sku: item.variant.sku,
        unitPrice,
        quantity: item.quantity,
        lineTotal: Math.round(unitPrice * item.quantity * 100) / 100,
        stockAvailable,
        colorHex: ((item.variant.attributes as Record<string, unknown>)?.color as string | undefined) ?? null,
      };
    });

    const subtotal = Math.round(items.reduce((s, i) => s + i.lineTotal, 0) * 100) / 100;
    let discountTotal = 0;
    let appliedCouponCode: string | null = null;

    if (full.coupon && subtotal > 0) {
      try {
        const evaluated = await this.coupons.evaluate(full.coupon.code, subtotal, userId);
        discountTotal = evaluated.discountAmount;
        appliedCouponCode = evaluated.code;
      } catch {
        // Detach invalid coupon automatically if cart dropped below min order
        await this.prisma.cart.update({ where: { id: cart.id }, data: { couponId: null } });
      }
    }

    return {
      id: full.id,
      items,
      subtotal,
      discountTotal,
      appliedCouponCode,
      itemCount: items.reduce((s, i) => s + i.quantity, 0),
    };
  }

  async addItem(userId: string, input: AddToCartInput): Promise<CartDto> {
    const variant = await this.prisma.productVariant.findFirst({
      where: { id: input.variantId, productId: input.productId, isActive: true },
      include: { inventory: true, product: { select: { status: true } } },
    });
    if (!variant || variant.product.status !== 'ACTIVE') {
      throw new NotFoundException('Product variant not available');
    }

    const available = Math.max(
      0,
      (variant.inventory?.quantityOnHand ?? 0) - (variant.inventory?.quantityReserved ?? 0),
    );
    const cart = await this.ensureCart(userId);
    const existing = await this.prisma.cartItem.findUnique({
      where: { cartId_variantId: { cartId: cart.id, variantId: input.variantId } },
    });
    const nextQty = (existing?.quantity ?? 0) + input.quantity;
    if (nextQty > available) {
      throw new BadRequestException(`Only ${available} item(s) available in stock`);
    }

    await this.prisma.cartItem.upsert({
      where: { cartId_variantId: { cartId: cart.id, variantId: input.variantId } },
      update: { quantity: nextQty },
      create: {
        cartId: cart.id,
        productId: input.productId,
        variantId: input.variantId,
        quantity: input.quantity,
      },
    });

    return this.getCart(userId);
  }

  async updateItem(userId: string, itemId: string, quantity: number): Promise<CartDto> {
    const cart = await this.ensureCart(userId);
    const item = await this.prisma.cartItem.findFirst({
      where: { id: itemId, cartId: cart.id },
      include: { variant: { include: { inventory: true } } },
    });
    if (!item) throw new NotFoundException('Cart item not found');

    const available = Math.max(
      0,
      (item.variant.inventory?.quantityOnHand ?? 0) - (item.variant.inventory?.quantityReserved ?? 0),
    );
    if (quantity > available) {
      throw new BadRequestException(`Only ${available} item(s) available in stock`);
    }

    await this.prisma.cartItem.update({ where: { id: item.id }, data: { quantity } });
    return this.getCart(userId);
  }

  async removeItem(userId: string, itemId: string): Promise<CartDto> {
    const cart = await this.ensureCart(userId);
    await this.prisma.cartItem.deleteMany({ where: { id: itemId, cartId: cart.id } });
    return this.getCart(userId);
  }

  async mergeGuestItems(userId: string, items: AddToCartInput[]): Promise<CartDto> {
    for (const item of items) {
      try {
        await this.addItem(userId, item);
      } catch {
        // Skip items that are out of stock or deleted during guest merge
      }
    }
    return this.getCart(userId);
  }

  async applyCoupon(userId: string, code: string): Promise<CartDto> {
    const current = await this.getCart(userId);
    const evaluated = await this.coupons.evaluate(code, current.subtotal, userId);
    await this.prisma.cart.update({
      where: { id: current.id },
      data: { couponId: evaluated.couponId },
    });
    return this.getCart(userId);
  }

  async removeCoupon(userId: string): Promise<CartDto> {
    const cart = await this.ensureCart(userId);
    await this.prisma.cart.update({ where: { id: cart.id }, data: { couponId: null } });
    return this.getCart(userId);
  }
}
