"""Order service layer.

Implements checkout and order retrieval. Checkout validates the cart against
live variant/inventory state under row locks, creates an order with inventory
decrements and cart clearing in a single transaction, and supports
user-scoped idempotency keys to make retries safe.
"""

import hashlib
import uuid
from decimal import Decimal
from typing import Any

from sqlalchemy.orm import Session

from ..database.database import H404dyDB
from ..database.entities import CartItem, Inventory, Order, OrderItem, ProductVariant
from ..models.order import CheckoutInput
from .commerce_errors import CommerceNotFound, EmptyCart, PaymentUnavailable, StockConflict


class OrderService:
    """Stateless service for checkout and order retrieval."""

    @staticmethod
    def _order_payload(order: Order) -> dict[str, Any]:
        """Build the API payload for an order.

        Args:
            order: The order entity, with items and their variant/color
                relations loaded.

        Returns:
            A dict containing order identifiers, statuses, delivery details,
            line items and monetary totals in integer minor units.
        """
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
        user_id: int,
        checkout: CheckoutInput,
        idempotency_key: str,
    ) -> dict[str, Any]:
        """Create an order from the user's cart (cash on delivery only).

        The idempotency key is scoped per user via SHA-256; a repeat request
        with the same key returns the previously created order. Otherwise the
        cart and its lines are loaded with row locks, each variant and its
        inventory are validated, and an order plus its items are written while
        inventory is decremented and the cart cleared. The whole operation is
        one transaction: it commits on success and rolls back on any error.

        Args:
            session: The active database session.
            user_id: The ordering user.
            checkout: Delivery details and the selected payment method.
            idempotency_key: Client or generated key used to de-duplicate
                retries.

        Returns:
            The created or previously created order payload.

        Raises:
            PaymentUnavailable: If the payment method is not ``"cod"``.
            EmptyCart: If the cart has no items.
            StockConflict: If a variant is inactive, its product is inactive,
                or inventory is insufficient.
        """
        if checkout.payment_method != "cod":
            raise PaymentUnavailable("الدفع الإلكتروني غير متاح حالياً")

        try:
            cart = H404dyDB.get_or_create_user_cart(session, user_id)
            scoped_idempotency_key = hashlib.sha256(f"{cart.user_id}:{idempotency_key}".encode("utf-8")).hexdigest()
            existing_order = H404dyDB.order_by_idempotency_key(
                session,
                cart.user_id,
                scoped_idempotency_key,
            )
            if existing_order is not None:
                return OrderService._order_payload(existing_order)

            cart = H404dyDB.load_cart_for_checkout(session, cart.id)
            if cart is None or not cart.items:
                raise EmptyCart("حقيبتك فارغة")

            locked_items: list[tuple[CartItem, ProductVariant, Inventory]] = []
            for line in sorted(cart.items, key=lambda item: item.variant_id):
                variant = H404dyDB.find_variant_by_id(
                    session,
                    line.variant_id,
                    lock=True,
                    include_product_images=True,
                )
                inventory = H404dyDB.find_inventory(session, line.variant_id, lock=True)
                if variant is None or not variant.is_active or not variant.product.is_active or inventory is None or inventory.quantity_on_hand < line.quantity:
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
            result = OrderService._order_payload(order)
            session.commit()
            return result
        except Exception:
            session.rollback()
            raise

    @staticmethod
    def get_order(
        session: Session,
        user_id: int,
        order_number: str,
    ) -> dict[str, Any]:
        """Fetch one order belonging to a user by order number.

        Args:
            session: The active database session.
            user_id: The user who owns the order.
            order_number: The order number; normalized to uppercase.

        Returns:
            The serialized order payload.

        Raises:
            CommerceNotFound: If no matching order exists for the user.
        """
        order = H404dyDB.order_for_user(session, user_id, order_number.upper())
        if order is None:
            raise CommerceNotFound("الطلب غير موجود")
        return OrderService._order_payload(order)

    @staticmethod
    def get_orders(session: Session, user_id: int) -> list[dict[str, Any]]:
        """Return all orders for a user.

        Args:
            session: The active database session.
            user_id: The user whose orders are listed.

        Returns:
            A list of serialized order payloads, ordered as returned by the
            database layer.
        """
        orders = H404dyDB.orders_for_user(session, user_id)
        return [OrderService._order_payload(order) for order in orders]
