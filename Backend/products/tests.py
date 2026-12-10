from types import SimpleNamespace

from django.test import SimpleTestCase, override_settings

from products.models import UserRole
from products.notifications import booking_notification_recipients


def _user(*, email, phone, role, freelance=False):
    return SimpleNamespace(
        email=email,
        profile=SimpleNamespace(
            role=role,
            phone=phone,
            technician_is_freelance=freelance,
        ),
    )


def _booking(*, technician, salon, walk_in=False, slot=True):
    return SimpleNamespace(
        is_walk_in=walk_in,
        salon=salon,
        salon_id=1 if salon is not None else None,
        time_slot=SimpleNamespace(worker_id=1, worker=technician) if slot else None,
        preferred_worker=technician,
    )


@override_settings(
    BOOKING_NOTIFY_PHONE='+254700000001',
    BOOKING_NOTIFY_EMAIL='desk@dopekit.test',
)
class BookingNotificationRecipientsTests(SimpleTestCase):
    def test_freelancer_online_booking_skips_the_salon_owner(self):
        freelancer = _user(
            email='free@example.com',
            phone='0711000001',
            role=UserRole.WORKER,
            freelance=True,
        )
        owner = _user(
            email='owner@example.com',
            phone='0711000002',
            role=UserRole.SALON_OWNER,
        )
        salon = SimpleNamespace(
            owner=owner,
            phone_primary='0711000099',
            phone_secondary='',
            email='salon@example.com',
        )

        phones, emails = booking_notification_recipients(
            _booking(technician=freelancer, salon=salon)
        )

        self.assertIn('+254711000001', phones)
        self.assertNotIn('+254711000002', phones)
        self.assertNotIn('+254711000099', phones)
        self.assertIn('free@example.com', emails)
        self.assertNotIn('owner@example.com', emails)
        self.assertIn('+254700000001', phones)
        self.assertIn('desk@dopekit.test', emails)

    def test_salon_owner_and_technician_both_receive_online_booking(self):
        technician = _user(
            email='tech@example.com',
            phone='0722000001',
            role=UserRole.WORKER,
        )
        owner = _user(
            email='owner@example.com',
            phone='0722000002',
            role=UserRole.SALON_OWNER,
        )
        salon = SimpleNamespace(
            owner=owner,
            phone_primary='0722000099',
            phone_secondary='',
            email='salon@example.com',
        )

        phones, emails = booking_notification_recipients(
            _booking(technician=technician, salon=salon, slot=False)
        )

        self.assertIn('+254722000001', phones)
        self.assertIn('+254722000002', phones)
        self.assertNotIn('+254722000099', phones)
        self.assertIn('tech@example.com', emails)
        self.assertIn('owner@example.com', emails)

    def test_owner_without_a_phone_uses_the_salon_line(self):
        technician = _user(
            email='tech@example.com',
            phone='0733000001',
            role=UserRole.WORKER,
        )
        owner = _user(email='', phone='', role=UserRole.SALON_OWNER)
        salon = SimpleNamespace(
            owner=owner,
            phone_primary='0733000008',
            phone_secondary='0733000009',
            email='branch@example.com',
        )

        phones, emails = booking_notification_recipients(
            _booking(technician=technician, salon=salon)
        )

        self.assertIn('+254733000008', phones)
        self.assertIn('+254733000009', phones)
        self.assertIn('branch@example.com', emails)
        self.assertIn('tech@example.com', emails)

    def test_walk_in_stays_with_the_technician_and_platform_inbox(self):
        technician = _user(
            email='tech@example.com',
            phone='0744000001',
            role=UserRole.WORKER,
        )
        owner = _user(
            email='owner@example.com',
            phone='0744000002',
            role=UserRole.SALON_OWNER,
        )
        salon = SimpleNamespace(
            owner=owner,
            phone_primary='0744000008',
            phone_secondary='',
            email='branch@example.com',
        )

        phones, emails = booking_notification_recipients(
            _booking(technician=technician, salon=salon, walk_in=True)
        )

        self.assertIn('+254744000001', phones)
        self.assertNotIn('+254744000002', phones)
        self.assertNotIn('tech@example.com', emails)
        self.assertNotIn('owner@example.com', emails)
        self.assertEqual(emails, ['desk@dopekit.test'])
