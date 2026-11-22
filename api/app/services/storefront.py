import hashlib
import uuid
from decimal import Decimal
from typing import Any

from sqlalchemy.orm import Session

from ..models.entities import (
    Cart,
    CartItem,
    Inventory,
    Order,
    OrderItem,
    ProductVariant,
)
from ..models.storefront import CartItemInput, CheckoutInput, ProductQuery, QuantityInput
from .database import DatabaseService, product_payload


class StorefrontError(Exception):
    status_code = 400


class StorefrontNotFound(StorefrontError):
    status_code = 404


class StockConflict(StorefrontError):
    status_code = 409


class EmptyCart(StorefrontError):
    status_code = 400


class PaymentUnavailable(StorefrontError):
    status_code = 503


class StorefrontService:
    @staticmethod
    def list_products(session: Session, query: ProductQuery) -> dict[str, Any]:
        values = query.model_dump()
        values["color_names"] = values.pop("color_name")
        records, total = DatabaseService.fetch_catalog(session, **values)
        next_offset = query.offset + query.limit if query.offset + query.limit < total else None
        return {"items": records, "totalCount": total, "nextOffset": next_offset}

    @staticmethod
    def get_product(session: Session, slug: str) -> dict[str, Any]:
        product = DatabaseService.fetch_product_by_slug(session, slug)
        if product is None:
            raise StorefrontNotFound("المنتج غير موجود")
        return product

    @staticmethod
    def _cart_payload(cart: Cart) -> dict[str, Any]:
        items: list[dict[str, Any]] = []
        for line in sorted(cart.items, key=lambda item: item.id):
            variant = line.variant
            product = variant.product
            color = variant.color
            unit_price = int(variant.price)
            items.append(
                {
                    "itemKey": str(line.id),
                    "product": {
                        "id": product.catalog_key,
                        "slug": product.slug,
                        "nameEn": product.name_en,
                        "nameAr": product.name_ar,
                        "image": product_payload(product)["image"],
                        "imageAlt": product.image_alt,
                        "price": unit_price,
                    },
                    "selectedColor": {
                        "name": color.name,
                        "nameAr": color.name_ar,
                        "hex": color.hex_code or "#777777",
                        "bg": color.background or "",
                    },
                    "selectedSize": variant.size,
                    "quantity": line.quantity,
                    "unitPrice": unit_price,
                    "lineTotal": unit_price * line.quantity,
                }
            )
        return {
            "items": items,
            "totalItems": sum(item["quantity"] for item in items),
            "subtotal": sum(item["lineTotal"] for item in items),
        }

    @staticmethod
    def _resolve_cart(session: Session, token: str | None) -> tuple[str, Cart]:
        token, cart = DatabaseService.resolve_guest_cart(session, token)
        loaded_cart = DatabaseService.load_cart(session, cart.id)
        if loaded_cart is None:
            raise RuntimeError("The guest cart could not be loaded after it was resolved")
        return token, loaded_cart

    @staticmethod
    def get_cart(session: Session, token: str | None) -> tuple[str, dict[str, Any]]:
        with session.begin():
            resolved_token, cart = StorefrontService._resolve_cart(session, token)
            result = StorefrontService._cart_payload(cart)
        return resolved_token, result

    @staticmethod
    def add_cart_item(
        session: Session,
        token: str | None,
        item: CartItemInput,
    ) -> tuple[str, dict[str, Any]]:
        with session.begin():
            resolved_token, cart = StorefrontService._resolve_cart(session, token)
            variant = DatabaseService.find_variant(
                session,
                item.product_id,
                item.color_name,
                item.size,
                lock=True,
            )
            if variant is None:
                raise StorefrontNotFound("اللون أو المقاس غير متوفر")
            inventory = DatabaseService.find_inventory(session, variant.id, lock=True)
            existing = DatabaseService.find_cart_item_by_variant(
                session,
                cart.id,
                variant.id,
                lock=True,
            )
            next_quantity = item.quantity + (existing.quantity if existing else 0)
            if inventory is None or next_quantity > inventory.quantity_on_hand or next_quantity > 20:
                raise StockConflict("المقاس غير متوفر بالكمية المطلوبة")
            if existing:
                existing.quantity = next_quantity
            else:
                session.add(CartItem(cart_id=cart.id, variant_id=variant.id, quantity=item.quantity))
            session.flush()
            refreshed_cart = DatabaseService.load_cart(session, cart.id)
            if refreshed_cart is None:
                raise RuntimeError("The updated cart could not be reloaded")
            result = StorefrontService._cart_payload(refreshed_cart)
        return resolved_token, result

    @staticmethod
    def update_cart_item(
        session: Session,
        token: str | None,
        item_key: str,
        quantity: QuantityInput,
    ) -> tuple[str, dict[str, Any]]:
        with session.begin():
            resolved_token, cart = StorefrontService._resolve_cart(session, token)
            try:
                item_id = int(item_key)
            except ValueError as error:
                raise StorefrontNotFound("عنصر الحقيبة غير موجود") from error
            line = DatabaseService.find_cart_item(
                session,
                cart.id,
                item_id,
                lock=True,
            )
            if line is None:
                raise StorefrontNotFound("عنصر الحقيبة غير موجود")
            variant = DatabaseService.find_variant_by_id(session, line.variant_id, lock=True)
            inventory = DatabaseService.find_inventory(session, line.variant_id, lock=True)
            if variant is None or not variant.is_active or inventory is None or quantity.quantity > inventory.quantity_on_hand:
                raise StockConflict("المقاس غير متوفر بالكمية المطلوبة")
            line.quantity = quantity.quantity
            session.flush()
            refreshed_cart = DatabaseService.load_cart(session, cart.id)
            if refreshed_cart is None:
                raise RuntimeError("The updated cart could not be reloaded")
            result = StorefrontService._cart_payload(refreshed_cart)
        return resolved_token, result

    @staticmethod
    def remove_cart_item(
        session: Session,
        token: str | None,
        item_key: str,
    ) -> tuple[str, dict[str, Any]]:
        with session.begin():
            resolved_token, cart = StorefrontService._resolve_cart(session, token)
            try:
                item_id = int(item_key)
            except ValueError as error:
                raise StorefrontNotFound("عنصر الحقيبة غير موجود") from error
            line = DatabaseService.find_cart_item(session, cart.id, item_id, lock=True)
            if line is None:
                raise StorefrontNotFound("عنصر الحقيبة غير موجود")
            session.delete(line)
            session.flush()
            refreshed_cart = DatabaseService.load_cart(session, cart.id)
            if refreshed_cart is None:
                raise RuntimeError("The updated cart could not be reloaded")
            result = StorefrontService._cart_payload(refreshed_cart)
        return resolved_token, result

    @staticmethod
    def _order_payload(order: Order) -> dict[str, Any]:
        items = []
        for item in order.items:
            variant = item.variant
            color = variant.color
            unit_price = int(item.unit_price)
            items.append(
                {
                    "itemKey": str(item.id),
                    "product": {
                        "id": variant.product.catalog_key,
                        "slug": item.product_slug,
                        "nameEn": item.product_name,
                        "nameAr": item.product_name_ar,
                        "image": item.product_image,
                        "imageAlt": item.image_alt,
                        "price": unit_price,
                    },
                    "selectedColor": {
                        "name": color.name,
                        "nameAr": color.name_ar,
                        "hex": color.hex_code or "#777777",
                        "bg": color.background or "",
                    },
                    "selectedSize": item.size,
                    "quantity": item.quantity,
                    "unitPrice": unit_price,
                    "lineTotal": unit_price * item.quantity,
                }
            )
        return {
            "id": order.order_number,
            "status": order.status,
            "paymentMethod": order.payment_method,
            "paymentStatus": order.payment_status,
            "delivery": {
                "fullName": order.customer_name,
                "phone": order.customer_phone,
                "governorate": order.shipping_city,
                "address": order.shipping_address,
                "notes": order.shipping_notes,
            },
            "items": items,
            "subtotal": int(order.subtotal),
            "shipping": int(order.shipping_fee),
            "total": int(order.total),
        }

    @staticmethod
    def checkout(
        session: Session,
        token: str | None,
        checkout: CheckoutInput,
        idempotency_key: str,
    ) -> tuple[str, dict[str, Any]]:
        if checkout.payment_method != "cod":
            raise PaymentUnavailable("الدفع الإلكتروني غير متاح حالياً")

        with session.begin():
            resolved_token, cart = StorefrontService._resolve_cart(session, token)
            scoped_idempotency_key = hashlib.sha256(
                f"{cart.user_id}:{idempotency_key}".encode("utf-8")
            ).hexdigest()
            existing_order = DatabaseService.order_by_idempotency_key(
                session,
                cart.user_id,
                scoped_idempotency_key,
            )
            if existing_order is not None:
                return resolved_token, StorefrontService._order_payload(existing_order)

            cart = DatabaseService.load_cart_for_checkout(session, cart.id)
            if cart is None or not cart.items:
                raise EmptyCart("حقيبتك فارغة")

            locked_items: list[tuple[CartItem, ProductVariant, Inventory]] = []
            for line in sorted(cart.items, key=lambda item: item.variant_id):
                variant = DatabaseService.find_variant_by_id(
                    session,
                    line.variant_id,
                    lock=True,
                    include_product_images=True,
                )
                inventory = DatabaseService.find_inventory(session, line.variant_id, lock=True)
                if (
                    variant is None
                    or not variant.is_active
                    or not variant.product.is_active
                    or inventory is None
                    or inventory.quantity_on_hand < line.quantity
                ):
                    name = variant.product.name_ar if variant else "المنتج"
                    raise StockConflict(f"المقاس غير متوفر: {name}")
                locked_items.append((line, variant, inventory))

            subtotal = sum(
                (variant.price * line.quantity for line, variant, _ in locked_items),
                start=Decimal("0.00"),
            )
            delivery = checkout.delivery
            order = Order(
                user_id=cart.user_id,
                order_number=f"H4-{uuid.uuid4().hex[:12].upper()}",
                idempotency_key=scoped_idempotency_key,
                payment_method="cod",
                customer_name=delivery.full_name,
                customer_phone=delivery.phone,
                shipping_address=delivery.address,
                shipping_city=delivery.governorate,
                shipping_country="Egypt",
                shipping_notes=delivery.notes,
                subtotal=subtotal,
                shipping_fee=Decimal("0.00"),
                total=subtotal,
                status="confirmed",
                payment_status="cod",
            )
            for line, variant, inventory in locked_items:
                product = variant.product
                images = sorted(product.images, key=lambda image: image.sort_order)
                order.items.append(
                    OrderItem(
                        product_id=product.id,
                        variant_id=variant.id,
                        product_name=product.name_en,
                        product_name_ar=product.name_ar,
                        product_slug=product.slug,
                        product_image=images[0].image_url if images else "",
                        image_alt=product.image_alt,
                        sku=variant.sku,
                        size=variant.size,
                        color_id=variant.color_id,
                        fabric=product.fabric,
                        quantity=line.quantity,
                        unit_price=variant.price,
                        variant=variant,
                    )
                )
                inventory.quantity_on_hand -= line.quantity
            session.add(order)
            cart.items.clear()
            session.flush()
            result = StorefrontService._order_payload(order)
        return resolved_token, result

    @staticmethod
    def get_order(
        session: Session,
        token: str | None,
        order_number: str,
    ) -> dict[str, Any]:
        user_id = DatabaseService.session_user_id(session, token)
        if user_id is None:
            raise StorefrontNotFound("الطلب غير موجود")
        order = DatabaseService.order_for_user(session, user_id, order_number.upper())
        if order is None:
            raise StorefrontNotFound("الطلب غير موجود")
        return StorefrontService._order_payload(order)

    @staticmethod
    def get_orders(session: Session, token: str | None) -> list[dict[str, Any]]:
        user_id = DatabaseService.session_user_id(session, token)
        if user_id is None:
            return []
        orders = DatabaseService.orders_for_user(session, user_id)
        return [StorefrontService._order_payload(order) for order in orders]
