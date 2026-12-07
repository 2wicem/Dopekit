from django.utils.text import slugify

from .geo_utils import coordinate_pair_to_dict
from .models import Salon, SalonService, TechnicianService


def generate_salon_invite_code() -> str:
    import secrets

    while True:
        code = secrets.token_hex(4).upper()
        if not Salon.objects.filter(technician_invite_code__iexact=code).exists():
            return code


def ensure_salon_invite_code(salon: Salon) -> str:
    if salon.technician_invite_code:
        return salon.technician_invite_code
    salon.technician_invite_code = generate_salon_invite_code()
    salon.save(update_fields=['technician_invite_code'])
    return salon.technician_invite_code

def salon_to_dict(salon: Salon, *, include_owner: bool = False, include_invite_code: bool = False) -> dict:
    phones = [salon.phone_primary]
    if salon.phone_secondary:
        phones.append(salon.phone_secondary)

    data = {
        'id': salon.id,
        'name': salon.name,
        'slug': salon.slug,
        'phones': phones,
        'phone_primary': salon.phone_primary,
        'phone_secondary': salon.phone_secondary,
        'email': salon.email,
        'location': salon.location,
        'latitude': float(salon.latitude) if salon.latitude is not None else None,
        'longitude': float(salon.longitude) if salon.longitude is not None else None,
        'coordinates': coordinate_pair_to_dict(salon.latitude, salon.longitude),
        'services_summary': salon.services_summary,
        'page_lead': salon.page_lead,
        'instagram_url': salon.instagram_url,
        'facebook_url': salon.facebook_url,
        'tiktok_url': salon.tiktok_url,
        'whatsapp_url': salon.whatsapp_url,
        'is_active': salon.is_active,
        'is_primary': salon.is_primary,
        'updated_at': salon.updated_at.isoformat(),
    }
    if include_invite_code:
        data['technician_invite_code'] = salon.technician_invite_code

    if include_owner:
        if salon.owner_id:
            owner = salon.owner
            data['owner_id'] = salon.owner_id
            data['owner_name'] = owner.first_name or owner.username
            data['owner_email'] = owner.email
        else:
            data['owner_id'] = None
            data['owner_name'] = None
            data['owner_email'] = None

    return data


def public_salon_showcases(salon_ids) -> dict:
    """Latest technician portfolio photos and a combined rating for each salon."""
    from decimal import Decimal

    from .models import TechnicianApprovalStatus, UserProfile, UserRole
    from .technician_showcase import parse_portfolio_urls

    grouped = {salon_id: {'urls': [], 'weighted': Decimal('0'), 'weight': 0} for salon_id in salon_ids}
    if not salon_ids:
        return {}

    profiles = (
        UserProfile.objects.filter(
            salon_id__in=salon_ids,
            role=UserRole.WORKER,
            technician_approval=TechnicianApprovalStatus.APPROVED,
        )
        .order_by('-id')
        .only(
            'salon_id',
            'technician_portfolio_urls',
            'technician_rating_average',
            'technician_rating_count',
        )
    )
    for profile in profiles:
        bucket = grouped.get(profile.salon_id)
        if bucket is None:
            continue
        urls = parse_portfolio_urls(profile.technician_portfolio_urls)
        bucket['urls'].extend(reversed(urls[-6:]))
        if profile.technician_rating_average is None:
            continue
        count = profile.technician_rating_count or 0
        if count <= 0:
            count = 1
        bucket['weighted'] += profile.technician_rating_average * count
        bucket['weight'] += count

    showcases = {}
    for salon_id, bucket in grouped.items():
        seen = set()
        portfolio_urls = []
        for url in bucket['urls']:
            if url in seen:
                continue
            seen.add(url)
            portfolio_urls.append(url)
            if len(portfolio_urls) == 8:
                break
        rating_average = None
        rating_count = 0
        if bucket['weight']:
            rating_average = float((bucket['weighted'] / bucket['weight']).quantize(Decimal('0.01')))
            rating_count = int(bucket['weight'])
        showcases[salon_id] = {
            'portfolio_urls': portfolio_urls,
            'rating_average': rating_average,
            'rating_count': rating_count,
        }
    return showcases


def salon_service_to_dict(service: SalonService) -> dict:
    return {
        'id': service.id,
        'salon_id': service.salon_id,
        'source': 'salon',
        'catalog_id': f'salon:{service.id}',
        'name': service.name,
        'price_kes': service.price_kes,
        'is_active': service.is_active,
        'sort_order': service.sort_order,
    }


def technician_service_to_dict(service: TechnicianService) -> dict:
    return {
        'id': service.id,
        'technician_id': service.technician_id,
        'source': 'technician',
        'catalog_id': f'tech:{service.id}',
        'name': service.name,
        'price_kes': service.price_kes,
        'is_active': service.is_active,
        'sort_order': service.sort_order,
    }


def parse_service_price(raw_value):
    if raw_value in (None, '', 'null'):
        return None, None
    try:
        value = int(raw_value)
    except (TypeError, ValueError):
        return None, 'Enter a price in KES, or leave it blank.'
    if value < 0:
        return None, 'Price cannot be negative.'
    return value, None


def resolve_walk_in_catalog(raw_service_id, salon=None, preferred_worker=None):
    if raw_service_id in (None, '', 'null', 'custom'):
        return None, None

    raw = str(raw_service_id).strip()
    kind = 'salon'
    pk_raw = raw
    if ':' in raw:
        kind, pk_raw = raw.split(':', 1)
        kind = kind.strip().lower()

    try:
        pk = int(pk_raw)
    except (TypeError, ValueError):
        return None, 'Choose a service from the menu.'

    if kind in ('tech', 'technician'):
        if preferred_worker is None:
            return None, 'Choose the technician who did this service.'
        catalog = TechnicianService.objects.filter(
            pk=pk,
            technician=preferred_worker,
            is_active=True,
        ).first()
        if catalog is None:
            return None, "Choose a service from that technician's menu."
        return catalog, None

    if salon is None:
        return None, 'Choose a service from your salon menu.'
    catalog = SalonService.objects.filter(pk=pk, salon=salon, is_active=True).first()
    if catalog is None:
        return None, 'Choose a service from your salon menu.'
    return catalog, None


def get_primary_salon() -> Salon | None:
    salon = Salon.objects.filter(is_active=True, is_primary=True).first()
    if salon:
        return salon
    return Salon.objects.filter(is_active=True).order_by('id').first()


def resolve_salon_id(raw_value) -> int | None:
    if raw_value in (None, '', 'all'):
        return None
    try:
        salon_id = int(raw_value)
    except (TypeError, ValueError):
        return None
    if Salon.objects.filter(pk=salon_id, is_active=True).exists():
        return salon_id
    return None


def parse_admin_salon_id(request) -> int | None:
    return resolve_salon_id(request.GET.get('salon_id'))


def filter_bookings_by_salon(queryset, salon_id: int | None):
    if salon_id is None:
        return queryset
    return queryset.filter(salon_id=salon_id)


def filter_bookings_for_owned_salons(queryset, salon_ids, salon_id=None):
    from django.db.models import Q

    ids = list(salon_ids)
    if salon_id is not None:
        if salon_id not in ids:
            return queryset.none()
        ids = [salon_id]
    if not ids:
        return queryset.none()
    return queryset.filter(
        Q(salon_id__in=ids)
        | Q(time_slot__worker__profile__salon_id__in=ids)
        | Q(preferred_worker__profile__salon_id__in=ids)
    ).distinct()


def unique_slug(name: str, salon_id: int | None = None) -> str:
    base = slugify(name) or 'salon'
    slug = base
    counter = 2
    while Salon.objects.filter(slug=slug).exclude(pk=salon_id).exists():
        slug = f'{base}-{counter}'
        counter += 1
    return slug


def assign_primary_salon(salon: Salon) -> None:
    Salon.objects.exclude(pk=salon.pk).update(is_primary=False)
    if not salon.is_primary:
        salon.is_primary = True
        salon.save(update_fields=['is_primary'])


def salon_contact_payload(salon: Salon) -> dict:
    data = salon_to_dict(salon)
    data.pop('id', None)
    data.pop('slug', None)
    data.pop('is_active', None)
    data.pop('is_primary', None)
    return data
