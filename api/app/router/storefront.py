import hashlib
import secrets
import uuid
from typing import Any

from fastapi import APIRouter, Cookie, HTTPException, Query, Response

from ..models.storefront import CartItemInput, CheckoutInput, QuantityInput
from ..services.database import DatabaseService

router = APIRouter()
CART_COOKIE = "h4_cart"
carts: dict[str, list[dict[str, Any]]] = {}
orders: dict[str, dict[str, Any]] = {}


def cart_id(request_cookie: str | None) -> str:
    if request_cookie:
        return request_cookie
    return hashlib.sha256(secrets.token_bytes(32)).hexdigest()


def set_cart_cookie(response: Response, token: str) -> None:
    response.set_cookie(CART_COOKIE, token, httponly=True, samesite="lax", path="/")


def product_stock(product: dict[str, Any], color_name: str, size: str) -> int:
    return int(product.get("inventoryByColor", {}).get(color_name, {}).get(size, 0))


def build_cart(token: str) -> dict[str, Any]:
    items: list[dict[str, Any]] = []
    for line in carts.setdefault(token, []):
        product = DatabaseService.fetch_product_by_id(line["productId"])
        if not product:
            continue
        color = next((item for item in product["colors"] if item["name"] == line["colorName"]), None)
        if not color:
            continue
        unit_price = int(product["price"])
        quantity = int(line["quantity"])
        items.append(
            {
                "itemKey": line["itemKey"],
                "product": {
                    "id": product["id"],
                    "slug": product["slug"],
                    "nameEn": product["nameEn"],
                    "nameAr": product["nameAr"],
                    "image": product["image"],
                    "imageAlt": product["imageAlt"],
                    "price": unit_price,
                },
                "selectedColor": color,
                "selectedSize": line["size"],
                "quantity": quantity,
                "unitPrice": unit_price,
                "lineTotal": unit_price * quantity,
            }
        )
    return {
        "items": items,
        "totalItems": sum(int(item["quantity"]) for item in items),
        "subtotal": sum(int(item["lineTotal"]) for item in items),
    }


@router.get("/products")
def list_products(
    q: str = "",
    size: list[str] = Query(default=[]),
    colorName: list[str] = Query(default=[]),
    material: str = "",
    inStock: bool | None = None,
    minPrice: int | None = Query(default=None, ge=0),
    maxPrice: int | None = Query(default=None, ge=0),
    sort: str | None = None,
    featured: bool | None = None,
    campaign: bool | None = None,
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=8, ge=1, le=24),
) -> dict[str, Any]:
    records = [record for record in DatabaseService.fetch_catalog() if record.get("isActive", True) is not False]
    query = q.strip().lower()
    if query:
        records = [
            record
            for record in records
            if query
            in " ".join(
                [
                    record["nameAr"],
                    record["nameEn"],
                    record["descriptionAr"],
                    record["category"],
                    record["details"]["fabric"],
                    " ".join(record["tags"]),
                ]
            ).lower()
        ]
    if size:
        records = [record for record in records if any(item in record["sizes"] for item in size)]
    if colorName:
        records = [record for record in records if any(item["name"] in colorName for item in record["colors"])]
    if material:
        records = [record for record in records if material.lower() in record["details"]["fabric"].lower()]
    if inStock is not None:
        records = [record for record in records if (any(quantity > 0 for sizes in record["inventoryByColor"].values() for quantity in sizes.values())) == inStock]
    if minPrice is not None:
        records = [record for record in records if record["price"] >= minPrice]
    if maxPrice is not None:
        records = [record for record in records if record["price"] <= maxPrice]
    if featured is not None:
        records = [record for record in records if bool(record.get("featured")) == featured]
    if campaign is not None:
        records = [record for record in records if bool(record.get("campaign")) == campaign]
    if sort == "price-asc":
        records.sort(key=lambda record: record["price"])
    elif sort == "price-desc":
        records.sort(key=lambda record: record["price"], reverse=True)
    total = len(records)
    items = records[offset : offset + limit]
    for item in items:
        item["inStock"] = any(quantity > 0 for sizes in item["inventoryByColor"].values() for quantity in sizes.values())
    next_offset = offset + limit if offset + limit < total else None
    return {"items": items, "totalCount": total, "nextOffset": next_offset}


@router.get("/products/{slug}")
def get_product(slug: str) -> dict[str, Any]:
    product = DatabaseService.fetch_product_by_slug(slug)
    if not product:
        raise HTTPException(status_code=404, detail="المنتج غير موجود")
    result = dict(product)
    result["inStock"] = any(quantity > 0 for sizes in result["inventoryByColor"].values() for quantity in sizes.values())
    return result


@router.get("/cart")
def get_cart(response: Response, h4_cart: str | None = Cookie(default=None, alias=CART_COOKIE)) -> dict[str, Any]:
    token = cart_id(h4_cart)
    set_cart_cookie(response, token)
    return build_cart(token)


@router.post("/cart/items")
def add_cart_item(
    input: CartItemInput,
    response: Response,
    h4_cart: str | None = Cookie(default=None, alias=CART_COOKIE),
) -> dict[str, Any]:
    product = DatabaseService.fetch_product_by_id(input.product_id)
    if not product:
        raise HTTPException(status_code=404, detail="المنتج غير موجود")
    if input.size not in product["sizes"] or input.color_name not in {item["name"] for item in product["colors"]}:
        raise HTTPException(status_code=404, detail="اللون أو المقاس غير متوفر")
    if product_stock(product, input.color_name, input.size) < input.quantity:
        raise HTTPException(status_code=409, detail="المقاس غير متوفر بالكمية المطلوبة")
    token = cart_id(h4_cart)
    set_cart_cookie(response, token)
    lines = carts.setdefault(token, [])
    existing = next((line for line in lines if line["productId"] == input.product_id and line["colorName"] == input.color_name and line["size"] == input.size), None)
    if existing:
        next_quantity = existing["quantity"] + input.quantity
        if next_quantity > product_stock(product, input.color_name, input.size):
            raise HTTPException(status_code=409, detail="المقاس غير متوفر بالكمية المطلوبة")
        existing["quantity"] = next_quantity
    else:
        lines.append(
            {
                "itemKey": uuid.uuid4().hex,
                "productId": input.product_id,
                "colorName": input.color_name,
                "size": input.size,
                "quantity": input.quantity,
            }
        )
    return build_cart(token)


@router.patch("/cart/items/{item_key}")
def update_cart_item(
    item_key: str,
    input: QuantityInput,
    response: Response,
    h4_cart: str | None = Cookie(default=None, alias=CART_COOKIE),
) -> dict[str, Any]:
    token = cart_id(h4_cart)
    set_cart_cookie(response, token)
    line = next((item for item in carts.setdefault(token, []) if item["itemKey"] == item_key), None)
    if not line:
        raise HTTPException(status_code=404, detail="عنصر الحقيبة غير موجود")
    product = DatabaseService.fetch_product_by_id(line["productId"])
    if not product or product_stock(product, line["colorName"], line["size"]) < input.quantity:
        raise HTTPException(status_code=409, detail="المقاس غير متوفر بالكمية المطلوبة")
    line["quantity"] = input.quantity
    return build_cart(token)


@router.delete("/cart/items/{item_key}")
def remove_cart_item(
    item_key: str,
    response: Response,
    h4_cart: str | None = Cookie(default=None, alias=CART_COOKIE),
) -> dict[str, Any]:
    token = cart_id(h4_cart)
    set_cart_cookie(response, token)
    lines = carts.setdefault(token, [])
    before = len(lines)
    carts[token] = [item for item in lines if item["itemKey"] != item_key]
    if len(carts[token]) == before:
        raise HTTPException(status_code=404, detail="عنصر الحقيبة غير موجود")
    return build_cart(token)


@router.post("/checkout")
def checkout(
    input: CheckoutInput,
    response: Response,
    h4_cart: str | None = Cookie(default=None, alias=CART_COOKIE),
) -> dict[str, Any]:
    token = cart_id(h4_cart)
    cart = build_cart(token)
    if not cart["items"]:
        raise HTTPException(status_code=400, detail="حقيبتك فارغة")
    for item in cart["items"]:
        product = DatabaseService.fetch_product_by_id(item["product"]["id"])
        if not product or product_stock(product, item["selectedColor"]["name"], item["selectedSize"]) < item["quantity"]:
            raise HTTPException(status_code=409, detail=f"المقاس غير متوفر: {item['product']['nameAr']}")
    order_id = f"H4-{uuid.uuid4().hex[:8].upper()}"
    order = {
        "id": order_id,
        "status": "confirmed" if input.payment_method == "cod" else "pending_payment",
        "paymentMethod": input.payment_method,
        "paymentStatus": "pending" if input.payment_method == "paymob" else "cod",
        "delivery": input.delivery.model_dump(by_alias=True),
        "items": cart["items"],
        "subtotal": cart["subtotal"],
        "shipping": 0,
        "total": cart["subtotal"],
    }
    orders[order_id] = order
    carts[token] = []
    set_cart_cookie(response, token)
    return order


@router.get("/orders/{order_id}")
def get_order(order_id: str) -> dict[str, Any]:
    order = orders.get(order_id.upper())
    if not order:
        raise HTTPException(status_code=404, detail="الطلب غير موجود")
    return order
