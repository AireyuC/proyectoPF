import io
import gzip
import base64
import strawberry
from typing import Optional, List
from django.db import transaction
from django.utils import timezone
from django.core.management import call_command
from .models import User, Role, Permission, RolePermission
from core.auth_graphql import get_user_from_jwt, require_perm


@strawberry.type
class DatabaseBackupType:
    filename: str
    content_base64: str
    size_bytes: int
    cash_session_open: bool
    generated_at: str

@strawberry.type
class PermissionType:
    id: int
    code: str
    name: str
    description: str
    module: str

    @classmethod
    def from_model(cls, p: Permission) -> "PermissionType":
        return cls(
            id=p.id,
            code=p.code,
            name=p.name,
            description=p.description,
            module=p.module
        )

@strawberry.type
class RoleType:
    id: int
    name: str
    description: str
    is_protected: bool
    permissions: List[str]

    @classmethod
    def from_model(cls, r: Role) -> "RoleType":
        perms = list(Permission.objects.filter(role_permissions__role=r).values_list('code', flat=True))
        return cls(
            id=r.id,
            name=r.name,
            description=r.description,
            is_protected=r.is_protected,
            permissions=perms
        )

@strawberry.type
class UserType:
    id: int
    username: str
    first_name: str
    last_name: str
    email: str
    role_display: str
    role_id: Optional[int]
    is_admin: bool
    permissions: List[str]

    @classmethod
    def from_model(cls, u: User) -> "UserType":
        r_name = u.role_ref.name if u.role_ref else u.get_role_display()
        return cls(
            id=u.id,
            username=u.username,
            first_name=u.first_name,
            last_name=u.last_name,
            email=u.email,
            role_display=r_name,
            role_id=u.role_ref.id if u.role_ref else None,
            is_admin=u.is_admin(),
            permissions=u.get_all_permission_codes()
        )

@strawberry.type
class StaffQuery:
    @strawberry.field
    def me(self, info: strawberry.Info) -> Optional[UserType]:
        req = getattr(info.context, 'request', info.context)
        u = get_user_from_jwt(req)
        return UserType.from_model(u) if u else None

    @strawberry.field
    def users(self, info: strawberry.Info) -> List[UserType]:
        require_perm(info, "seguridad.usuarios.ver", "seguridad.usuarios.gestionar")
        return [UserType.from_model(u) for u in User.objects.select_related('role_ref').all().order_by("username")]

    @strawberry.field
    def roles(self, info: strawberry.Info) -> List[RoleType]:
        require_perm(info, "seguridad.usuarios.ver", "seguridad.roles.gestionar")
        return [RoleType.from_model(r) for r in Role.objects.all().order_by("name")]

    @strawberry.field
    def permissions(self, info: strawberry.Info) -> List[PermissionType]:
        require_perm(info, "seguridad.usuarios.ver", "seguridad.roles.gestionar")
        return [PermissionType.from_model(p) for p in Permission.objects.all().order_by("module", "code")]

@strawberry.type
class StaffMutation:
    @strawberry.mutation
    def create_user(
        self,
        info: strawberry.Info,
        username: str,
        password: str,
        first_name: Optional[str] = "",
        last_name: Optional[str] = "",
        email: Optional[str] = "",
        role_id: Optional[int] = None
    ) -> UserType:
        require_perm(info, "seguridad.usuarios.gestionar")
        clean_username = username.strip()
        if not clean_username:
            raise ValueError("El nombre de usuario no puede estar vacío.")
        if User.objects.filter(username__iexact=clean_username).exists():
            raise ValueError(f"El nombre de usuario '{clean_username}' ya está registrado.")

        role = Role.objects.filter(id=role_id).first() if role_id else None
        role_code = "STAFF"
        if role and role.name.upper() in ["ADMIN", "ADMINISTRADOR"]:
            role_code = "ADMIN"

        user = User.objects.create_user(
            username=clean_username,
            password=password,
            first_name=first_name or "",
            last_name=last_name or "",
            email=email or "",
            role_ref=role,
            role=role_code
        )
        return UserType.from_model(user)

    @strawberry.mutation
    def create_role(
        self,
        info: strawberry.Info,
        name: str,
        description: Optional[str] = "",
        permission_codes: Optional[List[str]] = None
    ) -> RoleType:
        require_perm(info, "seguridad.roles.gestionar")
        clean_name = name.strip()
        if Role.objects.filter(name__iexact=clean_name).exists():
            raise ValueError(f"Ya existe un rol llamado '{clean_name}'.")

        with transaction.atomic():
            role = Role.objects.create(name=clean_name, description=description or "")
            if permission_codes:
                perms = Permission.objects.filter(code__in=permission_codes)
                for p in perms:
                    RolePermission.objects.create(role=role, permission=p)
        return RoleType.from_model(role)

    @strawberry.mutation
    def assign_user_role(self, info: strawberry.Info, user_id: int, role_id: int) -> Optional[UserType]:
        require_perm(info, "seguridad.usuarios.gestionar", "seguridad.roles.gestionar")
        user = User.objects.filter(id=user_id).first()
        role = Role.objects.filter(id=role_id).first()
        if not user or not role:
            return None
        user.role_ref = role
        if role.name.upper() in ["ADMIN", "ADMINISTRADOR"] or user.is_superuser:
            user.role = "ADMIN"
        else:
            user.role = "STAFF"
        user.save()
        return UserType.from_model(user)

    @strawberry.mutation
    def sync_role_permissions(self, info: strawberry.Info, role_id: int, permission_codes: List[str]) -> Optional[RoleType]:
        require_perm(info, "seguridad.roles.gestionar")
        role = Role.objects.filter(id=role_id).first()
        if not role:
            return None
        if role.is_protected and role.name.upper() in ["ADMIN", "ADMINISTRADOR"]:
            raise PermissionError("El rol Administrador está protegido y conserva todos los permisos del sistema.")

        with transaction.atomic():
            RolePermission.objects.filter(role=role).delete()
            perms = Permission.objects.filter(code__in=permission_codes)
            for p in perms:
                RolePermission.objects.create(role=role, permission=p)

        return RoleType.from_model(role)

    @strawberry.mutation
    def export_database_backup(self, info: strawberry.Info) -> DatabaseBackupType:
        """
        Genera un respaldo lógico completo de la base de datos en formato JSON comprimido (.json.gz)
        y lo devuelve en Base64 para descarga directa desde el panel Admin.
        Seguro de ejecutar incluso con la caja abierta (solo lectura).
        """
        user = get_user_from_jwt(info)
        if not user or not user.is_admin():
            raise PermissionError("Solo el Administrador puede descargar respaldos de la base de datos.")

        from sales.models import CashSession

        cash_open = CashSession.get_active_session() is not None
        now = timezone.localtime(timezone.now())
        timestamp_str = now.strftime("%Y-%m-%d_%H%M")
        filename = f"phonefix_backup_{timestamp_str}.json.gz"

        buf = io.StringIO()
        call_command(
            "dumpdata",
            exclude=[
                "contenttypes",
                "auth.permission",
                "sessions",
                "admin.logentry",
            ],
            stdout=buf,
        )
        raw_bytes = buf.getvalue().encode("utf-8")
        gz_bytes = gzip.compress(raw_bytes, compresslevel=9)
        encoded = base64.b64encode(gz_bytes).decode("ascii")

        return DatabaseBackupType(
            filename=filename,
            content_base64=encoded,
            size_bytes=len(gz_bytes),
            cash_session_open=cash_open,
            generated_at=now.isoformat(),
        )
