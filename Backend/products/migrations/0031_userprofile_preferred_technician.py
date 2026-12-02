from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


def copy_last_booking_preferences(apps, schema_editor):
    UserProfile = apps.get_model('products', 'UserProfile')
    Booking = apps.get_model('products', 'Booking')

    for profile in UserProfile.objects.all().iterator():
        booking = (
            Booking.objects.filter(user_id=profile.user_id)
            .order_by('-created_at')
            .first()
        )
        if booking is None:
            continue

        updates = []
        if not profile.phone and booking.phone:
            profile.phone = booking.phone[:20]
            updates.append('phone')
        if booking.preferred_worker_id and profile.preferred_technician_id != booking.preferred_worker_id:
            profile.preferred_technician_id = booking.preferred_worker_id
            updates.append('preferred_technician')
        if updates:
            profile.save(update_fields=updates)


class Migration(migrations.Migration):

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ('products', '0030_booking_mpesa_receipt'),
    ]

    operations = [
        migrations.AddField(
            model_name='userprofile',
            name='preferred_technician',
            field=models.ForeignKey(
                blank=True,
                help_text='Technician this client last chose, reused on the next booking.',
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name='preferred_by_clients',
                to=settings.AUTH_USER_MODEL,
            ),
        ),
        migrations.RunPython(copy_last_booking_preferences, migrations.RunPython.noop),
    ]
