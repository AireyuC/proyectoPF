import jwt
import datetime
from django.conf import settings
import strawberry
from django.contrib.auth import authenticate

@strawberry.type
class AuthPayload:
    token: str
    user_id: int
    role: str
    full_name: str
    permissions: list[str]

@strawberry.type
class AuthMutation:
    @strawberry.mutation
    def login(self, username: str, password: str) -> AuthPayload | None:
        user = authenticate(username=username, password=password)
        if user is None or not user.is_active:
            return None
        
        if not getattr(user, 'role_ref', None) and not user.is_admin():
            from staff.models import Role
            recep = Role.objects.filter(name__icontains="Recep").first()
            if recep:
                user.role_ref = recep
                user.save(update_fields=['role_ref'])

        user_role = user.role_ref.name if getattr(user, 'role_ref', None) else (
            "Administrador" if user.is_admin() else "Recepción y Caja"
        )
        perms = user.get_all_permission_codes() if hasattr(user, 'get_all_permission_codes') else []

        full_name = f"{user.first_name or ''} {user.last_name or ''}".strip() or user.username

        now_utc = datetime.datetime.now(datetime.timezone.utc)
        # Generate JWT token
        payload = {
            'user_id': user.id,
            'role': user_role,
            'full_name': full_name,
            'permissions': perms,
            'exp': now_utc + datetime.timedelta(days=settings.JWT_EXPIRATION_DELTA_DAYS),
            'iat': now_utc
        }
        
        token = jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
        
        return AuthPayload(
            token=token,
            user_id=user.id,
            role=user_role,
            full_name=full_name,
            permissions=perms
        )

def get_user_from_jwt(request):
    if not request or not hasattr(request, 'META'):
        return None
    auth_header = request.META.get('HTTP_AUTHORIZATION')
    if not auth_header or not auth_header.startswith('Bearer '):
        return None
    token = auth_header.split(' ')[1]
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
        from staff.models import User
        user = User.objects.filter(id=payload['user_id'], is_active=True).first()
        return user
    except (jwt.ExpiredSignatureError, jwt.InvalidTokenError, Exception):
        return None

def require_auth(info):
    req = getattr(info.context, 'request', info.context)
    user = get_user_from_jwt(req)
    if not user:
        raise PermissionError("No autenticado: Tu sesión ha expirado o debes iniciar sesión nuevamente.")
    return user

def require_perm(info, *perm_codes: str):
    user = require_auth(info)
    if user.is_admin():
        return user
    for code in perm_codes:
        if user.has_perm_code(code):
            return user
    raise PermissionError("Acceso denegado: No cuentas con los permisos requeridos para esta operación.")
