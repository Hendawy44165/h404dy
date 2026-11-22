from typing import Literal

from pydantic import BaseModel, Field, field_validator


class ProductQuery(BaseModel):
    q: str = ""
    size: list[str] = Field(default_factory=list)
    color_name: list[str] = Field(default_factory=list)
    material: str = ""
    in_stock: bool | None = None
    min_price: int | None = Field(default=None, ge=0)
    max_price: int | None = Field(default=None, ge=0)
    sort: Literal["price-asc", "price-desc"] | None = None
    offset: int = Field(default=0, ge=0)
    limit: int = Field(default=8, ge=1, le=24)
    featured: bool | None = None
    campaign: bool | None = None


class CartItemInput(BaseModel):
    product_id: str = Field(alias="productId")
    color_name: str = Field(alias="colorName")
    size: str
    quantity: int = Field(ge=1, le=20)

    model_config = {"populate_by_name": True}


class QuantityInput(BaseModel):
    quantity: int = Field(ge=1, le=20)


class DeliveryDetails(BaseModel):
    full_name: str = Field(alias="fullName", min_length=2)
    phone: str = Field(min_length=7)
    governorate: str = Field(min_length=2)
    address: str = Field(min_length=5)
    notes: str = ""

    model_config = {"populate_by_name": True}

    @field_validator("phone")
    @classmethod
    def phone_digits(cls, value: str) -> str:
        digits = "".join(character for character in value if character.isdigit())
        if len(digits) < 7:
            raise ValueError("رقم الهاتف غير صالح")
        return value


class CheckoutInput(BaseModel):
    delivery: DeliveryDetails
    payment_method: Literal["cod", "paymob"] = Field(alias="paymentMethod")

    model_config = {"populate_by_name": True}
