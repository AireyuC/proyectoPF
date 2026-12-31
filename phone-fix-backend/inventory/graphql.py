import re
import unicodedata
import strawberry
from typing import Optional, List
from decimal import Decimal
from django.db.models import Q, F, Count
from .models import Product, InventoryCategory, InventorySubcategory
from core.auth_graphql import require_auth


def _slugify_code(name: str) -> str:
    nfkd = unicodedata.normalize('NFKD', name.strip())
    ascii_only = ''.join(ch for ch in nfkd if not unicodedata.combining(ch))
    code = re.sub(r'[^A-Za-z0-9]+', '_', ascii_only).strip('_').upper()
    return (code or 'CAT')[:40]


def _require_admin(info: strawberry.Info):
    user = require_auth(info)
    if not (user.is_admin() or user.has_perm_code("seguridad.usuarios.ver")):
        raise PermissionError("Solo el Administrador puede crear, editar o eliminar categorías y subcategorías.")
    return user


@strawberry.type
class InventorySubcategoryType:
    id: int
    category_id: int
    name: str
    products_count: int = 0

    @classmethod
    def from_model(cls, sub: InventorySubcategory) -> "InventorySubcategoryType":
        cnt = getattr(sub, 'annotated_products_count', None)
        return cls(
            id=sub.id,
            category_id=sub.category_id,
            name=sub.name,
            products_count=int(cnt) if cnt is not None else sub.products.count(),
        )


@strawberry.type
class InventoryCategoryType:
    id: int
    code: str
    name: str
    is_system: bool
    products_count: int = 0
    subcategories: List[InventorySubcategoryType] = strawberry.field(default_factory=list)

    @classmethod
    def from_model(cls, cat: InventoryCategory) -> "InventoryCategoryType":
        cnt = getattr(cat, 'annotated_products_count', None)
        subs = list(cat.subcategories.annotate(annotated_products_count=Count('products')).order_by('name'))
        return cls(
            id=cat.id,
            code=cat.code,
            name=cat.name,
            is_system=cat.is_system,
            products_count=int(cnt) if cnt is not None else cat.products.count(),
            subcategories=[InventorySubcategoryType.from_model(s) for s in subs],
        )


@strawberry.type
class ProductType:
    id: int
    name: str
    category: str
    category_id: Optional[int]
    category_name: str
    subcategory_id: Optional[int]
    subcategory_name: Optional[str]
    cost_price: float
    sale_price: float
    is_stock_managed: bool
    stock: int
    min_stock: int
    location: Optional[str]
    is_low_stock: bool
    created_at: str
    updated_at: str

    @classmethod
    def from_model(cls, p: Product) -> "ProductType":
        cat_name = p.category_ref.name if p.category_ref_id and p.category_ref else p.category
        sub_name = p.subcategory_ref.name if p.subcategory_ref_id and p.subcategory_ref else None
        return cls(
            id=p.id,
            name=p.name,
            category=p.category,
            category_id=p.category_ref_id,
            category_name=cat_name,
            subcategory_id=p.subcategory_ref_id,
            subcategory_name=sub_name,
            cost_price=float(p.cost_price),
            sale_price=float(p.sale_price),
            is_stock_managed=p.is_stock_managed,
            stock=p.stock,
            min_stock=p.min_stock,
            location=p.location,
            is_low_stock=p.is_low_stock,
            created_at=p.created_at.isoformat() if p.created_at else "",
            updated_at=p.updated_at.isoformat() if p.updated_at else "",
        )


@strawberry.input
class ProductInput:
    name: str
    category: str = "ACCESORIO"
    category_id: Optional[int] = None
    subcategory_id: Optional[int] = None
    cost_price: float = 0.0
    sale_price: float = 0.0
    is_stock_managed: bool = False
    stock: int = 0
    min_stock: int = 2
    location: Optional[str] = None


@strawberry.type
class InventoryQuery:
    @strawberry.field
    def inventory_categories(self, info: strawberry.Info) -> List[InventoryCategoryType]:
        """Lista todas las categorías con sus subcategorías anidadas y conteo de productos."""
        require_auth(info)
        qs = InventoryCategory.objects.annotate(
            annotated_products_count=Count('products')
        ).order_by('name')
        return [InventoryCategoryType.from_model(c) for c in qs]

    @strawberry.field
    def products(
        self,
        info: strawberry.Info,
        search: Optional[str] = None,
        category: Optional[str] = None,
        subcategory_id: Optional[int] = None,
        low_stock_only: Optional[bool] = False
    ) -> List[ProductType]:
        require_auth(info)
        qs = Product.objects.select_related('category_ref', 'subcategory_ref').all().order_by("name")
        if search and search.strip():
            tokens = [t.strip() for t in search.strip().split() if t.strip()]
            for tok in tokens:
                qs = qs.filter(
                    Q(name__icontains=tok) |
                    Q(location__icontains=tok) |
                    Q(category__icontains=tok) |
                    Q(category_ref__name__icontains=tok) |
                    Q(subcategory_ref__name__icontains=tok)
                )
        if category and category.strip() and category.strip().upper() != "ALL":
            qs = qs.filter(Q(category=category.strip().upper()) | Q(category_ref__code=category.strip().upper()))
        if subcategory_id is not None:
            qs = qs.filter(subcategory_ref_id=subcategory_id)
        if low_stock_only:
            qs = qs.filter(is_stock_managed=True, stock__lte=F('min_stock'))
        return [ProductType.from_model(p) for p in qs]

    @strawberry.field
    def product(self, info: strawberry.Info, id: int) -> Optional[ProductType]:
        require_auth(info)
        p = Product.objects.select_related('category_ref', 'subcategory_ref').filter(id=id).first()
        return ProductType.from_model(p) if p else None


@strawberry.type
class InventoryMutation:
    # =========================================================================
    # GESTIÓN DE CATEGORÍAS Y SUBCATEGORÍAS (SOLO ADMINISTRADOR)
    # =========================================================================
    @strawberry.mutation
    def create_inventory_category(self, info: strawberry.Info, name: str) -> InventoryCategoryType:
        _require_admin(info)
        clean_name = (name or "").strip()
        if not clean_name:
            raise ValueError("Ingresa un nombre para la categoría.")
        if InventoryCategory.objects.filter(name__iexact=clean_name).exists():
            raise ValueError(f"Ya existe la categoría '{clean_name}'.")

        base_code = _slugify_code(clean_name)
        code = base_code
        idx = 2
        while InventoryCategory.objects.filter(code=code).exists():
            code = f"{base_code[:36]}_{idx}"
            idx += 1

        cat = InventoryCategory.objects.create(code=code, name=clean_name, is_system=False)
        return InventoryCategoryType.from_model(cat)

    @strawberry.mutation
    def update_inventory_category(self, info: strawberry.Info, id: int, name: str) -> InventoryCategoryType:
        _require_admin(info)
        clean_name = (name or "").strip()
        if not clean_name:
            raise ValueError("El nombre de la categoría no puede estar vacío.")
        cat = InventoryCategory.objects.filter(id=id).first()
        if not cat:
            raise ValueError("Categoría no encontrada.")
        if InventoryCategory.objects.filter(name__iexact=clean_name).exclude(id=cat.id).exists():
            raise ValueError(f"Ya existe otra categoría con el nombre '{clean_name}'.")
        cat.name = clean_name
        cat.save(update_fields=['name'])
        return InventoryCategoryType.from_model(cat)

    @strawberry.mutation
    def delete_inventory_category(self, info: strawberry.Info, id: int) -> bool:
        _require_admin(info)
        cat = InventoryCategory.objects.filter(id=id).first()
        if not cat:
            return False
        if cat.is_system:
            raise ValueError("No se puede eliminar una categoría base del sistema (puedes renombrarla si deseas).")
        if cat.products.exists():
            raise ValueError("No se puede eliminar: todavía hay productos asignados a esta categoría.")
        cat.delete()
        return True

    @strawberry.mutation
    def create_inventory_subcategory(self, info: strawberry.Info, category_id: int, name: str) -> InventorySubcategoryType:
        _require_admin(info)
        clean_name = (name or "").strip()
        if not clean_name:
            raise ValueError("Ingresa un nombre para la subcategoría.")
        cat = InventoryCategory.objects.filter(id=category_id).first()
        if not cat:
            raise ValueError("Categoría padre no encontrada.")
        if InventorySubcategory.objects.filter(category=cat, name__iexact=clean_name).exists():
            raise ValueError(f"La subcategoría '{clean_name}' ya existe dentro de '{cat.name}'.")
        sub = InventorySubcategory.objects.create(category=cat, name=clean_name)
        return InventorySubcategoryType.from_model(sub)

    @strawberry.mutation
    def update_inventory_subcategory(self, info: strawberry.Info, id: int, name: str) -> InventorySubcategoryType:
        _require_admin(info)
        clean_name = (name or "").strip()
        if not clean_name:
            raise ValueError("El nombre de la subcategoría no puede estar vacío.")
        sub = InventorySubcategory.objects.select_related('category').filter(id=id).first()
        if not sub:
            raise ValueError("Subcategoría no encontrada.")
        if InventorySubcategory.objects.filter(category=sub.category, name__iexact=clean_name).exclude(id=sub.id).exists():
            raise ValueError(f"Ya existe '{clean_name}' dentro de '{sub.category.name}'.")
        sub.name = clean_name
        sub.save(update_fields=['name'])
        return InventorySubcategoryType.from_model(sub)

    @strawberry.mutation
    def delete_inventory_subcategory(self, info: strawberry.Info, id: int) -> bool:
        _require_admin(info)
        sub = InventorySubcategory.objects.filter(id=id).first()
        if not sub:
            return False
        # Los productos que tenían esta subcategoría pasan a quedar sin subcategoría (SET_NULL)
        sub.delete()
        return True

    # =========================================================================
    # CRUD DE PRODUCTOS (CON CATEGORÍA + SUBCATEGORÍA)
    # =========================================================================
    @strawberry.mutation
    def create_product(self, info: strawberry.Info, input: ProductInput) -> ProductType:
        require_auth(info)
        if input.cost_price < 0 or input.sale_price < 0:
            raise ValueError("Los precios y costos no pueden ser negativos.")

        cat_ref = None
        if input.category_id:
            cat_ref = InventoryCategory.objects.filter(id=input.category_id).first()
        elif input.category:
            cat_ref = InventoryCategory.objects.filter(code=input.category.upper()).first()

        sub_ref = None
        if input.subcategory_id:
            sub_ref = InventorySubcategory.objects.select_related('category').filter(id=input.subcategory_id).first()
            if sub_ref and cat_ref and sub_ref.category_id != cat_ref.id:
                raise ValueError("La subcategoría elegida no pertenece a la categoría seleccionada.")
            if sub_ref and not cat_ref:
                cat_ref = sub_ref.category

        p = Product.objects.create(
            name=input.name.strip(),
            category=cat_ref.code if cat_ref else (input.category or "ACCESORIO").upper(),
            category_ref=cat_ref,
            subcategory_ref=sub_ref,
            cost_price=Decimal(str(input.cost_price)),
            sale_price=Decimal(str(input.sale_price)),
            is_stock_managed=input.is_stock_managed,
            stock=max(0, input.stock),
            min_stock=max(0, input.min_stock),
            location=input.location
        )
        p = Product.objects.select_related('category_ref', 'subcategory_ref').get(id=p.id)
        return ProductType.from_model(p)

    @strawberry.mutation
    def update_product(self, info: strawberry.Info, id: int, input: ProductInput) -> Optional[ProductType]:
        require_auth(info)
        if input.cost_price < 0 or input.sale_price < 0:
            raise ValueError("Los precios y costos no pueden ser negativos.")
        p = Product.objects.filter(id=id).first()
        if not p:
            return None

        cat_ref = None
        if input.category_id:
            cat_ref = InventoryCategory.objects.filter(id=input.category_id).first()
        elif input.category:
            cat_ref = InventoryCategory.objects.filter(code=input.category.upper()).first()

        sub_ref = None
        if input.subcategory_id:
            sub_ref = InventorySubcategory.objects.select_related('category').filter(id=input.subcategory_id).first()
            if sub_ref and cat_ref and sub_ref.category_id != cat_ref.id:
                raise ValueError("La subcategoría elegida no pertenece a la categoría seleccionada.")
            if sub_ref and not cat_ref:
                cat_ref = sub_ref.category

        p.name = input.name.strip()
        p.category = cat_ref.code if cat_ref else (input.category or "ACCESORIO").upper()
        p.category_ref = cat_ref
        p.subcategory_ref = sub_ref
        p.cost_price = Decimal(str(input.cost_price))
        p.sale_price = Decimal(str(input.sale_price))
        p.is_stock_managed = input.is_stock_managed
        p.stock = max(0, input.stock)
        p.min_stock = max(0, input.min_stock)
        p.location = input.location
        p.save()
        p = Product.objects.select_related('category_ref', 'subcategory_ref').get(id=p.id)
        return ProductType.from_model(p)

    @strawberry.mutation
    def adjust_stock(self, info: strawberry.Info, id: int, quantity_delta: int) -> Optional[ProductType]:
        require_auth(info)
        p = Product.objects.select_related('category_ref', 'subcategory_ref').filter(id=id).first()
        if not p:
            return None
        p.stock = max(0, p.stock + quantity_delta)
        p.save(update_fields=['stock'])
        return ProductType.from_model(p)
