from typing import Any

from sqlalchemy.orm import Session

from ..database.database import H404dyDB, product_payload
from ..database.entities import Cart, CartItem
from ..models.cart import CartItemInput, QuantityInput
from .commerce_errors import CommerceNotFound, StockConflict


class CartService:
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
    def _load_cart(session: Session, user_id: int) -> Cart:
        cart = H404dyDB.get_or_create_user_cart(session, user_id)
        loaded_cart = H404dyDB.load_cart(session, cart.id)
        if loaded_cart is None:
            raise RuntimeError("The user cart could not be loaded after it was resolved")
        return loaded_cart

    @staticmethod
    def get_cart(session: Session, user_id: int) -> dict[str, Any]:
        cart = CartService._load_cart(session, user_id)
        result = CartService._cart_payload(cart)
        session.commit()
        return result

    @staticmethod
    def add_cart_item(
        session: Session,
        user_id: int,
        item: CartItemInput,
    ) -> dict[str, Any]:
        try:
            cart = CartService._load_cart(session, user_id)
            variant = H404dyDB.find_variant(
                session,
                item.product_id,
                item.color_name,
                item.size,
                lock=True,
            )
            if variant is None:
                raise CommerceNotFound("اللون أو المقاس غير متوفر")
            inventory = H404dyDB.find_inventory(session, variant.id, lock=True)
            existing = H404dyDB.find_cart_item_by_variant(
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
            refreshed_cart = H404dyDB.load_cart(session, cart.id)
            if refreshed_cart is None:
                raise RuntimeError("The updated cart could not be reloaded")
            result = CartService._cart_payload(refreshed_cart)
            session.commit()
            return result
        except Exception:
            session.rollback()
            raise

    @staticmethod
    def update_cart_item(
        session: Session,
        user_id: int,
        item_key: str,
        quantity: QuantityInput,
    ) -> dict[str, Any]:
        try:
            cart = CartService._load_cart(session, user_id)
            try:
                item_id = int(item_key)
            except ValueError as error:
                raise CommerceNotFound("عنصر الحقيبة غير موجود") from error
            line = H404dyDB.find_cart_item(
                session,
                cart.id,
                item_id,
                lock=True,
            )
            if line is None:
                raise CommerceNotFound("عنصر الحقيبة غير موجود")
            variant = H404dyDB.find_variant_by_id(session, line.variant_id, lock=True)
            inventory = H404dyDB.find_inventory(session, line.variant_id, lock=True)
            if variant is None or not variant.is_active or inventory is None or quantity.quantity > inventory.quantity_on_hand:
                raise StockConflict("المقاس غير متوفر بالكمية المطلوبة")
            line.quantity = quantity.quantity
            session.flush()
            refreshed_cart = H404dyDB.load_cart(session, cart.id)
            if refreshed_cart is None:
                raise RuntimeError("The updated cart could not be reloaded")
            result = CartService._cart_payload(refreshed_cart)
            session.commit()
            return result
        except Exception:
            session.rollback()
            raise

    @staticmethod
    def remove_cart_item(
        session: Session,
        user_id: int,
        item_key: str,
    ) -> dict[str, Any]:
        try:
            cart = CartService._load_cart(session, user_id)
            try:
                item_id = int(item_key)
            except ValueError as error:
                raise CommerceNotFound("عنصر الحقيبة غير موجود") from error
            line = H404dyDB.find_cart_item(session, cart.id, item_id, lock=True)
            if line is None:
                raise CommerceNotFound("عنصر الحقيبة غير موجود")
            session.delete(line)
            session.flush()
            refreshed_cart = H404dyDB.load_cart(session, cart.id)
            if refreshed_cart is None:
                raise RuntimeError("The updated cart could not be reloaded")
            result = CartService._cart_payload(refreshed_cart)
            session.commit()
            return result
        except Exception:
            session.rollback()
            raise
