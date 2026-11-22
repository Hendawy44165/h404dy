from pydantic import BaseModel, ConfigDict, Field


def to_camel(value: str) -> str:
    first, *rest = value.split("_")
    return first + "".join(part.capitalize() for part in rest)


class FetchCategoriesModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        extra="forbid",
        populate_by_name=True,
    )


class FetchCategoryResponse(FetchCategoriesModel):
    name: str = Field(min_length=1)
    slug: str = Field(
        min_length=1,
        pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$",
    )


class FetchCategoriesResponse(FetchCategoriesModel):
    items: list[FetchCategoryResponse]


class FetchCategoriesErrorResponse(FetchCategoriesModel):
    detail: str
